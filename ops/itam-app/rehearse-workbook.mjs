import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { importWorkbook } from './import-workbook.mjs';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit scratch database URL required');
const url = new URL(values['database-url']);
assert.match(url.pathname, /^\/itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '::1'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(url.searchParams.get('host').startsWith('/'));
const client = new pg.Client({ connectionString: url.href });
await client.connect();
await client.query('SET search_path = itam, pg_catalog');
const person = `workbook-${randomUUID()}`, email = `${person}@example.invalid`;
const preparedId = randomUUID(), sha = 'a'.repeat(64);
const plan = { version: 1, file_digest: sha, import_job_id: randomUUID(), assets: [{
  asset_id: preparedId, serial_number: `WORKBOOK${randomUUID()}`, asset_tag: null,
  asset_class_code: 10, person_issuable: true, location_bound: false, data_bearing: true,
  model: 'Synthetic notebook', ram: '16 GB', config_source_code: 20, config_captured_at: null,
}], rows: [1, 2].map(n => ({ staging_row_id: randomUUID(), sheet_tab: 'Synthetic source',
  sheet_row_number: n, row_payload: ['Synthetic notebook', n], row_content_hash: 'b'.repeat(64),
  serial_raw: null, status_raw: null, site_raw: null, asset_id: n === 1 ? preparedId : null,
  issues: n === 1 ? [] : ['no_unambiguous_identity'],
})) };
const options = { expectedSha256: sha, sourceId: 'synthetic://workbook-rehearsal' };
const db = { transaction: async work => {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE itam_app');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
} };
async function counts() {
  return (await client.query(`SELECT
    (SELECT count(*)::int FROM asset) AS assets,
    (SELECT count(*)::int FROM legacy_import_staging) AS source_rows,
    (SELECT count(*)::int FROM asset_import_row) AS links,
    (SELECT count(*)::int FROM audit_event) AS audits,
    (SELECT count(*)::int FROM movement) AS movements`)).rows[0];
}
try {
  await client.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES($1,$1,'Synthetic','Workbook human',$2,'active')`, [person, email]);
  await client.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [person]);
  const before = await counts();
  const preview = await importWorkbook(db, plan, email, options);
  assert.equal(preview.inserted_assets, 1); assert.equal(preview.inserted_source_rows, 2);
  assert.deepEqual(await counts(), before, 'Preview must not mutate');
  await assert.rejects(importWorkbook(db, plan, 'nobody@example.invalid', { ...options, apply: true }));
  assert.deepEqual(await counts(), before, 'Unknown actor must not mutate');
  const first = await importWorkbook(db, plan, email, { ...options, apply: true });
  assert.equal(first.inserted_assets, 1); assert.equal(first.inserted_links, 2);
  const after = await counts();
  assert.equal(after.assets, before.assets + 1);
  assert.equal(after.source_rows, before.source_rows + 2);
  assert.equal(after.links, before.links + 2);
  assert.equal(after.audits, before.audits + 1 + first.catalogue_seeded + first.locations_seeded);
  assert.equal(after.movements, before.movements, 'Import must not manufacture custody');
  const repeat = await importWorkbook(db, plan, email, { ...options, apply: true });
  assert.equal(repeat.inserted_assets, 0); assert.equal(repeat.inserted_source_rows, 0); assert.equal(repeat.inserted_links, 0);
  assert.deepEqual(await counts(), after, 'Repeat must not duplicate history');
  const conflict = structuredClone(plan); conflict.rows[0].row_payload.push('changed');
  await assert.rejects(importWorkbook(db, conflict, email, { ...options, apply: true }), /different payload/);
  assert.deepEqual(await counts(), after, 'Conflicting source must roll back');
  await assert.rejects(db.transaction(tx => tx.query(`INSERT INTO asset(serial_number,asset_class_code,
    person_issuable,location_bound,data_bearing,model,config_source_code)
    VALUES($1,10,true,false,true,'Unproven configuration',20)`, [`NOPROVENANCE${randomUUID()}`])), /requires import provenance/);
  assert.deepEqual(await counts(), after, 'Missing provenance must fail commit');
  await assert.rejects(db.transaction(tx => tx.query(`INSERT INTO asset(serial_number,asset_class_code,
    person_issuable,location_bound,data_bearing,model)
    VALUES($1,10,true,false,true,'Undated configuration without source')`, [`NOSOURCE${randomUUID()}`])), /config_dated/);
  assert.deepEqual(await counts(), after, 'NULL source must not bypass the date constraint');
  const stored = (await client.query(`SELECT a.config_captured_at, a.current_capture_id, l.state,
    e.actor_person_id FROM asset a JOIN asset_import_row i USING(asset_id)
    JOIN legacy_import_staging l USING(staging_row_id)
    JOIN audit_event e ON e.entity_id = a.asset_id::text WHERE l.file_digest = $1`, [sha])).rows[0];
  assert.equal(stored.config_captured_at, null); assert.equal(stored.current_capture_id, null);
  assert.equal(stored.state, 'unverified'); assert.equal(stored.actor_person_id, person);
  if (process.env.ITAM_TEST_WORKBOOK_PATH) {
    const supplied = JSON.parse(await readFile(process.env.ITAM_TEST_WORKBOOK_PATH, 'utf8'));
    const settings = { expectedSha256: supplied.file_digest, sourceId: 'supplied-workbook-local-rehearsal', apply: true };
    const loaded = await importWorkbook(db, supplied, email, settings);
    const repeated = await importWorkbook(db, supplied, email, settings);
    assert.equal(loaded.inserted_assets, supplied.assets.length);
    assert.equal(loaded.inserted_source_rows, supplied.rows.length);
    assert.equal(repeated.inserted_assets, 0); assert.equal(repeated.inserted_source_rows, 0); assert.equal(repeated.inserted_links, 0);
    console.log(JSON.stringify({ supplied_workbook: 'PASS', first: loaded, repeat: repeated }));
  }
  console.log(JSON.stringify({ pass: true, dry_run_no_writes: true, human_actor_enforced: true,
    import_preserves_rows: true, repeat_zero_writes: true, conflict_rolls_back: true,
    missing_provenance_refused: true, no_custody_synthesized: true, unknown_observation_preserved: true }));
} finally { await client.end(); }
