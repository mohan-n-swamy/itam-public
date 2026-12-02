// C71 on disposable PostgreSQL under the app role. Provider observations come from an in-memory transport:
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
import {createProviderReclaimStore,enqueueProviderReclaim} from '../../dist/db/adapters/provider-reclaim-sql.js';
import {executeMappedReclaim,runProviderReclaim} from '../../dist/services/provider-reclaim-execution.js';
import {expectedIdentity} from '../../dist/services/provider-assignment-execution.js';
import {ProviderHttp} from '../../dist/services/providers/provider-http.js';
import {runDueReclaims} from '../../dist/jobs/provider-reclaim-runtime.js';
import {createSoftwarePortal} from '../../dist/services/software-portal.js';
import {createPolicyPublication,GOOGLE_REVOCATION_CLIENT_IDS} from '../../dist/services/policy-publication.js';
const outbound=[];
const refuseOutbound=kind=>(...args)=>{outbound.push(`${kind} ${String(args[0]?.href??args[0]?.url??args[0]?.host??args[0])}`);throw new Error('OutboundCallRefused');};
globalThis.fetch=async(...args)=>refuseOutbound('fetch')(...args);
for(const [name,client] of [['http',http],['https',https]]){client.request=refuseOutbound(`${name}.request`);client.get=refuseOutbound(`${name}.get`);}
syncBuiltinESMExports();
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url'],'Explicit local rehearsal URL required');
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.equal(url.hostname,'localhost');
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_r3_durable_provider_reclaim_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
// No query precedes the work: the portal's reads set their isolation level first.
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),mappings=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const store=createProviderReclaimStore(app),portal=createSoftwarePortal(app),policy=createPolicyPublication(app);
const suffix=randomUUID(),ids=Object.fromEntries(['a','b','c','d','e','f','g','h','j','k','n','manager','it','admin'].map(n=>[n,`reclaim-${n}-${suffix}`]));
const results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const TENANT=randomUUID(),CUSTOMER='synthetic-customer',ZERO={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[],reminted:[],states:{}};
const one=async(sql,params)=>(await owner.query(sql,params)).rows[0];
const counts=()=>one(`SELECT (SELECT count(*)::int FROM provider_reclaim) operations,(SELECT count(*)::int FROM provider_reclaim_attempt) attempts,
 (SELECT count(*)::int FROM licence_seat_event) events,(SELECT count(*)::int FROM licence_seat_current) seats,(SELECT count(*)::int FROM audit_event) audits,
 (SELECT count(*)::int FROM software_operation) receipts`);
const refusal=(name,status)=>error=>{assert.equal(error.name,name);assert.equal(error.statusCode,status);return true;};

