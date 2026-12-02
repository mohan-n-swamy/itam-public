// Disposable PostgreSQL only: a loan linked to the fault report or request it covers, and the derived swap-back flag.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { executeCustodyCommand, readCustodyAsset } from '../../dist/services/custody-portal.js';
import { createFaultReports } from '../../dist/services/fault-report.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0]?.host ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_fault_loaner_linkage_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async q => {
  await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(q);
}) };
const db = createCustodyPortalDb(app), faults = createFaultReports(app), policy = createPolicyPublication(app);
const key = randomUUID(), ids = Object.fromEntries(['it', 'admin', 'reporter', 'other', 'requester', 'nocity', 'second', 'joiner'].map(name => [name, `r3-loan-${name}-${key}`]));
const sites = { bengaluru: randomUUID(), hyderabad: randomUUID() }, actor = { kind: 'human', person_id: ids.it };
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const movements = async id => (await owner.query('SELECT count(*)::int n FROM movement WHERE asset_id=$1', [id])).rows[0].n;
const writes = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM movement) movements,(SELECT count(*)::int FROM audit_event) audits,
  (SELECT count(*)::int FROM service_event) services`)).rows[0];
async function stock(site = sites.bengaluru) {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,false)`, [id, `R3LOAN${randomUUID().replaceAll('-', '').toUpperCase()}`]);
  await app.transaction(q => createMovementDb(q).applyMovement({ asset_id: id, from_state_code: null, to_state_code: 110, action_code: 140,
    custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: site, actor_kind_code: 10, actor_id: ids.it,
    origin_system_code: 10, movement_kind_code: 30, event_at: new Date(Date.now() - 120_000), attribute_delta: null }));
  return id;
}
const issue = (id, person, at = new Date(Date.now() - 60_000)) => app.transaction(q => createMovementDb(q).applyMovement({ asset_id: id, from_state_code: 110, to_state_code: 120,
  action_code: 10, custodian_kind_code: 10, custodian_person_id: person, custodian_location_id: null, actor_kind_code: 10, actor_id: ids.it,
  origin_system_code: 10, movement_kind_code: 10, event_at: at, attribute_delta: null }));
async function input(id, operation, extra = {}) {
  const now = await readCustodyAsset(db, actor, id);
  return { asset_id: id, operation, idempotency_key: randomUUID(), expected_movement_id: now.expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic operator observation only', ...extra };
}
const run = async (id, operation, extra = {}) => executeCustodyCommand(db, actor, await input(id, operation, extra));
const grade = { inspection_grade: 'A', inspection_note: 'Synthetic boot, ports and physical condition inspected' };
async function poolUnit(site) {
  const id = await stock(site); await run(id, 'inspection_record', grade);
  await run(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true }); return id;
}
const loan = (person, extra = {}) => { const date = new Date(); date.setUTCDate(date.getUTCDate() + 30);
  return { borrower_person_id: person, loan_reason: 'Synthetic cover', basis_return_on: date.toISOString().slice(0, 10), ...extra }; };
