// Joiner reservation through real request/provisional services and itam_app PostgreSQL only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createJoinerReservation } from '../../dist/services/joiner-reservation.js';
import { requestPortalTx } from '../../dist/db/adapters/door-adapters.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_joiner_[a-z0-9_]+$/);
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
const reservations=createJoinerReservation(app);
const provisional = createProvisionalDb(app);
const suffix = randomUUID();
const ids = Object.fromEntries(['raiser', 'it2', 'manager', 'hiring', 'joiner', 'namedAdmin', 'otherAdmin']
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
  for(const person of [ids.namedAdmin,ids.otherAdmin])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)',[person]);
  await owner.query("UPDATE people_employee SET company_email='staff2@ops.example.org' WHERE person_id=$1",[ids.namedAdmin]);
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

  let request; let reserveCommand; let reservationReceipt;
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

  reserveCommand={idempotency_key:randomUUID(),asset_id:assetId,expected_movement_id:(await owner.query('SELECT as_of_movement_id FROM asset_current_state WHERE asset_id=$1',[assetId])).rows[0].as_of_movement_id,
    expected_state_code:250,physically_available:true,serial_number:`R24${suffix.replaceAll('-', '').toUpperCase()}`,sku_code:3,sku_matches_confirmed:true,sku_match_evidence_ref:'Synthetic catalogue comparison',reason:'Synthetic confirmed upcoming hire'};
  await check('wrong serial, stale movement and unauthorized actor refuse without writes',async()=>{
    const before=await counts();
    await assert.rejects(()=>reservations.reserve(request.request.request_id,{...reserveCommand,serial_number:'WRONG'},ids.raiser));
    await assert.rejects(()=>reservations.reserve(request.request.request_id,{...reserveCommand,expected_movement_id:randomUUID()},ids.raiser));
    await assert.rejects(()=>reservations.reserve(request.request.request_id,reserveCommand,ids.manager));
    assert.deepEqual(await counts(),before);
  });
  await check('audit failure rolls back reserve movement and receipt',async()=>{
    const before=await counts(), failing={...app,transaction:work=>app.transaction(q=>work({query:(sql,args)=>{
      if(/INSERT INTO (itam\.)?audit_event/i.test(sql))throw Error('Synthetic audit failure');return q.query(sql,args);
    }}))};
    await assert.rejects(()=>createJoinerReservation(failing).reserve(request.request.request_id,reserveCommand,ids.raiser),/Synthetic audit failure/);
    assert.deepEqual(await counts(),before);
    assert.equal((await owner.query('SELECT count(*)::int n FROM joiner_reservation')).rows[0].n,0);
  });
  await check('same-attempt concurrent reserve is one movement and location remains physical custodian',async()=>{
    const before=await counts();
    const [a,b]=await Promise.all([reservations.reserve(request.request.request_id,reserveCommand,ids.raiser),reservations.reserve(request.request.request_id,reserveCommand,ids.raiser)]);
    assert.deepEqual(a,b);reservationReceipt=a;
    assert.equal((await counts()).movements,before.movements+1);
    const state=(await owner.query('SELECT state_code,custodian_location_id,custodian_person_id FROM asset_current_state WHERE asset_id=$1',[assetId])).rows[0];
    assert.deepEqual(state,{state_code:160,custodian_location_id:locationId,custodian_person_id:null});
    assert.equal(await app.transaction(q=>requestPortalTx(q).stockAvailable(assetId,{office_city:'Bengaluru'})),false);
    const read=await reservations.read(request.request.request_id,ids.hiring);assert.equal(read.reservation.reservation_id,a.reservation_id);
    await assert.rejects(()=>reservations.reserve(request.request.request_id,{...reserveCommand,reason:'Changed'},ids.raiser));
    await assert.rejects(()=>reservations.reserve(request.request.request_id,{...reserveCommand,idempotency_key:randomUUID()},ids.raiser));
  });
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
    const before=await counts();
    await owner.query("UPDATE catalog_sku SET spec_text='Changed specification' WHERE sku_code=3");
    await assert.rejects(()=>executePortalRequest(requests,{request_id:request.request.request_id,person_id:ids.raiser,expected_state_code:250}),/specification changed/);
    assert.deepEqual(await counts(),before);
    await owner.query("UPDATE catalog_sku SET spec_text='Synthetic R24 request SKU' WHERE sku_code=3");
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

  await check('completed reservation replay is unchanged and no-show release is absent',async()=>{
    assert.deepEqual(await reservations.reserve(request.request.request_id,reserveCommand,ids.raiser),reservationReceipt);
    assert.equal((await owner.query("SELECT count(*)::int n FROM state_transition WHERE domain_code='custody' AND from_state_code=160 AND to_state_code=110")).rows[0].n,0);
    await assert.rejects(()=>app.transaction(q=>q.query('DELETE FROM joiner_reservation')));
  });
  await check('replay refuses stale HR and revoked IT without replacing receipt',async()=>{
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    await assert.rejects(()=>reservations.reserve(request.request.request_id,reserveCommand,ids.raiser));
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10',[ids.raiser]);
    await assert.rejects(()=>reservations.reserve(request.request.request_id,reserveCommand,ids.raiser));
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[ids.raiser]);
    assert.deepEqual(await reservations.reserve(request.request.request_id,reserveCommand,ids.raiser),reservationReceipt);
  });
  const prepare=async(asset)=>{
    let r=await submitPortalRequest(requests,{...submitInput,idempotency_key:randomUUID(),beneficiary:{...beneficiary,full_name:`Synthetic ${randomUUID()}`}});
    r=await verifyPortalRequest(requests,{request_id:r.request.request_id,person_id:ids.it2,expected_state_code:210,evidence:{evidence_ref:'Synthetic HR',sku_code:3,facts:{new_joiner_confirmed:true,no_healthy_loaner_in_city:true}}});
    for(const person_id of [ids.manager,ids.hiring])r=await decidePortalRequest(requests,{request_id:r.request.request_id,person_id,expected_state_code:220,action:'approve'});
    return fulfilPortalRequest(requests,{request_id:r.request.request_id,person_id:ids.raiser,expected_state_code:230,fulfilment:{evidence_ref:'Synthetic stock',asset_id:asset,city_confirmed:true,verdict}});
  };
  await check('competing approved requests cannot reserve the same unit twice',async()=>{
    const asset=randomUUID(),serial=`RACE${randomUUID().replaceAll('-','')}`;
    await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)',[asset,serial]);
    const birth=await app.transaction(q=>createMovementDb(q).applyMovement({asset_id:asset,from_state_code:null,to_state_code:110,action_code:140,custodian_kind_code:20,custodian_person_id:null,custodian_location_id:locationId,actor_kind_code:10,actor_id:ids.raiser,origin_system_code:10,movement_kind_code:30,event_at:new Date(),attribute_delta:null}));
    const first=await prepare(asset),second=await prepare(asset);
    const attempts=[first,second].map(r=>reservations.reserve(r.request.request_id,{...reserveCommand,idempotency_key:randomUUID(),asset_id:asset,expected_movement_id:birth.movement_id,serial_number:serial},ids.raiser));
    const results=await Promise.allSettled(attempts);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.map(r=>r.status==='rejected'?r.reason.message:'ok')));
    assert.equal(results.filter(r=>r.status==='rejected').length,1);
    assert.equal((await owner.query('SELECT count(*)::int n FROM joiner_reservation WHERE asset_id=$1',[asset])).rows[0].n,1);
  });
  await check('named existing administrator can reserve and issue; arbitrary administrator cannot',async()=>{
    const asset=randomUUID(),serial=`ADMIN${randomUUID().replaceAll('-','')}`;
    await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)',[asset,serial]);
    const born=await app.transaction(q=>createMovementDb(q).applyMovement({asset_id:asset,from_state_code:null,to_state_code:110,action_code:140,custodian_kind_code:20,custodian_person_id:null,custodian_location_id:locationId,actor_kind_code:10,actor_id:ids.raiser,origin_system_code:10,movement_kind_code:30,event_at:new Date(),attribute_delta:null}));
    const request=await prepare(asset),cmd={...reserveCommand,idempotency_key:randomUUID(),asset_id:asset,expected_movement_id:born.movement_id,serial_number:serial};
    await assert.rejects(()=>reservations.reserve(request.request.request_id,cmd,ids.otherAdmin));
    await reservations.reserve(request.request.request_id,cmd,ids.namedAdmin);
    const joined=`admin-joiner-${randomUUID()}`,employee=`ADMINJOIN${randomUUID()}`;
    await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city) VALUES($1,$2,'Synthetic','joiner-synthetic@example.invalid','active','Bengaluru')",[joined,employee]);
    await confirmReconciliation(provisional,{provisional_id:request.request.beneficiary_provisional_id,hrms_employee_id:employee,idempotency_key:randomUUID(),actor_person_id:ids.hiring});
    const done=await executePortalRequest(requests,{request_id:request.request.request_id,person_id:ids.namedAdmin,expected_state_code:250});
    assert.equal(done.stamp.request_state_code,260);
    assert.equal((await owner.query('SELECT custodian_person_id FROM asset_current_state WHERE asset_id=$1',[asset])).rows[0].custodian_person_id,joined);
  });
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'Joiner reservation and exact employee reconciliation through actual itam_app PostgreSQL services',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([owner.end(), pool.end()]);
}