async function setupProduct(capability){
 const product=`reclaim-product-${randomUUID()}`;let previous=null;
 for(const state of [1210,1220,1230,1240]){const event=randomUUID();await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
  product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,$3,'Synthetic reclaim software','fixture-vendor','Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
  $5,'Fixture only','sso',$6,$7,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,[event,product,previous,ids.it,capability,state,state===1210?10:20]);previous=event;}
 await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,
  data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
  SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`,[previous]);
 await owner.query('INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,20,2,clock_timestamp())',[product]);return product;
}
async function source(request,documentType=40){
 const doc=randomUUID(),audit=randomUUID(),body=Buffer.from('Synthetic provider mapping source'),hash=createHash('sha256').update(body).digest('hex');
 await owner.query('BEGIN');
 try{ // Synthetic stored blob metadata fixture, not a claim of a real uploaded business file.
  await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
   VALUES($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}')`,[audit,ids.it,doc]);
  await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,currency,uploaded_by_person_id,recorded_at,is_financial)
   VALUES($1,$3,'Synthetic provider source',NULL,$2,clock_timestamp(),false)`,[doc,ids.it,documentType]);
  await owner.query(`INSERT INTO document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
   VALUES($1,$2,$3,$3,$4,'application/pdf','fixture.pdf',$5)`,[doc,randomUUID(),hash,body.length,audit]);
  await owner.query('INSERT INTO document_tag VALUES($1,30,$2,10,clock_timestamp())',[doc,request]);
  await owner.query('COMMIT');return doc;
 }catch(error){await owner.query('ROLLBACK');throw error;}
}
const microsoftTarget=()=>({provider:'microsoft_365',tenant_id:TENANT,user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:[]});
const googleTarget=person=>({provider:'google_workspace',tenant_id:CUSTOMER,user_id:person,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'});
/** A recorded seat whose holder has since exited. With a target, the source-backed (product, person) mapping is published first through its own command. */
async function seat(person,capability,target){
 const product=await setupProduct(capability);
 let view=await software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic source-backed software need'},person);
 view=await decidePortalRequest(requests,{request_id:view.request.request_id,person_id:ids.manager,expected_state_code:220,action:'approve',reason:'Synthetic need approved'});
 view=await software.checkPool(view.request.request_id,ids.it);assert.equal(view.stamp.request_state_code,250);
 const request=view.request.request_id;
 await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,notice_period_days,seats_contracted,document_id,valid_from,event_at,recorded_at)
  VALUES($1,$2,'2000-01-01','2099-01-01',10,false,0,2,$3,clock_timestamp(),clock_timestamp(),clock_timestamp())`,[randomUUID(),product,await source(request,50)]);
 if(target)await mappings.publishMapping(ids.it,{idempotency_key:randomUUID(),request_id:request,expected_mapping_id:null,document_id:await source(request),target,reason:'Synthetic verified source mapping'});
 const event=randomUUID(),identity=target?expectedIdentity(target):`unmapped-${randomUUID()}`;
 await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,
  origin_system_code,vendor_call_outcome,idempotency_key,event_at,recorded_at,assignment_source_code) VALUES($1,10,$2,$3,$4,$5,10,$6,10,'verified',$7,clock_timestamp(),clock_timestamp(),10)`,
  [event,request,product,person,identity,ids.it,`fixture-seat:${event}`]);
 await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
  VALUES($1,$2,$3,clock_timestamp(),10,1320,$4)`,[product,person,identity,event]);
 await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1",[person]);
 return {product,person,event,identity,target};
}
const reclaim=(s,key=randomUUID())=>({operation:'reclaim_seat',idempotency_key:key,product_id:s.product,person_id:s.person,evidence_ref:'Synthetic exit evidence'});
const current=s=>one('SELECT seat_state_code,reclaim_state_code,last_event_id FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[s.product,s.person]);
const operation=id=>one('SELECT state_code,attempt_count,lease_token FROM provider_reclaim WHERE operation_id=$1',[id]);
// On a same-millisecond tie the claim's own row sorts behind the settle row it precedes.
const lastAttempt=id=>one(`SELECT state_code,observation FROM provider_reclaim_attempt WHERE operation_id=$1
 ORDER BY recorded_at DESC,attempt_number DESC,jsonb_exists(observation,'read_before_retry'),attempt_id DESC LIMIT 1`,[id]);
// The owner moves time; the legal-move trigger binds the app role only.
const staleFeed=on=>owner.query(`UPDATE sync_state SET last_synced_at=clock_timestamp()-$1::interval WHERE source='hrms.employee_master'`,[on?'3 days':'0']);
// The portal refuses every Google enqueue (C71 § STOP), so the Google worker path is rehearsed on an operation born through the store's own enqueue.
const enqueueGoogle=s=>app.transaction(q=>enqueueProviderReclaim(q,{product_id:s.product,person_id:s.person,capability:'google_workspace',actor:ids.it,seat:{vendor_seat_external_id:s.identity,last_event_id:s.event}}));
// Recorded instants are millisecond-grained, so the synthetic vendor takes a few: the settle row is then the newest by time, not by a tie-break.
const stillPending=async claim=>{await new Promise(done=>setTimeout(done,5));return {licence_removal:{idempotency_key:claim.operation.operation_id,status:'pending',attempts:1,last_error:'SYNTHETIC_PENDING'}};};
const makeDue=id=>owner.query("UPDATE provider_reclaim SET next_attempt_at=clock_timestamp()-interval '1 second' WHERE operation_id=$1",[id]);
const json=(status,value)=>new Response(value===null?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
/** In-memory Microsoft Graph: one tenant, a licence per user until removed. */
function syntheticMicrosoft({inherited=false}={}){
 const removed=new Set(),calls=[];
 const transport=async(address,init)=>{const u=new URL(address),method=init.method;calls.push(`${method} ${u.pathname}`);assert.equal(init.headers.authorization,'Bearer synthetic-token');
  if(u.pathname.endsWith('/organization'))return json(200,{value:[{id:TENANT}]});
  const user=u.pathname.split('/')[3];
  if(method==='POST'){removed.add(user);return json(200,{});}
  const sku=transport.sku.get(user),held=!removed.has(user);
  return json(200,{id:user,assignedLicenses:held?[{skuId:sku,disabledPlans:[]}]:[],licenseAssignmentStates:held?[{skuId:sku,assignedByGroup:inherited?'synthetic-group':null,state:'Active',error:'None',disabledPlans:[]}]:[]});};
 transport.sku=new Map();return {transport,calls,hold:t=>transport.sku.set(t.user_id,t.sku_id)};
}
/** In-memory Google Directory and Licensing. `sticky` grants survive their DELETE. */
function syntheticGoogle(tokens,sticky=[]){
 const state={suspended:false,licensed:true,tokens:new Set(tokens)},calls=[];
 const transport=async(address,init)=>{const path=new URL(address).pathname,method=init.method;calls.push(`${method} ${path}`);assert.equal(init.headers.authorization,'Bearer synthetic-token');
  if(path.endsWith('/signOut'))return json(204,null);
  if(path.endsWith('/tokens'))return json(200,{kind:'admin#directory#tokenList',items:[...state.tokens].map(clientId=>({clientId}))});
  if(path.includes('/tokens/')){const id=decodeURIComponent(path.split('/').at(-1));if(!sticky.includes(id))state.tokens.delete(id);return json(204,null);}
  if(path.startsWith('/admin/directory/v1/users/')){const user=decodeURIComponent(path.split('/')[5]);if(method==='PUT')state.suspended=true;
   return json(200,{id:user,suspended:state.suspended,customerId:CUSTOMER,primaryEmail:'synthetic.holder@example.test'});}
  if(method==='DELETE'){state.licensed=false;return json(204,null);}
  return state.licensed?json(200,{userId:'synthetic.holder@example.test',productId:'synthetic-vendor-product',skuId:'synthetic-sku'}):json(404,null);};
 return {state,calls,transport};
}
const httpFor=(transport,origins)=>new ProviderHttp(transport,async()=>'synthetic-token',origins);
const GRAPH=['https://graph.microsoft.com'],GOOGLE=['https://licensing.googleapis.com','https://admin.googleapis.com'];
const today=()=>new Date(Date.now()+330*60_000).toISOString().slice(0,10);
async function publish(changes,reason){
 const head=await one('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1');
 return policy.execute({operation:'publish',idempotency_key:randomUUID(),expected_version_id:head?.version_id??null,effective_on:today(),changes,reason},ids.admin);
}
try{
 await owner.connect();assert.equal(await app.transaction(async q=>(await q.query('SELECT current_user AS role')).rows[0].role),'itam_app');
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=67')).rows[0].n,1);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.length===1?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['admin',70]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status,records_synced) VALUES('hrms.employee_master',clock_timestamp(),'ok',100) ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok',records_synced=100");
 await publish({'people_feed.maximum_snapshot_age_seconds':86400},'Synthetic N17 for disposable C71 acceptance');
 const ms=syntheticMicrosoft(),A=await seat(ids.a,'microsoft_365',microsoftTarget()),B=await seat(ids.b,'microsoft_365',microsoftTarget());
 const C=await seat(ids.c,'microsoft_365',microsoftTarget()),D=await seat(ids.d,'microsoft_365',null),F=await seat(ids.f,'microsoft_365',microsoftTarget());
 for(const s of [A,B,F])ms.hold(s.target);
 let opA,opB,opC,opE,opF;

 await check('an API reclaim queues one operation on the recorded seat and calls no vendor; with the provider gate off the same command is refused and writes nothing',async()=>{
  const before=await counts();process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';
  const command=reclaim(A),receipt=await portal.execute(command,ids.it);opA=receipt.provider_reclaim.operation_id;
  assert.deepEqual({alias:receipt.reclaim_state_alias,kept:receipt.seat_remaining,events:receipt.events,state:receipt.provider_reclaim.state_code,owed:receipt.outstanding_steps},
   {alias:'pending',kept:true,events:[],state:1510,owed:['reclaim_seat']});
  // Keyed on the seat's last event, which the enqueue does not move; one human-audited observation; no seat event.
  assert.deepEqual(await current(A),{seat_state_code:1320,reclaim_state_code:10,last_event_id:A.event});
  assert.deepEqual(await one(`SELECT o.seat_event_id,o.state_code,a.actor_kind_code,a.actor_person_id,a.action_code,a.entity_type_code FROM provider_reclaim o
   JOIN provider_reclaim_attempt t USING(operation_id) JOIN audit_event a ON a.event_id=t.audit_event_id WHERE o.operation_id=$1`,[opA]),
   {seat_event_id:A.event,state_code:1510,actor_kind_code:10,actor_person_id:ids.it,action_code:720,entity_type_code:720});
  const queued=await counts();assert.deepEqual(queued,{...before,operations:before.operations+1,attempts:before.attempts+1,audits:before.audits+1,receipts:before.receipts+1});
  assert.deepEqual(await portal.execute(command,ids.it),receipt);assert.deepEqual(await counts(),queued);
  await assert.rejects(()=>portal.execute({...command,evidence_ref:'changed'},ids.it),refusal('SoftwareIdempotencyConflict',409));
  await assert.rejects(()=>portal.execute(reclaim(A),ids.it),refusal('RECLAIM_OBLIGATION_EXISTS',409));
  process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='false';
  try{await assert.rejects(()=>portal.execute(reclaim(B),ids.it),refusal('PROVIDER_DISPATCH_DISABLED',422));}
  finally{process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';}
  assert.deepEqual(await counts(),queued);assert.equal((await current(B)).reclaim_state_code,null);assert.deepEqual(ms.calls,[]);
 });
 await check('a seat with no provider mapping refuses MAPPING_REQUIRED, names the mapping to publish and keeps the seat; an active holder is still refused first',async()=>{
  const before=await counts();
  await assert.rejects(()=>portal.execute(reclaim(D),ids.it),error=>{assert.equal(error.name,'MAPPING_REQUIRED');assert.match(error.message,/Publish the provider mapping/);assert.doesNotMatch(error.message,/evidence path/);return true;});
  assert.deepEqual(await counts(),before);assert.deepEqual(await current(D),{seat_state_code:1320,reclaim_state_code:null,last_event_id:D.event});
  await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[B.person]);
  try{await assert.rejects(()=>portal.execute(reclaim(B),ids.it),refusal('ActiveHolderRefusedError',422));}
  finally{await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1",[B.person]);}
  assert.deepEqual(await counts(),before);
 });
 await check('a 401 retries and never ends the operation; the next pass verifies, writes one seat_reclaimed, removes the seat and frees the pool atomically',async()=>{
  const poolBefore=(await portal.list('pools',{limit:'100'},ids.it)).items.find(r=>r.product_id===A.product);assert.equal(poolBefore.seats_free,1);
  const rejected=await runDueReclaims(store,{microsoft_365:'synthetic-token'},async()=>new Response(null,{status:401}));
  assert.deepEqual(rejected,{...ZERO,due:1,credential_rejected:['microsoft_365'],states:{1530:1}});
  assert.deepEqual([(await lastAttempt(opA)).observation.steps.licence_removal.status,(await lastAttempt(opA)).observation.steps.licence_removal.code],['pending','CREDENTIAL_REJECTED']);
  // A rejected credential touched nothing: the seat stays pending (10), never incomplete (20).
  assert.deepEqual(await current(A),{seat_state_code:1320,reclaim_state_code:10,last_event_id:A.event});assert.equal((await one('SELECT count(*)::int n FROM licence_seat_event WHERE product_id=$1 AND event_kind_code=70',[A.product])).n,0);
  assert.deepEqual(await runDueReclaims(store,{microsoft_365:'synthetic-token'},ms.transport),{...ZERO},'backoff: not due yet');
  await makeDue(opA);
  assert.deepEqual(await runDueReclaims(store,{microsoft_365:'synthetic-token'},ms.transport),{...ZERO,due:1,states:{1550:1}});
  assert.equal(await current(A),undefined);
  const events=(await owner.query(`SELECT event_kind_code,actor_kind_code,actor_id,vendor_call_outcome,idempotency_key,resulting_pool_position,vendor_seat_external_id
   FROM licence_seat_event WHERE product_id=$1 AND event_kind_code<>10`,[A.product])).rows;
  assert.deepEqual(events,[{event_kind_code:70,actor_kind_code:20,actor_id:'license-engine',vendor_call_outcome:'verified',idempotency_key:opA,resulting_pool_position:2,vendor_seat_external_id:A.identity}]);
  assert.equal((await portal.list('pools',{limit:'100'},ids.it)).items.find(r=>r.product_id===A.product).seats_free,2);
  // Only the enqueue is a human act; every worker observation is the engine's.
  assert.deepEqual((await owner.query(`SELECT t.state_code,a.actor_kind_code,a.action_code FROM provider_reclaim_attempt t JOIN audit_event a ON a.event_id=t.audit_event_id
   WHERE t.operation_id=$1 ORDER BY t.recorded_at,t.attempt_number,t.state_code`,[opA])).rows.map(r=>[r.state_code,r.actor_kind_code,r.action_code]),
   [[1510,10,720],[1520,20,721],[1530,20,721],[1520,20,721],[1550,20,721]]);
  assert.ok(ms.calls.some(c=>c.startsWith('POST')));
 });
 await check('a holder who turns active after the claim ends at 1540 with the seat kept, though the vendor step verified',async()=>{
  opB=(await portal.execute(reclaim(B),ids.it)).provider_reclaim.operation_id;
  const ended=await runProviderReclaim(store,opB,async claim=>{const steps=await executeMappedReclaim(httpFor(ms.transport,GRAPH),claim);
   assert.equal(steps.licence_removal.status,'verified');await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[B.person]);return steps;});
  assert.equal(ended.state_code,1540);assert.equal((await lastAttempt(opB)).observation.code,'HOLDER_REPORTED_ACTIVE_DURING_EXECUTION');
  assert.deepEqual(await current(B),{seat_state_code:1320,reclaim_state_code:20,last_event_id:B.event});
  assert.equal((await one('SELECT count(*)::int n FROM licence_seat_event WHERE product_id=$1 AND event_kind_code=70',[B.product])).n,0);
 });
 await check('INHERITED_ASSIGNMENT_REQUIRES_OWNER ends in 1540; a verified result for another identity is never applied',async()=>{
  const inherited=syntheticMicrosoft({inherited:true});inherited.hold(C.target);
  opC=(await portal.execute(reclaim(C),ids.it)).provider_reclaim.operation_id;
  assert.equal((await runProviderReclaim(store,opC,claim=>executeMappedReclaim(httpFor(inherited.transport,GRAPH),claim))).state_code,1540);
  assert.equal((await lastAttempt(opC)).observation.code,'INHERITED_ASSIGNMENT_REQUIRES_OWNER');assert.equal((await current(C)).last_event_id,C.event);
  assert.ok(!inherited.calls.some(c=>c.startsWith('POST')),'no mutation was attempted');
 });
 await check('a stale lease settles nothing; an unbound verified result ends at 1540 and keeps the seat',async()=>{
  opF=(await portal.execute(reclaim(F),ids.it)).provider_reclaim.operation_id;
  const claim=await store.claim(opF);assert.equal(claim.operation.state_code,1520);assert.equal(await store.claim(opF),null,'a live lease is not re-claimed');
  await owner.query("UPDATE provider_reclaim SET lease_until=clock_timestamp()-interval '1 second' WHERE operation_id=$1",[opF]);
  const verified={licence_removal:{idempotency_key:opF,status:'verified',attempts:1,last_error:null,verified_identity:F.identity,verified_tenant_id:TENANT,verified_at:new Date().toISOString()}};
  assert.equal((await store.settle(claim,verified)).state_code,1520);assert.equal((await lastAttempt(opF)).observation.stale_lease,true);
  assert.equal((await current(F)).last_event_id,F.event);
  const again=await store.claim(opF);assert.notEqual(again.lease_token,claim.lease_token);assert.equal(again.operation.attempt_count,2);
  const foreign={licence_removal:{...verified.licence_removal,verified_tenant_id:randomUUID()}};
  assert.equal((await store.settle(again,foreign)).state_code,1540);assert.equal((await lastAttempt(opF)).observation.code,'RESULT_NOT_BOUND_TO_OPERATION');
  assert.equal((await current(F)).last_event_id,F.event);
 });

 let opA2;
 await check('a reversed seat_reclaimed restores the seat without the finished 1550 operation beside it, and the seat is reclaimed again under the same seat event',async()=>{
  const reclaimed=await one('SELECT event_id FROM licence_seat_event WHERE idempotency_key=$1',[opA]);
  await portal.execute({operation:'reverse_event',idempotency_key:randomUUID(),product_id:A.product,corrects_event_id:reclaimed.event_id,reason:'Synthetic correction of the reclaim'},ids.it);
  assert.deepEqual(await current(A),{seat_state_code:1320,reclaim_state_code:null,last_event_id:A.event});
  const shown=()=>portal.list('seats',{limit:'100'},ids.it).then(page=>page.items.find(r=>r.product_id===A.product).provider_reclaim);
  assert.equal(await shown(),null,'a verified reclaim is never shown on a held seat');
  opA2=(await portal.execute(reclaim(A),ids.it)).provider_reclaim.operation_id;assert.notEqual(opA2,opA);
  assert.deepEqual((await owner.query('SELECT state_code FROM provider_reclaim WHERE product_id=$1 AND seat_event_id=$2 ORDER BY created_at',[A.product,A.event])).rows.map(r=>r.state_code),[1550,1510]);
  assert.deepEqual([(await shown()).operation_id,(await shown()).state_code],[opA2,1510]);
  assert.equal((await portal.read(A.product,ids.it)).seats.find(r=>r.person_id===A.person).provider_reclaim.operation_id,opA2);
 });
 await check('an operation no worker claimed ends cancelled at 1570 and releases the seat; after an attempt the same finding keeps the obligation at 1540',async()=>{
  const H=await seat(ids.h,'microsoft_365',microsoftTarget());ms.hold(H.target);
  const first=(await portal.execute(reclaim(H),ids.it)).provider_reclaim.operation_id;
  await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[H.person]);
  const calls=ms.calls.length;assert.equal(await store.claim(first),null);assert.equal(ms.calls.length,calls);
  assert.deepEqual([(await operation(first)).state_code,(await operation(first)).attempt_count,(await lastAttempt(first)).observation.code],[1570,0,'HOLDER_REPORTED_ACTIVE']);
  assert.deepEqual(await current(H),{seat_state_code:1320,reclaim_state_code:null,last_event_id:H.event});
  assert.equal((await one("SELECT alias FROM code_alias WHERE vocabulary='provider_execution_state' AND code=1570")).alias,'cancelled_before_dispatch');
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1520,updated_at=clock_timestamp() WHERE operation_id=$1',[first])),/provider_reclaim 1570 is terminal/);
  // The person exits again: 1570 holds no obligation, so the same seat is reclaimed under a new operation.
  await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1",[H.person]);
  const second=(await portal.execute(reclaim(H),ids.it)).provider_reclaim.operation_id;assert.equal((await current(H)).reclaim_state_code,10);
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1540,updated_at=clock_timestamp() WHERE operation_id=$1',[second])),/move 1510 to 1540 is not legal/);
  assert.equal((await runProviderReclaim(store,second,stillPending)).state_code,1530);
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1570,updated_at=clock_timestamp() WHERE operation_id=$1',[second])),/move 1530 to 1570 is not legal/);
  await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[H.person]);await makeDue(second);
  assert.equal(await store.claim(second),null);
  assert.deepEqual([(await operation(second)).state_code,(await lastAttempt(second)).observation.code,(await current(H)).reclaim_state_code],[1540,'HOLDER_REPORTED_ACTIVE',20]);
 });
 await check('a feed that is stale at settle never spends the retry budget: a vendor-verified reclaim waits at 1530 past attempt 8, then completes; a pending result at attempt 8 does end',async()=>{
  const K=await seat(ids.k,'microsoft_365',microsoftTarget()),opK=(await portal.execute(reclaim(K),ids.it)).provider_reclaim.operation_id;
  // The owner moves the counter; the control shows the ceiling is live at this count.
  await owner.query('UPDATE provider_reclaim SET attempt_count=7 WHERE operation_id=$1',[opK]);
  assert.equal((await runProviderReclaim(store,opK,stillPending)).state_code,1540);
  assert.equal((await lastAttempt(opK)).observation.code,'RETRY_BUDGET_EXHAUSTED');
  const J=await seat(ids.j,'microsoft_365',microsoftTarget());ms.hold(J.target);
  const opJ=(await portal.execute(reclaim(J),ids.it)).provider_reclaim.operation_id;
  await owner.query('UPDATE provider_reclaim SET attempt_count=7 WHERE operation_id=$1',[opJ]);
  try{
   const waited=await runProviderReclaim(store,opJ,async claim=>{const steps=await executeMappedReclaim(httpFor(ms.transport,GRAPH),claim);assert.equal(steps.licence_removal.status,'verified');await staleFeed(true);return steps;});
   assert.deepEqual([waited.state_code,waited.attempt_count,(await lastAttempt(opJ)).observation.code],[1530,8,'FEED_READ_UNAVAILABLE']);
   await makeDue(opJ);assert.equal(await store.claim(opJ),null,'a stale feed is not claimed');assert.equal((await operation(opJ)).attempt_count,8);
  }finally{await staleFeed(false);}
  assert.notEqual((await current(J)),undefined);
  assert.equal((await runProviderReclaim(store,opJ,claim=>executeMappedReclaim(httpFor(ms.transport,GRAPH),claim))).state_code,1550);assert.equal(await current(J),undefined);
 });

 const E=await seat(ids.e,'google_workspace',googleTarget(ids.e)),LIST=['synthetic-approved-client.apps.example'];
 await check('Google: the portal refuses every enqueue by name (a verified run could only end stuck); the store refuses an unpublished list; a list withdrawn after enqueue leaves the due window, is not claimed and spends no attempt',async()=>{
  const before=await counts(),refused=code=>error=>{assert.equal(error.code,code);assert.equal(error.statusCode,422);return true;};
  // Positive control: the same command on a Microsoft seat queued above under the same gate.
  await assert.rejects(()=>portal.execute(reclaim(E),ids.it),refusal('GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED',422));
  await assert.rejects(()=>enqueueGoogle(E),refused('REVOCATION_CLIENT_LIST_UNPUBLISHED'));assert.deepEqual(await counts(),before);
  const published=await publish({[GOOGLE_REVOCATION_CLIENT_IDS]:LIST},'Synthetic approved client list');assert.deepEqual(published.values[GOOGLE_REVOCATION_CLIENT_IDS],LIST);
  await assert.rejects(()=>portal.execute(reclaim(E),ids.it),refusal('GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED',422));
  const receipt=await enqueueGoogle(E);opE=receipt.operation_id;
  assert.deepEqual(receipt.outstanding_steps,['suspend','revoke_third_party_oauth_grants','reclaim_seat','downstream_sso_sessions']);
  // The owner moves time: the Google operation becomes the oldest, ahead of the Microsoft one queued on A, in a window of one.
  await owner.query("UPDATE provider_reclaim SET updated_at=updated_at-interval '1 day' WHERE operation_id=$1",[opE]);
  const window=()=>store.due(1,['google_workspace','microsoft_365']).then(rows=>rows.map(r=>r.operation_id));
  assert.deepEqual(await window(),[opE]);
  await publish({[GOOGLE_REVOCATION_CLIENT_IDS]:null},'Synthetic withdrawal');
  assert.deepEqual(await window(),[opA2],'an operation claim() would decline never holds the window');
  const idle=syntheticGoogle(LIST);
  assert.deepEqual(await runDueReclaims(store,{google_workspace:'synthetic-token'},idle.transport),{...ZERO});
  assert.equal(await store.claim(opE),null);
  assert.deepEqual([(await operation(opE)).state_code,(await operation(opE)).attempt_count],[1510,0]);assert.deepEqual(idle.calls,[]);
  await publish({[GOOGLE_REVOCATION_CLIENT_IDS]:LIST},'Synthetic approved client list restored');
 });
 await check('Google: a grant still present after its DELETE stays pending at 1530, the seat is kept suspended and the licence is never touched',async()=>{
  const sticky=syntheticGoogle([...LIST,'unlisted-client'],LIST);
  assert.deepEqual(await runDueReclaims(store,{google_workspace:'synthetic-token'},sticky.transport),{...ZERO,due:1,states:{1530:1}});
  const seen=(await lastAttempt(opE)).observation;
  assert.deepEqual([seen.steps.suspend.status,seen.steps.token_revocation.status,seen.steps.token_revocation.code,seen.steps.licence_removal],['verified','pending','TOKENS_NOT_REVOKED',null]);
  assert.deepEqual(seen.outstanding_steps,['revoke_third_party_oauth_grants','reclaim_seat','downstream_sso_sessions']);
  assert.deepEqual(await current(E),{seat_state_code:1340,reclaim_state_code:20,last_event_id:E.event});
  assert.equal(sticky.state.licensed,true);assert.ok(!sticky.calls.some(c=>c.includes('/apps/licensing')));
 });
 await check('Google: token present then revoked verifies the step once; the store ends a full run at 1540 DOWNSTREAM_SSO_SESSIONS_UNVERIFIED with the seat kept, which is why the portal queues none',async()=>{
  await makeDue(opE);const google=syntheticGoogle([...LIST,'unlisted-client']);
  assert.deepEqual(await runDueReclaims(store,{google_workspace:'synthetic-token'},google.transport),{...ZERO,due:1,states:{1540:1}});
  const seen=(await lastAttempt(opE)).observation;assert.equal(seen.code,'DOWNSTREAM_SSO_SESSIONS_UNVERIFIED');assert.deepEqual(seen.outstanding_steps,['downstream_sso_sessions']);
  assert.deepEqual(['suspend','token_revocation','sign_out','licence_removal'].map(s=>seen.steps[s].status),['verified','verified','pending','verified']);
  assert.equal(seen.steps.sign_out.code,'GOOGLE_SIGNOUT_ACKNOWLEDGED_READBACK_UNAVAILABLE');
  assert.deepEqual([...google.state.tokens],['unlisted-client'],'only the published clients are revoked');
  // One suspend fact across two attempts, one revocation narrowed to OAuth grants, and no reclaim: the seat stays recorded.
  assert.deepEqual((await owner.query(`SELECT event_kind_code,revoked,actor_kind_code,vendor_call_outcome,idempotency_key FROM licence_seat_event
   WHERE product_id=$1 AND event_kind_code<>10 ORDER BY event_kind_code`,[E.product])).rows,
   [{event_kind_code:50,revoked:null,actor_kind_code:20,vendor_call_outcome:'verified',idempotency_key:`${opE}:suspend`},
    {event_kind_code:60,revoked:'third_party_oauth_grants',actor_kind_code:20,vendor_call_outcome:'verified',idempotency_key:`${opE}:token_revocation`}]);
  assert.deepEqual(await current(E),{seat_state_code:1340,reclaim_state_code:20,last_event_id:E.event});
  assert.equal((await portal.list('pools',{limit:'100'},ids.it)).items.find(r=>r.product_id===E.product).seats_free,1,'the pool is not freed');
 });
 await check('the seat detail and the seats list show operation state, attempts and outstanding steps; an employee cannot read them',async()=>{
  const listed=(await portal.list('seats',{limit:'100'},ids.it)).items.find(r=>r.product_id===E.product);
  const detail=(await portal.read(E.product,ids.it)).seats.find(r=>r.person_id===E.person);
  for(const shown of [listed.provider_reclaim,detail.provider_reclaim]){
   assert.deepEqual({id:shown.operation_id,s:shown.state_code,a:shown.state_alias,n:shown.attempt_count,owed:shown.outstanding_steps},
    {id:opE,s:1540,a:'reconciliation',n:2,owed:['downstream_sso_sessions']});
   assert.match(shown.updated_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
   assert.deepEqual(shown.attempts.map(t=>[t.state_code,t.code]),[[1510,null],[1520,null],[1530,null],[1520,null],[1540,'DOWNSTREAM_SSO_SESSIONS_UNVERIFIED']]);
   assert.ok(!JSON.stringify(shown).includes('synthetic-approved-client'),'no client id or provider body leaves through the read');}
  assert.deepEqual(detail.outstanding_steps,['downstream_sso_sessions']);
  assert.equal((await portal.list('seats',{limit:'100'},ids.it)).items.find(r=>r.product_id===D.product).provider_reclaim,null);
  await assert.rejects(()=>portal.list('seats',{limit:'100'},ids.manager),refusal('SoftwareAccessRefusedError',403));
 });
 await check('the database refuses what the store never does: late birth, a way out of 1540, 1550 beside a seat, and any rewrite of an attempt',async()=>{
  // A held, mapped seat with no operation: each refusal below differs from the control in one value only.
  const G=await seat(ids.n,'microsoft_365',microsoftTarget()),mapped=await one('SELECT mapping_id FROM provider_mapping WHERE product_id=$1 AND person_id=$2',[G.product,G.person]);
  const born=(state,attempts,event)=>app.transaction(async q=>{await q.query(`INSERT INTO provider_reclaim(operation_id,product_id,person_id,mapping_id,seat_event_id,vendor_seat_external_id,requested_by_person_id,state_code,attempt_count,created_at,updated_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,clock_timestamp(),clock_timestamp())`,[randomUUID(),G.product,G.person,mapped.mapping_id,event,G.identity,ids.it,state,attempts]);throw new Error('CONTROL_ROLLED_BACK');});
  // Positive control: the 1510 birth on the recorded seat passes the trigger and every constraint, then is rolled back.
  await assert.rejects(()=>born(1510,0,G.event),/^Error: CONTROL_ROLLED_BACK$/);
  for(const late of [1520,1540,1550,1570])await assert.rejects(()=>born(late,0,G.event),/born at 1510 with no attempt on the recorded seat/);
  await assert.rejects(()=>born(1510,1,G.event),/born at 1510 with no attempt on the recorded seat/);
  await assert.rejects(()=>born(1510,0,A.event),/born at 1510 with no attempt on the recorded seat/);
  assert.equal((await one('SELECT count(*)::int n FROM provider_reclaim WHERE product_id=$1',[G.product])).n,0);
  assert.equal((await operation(opA)).state_code,1550);
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1530,updated_at=clock_timestamp() WHERE operation_id=$1',[opC])),/provider_reclaim 1540 is terminal/);
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1510,updated_at=clock_timestamp() WHERE operation_id=$1',[opA])),/provider_reclaim 1550 is terminal/);
  const live=await seat(ids.g,'microsoft_365',microsoftTarget());ms.hold(live.target);
  const opLive=(await portal.execute(reclaim(live),ids.it)).provider_reclaim.operation_id,claim=await store.claim(opLive);assert.equal(claim.operation.state_code,1520);
  const jump=()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET state_code=1550,lease_token=NULL,lease_until=NULL,updated_at=clock_timestamp() WHERE operation_id=$1',[opLive]));
  await assert.rejects(jump,/1550 requires the verified reclaim event and no current seat/);
  await owner.query('DELETE FROM licence_seat_current WHERE product_id=$1',[live.product]);
  await assert.rejects(jump,/1550 requires the verified reclaim event and no current seat/,'no seat, but no engine event either');
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE provider_reclaim SET attempt_count=0,lease_token=$2,updated_at=clock_timestamp() WHERE operation_id=$1',[opLive,randomUUID()])),/attempt_count never decreases/);
  for(const sql of ["UPDATE provider_reclaim_attempt SET observation='{}'",'DELETE FROM provider_reclaim_attempt','DELETE FROM provider_reclaim'])
   await assert.rejects(()=>app.transaction(q=>q.query(sql)),/permission denied/);
  await assert.rejects(()=>owner.query("UPDATE provider_reclaim_attempt SET observation='{}'"),/append-only|immutable/i);
 });
 await check('the policy guard admits a valid client list and refuses a non-list, an empty, a duplicate, an untrimmed and an over-100 list',async()=>{
  const head=await one('SELECT version_id,dial_values FROM policy_publication ORDER BY publication_number DESC LIMIT 1');
  assert.deepEqual(head.dial_values[GOOGLE_REVOCATION_CLIENT_IDS],LIST);assert.equal(Object.keys(head.dial_values).length,21);
  const raw=value=>owner.query(`INSERT INTO policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
   VALUES($1,$2,current_date,clock_timestamp(),clock_timestamp(),$3,'direct client list probe',$4::jsonb,$5,$6,'{}'::jsonb)`,
   [randomUUID(),head.version_id,ids.admin,JSON.stringify({...head.dial_values,[GOOGLE_REVOCATION_CLIENT_IDS]:value}),randomUUID(),randomUUID()]);
  for(const bad of ['one-client',7,[],['a','a'],[' a'],[7],Array.from({length:101},(_,i)=>`client-${i}`)])await assert.rejects(()=>raw(bad),/invalid revocation client id list/);
  // The same direct insert with a valid list passes the value check and reaches the next guard.
  await assert.rejects(()=>raw(['a','b']),/policy effective\/publication order must increase|correlated human audit/);
  const {[GOOGLE_REVOCATION_CLIENT_IDS]:_gone,...legacy}=head.dial_values;
  await assert.rejects(()=>owner.query(`INSERT INTO policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
   VALUES($1,$2,current_date,clock_timestamp(),clock_timestamp(),$3,'legacy 20-key snapshot',$4::jsonb,$5,$6,'{}'::jsonb)`,[randomUUID(),head.version_id,ids.admin,JSON.stringify(legacy),randomUUID(),randomUUID()]),/full known dial snapshot/);
  await assert.rejects(()=>publish({[GOOGLE_REVOCATION_CLIENT_IDS]:['a','a']},'duplicate'),/PolicyDialValueRefused/);
 });
 assert.deepEqual(outbound,[]);
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Durable provider reclaim on actual PostgreSQL under itam_app; synthetic in-memory provider transport and document metadata; no credential, no vendor network',outbound_http_calls:outbound.length,checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code,outbound}));process.exitCode=1;}
finally{delete process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED;await Promise.allSettled([owner.end(),pool.end()]);}
