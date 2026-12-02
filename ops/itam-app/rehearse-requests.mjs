// Actual request coordinator and adapters on a disposable local PostgreSQL database.
// The explicit guarded URL is mandatory; no production connection or real people.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestPortalDb, createCatalogDb } from '../../dist/db/adapters/door-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { getSkuDetailForCard } from '../../dist/services/catalog.js';
import {
  submitPortalRequest, readPortalRequest, listPortalRequests, verifyPortalRequest,
  decidePortalRequest, fulfilPortalRequest, executePortalRequest,
  RequestAccessError, DuplicateIdempotencyKeyError,
} from '../../dist/services/request-workflow.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [];
let activeCheck = 'startup';
const suffix = randomUUID();
const ids = Object.fromEntries(['employee', 'manager', 'l2', 'it', 'finance1', 'finance2', 'security', 'other', 'sysadmin']
  .map((name) => [name, `request-${name}-${suffix}`]));
const locationId = randomUUID();

function handle(intercept) {
  return { ...pool, transaction: (work) => pool.transaction(async (tx) => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(intercept ? { query: async (sql, params) => {
      const result = await tx.query(sql, params);
      await intercept(sql, params, tx);
      return result;
    } } : tx);
  }) };
}
const app = handle(), db = createRequestPortalDb(app);
async function check(name, work) { activeCheck = name; await work(); results.push({ name, pass: true }); }
async function counts() {
  return (await owner.query(`SELECT (SELECT count(*)::int FROM request_event) AS events,
    (SELECT count(*)::int FROM request_fulfilment_rung) AS rungs, (SELECT count(*)::int FROM movement) AS movements,
    (SELECT count(*)::int FROM audit_event) AS audits`)).rows[0];
}
const actor = (person = ids.employee) => ({ actor_employee_id: person, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 });
async function submit(overrides = {}, source = db) {
  return submitPortalRequest(source, { idempotency_key: randomUUID(), requester_employee_id: ids.employee,
    trigger_code: 30, sku_code: null, platform_choice: null, actor: actor(), ...overrides });
}
async function verify(read, evidence = {}, source = db) {
  return verifyPortalRequest(source, { request_id: read.request.request_id, person_id: ids.it, expected_state_code: 210,
    evidence: { evidence_ref: 'Synthetic verification fixture', sku_code: 3,
      facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true }, ...evidence } });
}
async function decide(read, who = ids.manager, action = 'approve', source = db) {
  return decidePortalRequest(source, { request_id: read.request.request_id, person_id: who,
    expected_state_code: read.stamp.request_state_code, action, ...(action === 'reject' ? { reason: 'Synthetic rejection reason' } : {}) });
}
function verdict(selected) {
  return { selected_rung: selected, rungs: Array.from({ length: selected + 1 }, (_, rung) => ({
    rung, outcome: rung === selected ? 'passed' : 'refused',
    reason_code: rung === selected ? 'synthetic_selection' : 'synthetic_refusal',
    reason_detail: `Synthetic operator evidence for rung ${rung}`,
  })) };
}
async function fulfil(read, assetId, source = db) {
  return fulfilPortalRequest(source, { request_id: read.request.request_id, person_id: ids.it,
    expected_state_code: read.stamp.request_state_code, fulfilment: { evidence_ref: 'Synthetic fulfilment fixture',
      ...(assetId ? { asset_id: assetId, city_confirmed: true } : {}), verdict: verdict(assetId ? 4 : 9) } });
}
async function execute(read, source = db) {
  return executePortalRequest(source, { request_id: read.request.request_id, person_id: ids.it, expected_state_code: 250 });
}
async function stock() {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES ($1,$2,10,true,false,true)`, [id, `REQUEST${randomUUID().replaceAll('-', '').toUpperCase()}`]);
  await app.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: null,
    to_state_code: 110, action_code: 140, custodian_kind_code: 20, custodian_person_id: null,
    custodian_location_id: locationId, actor_kind_code: 10, actor_id: ids.it, origin_system_code: 10,
    movement_kind_code: 30, event_at: new Date(), attribute_delta: null }));
  return id;
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS database')).rows[0].database, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=24')).rows[0].n, 1, 'M24 is required');
  for (const [name, id] of Object.entries(ids)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
      company_email,status,office_city,date_of_joining) VALUES ($1,$1,'Synthetic request',$2,$3,'active','Bengaluru',CURRENT_DATE)`,
    [id, name, `${id}@example.invalid`]);
  }
  await owner.query('UPDATE people_employee SET manager_hrms_id=$2,l2_manager_employee_id=$3 WHERE person_id=$1',
    [ids.employee, ids.manager, ids.l2]);
  for (const [person, code] of [[ids.it, 10], [ids.finance1, 40], [ids.finance2, 40], [ids.security, 50], [ids.sysadmin, 70]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,$2)', [person, code]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES ($1,$2,$3)',
    [locationId, `Synthetic request warehouse ${suffix}`, 'Bengaluru']);

  await check('four source-backed catalogue rows remain readable with unresolved prices', async () => {
    for (const code of [1, 2, 3, 4]) {
      const card = await app.transaction((tx) => getSkuDetailForCard(createCatalogDb(tx), code));
      assert.equal(card.sku_code, code); assert.ok(card.sku_alias); assert.equal(card.unit_price, 'NEEDS_LIVE_WIRE');
    }
  });
  await check('employee submit, IT verify, HR manager approval, stock selection and issue commit the actual journey', async () => {
    const assetId = await stock();
    const submitted = await submit();
    assert.equal(submitted.stamp.request_state_code, 210);
    assert.match(submitted.request.request_ref, /^REQ-\d{4}-\d{5}$/);
    const verified = await verify(submitted);
    assert.equal(verified.approvers[0].person_id, ids.manager);
    const approved = await decide(verified);
    assert.equal(approved.stamp.request_state_code, 230);
    const selected = await fulfil(approved, assetId);
    const issued = await execute(selected);
    assert.equal(issued.stamp.request_state_code, 260);
    assert.deepEqual(issued.events.filter((event) => event.event_kind === 'transition').map((event) => event.to_state_code), [210, 220, 230, 250, 260]);
    assert.ok(issued.events.every((event) => event.actor_employee_id !== null && [10, 20, 30].includes(event.actor_role_code)));
    const execution = issued.events.find((event) => event.event_kind === 'execution_attempt' && event.delta.movement_id);
    assert.ok(execution);
    const custody = (await owner.query('SELECT state_code,custodian_person_id FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0];
    assert.deepEqual(custody, { state_code: 120, custodian_person_id: ids.employee });
    const audit = (await owner.query('SELECT actor_person_id,request_id FROM audit_event WHERE entity_id=$1 AND action_code=10', [assetId])).rows[0];
    assert.deepEqual(audit, { actor_person_id: ids.it, request_id: issued.request.request_id });
    const replay = await submit({ idempotency_key: submitted.request.idempotency_key });
    assert.equal(replay.stamp.request_state_code, 260);
    assert.equal(replay.request.sku_code, 3);
  });
  await check('owner, actual manager and admin can read while admin cannot decide and outsiders stay refused', async () => {
    const pending = await verify(await submit()), requestId = pending.request.request_id;
    for (const person of [ids.other, ids.finance1]) {
      await assert.rejects(() => readPortalRequest(db, requestId, person), RequestAccessError);
      await assert.rejects(() => decide(pending, person), RequestAccessError);
      assert.ok(!(await listPortalRequests(db, {}, person)).some((read) => read.request.request_id === requestId));
    }
    const adminRead = await readPortalRequest(db, requestId, ids.sysadmin);
    assert.deepEqual(adminRead.allowed_actions, []);
    await assert.rejects(() => decide(pending, ids.sysadmin), RequestAccessError);
    for (const person of [ids.employee, ids.manager, ids.sysadmin]) assert.ok((await listPortalRequests(db, {}, person)).some((read) => read.request.request_id === requestId));
    await assert.rejects(() => decide(pending, ids.employee), RequestAccessError);
    await assert.rejects(() => submit({ idempotency_key: pending.request.idempotency_key, requester_employee_id: ids.other, actor: actor(ids.other) }),
      DuplicateIdempotencyKeyError);
  });
  await check('an exited manager falls through the supplied HR L2 relationship', async () => {
    await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [ids.manager]);
    try {
      const pending = await verify(await submit());
      assert.equal(pending.approvers[0].person_id, ids.l2);
      assert.equal(pending.approvers[0].leg_rule, 'L2');
      assert.equal((await decide(pending, ids.l2)).stamp.request_state_code, 230);
    } finally { await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1", [ids.manager]); }
  });
  for (const person of [ids.finance1, ids.finance2]) await check(`equal Finance member ${person === ids.finance1 ? 1 : 2} approves purchase then IT issues received stock`, async () => {
    const pending = await fulfil(await decide(await verify(await submit())));
    assert.equal(pending.stamp.request_state_code, 240);
    assert.deepEqual(pending.approvers.map((approver) => approver.person_id).filter((id) => [ids.finance1, ids.finance2].includes(id)).sort(), [ids.finance1, ids.finance2].sort());
    const approved = await decide(pending, person);
    assert.equal(approved.stamp.request_state_code, 250);
    await assert.rejects(() => execute(approved), /Record the purchased unit/);
    const selected = await fulfil(approved, await stock());
    assert.equal((await execute(selected)).stamp.request_state_code, 260);
  });
  await check('asset-linked repair evidence is attested by IT and routed through Security', async () => {
    const assetId = await stock();
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: assetId, from_state_code: 110,
      to_state_code: 120, action_code: 10, custodian_kind_code: 10, custodian_person_id: ids.employee,
      custodian_location_id: null, actor_kind_code: 10, actor_id: ids.it, origin_system_code: 10,
      movement_kind_code: 10, event_at: new Date(), attribute_delta: null }));
    const submitted = await submit({ trigger_code: 20, existing_asset_id: assetId, request_reason: 'Repeated verified repairs' });
    const verified = await verify(submitted, { asset_id: assetId, facts: { repairs_last_12_months: 3 } });
    const attestation = (await owner.query('SELECT it_actor_employee_id FROM request_attested_evidence WHERE request_id=$1', [submitted.request.request_id])).rows[0];
    assert.equal(attestation.it_actor_employee_id, ids.it);
    const securityPending = await decide(verified);
    assert.equal(securityPending.stamp.request_state_code, 225);
    assert.equal((await decide(securityPending, ids.security)).stamp.request_state_code, 230);
  });
  await check('projection failure rolls back approval and leaves the prior request state', async () => {
    const pending = await verify(await submit()), before = await counts();
    const failing = createRequestPortalDb(handle(async (sql) => {
      if (sql.includes('INSERT INTO request_current')) throw new Error('Injected request projection failure');
    }));
    await assert.rejects(() => decide(pending, ids.manager, 'approve', failing), /Injected request projection failure/);
    assert.deepEqual(await counts(), before);
    assert.equal((await readPortalRequest(db, pending.request.request_id, ids.employee)).stamp.request_state_code, 220);
  });
  await check('issue audit failure rolls back movement, custody and request execution together', async () => {
    const assetId = await stock(), pending = await fulfil(await decide(await verify(await submit())), assetId);
    const before = await counts();
    const failing = createRequestPortalDb(handle(async (sql) => {
      if (sql.includes('INSERT INTO audit_event')) throw new Error('Injected request audit failure');
    }));
    await assert.rejects(() => execute(pending, failing), /Injected request audit failure/);
    assert.deepEqual(await counts(), before);
    assert.equal((await owner.query('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0].state_code, 110);
    assert.equal((await readPortalRequest(db, pending.request.request_id, ids.employee)).stamp.request_state_code, 250);
  });
  await check('Security evidence arriving after stock selection blocks issue without manufacturing clearance', async () => {
    const assetId = await stock(), pending = await fulfil(await decide(await verify(await submit())), assetId);
    // Deliberately uninterpretable fixture code: the coordinator must never infer
    // that an unknown bar event represents clearance.
    await owner.query(`INSERT INTO bar_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at)
      VALUES ($1,$2,32767,10,$3,clock_timestamp(),clock_timestamp())`, [randomUUID(), assetId, ids.security]);
    const before = await counts();
    await assert.rejects(() => execute(pending), /requires resolution before issue/);
    assert.deepEqual(await counts(), before);
    assert.equal((await owner.query('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0].state_code, 110);
    assert.equal((await readPortalRequest(db, pending.request.request_id, ids.employee)).stamp.request_state_code, 250);
  });
  await check('two real PostgreSQL transactions contend for the last stock unit and only one issues', async () => {
    const assetId = await stock();
    const a = await fulfil(await decide(await verify(await submit())), assetId);
    const b = await fulfil(await decide(await verify(await submit())), assetId);
    let release, entered;
    const gate = new Promise((resolve) => { release = resolve; });
    const locked = new Promise((resolve) => { entered = resolve; });
    const blocking = createRequestPortalDb(handle(async (sql) => {
      if (sql.includes("'portal-custody:'")) { entered(); await gate; }
    }));
    const before = await counts(), first = execute(a, blocking);
    await locked;
    const second = execute(b);
    try {
      let waiting = false;
      for (let attempt = 0; attempt < 40 && !waiting; attempt++) {
        waiting = (await owner.query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND wait_event='advisory') AS waiting")).rows[0].waiting;
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 25));
      }
      assert.ok(waiting, 'competing request must actually wait on the shared custody lock');
    } finally { release(); }
    const outcomes = await Promise.all([first, second]);
    assert.deepEqual(outcomes.map((read) => read.stamp.request_state_code).sort(), [240, 260]);
    const after = await counts();
    assert.equal(after.movements - before.movements, 1); assert.equal(after.audits - before.audits, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1 AND action_code=10', [assetId])).rows[0].n, 1);
  });
  await check('revoked Finance membership and stale HR refuse writes; reject and cancel remain separate outcomes', async () => {
    const financePending = await fulfil(await decide(await verify(await submit())));
    await owner.query('UPDATE auth_role_member SET revoked_at=now() WHERE person_id=$1 AND role_code=40', [ids.finance1]);
    await assert.rejects(() => decide(financePending, ids.finance1), RequestAccessError);
    await owner.query("UPDATE sync_state SET last_synced_at=now()-interval '25 hours' WHERE source='hrms.employee_master'");
    await assert.rejects(() => decide(financePending, ids.finance2), RequestAccessError);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
    assert.equal((await decide(financePending, ids.finance2, 'reject')).stamp.terminal_outcome, 'rejected');
    assert.equal((await decide(await submit(), ids.employee, 'cancel')).stamp.terminal_outcome, 'cancelled');
  });
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'request coordinator using itam_app PostgreSQL adapters', checks: results.length, results,
    browser_session: 'not exercised by this database acceptance' }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled([owner.end(), pool.end()]); }
