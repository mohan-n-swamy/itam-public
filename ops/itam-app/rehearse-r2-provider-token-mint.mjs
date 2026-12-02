// Provider token minting through one gated worker pass on actual PostgreSQL under the app role.
// The key is generated here, the token endpoint and the provider are in-memory: no credential, no network.
import assert from 'node:assert/strict';
import {randomUUID,createHash,generateKeyPairSync} from 'node:crypto';
import {parseArgs} from 'node:util';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createDbHandle} from '../../dist/db/pool.js';
import {createApp} from '../../dist/http/app.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {createSoftwareRequests,readApprovedSoftwareBinding} from '../../dist/services/software-request-binding.js';
import {decidePortalRequest} from '../../dist/services/request-workflow.js';
import {createProviderAssignmentStore} from '../../dist/db/adapters/provider-assignment-sql.js';
import {passFailed,resolveProviderRuntime,runDueAssignments} from '../../dist/jobs/provider-assignment-runtime.js';
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url']);
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.equal(url.hostname,'localhost');
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_r2_provider_token_mint_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),store=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const suffix=randomUUID(),ids=Object.fromEntries(['employee','employee2','employee3','employee4','manager','it'].map(n=>[n,`mint-${n}-${suffix}`]));
const results=[];let stage='setup',http;const ZERO={due:0,skipped_no_credential:0,not_claimed:0,failed:0,credential_rejected:[],reminted:[],states:{}};const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const counts=async()=> (await owner.query(`SELECT (SELECT count(*)::int FROM provider_assignment) operations,(SELECT count(*)::int FROM provider_assignment_attempt) attempts,
  (SELECT COALESCE(sum(attempt_count),0)::int FROM provider_assignment) attempt_total,
  (SELECT count(*)::int FROM licence_seat_event) seats,(SELECT count(*)::int FROM audit_event) audits`)).rows[0];
const call=(actor,method,path,payload)=>http.inject({method,url:path,headers:{authorization:actor},...(payload===undefined?{}:{payload})});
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

