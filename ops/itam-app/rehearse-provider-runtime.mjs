// Composed HTTP routes and the gated worker pass on actual PostgreSQL under the app role.
// Provider observations come from an in-memory synthetic transport: no credential, no network.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createDbHandle} from '../../dist/db/pool.js';
import {createApp} from '../../dist/http/app.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {createSoftwareRequests,readApprovedSoftwareBinding} from '../../dist/services/software-request-binding.js';
import {decidePortalRequest} from '../../dist/services/request-workflow.js';
import {createProviderAssignmentStore} from '../../dist/db/adapters/provider-assignment-sql.js';
import {resolveProviderRuntime,runDueAssignments} from '../../dist/jobs/provider-assignment-runtime.js';
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url']);
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.equal(url.hostname,'localhost');
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_provider_runtime_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),store=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const suffix=randomUUID(),ids=Object.fromEntries(['employee','employee2','employee3','employee4','manager','it','otherAdmin'].map(n=>[n,`runtime-${n}-${suffix}`]));
const results=[];let stage='setup',http,gated;const ALL=['google_workspace','microsoft_365'],ZERO={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[],reminted:[],states:{}};const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const counts=async()=> (await owner.query(`SELECT (SELECT count(*)::int FROM provider_mapping) mappings,
  (SELECT count(*)::int FROM provider_assignment) operations,(SELECT count(*)::int FROM provider_assignment_attempt) attempts,
  (SELECT COALESCE(sum(attempt_count),0)::int FROM provider_assignment) attempt_total,
  (SELECT count(*)::int FROM licence_seat_event) seats,(SELECT count(*)::int FROM audit_event) audits`)).rows[0];