let counter = 70000 + Math.floor(Math.random() * 20000);
// Seeded as rehearse-provider-assignment.mjs seeds it: the product's own event chain, then its current row.
async function softwareProduct() {
  const product = `r3-loan-product-${randomUUID()}`; let previous = null;
  for (const state of [1210, 1220, 1230, 1240]) { const event = randomUUID(); await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
    product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
    admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
    VALUES($1,$2,$3,'Synthetic loan linkage software','fixture-vendor','Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
    'none','Fixture only','sso',$5,$6,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,
    [event, product, previous, ids.it, state, state === 1210 ? 10 : 20]); previous = event; }
  await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,
    data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
    SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
    admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`, [previous]);
  return { product, event: previous };
}
// extra.software makes it a software request (M47: no trigger_code, and its source context in the same transaction); extra.beneficiary_provisional_id names a joiner.
async function request(person, state, extra = {}) {
  const id = randomUUID();
  await owner.query('BEGIN');
  await owner.query(`INSERT INTO request(request_id,idempotency_key,request_ref,requester_employee_id,trigger_code,software_product_id,beneficiary_provisional_id,created_at)
    VALUES($1::uuid,$1::text,$2,$3,$4,$5,$6,clock_timestamp())`, [id, `REQ-2026-${counter++}`, person, extra.software ? null : 50,
    extra.software?.product ?? null, extra.beneficiary_provisional_id ?? null]);
  if (extra.software) await owner.query(`INSERT INTO software_request_context(request_id,product_id,product_event_id,product_snapshot,policy_snapshot,request_payload,recorded_at)
    VALUES($1,$2,$3,'{"synthetic":true}','{"synthetic":true}','{"synthetic":true}',clock_timestamp())`, [id, extra.software.product, extra.software.event]);
  await owner.query('INSERT INTO request_current(request_id,request_state_code,last_transition_at) VALUES($1,$2,clock_timestamp())', [id, state]);
  await owner.query('COMMIT');
  return id;
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number IN (25,49)')).rows[0].n, 2, 'C36/M25 custody and C58/M49 fault capture required');
  for (const [name, id] of Object.entries(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic',$2,$3,'active',$4)`, [id, name, `${id}@example.invalid`, name === 'nocity' ? null : 'Bengaluru']);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10),($2,70)', [ids.it, ids.admin]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (const [city, id] of Object.entries(sites)) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [id, `R3 loan ${city} ${key}`, city === 'bengaluru' ? 'Bengaluru' : 'Hyderabad']);
  const head = (await owner.query('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] ?? null;
  await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null,
    effective_on: indiaDateFromInstant(new Date().toISOString()), changes: { 'loaner.maximum_days': 14 }, reason: 'Synthetic cap for the disposable loan linkage rehearsal' }, ids.admin);
  const faulted = await stock(), held = await stock(); await issue(faulted, ids.reporter); await issue(held, ids.nocity);
  const report = await faults.capture({ idempotency_key: randomUUID(), asset_id: faulted, description: 'Synthetic failing disk' }, ids.reporter);
  const orphan = await faults.capture({ idempotency_key: randomUUID(), asset_id: held, description: 'Synthetic failing fan' }, ids.nocity);
  const first = await poolUnit(sites.bengaluru), second = await poolUnit(sites.bengaluru); await poolUnit(sites.hyderabad);
  const cityPool = (await owner.query(`SELECT count(*)::int n FROM asset a JOIN asset_current_state c USING(asset_id) JOIN asset_location l ON l.location_id=c.custodian_location_id AND l.active
    WHERE a.active AND a.merged_into_id IS NULL AND a.person_issuable AND c.state_code=140 AND lower(btrim(l.city))='bengaluru'`)).rows[0].n;

  await check('operator reads custody and city stock; the reporter is shown neither; a reporter with no HR city is a named gap, not zero', async () => {
    const seen = await faults.read(report.report_id, ids.it);
    assert.deepEqual([seen.loaner_view_available, seen.asset_custody.state_code, seen.linked_loans, seen.swap_back_due], [true, 120, [], false]);
    assert.ok(cityPool >= 2); assert.equal(seen.loaner_pool_in_reporter_city, cityPool);
    const own = await faults.read(report.report_id, ids.reporter);
    assert.deepEqual([own.loaner_view_available, own.asset_custody, own.linked_loans, own.swap_back_due, own.loaner_pool_in_reporter_city], [false, null, [], false, null]);
    assert.equal((await faults.read(orphan.report_id, ids.it)).loaner_pool_in_reporter_city, null);
  });
  let issued, command;
  await check('a loan issued for the report carries it in the movement and the audit; replay is the same receipt', async () => {
    command = await input(first, 'loan_issue', loan(ids.reporter, { fault_report_id: report.report_id }));
    issued = await executeCustodyCommand(db, actor, command);
    assert.equal(issued.state_code, 120); assert.ok(issued.loaner_return_by);
    const row = (await owner.query(`SELECT attribute_delta->'custody_operation'->>'fault_report_id' AS report,actor_id FROM movement WHERE movement_id=$1`, [issued.movement_id])).rows[0];
    assert.deepEqual([row.report, row.actor_id], [report.report_id, ids.it]);
    const audit = (await owner.query(`SELECT actor_person_id,delta->'after'->>'fault_report_id' AS report FROM audit_event WHERE event_id=$1`, [issued.audit_event_id])).rows[0];
    assert.deepEqual([audit.actor_person_id, audit.report], [ids.it, report.report_id]);
    const before = await writes();
    assert.deepEqual(await executeCustodyCommand(db, actor, command), issued);
    const { fault_report_id: _, ...unlinked } = command;
    await assert.rejects(() => executeCustodyCommand(db, actor, unlinked), /CustodyIdempotencyConflict/);
    assert.deepEqual(await writes(), before);
  });
  await check('an unknown report, another person\'s report and two bases at once are refused with no write', async () => {
    const before = await writes();
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(second, 'loan_issue', loan(ids.reporter, { fault_report_id: randomUUID() }))), /CustodyLoanBasisNotFound/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(second, 'loan_issue', loan(ids.other, { fault_report_id: report.report_id }))), /CustodyLoanBasisBorrowerConflict/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(second, 'loan_issue', loan(ids.reporter, { fault_report_id: report.report_id, request_id: randomUUID() }))), /CustodyInputRefusedError/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(second, 'loan_issue', loan(ids.reporter, { fault_report_id: 'FR-1' }))), /CustodyInputRefusedError/);
    assert.deepEqual(await writes(), before); assert.equal((await readCustodyAsset(db, actor, second)).state_code, 140);
  });
  await check('one open loaner per basis: a second pool unit for the covered report is refused by the server with no write', async () => {
    const before = await writes();
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(second, 'loan_issue', loan(ids.reporter, { fault_report_id: report.report_id }))), /CustodyLoanBasisAlreadyCovered/);
    assert.deepEqual(await writes(), before); assert.equal((await readCustodyAsset(db, actor, second)).state_code, 140);
  });
  await check('the open loan shows on the report and on the loaner, not due while the faulted unit is out for repair', async () => {
    await run(faulted, 'asset_return', { location_id: sites.bengaluru });
    await run(faulted, 'inspection_repair', { ...grade, inspection_grade: 'C', vendor_name: 'Synthetic repair vendor', repair_reference: `REPAIR-${key}` });
    const seen = await faults.read(report.report_id, ids.it);
    assert.equal(seen.asset_custody.state_code, 150); assert.equal(seen.swap_back_due, false); assert.equal(seen.linked_loans.length, 1);
    const [linked] = seen.linked_loans;
    assert.deepEqual([linked.movement_id, linked.loaner_asset_id, linked.borrower_person_id, linked.open, linked.basis_landed_at, linked.swap_back_due, linked.loaner_return_by],
      [issued.movement_id, first, ids.reporter, true, null, false, issued.loaner_return_by]);
    assert.deepEqual((await readCustodyAsset(db, actor, first)).loan_link, { kind: 'fault_report', id: report.report_id, basis_landed_at: null, swap_back_due: false });
    assert.equal((await readCustodyAsset(db, actor, second)).loan_link, null);
  });
  await check('repair return flags swap-back; the flag moves nothing and leaves the return-by date alone', async () => {
    const loanerMovements = await movements(first);
    await run(faulted, 'repair_return', { location_id: sites.bengaluru });
    const before = await writes(), seen = await faults.read(report.report_id, ids.it), context = await readCustodyAsset(db, actor, first);
    assert.equal(seen.swap_back_due, true); assert.equal(seen.linked_loans[0].swap_back_due, true); assert.ok(seen.linked_loans[0].basis_landed_at);
    assert.equal(context.loan_link.swap_back_due, true); assert.equal(context.loan_link.basis_landed_at, seen.linked_loans[0].basis_landed_at);
    assert.deepEqual([context.state_code, context.loaner_return_by, context.custodian_person_id], [120, issued.loaner_return_by, ids.reporter]);
    assert.equal(await movements(first), loanerMovements); assert.deepEqual(await writes(), before);
  });
  await check('a returned loaner is no longer open or due, and the report keeps its history', async () => {
    await run(first, 'loan_return', { location_id: sites.bengaluru });
    const seen = await faults.read(report.report_id, ids.it);
    assert.deepEqual([seen.swap_back_due, seen.linked_loans.length, seen.linked_loans[0].open, seen.linked_loans[0].swap_back_due, seen.linked_loans[0].loaner_return_by], [false, 1, false, false, null]);
    assert.equal((await readCustodyAsset(db, actor, first)).loan_link, null);
  });
  await check('the returned unit restocked and issued to someone else in the ordinary way does not reopen the old loan', async () => {
    await run(first, 'inspection_stock', { ...grade, ready_for_issue: true });
    await issue(first, ids.other, new Date());
    const holder = await readCustodyAsset(db, actor, first);
    assert.deepEqual([holder.state_code, holder.custodian_person_id, holder.loan_link], [120, ids.other, null]);
    const seen = await faults.read(report.report_id, ids.it), [old] = seen.linked_loans;
    assert.deepEqual([seen.swap_back_due, seen.linked_loans.length, old.open, old.swap_back_due, old.loaner_return_by], [false, 1, false, false, null]);
  });
  await check('with the old loan closed the report can be covered again, and a faulted unit returned straight to stock also flags swap-back', async () => {
    const faultedTwo = await stock(); await issue(faultedTwo, ids.second);
    const reportTwo = await faults.capture({ idempotency_key: randomUUID(), asset_id: faultedTwo, description: 'Synthetic flickering panel' }, ids.second);
    const cover = await poolUnit(sites.bengaluru);
    await run(cover, 'loan_issue', loan(ids.second, { fault_report_id: reportTwo.report_id }));
    await run(faultedTwo, 'asset_return', { location_id: sites.bengaluru });
    assert.equal((await faults.read(reportTwo.report_id, ids.it)).swap_back_due, false);
    await run(faultedTwo, 'inspection_stock', { ...grade, ready_for_issue: true });
    const seen = await faults.read(reportTwo.report_id, ids.it);
    assert.deepEqual([seen.asset_custody.state_code, seen.swap_back_due, seen.linked_loans[0].open], [110, true, true]);
    assert.equal((await readCustodyAsset(db, actor, cover)).loan_link.swap_back_due, true);
    const again = await poolUnit(sites.bengaluru);
    assert.equal((await run(again, 'loan_issue', loan(ids.reporter, { fault_report_id: report.report_id }))).state_code, 120);
    assert.deepEqual((await faults.read(report.report_id, ids.it)).linked_loans.map(l => l.open), [false, true]);
  });
  await check('awaiting-new: a loan bound to a live hardware request is due once that request\'s own issue movement lands', async () => {
    const open = await request(ids.requester, 270);
    const bound = await run(second, 'loan_issue', loan(ids.requester, { request_id: open }));
    assert.equal(bound.state_code, 120);
    assert.deepEqual((await readCustodyAsset(db, actor, second)).loan_link, { kind: 'request', id: open, basis_landed_at: null, swap_back_due: false });
    const third = await poolUnit(sites.bengaluru), before = await writes();
    // Draft and every terminal outcome (issued, component upgraded, rejected, cancelled, expired), then a software request in a live state.
    for (const state of [205, 260, 265, 280, 285, 290]) { const closed = await request(ids.requester, state);
      await assert.rejects(async () => executeCustodyCommand(db, actor, await input(third, 'loan_issue', loan(ids.requester, { request_id: closed }))), /CustodyLoanBasisClosed/, `state ${state}`); }
    const software = await request(ids.requester, 250, { software: await softwareProduct() });
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(third, 'loan_issue', loan(ids.requester, { request_id: software }))), /CustodyLoanBasisClosed/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(third, 'loan_issue', loan(ids.requester, { request_id: open }))), /CustodyLoanBasisAlreadyCovered/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(third, 'loan_issue', loan(ids.other, { request_id: open }))), /CustodyLoanBasisBorrowerConflict/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(third, 'loan_issue', loan(ids.requester, { request_id: randomUUID() }))), /CustodyLoanBasisNotFound/);
    assert.deepEqual(await writes(), before);
    const fresh = await stock(), landed = await issue(fresh, ids.requester), loanerMovements = await movements(second);
    await owner.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
      VALUES($1,'execution_attempt',NULL,NULL,NULL,$2,10,10,clock_timestamp(),$3)`, [open, ids.it, JSON.stringify({ version: 1, movement_id: landed.movement_id, asset_id: fresh })]);
    const context = await readCustodyAsset(db, actor, second);
    assert.deepEqual([context.loan_link.kind, context.loan_link.id, context.loan_link.swap_back_due, context.state_code, context.loaner_return_by], ['request', open, true, 120, bound.loaner_return_by]);
    assert.ok(context.loan_link.basis_landed_at); assert.equal(await movements(second), loanerMovements);
  });
  await check('a joiner request lends to the reconciled person only; an unreconciled joiner has no borrower to match', async () => {
    const joiner = async reconciled => { const id = randomUUID();
      await owner.query(`INSERT INTO provisional_person(provisional_id,full_name,start_date,hiring_manager_person_id,created_by_person_id,reconciled_person_id,
        confirmed_by_person_id,confirmed_at,confirmation_key,confirmed_hrms_employee_id,confirm_audit_event_id,created_at)
        VALUES($1,'Synthetic Joiner',current_date,$2,$2,$3,$4,$5,$6,$3,$7,clock_timestamp())`, [id, ids.it, reconciled, reconciled && ids.it,
        reconciled && new Date(), reconciled && randomUUID(), reconciled && randomUUID()]); return id; };
    const pending = await request(ids.requester, 230, { beneficiary_provisional_id: await joiner(null) });
    const live = await request(ids.requester, 230, { beneficiary_provisional_id: await joiner(ids.joiner) });
    const unit = await poolUnit(sites.bengaluru), before = await writes();
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(unit, 'loan_issue', loan(ids.requester, { request_id: live }))), /CustodyLoanBasisBorrowerConflict/);
    await assert.rejects(async () => executeCustodyCommand(db, actor, await input(unit, 'loan_issue', loan(ids.joiner, { request_id: pending }))), /CustodyLoanBasisBorrowerConflict/);
    assert.deepEqual(await writes(), before);
    assert.equal((await run(unit, 'loan_issue', loan(ids.joiner, { request_id: live }))).state_code, 120);
    assert.deepEqual((await readCustodyAsset(db, actor, unit)).loan_link, { kind: 'request', id: live, basis_landed_at: null, swap_back_due: false });
  });
  assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
  console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error?.stack ?? error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
