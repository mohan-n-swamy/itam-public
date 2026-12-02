// Disposable local PostgreSQL only; run before a policy rehearsal schedules future publications.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createBulkReconciliationScanOperation } from '../../dist/services/bulk-reconciliation-scan.js';
import { createReconciliationPortal } from '../../dist/services/reconciliation-portal.js';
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
const actor=`bulk-scan-${randomUUID()}`,other=`bulk-scan-other-${randomUUID()}`,site=randomUUID(),foreign=randomUUID();
const operation='Reconciliation scan results',domain=createBulkReconciliationScanOperation();
const deps={db:createBulkRunnerDb(app),operations:{[operation]:domain},validators:{},dryRunComputers:{},singleItemServices:{}};
// Synthetic closure policy only; production integration supplies its published reader.
const portal=createReconciliationPortal(app,async()=>({version_id:'synthetic-bulk-scan-coverage',minimum_coverage_percent:0})),policy=createPolicyPublication(app),results=[];
let stage='setup',cycle;
const command=(operation,data={})=>({operation,idempotency_key:randomUUID(),reason:'Synthetic physical scan evidence',...data});
async function check(name,work){stage=name;await work();results.push({name,result:'PASS'});}
async function counts(){return (await owner.query(`SELECT (SELECT count(*)::int FROM reconciliation_observation WHERE cycle_id=$1) observations,
  (SELECT count(*)::int FROM reconciliation_operation WHERE cycle_id=$1) operations,
  (SELECT count(*)::int FROM audit_event WHERE entity_id=$1::text) audits,(SELECT count(*)::int FROM movement) movements`,[cycle])).rows[0];}
async function prepare(rows){const job_id=`BJ-${randomUUID()}`;
  await uploadJob(deps,{job_id,file_digest:randomUUID(),operation_type:operation,declared_scope:JSON.stringify({cycle_id:cycle,location_id:site}),natural_key_column:'serial_number',actor,idempotency_key:randomUUID()});
  await parseJob(deps,{job_id,column_mapping:{serial_number:'serial_number'},natural_key_column:'serial_number',actor});
  await validateJob(deps,{job_id,rows,actor});return job_id;}
