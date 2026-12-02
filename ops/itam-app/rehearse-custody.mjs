// Actual custody commands/adapters against an explicitly guarded disposable local PostgreSQL database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { executeCustodyCommand, readCustodyAsset, listCustodyAssets, loanReturnBy } from '../../dist/services/custody-portal.js';
import { readPublishedPolicy } from '../../dist/services/policy-publication.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol)); assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [], suffix = randomUUID();
const people = Object.fromEntries(['it', 'it2', 'security', 'borrower', 'borrower2', 'outside', 'exited'].map(key => [key, `custody-${key}-${suffix}`]));
const sites = [randomUUID(), randomUUID()], actor = (who = people.it) => ({ kind: 'human', person_id: who });
let stage = 'startup';
function handle(intercept) {
  return { ...pool, transaction: work => pool.transaction(async tx => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(intercept ? { query: async (sql, params) => {
      const result = await tx.query(sql, params); await intercept(sql, params, tx); return result;
    } } : tx);
  }) };
}
const app = handle(), db = createCustodyPortalDb(app);
async function check(name, run) { stage = name; await run(); results.push({ name, pass: true }); }
async function counts(id) {
  return (await owner.query(`SELECT (SELECT count(*)::int FROM movement WHERE asset_id=$1) AS movements,
    (SELECT count(*)::int FROM audit_event WHERE entity_id=$1::text) AS audits,
    (SELECT count(*)::int FROM service_event WHERE asset_id=$1) AS service_events,
    (SELECT count(*)::int FROM wipe_disposal_event WHERE asset_id=$1) AS wipes`, [id])).rows[0];
}
async function stock(dataBearing = true) {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,$3)`, [id, `CUSTODY${randomUUID().replaceAll('-', '').toUpperCase()}`, dataBearing]);
  await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: null, to_state_code: 110,
    action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: sites[0],
    actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 30,
    event_at: new Date(Date.now() - 60_000), attribute_delta: null }));
  return id;
}
async function input(id, operation, extra = {}) {
  const current = await readCustodyAsset(db, actor(), id);
  return { asset_id: id, operation, idempotency_key: randomUUID(), expected_movement_id: current.expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic operator observation only', ...extra };
}
async function run(id, operation, extra = {}, who = people.it, target = db) {
  return executeCustodyCommand(target, actor(who), await input(id, operation, extra));
}
const grade = { inspection_grade: 'A', inspection_note: 'Synthetic boot, ports and physical condition inspected' };
async function wipe(id) {
  await run(id, 'backup_confirm', { backup_confirmed: true });
  return run(id, 'wipe_attest', { wipe_completed: true, method: 'Synthetic completed sanitisation attestation' });
}
async function preparePool(id) {
  await run(id, 'inspection_record', grade);
  if ((await readCustodyAsset(db, actor(), id)).data_bearing) await wipe(id);
  return run(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true });
}
function loanExtra(who = people.borrower) {
  const date = new Date(); date.setUTCDate(date.getUTCDate() + 30);
  return { borrower_person_id: who, loan_reason: 'Synthetic repair cover', basis_return_on: date.toISOString().slice(0, 10) };
}
async function waitForWaiter() {
  for (let n = 0; n < 100; n++) {
    if ((await owner.query("SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted")).rows[0].n > 0) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Competing transaction never actually waited on the shared custody lock');
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=25')).rows[0].n, 1, 'C36/M25 required');
  const policy = await app.transaction(tx => readPublishedPolicy(tx));
  const maximumDays = policy?.values['loaner.maximum_days'];
  assert.ok(Number.isInteger(maximumDays) && maximumDays > 0,
    'Run policy rehearsal first: a published loaner.maximum_days is required');
  for (const [key, id] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
      VALUES($1,$1,'Synthetic custody',$2,$3,'active','Bengaluru')`, [id, key, `${id}@example.invalid`]);
  }
  await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1", [people.exited]);
  for (const [person, role] of [[people.it,10], [people.it,50], [people.it2,10], [people.security,50], [people.exited,10]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person,role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (let n = 0; n < 2; n++) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',
    [sites[n], `Synthetic custody site ${n} ${suffix}`, n === 0 ? 'Bengaluru' : 'Hyderabad']);

  await check('dispatch holds origin accountability; individual serial-confirmed receipt establishes destination stock', async () => {
    const id = await stock(), request = await input(id, 'transfer_dispatch', { source_location_id: sites[0],
      destination_location_id: sites[1], carrier: 'Synthetic carrier', courier_reference: `TEST-${suffix}` });
    const dispatched = await executeCustodyCommand(db, actor(), request);
    assert.equal(dispatched.state_code, 170);
    const transit = await readCustodyAsset(db, actor(), id);
    assert.equal(transit.custodian_location_id, sites[0]); assert.equal(transit.transfer.destination_location_id, sites[1]);
    assert.ok((await listCustodyAssets(db, actor(), { view: 'transfers', limit: 100 })).rows.some(row => row.asset_id === id));
    const before = await counts(id);
    await assert.rejects(() => run(id, 'transfer_receive', { serial_number: 'WRONG', physically_present: true }), /CustodyReceiptSerialConflict/);
    assert.deepEqual(await counts(id), before);
    const received = await run(id, 'transfer_receive', { serial_number: transit.serial_number, physically_present: true });
    assert.equal(received.state_code, 110);
    assert.equal((await readCustodyAsset(db, actor(), id)).custodian_location_id, sites[1]);
    const after = await counts(id);
    assert.deepEqual(await executeCustodyCommand(db, actor(), request), dispatched);
    assert.deepEqual(await counts(id), after);
    await assert.rejects(() => executeCustodyCommand(db, actor(people.it2), request), /CustodyIdempotencyConflict/);
    await assert.rejects(() => executeCustodyCommand(db, actor(), { ...request, courier_reference: 'changed' }), /CustodyIdempotencyConflict/);
  });
  await check('pool requires actual grade A and fresh wipe; issue derives the date and return lands in inspection', async () => {
    const id = await stock();
    await assert.rejects(() => run(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true }), /LoanerGradeARequired/);
    await run(id, 'inspection_record', { ...grade, inspection_grade: 'B' });
    await assert.rejects(() => run(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true }), /LoanerGradeARequired/);
    await preparePool(id);
    const request = await input(id, 'loan_issue', loanExtra()), issued = await executeCustodyCommand(db, actor(), request);
    assert.equal(issued.state_code, 120); assert.equal(issued.loaner_return_by, loanReturnBy(request.observed_at, maximumDays));
    const held = await readCustodyAsset(db, actor(), id); assert.equal(held.custodian_person_id, people.borrower);
    assert.equal(held.movement_kind_code, 20);
    assert.equal((await run(id, 'loan_return', { location_id: sites[0] })).state_code, 190);
    const returned = await readCustodyAsset(db, actor(), id);
    assert.ok(returned.blockers.includes('WipeAttestationRequired'), 'A previous owner/cycle wipe must not carry forward');
    await assert.rejects(() => run(id, 'inspection_stock', { ...grade, ready_for_issue: true }), /CustodyReadinessRefused/);
    await wipe(id);
    await assert.rejects(() => run(id, 'wipe_verify', { wipe_verified: true }), /AttesterVerifierMatchError/);
    assert.equal((await run(id, 'wipe_verify', { wipe_verified: true }, people.security)).gate_event_ids.length, 1);
    assert.equal((await run(id, 'inspection_stock', { ...grade, ready_for_issue: true })).state_code, 110);
  });
  await check('inspection and repair append real service facts and require a new wipe after repair return', async () => {
    const id = await stock(); await preparePool(id); await run(id, 'loan_issue', loanExtra()); await run(id, 'loan_return', { location_id: sites[0] });
    const before = await counts(id);
    const sent = await run(id, 'inspection_repair', { ...grade, vendor_name: 'Synthetic repair vendor', repair_reference: 'REPAIR-TEST' });
    assert.equal(sent.state_code, 150); assert.equal(sent.service_event_ids.length, 2);
    const returned = await run(id, 'repair_return', { location_id: sites[0] });
    assert.equal(returned.state_code, 190); assert.equal(returned.service_event_ids.length, 1);
    assert.equal((await counts(id)).service_events, before.service_events + 3);
    const recorded = (await owner.query('SELECT actor_id FROM service_event WHERE event_id=ANY($1::uuid[])', [sent.service_event_ids])).rows;
    assert.ok(recorded.every(row => row.actor_id === people.it), 'Opaque HR person IDs survive the real service adapter');
  });
  await check('a permanently issued asset returns to physical inspection with its human audit', async () => {
    const id = await stock(false);
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: 110, to_state_code: 120,
      action_code: 10, custodian_kind_code: 10, custodian_person_id: people.borrower, custodian_location_id: null,
      actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 10,
      event_at: new Date(), attribute_delta: null }));
    const returned = await run(id, 'asset_return', { location_id: sites[0] });
    assert.equal(returned.state_code, 190);
    const recorded = (await owner.query('SELECT actor_person_id,delta FROM audit_event WHERE event_id=$1', [returned.audit_event_id])).rows[0];
    assert.equal(recorded.actor_person_id, people.it); assert.equal(recorded.delta.after.movement_id, returned.movement_id);
    assert.ok((await listCustodyAssets(db, actor(), { view: 'returns', limit: 100 })).rows.some(row => row.asset_id === id));
  });
  await check('reversed wipe and backup events do not satisfy current readiness or authorize later evidence', async () => {
    const id = await stock(); await run(id, 'inspection_record', grade); const attested = await wipe(id);
    await owner.query(`INSERT INTO wipe_disposal_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at,corrects_event_id)
      VALUES($1,$2,20,10,$3,clock_timestamp(),clock_timestamp(),$4)`, [randomUUID(),id,people.it,attested.gate_event_ids[0]]);
    assert.equal((await readCustodyAsset(db, actor(), id)).wipe_attested, false);
    await assert.rejects(() => run(id, 'wipe_verify', { wipe_verified: true }, people.security), /WipeAttestationRequired/);
    const backup = (await owner.query('SELECT event_id FROM wipe_disposal_event WHERE asset_id=$1 AND event_kind_code=10', [id])).rows[0].event_id;
    await owner.query(`INSERT INTO wipe_disposal_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at,corrects_event_id)
      VALUES($1,$2,10,10,$3,clock_timestamp(),clock_timestamp(),$4)`, [randomUUID(),id,people.it,backup]);
    await assert.rejects(() => run(id, 'wipe_attest', { wipe_completed: true, method: 'Synthetic actual attestation' }), /backup confirmed/);
  });
  await check('wrong role, exited operator/borrower and a different city all refuse before movement', async () => {
    const id = await stock(false); await preparePool(id); const before = await counts(id), command = await input(id, 'loan_issue', loanExtra());
    await assert.rejects(() => executeCustodyCommand(db, actor(people.outside), command), /CustodyAccessRefused/);
    await assert.rejects(() => executeCustodyCommand(db, actor(people.exited), command), /CustodyAccessRefused/);
    await assert.rejects(() => executeCustodyCommand(db, actor(), { ...command, borrower_person_id: people.exited }), /CustodyBorrowerUnavailable/);
    await owner.query("UPDATE people_employee SET office_city='Hyderabad' WHERE person_id=$1", [people.borrower]);
    await assert.rejects(() => executeCustodyCommand(db, actor(), command), /CustodyBorrowerUnavailable/);
    await owner.query("UPDATE people_employee SET office_city='Bengaluru' WHERE person_id=$1", [people.borrower]);
    assert.deepEqual(await counts(id), before);
  });
  await check('exit day remains active; passed dates and exited status refuse actor and borrower', async () => {
    const id = await stock(false); await preparePool(id);
    await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date WHERE person_id=ANY($1::text[])", [[people.it2, people.borrower2]]);
    try {
      const receipt = await run(id, 'loan_issue', loanExtra(people.borrower2), people.it2);
      assert.equal(receipt.state_code, 120);
      await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [people.it2]);
      await assert.rejects(() => readCustodyAsset(db, actor(people.it2), id), /CustodyAccessRefused/);
      const other = await stock(false); await preparePool(other);
      await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [people.borrower2]);
      await assert.rejects(() => run(other, 'loan_issue', loanExtra(people.borrower2)), /CustodyBorrowerUnavailable/);
    } finally {
      await owner.query("UPDATE people_employee SET date_of_exit=NULL,status='active' WHERE person_id=ANY($1::text[])", [[people.it2, people.borrower2]]);
    }
  });
  await check('audit failure rolls back movement and leaves no successful replay receipt', async () => {
    const id = await stock(false); await run(id, 'inspection_record', grade);
    const before = await counts(id), request = await input(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true });
    const failing = createCustodyPortalDb(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event\b/i.test(sql)) throw new Error('Injected audit failure'); }));
    await assert.rejects(() => executeCustodyCommand(failing, actor(), request), /Injected audit failure/);
    assert.deepEqual(await counts(id), before); assert.equal((await readCustodyAsset(db, actor(), id)).state_code, 110);
    assert.equal((await executeCustodyCommand(db, actor(), request)).state_code, 140);
  });
  await check('failure after the second repair fact rolls back all inspection/service writes', async () => {
    const id = await stock(false); await preparePool(id); await run(id, 'loan_issue', loanExtra()); await run(id, 'loan_return', { location_id: sites[0] });
    let inserted = 0;
    const failing = createCustodyPortalDb(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?service_event\b/i.test(sql) && ++inserted === 2) throw new Error('Injected service failure'); }));
    const request = await input(id, 'inspection_repair', { ...grade, vendor_name: 'Synthetic vendor', repair_reference: 'TEST-FAIL' }), before = await counts(id);
    await assert.rejects(() => executeCustodyCommand(failing, actor(), request), /Injected service failure/);
    assert.deepEqual(await counts(id), before); assert.equal((await readCustodyAsset(db, actor(), id)).state_code, 190);
  });
  await check('evidence and audit share a transaction even when custody does not change', async () => {
    const id = await stock(), before = await counts(id);
    const failing = createCustodyPortalDb(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event\b/i.test(sql)) throw new Error('Injected evidence audit failure'); }));
    await assert.rejects(() => run(id, 'backup_confirm', { backup_confirmed: true }, people.it, failing), /Injected evidence audit failure/);
    assert.deepEqual(await counts(id), before);
  });
  await check('two actual PostgreSQL transactions wait for the same last loaner; only one can issue', async () => {
    const id = await stock(false); await preparePool(id);
    const first = await input(id, 'loan_issue', loanExtra()), second = { ...first, idempotency_key: randomUUID(), ...loanExtra(people.borrower2) };
    const before = await counts(id); let release, entered;
    const held = new Promise(resolve => { release = resolve; }), atAudit = new Promise(resolve => { entered = resolve; });
    const holding = createCustodyPortalDb(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event\b/i.test(sql)) { entered(); await held; } }));
    const firstWrite = executeCustodyCommand(holding, actor(), first); await atAudit;
    const secondWrite = executeCustodyCommand(db, actor(), second).then(value => ({ value }), error => ({ error }));
    try { await waitForWaiter(); } finally { release(); }
    const [winner, loser] = await Promise.all([firstWrite, secondWrite]);
    assert.equal(winner.state_code, 120); assert.match(loser.error?.message ?? '', /CustodyVersionConflict/);
    const after = await counts(id); assert.equal(after.movements, before.movements+1); assert.equal(after.audits, before.audits+1);
  });
  await check('role revocation during a real custody lock wait is rechecked before committing', async () => {
    const id = await stock(false); await preparePool(id); const command = await input(id, 'loan_issue', loanExtra());
    let release, entered;
    const held = new Promise(resolve => { release = resolve; }), locked = new Promise(resolve => { entered = resolve; });
    const holder = app.transaction(async tx => { await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:'||$1::uuid::text,0))", [id]); entered(); await held; });
    await locked;
    const pending = executeCustodyCommand(db, actor(people.it2), command).then(value => ({ value }), error => ({ error }));
    try {
      await waitForWaiter();
      await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10', [people.it2]);
    } finally { release(); }
    await holder; assert.match((await pending).error?.message ?? '', /CustodyAccessRefused/);
    assert.equal((await readCustodyAsset(db, actor(), id)).state_code, 140);
  });
  await check('a Security bar recorded after selection blocks issue and cannot be hidden by a reversed lift', async () => {
    const id = await stock(false); await preparePool(id); const command = await input(id, 'loan_issue', loanExtra());
    for (const [kind, eventId] of [[10,randomUUID()], [20,randomUUID()]]) {
      await owner.query(`INSERT INTO bar_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at)
        VALUES($1,$2,$3,10,$4,clock_timestamp(),clock_timestamp())`, [eventId,id,kind,people.security]);
      if (kind === 20) await owner.query(`INSERT INTO bar_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at,corrects_event_id)
        VALUES($1,$2,20,10,$3,clock_timestamp(),clock_timestamp(),$4)`, [randomUUID(),id,people.security,eventId]);
    }
    await assert.rejects(() => executeCustodyCommand(db, actor(), command), /CustodyReadinessRefused/);
    assert.equal((await readCustodyAsset(db, actor(), id)).state_code, 140);
  });
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'custody commands using actual itam_app PostgreSQL transactions', checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, passed: results.length, error: error instanceof Error ? error.message : String(error) }));
  throw error;
} finally { await owner.end(); await pool.end(); }
