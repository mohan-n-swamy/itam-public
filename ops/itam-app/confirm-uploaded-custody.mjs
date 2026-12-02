// Explicit user acceptance of uploaded custody, not a physical scan or historic observation.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb, createAuditDb } from '../../dist/db/adapters/spine-adapters.js';
import { birth, issue } from '../../dist/services/movement.js';
import { recordAuditEvent } from '../../dist/services/audit-log.js';

// Exact aliases from prepare-workbook.py CITY_NAMES / BLR_SITES. Node-only on the deployment host.
const CITY_NAMES = { bangalore: 'Bangalore', bengaluru: 'Bangalore', bengalore: 'Bangalore',
  mumbai: 'Mumbai', hyderabad: 'Hyderabad', gurugram: 'Gurugram', ggn: 'Gurugram', ggm: 'Gurugram', noida: 'Noida', pune: 'Pune' };
const BLR_SITES = new Set(['site-blr-1', 'site-blr-2', 'site-blr-hq', 'site-blr-ops', 'blr_gen']);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const text = value => {
  if (value === null || value === undefined) return '';
  const clean = String(value).trim();
  return /^(?:-|--|na|n\/a|none|nil|null|#n\/a|x+)$/i.test(clean) ? '' : clean;
};
const normalized = value => text(value).toLowerCase().replace(/\s+/g, ' ');
const ref = row => ({ staging_row_id: row.staging_row_id, sheet_tab: row.sheet_tab, sheet_row_number: row.sheet_row_number });

export function resolveCustody(row, people, locations) {
  const printer = row.sheet_tab === 'Printer Asset Register';
  const employee = printer ? '' : text(row.row_payload[16]);
  const name = printer ? '' : normalized(row.row_payload[15]);
  const status = normalized(row.status_raw);
  let holder = null;
  if (employee || name) {
    const matches = employee ? people.filter(person => text(person.hrms_employee_id) === employee)
      : people.filter(person => normalized(person.full_name) === name);
    if (matches.length !== 1) return { refusal: employee ? 'employee_id_unresolved_or_ambiguous' : 'holder_name_unresolved_or_ambiguous' };
    holder = matches[0];
    if (!holder.live) return { refusal: 'holder_inactive' };
  }
  const site = normalized(row.site_raw);
  let matches = locations.filter(location => normalized(location.name) === site);
  if (!matches.length && CITY_NAMES[site]) matches = locations.filter(location => location.name === CITY_NAMES[site]);
  if (!matches.length && BLR_SITES.has(site)) matches = locations.filter(location => normalized(location.name) === site && location.city === 'Bangalore');
  const location = site && matches.length === 1 && matches[0].active ? matches[0] : null;
  if (status === 'store') {
    if (holder || employee || name) return { refusal: 'stock_has_named_holder' };
    return location ? { state_code: 110, person_id: null, location_id: location.location_id }
      : { refusal: 'location_unresolved_or_ambiguous' };
  }
  if (!['in use', 'inuse', 'active', ''].includes(status)) return { refusal: 'unsupported_source_status' };
  if (!status && !holder) return { refusal: 'missing_status_and_holder' };
  if (row.person_issuable) return holder ? { state_code: 120, person_id: holder.person_id, location_id: null }
    : { refusal: 'holder_missing' };
  if (row.location_bound) return location ? { state_code: 130, person_id: null, location_id: location.location_id, assigned_person_id: holder?.person_id ?? null }
    : { refusal: 'location_unresolved_or_ambiguous' };
  return { refusal: 'unsupported_asset_custody' };
}

export async function confirmUploadedCustody(db, { expectedSha256, actorEmail, apply = false, expectedPlanHash }) {
  assert.match(expectedSha256, /^[a-f0-9]{64}$/, 'Explicit source digest required');
  assert.ok(typeof actorEmail === 'string' && actorEmail.trim(), 'Explicit active IT actor required');
  if (apply) assert.match(expectedPlanHash ?? '', /^[a-f0-9]{64}$/, 'Apply requires reviewed plan hash');
  return db.transaction(async tx => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('uploaded-custody-acceptance',0))");
    if (apply) {
      const feed = await tx.query(`SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master'
        AND status='ok' AND last_synced_at <= clock_timestamp() AND last_synced_at >= clock_timestamp()-interval '24 hours'`);
      assert.equal(feed.rows.length, 1, 'Fresh successful people feed required before applying custody');
    }
    const actorRows = await tx.query(`SELECT p.person_id FROM itam.people_employee p
      WHERE lower(p.company_email)=lower($1) AND p.status='active'
      AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
      AND EXISTS(SELECT 1 FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.role_code=10 AND r.revoked_at IS NULL)`, [actorEmail]);
    assert.equal(actorRows.rows.length, 1, 'Actor must uniquely resolve to active IT');
    const actor = actorRows.rows[0].person_id;
    const rows = (await tx.query(`SELECT a.asset_id::text,a.active,a.merged_into_id,a.person_issuable,a.location_bound,
      s.staging_row_id::text,s.sheet_tab,s.sheet_row_number,s.row_payload,s.status_raw,s.site_raw,s.row_content_hash,
      c.as_of_movement_id::text,c.state_code,m.attribute_delta,m.custodian_person_id,m.custodian_location_id::text
      FROM itam.asset_import_row i JOIN itam.legacy_import_staging s USING(staging_row_id)
      JOIN itam.asset a USING(asset_id) LEFT JOIN itam.asset_current_state c USING(asset_id)
      LEFT JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
      WHERE s.file_digest=$1 ORDER BY a.asset_id,s.sheet_tab,s.sheet_row_number,s.staging_row_id`, [expectedSha256])).rows;
    assert.ok(rows.length, 'No linked source rows for this digest');
    const people = (await tx.query(`SELECT person_id,hrms_employee_id,concat_ws(' ',first_name,NULLIF(last_name,'')) AS full_name,
      (status='active' AND (date_of_exit IS NULL OR date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)) AS live
      FROM itam.people_employee`)).rows;
    const locations = (await tx.query('SELECT location_id::text,name,city,active FROM itam.asset_location')).rows;
    const grouped = Map.groupBy(rows, row => row.asset_id);
    const candidates = [], refusals = [];
    for (const [assetId, sources] of grouped) {
      const outcomes = sources.map(row => resolveCustody(row, people, locations));
      const sourceRows = sources.map(ref);
      const first = sources[0];
      const refusal = !first.active || first.merged_into_id ? 'asset_inactive_or_merged'
        : outcomes.find(value => value.refusal)?.refusal
          ?? (new Set(outcomes.map(value => JSON.stringify(value))).size !== 1 ? 'conflicting_source_assignments' : null);
      if (refusal) { refusals.push({ asset_id: assetId, reason: refusal, source_rows: sourceRows }); continue; }
      const target = outcomes[0];
      const acceptance = { source_sha256: expectedSha256, asset_id: assetId, target,
        source_rows: sources.map(row => ({ ...ref(row), source_hash: hash([row.row_payload, row.status_raw, row.site_raw, row.row_content_hash]) })) };
      const itemHash = hash(acceptance);
      const marker = first.attribute_delta?.uploaded_custody_acceptance;
      const already = !!first.as_of_movement_id && marker?.item_hash === itemHash && first.state_code === target.state_code
        && first.custodian_person_id === target.person_id && first.custodian_location_id === target.location_id;
      if (first.as_of_movement_id && !already) { refusals.push({ asset_id: assetId, reason: 'existing_custody_requires_separate_correction', source_rows: sourceRows }); continue; }
      candidates.push({ ...acceptance, item_hash: itemHash, already });
    }
    const planHash = hash({ version: 1, actor, source_sha256: expectedSha256,
      candidates: candidates.map(({ already, ...candidate }) => candidate), refusals });
    if (apply) assert.equal(expectedPlanHash, planHash, 'Plan changed; preview and review again');
    const report = { source_sha256: expectedSha256, plan_hash: planHash, apply, source_rows: rows.length,
      eligible_assets: candidates.length, already_confirmed: candidates.filter(row => row.already).length,
      pending_assets: candidates.filter(row => !row.already).length, confirmed_assets: 0, movement_rows: 0,
      blocked_assets: refusals.length, refusal_counts: Object.fromEntries([...Map.groupBy(refusals, row => row.reason)].map(([reason, entries]) => [reason, entries.length])),
      targets: candidates.map(row => ({ asset_id: row.asset_id, state_code: row.target.state_code, source_rows: row.source_rows.map(({ source_hash, ...source }) => source) })),
      refusals };
    if (!apply) return report;
    const acceptedAt = (await tx.query('SELECT transaction_timestamp()::text AS accepted_at')).rows[0].accepted_at;
    for (const candidate of candidates.filter(row => !row.already)) {
      // One transaction hides the technical birth into 0110 before final assignment.
      // No intermediate warehouse, receipt or historic stock observation is invented.
      const target = candidate.target;
      const attribute = { uploaded_custody_acceptance: { ...candidate, already: undefined, plan_hash: planHash,
        accepted_at: acceptedAt, basis: 'explicit_user_acceptance_of_uploaded_custody', prior_observation_at: null, physical_scan_performed: false } };
      const input = { asset_id: candidate.asset_id, action_code: 140,
        custodian_kind_code: target.person_id ? 10 : 20, custodian_person_id: target.person_id, custodian_location_id: target.location_id,
        actor_kind_code: 10, actor_id: actor, origin_system_code: 10, movement_kind_code: 30,
        event_at: acceptedAt, attribute_delta: attribute };
      const movement = createMovementDb(tx);
      await birth(movement, input); report.movement_rows++;
      if (target.state_code !== 110) { await issue(movement, { ...input, from_state_code: 110, action_code: 10, movement_kind_code: 10 }); report.movement_rows++; }
      await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 140, 30, candidate.asset_id,
        { after: attribute }, undefined, acceptedAt, new Date(acceptedAt));
      report.confirmed_assets++;
    }
    return report;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { 'actor-email': { type: 'string' }, 'expected-sha256': { type: 'string' },
    'expected-plan-hash': { type: 'string' }, apply: { type: 'boolean', default: false } } });
  const db = createDbHandle(process.env.DATABASE_URL);
  try { console.log(JSON.stringify(await confirmUploadedCustody(db, { actorEmail: values['actor-email'],
    expectedSha256: values['expected-sha256'], expectedPlanHash: values['expected-plan-hash'], apply: values.apply }))); }
  catch { console.error('Custody acceptance refused; no partial transaction committed. Check actor, digest and reviewed plan hash.'); process.exitCode = 1; }
  finally { await db.end(); }
}
