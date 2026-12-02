// C75 on disposable PostgreSQL under the app role. Provider observations come from an in-memory transport:
// no credential, no network. Every HTTP client entry point refuses and is counted.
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
import {expectedIdentity} from '../../dist/services/provider-assignment-execution.js';
import {createSoftwarePortal} from '../../dist/services/software-portal.js';
import {createPolicyPublication} from '../../dist/services/policy-publication.js';
import {createVendorReconcile,createVendorReconcileStore,readSeatDriftFacts} from '../../dist/services/vendor-reconcile.js';
import {reconcileFailed,runVendorReconcile} from '../../dist/jobs/provider-reconcile-runtime.js';
const outbound=[];
const refuseOutbound=kind=>(...args)=>{outbound.push(`${kind} ${String(args[0]?.href??args[0]?.url??args[0]?.host??args[0])}`);throw new Error('OutboundCallRefused');};
globalThis.fetch=async(...args)=>refuseOutbound('fetch')(...args);
for(const [name,client] of [['http',http],['https',https]]){client.request=refuseOutbound(`${name}.request`);client.get=refuseOutbound(`${name}.get`);}
syncBuiltinESMExports();
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url'],'Explicit local rehearsal URL required');
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.equal(url.hostname,'localhost');
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_r4_m365_drift_reconcile_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
// No query precedes the work: the portal's reads set their isolation level first.
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),mappings=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const store=createVendorReconcileStore(app),reconcile=createVendorReconcile(app),portal=createSoftwarePortal(app),policy=createPolicyPublication(app);
const suffix=randomUUID(),ids=Object.fromEntries(['a','b','c','d','e','g','m','p','u','v','manager','it','admin'].map(n=>[n,`drift-${n}-${suffix}`]));
const results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const TENANT=randomUUID(),OTHER_TENANT=randomUUID(),CUSTOMER='synthetic-customer',VENDOR=randomUUID(),TOKENS={microsoft_365:'synthetic-token',google_workspace:'synthetic-token'};
const one=async(sql,params)=>(await owner.query(sql,params)).rows[0];
// Everything the pass must never move, and the two things it may append to.
const counts=()=>one(`SELECT (SELECT count(*)::int FROM licence_vendor_drift_event) drift,(SELECT count(*)::int FROM audit_event WHERE entity_type_code IN (730,731)) audits,
 (SELECT count(*)::int FROM licence_seat_event) events,(SELECT count(*)::int FROM licence_seat_current) seats,(SELECT count(*)::int FROM licence_seat_current WHERE reclaim_state_code IS NOT NULL) reclaiming,
 (SELECT count(*)::int FROM provider_reclaim) reclaims,(SELECT md5(string_agg(product_id||':'||seats_owned||':'||computed_at::text,',' ORDER BY product_id)) FROM licence_product_pool) pools,
 (SELECT count(*)::int FROM licence_console_count) console_counts`);
const moved=(before,drift,console_counts=0)=>({...before,drift:before.drift+drift,audits:before.audits+drift+console_counts,console_counts:before.console_counts+console_counts});
const refusal=(message,status)=>error=>{assert.equal(error.message,message);assert.equal(error.status,status);return true;};