const call=(actor,method,path,payload)=>http.inject({method,url:path,...(actor?{headers:{authorization:actor}}:{}),...(payload===undefined?{}:{payload})});
const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
async function setupProduct(owned=1,capability='google_workspace'){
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
 if(capability!=='google_workspace')await owner.query('UPDATE software_product_current SET admin_api_capability=$2 WHERE product_id=$1',[product,capability]);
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
function mappingCommand(document,person=ids.employee,previous=null){
 const command={idempotency_key:randomUUID(),expected_mapping_id:previous,document_id:document,
  target:{provider:'google_workspace',tenant_id:'synthetic-customer',user_id:person,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'},reason:'Synthetic verified source mapping'};
 return command;
}
async function term(product,request,end='2099-01-01'){
 await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,
    notice_period_days,seats_contracted,document_id,valid_from,event_at,recorded_at)
    VALUES($1,$2,'2000-01-01',$3,10,false,0,1,$4,clock_timestamp(),clock_timestamp(),clock_timestamp())`,[randomUUID(),product,end,await source(request,50)]);
}

// In-memory stand-in for the Google Directory and Licensing reads and the one licence write.
function syntheticGoogle(target,email){
 let licensed=false;const calls=[];
 const transport=async(address,init)=>{calls.push(`${init.method} ${new URL(address).origin}`);assert.equal(init.headers.authorization,'Bearer synthetic-token');
  const path=new URL(address).pathname,json=(status,value)=>new Response(value===null?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
  if(path.startsWith('/admin/directory/v1/users/'))return json(200,{id:target.user_id,suspended:false,customerId:target.tenant_id,primaryEmail:email});
  if(init.method==='POST'){licensed=true;return json(200,{userId:email,productId:target.product_id,skuId:target.sku_id});}
  return licensed?json(200,{userId:email,productId:target.product_id,skuId:target.sku_id}):json(404,null);};
 return {transport,calls};
}
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 48')).rows[0].n,48);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.startsWith('employee')?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['otherAdmin',70]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 // The reserve route is open only while the dispatcher gate is on; the gate is read when the app is composed.
 const guard={resolvePerson:async h=>{if(!Object.values(ids).includes(h))throw Error('no identity');return h;}};
 process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='false';gated=createApp(app,guard);
 process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';http=createApp(app,guard);
 const product=await setupProduct(2),request=await approved(product),document=await source(request);await term(product,request);
 const base=`/api/requests/${request}`,command=mappingCommand(document);
 await check('unauthenticated callers are refused and only an exact request operator reads or writes',async()=>{
  const ok=await call(ids.it,'GET',`${base}/provider-assignment`);assert.equal(ok.statusCode,200);assert.equal(ok.headers['cache-control'],'no-store');
  const before=await counts();
  for(const [method,path,payload] of [['GET',`${base}/provider-assignment`],['POST',`${base}/provider-mapping`,command],['POST',`${base}/provider-assignment`,{mapping_id:command.idempotency_key,expected_state_code:250}]]){
   assert.equal((await call(null,method,path,payload)).statusCode,401);
   for(const actor of [ids.employee,ids.manager,ids.otherAdmin]){const refused=await call(actor,method,path,payload);assert.equal(refused.statusCode,403);assert.equal(refused.json().message,'REQUEST_OPERATOR_REQUIRED');}
  }
  assert.deepEqual(await counts(),before);
 });
 await check('a stale identity feed refuses the operator with 403, never 500, and writes nothing',async()=>{
  const before=await counts();
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
  try{for(const [method,path,payload] of [['GET',`${base}/provider-assignment`],['POST',`${base}/provider-mapping`,command],['POST',`${base}/provider-assignment`,{mapping_id:command.idempotency_key,expected_state_code:250}]]){
   const refused=await call(ids.it,method,path,payload);assert.equal(refused.statusCode,403);assert.equal(refused.json().message,'REQUEST_OPERATOR_REQUIRED');}}
  finally{await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");}
  assert.deepEqual(await counts(),before);assert.equal((await call(ids.it,'GET',`${base}/provider-assignment`)).statusCode,200);
 });
 await check('read before publication shows the gap and only the tagged approval document as a source',async()=>{
  const view=(await call(ids.it,'GET',`${base}/provider-assignment`)).json();
  assert.deepEqual({m:view.mapping,h:view.head_mapping_id,d:view.dispatch_enabled,o:view.operation,a:view.attempts,c:view.provider_capability,p:view.person_id},{m:null,h:null,d:true,o:null,a:[],c:'google_workspace',p:ids.employee});
  assert.deepEqual(view.source_documents.map(d=>d.document_id),[document]);
 });
 await check('mapping publication replays the same attempt and refuses forged, changed and unsourced commands without writing',async()=>{
  const first=await call(ids.it,'POST',`${base}/provider-mapping`,command);assert.equal(first.statusCode,200);
  assert.equal(first.json().mapping.mapping_id,command.idempotency_key);assert.match(first.json().mapping.recorded_at,ISO);assert.equal(first.json().mapping.source_document_id,document);
  const audit=(await owner.query('SELECT a.actor_kind_code,a.actor_person_id FROM provider_mapping m JOIN audit_event a ON a.event_id=m.audit_event_id WHERE m.mapping_id=$1',[command.idempotency_key])).rows[0];
  assert.deepEqual(audit,{actor_kind_code:10,actor_person_id:ids.it});
  const before=await counts(),replay=await call(ids.it,'POST',`${base}/provider-mapping`,command);
  assert.equal(replay.statusCode,200);assert.equal(replay.json().mapping.mapping_id,command.idempotency_key);
  for(const [payload,status,code] of [[{...command,reason:'changed'},409,'MAPPING_IDEMPOTENCY_CONFLICT'],[{...command,request_id:request},400,'INVALID_COMMAND'],
   [{...command,target:{...command.target,token:'secret'}},400,'INVALID_COMMAND'],[{...command,idempotency_key:randomUUID()},409,'MAPPING_HEAD_CHANGED'],
   [{...command,idempotency_key:randomUUID(),expected_mapping_id:command.idempotency_key,document_id:randomUUID()},422,'REQUEST_MAPPING_SOURCE_REQUIRED'],
   [{...command,idempotency_key:'not-a-uuid'},400,'INVALID_UUID']]){
   const refused=await call(ids.it,'POST',`${base}/provider-mapping`,payload);assert.equal(refused.statusCode,status);assert.equal(refused.json().message,code);}
  assert.deepEqual(await counts(),before);
 });
 let operationId;
 await check('with the dispatcher gate off a reservation is refused after authorization and holds nothing; publishing stays open',async()=>{
  const before=await counts(),payload={mapping_id:command.idempotency_key,expected_state_code:250};
  const view=await gated.inject({method:'GET',url:`${base}/provider-assignment`,headers:{authorization:ids.it}});assert.equal(view.statusCode,200);assert.equal(view.json().dispatch_enabled,false);
  const refused=await gated.inject({method:'POST',url:`${base}/provider-assignment`,headers:{authorization:ids.it},payload});
  assert.equal(refused.statusCode,422);assert.equal(refused.json().message,'PROVIDER_DISPATCH_DISABLED');
  assert.equal((await gated.inject({method:'POST',url:`${base}/provider-assignment`,headers:{authorization:ids.employee},payload})).statusCode,403);
  assert.equal((await gated.inject({method:'POST',url:`${base}/provider-mapping`,headers:{authorization:ids.it},payload:command})).statusCode,200);
  assert.deepEqual(await counts(),before);
  const detail=await call(ids.it,'GET',base);assert.equal(detail.statusCode,200);assert.ok(detail.json().allowed_actions.includes('cancel'),'an unreserved request stays cancellable');
 });
 await check('reservation at approved state 250 is audited to the human operator, replays, and sends nothing',async()=>{
  for(const [payload,status,code] of [[{mapping_id:command.idempotency_key,expected_state_code:260},400,'APPROVED_STATE_250_REQUIRED'],[{mapping_id:randomUUID(),expected_state_code:250},422,'PROVIDER_MAPPING_REQUIRED'],
   [{mapping_id:command.idempotency_key,expected_state_code:250,operation:'software_assign'},400,'INVALID_COMMAND']]){
   const refused=await call(ids.it,'POST',`${base}/provider-assignment`,payload);assert.equal(refused.statusCode,status);assert.equal(refused.json().message,code);}
  assert.equal((await counts()).operations,0);
  const reserved=await call(ids.it,'POST',`${base}/provider-assignment`,{mapping_id:command.idempotency_key,expected_state_code:250});assert.equal(reserved.statusCode,200);
  const view=reserved.json();operationId=view.operation.operation_id;
  assert.deepEqual({s:view.operation.state_code,a:view.operation.state_alias,n:view.operation.attempt_count,l:view.operation.lease_until,x:view.operation.next_attempt_at,by:view.operation.reserved_by_person_id},
   {s:1510,a:'reserved',n:0,l:null,x:null,by:ids.it});assert.match(view.operation.created_at,ISO);
  assert.equal(view.attempts.length,1);assert.equal(view.attempts[0].state_code,1510);assert.equal(view.attempts[0].observation.reserved_by_person_id,ids.it);
  const audit=(await owner.query('SELECT a.actor_kind_code,a.actor_person_id FROM provider_assignment_attempt t JOIN audit_event a ON a.event_id=t.audit_event_id WHERE t.operation_id=$1',[operationId])).rows;
  assert.deepEqual(audit,[{actor_kind_code:10,actor_person_id:ids.it}]);
  const before=await counts(),replay=await call(ids.it,'POST',`${base}/provider-assignment`,{mapping_id:command.idempotency_key,expected_state_code:250});
  assert.equal(replay.statusCode,200);assert.equal(replay.json().operation.operation_id,operationId);assert.deepEqual(await counts(),before);
  const other=await call(ids.it,'POST',`${base}/provider-assignment`,{mapping_id:randomUUID(),expected_state_code:250});
  assert.equal(other.statusCode,409);assert.equal(other.json().message,'ASSIGNMENT_CONFLICT');
  assert.equal((await owner.query('SELECT request_state_code c FROM request_current WHERE request_id=$1',[request])).rows[0].c,250);assert.equal((await counts()).seats,0);
 });
 await check('Adobe reservation stays refused through the route',async()=>{
  const adobe=await setupProduct();await owner.query("UPDATE software_product_current SET admin_api_capability='adobe' WHERE product_id=$1",[adobe]);
  const adobeRequest=await approved(adobe,ids.employee2),key=randomUUID();
  const published=await call(ids.it,'POST',`/api/requests/${adobeRequest}/provider-mapping`,{idempotency_key:key,expected_mapping_id:null,document_id:await source(adobeRequest),reason:'Synthetic Adobe source',
   target:{provider:'adobe',tenant_id:'synthetic@AdobeOrg',user_id:ids.employee2,email:'synthetic@example.test',domain:'example.test',identity_type:'enterpriseID',profile_id:42,product_name:'Synthetic product'}});
  assert.equal(published.statusCode,200);const before=await counts();
  const refused=await call(ids.it,'POST',`/api/requests/${adobeRequest}/provider-assignment`,{mapping_id:key,expected_state_code:250});
  assert.equal(refused.statusCode,422);assert.equal(refused.json().message,'ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE');assert.deepEqual(await counts(),before);
 });
 await check('worker is disabled by default, refuses without credentials, and never claims an operation it has no credential for',async()=>{
  assert.deepEqual((await store.due(25,ALL)).map(d=>d.operation_id),[operationId]);const before=await counts();
  const unread=async()=>{throw Error('a disabled worker must not read credentials');};
  assert.equal(await resolveProviderRuntime({},unread),null);assert.equal(await resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'false',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},unread),null);
  const absent=async()=>{throw Object.assign(Error('synthetic absent file'),{code:'ENOENT'});};
  assert.deepEqual(await resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},async()=>'synthetic-token\n'),{google_workspace:'synthetic-token',microsoft_365:'synthetic-token'});
  await assert.rejects(()=>resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true'},absent),/credential directory is not configured/);
  await assert.rejects(()=>resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},absent),/credentials are not configured/);
  const refuseNetwork=async()=>{throw Error('no transport call is permitted without a credential');};
  assert.deepEqual(await store.due(25,['microsoft_365']),[]);await assert.rejects(()=>store.due(25,'google_workspace'),/INVALID_PROVIDERS/);
  assert.deepEqual(await runDueAssignments(store,{microsoft_365:'synthetic-token'},refuseNetwork),ZERO);
  assert.deepEqual(await counts(),before);
 });
 await check('ambiguous synthetic transport keeps the obligation in retry, history is readable, and the operation is not due early',async()=>{
  const summary=await runDueAssignments(store,{google_workspace:'synthetic-token'},async()=>{throw Error('synthetic socket failure');});
  assert.deepEqual(summary,{...ZERO,due:1,states:{1530:1}});
  const view=(await call(ids.it,'GET',`${base}/provider-assignment`)).json();
  assert.deepEqual(view.attempts.map(a=>a.state_code),[1510,1520,1530]);assert.deepEqual(view.attempts.map(a=>a.state_alias),['reserved','running','retry']);
  assert.equal(view.operation.state_code,1530);assert.equal(view.operation.attempt_count,1);assert.match(view.operation.next_attempt_at,ISO);assert.equal(view.operation.lease_until,null);
  assert.equal(view.attempts[2].observation.status,'pending');assert.ok(!JSON.stringify(view).includes('synthetic socket failure'));
  assert.deepEqual(await store.due(25,ALL),[]);assert.equal((await counts()).seats,0);
 });
 await check('synthetic verified provider read finalizes once through the worker pass; a second pass finds nothing due',async()=>{
  await owner.query('UPDATE provider_assignment SET next_attempt_at=clock_timestamp() WHERE operation_id=$1',[operationId]);
  const google=syntheticGoogle(command.target,'synthetic.employee@example.test');
  assert.deepEqual(await runDueAssignments(store,{google_workspace:'synthetic-token'},google.transport),{...ZERO,due:1,states:{1550:1}});
  assert.equal(google.calls.filter(c=>c.startsWith('POST')).length,1);assert.ok(google.calls.every(c=>/ https:\/\/(admin|licensing)\.googleapis\.com$/.test(c)));
  const view=(await call(ids.it,'GET',`${base}/provider-assignment`)).json();assert.equal(view.operation.state_code,1550);assert.equal(view.operation.state_alias,'verified');
  assert.equal((await owner.query('SELECT request_state_code c FROM request_current WHERE request_id=$1',[request])).rows[0].c,260);
  const seat=(await owner.query('SELECT actor_kind_code,actor_id,vendor_seat_external_id FROM licence_seat_event WHERE request_id=$1',[request])).rows;
  assert.deepEqual(seat,[{actor_kind_code:20,actor_id:'license-engine',vendor_seat_external_id:`${command.target.user_id}/${command.target.product_id}/${command.target.sku_id}`}]);
  const before=await counts();assert.deepEqual(await runDueAssignments(store,{google_workspace:'synthetic-token'},async()=>{throw Error('nothing is due');}),ZERO);
  assert.deepEqual(await counts(),before);
  const replay=await call(ids.it,'POST',`${base}/provider-assignment`,{mapping_id:command.idempotency_key,expected_state_code:250});assert.equal(replay.statusCode,200);assert.equal(replay.json().operation.state_code,1550);
  // The verified identity and history stay reachable at 260: the operator keeps the entry, the recipient never gets it.
  assert.ok((await call(ids.it,'GET',base)).json().allowed_actions.includes('software_assign'));
  const own=await call(ids.employee,'GET',base);assert.equal(own.statusCode,200);assert.ok(!own.json().allowed_actions.includes('software_assign'));
 });
 await check('a corrected mapping after reservation sends the operation to reconciliation without a provider call or a released seat',async()=>{
  const second=await approved(product,ids.employee2),path=`/api/requests/${second}`,first=mappingCommand(await source(second),ids.employee2);
  assert.equal((await call(ids.it,'POST',`${path}/provider-mapping`,first)).statusCode,200);
  assert.equal((await call(ids.it,'POST',`${path}/provider-assignment`,{mapping_id:first.idempotency_key,expected_state_code:250})).statusCode,200);
  const corrected=mappingCommand(await source(second),ids.employee2,first.idempotency_key);corrected.target.user_id=`${ids.employee2}-alias`;
  const published=await call(ids.it,'POST',`${path}/provider-mapping`,corrected);assert.equal(published.statusCode,200);
  assert.equal((await owner.query('SELECT previous_mapping_id p FROM provider_mapping WHERE mapping_id=$1',[corrected.idempotency_key])).rows[0].p,first.idempotency_key);
  assert.deepEqual(await runDueAssignments(store,{google_workspace:'synthetic-token'},async()=>{throw Error('a changed mapping must not reach the provider');}),{...ZERO,due:1,not_claimed:1});
  const view=(await call(ids.it,'GET',`${path}/provider-assignment`)).json();
  assert.deepEqual({s:view.operation.state_code,a:view.operation.state_alias,n:view.operation.attempt_count,m:view.operation.mapping_id},{s:1540,a:'reconciliation',n:0,m:first.idempotency_key});
  assert.equal(view.attempts.at(-1).observation.code,'APPROVAL_IDENTITY_OR_MAPPING_CHANGED');
  // The operation shows the target it was reserved on; the correction is named, never rendered as the operation's target.
  assert.deepEqual({m:view.mapping.mapping_id,u:view.mapping.target.user_id,h:view.head_mapping_id},{m:first.idempotency_key,u:ids.employee2,h:corrected.idempotency_key});
  assert.equal(published.json().mapping.mapping_id,first.idempotency_key);assert.equal(published.json().head_mapping_id,corrected.idempotency_key);
  assert.equal((await owner.query('SELECT count(*)::int n FROM provider_assignment WHERE product_id=$1 AND state_code<>1550',[product])).rows[0].n,1);
  assert.deepEqual(await store.due(25,ALL),[]);
 });
 await check('an older uncredentialed operation never fills the due window, and a rejected credential neither ends an operation nor claims another',async()=>{
  const reserveOn=async(capability,person,target)=>{const p=await setupProduct(1,capability),r=await approved(p,person);await term(p,r);
   const c={...mappingCommand(await source(r),person),target};assert.equal((await call(ids.it,'POST',`/api/requests/${r}/provider-mapping`,c)).statusCode,200);
   const reserved=await call(ids.it,'POST',`/api/requests/${r}/provider-assignment`,{mapping_id:c.idempotency_key,expected_state_code:250});assert.equal(reserved.statusCode,200);return {request:r,operation:reserved.json().operation.operation_id,target};};
  const older=await reserveOn('microsoft_365',ids.employee3,{provider:'microsoft_365',tenant_id:randomUUID(),user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:[]});
  const googleTarget=p=>({provider:'google_workspace',tenant_id:'synthetic-customer',user_id:p,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'});
  const newer=await reserveOn('google_workspace',ids.employee4,googleTarget(ids.employee4)),second=await reserveOn('google_workspace',ids.employee,googleTarget(ids.employee));
  assert.deepEqual((await store.due(1,ALL)).map(d=>d.operation_id),[older.operation],'control: unfiltered, the older operation holds the window');
  assert.deepEqual((await store.due(1,['google_workspace'])).map(d=>d.operation_id),[newer.operation]);
  const rejected=await runDueAssignments(store,{google_workspace:'synthetic-token'},async()=>new Response(null,{status:401}));
  assert.deepEqual(rejected,{...ZERO,due:2,skipped_no_credential:1,credential_rejected:['google_workspace'],states:{1530:1}});
  const rows=Object.fromEntries((await owner.query('SELECT operation_id,state_code,attempt_count FROM provider_assignment WHERE operation_id=ANY($1)',[[older.operation,newer.operation,second.operation]])).rows.map(r=>[r.operation_id,[r.state_code,r.attempt_count]]));
  assert.deepEqual(rows,{[older.operation]:[1510,0],[newer.operation]:[1530,1],[second.operation]:[1510,0]});
  const held=(await call(ids.it,'GET',`/api/requests/${newer.request}/provider-assignment`)).json();assert.equal(held.attempts.at(-1).observation.code,'CREDENTIAL_REJECTED');assert.equal(held.attempts.at(-1).observation.status,'pending');
  // Window of one, a working credential: the oldest claimable Google operation verifies although the Microsoft one is older still.
  const google=syntheticGoogle(second.target,'synthetic.employee@example.test');
  assert.deepEqual(await runDueAssignments(store,{google_workspace:'synthetic-token'},google.transport,1),{...ZERO,due:1,states:{1550:1}});
  assert.equal((await owner.query('SELECT state_code c FROM provider_assignment WHERE operation_id=$1',[second.operation])).rows[0].c,1550);
  assert.equal((await owner.query('SELECT state_code c FROM provider_assignment WHERE operation_id=$1',[older.operation])).rows[0].c,1510);
 });
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Composed routes and one worker pass on actual PostgreSQL under itam_app; synthetic in-memory provider transport and document metadata; no credential, no vendor network',checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code}));process.exitCode=1;}
finally{await Promise.allSettled([http?.close(),gated?.close(),owner.end(),pool.end()]);}