// In-memory token endpoint plus the Google Directory and Licensing reads and the one licence write.
// `grant(n)` answers the n-th token request; `accepts` decides which bearer the API honours.
const granted=n=>new Response(JSON.stringify({token_type:'Bearer',access_token:`minted-${n}`,expires_in:3600}),{status:200});
function synthetic(target,accepts,grant=granted){
 let mints=0,licensed=false;const bearers=[],email='synthetic.employee@example.test';
 const transport=async(address,init)=>{const at=new URL(address),json=(status,value)=>new Response(value===null?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
  if(at.origin==='https://oauth2.googleapis.com'){assert.equal(at.pathname,'/token');assert.equal(init.headers.authorization,undefined);return grant(++mints);}
  assert.ok(['https://admin.googleapis.com','https://licensing.googleapis.com'].includes(at.origin),'only the token endpoint and the API origins are reached');
  const bearer=init.headers.authorization.slice(7);bearers.push(bearer);if(!accepts(bearer))return json(401,null);
  if(at.pathname.startsWith('/admin/directory/v1/users/'))return json(200,{id:target.user_id,suspended:false,customerId:target.tenant_id,primaryEmail:email});
  const licence={userId:email,productId:target.product_id,skuId:target.sku_id};if(init.method==='POST'){licensed=true;return json(200,licence);}
  return licensed?json(200,licence):json(404,null);};
 return {transport,bearers,mints:()=>mints};
}
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 48')).rows[0].n,48);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.startsWith('employee')?`dbx-${ids.manager}`:null]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[ids.it]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';http=createApp(app,{resolvePerson:async h=>{if(!Object.values(ids).includes(h))throw Error('no identity');return h;}});
 const reserve=async person=>{const p=await setupProduct(1),r=await approved(p,person);await term(p,r);const c=mappingCommand(await source(r),person);
  assert.equal((await call(ids.it,'POST',`/api/requests/${r}/provider-mapping`,c)).statusCode,200);
  const reserved=await call(ids.it,'POST',`/api/requests/${r}/provider-assignment`,{mapping_id:c.idempotency_key,expected_state_code:250});assert.equal(reserved.statusCode,200);
  return {request:r,operation:reserved.json().operation.operation_id,target:c.target};};
 const row=async operation=>{const r=(await owner.query('SELECT state_code,attempt_count FROM provider_assignment WHERE operation_id=$1',[operation])).rows[0];return [r.state_code,r.attempt_count];};
 const lastCode=async operation=>(await owner.query('SELECT observation FROM provider_assignment_attempt WHERE operation_id=$1 ORDER BY attempt_number DESC, recorded_at DESC LIMIT 1',[operation])).rows[0].observation;
 // The credential comes through the real loader from synthetic in-memory files; the key exists only in this process.
 const pem=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
 const mounted={google_workspace_service_account_key:JSON.stringify({type:'service_account',client_email:'service-reader@example-project.iam.gserviceaccount.com',private_key_id:'k1',private_key:pem}),google_workspace_admin_subject:'admin@example.test\n'};
 const read=async path=>{const name=path.split('/').pop();if(!(name in mounted))throw Object.assign(Error('synthetic absent file'),{code:'ENOENT'});return mounted[name];};
 let credentials;
 await check('the loader reads nothing while disabled, parses a mounted mint set, and refuses a partial one',async()=>{
  assert.equal(await resolveProviderRuntime({ITAM_PROVIDER_SECRET_DIR:'/synthetic'},async()=>{throw Error('a disabled worker must not read credentials');}),null);
  credentials=await resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},read);
  assert.deepEqual(Object.keys(credentials),['google_workspace']);assert.equal(credentials.google_workspace.kind,'google_workspace');assert.ok(!JSON.stringify(credentials).includes('PRIVATE'));
  await assert.rejects(()=>resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},async path=>path.endsWith('admin_subject')?'admin@example.test':Promise.reject(Object.assign(Error('synthetic absent file'),{code:'ENOENT'}))),/credential file is malformed/);
  // A mounted but unreadable file is not "not mounted": the control above resolved the same mount when it was readable.
  await assert.rejects(()=>resolveProviderRuntime({ITAM_PROVIDER_ASSIGNMENT_ENABLED:'true',ITAM_PROVIDER_SECRET_DIR:'/synthetic'},async path=>path.includes('microsoft_365_client_secret')?Promise.reject(Object.assign(Error('synthetic permission denied'),{code:'EACCES'})):read(path)),/credential file is unreadable/);
 });
 const first=await reserve(ids.employee);
 await check('a credential that cannot mint claims nothing and spends no attempt, and the pass fails',async()=>{
  assert.deepEqual((await store.due(25,['google_workspace'])).map(d=>d.operation_id),[first.operation],'control: the operation is due and would be claimed');
  const before=await counts(),net=synthetic(first.target,()=>true,()=>new Response('{"error":"invalid_grant"}',{status:400}));
  const summary=await runDueAssignments(store,credentials,net.transport);
  assert.deepEqual(summary,{...ZERO,credential_rejected:['google_workspace']});assert.equal(passFailed(summary),true);assert.equal(net.mints(),1);assert.deepEqual(net.bearers,[]);
  assert.deepEqual(await counts(),before);assert.deepEqual(await row(first.operation),[1510,0]);
 });
 await check('a 401 that survives one re-mint keeps the operation in retry as CREDENTIAL_REJECTED',async()=>{
  const net=synthetic(first.target,()=>false),summary=await runDueAssignments(store,credentials,net.transport);
  assert.deepEqual(summary,{...ZERO,due:1,credential_rejected:['google_workspace'],reminted:['google_workspace'],states:{1530:1}});assert.equal(net.mints(),2);assert.deepEqual([...new Set(net.bearers)],['minted-1','minted-2']);
  assert.deepEqual(await row(first.operation),[1530,1]);const observed=await lastCode(first.operation);assert.equal(observed.code,'CREDENTIAL_REJECTED');assert.equal(observed.status,'pending');
  assert.equal((await counts()).seats,0);
 });
 await check('a minted token dispatches a reserved operation to verified with one token request',async()=>{
  const second=await reserve(ids.employee2),net=synthetic(second.target,()=>true);
  assert.deepEqual(await runDueAssignments(store,credentials,net.transport),{...ZERO,due:1,states:{1550:1}});
  assert.equal(net.mints(),1);assert.deepEqual([...new Set(net.bearers)],['minted-1']);assert.deepEqual(await row(second.operation),[1550,1]);
  assert.equal((await owner.query('SELECT request_state_code c FROM request_current WHERE request_id=$1',[second.request])).rows[0].c,260);
 });
 await check('a 401 re-mints once inside the same claim: two token requests, one attempt, verified',async()=>{
  const third=await reserve(ids.employee3),net=synthetic(third.target,token=>token==='minted-2'),summary=await runDueAssignments(store,credentials,net.transport);
  // The pass stays healthy, but the refused first token is named: the early sign of a degrading credential.
  assert.deepEqual(summary,{...ZERO,due:1,reminted:['google_workspace'],states:{1550:1}});assert.equal(passFailed(summary),false);
  assert.equal(net.mints(),2);assert.equal(net.bearers[0],'minted-1');assert.ok(net.bearers.slice(1).every(b=>b==='minted-2'));assert.deepEqual(await row(third.operation),[1550,1]);
 });
 await check('a pre-minted token stays the override and makes no token request; an API 403 is still the operation\'s own outcome',async()=>{
  const fourth=await reserve(ids.employee4),calls=[];
  const summary=await runDueAssignments(store,{google_workspace:'synthetic-token'},async address=>{calls.push(new URL(address).origin);return new Response(null,{status:403});});
  assert.deepEqual(summary,{...ZERO,due:1,states:{1540:1}});assert.ok(calls.length>0&&!calls.includes('https://oauth2.googleapis.com'));
  assert.equal((await lastCode(fourth.operation)).code,'HTTP_403');
 });
 await check('no token, assertion or key material reached the attempt history or the audit trail',async()=>{
  const leaked=(await owner.query(`SELECT (SELECT count(*)::int FROM provider_assignment_attempt WHERE observation::text ~ 'minted-|assertion|PRIVATE|synthetic-token') attempts,
   (SELECT count(*)::int FROM audit_event WHERE delta::text ~ 'minted-|assertion|PRIVATE|synthetic-token') audits,(SELECT count(*)::int FROM provider_assignment_attempt) total`)).rows[0];
  assert.ok(leaked.total>=8,'control: the history this check reads is not empty');assert.deepEqual({a:leaked.attempts,b:leaked.audits},{a:0,b:0});
 });
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Token minting through the gated worker pass on actual PostgreSQL under itam_app; key generated in process, in-memory token endpoint and provider; no credential, no vendor network',checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,sqlstate:error.code}));process.exitCode=1;}
finally{await Promise.allSettled([http?.close(),owner.end(),pool.end()]);}
