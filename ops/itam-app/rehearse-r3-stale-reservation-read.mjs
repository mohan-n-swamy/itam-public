// Stale joiner reservation read (C55) through the real request, provisional and reservation services as itam_app only.
// It proves the read states facts and writes nothing, and that a reserved request already refuses cancellation.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createJoinerReservation, ReservationRefusedError } from '../../dist/services/joiner-reservation.js';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { createProvisionalDb } from '../../dist/db/adapters/provisional-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { confirmReconciliation } from '../../dist/services/provisional-person.js';
import { submitPortalRequest, verifyPortalRequest, decidePortalRequest, fulfilPortalRequest, executePortalRequest,
  readPortalRequest, RequestAccessError } from '../../dist/services/request-workflow.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_stale_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
}) };
const requests = createRequestPortalDb(app), reservations = createJoinerReservation(app), provisional = createProvisionalDb(app);
const suffix = randomUUID();
const ids = Object.fromEntries(['it', 'it2', 'manager', 'hiring', 'joiner', 'namedAdmin', 'otherAdmin'].map(name => [name, `r3s-${name}-${suffix}`]));
const hrms = Object.fromEntries(Object.keys(ids).map(name => [name, `R3S-${name}-${suffix}`]));
const locationId = randomUUID();
const results = [];
let activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM request_event) events, (SELECT count(*)::int FROM movement) movements,
  (SELECT count(*)::int FROM audit_event) audits, (SELECT count(*)::int FROM joiner_reservation) reservations`)).rows[0];
const verdict = { selected_rung: 4, rungs: Array.from({ length: 5 }, (_, rung) => ({ rung, outcome: rung === 4 ? 'passed' : 'unevaluable',
  reason_code: `synthetic_rung_${rung}`, reason_detail: 'Synthetic source observation for disposable acceptance' })) };
const stock = async () => {
  const asset_id = randomUUID(), serial = `R3S${randomUUID().replaceAll('-', '').toUpperCase()}`;
  await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [asset_id, serial]);
  const born = await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id, from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 20,
    custodian_person_id: null, custodian_location_id: locationId, actor_kind_code: 10, actor_id: ids.it, origin_system_code: 10, movement_kind_code: 30, event_at: new Date(), attribute_delta: null }));
  return { asset_id, serial, movement_id: born.movement_id };
};
// An approved trigger-30 request at 0250 for a named provisional joiner starting on the given India calendar date.
const approved = async (start_date, unit) => {
  let r = await submitPortalRequest(requests, { idempotency_key: randomUUID(), requester_employee_id: ids.it, trigger_code: 30, sku_code: null, platform_choice: null,
    beneficiary: { full_name: `Synthetic ${randomUUID()}`, start_date, role_text: 'Operations', level_text: '3A', location_text: 'Bengaluru', hiring_manager_person_id: ids.hiring },
    actor: { actor_employee_id: ids.it, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 } });
  r = await verifyPortalRequest(requests, { request_id: r.request.request_id, person_id: ids.it2, expected_state_code: 210,
    evidence: { evidence_ref: 'Synthetic HR confirmation', sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } });
  for (const person_id of [ids.manager, ids.hiring]) r = await decidePortalRequest(requests, { request_id: r.request.request_id, person_id, expected_state_code: 220, action: 'approve' });
  r = await fulfilPortalRequest(requests, { request_id: r.request.request_id, person_id: ids.it, expected_state_code: 230,
    fulfilment: { evidence_ref: 'Synthetic stock observation', asset_id: unit.asset_id, city_confirmed: true, verdict } });
  assert.equal(r.stamp.request_state_code, 250);
  return r;
};
const reserve = (r, unit) => reservations.reserve(r.request.request_id, { idempotency_key: randomUUID(), asset_id: unit.asset_id, expected_movement_id: unit.movement_id,
  expected_state_code: 250, physically_available: true, serial_number: unit.serial, sku_code: 3, sku_matches_confirmed: true,
  sku_match_evidence_ref: 'Synthetic catalogue comparison', reason: 'Synthetic confirmed upcoming hire' }, ids.it);
const listed = async () => (await reservations.stale(ids.it)).reservations;
const find = async reservation_id => (await listed()).find(row => row.reservation_id === reservation_id);

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=46')).rows[0].n, 1);
  for (const name of Object.keys(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city,date_of_joining,manager_hrms_id)
    VALUES($1,$2,$3,'Fixture',$4,$5,'Bengaluru','2026-09-01',$6)`, [ids[name], hrms[name], name, `${name}-${suffix}@example.invalid`, name === 'joiner' ? 'pending' : 'active',
    name === 'it' ? hrms.manager : name === 'joiner' ? hrms.hiring : null]);
  for (const person of [ids.it, ids.it2]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [person]);
  for (const person of [ids.namedAdmin, ids.otherAdmin]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [person]);
  await owner.query("UPDATE people_employee SET company_email='staff2@ops.example.org' WHERE person_id=$1", [ids.namedAdmin]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [locationId, `R3S stock ${suffix}`, 'Bengaluru']);
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(3,'Synthetic R3S request SKU',false)");
  // Calendar dates come from the database's India date, as the read compares them; no JS clock decides what has passed.
  const day = (await owner.query(`SELECT t::text today,(t-1)::text yesterday,(t+1)::text tomorrow FROM (SELECT (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date t) d`)).rows[0];

  const units = { future: await stock(), today: await stock(), past: await stock(), reconciled: await stock(), free: await stock() };
  const made = {};
  for (const [name, start] of [['future', day.tomorrow], ['today', day.today], ['past', day.yesterday], ['reconciled', day.yesterday]]) {
    const request = await approved(start, units[name]);
    made[name] = { request, receipt: await reserve(request, units[name]) };
  }
  await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city) VALUES($1,$2,'Synthetic','r3s-joined@example.invalid','active','Bengaluru')",
    [`r3s-joined-${suffix}`, `R3SJOINED-${suffix}`]);
  await confirmReconciliation(provisional, { provisional_id: made.reconciled.request.request.beneficiary_provisional_id, hrms_employee_id: `R3SJOINED-${suffix}`,
    idempotency_key: randomUUID(), actor_person_id: ids.hiring });

  await check('lists only the Reserved unit whose joiner start date passed unreconciled, with its recorded facts', async () => {
    const read = await reservations.stale(ids.it);
    assert.equal(read.as_of_date, day.today); assert.equal(read.truncated, false);
    assert.deepEqual(read.reservations.map(row => row.reservation_id), [made.past.receipt.reservation_id]);
    const row = read.reservations[0], request = made.past.request.request;
    assert.deepEqual({ ...row, reserved_at: null }, { reservation_id: made.past.receipt.reservation_id, request_id: request.request_id, request_ref: request.request_ref, request_state_code: 250,
      asset_id: units.past.asset_id, serial_number: units.past.serial, asset_tag: null, model: null, location_name: `R3S stock ${suffix}`,
      beneficiary_provisional_id: request.beneficiary_provisional_id, beneficiary_name: made.past.request.beneficiary.full_name, start_date: day.yesterday, reserved_at: null,
      reserve_movement_current: true, request_closed: false, start_date_passed_unreconciled: true });
    assert.equal(row.reserved_at, made.past.receipt.recorded_at);
    assert.ok(Object.keys(row).every(key => !/age|days|deadline|overdue|release|expires/i.test(key)), 'no duration, deadline or release is derived');
  });

  await check('the read writes nothing and runs as itam_app', async () => {
    const before = await counts(); await reservations.stale(ids.it); await reservations.stale(ids.namedAdmin);
    assert.deepEqual(await counts(), before);
    assert.deepEqual((await owner.query('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [units.past.asset_id])).rows[0], { state_code: 160 });
  });

  await check('only a live request operator reads: manager and unnamed administrator refuse, stale HR feed refuses', async () => {
    assert.equal((await reservations.stale(ids.namedAdmin)).reservations.length, 1);
    await assert.rejects(() => reservations.stale(ids.manager), error => error instanceof ReservationRefusedError && error.statusCode === 403);
    await assert.rejects(() => reservations.stale(ids.otherAdmin), error => error instanceof ReservationRefusedError && error.statusCode === 403);
    await assert.rejects(() => reservations.stale(`absent-${suffix}`), RequestAccessError);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    await assert.rejects(() => reservations.stale(ids.it), RequestAccessError);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
    assert.equal((await listed()).length, 1);
  });

  await check('a reserved request already refuses cancellation, so no policy-free guard is missing', async () => {
    // Positive control: the same approved shape without a reservation cancels from 0250.
    const free = await approved(day.tomorrow, units.free);
    assert.ok(free.allowed_actions.includes('cancel'));
    const cancelled = await decidePortalRequest(requests, { request_id: free.request.request_id, person_id: ids.it, expected_state_code: 250, action: 'cancel', reason: 'Synthetic withdrawal' });
    assert.equal(cancelled.stamp.request_state_code, 285);
    const before = await counts(), id = made.future.request.request.request_id;
    for (const person_id of [ids.it, ids.it2]) {
      assert.ok(!(await readPortalRequest(requests, id, person_id)).allowed_actions.includes('cancel'));
      await assert.rejects(() => decidePortalRequest(requests, { request_id: id, person_id, expected_state_code: 250, action: 'cancel', reason: 'Synthetic withdrawal' }), RequestAccessError);
    }
    assert.deepEqual(await counts(), before);
    assert.equal((await readPortalRequest(requests, id, ids.it)).stamp.request_state_code, 250);
    assert.equal(await find(made.future.receipt.reservation_id), undefined);
  });

  await check('a Reserved unit under a closed request is listed as that fact', async () => {
    // The services refuse this state (check above), so the fixture owner sets only the derived stamp. The read must still surface it if it ever exists.
    const id = made.future.request.request.request_id;
    assert.equal(await find(made.future.receipt.reservation_id), undefined);
    for (const closed of [280, 285, 290]) {
      await owner.query('UPDATE request_current SET request_state_code=$2 WHERE request_id=$1', [id, closed]);
      const row = await find(made.future.receipt.reservation_id);
      assert.deepEqual([row.request_state_code, row.request_closed, row.start_date_passed_unreconciled], [closed, true, false]);
    }
    await owner.query('UPDATE request_current SET request_state_code=250 WHERE request_id=$1', [id]);
    assert.equal(await find(made.future.receipt.reservation_id), undefined);
  });

  await check('reconciling the joiner, then issuing, removes the unit from the read without any release', async () => {
    assert.ok(await find(made.past.receipt.reservation_id));
    await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city) VALUES($1,$2,'Synthetic','r3s-late@example.invalid','active','Bengaluru')",
      [`r3s-late-${suffix}`, `R3SLATE-${suffix}`]);
    await confirmReconciliation(provisional, { provisional_id: made.past.request.request.beneficiary_provisional_id, hrms_employee_id: `R3SLATE-${suffix}`,
      idempotency_key: randomUUID(), actor_person_id: ids.hiring });
    assert.deepEqual(await listed(), []);
    const issued = await executePortalRequest(requests, { request_id: made.past.request.request.request_id, person_id: ids.it, expected_state_code: 250 });
    assert.equal(issued.stamp.request_state_code, 260);
    assert.deepEqual((await owner.query('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [units.past.asset_id])).rows[0], { state_code: 120 });
    assert.deepEqual(await listed(), []);
    assert.equal((await owner.query("SELECT count(*)::int n FROM state_transition WHERE domain_code='custody' AND from_state_code=160 AND to_state_code=110")).rows[0].n, 0);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'Stale joiner reservation read and existing cancellation refusal through actual itam_app PostgreSQL services',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([owner.end(), pool.end()]);
}
