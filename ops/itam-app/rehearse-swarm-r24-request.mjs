// R24 request/provisional-person integration against disposable PostgreSQL only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { createProvisionalDb } from '../../dist/db/adapters/provisional-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { confirmReconciliation } from '../../dist/services/provisional-person.js';
import {
  submitPortalRequest, verifyPortalRequest, decidePortalRequest, fulfilPortalRequest,
  executePortalRequest, listPortalRequests, DuplicateIdempotencyKeyError, RequestConflictError,
} from '../../dist/services/request-workflow.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r24_request_[a-z0-9_]+$/);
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
const requests = createRequestPortalDb(app);
const provisional = createProvisionalDb(app);
const suffix = randomUUID();
const ids = Object.fromEntries(['raiser', 'it2', 'manager', 'hiring', 'joiner']
  .map(name => [name, `r24-${name}-${suffix}`]));
const locationId = randomUUID();
const assetId = randomUUID();
const submissionKey = randomUUID();
const results = [];
let activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT
  (SELECT count(*)::int FROM request) requests,
  (SELECT count(*)::int FROM provisional_person) provisionals,
  (SELECT count(*)::int FROM request_event) events,
  (SELECT count(*)::int FROM movement) movements`)).rows[0];
const actor = person => ({ actor_employee_id: person, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 });
const beneficiary = {
  full_name: 'Synthetic R24 Joiner', start_date: '2026-09-15', role_text: 'Operations',
  level_text: '3A', location_text: 'Bengaluru', hiring_manager_person_id: ids.hiring,
};
const submitInput = { idempotency_key: submissionKey, requester_employee_id: ids.raiser,
  trigger_code: 30, sku_code: null, platform_choice: null, beneficiary, actor: actor(ids.raiser) };
const verdict = { selected_rung: 4, rungs: Array.from({ length: 5 }, (_, rung) => ({
  rung, outcome: rung === 4 ? 'passed' : 'unevaluable', reason_code: `synthetic_rung_${rung}`,
  reason_detail: 'Synthetic source observation for disposable acceptance',
})) };

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 35')).rows[0].n, 35);
  const hrms = Object.fromEntries(Object.keys(ids).map(name => [name, `R24-${name}-${suffix}`]));
  for (const name of Object.keys(ids)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
      company_email,status,office_city,date_of_joining,manager_hrms_id)
      VALUES($1,$2,$3,'Fixture',$4,$5,'Bengaluru','2026-09-01',$6)`,
    [ids[name], hrms[name], name, `${name}-${suffix}@example.invalid`, name === 'joiner' ? 'pending' : 'active',
      name === 'raiser' ? hrms.manager : name === 'joiner' ? hrms.hiring : null]);
  }
  for (const person of [ids.raiser, ids.it2]) await owner.query(
    'INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [person]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES
    ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',
    [locationId, `R24 request ${suffix}`, 'Bengaluru']);
  // M07 defines the permanent four-code catalogue but intentionally seeds no
  // business rows. Code 3 is the source-authorized role-derived SKU used by
  // the request evidence below; the fixture supplies only that required dial.
  await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed)
    VALUES(3,'Synthetic R24 request SKU',false)`);
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,false)`, [assetId, `R24${suffix.replaceAll('-', '').toUpperCase()}`]);
  await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: assetId, from_state_code: null,
    to_state_code: 110, action_code: 140, custodian_kind_code: 20, custodian_person_id: null,
    custodian_location_id: locationId, actor_kind_code: 10, actor_id: ids.raiser,
    origin_system_code: 10, movement_kind_code: 30, event_at: new Date(), attribute_delta: null }));

  let request;
  await check('concurrent identical submission creates one request and one provisional beneficiary', async () => {
    const [a, b] = await Promise.all([submitPortalRequest(requests, submitInput), submitPortalRequest(requests, submitInput)]);
    assert.equal(a.request.request_id, b.request.request_id);
    assert.equal(a.request.beneficiary_provisional_id, b.request.beneficiary_provisional_id);
    request = a;
    const rowCounts = await counts();
    assert.equal(rowCounts.requests, 1); assert.equal(rowCounts.provisionals, 1);
  });

  await check('changed idempotency replay is refused without any write', async () => {
    const before = await counts();
    await assert.rejects(() => submitPortalRequest(requests, { ...submitInput,
      beneficiary: { ...beneficiary, role_text: 'Changed role' } }), DuplicateIdempotencyKeyError);
    assert.deepEqual(await counts(), before);
  });

  request = await verifyPortalRequest(requests, { request_id: request.request.request_id,
    person_id: ids.it2, expected_state_code: 210, evidence: { evidence_ref: 'Synthetic HR confirmation',
      sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } });

  await check('combined requester, state, and provisional-beneficiary SQL filters select the one row', async () => {
    const rows = await listPortalRequests(requests, { requester_person_id: ids.raiser,
      request_state_code: 220, beneficiary_kind: 'provisional',
      beneficiary_id: request.request.beneficiary_provisional_id }, ids.raiser);
    assert.deepEqual(rows.map(row => row.request.request_id), [request.request.request_id]);
    assert.equal((await listPortalRequests(requests, { requester_person_id: ids.manager,
      request_state_code: 220, beneficiary_kind: 'provisional',
      beneficiary_id: request.request.beneficiary_provisional_id }, ids.raiser)).length, 0);
  });

  await check('raiser-chain manager and named hiring manager approvals are both required', async () => {
    request = await decidePortalRequest(requests, { request_id: request.request.request_id,
      person_id: ids.manager, expected_state_code: 220, action: 'approve' });
    assert.equal(request.stamp.request_state_code, 220);
    assert.ok(!request.allowed_actions.includes('approve'));
    assert.ok(!request.allowed_actions.includes('reject'));
    request = await decidePortalRequest(requests, { request_id: request.request.request_id,
      person_id: ids.hiring, expected_state_code: 220, action: 'approve' });
    assert.equal(request.stamp.request_state_code, 230);
    assert.deepEqual(request.events.filter(e => e.approval_leg === 'manager').map(e => e.actor_employee_id).sort(),
      [ids.manager, ids.hiring].sort());
  });

  request = await fulfilPortalRequest(requests, { request_id: request.request.request_id,
    person_id: ids.raiser, expected_state_code: 230, fulfilment: { evidence_ref: 'Synthetic stock observation',
      asset_id: assetId, city_confirmed: true, verdict } });

  await check('unreconciled execution refuses and creates no movement', async () => {
    const before = await counts();
    await assert.rejects(() => executePortalRequest(requests, { request_id: request.request.request_id,
      person_id: ids.raiser, expected_state_code: 250 }), RequestConflictError);
    assert.deepEqual(await counts(), before);
  });

  await check('human-confirmed pending beneficiary receives the issued asset', async () => {
    const receipt = await confirmReconciliation(provisional, { provisional_id: request.request.beneficiary_provisional_id,
      hrms_employee_id: hrms.joiner, idempotency_key: randomUUID(), actor_person_id: ids.hiring });
    assert.equal(receipt.reconciled_person_id, ids.joiner);
    request = await executePortalRequest(requests, { request_id: request.request.request_id,
      person_id: ids.raiser, expected_state_code: 250 });
    assert.equal(request.stamp.request_state_code, 260);
    const custody = (await owner.query('SELECT state_code,custodian_person_id FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0];
    assert.deepEqual(custody, { state_code: 120, custodian_person_id: ids.joiner });
    assert.equal((await listPortalRequests(requests, { beneficiary_kind: 'provisional',
      beneficiary_id: request.request.beneficiary_provisional_id }, ids.raiser)).length, 0);
    assert.deepEqual((await listPortalRequests(requests, { beneficiary_kind: 'reconciled',
      beneficiary_id: ids.joiner }, ids.raiser)).map(row => row.request.request_id), [request.request.request_id]);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'R24 request pipeline with actual itam_app PostgreSQL role',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([owner.end(), pool.end()]);
}