const preview=(job_id,rows)=>dryRunJob(deps,{job_id,rows,actor,addressed_scope_count:99999,scope_as_at:new Date('2000-01-01')});
const confirm=(job_id,dry)=>confirmJob(deps,{job_id,dry_run_id:dry.dry_run_id,confirmer:actor,written_reason:'Reviewed synthetic observations'});
try{
  await owner.connect();
  for(const person of [actor,other]){await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic scanner',$2,'active','Bengaluru')`,[person,`${person}@example.invalid`]);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[person]);}
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)',[actor]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for(const id of [site,foreign])await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[id,`Synthetic scan ${id}`,'Bengaluru']);
  const assets=[];
  for(let n=0;n<6;n++){const id=randomUUID(),serial=`SCAN${randomUUID().replaceAll('-','').toUpperCase()}`;assets.push({id,serial});
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)`,[id,serial]);
    if(n<5)await app.transaction(tx=>createMovementDb(tx).applyMovement({asset_id:id,from_state_code:null,to_state_code:110,action_code:140,custodian_kind_code:20,
      custodian_person_id:null,custodian_location_id:site,actor_kind_code:10,actor_id:actor,origin_system_code:10,movement_kind_code:30,event_at:new Date(Date.now()-60000),attribute_delta:null}));}
  cycle=(await portal.execute(command('open',{asset_ids:assets.map(a=>a.id),site_ids:[site],scanner_person_ids:[actor],window_start:new Date(Date.now()-3600000).toISOString(),window_end:new Date(Date.now()+3600000).toISOString()}),actor)).cycle_id;
  await portal.execute(command('walk_start',{cycle_id:cycle,location_id:site}),actor);
  const head=(await policy.read(actor)).head;
  await policy.execute({operation:'publish',idempotency_key:randomUUID(),expected_version_id:head?.version_id??null,effective_on:indiaToday(),changes:{'bulk.failure_threshold_percent':20},reason:'Synthetic bulk scan policy'},actor).catch(error=>{if(error.name!=='PolicyNoChange')throw error;});
  const scan=(item,extra={})=>command('scan',{cycle_id:cycle,location_id:site,serial_number:item.serial,custodian_person_id:null,observed_at:new Date().toISOString(),physically_present:true,custodian_checked:true,...extra});
  const row=data=>({natural_key_value:data.serial_number,data}),rows=[row(scan(assets[0]))],job=await prepare(rows);
  let receipt;
  await check('read-only preview derives five eligible assets and exact twenty percent applies without custody writes',async()=>{
    const before=await counts(),dry=await preview(job,rows);assert.equal(dry.addressed_scope_count,5);assert.equal(dry.n_updated,1);assert.deepEqual(await counts(),before);
    await confirm(job,dry);receipt=await executeJob(deps,{job_id:job,rows,actor});assert.equal(receipt[0].outcome,'applied');assert.equal(receipt[0].movement_row_id,null);
    const after=await counts();assert.equal(after.observations,before.observations+1);assert.equal(after.audits,before.audits+1);assert.equal(after.movements,before.movements);
    const fact=(await owner.query(`SELECT p.actor_person_id,o.observed_at,p.audit_event_id FROM reconciliation_operation p
      JOIN reconciliation_observation o ON o.observation_id=(p.receipt->>'observation_id')::uuid WHERE p.operation_id=$1`,[rows[0].data.idempotency_key])).rows[0];
    assert.equal(fact.actor_person_id,actor);assert.equal(fact.observed_at.toISOString(),rows[0].data.observed_at);assert.equal(fact.audit_event_id,receipt[0].audit_row_id);
  });
  await check('payload substitution and unassigned scanners cannot create observations',async()=>{
    const before=await counts();await assert.rejects(()=>executeJob(deps,{job_id:job,rows:[row({...rows[0].data,reason:'substituted'})],actor}),/content digest/);
    const bad=[row(scan(assets[1],{location_id:foreign})),row(scan(assets[5])),row(scan({serial:'UNKNOWN'})),row(scan(assets[2],{physically_present:false})),row(scan(assets[3],{observed_at:new Date(Date.now()+60000).toISOString()}))];
    const id=await prepare(bad),dry=await preview(id,bad);assert.equal(dry.n_rejected,5);
    const context=await app.transaction(async tx=>({tx,actor:other,job:(await tx.query('SELECT * FROM itam.bulk_job WHERE job_id=$1',[job])).rows[0]}));
    await app.transaction(async tx=>assert.equal((await domain.preview({...context,tx},row(scan(assets[1])))).outcome,'rejected'));
    assert.deepEqual(await counts(),before);
  });
  await check('above twenty percent requires retained named approval',async()=>{
    const items=[row(scan(assets[1])),row(scan(assets[2]))],id=await prepare(items),dry=await preview(id,items);
    assert.equal(dry.blast_radius_count,2);assert.equal(dry.addressed_scope_count,5);await assert.rejects(()=>confirm(id,dry),/requires FinanceLead/);
  });
  await check('audit failure rolls back scan and receipt at row savepoint',async()=>{
    const items=[row(scan(assets[1]))],id=await prepare(items),dry=await preview(id,items);await confirm(id,dry);const before=await counts();
    const broken={...deps,db:createBulkRunnerDb({...app,transaction:work=>app.transaction(tx=>work({query:(sql,params)=>{
      if(/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql)&&params?.includes(390))throw new Error('synthetic scan audit failure');return tx.query(sql,params);
    }}))})};
    const result=await executeJob(broken,{job_id:id,rows:items,actor});assert.equal(result[0].outcome,'failed to write');assert.deepEqual(await counts(),before);
  });
  await check('closed cycle blocks new scans while exact receipt and job replay remain unchanged',async()=>{
    await portal.execute(command('walk_complete',{cycle_id:cycle,location_id:site}),actor);
    await portal.execute(command('close',{cycle_id:cycle}),actor);const before=await counts();
    assert.deepEqual(await executeJob(deps,{job_id:job,rows,actor}),receipt);
    const id=await prepare(rows),dry=await preview(id,rows);assert.equal(dry.n_unchanged,1);await confirm(id,dry);
    assert.equal((await executeJob(deps,{job_id:id,rows,actor}))[0].outcome,'skipped');
    const next=[row(scan(assets[1]))],fresh=await prepare(next);assert.equal((await preview(fresh,next)).n_rejected,1);assert.deepEqual(await counts(),before);
  });
  console.log(JSON.stringify({result:'PASS',checks:results.length,results},null,2));
}catch(error){console.error(JSON.stringify({result:'FAIL',stage,error:error.message,stack:error.stack},null,2));process.exitCode=1;}
finally{await pool.end();await owner.end();}
