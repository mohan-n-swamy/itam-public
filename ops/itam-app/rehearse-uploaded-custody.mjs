// Scratch-only acceptance, replay and atomic rollback check; never prints source PII.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { importWorkbook } from './import-workbook.mjs';
import { confirmUploadedCustody, resolveCustody } from './confirm-uploaded-custody.mjs';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
const url = new URL(values['database-url']);
assert.match(url.pathname, /^\/itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '::1'].includes(url.hostname));
const client = new pg.Client({ connectionString: url.href });
await client.connect(); await client.query('SET search_path=itam,pg_catalog');
const token = randomUUID(), actor = `acceptance-${token}`, email = `${actor}@example.invalid`;
const sha = token.replaceAll('-', '').repeat(2), assetIds = Array.from({ length: 5 }, () => randomUUID());
const locationName = `Synthetic acceptance ${token}`;
const row = (asset, n, status, employee = actor) => {
  const payload = Array(22).fill(null); payload[15] = employee ? 'Synthetic Holder' : null; payload[16] = employee;
  payload[18] = locationName; payload[19] = status;
  return { staging_row_id: randomUUID(), sheet_tab: 'Synthetic source', sheet_row_number: n, row_payload: payload,
    row_content_hash: sha, serial_raw: null, status_raw: status, site_raw: locationName, asset_id: asset, issues: [] };
};
const plan = { version: 1, file_digest: sha, import_job_id: randomUUID(), assets: assetIds.map((asset_id, index) => ({
  asset_id, serial_number: `ACCEPT${token}${index}`, asset_tag: null, asset_class_code: index === 1 ? 30 : 10,
  person_issuable: index !== 1, location_bound: index === 1, data_bearing: true, model: 'Synthetic acceptance asset',
  config_source_code: 20, config_captured_at: null,
})), rows: [row(assetIds[0], 1, null), row(assetIds[1], 2, 'Active'), row(assetIds[2], 3, 'Store', null),
  row(assetIds[3], 4, 'In Use'), row(assetIds[3], 5, 'Store', null), row(assetIds[4], 6, 'Retired')] };
const db = { transaction: async work => {
  await client.query('BEGIN');
  try { await client.query('SET LOCAL ROLE itam_app'); const result = await work(client); await client.query('COMMIT'); return result; }
  catch (error) { await client.query('ROLLBACK'); throw error; }
} };
const settings = { actorEmail: email, expectedSha256: sha };
const counts = async () => (await client.query(`SELECT (SELECT count(*)::int FROM movement) AS movements,
  (SELECT count(*)::int FROM audit_event) AS audits,
  (SELECT md5(string_agg(row_payload::text,',' ORDER BY staging_row_id)) FROM legacy_import_staging WHERE file_digest=$1) AS source_hash`, [sha])).rows[0];
try {
  await client.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES($1,$1,'Synthetic','Holder',$2,'active')`, [actor, email]);
  await client.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [actor]);
  await client.query('INSERT INTO asset_location(name,city) VALUES($1,$2)', [locationName, 'Bangalore']);
  await importWorkbook(db, plan, email, { apply: true, expectedSha256: sha, sourceId: 'synthetic://custody-acceptance' });
  const before = await counts();
  const preview = await confirmUploadedCustody(db, settings);
  assert.equal(preview.eligible_assets, 3); assert.equal(preview.blocked_assets, 2);
  assert.deepEqual(preview.refusal_counts, { conflicting_source_assignments: 1, unsupported_source_status: 1 });
  assert.deepEqual(await counts(), before);
  await client.query(`INSERT INTO sync_state(source,last_synced_at,status,records_synced) VALUES('hrms.employee_master',now()-interval '25 hours','ok',1)
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await assert.rejects(confirmUploadedCustody(db, { ...settings, apply: true, expectedPlanHash: preview.plan_hash }), /Fresh successful people feed/);
  assert.deepEqual(await counts(), before);
  await client.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  await assert.rejects(confirmUploadedCustody(db, { ...settings, apply: true, expectedPlanHash: '0'.repeat(64) }), /Plan changed/);
  await assert.rejects(confirmUploadedCustody(db, { ...settings, actorEmail: 'nobody@example.invalid' }), /active IT/);
  assert.deepEqual(await counts(), before);
  // Fail the second movement after the first birth has been written inside the transaction.
  let movementCalls = 0;
  const failingDb = { transaction: work => db.transaction(tx => work({ query: async (sql, params) => {
    if (sql.includes('applyMovement') && ++movementCalls === 2) throw Error('synthetic mid-transaction refusal');
    return tx.query(sql, params);
  } })) };
  await assert.rejects(confirmUploadedCustody(failingDb, { ...settings, apply: true, expectedPlanHash: preview.plan_hash }), /synthetic mid-transaction refusal/);
  assert.deepEqual(await counts(), before, 'Movement and audit writes roll back together');
  const applied = await confirmUploadedCustody(db, { ...settings, apply: true, expectedPlanHash: preview.plan_hash });
  assert.equal(applied.confirmed_assets, 3); assert.equal(applied.movement_rows, 5);
  const after = await counts();
  assert.equal(after.movements, before.movements + 5); assert.equal(after.audits, before.audits + 3);
  assert.equal(after.source_hash, before.source_hash);
  const replay = await confirmUploadedCustody(db, { ...settings, apply: true, expectedPlanHash: preview.plan_hash });
  assert.equal(replay.confirmed_assets, 0); assert.equal(replay.already_confirmed, 3); assert.deepEqual(await counts(), after);
  const stored = (await client.query(`SELECT m.origin_system_code,m.event_at,m.actor_id,m.attribute_delta
    FROM movement m JOIN asset_import_row i USING(asset_id) JOIN legacy_import_staging s USING(staging_row_id)
    WHERE s.file_digest=$1`, [sha])).rows;
  assert.equal(stored.length, 5);
  for (const movement of stored) {
    assert.equal(movement.origin_system_code, 10); assert.equal(movement.actor_id, actor); assert.ok(movement.event_at);
    assert.equal(movement.attribute_delta.uploaded_custody_acceptance.physical_scan_performed, false);
    assert.equal(movement.attribute_delta.uploaded_custody_acceptance.prior_observation_at, null);
    if (movement.attribute_delta.uploaded_custody_acceptance.target.state_code === 130)
      assert.equal(movement.attribute_delta.uploaded_custody_acceptance.target.assigned_person_id, actor);
  }
  const sample = { ...plan.rows[0], person_issuable: true, location_bound: false };
  assert.equal(resolveCustody(sample, [], []).refusal, 'employee_id_unresolved_or_ambiguous');
  assert.equal(resolveCustody(sample, [{ hrms_employee_id: actor, person_id: actor, live: false }], []).refusal, 'holder_inactive');
  const named = { ...sample, row_payload: [...sample.row_payload] }; named.row_payload[16] = null;
  assert.equal(resolveCustody(named, [{ full_name: 'Synthetic Holder', person_id: actor, live: true }], []).state_code, 120);
  assert.equal(resolveCustody(named, [{ full_name: 'Synthetic Holder', live: true }, { full_name: 'Synthetic Holder', live: true }], []).refusal, 'holder_name_unresolved_or_ambiguous');
  console.log(JSON.stringify({ pass: true, preview_no_writes: true, stale_people_feed_refused: true, stale_plan_and_unknown_actor_refused: true,
    partial_failure_rolls_back: true, replay_zero_writes: true, source_rows_unchanged: true,
    accepted_assets: 3, movements: 5, unsupported_and_conflicting_assets_refused: 2, acceptance_provenance_retained: true }));
} finally { await client.end(); }
