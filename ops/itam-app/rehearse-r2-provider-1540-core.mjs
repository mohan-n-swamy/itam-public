// Actual PostgreSQL under itam_app: C66 evidence-backed resolution of a 1540 provider operation.
// Provider observations and document metadata are synthetic; no vendor network exists here, and that is measured.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import {syncBuiltinESMExports} from 'node:module';
import {parseArgs} from 'node:util';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createDbHandle} from '../../dist/db/pool.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {createSoftwareRequests,readApprovedSoftwareBinding} from '../../dist/services/software-request-binding.js';
import {decidePortalRequest} from '../../dist/services/request-workflow.js';
import {createProviderAssignmentStore} from '../../dist/db/adapters/provider-assignment-sql.js';
import {EXECUTION} from '../../dist/services/provider-assignment-execution.js';
import {createSoftwarePortal} from '../../dist/services/software-portal.js';
import {readRemainingReport} from '../../dist/services/report-remaining-readers.js';
import {indiaDateFromInstant} from '../../dist/shared/india-time.js';
const outbound=[];
const refuseOutbound=kind=>(...args)=>{outbound.push(`${kind} ${String(args[0]?.href??args[0]?.url??args[0]?.host??args[0])}`);throw new Error('OutboundCallRefused');};
globalThis.fetch=async(...args)=>refuseOutbound('fetch')(...args);
for(const [name,client] of [['http',http],['https',https]]){client.request=refuseOutbound(`${name}.request`);client.get=refuseOutbound(`${name}.get`);}
syncBuiltinESMExports();
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url']);
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_r2_provider_1540_core_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),store=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const suffix=randomUUID(),ids=Object.fromEntries(['employee','employee2','manager','it','otherAdmin'].map(n=>[n,`provider-${n}-${suffix}`]));
const results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const verified=claim=>({idempotency_key:claim.operation.operation_id,status:'verified',attempts:1,last_error:null,
  verified_identity:claim.mapping.expected_identity,verified_tenant_id:claim.mapping.target.tenant_id,verified_at:new Date().toISOString()});