async function setupProduct(capability){
 const product=`drift-product-${randomUUID()}`;let previous=null;
 for(const state of [1210,1220,1230,1240]){const event=randomUUID();await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
  product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,$3,'Synthetic drift software',$8,'Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
  $5,'Fixture only','sso',$6,$7,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,[event,product,previous,ids.it,capability,state,state===1210?10:20,VENDOR]);previous=event;}
 await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,
  data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
  SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`,[previous]);
 await owner.query('INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,20,5,clock_timestamp())',[product]);return product;
}
/** Synthetic stored blob metadata fixture, not a claim of a real uploaded business file. Tagged to a request (30) or a vendor (40). */
async function source(tagType,tagId,documentType=40){
 const doc=randomUUID(),audit=randomUUID(),body=Buffer.from(`Synthetic source ${doc}`),hash=createHash('sha256').update(body).digest('hex');
 await owner.query('BEGIN');
 try{
  await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
   VALUES($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}')`,[audit,ids.it,doc]);
  await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,currency,uploaded_by_person_id,recorded_at,is_financial)
   VALUES($1,$3,'Synthetic source',NULL,$2,clock_timestamp(),false)`,[doc,ids.it,documentType]);
  await owner.query(`INSERT INTO document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
   VALUES($1,$2,$3,$3,$4,'application/pdf','fixture.pdf',$5)`,[doc,randomUUID(),hash,body.length,audit]);
  await owner.query('INSERT INTO document_tag VALUES($1,$2,$3,10,clock_timestamp())',[doc,tagType,tagId]);
  await owner.query('COMMIT');return doc;
 }catch(error){await owner.query('ROLLBACK');throw error;}
}
const microsoftTarget=(sku,tenant=TENANT)=>({provider:'microsoft_365',tenant_id:tenant,user_id:randomUUID(),sku_id:sku,disabled_plans:[]});
const googleTarget=person=>({provider:'google_workspace',tenant_id:CUSTOMER,user_id:person,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'});
const insertSeat=async(product,person,identity,request)=>{const event=randomUUID();
 await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,
  origin_system_code,vendor_call_outcome,idempotency_key,event_at,recorded_at,assignment_source_code) VALUES($1,10,$2,$3,$4,$5,10,$6,10,'verified',$7,clock_timestamp(),clock_timestamp(),10)`,
  [event,request,product,person,identity,ids.it,`fixture-seat:${event}`]);
 await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
  VALUES($1,$2,$3,clock_timestamp(),10,1320,$4)`,[product,person,identity,event]);return event;};
/** A recorded seat of an active holder. With a target, the source-backed (product, person) mapping is published first through its own command. */
async function seat(person,product,target){
 let view=await software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic source-backed software need'},person);
 view=await decidePortalRequest(requests,{request_id:view.request.request_id,person_id:ids.manager,expected_state_code:220,action:'approve',reason:'Synthetic need approved'});
 view=await software.checkPool(view.request.request_id,ids.it);assert.equal(view.stamp.request_state_code,250);
 const request=view.request.request_id;
 if(!(await one('SELECT 1 FROM licence_product_term WHERE product_id=$1',[product])))await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,notice_period_days,seats_contracted,document_id,valid_from,event_at,recorded_at)
  VALUES($1,$2,'2000-01-01','2099-01-01',10,false,0,5,$3,clock_timestamp(),clock_timestamp(),clock_timestamp())`,[randomUUID(),product,await source(30,request,50)]);
 if(target)await mappings.publishMapping(ids.it,{idempotency_key:randomUUID(),request_id:request,expected_mapping_id:null,document_id:await source(30,request),target,reason:'Synthetic verified source mapping'});
 const identity=target?expectedIdentity(target):`unmapped-${randomUUID()}`,event=await insertSeat(product,person,identity,request);
 return {product,person,event,identity,target,request};
}
// The owner moves time; the app role never does.
const staleFeed=on=>owner.query(`UPDATE sync_state SET last_synced_at=clock_timestamp()-$1::interval WHERE source='hrms.employee_master'`,[on?'3 days':'0']);
const json=(status,value)=>new Response(value===null?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
/** In-memory Microsoft Graph and Google Licensing behind one transport. `tenant` is the tenant the credential really belongs to. */
const vendor={tenant:TENANT,held:new Set(),inherited:new Set(),incomplete:new Set(),free:new Map(),paginated:false,google:new Set(),calls:[]};
const transport=async(address,init)=>{const u=new URL(address),path=u.pathname,method=init.method;vendor.calls.push(`${method} ${u.host}${path}`);assert.equal(init.headers.authorization,'Bearer synthetic-token');
 if(method!=='GET')return json(500,{error:'the reconcile pass must never mutate a vendor'});
 if(u.host==='graph.microsoft.com'){
  if(path.endsWith('/organization'))return json(200,{value:[{id:vendor.tenant}]});
  if(path.endsWith('/subscribedSkus'))return json(200,{value:[...vendor.free].map(([skuId,free])=>({skuId,capabilityStatus:'Enabled',appliesTo:'User',prepaidUnits:{enabled:free+7},consumedUnits:7})),
   ...(vendor.paginated?{'@odata.nextLink':'https://graph.microsoft.com/v1.0/subscribedSkus?$skiptoken=synthetic'}:{})});
  const user=path.split('/')[3];if(vendor.incomplete.has(user))return json(200,{id:user});
  const sku=vendor.sku.get(user),has=vendor.held.has(user);
  return json(200,{id:user,assignedLicenses:has?[{skuId:sku,disabledPlans:[]}]:[],licenseAssignmentStates:has?[{skuId:sku,assignedByGroup:vendor.inherited.has(user)?'synthetic-group':null,state:'Active',error:'None',disabledPlans:[]}]:[]});}
 if(path.startsWith('/admin/directory/v1/users/')){const user=decodeURIComponent(path.split('/')[5]);return json(200,{id:user,suspended:false,customerId:CUSTOMER,primaryEmail:`${user}@example.test`});}
 const email=decodeURIComponent(path.split('/').at(-1)),user=email.split('@')[0];
 return vendor.google.has(user)?json(200,{userId:email,productId:'synthetic-vendor-product',skuId:'synthetic-sku'}):json(404,null);};
vendor.sku=new Map();const hold=s=>{vendor.sku.set(s.target.user_id,s.target.sku_id);vendor.held.add(s.target.user_id);};
const pass=()=>runVendorReconcile(store,TOKENS,transport);
const driftOf=s=>owner.query(`SELECT event_id,vendor_code,diff_description::jsonb AS detail,corrects_event_id FROM licence_vendor_drift_event
 WHERE product_id=$1 AND person_id IS NOT DISTINCT FROM $2 ORDER BY detected_at,event_id`,[s.product,s.person??null]).then(r=>r.rows);
const feed=()=>app.transaction(readSeatDriftFacts);
const today=()=>new Date(Date.now()+330*60_000).toISOString().slice(0,10);
/** A drift row written directly under itam_app. The audit event (committed by the owner first) is engine, human or absent. */
async function rawDrift({vendor_code,product,person=null,seatId=null,corrects=null,audit}){
 const id=randomUUID();
 if(audit)await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
  VALUES($1,$2,$3,$4,$5,730,$6,clock_timestamp(),clock_timestamp(),'{}')`,[randomUUID(),audit==='human'?10:20,audit==='human'?ids.it:null,audit==='human'?null:20,audit==='human'?731:730,id]);
 await app.transaction(q=>q.query(`INSERT INTO licence_vendor_drift_event(event_id,vendor_code,product_id,person_id,vendor_seat_external_id,diff_description,detected_at,event_at,recorded_at,corrects_event_id)
  SELECT $1,$2,$3,$4,$5,'{"kind_code":7320,"basis":"vendor_reported_not_pool_truth"}',t,t,t,$6 FROM (SELECT clock_timestamp() AS t) c`,[id,vendor_code,product,person,seatId,corrects]));
 return id;
}
try{
 await owner.connect();assert.equal(await app.transaction(async q=>(await q.query('SELECT current_user AS role')).rows[0].role),'itam_app');
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=68')).rows[0].n,1);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.length===1?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['admin',70]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status,records_synced) VALUES('hrms.employee_master',clock_timestamp(),'ok',100) ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok',records_synced=100");
 {const head=await one('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1');
  await policy.execute({operation:'publish',idempotency_key:randomUUID(),expected_version_id:head?.version_id??null,effective_on:today(),changes:{'people_feed.maximum_snapshot_age_seconds':86400},reason:'Synthetic N17 for disposable C75 acceptance'},ids.admin);}
 const SKU1=randomUUID(),SKU2=randomUUID(),SKU3=randomUUID(),SKU4=randomUUID(),SKU5=randomUUID();
 const PA=await setupProduct('microsoft_365'),PC=await setupProduct('microsoft_365'),PG=await setupProduct('google_workspace'),PP=await setupProduct('microsoft_365'),
  PU=await setupProduct('microsoft_365'),PM=await setupProduct('microsoft_365'),PN=await setupProduct('none');
 const A=await seat(ids.a,PA,microsoftTarget(SKU1)),B=await seat(ids.b,PA,microsoftTarget(SKU1)),E=await seat(ids.e,PA,null);
 const C=await seat(ids.c,PC,microsoftTarget(SKU2)),D=await seat(ids.d,PC,microsoftTarget(SKU2)),G=await seat(ids.g,PG,googleTarget(ids.g));
 const P=await seat(ids.p,PP,microsoftTarget(SKU3)),U=await seat(ids.u,PU,microsoftTarget(SKU4)),M=await seat(ids.m,PM,microsoftTarget(SKU5));
 for(const s of [A,B,C,D,P,U,M])hold(s);vendor.inherited.add(C.target.user_id);vendor.google.add(ids.g);
 // Local free is seats_owned 5 less the recorded seats: PA holds three, PC two, the rest one.
 for(const [sku,free] of [[SKU1,2],[SKU2,3],[SKU3,4],[SKU4,4],[SKU5,4]])vendor.free.set(sku,free);
 await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1",[B.person]);

 await check('positive control: a vendor that agrees files nothing; the unmapped seat and the inherited licence are counted; the pass is healthy and GET only',async()=>{
  const before=await counts(),summary=await pass();
  assert.deepEqual({...summary,reminted:[]},{seats:9,in_reclaim:0,unmapped:1,mapping_inconsistent:0,inherited:1,skipped_no_credential:0,failed:0,pools_read:5,sku_ambiguous:0,pool_open_unreadable:0,
   credential_rejected:[],reminted:[],seat_filings:{agrees:7},pool_filings:{agrees:5}});
  assert.equal(reconcileFailed(summary),false);assert.deepEqual(await counts(),before);
  assert.ok(vendor.calls.length>0&&vendor.calls.every(call=>call.startsWith('GET ')));
 });
 let driftA;
 await check('a live holder the vendor freed files one proposed exception; an exited holder files none; an incomplete read files none and fails the pass; Google is drift only; nothing else moves',async()=>{
  for(const s of [A,B])vendor.held.delete(s.target.user_id);vendor.google.delete(ids.g);vendor.incomplete.add(D.target.user_id);
  const before=await counts(),summary=await pass();
  assert.deepEqual(summary.seat_filings,{filed:2,holder_exited:1,agrees:3});assert.deepEqual([summary.failed,summary.inherited,summary.unmapped],[1,1,1]);assert.equal(reconcileFailed(summary),true);
  assert.deepEqual(await counts(),moved(before,2));
  const [row]=await driftOf(A);driftA=row.event_id;
  assert.deepEqual({vendor:row.vendor_code,kind:row.detail.kind_code,basis:row.detail.basis,holder:row.detail.holder,seat:row.detail.seat_event_id,filed_as:row.detail.proposal.filed_as,corrects:row.corrects_event_id},
   {vendor:'microsoft_365',kind:7310,basis:'vendor_reported_not_pool_truth',holder:'active',seat:A.event,filed_as:'exception',corrects:null});
  const [google]=await driftOf(G);assert.deepEqual([google.vendor_code,google.detail.kind_code,google.detail.proposal],['google_workspace',7310,null]);
  assert.deepEqual(await driftOf(B),[]);assert.deepEqual(await driftOf(D),[]);
  // Engine work, never a defaulted human: one 730 audit event per row under the license-engine identity.
  assert.deepEqual(await one('SELECT actor_kind_code,actor_person_id,service_identity_code,action_code FROM audit_event WHERE entity_type_code=730 AND entity_id=$1',[driftA]),
   {actor_kind_code:20,actor_person_id:null,service_identity_code:20,action_code:730});
  assert.deepEqual(await one('SELECT seat_state_code,reclaim_state_code,last_event_id FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[A.product,A.person]),{seat_state_code:1320,reclaim_state_code:null,last_event_id:A.event});
  vendor.incomplete.clear();
 });
 await check('a second pass writes nothing; the product read and the 810 feed show the open row as vendor-reported, not pool truth',async()=>{
  const before=await counts(),summary=await pass();assert.deepEqual(summary.seat_filings,{already_open:2,holder_exited:1,agrees:4});assert.deepEqual(await counts(),before);
  const read=(await portal.read(PA,ids.it)).vendor_reconcile;assert.equal(read.basis,'vendor_reported_not_pool_truth');
  assert.deepEqual(read.open_drift.map(r=>[r.event_id,r.person_id,r.kind_code]),[[driftA,A.person,7310]]);
  const seats=await feed();assert.deepEqual(seats.filter(r=>[PA,PG].includes(r.product_id)).map(r=>[r.person_id,r.orphan_reason]).sort(),
   [[A.person,'vendor_reported_absent_not_pool_truth'],[G.person,'vendor_reported_absent_not_pool_truth']].sort());
 });
 await check('a stale people feed proves nothing: no row, and the pass reports failure',async()=>{
  vendor.held.delete(P.target.user_id);await staleFeed(true);
  try{const before=await counts(),summary=await pass();assert.ok(summary.seat_filings.feed_unusable>=1);assert.equal(summary.seat_filings.filed,undefined);
   assert.equal(reconcileFailed(summary),true);assert.deepEqual(await counts(),before);assert.deepEqual(await driftOf(P),[]);}
  finally{await staleFeed(false);vendor.held.add(P.target.user_id);}
 });
 await check('the licence present again appends one correction, and the row leaves the product read and the 810 feed',async()=>{
  vendor.held.add(A.target.user_id);const before=await counts(),summary=await pass();
  assert.equal(summary.seat_filings.corrected,1);assert.deepEqual(await counts(),moved(before,1));
  const rows=await driftOf(A);assert.deepEqual(rows.map(r=>[r.detail.kind_code,r.corrects_event_id]),[[7310,null],[7340,driftA]]);
  assert.deepEqual((await portal.read(PA,ids.it)).vendor_reconcile.open_drift,[]);assert.ok(!(await feed()).some(r=>r.person_id===A.person));
  assert.equal((await pass()).seat_filings.corrected,undefined,'a corrected row is corrected once');
 });
 await check('a row filed before a re-assignment is not open for the new assignment of the same vendor identity',async()=>{
  assert.ok((await feed()).some(r=>r.person_id===G.person),'positive control: the Google row is open against the present assignment');
  // The owner stands in for reclaim then re-assignment: the seat row leaves and returns with the same deterministic identity and a later assigned_at.
  await owner.query('DELETE FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[G.product,G.person]);
  assert.ok(!(await feed()).some(r=>r.person_id===G.person));
  await insertSeat(G.product,G.person,G.identity,G.request);vendor.google.add(ids.g);
  assert.ok(!(await feed()).some(r=>r.person_id===G.person),'the stale row says nothing about the new assignment');
  assert.deepEqual((await portal.read(PG,ids.it)).vendor_reconcile.open_drift,[]);
  const before=await counts(),summary=await pass();assert.equal(summary.seat_filings.corrected,undefined);assert.deepEqual(await counts(),before);
 });
 await check('a paginated capacity read files nothing and fails the pass; a differing free count files one pool row and never moves the pool',async()=>{
  vendor.free.set(SKU3,1);vendor.paginated=true;let before=await counts(),summary=await pass();
  assert.deepEqual([summary.pools_read,summary.failed,reconcileFailed(summary)],[0,5,true]);assert.deepEqual(await counts(),before);
  vendor.paginated=false;summary=await pass();assert.deepEqual(summary.pool_filings,{filed:1,agrees:4});assert.deepEqual(await counts(),moved(before,1));
  const [row]=await driftOf({product:PP});assert.deepEqual([row.vendor_code,row.detail.kind_code,row.detail.vendor_reported_free,row.detail.local_free_before_reservations,row.detail.seats_owned,row.detail.seats_assigned],
   ['microsoft_365',7320,1,4,5,1]);
  before=await counts();assert.deepEqual((await pass()).pool_filings,{already_open:1,agrees:4});assert.deepEqual(await counts(),before);
  assert.deepEqual((await portal.read(PP,ids.it)).vendor_reconcile.open_drift.map(r=>[r.kind_code,r.person_id]),[[7320,null]]);
 });
 await check('an open pool row is corrected after the product\'s last seat left: the read set is the mapped products, not today\'s seats',async()=>{
  await owner.query('DELETE FROM licence_seat_current WHERE product_id=$1',[PP]);vendor.free.set(SKU3,5);
  const before=await counts(),summary=await pass();assert.equal(summary.seats,8);assert.deepEqual(summary.pool_filings,{corrected:1,agrees:4});assert.deepEqual(await counts(),{...moved(before,1)});
  assert.deepEqual((await portal.read(PP,ids.it)).vendor_reconcile.open_drift,[]);
 });
 await check('a credential of another tenant files no seat row and no pool row and never reads that tenant\'s catalogue',async()=>{
  vendor.tenant=OTHER_TENANT;vendor.free.set(SKU4,0);vendor.held.delete(U.target.user_id);vendor.calls.length=0;
  try{const before=await counts(),summary=await pass();assert.equal(summary.pools_read,0);assert.equal(summary.seat_filings.filed,undefined);assert.equal(reconcileFailed(summary),true);
   assert.deepEqual(await counts(),before);assert.ok(!vendor.calls.some(call=>call.endsWith('/subscribedSkus')));assert.ok(vendor.calls.some(call=>call.endsWith('/organization')));}
  finally{vendor.tenant=TENANT;}
  // The same observations under the mapped tenant do file: the refusal above was the tenant, nothing else.
  const before=await counts(),summary=await pass();assert.equal(summary.seat_filings.filed,1);assert.equal(summary.pool_filings.filed,1);assert.deepEqual(await counts(),moved(before,2));
 });
 await check('heads naming two tenants are not read, and the open pool row they strand fails the pass instead of staying silently open',async()=>{
  const V=await seat(ids.v,PU,microsoftTarget(SKU4,OTHER_TENANT));hold(V);vendor.free.set(SKU4,3);
  const before=await counts(),summary=await pass();
  assert.deepEqual([summary.sku_ambiguous,summary.pool_open_unreadable,summary.pools_read,reconcileFailed(summary)],[1,1,4,true]);
  assert.deepEqual(await driftOf(V),[],'the other tenant\'s seat read is refused, never filed');assert.deepEqual(await counts(),before);
  assert.equal((await portal.read(PU,ids.it)).vendor_reconcile.open_drift.filter(r=>r.kind_code===7320).length,1);
 });
 await check('a refused mapping head is that seat\'s fault only: counted, the pass fails, every other seat is still read',async()=>{
  // The owner forks nothing: it appends a successor head whose target no parser accepts.
  await owner.query(`INSERT INTO provider_mapping(mapping_id,previous_mapping_id,product_id,person_id,target,expected_identity,source_request_id,source_document_id,source_sha256,reason,actor_person_id,command,audit_event_id,recorded_at)
   SELECT $2,mapping_id,product_id,person_id,'{"provider":"microsoft_365","unparsable":true}'::jsonb,expected_identity,source_request_id,source_document_id,source_sha256,'Synthetic unparsable head',actor_person_id,command,audit_event_id,clock_timestamp()
   FROM provider_mapping WHERE product_id=$1`,[PM,randomUUID()]);
  vendor.held.delete(M.target.user_id);vendor.google.delete(ids.g);
  const before=await counts(),summary=await pass();
  assert.deepEqual([summary.mapping_inconsistent,reconcileFailed(summary)],[1,true]);assert.deepEqual(await driftOf(M),[]);
  // The Google seat after it in the read order was still observed; its same-day stale row makes the database wait for tomorrow rather than file twice.
  assert.ok((summary.seat_filings.already_filed_today??0)+(summary.seat_filings.filed??0)>=1);assert.ok(summary.seats>=9);
  assert.equal((await counts()).drift-before.drift,summary.seat_filings.filed??0);vendor.google.add(ids.g);
 });
 let consoleDrift;
 await check('a console count that differs files its row; an equal one files none; replay adds nothing; a changed payload, a non-IT actor, an API product and evidence tagged to another vendor are refused',async()=>{
  const evidence=await source(40,VENDOR),untagged=await source(40,randomUUID()),before=await counts();
  const equal=await reconcile.recordConsoleCount(PN,{idempotency_key:randomUUID(),observed_assigned_count:0,evidence_document_id:evidence},ids.it);
  assert.deepEqual([equal.differs,equal.drift_event_id,equal.local_assigned_count,equal.basis],[false,null,0,'vendor_reported_not_pool_truth']);assert.deepEqual(await counts(),moved(before,0,1));
  const command={idempotency_key:randomUUID(),observed_assigned_count:4,evidence_document_id:evidence},differs=await reconcile.recordConsoleCount(PN,command,ids.it);consoleDrift=differs.drift_event_id;
  assert.equal(differs.differs,true);assert.deepEqual(await counts(),moved(before,1,2));
  assert.deepEqual(await one(`SELECT d.vendor_code,d.person_id,d.diff_description::jsonb->>'kind_code' AS kind,a.actor_kind_code,a.actor_person_id,a.action_code FROM licence_vendor_drift_event d
   JOIN audit_event a ON a.entity_type_code=730 AND a.entity_id=d.event_id::text WHERE d.event_id=$1`,[consoleDrift]),{vendor_code:'vendor_console',person_id:null,kind:'7330',actor_kind_code:10,actor_person_id:ids.it,action_code:731});
  const read=(await portal.read(PN,ids.it)).vendor_reconcile;assert.deepEqual([read.open_drift.map(r=>r.event_id),read.last_console_count.observed_assigned_count],[[consoleDrift],4]);
  const settled=await counts();assert.deepEqual(await reconcile.recordConsoleCount(PN,command,ids.it),differs);assert.deepEqual(await counts(),settled);
  await assert.rejects(()=>reconcile.recordConsoleCount(PN,{...command,observed_assigned_count:5},ids.it),refusal('ConsoleCountIdempotencyConflict',409));
  await assert.rejects(()=>reconcile.recordConsoleCount(PN,{...command,idempotency_key:randomUUID()},ids.manager),refusal('ConsoleCountAccessRefused',403));
  await assert.rejects(()=>reconcile.recordConsoleCount(PA,{...command,idempotency_key:randomUUID()},ids.it),refusal('CONSOLE_COUNT_API_PRODUCT',422));
  await assert.rejects(()=>reconcile.recordConsoleCount(PN,{...command,idempotency_key:randomUUID(),evidence_document_id:untagged},ids.it),refusal('CONSOLE_EVIDENCE_REQUIRED',422));
  await assert.rejects(()=>reconcile.recordConsoleCount(PN,{...command,observed_assigned_count:'4'},ids.it),refusal('InvalidConsoleCountInput',400));
  assert.deepEqual(await counts(),settled);
 });
 await check('the database refuses what the store never writes: unaudited or human-audited API drift, a second row on one India day, illegal corrections, another product\'s console row, and any edit',async()=>{
  const PX=await setupProduct('microsoft_365'),PY=await setupProduct('microsoft_365'),seatId='synthetic-user/synthetic-sku';
  const original=await rawDrift({vendor_code:'microsoft_365',product:PX,audit:'engine'}),seatRow=await rawDrift({vendor_code:'microsoft_365',product:PX,person:ids.a,seatId,audit:'engine'});
  const before=await counts();
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PY,audit:null}),/requires its correlated audit event/);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PY,audit:'human'}),/requires its correlated audit event/);
  await assert.rejects(()=>rawDrift({vendor_code:'vendor_console',product:PY,audit:'engine'}),/requires its correlated audit event/);
  await assert.rejects(()=>rawDrift({vendor_code:'adobe',product:PY,audit:'engine'}),/needs a reconciled vendor and a product/);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,audit:'engine'}),/licence_vendor_drift_observation_day/);
  // Corrections: another product, another vendor, another subject, a console row, a missing row; then the legal one, once.
  const wrong=/correction does not name an original of its own subject/;
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PY,corrects:original,audit:'engine'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'google_workspace',product:PX,corrects:original,audit:'engine'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,corrects:seatRow,audit:'engine'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,person:ids.a,seatId,corrects:original,audit:'engine'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'vendor_console',product:PN,corrects:consoleDrift,audit:'human'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,corrects:randomUUID(),audit:'engine'}),wrong);
  assert.equal((await counts()).drift,before.drift);
  const correction=await rawDrift({vendor_code:'microsoft_365',product:PX,corrects:original,audit:'engine'});
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,corrects:correction,audit:'engine'}),wrong);
  await assert.rejects(()=>rawDrift({vendor_code:'microsoft_365',product:PX,corrects:original,audit:'engine'}),/licence_vendor_drift_one_correction/);
  assert.equal((await counts()).drift,before.drift+1);
  // A count naming the console row of another product. Its own human audit is valid, so the product binding is what refuses it.
  const count=randomUUID(),audit=randomUUID(),evidence=await source(40,VENDOR);
  await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
   VALUES($1,10,$2,731,731,$3,clock_timestamp(),clock_timestamp(),'{}')`,[audit,ids.it,count]);
  const rawCount=(product,driftId,auditId)=>app.transaction(q=>q.query(`INSERT INTO licence_console_count(count_id,idempotency_key,product_id,observed_assigned_count,local_assigned_count,evidence_document_id,
   evidence_sha256,drift_event_id,actor_person_id,request_payload,audit_event_id,recorded_at) VALUES($1,$2,$3,9,0,$4,$5,$6,$7,'{}'::jsonb,$8,clock_timestamp())`,
   [count,randomUUID(),product,evidence,'a'.repeat(64),driftId,ids.it,auditId]));
  await assert.rejects(()=>rawCount(PY,consoleDrift,audit),/not this product's console row/);
  await assert.rejects(()=>rawCount(PY,original,audit),/not this product's console row/);
  await assert.rejects(()=>rawCount(PN,null,randomUUID()),/requires its correlated human audit|violates foreign key/);
  for(const sql of ["UPDATE licence_vendor_drift_event SET diff_description='{}'",'DELETE FROM licence_vendor_drift_event','TRUNCATE licence_vendor_drift_event CASCADE',
   'UPDATE licence_console_count SET observed_assigned_count=0','DELETE FROM licence_console_count','TRUNCATE licence_console_count'])
   await assert.rejects(()=>app.transaction(q=>q.query(sql)),/permission denied/);
  await assert.rejects(()=>owner.query("UPDATE licence_vendor_drift_event SET diff_description='{}'"),/append-only|immutable/i);
  await assert.rejects(()=>owner.query('UPDATE licence_console_count SET observed_assigned_count=0'),/append-only|immutable/i);
 });
 assert.ok(vendor.calls.every(call=>call.startsWith('GET ')),'zero POST, PUT, PATCH or DELETE reached the transport');
 assert.deepEqual(outbound,[]);
 console.log(JSON.stringify({rehearsal:'PASS',scope:'C75 vendor drift reconcile and console seat count on actual PostgreSQL under itam_app; synthetic in-memory provider transport and document metadata; no credential, no vendor, no network',results,vendor_reads:vendor.calls.length,outbound}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code,outbound}));process.exitCode=1;}
finally{await Promise.allSettled([owner.end(),pool.end()]);}
