// One reviewed source import, not a public policy writer or a Sysadmin impersonation.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createDbHandle } from '../../dist/db/pool.js';
import { createAuditDb } from '../../dist/db/adapters/spine-adapters.js';
import { recordAuditEvent } from '../../dist/services/audit-log.js';
import { POLICY_DIALS, parsePolicyCommand, policyDiff } from '../../dist/services/policy-publication.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';

const root = new URL('../../', import.meta.url);
const manifestPath = 'docs/INITIAL-POLICY-IMPORT-2026-09-07.json';
const manifestSha256 = '35bd4465b538b1e7c74fced2d4c991b6d7756653bd0d69dc5c344fc90141d6f4';
// M36, M60 and M67 add only unset dials; the reviewed17-key manifest and its source hashes stay immutable.
const additionalUnsetDials = ['people_feed.maximum_snapshot_age_seconds', 'exit_recovery.deadline_days', 'seat_reclaim.proposal_expiry_days', 'software.google_revocation_client_ids'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
// UUIDv8 deterministically identifies this exact reviewed manifest, across deployments.
const idempotencyKey = `${manifestSha256.slice(0, 8)}-${manifestSha256.slice(8, 12)}-8${manifestSha256.slice(13, 16)}-a${manifestSha256.slice(17, 20)}-${manifestSha256.slice(20, 32)}`;

export async function readInitialPolicyManifest() {
  const bytes = await readFile(new URL(manifestPath, root));
  assert.equal(sha256(bytes), manifestSha256, 'Initial policy manifest differs from reviewed bytes');
  const manifest = JSON.parse(bytes.toString('utf8'));
  for (const source of manifest.sources) {
    // The initial publication records the reviewed September 7 source, not later
    // amendments to the living PRD. Retain and hash those exact historical bytes.
    const capturedPath = source.path === 'specs/001-itam-phase1/prd.md'
      ? 'docs/history/initial-policy-import/prd.md' : source.path;
    assert.equal(sha256(await readFile(new URL(capturedPath, root))), source.sha256, `Policy source changed: ${source.path}`);
  }
  assert.deepEqual([...Object.keys(manifest.values), ...additionalUnsetDials].sort(), POLICY_DIALS.map(dial => dial.key).sort(), 'Policy registry changed; review initial snapshot again');
  parsePolicyCommand({ operation: 'publish', idempotency_key: idempotencyKey, expected_version_id: null,
    effective_on: '2026-09-07', changes: manifest.values, reason: manifest.reason });
  return manifest;
}

export async function importInitialPolicy(db, actorPersonId, { apply = false } = {}) {
  assert.ok(typeof actorPersonId === 'string' && actorPersonId.trim() === actorPersonId && actorPersonId.length > 0,
    'Explicit source-author person ID required');
  assert.equal(typeof apply, 'boolean');
  const manifest = await readInitialPolicyManifest();
  const publishedValues = { ...manifest.values, ...Object.fromEntries(additionalUnsetDials.map(key => [key, null])) };
  const payload = { operation: manifest.operation, manifest_path: manifestPath, manifest_sha256: manifestSha256,
    source_author_person_id: actorPersonId, sources: manifest.sources, values: manifest.values };
  return db.transaction(async tx => {
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('itam-policy-publication',0))");
    // Identity and freshness are checked after the publication lock wait.
    const people = await tx.query(`SELECT p.person_id FROM itam.people_employee p
      WHERE p.person_id=$1 AND lower(p.company_email)=$2 AND p.status='active'
        AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
        AND NOT EXISTS(SELECT 1 FROM itam.people_employee other WHERE other.person_id<>p.person_id AND lower(other.company_email)=$2)
        AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
          AND s.last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp())`,
      [actorPersonId, manifest.author_company_email]);
    assert.equal(people.rows.length, 1, 'Source author must uniquely resolve to actual active Mohan with fresh HR');
    const head = (await tx.query(`SELECT version_id,previous_version_id,idempotency_key,published_by,audit_event_id,
      request_payload=$1::jsonb AS exact_payload,(jsonb_strip_nulls(dial_values)=jsonb_strip_nulls($2::jsonb) AND $3::jsonb ?& ARRAY(SELECT jsonb_object_keys(dial_values))) AS exact_values
      FROM itam.policy_publication ORDER BY publication_number DESC LIMIT 1`,
      [JSON.stringify(payload), JSON.stringify(manifest.values), JSON.stringify(publishedValues)])).rows[0];
    if (head) {
      assert.ok(head.previous_version_id === null && head.idempotency_key === idempotencyKey &&
        head.published_by === actorPersonId && head.exact_payload === true && head.exact_values === true,
      'Initial policy import refused: a different or later publication already exists');
      return { apply, replay: true, version_id: head.version_id, audit_event_id: head.audit_event_id, manifest_sha256: manifestSha256 };
    }
    const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0].now).toISOString();
    const effectiveOn = indiaDateFromInstant(now);
    if (!apply) return { apply: false, replay: false, would_publish: 1, author_person_id: actorPersonId,
      manifest_sha256: manifestSha256, sources: manifest.sources, values: publishedValues, effective_on: effectiveOn };
    const id = randomUUID(), before = Object.fromEntries(POLICY_DIALS.map(dial => [dial.key, null]));
    const auditId = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actorPersonId }, 400, 400, id,
      { before, after: { values: publishedValues, changes: policyDiff(before, publishedValues),
        effective_on: effectiveOn, effective_at: now, previous_version_id: null, reason: manifest.reason,
        source_import: payload } }, undefined, now, new Date(now));
    await tx.query(`INSERT INTO itam.policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,
      published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
      VALUES($1,NULL,$2,$3,$3,$4,$5,$6::jsonb,$7,$8,$9::jsonb)`,
      [id, effectiveOn, now, actorPersonId, manifest.reason, JSON.stringify(publishedValues), auditId, idempotencyKey, JSON.stringify(payload)]);
    return { apply: true, replay: false, version_id: id, audit_event_id: auditId, manifest_sha256: manifestSha256 };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { apply: { type: 'boolean', default: false },
    'database-url': { type: 'string' }, 'actor-person-id': { type: 'string' } } });
  const db = createDbHandle(values['database-url'] ?? process.env.DATABASE_URL);
  try { console.log(JSON.stringify(await importInitialPolicy(db, values['actor-person-id'], { apply: values.apply }), null, 2)); }
  finally { await db.end(); }
}
