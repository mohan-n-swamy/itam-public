// Actual PostgreSQL authority/reservation/finalization; provider observations are synthetic.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createDbHandle} from '../../dist/db/pool.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {createSoftwareRequests,readApprovedSoftwareBinding} from '../../dist/services/software-request-binding.js';
import {decidePortalRequest} from '../../dist/services/request-workflow.js';
import {createProviderAssignmentStore} from '../../dist/db/adapters/provider-assignment-sql.js';
import {runProviderAssignment,EXECUTION} from '../../dist/services/provider-assignment-execution.js';
import {createSoftwarePortal} from '../../dist/services/software-portal.js';
import {readRemainingReport} from '../../dist/services/report-remaining-readers.js';
import {indiaDateFromInstant} from '../../dist/shared/india-time.js';
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url']);
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_provider_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),store=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const suffix=randomUUID(),ids=Object.fromEntries(['employee','employee2','manager','it','otherAdmin'].map(n=>[n,`provider-${n}-${suffix}`]));
const results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const verified=claim=>({idempotency_key:claim.operation.operation_id,status:'verified',attempts:1,last_error:null,
  verified_identity:claim.mapping.expected_identity,verified_tenant_id:claim.mapping.target.tenant_id,verified_at:new Date().toISOString()});
const counts=async()=> (await owner.query(`SELECT (SELECT count(*)::int FROM provider_mapping) mappings,
  (SELECT count(*)::int FROM provider_assignment) operations,(SELECT count(*)::int FROM licence_seat_event) seats,
  (SELECT count(*)::int FROM audit_event) audits`)).rows[0];