const counts=async()=> (await owner.query(`SELECT (SELECT count(*)::int FROM provider_mapping) mappings,
  (SELECT count(*)::int FROM provider_assignment) operations,(SELECT count(*)::int FROM provider_assignment_resolution) resolutions,
  (SELECT count(*)::int FROM provider_assignment_attempt) attempts,(SELECT count(*)::int FROM request_event) request_events,(SELECT count(*)::int FROM licence_seat_current) current_seats,(SELECT count(*)::int FROM licence_seat_event) seats,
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
const refused=(code,status)=>error=>error?.name==='ProviderAssignmentRefused'&&error.message===code&&error.statusCode===status;
const failed=claim=>({...verified(claim),status:'failed',last_error:'SYNTHETIC_DEFINITIVE_REFUSAL'});
const opState=async id=>(await owner.query('SELECT state_code FROM provider_assignment WHERE operation_id=$1',[id])).rows[0].state_code;
const lastCode=async id=>(await owner.query("SELECT observation->>'code' code FROM provider_assignment_attempt WHERE operation_id=$1 AND state_code=1540 ORDER BY recorded_at DESC,attempt_id LIMIT 1",[id])).rows[0].code;
/** An operation held at 1540 by a definitive provider refusal, with evidence uploaded after it was held. */
async function held(owned=1){
 const p=await prepared(owned),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id);
 assert.equal((await store.settle(claim,failed(claim))).state_code,EXECUTION.reconciliation);
 return {...p,op,evidence:await source(p.request)};
}
const command=(h,overrides={})=>({idempotency_key:randomUUID(),request_id:h.request,operation_id:h.op.operation_id,expected_state_code:1540,resolution_code:10,
 mapping_id:h.map.mapping_id,document_id:h.evidence,reason:'Synthetic admin console export shows the seat assigned',...overrides});
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=57')).rows[0].n,1);
 // Asserted once, not inside the wrapper: services set their isolation level as the first statement after SET LOCAL.
 assert.equal(await app.transaction(async q=>(await q.query('SELECT current_user AS role')).rows[0].role),'itam_app');
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.startsWith('employee')?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['otherAdmin',70]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 await check('definitive refusal at 1540 is accepted as assigned by the named operator: seat, request 260, audit and 1560 commit together',async()=>{
  const h=await held();assert.equal(await lastCode(h.op.operation_id),'SYNTHETIC_DEFINITIVE_REFUSAL');
  const view=await store.read(ids.it,h.request);assert.deepEqual(view.resolution_mappings,[{mapping_id:h.map.mapping_id,expected_identity:h.map.expected_identity}]);assert.equal(view.resolution,null);
  const c=command(h),done=await store.resolve(ids.it,c);assert.equal(done.resolution_id,c.idempotency_key);assert.equal(await opState(h.op.operation_id),1560);
  const seat=(await owner.query('SELECT event_id,vendor_call_outcome,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,assignment_source_code,idempotency_key FROM licence_seat_event WHERE request_id=$1',[h.request])).rows;
  assert.equal(seat.length,1);assert.deepEqual(seat[0],{event_id:done.seat_event_id,vendor_call_outcome:'pending',vendor_seat_external_id:h.map.expected_identity,actor_kind_code:10,actor_id:ids.it,origin_system_code:10,assignment_source_code:30,idempotency_key:h.op.operation_id});
  assert.deepEqual((await owner.query('SELECT assignment_source_code s,seat_state_code c,last_event_id e FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[h.product,ids.employee])).rows,[{s:30,c:1320,e:done.seat_event_id}]);
  assert.equal((await owner.query('SELECT request_state_code c FROM request_current WHERE request_id=$1',[h.request])).rows[0].c,260);
  assert.deepEqual((await owner.query('SELECT actor_employee_id a,actor_role_code r,origin_system_code o FROM request_event WHERE request_id=$1 AND to_state_code=260',[h.request])).rows,[{a:ids.it,r:10,o:10}]);
  // Never a defaulted actor: the resolution audit and the 1560 observation audit both name the human.
  const audits=(await owner.query(`SELECT a.action_code,a.actor_kind_code,a.actor_person_id FROM audit_event a WHERE a.event_id IN (
    SELECT audit_event_id FROM provider_assignment_resolution WHERE resolution_id=$1 UNION ALL
    SELECT audit_event_id FROM provider_assignment_attempt WHERE operation_id=$2 AND state_code=1560) ORDER BY a.action_code`,[c.idempotency_key,h.op.operation_id])).rows;
  assert.deepEqual(audits,[{action_code:590,actor_kind_code:10,actor_person_id:ids.it},{action_code:650,actor_kind_code:10,actor_person_id:ids.it}]);
  const row=(await owner.query('SELECT evidence_sha256,(SELECT sha256 FROM document_blob WHERE document_id=r.evidence_document_id) stored FROM provider_assignment_resolution r WHERE resolution_id=$1',[c.idempotency_key])).rows[0];
  assert.equal(row.evidence_sha256,row.stored);
  const after=await store.read(ids.it,h.request);assert.equal(after.operation.state_alias,'reconciled_assigned');assert.equal(after.resolution.seat_event_id,done.seat_event_id);assert.deepEqual(after.resolution_mappings,[]);
  // Same attempt replays with no write; a changed payload, another actor or a second resolution is refused.
  const before=await counts();assert.deepEqual(await store.resolve(ids.it,c),done);
  await assert.rejects(()=>store.resolve(ids.it,{...c,reason:'changed'}),refused('RESOLUTION_IDEMPOTENCY_CONFLICT',409));
  await assert.rejects(()=>store.resolve(ids.it,command(h)),refused('OPERATION_NOT_IN_RECONCILIATION',409));
  assert.deepEqual(await counts(),before);
  // The ended operation is one recorded seat and no reservation in every free-pool read.
  const poolRow=(await createSoftwarePortal(app).list('pools',{limit:'100'},ids.it)).items.find(r=>r.product_id===h.product);assert.equal(poolRow.seats_reserved,0);assert.equal(poolRow.seats_free,0);
  const now=new Date(),report=await app.transaction(q=>readRemainingReport(q,{report_code:'R21',requested_by_person_id:ids.it,
    as_of:indiaDateFromInstant(now),require_slice_and_as_at:true,require_drillable_evidence:true,prohibit_blended_money:true,prohibit_fleet_total:true,
    slice:{slice:{saved_slice_id:'inline',owner_person_id:ids.it,name:'Inline',created_at:now},dimensions:[{saved_slice_id:'inline',dimension:'software_product',value:h.product}]}},now));
  assert.equal(report.result.figures.find(f=>f.key.includes('reserved seats')).count,0);assert.equal(report.result.figures.find(f=>f.key.includes('allocated seats')).count,1);
  assert.equal(report.result.figures.find(f=>f.key.includes('free pool')).count,0);
  assert.equal(await store.claim(h.op.operation_id),null);
 });
 await check('exhausted retry budget at 1540 is accepted the same way',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id);
  await owner.query('UPDATE provider_assignment SET attempt_count=7 WHERE operation_id=$1',[op.operation_id]);
  const claim=await store.claim(op.operation_id);
  assert.equal((await store.settle(claim,{idempotency_key:op.operation_id,status:'pending',attempts:8,last_error:'PROVIDER_TIMEOUT',retry_after_seconds:60})).state_code,1540);
  assert.equal(await lastCode(op.operation_id),'RETRY_BUDGET_EXHAUSTED');
  await store.resolve(ids.it,command({...p,op,evidence:await source(p.request)}));assert.equal(await opState(op.operation_id),1560);
 });
 await check('a stale-lease settle that lands after 1540 does not move the evidence floor: evidence uploaded between the two is accepted',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),first=await store.claim(op.operation_id);
  // The owner moves time: the first worker's lease expires mid-call and a second worker claims and settles to 1540.
  await owner.query("UPDATE provider_assignment SET lease_until=clock_timestamp()-interval '1 second' WHERE operation_id=$1",[op.operation_id]);
  const second=await store.claim(op.operation_id);assert.notEqual(second.lease_token,first.lease_token);
  assert.equal((await store.settle(second,failed(second))).state_code,1540);
  const evidence=await source(p.request);
  // Attempt instants pass through a JS Date (millisecond floor); the document keeps microseconds. Step past that grain so the order is real.
  await owner.query('SELECT pg_sleep(0.005)');
  assert.equal((await store.settle(first,failed(first))).state_code,1540);
  const rows=(await owner.query(`SELECT count(*)::int n,(count(*) FILTER (WHERE observation ? 'stale_lease'))::int stale,
    (SELECT recorded_at FROM document WHERE document_id=$2)>=min(recorded_at) after_entry,(SELECT recorded_at FROM document WHERE document_id=$2)<max(recorded_at) before_stale
    FROM provider_assignment_attempt WHERE operation_id=$1 AND state_code=1540`,[op.operation_id,evidence])).rows[0];
  assert.deepEqual(rows,{n:2,stale:1,after_entry:true,before_stale:true});
  await store.resolve(ids.it,command({...p,op,evidence}));assert.equal(await opState(op.operation_id),1560);
 });
 await check('corrected mapping at 1540 offers both recorded identities and records the one the operator names; an unoffered mapping is refused',async()=>{
  const p=await prepared(),op=await store.reserve(ids.it,p.request,p.map.mapping_id),claim=await store.claim(op.operation_id);
  const corrected=await store.publishMapping(ids.it,{...p.command,idempotency_key:randomUUID(),expected_mapping_id:p.map.mapping_id,document_id:await source(p.request),
    target:{...p.command.target,user_id:`${ids.employee}-corrected`},reason:'Synthetic corrected identity'});
  assert.equal((await store.settle(claim,verified(claim))).state_code,1540);assert.equal(await lastCode(op.operation_id),'APPROVAL_IDENTITY_OR_MAPPING_CHANGED');
  const h={...p,op,evidence:await source(p.request)},other=await held();
  assert.deepEqual((await store.read(ids.it,p.request)).resolution_mappings.map(m=>m.mapping_id),[p.map.mapping_id,corrected.mapping_id]);
  const before=await counts();
  await assert.rejects(()=>store.resolve(ids.it,command(h,{mapping_id:other.map.mapping_id})),refused('RESOLUTION_MAPPING_NOT_OFFERED',409));assert.deepEqual(await counts(),before);
  const done=await store.resolve(ids.it,command(h,{mapping_id:corrected.mapping_id}));
  const seat=(await owner.query('SELECT vendor_seat_external_id v,vendor_response::jsonb r FROM licence_seat_event WHERE event_id=$1',[done.seat_event_id])).rows[0];
  assert.equal(seat.v,corrected.expected_identity);assert.equal(seat.r.mapping_id,corrected.mapping_id);assert.equal(seat.r.reserved_mapping_id,p.map.mapping_id);
 });
 await check('every refusal writes nothing: non-operators, wrong request, predating, untagged or wrong-type evidence, stale feed, lost capacity and reversed approval',async()=>{
  // Positive control first: the same command shape is accepted; h itself is accepted once the refusals are done.
  const control=await held();await store.resolve(ids.it,command(control));assert.equal(await opState(control.op.operation_id),1560);
  const h=await held(2);
  await assert.rejects(()=>store.resolve(ids.employee,command(h)),refused('REQUEST_OPERATOR_REQUIRED',403));
  await assert.rejects(()=>store.resolve(ids.otherAdmin,command(h)),refused('REQUEST_OPERATOR_REQUIRED',403));
  const elsewhere=await held(),contract=await source(h.request,50),base=await counts();
  await assert.rejects(()=>store.resolve(ids.it,command(h,{request_id:elsewhere.request})),refused('OPERATION_NOT_FOUND',404));
  await assert.rejects(()=>store.resolve(ids.it,command(h,{document_id:h.command.document_id})),refused('RESOLUTION_EVIDENCE_PREDATES_RECONCILIATION',422));
  await assert.rejects(()=>store.resolve(ids.it,command(h,{document_id:elsewhere.evidence})),refused('REQUEST_RESOLUTION_EVIDENCE_REQUIRED',422));
  await assert.rejects(()=>store.resolve(ids.it,command(h,{document_id:contract})),refused('REQUEST_RESOLUTION_EVIDENCE_REQUIRED',422));
  await assert.rejects(()=>store.resolve(ids.it,command(h,{expected_state_code:1530})),refused('RECONCILIATION_STATE_1540_REQUIRED',400));
  await assert.rejects(()=>store.resolve(ids.it,command(h,{resolution_code:20})),refused('RESOLUTION_CODE_UNAVAILABLE',400));
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
  try{await assert.rejects(()=>store.resolve(ids.it,command(h)),refused('REQUEST_OPERATOR_REQUIRED',403));}
  finally{await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");}
  await owner.query('UPDATE licence_product_pool SET seats_owned=0 WHERE product_id=$1',[h.product]);
  try{await assert.rejects(()=>store.resolve(ids.it,command(h)),refused('SOFTWARE_CAPACITY_REQUIRES_FINANCE',422));}
  finally{await owner.query('UPDATE licence_product_pool SET seats_owned=2 WHERE product_id=$1',[h.product]);}
  assert.deepEqual(await counts(),base);assert.equal(await opState(h.op.operation_id),1540);
  // Reversed approval: the seat may exist at the provider, but no seat is recorded without the approval. It stays held.
  const lost=await held(),approval=(await owner.query("SELECT event_id FROM request_event WHERE request_id=$1 AND event_kind='approval'",[lost.request])).rows[0].event_id;
  await store.resolve(ids.it,command(h));assert.equal(await opState(h.op.operation_id),1560);
  await owner.query(`INSERT INTO request_event(request_id,event_kind,actor_employee_id,actor_role_code,origin_system_code,event_at,corrects_event_id,delta)
    VALUES($1,'reversal',$2,10,10,clock_timestamp(),$3,'{}')`,[lost.request,ids.it,approval]);
  const held2=await counts();
  await assert.rejects(()=>store.resolve(ids.it,command(lost)),refused('APPROVED_BINDING_REQUIRED',409));
  assert.deepEqual(await counts(),held2);assert.equal(await opState(lost.op.operation_id),1540);
 });
 await check('a 1540 whose local seat already exists is refused and stays held: release is not built',async()=>{
  const p=await prepared(2),op=await store.reserve(ids.it,p.request,p.map.mapping_id),event=randomUUID();
  await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,event_at,recorded_at,assignment_source_code)
    VALUES($1,10,$2,$3,'synthetic-prior-seat',10,$4,10,clock_timestamp(),clock_timestamp(),20)`,[event,p.product,ids.employee,ids.it]);
  await owner.query("INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id) VALUES($1,$2,'synthetic-prior-seat',clock_timestamp(),20,1320,$3)",[p.product,ids.employee,event]);
  assert.equal(await store.claim(op.operation_id),null);assert.equal(await lastCode(op.operation_id),'SEAT_ALREADY_ASSIGNED');
  const h={...p,op,evidence:await source(p.request)},control=await held();
  await store.resolve(ids.it,command(control));const before=await counts();
  await assert.rejects(()=>store.resolve(ids.it,command(h)),refused('SEAT_ALREADY_ASSIGNED',409));assert.deepEqual(await counts(),before);
  // The seat exists, so the trigger's remaining guard is the resolution row itself.
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE itam.provider_assignment SET state_code=1560 WHERE operation_id=$1',[op.operation_id])),/1560 requires the recorded resolution/);
  assert.equal(await opState(op.operation_id),1540);
 });
 await check('the database binds both directions under the app role and keeps 1540, 1550 and 1560 terminal',async()=>{
  const h=await held(),done=await held();await store.resolve(ids.it,command(done));
  const bare=(sql,args)=>app.transaction(q=>q.query(sql,args));
  for(const next of [1510,1520,1550])await assert.rejects(()=>bare(`UPDATE itam.provider_assignment SET state_code=${next} WHERE operation_id=$1`,[h.op.operation_id]),/is terminal/);
  await assert.rejects(()=>bare('UPDATE itam.provider_assignment SET state_code=1560 WHERE operation_id=$1',[h.op.operation_id]),/1560 requires the recorded seat/);
  for(const next of [1510,1540,1550])await assert.rejects(()=>bare(`UPDATE itam.provider_assignment SET state_code=${next} WHERE operation_id=$1`,[done.op.operation_id]),/is terminal/);
  // A forged resolution beside its own forged human seat event still cannot commit while the operation is not 1560.
  const before=await counts();
  await assert.rejects(()=>app.transaction(async q=>{const event=randomUUID(),audit=(await q.query('SELECT audit_event_id FROM itam.provider_assignment_attempt WHERE operation_id=$1 LIMIT 1',[h.op.operation_id])).rows[0].audit_event_id;
    const sha=(await q.query('SELECT sha256 FROM itam.document_blob WHERE document_id=$1',[h.evidence])).rows[0].sha256;
    await q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,
      vendor_call_outcome,idempotency_key,event_at,recorded_at,assignment_source_code) VALUES($1,10,$2,$3,$4,$5,10,$6,10,'pending',$7,clock_timestamp(),clock_timestamp(),30)`,
      [event,h.request,h.product,ids.employee,h.map.expected_identity,ids.it,h.op.operation_id]);
    await q.query(`INSERT INTO itam.provider_assignment_resolution(resolution_id,operation_id,resolution_code,mapping_id,evidence_document_id,evidence_sha256,seat_event_id,reason,actor_person_id,command,audit_event_id,recorded_at)
      VALUES($1,$2,10,$3,$4,$5,$6,'forged',$7,'{}',$8,clock_timestamp())`,[randomUUID(),h.op.operation_id,h.map.mapping_id,h.evidence,sha,event,ids.it,audit]);}),/ProviderAssignmentResolutionBindingRequired/);
  assert.deepEqual(await counts(),before);
  // The whole move forged in one app-role transaction: only the deferred binding stands between it and COMMIT.
  const forge=(t,o={})=>app.transaction(async q=>{const event=randomUUID(),doc=o.document_id??t.evidence,
    audit=(await q.query('SELECT audit_event_id FROM itam.provider_assignment_attempt WHERE operation_id=$1 LIMIT 1',[t.op.operation_id])).rows[0].audit_event_id,
    sha=o.sha256??(await q.query('SELECT sha256 FROM itam.document_blob WHERE document_id=$1',[doc])).rows[0].sha256;
    await q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,
      vendor_call_outcome,idempotency_key,event_at,recorded_at,assignment_source_code) VALUES($1,10,$2,$3,$4,$5,10,$6,10,'pending',$7,clock_timestamp(),clock_timestamp(),30)`,
      [event,t.request,t.product,ids.employee,t.map.expected_identity,ids.it,o.key??t.op.operation_id]);
    await q.query(`INSERT INTO itam.licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
      VALUES($1,$2,$3,clock_timestamp(),30,1320,$4)`,[t.product,ids.employee,t.map.expected_identity,event]);
    await q.query(`INSERT INTO itam.provider_assignment_resolution(resolution_id,operation_id,resolution_code,mapping_id,evidence_document_id,evidence_sha256,seat_event_id,reason,actor_person_id,command,audit_event_id,recorded_at)
      VALUES($1,$2,10,$3,$4,$5,$6,'forged',$7,'{}',$8,clock_timestamp())`,[randomUUID(),t.op.operation_id,o.mapping_id??t.map.mapping_id,doc,sha,event,ids.it,audit]);
    await q.query('UPDATE itam.provider_assignment SET state_code=1560,updated_at=clock_timestamp() WHERE operation_id=$1',[t.op.operation_id]);});
  // Positive control: the same forgery with genuine evidence commits, so each refusal below is its one changed clause.
  const control=await held();await forge(control);assert.equal(await opState(control.op.operation_id),1560);
  const elsewhere=await held(),contract=await source(h.request,50),base=await counts();
  for(const o of [{document_id:h.command.document_id},{document_id:elsewhere.evidence},{document_id:contract},{sha256:'0'.repeat(64)},
    {mapping_id:elsewhere.map.mapping_id},{key:randomUUID()}]){
   await assert.rejects(()=>forge(h,o),/ProviderAssignmentResolutionBindingRequired/,JSON.stringify(o));
   assert.deepEqual(await counts(),base);assert.equal(await opState(h.op.operation_id),1540);}
  // An operation is born reserved: the app role cannot INSERT one at an ended or advanced state. Control: the same INSERT at 1510 commits.
  const born=async(state,attempts=0)=>{const n=await prepared();return bare(`INSERT INTO itam.provider_assignment(operation_id,request_id,product_id,person_id,mapping_id,binding,reserved_by_person_id,state_code,attempt_count,created_at,updated_at)
    VALUES($1,$2,$3,$4,$5,'{}',$6,$7,$8,clock_timestamp(),clock_timestamp())`,[randomUUID(),n.request,n.product,ids.employee,n.map.mapping_id,ids.it,state,attempts]);};
  await born(1510);
  for(const [state,attempts] of [[1540,0],[1550,0],[1560,0],[1510,1]])await assert.rejects(()=>born(state,attempts),/born at 1510 with no attempt/);
  await assert.rejects(()=>bare("UPDATE itam.provider_assignment_resolution SET reason='rewrite'"),/permission denied|append-only/i);
  await assert.rejects(()=>bare('DELETE FROM itam.provider_assignment_resolution'),/permission denied|append-only/i);
  await assert.rejects(()=>bare("INSERT INTO itam.provider_assignment_resolution SELECT gen_random_uuid(),operation_id,20,mapping_id,evidence_document_id,evidence_sha256,seat_event_id,reason,actor_person_id,command,audit_event_id,recorded_at FROM itam.provider_assignment_resolution LIMIT 1"),/resolution_code_check|violates check/);
  assert.match((await owner.query("SELECT pg_get_indexdef('itam.provider_assignment_obligation'::regclass) d")).rows[0].d,/state_code < 1550/);
  assert.deepEqual((await owner.query("SELECT vocabulary,code,alias FROM code_alias WHERE (vocabulary,code) IN (('provider_execution_state',1560),('provider_resolution',10),('assignment_source',30),('action',650),('entity_type',650)) ORDER BY vocabulary,code")).rows.length,5);
 });
 assert.deepEqual(outbound,[]);
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Actual PostgreSQL M57 under itam_app with M47 approval services; synthetic provider observations and document metadata; zero outbound calls measured',checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code}));process.exitCode=1;}
finally{await Promise.allSettled([owner.end(),pool.end()]);}
