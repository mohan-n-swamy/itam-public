// Disposable PostgreSQL only. The vendor transport is SYNTHETIC: a labelled in-process fixture, never a vendor contract (N10/N11).
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createIntakeDb } from '../../dist/db/adapters/intake-adapters.js';
import { confirmIntake, enrichSerial, getIntakeContext } from '../../dist/services/intake.js';
import { uncredentialedEnrichment } from '../../dist/services/serial-enrichment.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0]?.url ?? args[0]?.host ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_serial_enrichment_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const db = createIntakeDb(app), key = randomUUID(), operator = `enrich-it-${key}`, outsider = `enrich-none-${key}`;
const actor = { kind: 'human', person_id: operator };
const digest = createHash('sha256').update(`synthetic enrichment fixture ${key}`).digest('hex');
const results = []; let current = 'setup', rowNumber = 0;
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM intake_capture) captures,
 (SELECT count(*)::int FROM intake_confirmation) operations,(SELECT count(*)::int FROM audit_event) audits,
 (SELECT count(*)::int FROM movement) movements`)).rows[0];
const captureRow = async id => (await owner.query(`SELECT serial_number,source_code,config_source_code,vendor_system_code,enrichment_status_code,
 raw_vendor_response,confirmed_fields,captured_on::text captured_on,confirmed_by_actor_id FROM intake_capture WHERE capture_id=$1`, [id])).rows[0];
// SYNTHETIC vendor: the raw body's keys are this fixture's own and assert nothing about any real vendor's fields.
const blank = { cpu: null, ram: null, disk: null, os: null, model: null, os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
const syntheticBody = serial => ({ synthetic_fixture: true, looked_up_serial: serial, fixture_memory: '8 GB', fixture_model: 'Synthetic vendor model' });
const lookups = [];
const synthetic = known => ({ 10: { vendor_system_code: 10, credentialed: true, lookup: async serial => { lookups.push(serial);
 return known.has(serial) ? { found: true, raw_vendor_response: syntheticBody(serial), prefill: { ...blank, ram: '8 GB', model: 'Synthetic vendor model' } } : { found: false }; } } });
async function newAsset() {
 const id = randomUUID(), serial = `ENRICH${randomUUID().replaceAll('-', '').toUpperCase()}`;
 // M24 checks the undated-workbook source against its import row at commit: both land in one transaction.
 await owner.query('BEGIN');
 try {
 await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing,model,config_source_code)
  VALUES ($1,$2,10,true,false,true,'Undated workbook model',20)`, [id, serial]);
 const staged = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,row_payload,serial_raw,row_content_hash)
  VALUES ($1,$2,'Synthetic enrichment acceptance',$3,$4,$5,$1) RETURNING staging_row_id`, [digest, key, ++rowNumber, JSON.stringify({ Serial: serial }), serial]);
 await owner.query("INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES ($1,$2,'[]',$3)", [staged.rows[0].staging_row_id, id, operator]);
 await owner.query('COMMIT');
 } catch (error) { await owner.query('ROLLBACK'); throw error; }
 return { id, serial };
}
async function requestFor(target, changes = {}) {
 const context = await getIntakeContext(db, actor, target.id);
 return { idempotency_key: randomUUID(), operation: 'recapture', asset_id: target.id, serial_number: context.serial_number,
  expected_serial: context.expected_serial, expected_capture_id: context.expected_capture_id, expected_movement_id: context.expected_movement_id,
  captured_on: '2026-09-07', observed_at: null, source_code: 10, config_source_code: 10, enrichment_status_code: 10, vendor_system_code: null,
  confirmed_fields: { ...blank, ram: '16 GB', model: 'Observed model' }, ...changes };
}
// No spec names the vendor-obtained outcome and M63 seeds none. This integer exists only as a SYNTHETIC alias in this disposable database.
const SYNTHETIC_OUTCOME = 9901;
const vendorTuple = raw => ({ config_source_code: 30, enrichment_status_code: SYNTHETIC_OUTCOME, vendor_system_code: 10, raw_vendor_response: raw });
async function unchanged(work, expected) { const before = await counts(); await assert.rejects(work, expected); assert.deepEqual(await counts(), before); }
try {
 await owner.connect();
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=63')).rows[0].n, 1, 'M63 is required');
 for (const id of [operator, outsider]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [operator]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 const hit = await newAsset(), miss = await newAsset(), seam = synthetic(new Set([hit.serial]));
 await check('outbound instrument counts and refuses every HTTP client entry point', async () => {
  await assert.rejects(fetch('https://vendor.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => https.request('https://vendor.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => http.get('http://vendor.example.invalid/'), /OutboundCallRefused/);
  assert.equal(outbound.length, 3); outbound.length = 0;
 });
 await check('M63 seeds exactly the four PRD 168 vendors and config_source 30, and mints no enrichment_status', async () => {
  const rows = (await owner.query(`SELECT vocabulary,code::int code,alias FROM code_alias WHERE active AND (vocabulary='vendor_system'
   OR (vocabulary='config_source' AND code=30) OR (vocabulary='enrichment_status' AND code>10)) ORDER BY vocabulary,code`)).rows;
  assert.deepEqual(rows, [{ vocabulary: 'config_source', code: 30, alias: 'Vendor lookup confirmed by a human' },
   { vocabulary: 'vendor_system', code: 10, alias: 'Dell' }, { vocabulary: 'vendor_system', code: 20, alias: 'Lenovo' },
   { vocabulary: 'vendor_system', code: 30, alias: 'HP' }, { vocabulary: 'vendor_system', code: 40, alias: 'Apple Business Manager' }]);
 });
 let prefill, receipt, vendorRequest;
 await check('with only the migrations applied, a credentialed vendor tuple is refused NEEDS_LIVE_WIRE for the unnamed outcome, with no write', async () => {
  // Positive control: the manual tuple commits on the same database through the same seam.
  const control = await confirmIntake(db, actor, await requestFor(await newAsset()), seam);
  assert.equal((await captureRow(control.capture_id)).enrichment_status_code, 10);
  await unchanged(async () => confirmIntake(db, actor, await requestFor(hit, vendorTuple(syntheticBody(hit.serial))), seam), /NEEDS_LIVE_WIRE: enrichment_status outcome mapping/);
  assert.equal((await owner.query('SELECT count(*)::int n FROM intake_capture WHERE vendor_system_code IS NOT NULL')).rows[0].n, 0);
  await owner.query("INSERT INTO code_alias(vocabulary,code,alias) VALUES('enrichment_status',$1,'SYNTHETIC rehearsal outcome; not a production vocabulary')", [SYNTHETIC_OUTCOME]);
 });
 await check('synthetic prefill writes nothing; confirm writes one capture with the vendor code, raw response and captured_on', async () => {
  const before = await counts();
  prefill = await enrichSerial(db, actor, { serial: ` ${hit.serial.toLowerCase()} `, vendor_system_code: 10 }, seam);
  assert.deepEqual(prefill, { serial_number: hit.serial, vendor_system_code: 10, available: true, missing_input: null,
   raw_vendor_response: syntheticBody(hit.serial), prefill: { ...blank, ram: '8 GB', model: 'Synthetic vendor model' } });
  assert.deepEqual(lookups, [hit.serial]); assert.deepEqual(await counts(), before, 'the prefill is never a write');
  // The human saw 16 GB on the device and says so: the vendor's 8 GB stays in the raw response on the same row.
  vendorRequest = await requestFor(hit, vendorTuple(prefill.raw_vendor_response));
  receipt = await confirmIntake(db, actor, vendorRequest, seam);
  assert.deepEqual(await counts(), { ...before, captures: before.captures + 1, operations: before.operations + 1, audits: before.audits + 1 });
  assert.deepEqual(await captureRow(receipt.capture_id), { serial_number: hit.serial, source_code: 10, config_source_code: 30, vendor_system_code: 10,
   enrichment_status_code: SYNTHETIC_OUTCOME, raw_vendor_response: syntheticBody(hit.serial), confirmed_fields: { ...blank, ram: '16 GB', model: 'Observed model' },
   captured_on: '2026-09-07', confirmed_by_actor_id: operator });
  const asset = (await owner.query('SELECT ram,model,config_source_code::int source FROM asset WHERE asset_id=$1', [hit.id])).rows[0];
  assert.deepEqual(asset, { ram: '16 GB', model: 'Observed model', source: 30 }, 'the projection carries the human value and the vendor-confirmed source');
  const audit = (await owner.query('SELECT actor_kind_code::int kind,actor_person_id,service_identity_code,action_code::int action,entity_type_code::int entity FROM audit_event WHERE event_id=$1', [receipt.audit_event_ids[0]])).rows[0];
  assert.deepEqual(audit, { kind: 10, actor_person_id: operator, service_identity_code: null, action: 140, entity: 30 }, 'the human is the actor; no audit code is minted');
 });
 await check('replay returns the same receipt; a changed response under the same key conflicts', async () => {
  const before = await counts();
  assert.deepEqual(await confirmIntake(db, actor, vendorRequest, seam), receipt);
  // A committed confirmation replays after its adapter, credential or outcome alias is withdrawn; the same withdrawals refuse a NEW key below.
  for (const s of [undefined, uncredentialedEnrichment()]) assert.deepEqual(await confirmIntake(db, actor, vendorRequest, s), receipt);
  await owner.query("UPDATE code_alias SET active=false WHERE vocabulary='enrichment_status' AND code=$1", [SYNTHETIC_OUTCOME]);
  try {
   assert.deepEqual(await confirmIntake(db, actor, vendorRequest, seam), receipt);
   await unchanged(async () => confirmIntake(db, actor, await requestFor(hit, vendorTuple(syntheticBody(hit.serial))), seam), /NEEDS_LIVE_WIRE: enrichment_status outcome mapping/);
  } finally { await owner.query("UPDATE code_alias SET active=true WHERE vocabulary='enrichment_status' AND code=$1", [SYNTHETIC_OUTCOME]); }
  await assert.rejects(confirmIntake(db, actor, { ...vendorRequest, raw_vendor_response: { ...vendorRequest.raw_vendor_response, fixture_memory: '32 GB' } }, seam), /IdempotencyConflictError/);
  assert.deepEqual(await counts(), before);
 });
 await check('a vendor miss names its gap and the manual capture then succeeds unchanged', async () => {
  const answer = await enrichSerial(db, actor, { serial: miss.serial, vendor_system_code: 10 }, seam);
  assert.deepEqual(answer, { serial_number: miss.serial, vendor_system_code: 10, available: false, missing_input: 'VENDOR_RECORD_NOT_FOUND', raw_vendor_response: null, prefill: null });
  const manual = await confirmIntake(db, actor, await requestFor(miss), seam);
  assert.deepEqual(await captureRow(manual.capture_id), { serial_number: miss.serial, source_code: 10, config_source_code: 10, vendor_system_code: null,
   enrichment_status_code: 10, raw_vendor_response: null, confirmed_fields: { ...blank, ram: '16 GB', model: 'Observed model' },
   captured_on: '2026-09-07', confirmed_by_actor_id: operator });
 });
 await check('gate off and the shipped adapters state their gap; neither can write a vendor-confirmed fact', async () => {
  const calls = lookups.length, ask = s => enrichSerial(db, actor, { serial: hit.serial, vendor_system_code: 40 }, s);
  assert.equal((await ask(undefined)).missing_input, 'ITAM_SERIAL_ENRICHMENT_ENABLED');
  assert.equal((await ask(uncredentialedEnrichment())).missing_input, 'CREDENTIAL_UNAVAILABLE');
  // Positive control: the same request shape committed above through the credentialed synthetic seam.
  for (const s of [undefined, uncredentialedEnrichment()])
   await unchanged(async () => confirmIntake(db, actor, await requestFor(hit, vendorTuple(syntheticBody(hit.serial))), s), /NEEDS_LIVE_WIRE: serial enrichment adapter 10/);
  assert.equal(lookups.length, calls);
 });
 await check('a person without the IT role is refused before any adapter runs', async () => {
  const calls = lookups.length;
  assert.equal((await enrichSerial(db, actor, { serial: hit.serial, vendor_system_code: 10 }, seam)).available, true, 'positive control: IT may look up');
  await assert.rejects(enrichSerial(db, { kind: 'human', person_id: outsider }, { serial: hit.serial, vendor_system_code: 10 }, seam), /IntakePermissionRefusedError/);
  assert.equal(lookups.length, calls + 1, 'only the positive control reached the adapter');
 });
 await check('a retired vendor alias refuses the vendor tuple NEEDS_LIVE_WIRE with no write', async () => {
  await owner.query("UPDATE code_alias SET active=false WHERE vocabulary='vendor_system' AND code=10");
  try { await unchanged(async () => confirmIntake(db, actor, await requestFor(hit, vendorTuple(syntheticBody(hit.serial))), seam), /NEEDS_LIVE_WIRE: vendor enrichment source mappings/); }
  finally { await owner.query("UPDATE code_alias SET active=true WHERE vocabulary='vendor_system' AND code=10"); }
  const again = await confirmIntake(db, actor, await requestFor(hit, { ...vendorTuple(syntheticBody(hit.serial)), captured_on: '2026-09-08' }), seam);
  assert.equal((await captureRow(again.capture_id)).vendor_system_code, 10, 'restored alias admits the tuple again');
 });
 await check('database refuses every forged vendor tuple under itam_app', async () => {
  const before = await counts();
  const forge = (config, vendor, status, raw) => { let control = false; return assert.rejects(app.transaction(async q => {
   const insert = (c, v, s, r) => q.query(`INSERT INTO itam.intake_capture(confirmation_key,asset_id,confirmed_by_actor_id,is_reversal,serial_number,source_code,
    config_source_code,vendor_system_code,enrichment_status_code,raw_vendor_response,confirmed_fields,captured_on,event_at,event_time_is_date_only)
    VALUES ($1,$2,$3,false,$4,10,$5,$6,$7,$8::jsonb,$9::jsonb,'2026-09-07','2026-09-07'::date::timestamp AT TIME ZONE 'Asia/Kolkata',true)`,
    [randomUUID(), hit.id, operator, hit.serial, c, v, s, r === null ? null : JSON.stringify(r), JSON.stringify({ ...blank, ram: '16 GB' })]);
   // Positive control in the same transaction: itam_app may insert the whole vendor tuple and the manual tuple at statement time.
   await insert(30, 10, SYNTHETIC_OUTCOME, { synthetic_fixture: true }); await insert(10, null, 10, null); control = true;
   await insert(config, vendor, status, raw);
  }), /intake_vendor_evidence/).then(() => assert.ok(control, 'the refusal came from the forged row, not the control')); };
  await forge(30, 10, SYNTHETIC_OUTCOME, null);                        // vendor tuple without its response
  await forge(10, 10, 10, { synthetic_fixture: true });                // vendor and response wearing the manual codes
  await forge(30, 10, 10, { synthetic_fixture: true });                // vendor row claiming 'without vendor data'
  await forge(30, null, 10, null);                                     // vendor-confirmed source with no vendor
  await forge(30, 50, SYNTHETIC_OUTCOME, { synthetic_fixture: true }); // a vendor the PRD does not name
  assert.deepEqual(await counts(), before);
 });
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, outbound_calls: outbound.length, synthetic_lookups: lookups.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
