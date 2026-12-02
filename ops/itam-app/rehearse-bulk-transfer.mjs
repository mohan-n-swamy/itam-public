// Disposable local PostgreSQL only; run before a policy rehearsal schedules future publications.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { readCustodyAsset } from '../../dist/services/custody-portal.js';
import { approveBulkOverride } from '../../dist/services/bulk-approval.js';
import { createBulkTransferOperation } from '../../dist/services/bulk-transfer.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { uploadJob, parseJob, validateJob, dryRunJob, confirmJob, executeJob } from '../../dist/services/bulk-runner.js';
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url']); const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app'); return work(tx);
}) };
const FinanceLead = `bulk-FinanceLead-${randomUUID()}`, otherFinance = `bulk-finance-${randomUUID()}`;
const actor = `bulk-it-${randomUUID()}`, outsider = `bulk-other-${randomUUID()}`, sites = [randomUUID(),randomUUID()];
const operation = 'Asset transfer between sites', domain = createBulkTransferOperation();
const deps = { db: createBulkRunnerDb(app), operations: { [operation]: domain }, validators: {}, dryRunComputers: {}, singleItemServices: {} };
const custody = createCustodyPortalDb(app), policy = createPolicyPublication(app), results = [];
let stage = 'setup';
async function check(name, work) { stage = name; await work(); results.push({ name, result: 'PASS' }); }
async function publish(value) {
  const state = await policy.read(actor);
  return policy.execute({ operation:'publish',idempotency_key:randomUUID(),expected_version_id:state.head?.version_id??null,
    effective_on:indiaToday(),changes:{'bulk.failure_threshold_percent':value},reason:'Synthetic bulk acceptance policy only' },actor);
}
async function counts() { return (await owner.query(`SELECT (SELECT count(*)::int FROM movement) AS movements,
  (SELECT count(*)::int FROM audit_event WHERE entity_type_code=30) AS audits`)).rows[0]; }