async function setupProduct(owned=1){
 const product=`provider-product-${randomUUID()}`;let previous=null;
 for(const state of [1210,1220,1230,1240]){const event=randomUUID();await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
  product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,$3,'Synthetic provider software','fixture-vendor','Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
  'google_workspace','Fixture only','sso',$5,$6,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,
  [event,product,previous,ids.it,state,state===1210?10:20]);previous=event;}
 await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,
  data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
  SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`,[previous]);
 await owner.query('INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,20,$2,clock_timestamp())',[product,owned]);return product;
}
async function approved(product,person=ids.employee){
 let view=await software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic source-backed software need'},person);
 view=await decidePortalRequest(requests,{request_id:view.request.request_id,person_id:ids.manager,expected_state_code:220,action:'approve',reason:'Synthetic need approved'});
 view=await software.checkPool(view.request.request_id,ids.it);assert.equal(view.stamp.request_state_code,250);return view.request.request_id;
}
async function source(request,documentType=40){
 const doc=randomUUID(),audit=randomUUID(),body=Buffer.from('Synthetic provider mapping source'),hash=createHash('sha256').update(body).digest('hex');
 await owner.query('BEGIN');
 try {
 // Synthetic stored blob metadata fixture, not a claim of a real uploaded business file.
 await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
  VALUES($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}')`,[audit,ids.it,doc]);
 await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,currency,uploaded_by_person_id,recorded_at,is_financial)
  VALUES($1,$3,'Synthetic provider source',NULL,$2,clock_timestamp(),false)`,[doc,ids.it,documentType]);
 await owner.query(`INSERT INTO document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
  VALUES($1,$2,$3,$3,$4,'application/pdf','fixture.pdf',$5)`,[doc,randomUUID(),hash,body.length,audit]);
 await owner.query('INSERT INTO document_tag VALUES($1,30,$2,10,clock_timestamp())',[doc,request]);
 await owner.query('COMMIT');return doc;
 } catch(error){await owner.query('ROLLBACK');throw error;}
}
async function mapped(request,person=ids.employee,previous=null){
 const command={idempotency_key:randomUUID(),request_id:request,expected_mapping_id:previous,document_id:await source(request),
  target:{provider:'google_workspace',tenant_id:'synthetic-customer',user_id:person,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'},reason:'Synthetic verified source mapping'};
 return {command,map:await store.publishMapping(ids.it,command)};
}
async function term(product,request,end='2099-01-01'){
 await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,
    notice_period_days,seats_contracted,document_id,valid_from,event_at,recorded_at)
    VALUES($1,$2,'2000-01-01',$3,10,false,0,1,$4,clock_timestamp(),clock_timestamp(),clock_timestamp())`,[randomUUID(),product,end,await source(request,50)]);
}
async function prepared(owned=1){const product=await setupProduct(owned),request=await approved(product),{command,map}=await mapped(request);await term(product,request);return {product,request,command,map};}
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 48')).rows[0].n,48);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.startsWith('employee')?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['otherAdmin',70]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 await check('strict mapping authority/source/head/replay and no-write refusals',async()=>{
  const p=await prepared(),before=await counts();
  assert.equal((await store.publishMapping(ids.it,p.command)).mapping_id,p.map.mapping_id);
  await assert.rejects(()=>store.publishMapping(ids.employee,p.command));await assert.rejects(()=>store.publishMapping(ids.otherAdmin,p.command));
  await assert.rejects(()=>store.publishMapping(ids.it,{...p.command,reason:'changed'}));
  await assert.rejects(()=>store.publishMapping(ids.it,{...p.command,idempotency_key:randomUUID()}));
  await assert.rejects(()=>store.publishMapping(ids.it,{...p.command,idempotency_key:randomUUID(),expected_mapping_id:p.map.mapping_id,document_id:randomUUID()}));
  await assert.rejects(()=>store.publishMapping(ids.it,{...p.command,target:{...p.command.target,token:'secret'}}));
  assert.deepEqual(await counts(),before);
 });
 await check('concurrent requests reserve only one owned seat and one live lease',async()=>{
  const p=await prepared(),r2=await approved(p.product,ids.employee2),m2=await mapped(r2,ids.employee2);
  const attempts=await Promise.allSettled([store.reserve(ids.it,p.request,p.map.mapping_id),store.reserve(ids.it,r2,m2.map.mapping_id)]);
  assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
  const op=attempts.find(x=>x.status==='fulfilled').value;
  const leases=await Promise.all([store.claim(op.operation_id),store.claim(op.operation_id)]);assert.equal(leases.filter(Boolean).length,1);
  const claim=leases.find(Boolean);
  const result=await store.settle(claim,{idempotency_key:op.operation_id,status:'pending',attempts:1,last_error:'PROVIDER_TIMEOUT',retry_after_seconds:120});
  assert.equal(result.state_code,EXECUTION.retry);assert.equal(await store.claim(op.operation_id),null);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_current WHERE product_id=$1',[p.product])).rows[0].n,0);
  const page=await createSoftwarePortal(app).list('pools',{limit:'100'},ids.it);
  const poolRow=page.items.find(row=>row.product_id===p.product);assert.equal(poolRow.seats_reserved,1);assert.equal(poolRow.seats_free,0);
  const now=new Date(),report=await app.transaction(q=>readRemainingReport(q,{report_code:'R21',requested_by_person_id:ids.it,
    as_of:indiaDateFromInstant(now),require_slice_and_as_at:true,require_drillable_evidence:true,prohibit_blended_money:true,prohibit_fleet_total:true,
    slice:{slice:{saved_slice_id:'inline',owner_person_id:ids.it,name:'Inline',created_at:now},dimensions:[{saved_slice_id:'inline',dimension:'software_product',value:p.product}]}},now));
  assert.equal(report.result.figures.find(f=>f.key.includes('free pool')).count,0);
  assert.equal(report.result.figures.find(f=>f.key.includes('reserved seats')).count,1);
  assert.equal(report.result.figures.find(f=>f.key.includes('allocated seats')).count,0);
 });
 await check('verified result atomically finalizes exact identity, request and service audit',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id);
  assert.equal((await store.reserve(ids.it,p.request,p.map.mapping_id)).operation_id,op.operation_id);
  const done=await runProviderAssignment(store,op.operation_id,async claim=>{
    assert.equal((await owner.query('SELECT state_code FROM provider_assignment WHERE operation_id=$1',[op.operation_id])).rows[0].state_code,EXECUTION.running);
    return verified(claim);
  });assert.equal(done.state_code,EXECUTION.verified);
  assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[p.request])).rows[0].request_state_code,260);
  const seat=(await owner.query('SELECT vendor_call_outcome,vendor_seat_external_id,actor_kind_code,actor_id FROM licence_seat_event WHERE request_id=$1',[p.request])).rows[0];
  assert.equal(seat.vendor_call_outcome,'verified');assert.equal(seat.vendor_seat_external_id,p.map.expected_identity);assert.equal(seat.actor_kind_code,20);assert.equal(seat.actor_id,'license-engine');
  assert.equal(await runProviderAssignment(store,op.operation_id,async()=>{throw Error('must not call twice');}),null);
 });
 await check('timeout obligation survives retry and current provider readback finalizes once',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id);
  const result=await runProviderAssignment(store,op.operation_id,async()=>{throw Error('private provider transport state');});assert.equal(result.state_code,EXECUTION.retry);
  await owner.query('UPDATE provider_assignment SET next_attempt_at=clock_timestamp() WHERE operation_id=$1',[op.operation_id]);
  assert.equal((await runProviderAssignment(store,op.operation_id,async c=>verified(c))).state_code,EXECUTION.verified);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_event WHERE request_id=$1',[p.request])).rows[0].n,1);
 });
 await check('approval reversal after dispatch retains observation and reservation for reconciliation',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id);
  const approval=(await owner.query("SELECT event_id FROM request_event WHERE request_id=$1 AND event_kind='approval'",[p.request])).rows[0].event_id;
  await owner.query(`INSERT INTO request_event(request_id,event_kind,actor_employee_id,actor_role_code,origin_system_code,event_at,corrects_event_id,delta)
    VALUES($1,'reversal',$2,10,10,clock_timestamp(),$3,'{}')`,[p.request,ids.it,approval]);
  assert.equal((await store.settle(claim,verified(claim))).state_code,EXECUTION.reconciliation);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_current WHERE product_id=$1',[p.product])).rows[0].n,0);
  assert.equal((await owner.query('SELECT observation FROM provider_assignment_attempt WHERE operation_id=$1 ORDER BY recorded_at DESC LIMIT 1',[op.operation_id])).rows[0].observation.verified_identity,p.map.expected_identity);
 });
 await check('request cannot be cancelled once a provider operation exists, so a verified seat is never orphaned',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id);
  await assert.rejects(()=>decidePortalRequest(requests,{request_id:p.request,person_id:ids.employee,expected_state_code:250,action:'cancel',reason:'Synthetic cancellation race'}),/cannot perform this request action/);
  assert.equal((await owner.query('SELECT request_state_code c FROM request_current WHERE request_id=$1',[p.request])).rows[0].c,250);
  assert.equal((await store.settle(claim,verified(claim))).state_code,EXECUTION.verified);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_current WHERE product_id=$1',[p.product])).rows[0].n,1);
 });
 await check('independent requests serialize mapping head and preserve the losing source intent',async()=>{
  const p=await prepared(),other=await approved(p.product),otherDocument=await source(other);
  const commands=[{...p.command,idempotency_key:randomUUID(),expected_mapping_id:p.map.mapping_id},
    {...p.command,idempotency_key:randomUUID(),request_id:other,document_id:otherDocument,expected_mapping_id:p.map.mapping_id}];
  const attempts=await Promise.allSettled(commands.map(c=>store.publishMapping(ids.it,c)));
  assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
  assert.equal((await owner.query('SELECT count(*)::int n FROM provider_mapping WHERE previous_mapping_id=$1',[p.map.mapping_id])).rows[0].n,1);
 });
 await check('wrong tenant and mismatched identity never finalize',async()=>{
  for(const wrong of ['verified_tenant_id','verified_identity']){const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id);
   assert.equal((await store.settle(claim,{...verified(claim),[wrong]:'other'})).state_code,EXECUTION.reconciliation);
   assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_event WHERE request_id=$1',[p.request])).rows[0].n,0);}
 });
 await check('expired worker result is recorded but cannot finalize a replacement lease',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),old=await store.claim(op.operation_id);
  await owner.query("UPDATE provider_assignment SET lease_until=clock_timestamp()-interval '1 second' WHERE operation_id=$1",[op.operation_id]);
  const current=await store.claim(op.operation_id);assert.notEqual(old.lease_token,current.lease_token);
  assert.equal((await store.settle(old,verified(old))).state_code,EXECUTION.running);
  assert.equal((await store.settle(current,verified(current))).state_code,EXECUTION.verified);
 });
 await check('manual assignment cannot consume a reservation while provider is in flight',async()=>{
  const p=await prepared(),other=await approved(p.product,ids.employee2),op=await store.reserve(ids.it,p.request,p.map.mapping_id);
  const claim=await store.claim(op.operation_id);
  // Simulate a concurrent source capability revision after dispatch. Manual still
  // must respect the existing provider capacity obligation under the same pool lock.
  await owner.query("UPDATE software_product_current SET admin_api_capability='none' WHERE product_id=$1",[p.product]);
  await assert.rejects(()=>createSoftwarePortal(app).execute({operation:'manual_seat_entry',idempotency_key:randomUUID(),
    product_id:p.product,person_id:ids.employee2,request_id:other,vendor_seat_external_id:'synthetic-console-seat',evidence_ref:'Synthetic console observation'},ids.it),e=>e.name==='PoolEmptyError');
  assert.equal((await store.settle(claim,verified(claim))).state_code,EXECUTION.reconciliation);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_current WHERE product_id=$1',[p.product])).rows[0].n,0);
 });
 await check('expired contract and unsupported Adobe automatic assignment refuse before dispatch',async()=>{
  const expired=await setupProduct(),expiredRequest=await approved(expired),expiredMap=await mapped(expiredRequest);await term(expired,expiredRequest,'2001-01-01');
  await assert.rejects(()=>store.reserve(ids.it,expiredRequest,expiredMap.map.mapping_id),/NoticeWindowAllocationError/);
  const missing=await setupProduct(),missingRequest=await approved(missing),missingMap=await mapped(missingRequest);
  await assert.rejects(()=>store.reserve(ids.it,missingRequest,missingMap.map.mapping_id),/SOURCE_TERM_REQUIRED/);
  const product=await setupProduct();await owner.query("UPDATE software_product_current SET admin_api_capability='adobe' WHERE product_id=$1",[product]);
  const request=await approved(product),map=await store.publishMapping(ids.it,{idempotency_key:randomUUID(),request_id:request,
    expected_mapping_id:null,document_id:await source(request),reason:'Synthetic Adobe source',target:{provider:'adobe',tenant_id:'synthetic@AdobeOrg',
      user_id:ids.employee,email:'synthetic@example.test',domain:'example.test',identity_type:'enterpriseID',profile_id:42,product_name:'Synthetic product'}});
  await assert.rejects(()=>store.reserve(ids.it,request,map.mapping_id),/ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE/);
 });
 await check('audit failure rolls back seat request and final state after provider verification',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id),result=verified(claim);
  await owner.query(`CREATE FUNCTION itam.provider_fixture_refuse_final() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.state_code=1550 THEN RAISE EXCEPTION 'synthetic final receipt failure'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER provider_fixture_refuse_final BEFORE INSERT ON itam.provider_assignment_attempt FOR EACH ROW EXECUTE FUNCTION itam.provider_fixture_refuse_final()`);
  try {await assert.rejects(()=>store.settle(claim,result),/synthetic final receipt failure/);}
  finally {await owner.query('DROP TRIGGER provider_fixture_refuse_final ON itam.provider_assignment_attempt; DROP FUNCTION itam.provider_fixture_refuse_final()');}
  assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[p.request])).rows[0].request_state_code,250);
  assert.equal((await owner.query('SELECT count(*)::int n FROM licence_seat_event WHERE request_id=$1',[p.request])).rows[0].n,0);
  assert.equal((await owner.query("SELECT count(*)::int n FROM provider_assignment_attempt WHERE operation_id=$1 AND observation->>'code'='FINALIZATION_FAILED' AND observation->>'status'='verified'",[op.operation_id])).rows[0].n,1);
  assert.equal((await store.settle(claim,result)).state_code,EXECUTION.verified);
 });
 await check('mapping/source history and reservation identity are immutable to application role',async()=>{
  await assert.rejects(()=>app.transaction(q=>q.query("UPDATE provider_mapping SET reason='rewrite'")));
  await assert.rejects(()=>app.transaction(q=>q.query('DELETE FROM provider_assignment_attempt')));
  await assert.rejects(()=>app.transaction(q=>q.query("UPDATE provider_assignment SET person_id='changed'")));
 });
 await check('legal moves, terminal states and attempt counts are enforced by the database under the app role',async()=>{
  const p=await prepared();await store.publishMapping(ids.it,p.command);const op=await store.reserve(ids.it,p.request,p.map.mapping_id);
  const bare=sql=>app.transaction(q=>q.query(sql,[op.operation_id]));
  await assert.rejects(()=>bare('UPDATE itam.provider_assignment SET state_code=1550 WHERE operation_id=$1'),/not legal/);
  const claim=await store.claim(op.operation_id);assert.ok(claim);
  await assert.rejects(()=>bare('UPDATE itam.provider_assignment SET attempt_count=0 WHERE operation_id=$1'),/never decreases/);
  await assert.rejects(()=>bare('UPDATE itam.provider_assignment SET state_code=1550,lease_token=NULL,lease_until=NULL WHERE operation_id=$1'),/requires the recorded seat/);
  assert.equal((await store.settle(claim,{...verified(claim),status:'failed',last_error:'SYNTHETIC_FAILURE'})).state_code,1540);
  for(const next of [1510,1520,1550])await assert.rejects(()=>bare(`UPDATE itam.provider_assignment SET state_code=${next} WHERE operation_id=$1`),/terminal/);
 });
 await check('stale HR feed defers a verified result instead of ending it; app clock ahead of the database still finalizes',async()=>{
  const stale=await prepared();await store.publishMapping(ids.it,stale.command);const held=await store.reserve(ids.it,stale.request,stale.map.mapping_id),heldClaim=await store.claim(held.operation_id);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
  try{assert.equal((await store.settle(heldClaim,verified(heldClaim))).state_code,1530);}
  finally{await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");}
  assert.equal((await owner.query("SELECT observation->>'code' code FROM provider_assignment_attempt WHERE operation_id=$1 ORDER BY recorded_at DESC LIMIT 1",[held.operation_id])).rows[0].code,'BINDING_READ_UNAVAILABLE');
  const skew=await prepared();await store.publishMapping(ids.it,skew.command);const ahead=await store.reserve(ids.it,skew.request,skew.map.mapping_id),aheadClaim=await store.claim(ahead.operation_id);
  assert.equal((await store.settle(aheadClaim,{...verified(aheadClaim),verified_at:new Date(Date.now()+3600_000).toISOString()})).state_code,1550);
 });
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Actual PostgreSQL48 and M47 approval services; synthetic provider observations and document metadata; no vendor network',checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code}));process.exitCode=1;}
finally{await Promise.allSettled([owner.end(),pool.end()]);}
