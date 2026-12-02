// Real transactions only. This runner requires a named disposable local database; it never reads DATABASE_URL.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import Fastify from 'fastify';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { readCustodyAsset, executeCustodyCommand } from '../../dist/services/custody-portal.js';
import { createReconciliationPortal } from '../../dist/services/reconciliation-portal.js';
import { registerReconciliationRoutes } from '../../dist/http/routes/reconciliation-routes.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol)); assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), suffix = randomUUID(), results = [], policyFixture = randomUUID();
const people = Object.fromEntries(['it', 'it2', 'security', 'holder', 'outside', 'exited'].map(key => [key, `recon-${key}-${suffix}`]));
const sites = [randomUUID(), randomUUID()], start = new Date(Date.now() - 3600_000).toISOString(), end = new Date(Date.now() + 3600_000).toISOString();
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
// An owner-created, test-only published-policy fixture exercises the real injected database reader.
// It is not a production dial or default; each runner invocation gets a distinct fixture ID.
const readPolicy = async tx => {
  const row = (await tx.query('SELECT version_id,minimum_coverage_percent FROM itam.rehearsal_coverage_policy WHERE fixture_id=$1', [policyFixture])).rows[0];
  return row ? { version_id: row.version_id, minimum_coverage_percent: Number(row.minimum_coverage_percent) } : null;
};
const app = handle(), portal = createReconciliationPortal(app, readPolicy), custody = createCustodyPortalDb(app);
const actor = { kind: 'human', person_id: people.it };
const command = (operation, extra = {}) => ({ operation, idempotency_key: randomUUID(), reason: 'Synthetic named physical drive evidence', ...extra });
async function check(name, run) { stage = name; await run(); results.push({ name, pass: true }); }
async function freshPeople() { await owner.query(`INSERT INTO sync_state(source,last_synced_at,status)
  VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`); }
async function publish(floor) { await owner.query(`INSERT INTO itam.rehearsal_coverage_policy(fixture_id,version_id,minimum_coverage_percent)
  VALUES($1,$2,$3) ON CONFLICT(fixture_id) DO UPDATE SET version_id=EXCLUDED.version_id,minimum_coverage_percent=EXCLUDED.minimum_coverage_percent`,
  [policyFixture, randomUUID(), floor]); }
async function asset(verified = true, holder = null) {
  const id = randomUUID(), serial = `RECON${randomUUID().replaceAll('-', '').toUpperCase()}`;
  await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [id, serial]);
  if (verified) {
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: null, to_state_code: 110,
      action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: sites[0],
      actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 30, event_at: new Date(Date.now() - 60_000), attribute_delta: null }));
    if (holder) await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: 110, to_state_code: 120,
      action_code: 10, custodian_kind_code: 10, custodian_person_id: holder, custodian_location_id: null,
      actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 10, event_at: new Date(Date.now() - 30_000), attribute_delta: null }));
  }
  return { id, serial };
}
async function open(assets, locations = sites, who = people.it) {
  const receipt = await portal.execute(command('open', { asset_ids: assets.map(row => row.id), site_ids: locations,
    scanner_person_ids: [people.it], window_start: start, window_end: end }), who);
  return receipt.cycle_id;
}
const walk = (id, operation, site = sites[0], target = portal) => target.execute(command(operation, { cycle_id: id, location_id: site }), people.it);
const scan = (id, item, site = sites[0], holder = null) => command('scan', { cycle_id: id, location_id: site,
  serial_number: item.serial, custodian_person_id: holder, observed_at: new Date().toISOString(), physically_present: true, custodian_checked: true });