async function command(asset_id, kind) {
  const current = await readCustodyAsset(custody,{kind:'human',person_id:actor},asset_id);
  return { asset_id, operation:kind, idempotency_key:randomUUID(), expected_movement_id:current.expected_movement_id,
    observed_at:new Date().toISOString(),evidence_ref:'Synthetic individual physical observation',
    ...(kind==='transfer_dispatch' ? {source_location_id:sites[0],destination_location_id:sites[1],carrier:'Synthetic carrier',courier_reference:'Synthetic receipt'}
      : {serial_number:current.serial_number,physically_present:true}) };
}
async function prepare(rows, kind='transfer_dispatch', location=sites[0]) {
  const job_id=`BJ-${randomUUID()}`;
  await uploadJob(deps,{job_id,file_digest:randomUUID(),operation_type:operation,
    declared_scope:JSON.stringify({operation:kind,location_id:location}),natural_key_column:'asset_id',actor,idempotency_key:randomUUID()});
  await parseJob(deps,{job_id,column_mapping:{asset_id:'asset_id'},natural_key_column:'asset_id',actor});
  await validateJob(deps,{job_id,rows,actor}); return job_id;
}
const preview = (job_id,rows) => dryRunJob(deps,{job_id,rows,actor,addressed_scope_count:999999,scope_as_at:new Date('2000-01-01')});
async function commit(job_id, rows, dry) {
  await confirmJob(deps,{job_id,dry_run_id:dry.dry_run_id,confirmer:actor,written_reason:'Reviewed each synthetic transfer and its evidence'});
  return executeJob(deps,{job_id,rows,actor});
}
try {
  await owner.connect();
  for (const person of [actor,outsider,FinanceLead,otherFinance]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic bulk',$2,'active','Bengaluru')`,[person,person===FinanceLead?'staff1@ops.example.org':`${person}@example.invalid`]);
  for (const person of [FinanceLead,otherFinance]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,40)',[person]);
  for (const role of [10,70]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[actor,role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (const site of sites) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[site,`Synthetic bulk ${site}`,'Bengaluru']);
  const ids=[randomUUID(),randomUUID()];
  for(const id of ids) {
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES($1,$2,10,true,false,false)`,[id,`BULK-${id}`]);
    await app.transaction(tx=>createMovementDb(tx).applyMovement({asset_id:id,from_state_code:null,to_state_code:110,action_code:140,
      custodian_kind_code:20,custodian_person_id:null,custodian_location_id:sites[0],actor_kind_code:10,actor_id:actor,
      origin_system_code:10,movement_kind_code:30,event_at:new Date(Date.now()-60000),attribute_delta:null}));
  }
  const dispatch=await command(ids[0],'transfer_dispatch'),rows=[{natural_key_value:ids[0],data:dispatch}],job=await prepare(rows);
  await check('unset and above-bar policy refuse despite caller-forged denominator',async()=>{
    const before=await counts();
    await assert.rejects(()=>preview(job,rows),/NEEDS_LIVE_WIRE/);
    await publish(20); const dry=await preview(job,rows);
    assert.equal(dry.blast_radius_count,1); assert.equal(dry.addressed_scope_count,2);
    await assert.rejects(()=>confirmJob(deps,{job_id:job,dry_run_id:dry.dry_run_id,confirmer:actor,written_reason:'Reason is not approval'}),/requires FinanceLead/);
    for(const denied of [actor,outsider,otherFinance]) await assert.rejects(()=>approveBulkOverride(deps,{job_id:job,dry_run_id:dry.dry_run_id,actor:denied,reason:'Synthetic review'}),/Only active FinanceLead/);
    const audits=(await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE action_code=520')).rows[0].n;
    for(const corrupted of [null,'malformed']) {
      const badDeps={...deps,db:createBulkRunnerDb({...app,transaction:work=>app.transaction(tx=>work({query:(sql,params)=>
        tx.query(sql,sql.includes('INSERT INTO itam.bulk_job_override')?params.map((value,index)=>index===8?corrupted:value):params)
      }))})};
      await assert.rejects(()=>approveBulkOverride(badDeps,{job_id:job,dry_run_id:dry.dry_run_id,actor:FinanceLead,reason:'Synthetic guarded insert'}),/complete bound evidence/);
    }
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE action_code=520')).rows[0].n,audits);

    assert.deepEqual(await counts(),before);
  });
  await check('readonly preview uses real scope and dispatch commits exact movement and audit IDs',async()=>{
    const before=await counts(),dry=await preview(job,rows);
    const approvalInput={job_id:job,dry_run_id:dry.dry_run_id,actor:FinanceLead,reason:'Reviewed synthetic above-limit dispatch'};
    const approval=await approveBulkOverride(deps,approvalInput);
    assert.equal((await approveBulkOverride(deps,approvalInput)).override_id,approval.override_id);
    assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1',[approval.audit_event_id])).rows[0].actor_person_id,FinanceLead);
    assert.equal(dry.addressed_scope_count,2); assert.equal(dry.n_updated,1); assert.deepEqual(await counts(),before);
    assert.equal(dry.row_diff[0].after.state_code,170); assert.equal(dry.row_diff[0].after.bulk_policy.status,'published');
    const result=await commit(job,rows,dry); assert.equal(result[0].outcome,'applied');
    assert.ok(result[0].movement_row_id); assert.ok(result[0].audit_row_id);
    assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1',[result[0].audit_row_id])).rows[0].actor_person_id,actor);
    assert.deepEqual(await counts(),{movements:before.movements+1,audits:before.audits+1});
    const committed=await counts();
    assert.deepEqual(await executeJob(deps,{job_id:job,rows,actor}),result);
    await assert.rejects(()=>executeJob(deps,{job_id:job,rows:[{...rows[0],data:{...dispatch,evidence_ref:'Changed retry'}}],actor}),/content digest/);
    assert.deepEqual(await counts(),committed);
    const repeated=await prepare(rows),again=await preview(repeated,rows); assert.equal(again.n_unchanged,1);
    const after=await counts(); assert.equal((await commit(repeated,rows,again))[0].outcome,'skipped'); assert.deepEqual(await counts(),after);
  });
  await check('receive uses the destination scope and same physical-evidence gates',async()=>{
    const receive=await command(ids[0],'transfer_receive'),items=[{natural_key_value:ids[0],data:receive}];
    const id=await prepare(items,'transfer_receive',sites[1]),before=await counts(),dry=await preview(id,items);
    assert.equal(dry.addressed_scope_count,1); assert.deepEqual(await counts(),before);
    await approveBulkOverride(deps,{job_id:id,dry_run_id:dry.dry_run_id,actor:FinanceLead,reason:'Reviewed synthetic receive'});
    assert.equal((await commit(id,items,dry))[0].outcome,'applied');
    const state=await readCustodyAsset(custody,{kind:'human',person_id:actor},ids[0]);
    assert.equal(state.state_code,110); assert.equal(state.custodian_location_id,sites[1]);
  });
  await check('foreign scope and non-IT actors never write',async()=>{
    const item={natural_key_value:ids[1],data:await command(ids[1],'transfer_dispatch')};
    const id=await prepare([item],'transfer_dispatch',sites[1]),before=await counts();
    const dry=await preview(id,[item]); assert.equal(dry.n_rejected,1);
    assert.equal((await commit(id,[item],dry))[0].outcome,'skipped');
    await assert.rejects(()=>validateJob(deps,{job_id:id,rows:[item],actor:outsider}),/does not currently hold IT/);
    assert.deepEqual(await counts(),before);
  });
  await check('policy and exact payload are rechecked at confirm and execute',async()=>{
    const item={natural_key_value:ids[1],data:await command(ids[1],'transfer_dispatch')},id=await prepare([item]);
    const dry=await preview(id,[item]),before=await counts();
    await publish(1);
    await assert.rejects(()=>confirmJob(deps,{job_id:id,dry_run_id:dry.dry_run_id,confirmer:actor,written_reason:'Synthetic review'}),/policy or scope changed|requires FinanceLead/);
    await publish(100);
    await confirmJob(deps,{job_id:id,dry_run_id:dry.dry_run_id,confirmer:actor,written_reason:'Synthetic review'});
    await assert.rejects(()=>executeJob(deps,{job_id:id,rows:[{...item,data:{...item.data,evidence_ref:'Substituted'}}],actor}),/content digest/);
    await publish(1); await assert.rejects(()=>executeJob(deps,{job_id:id,rows:[item],actor}),/policy or scope changed|requires FinanceLead/);
    assert.deepEqual(await counts(),before);
  });
  await check('new dry run and revoked named approver invalidate above-limit approval',async()=>{
    await publish(20);
    const item={natural_key_value:ids[1],data:await command(ids[1],'transfer_dispatch')}, id=await prepare([item]);
    const old=await preview(id,[item]);
    await approveBulkOverride(deps,{job_id:id,dry_run_id:old.dry_run_id,actor:FinanceLead,reason:'Synthetic first dry-run review'});
    const fresh=await preview(id,[item]);
    await assert.rejects(()=>confirmJob(deps,{job_id:id,dry_run_id:fresh.dry_run_id,confirmer:actor,written_reason:'Old approval cannot bind new preview'}),/requires FinanceLead/);
    await approveBulkOverride(deps,{job_id:id,dry_run_id:fresh.dry_run_id,actor:FinanceLead,reason:'Synthetic fresh dry-run review'});
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=40',[FinanceLead]);
    await assert.rejects(()=>approveBulkOverride(deps,{job_id:id,dry_run_id:fresh.dry_run_id,actor:FinanceLead,reason:'Synthetic fresh dry-run review'}),/Only active FinanceLead/);
    await assert.rejects(()=>confirmJob(deps,{job_id:id,dry_run_id:fresh.dry_run_id,confirmer:actor,written_reason:'Revoked approver cannot authorize'}),/Only active FinanceLead/);
    await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1 AND role_code=40',[FinanceLead]);
  });
  await check('exactly twenty percent needs ordinary IT confirmation only',async()=>{
    for(let n=0;n<4;n++) {
      const asset=randomUUID();
      await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
        VALUES($1,$2,10,true,false,false)`,[asset,`BULK-BOUNDARY-${asset}`]);
      await app.transaction(tx=>createMovementDb(tx).applyMovement({asset_id:asset,from_state_code:null,to_state_code:110,action_code:140,
        custodian_kind_code:20,custodian_person_id:null,custodian_location_id:sites[0],actor_kind_code:10,actor_id:actor,
        origin_system_code:10,movement_kind_code:30,event_at:new Date(Date.now()-60000),attribute_delta:null}));
    }
    const item={natural_key_value:ids[1],data:await command(ids[1],'transfer_dispatch')},id=await prepare([item]),dry=await preview(id,[item]);
    assert.equal(dry.addressed_scope_count,5); assert.equal(dry.blast_radius_count,1);
    await assert.rejects(()=>approveBulkOverride(deps,{job_id:id,dry_run_id:dry.dry_run_id,actor:FinanceLead,reason:'Not needed at exact maximum'}),/only to a batch above/);
    assert.equal((await commit(id,[item],dry))[0].outcome,'applied');
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM bulk_job_override WHERE job_id=$1',[id])).rows[0].n,0);
  });
  await check('confirm, approval and queued policy publisher have consistent lock order',async()=>{
    const available=(await owner.query('SELECT asset_id FROM asset_current_state WHERE state_code=110 AND custodian_location_id=$1 LIMIT 1',[sites[0]])).rows[0].asset_id;
    const item={natural_key_value:available,data:await command(available,'transfer_dispatch')};
    const a=await prepare([item]),adry=await preview(a,[item]);
    await approveBulkOverride(deps,{job_id:a,dry_run_id:adry.dry_run_id,actor:FinanceLead,reason:'Synthetic concurrency A'});
    const b=await prepare([item]),bdry=await preview(b,[item]);
    let enterA,releaseA,enterB,releaseB;
    const aEntered=new Promise(r=>enterA=r),aGate=new Promise(r=>releaseA=r);
    const bEntered=new Promise(r=>enterB=r),bGate=new Promise(r=>releaseB=r);
    const wrapped=(intercept)=>({...deps,db:createBulkRunnerDb({...app,transaction:work=>app.transaction(tx=>work({query:async(sql,params)=>{
      await intercept(sql);return tx.query(sql,params);
    }}))})});
    const first=confirmJob(wrapped(async sql=>{if(sql.includes('itam.rbac.authority')){enterA();await aGate;}}),
      {job_id:a,dry_run_id:adry.dry_run_id,confirmer:actor,written_reason:'Synthetic concurrency confirmation'});
    await aEntered;
    let firstPolicy=true;
    const second=approveBulkOverride(wrapped(async sql=>{if(firstPolicy&&sql.includes('pg_advisory_xact_lock_shared')){firstPolicy=false;enterB();await bGate;}}),
      {job_id:b,dry_run_id:bdry.dry_run_id,actor:FinanceLead,reason:'Synthetic concurrency B'});
    // Collect rejection immediately: B is expected to detect the newly published policy.
    const secondResult=second.then(value=>({value}),error=>({error}));
    await bEntered;
    const head=(await policy.read(actor)).head;
    const publisher=policy.execute({operation:'publish',idempotency_key:randomUUID(),expected_version_id:head.version_id,
      effective_on:indiaToday(),changes:{'queue.width_threshold':1},reason:'Synthetic queued policy publication'},actor);
    async function waiters(count){for(let n=0;n<200;n++){
      if((await owner.query("SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted")).rows[0].n>=count)return;
      await new Promise(r=>setTimeout(r,20));
    }assert.fail('Expected lock waiter was not observed');}
    try{await waiters(1);releaseB();await waiters(2);releaseA();
      await first;await publisher;const result=await secondResult;
      assert.ok(result.error);assert.match(result.error.message,/policy or scope changed/);assert.notEqual(result.error.code,'40P01');
    }finally{releaseA();releaseB();await Promise.allSettled([first,secondResult,publisher]);}
  });
  await check('identical dry-run timestamps still supersede the approved revision',async()=>{
    const available=(await owner.query('SELECT asset_id FROM asset_current_state WHERE state_code=110 AND custodian_location_id=$1 LIMIT 1',[sites[0]])).rows[0].asset_id;
    const item={natural_key_value:available,data:await command(available,'transfer_dispatch')},id=await prepare([item]),now=new Date();
    const sameTime=()=>dryRunJob(deps,{job_id:id,rows:[item],actor,addressed_scope_count:999999,scope_as_at:now,now});
    const old=await sameTime();
    await approveBulkOverride(deps,{job_id:id,dry_run_id:old.dry_run_id,actor:FinanceLead,reason:'Synthetic equal-time old preview'});
    const fresh=await sameTime();
    const receipts=(await owner.query('SELECT dry_run_id,recorded_at,revision FROM bulk_job_dry_run WHERE job_id=$1 ORDER BY revision',[id])).rows;
    assert.equal(receipts.length,2);assert.equal(receipts[0].recorded_at.getTime(),receipts[1].recorded_at.getTime());
    assert.ok(BigInt(receipts[1].revision)>BigInt(receipts[0].revision));assert.equal(receipts[1].dry_run_id,fresh.dry_run_id);
    await assert.rejects(()=>approveBulkOverride(deps,{job_id:id,dry_run_id:old.dry_run_id,actor:FinanceLead,reason:'Synthetic equal-time old preview'}),/latest/);
    await assert.rejects(()=>confirmJob(deps,{job_id:id,dry_run_id:fresh.dry_run_id,confirmer:actor,written_reason:'Old revision approval cannot carry forward'}),/requires FinanceLead/);
    await approveBulkOverride(deps,{job_id:id,dry_run_id:fresh.dry_run_id,actor:FinanceLead,reason:'Synthetic equal-time new preview'});
    await confirmJob(deps,{job_id:id,dry_run_id:fresh.dry_run_id,confirmer:actor,written_reason:'Exact new revision approved'});
  });
  console.log(JSON.stringify({result:'PASS',checks:results.length,results},null,2));
} catch(error) { console.error(JSON.stringify({result:'FAIL',stage,error:error.message,code:error.code},null,2)); process.exitCode=1; }
finally { await pool.end(); await owner.end(); }