async function counts(id) {
  return (await owner.query(`SELECT (SELECT count(*)::int FROM reconciliation_observation WHERE cycle_id=$1) AS observations,
    (SELECT count(*)::int FROM reconciliation_discrepancy_event WHERE cycle_id=$1) AS discrepancies,
    (SELECT count(*)::int FROM reconciliation_operation WHERE cycle_id=$1) AS operations,
    (SELECT count(*)::int FROM audit_event WHERE entity_id=$1::text AND action_code=390) AS audits,
    (SELECT count(*)::int FROM reconciliation_accuracy_report WHERE cycle_id=$1) AS reports,
    (SELECT count(*)::int FROM reconciliation_cycle_closure WHERE cycle_id=$1) AS closures`, [id])).rows[0];
}
async function custodyCommand(item, operation, fields) {
  const context = await readCustodyAsset(custody, actor, item.id);
  return executeCustodyCommand(custody, actor, { asset_id: item.id, operation, idempotency_key: randomUUID(),
    expected_movement_id: context.expected_movement_id, observed_at: new Date().toISOString(), evidence_ref: 'Synthetic physical transfer', ...fields });
}
function barrier() { let release; return { promise: new Promise(resolve => { release = resolve; }), release: () => release() }; }
async function waitForWaiter() {
  for (let n = 0; n < 100; n++) {
    if ((await owner.query("SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted")).rows[0].n > 0) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Competing real transaction never waited on an advisory lock');
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=28')).rows[0].n, 1, 'C39/M28 required');
  await owner.query(`CREATE TABLE IF NOT EXISTS itam.rehearsal_coverage_policy(fixture_id uuid PRIMARY KEY,version_id text NOT NULL,
    minimum_coverage_percent numeric NOT NULL CHECK(minimum_coverage_percent BETWEEN 0 AND 100))`);
  await owner.query('GRANT SELECT ON itam.rehearsal_coverage_policy TO itam_app');
  for (const [name, id] of Object.entries(people)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic reconciliation',$2,$3,'active','Bengaluru')`, [id,name,`${id}@example.invalid`]);
  for (const [person, role] of [[people.it,10], [people.it2,10], [people.security,50], [people.exited,10]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person,role]);
  }
  await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1", [people.exited]);
  await freshPeople();
  for (let n = 0; n < sites.length; n++) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',
    [sites[n], `Synthetic reconciliation site ${n} ${suffix}`, n === 0 ? 'Bengaluru' : 'Hyderabad']);
  const a = await asset(), missing = await asset(), held = await asset(true, people.holder), unverified = await asset(false), outside = await asset();
  let main;

  await check('open freezes actual movement and HR facts; unverified rows remain a separate checklist without inferred custody', async () => {
    const request = command('open', { asset_ids: [a.id,missing.id,held.id,unverified.id], site_ids: sites,
      scanner_person_ids: [people.it], window_start: start, window_end: end });
    const receipt = await portal.execute(request, people.it); main = receipt.cycle_id;
    const before = await counts(main); assert.deepEqual(await portal.execute(request, people.it), receipt); assert.deepEqual(await counts(main), before);
    const detail = await portal.detail(main, people.it);
    assert.equal(detail.checklist_count, 4); assert.equal(detail.in_scope_count, 3); assert.equal(detail.excluded_from_accuracy, 1);
    assert.equal(detail.population.find(row => row.asset_id === held.id).location_id, null);
    assert.equal(detail.population.find(row => row.asset_id === held.id).expected_city, 'Bengaluru');
    assert.equal(detail.accuracy.status, 'policy_unavailable'); assert.equal(detail.accuracy.accuracy_percent, null);
    assert.ok(detail.walks.every(row => row.observations === null));
    await asset(); assert.equal((await portal.detail(main, people.it)).checklist_count, 4);
    assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1', [receipt.audit_event_id])).rows[0].actor_person_id, people.it);
  });
  await check('physical scans are atomic, idempotent and scope-aware; actual city comparison does not invent a person-held office', async () => {
    await assert.rejects(() => portal.execute(scan(main,a),people.it), /ReconciliationWalkNotOpen/);
    await walk(main,'walk_start');
    const request = scan(main,a), receipt = await portal.execute(request,people.it), before = await counts(main);
    assert.deepEqual(await portal.execute(request,people.it), receipt); assert.deepEqual(await counts(main), before);
    await assert.rejects(() => portal.execute({...request,reason:'altered'},people.it), /ReconciliationIdempotencyConflict/);
    await assert.rejects(() => portal.execute(request,people.it2), /ReconciliationIdempotencyConflict/);
    await portal.execute(scan(main,held,sites[0],people.holder),people.it);
    await portal.execute(scan(main,outside),people.it);
    const unknown = await portal.execute(scan(main,{serial:`UNKNOWN${suffix.replaceAll('-','').toUpperCase()}`}),people.it);
    assert.equal(unknown.discrepancy_event_ids.length,1);
    const data = await portal.detail(main,people.it);
    assert.equal(data.covered_count,2); assert.equal(data.matched_count,2); assert.equal(data.in_scope_count,3);
    assert.equal(data.discrepancies.filter(row=>row.discrepancy_type_code===10).length,0);
    assert.equal(data.discrepancies.filter(row=>row.asset_id===held.id).length,0);
  });
  await check('absence only follows completed real walks; no floor and insufficient coverage leave no partial closure/report', async () => {
    await walk(main,'walk_complete');
    assert.equal((await portal.detail(main,people.it)).discrepancies.filter(row=>row.discrepancy_type_code===10).length,0);
    await walk(main,'walk_start',sites[1]); await walk(main,'walk_complete',sites[1]);
    const data = await portal.detail(main,people.it), rows = data.discrepancies.filter(row=>row.discrepancy_type_code===10);
    assert.equal(rows.length,1); assert.equal(rows[0].asset_id,missing.id); assert.equal(rows[0].can_resolve,false);
    const before = await counts(main);
    await assert.rejects(() => portal.execute(command('close',{cycle_id:main}),people.it), /ReconciliationCoveragePolicyUnavailable/);
    assert.deepEqual(await counts(main),before);
    await publish(75);
    await assert.rejects(() => portal.execute(command('close',{cycle_id:main}),people.it), /coverage.*below/);
    assert.deepEqual(await counts(main),before);
  });
  await check('a later named physical finding closes a new valid cycle and links provenance without closing historical Missing', async () => {
    const id = await open([missing],[sites[0]]); await walk(id,'walk_start');
    const sighting = await portal.execute(scan(id,missing),people.it); await walk(id,'walk_complete');
    const request = command('close',{cycle_id:id}), closed = await portal.execute(request,people.it);
    assert.ok(closed.report_id); assert.ok(closed.policy_version_id); assert.ok(closed.closed_at);
    assert.deepEqual(await portal.execute(request,people.it),closed);
    const report = await portal.detail(id,people.it); assert.equal(report.accuracy.status,'published'); assert.equal(report.accuracy.accuracy_percent,100);
    const original = (await portal.detail(main,people.it)).discrepancies.find(row=>row.asset_id===missing.id);
    assert.equal(original.resolved,false); assert.equal(original.follow_up_status,'seen_in_later_cycle');
    assert.equal(original.later_finding.observation_id,sighting.observation_id); assert.equal(original.later_finding.scanner_person_id,people.it);
    assert.equal(original.later_finding.cycle_id,id); assert.ok(original.later_finding.cycle_closed_at);
    const movement = (await owner.query('SELECT as_of_movement_id FROM asset_current_state WHERE asset_id=$1',[missing.id])).rows[0].as_of_movement_id;
    await assert.rejects(() => portal.execute(command('resolve',{cycle_id:main,discrepancy_event_id:original.discrepancy_event_id,movement_id:movement}),people.it), /ReconciliationMissingCannotClose/);
    await publish(60); assert.equal((await portal.detail(id,people.it)).accuracy.status,'stale');
    await portal.execute(command('close',{cycle_id:main}),people.it);
    assert.equal((await counts(main)).closures,1);
  });
  await check('discrepancy resolution requires a real effective correcting movement and appends a correlated human fact', async () => {
    const item = await asset(), id = await open([item]); await walk(id,'walk_start',sites[1]);
    const found = await portal.execute(scan(id,item,sites[1]),people.it);
    assert.equal(found.discrepancy_event_ids.length,1);
    const original = (await owner.query('SELECT as_of_movement_id FROM asset_current_state WHERE asset_id=$1',[item.id])).rows[0].as_of_movement_id;
    const request = command('resolve',{cycle_id:id,discrepancy_event_id:found.discrepancy_event_ids[0],movement_id:original});
    const before = await counts(id);
    await assert.rejects(() => portal.execute(request,people.it), /ReconciliationCorrectingMovementRequired|ReconciliationMovementDoesNotFixObservation/);
    assert.deepEqual(await counts(id),before);
    await custodyCommand(item,'transfer_dispatch',{source_location_id:sites[0],destination_location_id:sites[1],carrier:'Synthetic courier',courier_reference:'Synthetic reconciliation correction'});
    const received = await custodyCommand(item,'transfer_receive',{serial_number:item.serial,physically_present:true});
    const resolved = await portal.execute({...request,idempotency_key:randomUUID(),movement_id:received.movement_id},people.it);
    assert.equal((await portal.detail(id,people.it)).discrepancies[0].resolved,true);
    const row = (await owner.query('SELECT resolved_by_movement_id FROM reconciliation_discrepancy_event WHERE discrepancy_event_id=$1',[resolved.discrepancy_event_ids[0]])).rows[0];
    assert.equal(row.resolved_by_movement_id,received.movement_id);
    assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1',[resolved.audit_event_id])).rows[0].actor_person_id,people.it);
    assert.equal((await portal.detail(id,people.it)).population[0].location_id,sites[0], 'Frozen expected site is not silently updated');
  });
  await check('explicit empty holder mismatch and outside-site/roster/time guards cannot write custody', async () => {
    const id = await open([held],[sites[0]]); await walk(id,'walk_start');
    const beforeMoves = (await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1',[held.id])).rows[0].n;
    const mismatch = await portal.execute(scan(id,held),people.it);
    assert.equal((await portal.detail(id,people.it)).discrepancies[0].discrepancy_type_code,30); assert.equal(mismatch.discrepancy_event_ids.length,1);
    const before = await counts(id);
    await assert.rejects(() => portal.execute(scan(id,held,sites[1]),people.it), /ReconciliationSiteOutsideCycle/);
    await assert.rejects(() => portal.execute(scan(id,held),people.it2), /ReconciliationScannerNotAssigned/);
    await assert.rejects(() => portal.execute({...scan(id,held),observed_at:end},people.it), /ReconciliationObservationTimeRefused/);
    assert.deepEqual(await counts(id),before);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1',[held.id])).rows[0].n,beforeMoves);
  });
  await check('an audit failure rolls back observation, discrepancy and receipt in the actual transaction', async () => {
    const id = await open([a],[sites[0]]); await walk(id,'walk_start'); const before = await counts(id);
    const broken = createReconciliationPortal(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql)) throw new Error('synthetic audit failure'); }),readPolicy);
    await assert.rejects(() => broken.execute(scan(id,{serial:`BAD${suffix.replaceAll('-','').toUpperCase()}`}),people.it), /synthetic audit failure/);
    assert.deepEqual(await counts(id),before);
  });
  await check('two concurrent identical scans really wait and commit one observation, receipt and audit', async () => {
    const id = await open([a],[sites[0]]); await walk(id,'walk_start'); const request = scan(id,a), before = await counts(id);
    const entered = barrier(), release = barrier(); let held = false;
    const first = createReconciliationPortal(handle(async sql => { if (!held && /INSERT INTO\s+(?:itam\.)?reconciliation_observation/i.test(sql)) {
      held = true; entered.release(); await release.promise;
    } }),readPolicy);
    const p1 = first.execute(request,people.it); await entered.promise;
    const p2 = portal.execute(request,people.it); let pair;
    try { await waitForWaiter(); } finally { release.release(); pair = await Promise.all([p1,p2]); }
    assert.deepEqual(pair[0],pair[1]); const after = await counts(id);
    assert.equal(after.observations,before.observations+1); assert.equal(after.operations,before.operations+1); assert.equal(after.audits,before.audits+1);
  });
  await check('a computation waiting behind a scan observes its commit and timestamps the resulting report after the wait', async () => {
    const id = await open([a],[sites[0]]); await walk(id,'walk_start');
    const entered = barrier(), release = barrier(); let held = false;
    const first = createReconciliationPortal(handle(async sql => { if (!held && /INSERT INTO\s+(?:itam\.)?reconciliation_observation/i.test(sql)) {
      held = true; entered.release(); await release.promise;
    } }),readPolicy);
    const p1 = first.execute(scan(id,a),people.it); await entered.promise;
    const p2 = portal.execute(command('compute',{cycle_id:id}),people.it); let report;
    try { await waitForWaiter(); } finally { release.release(); await p1; report = await p2; }
    const data = await portal.detail(id,people.it);
    assert.equal(data.covered_count,1); assert.equal(data.accuracy.status,'published'); assert.equal(data.accuracy.report_id,report.report_id);
    assert.ok(Date.parse(data.accuracy.computed_at)>=Date.parse(data.observations[0].recorded_at));
  });
  await check('failed close audit rolls back both accuracy and closure, and the unchanged key can then succeed', async () => {
    const id = await open([a],[sites[0]]); await walk(id,'walk_start'); await portal.execute(scan(id,a),people.it); await walk(id,'walk_complete');
    const before = await counts(id), request = command('close',{cycle_id:id});
    const broken = createReconciliationPortal(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql)) throw new Error('synthetic close audit failure'); }),readPolicy);
    await assert.rejects(() => broken.execute(request,people.it), /synthetic close audit failure/);
    assert.deepEqual(await counts(id),before);
    const receipt = await portal.execute(request,people.it); assert.ok(receipt.report_id); assert.ok(receipt.closed_at);
    const after = await counts(id); assert.equal(after.reports,before.reports+1); assert.equal(after.closures,before.closures+1);
  });
  await check('a scan waiting behind actual closure rechecks cycle state and cannot land after close', async () => {
    const id = await open([a],[sites[0]]); await walk(id,'walk_start'); await portal.execute(scan(id,a),people.it); await walk(id,'walk_complete');
    const entered = barrier(), release = barrier(); let held = false;
    const first = createReconciliationPortal(handle(async sql => { if (!held && /INSERT INTO\s+(?:itam\.)?reconciliation_cycle_closure/i.test(sql)) {
      held = true; entered.release(); await release.promise;
    } }),readPolicy);
    const p1 = first.execute(command('close',{cycle_id:id}),people.it); await entered.promise;
    const p2 = portal.execute(scan(id,a),people.it).then(value=>({value}),error=>({error}));
    let result; try { await waitForWaiter(); } finally { release.release(); await p1; result = await p2; }
    assert.match(result.error?.name??'',/ReconciliationCycleClosed/); assert.equal((await counts(id)).observations,1);
  });
  await check('a role revoked while the operation waits is refused after acquiring the real lock', async () => {
    const id = await open([a],[sites[0]]), request = command('walk_start',{cycle_id:id,location_id:sites[0]}), before = await counts(id);
    await owner.query('BEGIN'); await owner.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`reconciliation-operation:${request.idempotency_key}`]);
    const pending = portal.execute(request,people.it).then(value=>({value}),error=>({error}));
    try { await waitForWaiter(); await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10 AND revoked_at IS NULL',[people.it]); }
    finally { await owner.query('COMMIT'); }
    const result = await pending; assert.match(result.error?.name??'',/ReconciliationAccessRefused/); assert.deepEqual(await counts(id),before);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[people.it]);
  });
  await check('reads and writes enforce current actual roles, exit-day semantics and fresh HR', async () => {
    const data = await portal.detail(main,people.security); assert.equal(data.allowed_operations.length,0);
    const options = await portal.options(people.it);
    assert.ok(options.sites.some(row=>row.location_id===sites[0]));
    assert.ok(options.scanners.some(row=>row.person_id===people.it));
    assert.ok(!options.scanners.some(row=>[people.security,people.outside,people.exited,people.holder].includes(row.person_id)));
    assert.deepEqual(options.allowed_operations,['open']); assert.deepEqual((await portal.options(people.security)).allowed_operations,[]);
    for (const who of [people.outside,people.exited]) await assert.rejects(() => portal.detail(main,who), /ReconciliationAccessRefused/);
    await assert.rejects(() => portal.execute(command('compute',{cycle_id:main}),people.security), /ReconciliationAccessRefused/);
    await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date WHERE person_id=$1",[people.it]);
    assert.ok(await portal.detail(main,people.it));
    await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1",[people.it]);
    await assert.rejects(() => portal.detail(main,people.it), /ReconciliationAccessRefused/);
    await owner.query("UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1",[people.it]);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    await assert.rejects(() => portal.detail(main,people.it), /ReconciliationAccessRefused/); await freshPeople();
  });
  await check('authenticated Fastify reads and named mutations use actual service/PG and reject a forged actor', async () => {
    const server = Fastify();
    registerReconciliationRoutes(server,{...portal,resolvePerson:async request=>{
      if(request.headers['x-rehearsal-person']!==people.it)throw new Error('Synthetic unauthenticated session');return people.it;
    }});
    try {
      assert.equal((await server.inject('/api/reconciliation/cycles')).statusCode,401);
      const headers = {'x-rehearsal-person':people.it};
      const options = await server.inject({url:'/api/reconciliation/options',headers});
      assert.equal(options.statusCode,200); assert.ok(options.json().scanners.some(row=>row.person_id===people.it));
      const page = await server.inject({url:'/api/reconciliation/cycles?limit=2',headers});
      assert.equal(page.statusCode,200); assert.equal(page.json().rows.length,2); assert.ok(page.json().next_cursor);
      const detail = await server.inject({url:`/api/reconciliation/cycles/${main}`,headers}); assert.equal(detail.statusCode,200);
      assert.equal(detail.json().checklist_count,4); assert.equal(detail.headers['cache-control'],'no-store');
      const observed=await server.inject({url:`/api/reconciliation/cycles/${main}/observations?limit=2`,headers});
      assert.equal(observed.statusCode,200);assert.equal(observed.json().rows.length,2);assert.ok(observed.json().next_cursor);
      const next=await server.inject({url:`/api/reconciliation/cycles/${main}/observations?limit=2&after=${observed.json().next_cursor}`,headers});
      assert.equal(next.statusCode,200);assert.equal(new Set([...observed.json().rows,...next.json().rows].map(row=>row.observation_id)).size,4);
      assert.ok(next.json().rows.every(row=>row.scanner_person_id===people.it));
      const response = await server.inject({method:'POST',url:'/api/reconciliation/operations',headers,payload:command('compute',{cycle_id:main})});
      assert.equal(response.statusCode,200); assert.ok(response.json().report_id);
      assert.equal((await server.inject({method:'POST',url:'/api/reconciliation/operations',headers,
        payload:{...command('compute',{cycle_id:main}),actor_id:people.it2}})).statusCode,400);
    } finally { await server.close(); }
  });
  await check('new population, walk and operation evidence cannot be rewritten or truncated by the app role', async () => {
    for (const table of ['reconciliation_population','reconciliation_walk_event','reconciliation_operation']) {
      await assert.rejects(() => app.transaction(tx=>tx.query(`DELETE FROM itam.${table} WHERE cycle_id=$1`,[main])), /permission denied|append-only/);
      await assert.rejects(() => app.transaction(tx=>tx.query(`TRUNCATE itam.${table}`)), /permission denied|append-only/);
    }
  });
  process.stdout.write(`${JSON.stringify({pass:true,database,checks:results.length,results},null,2)}\n`);
} catch(error) {
  process.stderr.write(`${JSON.stringify({pass:false,database,stage,checks:results.length,error:error.message,code:error.code??null,results},null,2)}\n`);
  process.exitCode=1;
} finally {
  await owner.query('ROLLBACK').catch(()=>{});
  await freshPeople().catch(()=>{});
  await pool.end(); await owner.end();
}
