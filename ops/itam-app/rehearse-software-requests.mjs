// Actual request/product/approval PostgreSQL transactions; no provider calls or live data.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {isAbsolute} from 'node:path';
import pg from 'pg';
import {createApp} from '../../dist/http/app.js';
import {createDbHandle} from '../../dist/db/pool.js';
import {createProvisionalDb} from '../../dist/db/adapters/provisional-adapters.js';
import {confirmReconciliation} from '../../dist/services/provisional-person.js';
import {createRequestPortalDb} from '../../dist/db/adapters/door-adapters.js';
import {createSoftwareRequests,readApprovedSoftwareBinding} from '../../dist/services/software-request-binding.js';
import {decidePortalRequest,submitPortalRequest} from '../../dist/services/request-workflow.js';
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url']);
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_software_requests_[a-z0-9_]+$/);assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");return work(q)})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),suffix=randomUUID();
const ids=Object.fromEntries(['employee','manager','it','finance','otherFinance'].map(n=>[n,`sw-${n}-${suffix}`]));
const product=`product-${suffix}`,results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'})};
const submit=()=>software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic licensed work need'},ids.employee);
const approve=async r=>decidePortalRequest(requests,{request_id:r.request.request_id,person_id:ids.manager,expected_state_code:220,action:'approve',reason:'Synthetic need approved'});
const binding=r=>app.transaction(q=>readApprovedSoftwareBinding(q,r.request.request_id));
try{
 await owner.connect();assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 47')).rows[0].n,47);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,n==='finance'?'staff1@ops.example.org':`${n}-${suffix}@ops.example.org`,['employee','it'].includes(n)?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['finance',40],['otherFinance',40]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 let previous=null;
 for(const state of [1210,1220,1230,1240]){const event=randomUUID();await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,$3,'Synthetic software','fixture-vendor','Synthetic vendor',$4,'work','Synthetic processing','Synthetic region','Synthetic approved review','none','Synthetic manual probe','manual',$5,$6,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,[event,product,previous,ids.it,state,state===1210?10:20]);previous=event;}
 await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
  SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`,[previous]);
 await owner.query('INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,20,1,clock_timestamp())',[product]);
 let first;
 await check('explicit subtype and concurrent replay preserve one immutable product context',async()=>{
  const command={idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic source-backed request'};
  const [a,b]=await Promise.all([software.submit(command,ids.employee),software.submit(command,ids.employee)]);first=a;
  assert.equal(a.request.request_id,b.request.request_id);assert.equal(a.request.trigger_code,null);assert.equal(a.request.software_product_id,product);assert.equal(a.stamp.request_state_code,220);
  assert.equal((await owner.query('SELECT count(*)::int n FROM software_request_context')).rows[0].n,1);
  await assert.rejects(()=>software.submit({...command,request_reason:'Different intent'},ids.employee));
  await assert.rejects(()=>app.transaction(q=>q.query('UPDATE request SET software_product_id=NULL WHERE request_id=$1',[a.request.request_id])));
 });
 await check('no need approval, wrong manager and self approval cannot fulfil',async()=>{
  await assert.rejects(()=>binding(first));
  for(const actor of [ids.employee,ids.it])await assert.rejects(()=>decidePortalRequest(requests,{request_id:first.request.request_id,person_id:actor,expected_state_code:220,action:'approve'}));
  await assert.rejects(()=>software.checkPool(first.request.request_id,ids.it));
 });
 await check('approved catalog product needs manager approval without invented per-seat Security leg',async()=>{
  first=await approve(first);assert.equal(first.stamp.request_state_code,230);
  first=await software.checkPool(first.request.request_id,ids.it);assert.equal(first.stamp.request_state_code,250);
  const b=await binding(first);assert.equal(b.product_id,product);assert.equal(b.recipient_person_id,ids.employee);assert.equal(b.approval_event_ids.length,1);
  assert.equal((await owner.query('SELECT seats_owned FROM licence_product_pool WHERE product_id=$1',[product])).rows[0].seats_owned,1);
 });
 await check('product lifecycle and recipient exit are rechecked at binding',async()=>{
  await owner.query('UPDATE software_product_current SET state_code=1250 WHERE product_id=$1',[product]);await assert.rejects(()=>binding(first));
  await owner.query('UPDATE software_product_current SET state_code=1240 WHERE product_id=$1',[product]);
  await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1",[ids.employee]);await assert.rejects(()=>binding(first));
  await owner.query("UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1",[ids.employee]);
 });
 await check('corrected approval never authorizes assignment',async()=>{
  const approval=(await owner.query("SELECT event_id FROM request_event WHERE request_id=$1 AND event_kind='approval'",[first.request.request_id])).rows[0];
  await owner.query(`INSERT INTO request_event(request_id,event_kind,actor_employee_id,actor_role_code,origin_system_code,event_at,corrects_event_id,delta)
   VALUES($1,'reversal',$2,20,10,clock_timestamp(),$3,'{}')`,[first.request.request_id,ids.it,approval.event_id]);
  await assert.rejects(()=>binding(first));
 });
 await check('shortage needs named Finance and approval never creates capacity',async()=>{
  await owner.query('UPDATE licence_product_pool SET seats_owned=0 WHERE product_id=$1',[product]);
  let r=await approve(await submit());r=await software.checkPool(r.request.request_id,ids.it);assert.equal(r.stamp.request_state_code,240);
  await assert.rejects(()=>decidePortalRequest(requests,{request_id:r.request.request_id,person_id:ids.otherFinance,expected_state_code:240,action:'approve'}));
  r=await decidePortalRequest(requests,{request_id:r.request.request_id,person_id:ids.finance,expected_state_code:240,action:'approve'});
  assert.equal(r.stamp.request_state_code,250);assert.equal((await binding(r)).approval_event_ids.length,2);
  assert.equal((await owner.query('SELECT seats_owned FROM licence_product_pool WHERE product_id=$1',[product])).rows[0].seats_owned,0);
 });
 await check('unknown policy exception and software fields on hardware entry refuse',async()=>{
  await assert.rejects(()=>software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Exception',policy_exception_requested:true},ids.employee));
  await assert.rejects(()=>submitPortalRequest(requests,{idempotency_key:randomUUID(),requester_employee_id:ids.employee,trigger_code:null,software_product_id:product,sku_code:null,platform_choice:null,actor:{actor_employee_id:ids.employee,actor_role:'requester',actor_role_code:20,origin_system_code:10}}));
 });
 await check('provisional beneficiary requires human employee-ID match and never assigns to raiser',async()=>{
  const employee=`joined-${randomUUID()}`,dbx=`dbx-${employee}`;
  await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,date_of_joining) VALUES($1,$2,'Synthetic joiner','synthetic-joiner@example.invalid','pending','Bengaluru','2026-09-01')",[employee,dbx]);
  let r=await software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic upcoming joiner need',beneficiary:{full_name:'Synthetic joiner',start_date:'2026-09-20',role_text:'Operations',level_text:'3A',location_text:'Bengaluru',hiring_manager_person_id:ids.manager}},ids.it);
  r=await approve(r);await assert.rejects(()=>software.checkPool(r.request.request_id,ids.it));
  await confirmReconciliation(createProvisionalDb(app),{provisional_id:r.request.beneficiary_provisional_id,hrms_employee_id:dbx,idempotency_key:randomUUID(),actor_person_id:ids.manager});
  await owner.query('UPDATE licence_product_pool SET seats_owned=1 WHERE product_id=$1',[product]);
  r=await software.checkPool(r.request.request_id,ids.it);const source=await binding(r);
  assert.equal(source.recipient_person_id,employee);assert.equal(source.requester_employee_id,ids.it);
  await decidePortalRequest(requests,{request_id:r.request.request_id,person_id:ids.it,expected_state_code:250,action:'cancel'});await assert.rejects(()=>binding(r));
 });
 await check('source-context failure rolls back request and its approval route atomically',async()=>{
  const before=(await owner.query('SELECT count(*)::int n FROM request')).rows[0].n;
  const fail={...app,transaction:work=>app.transaction(q=>work({query:(sql,args)=>{if(sql.includes('INSERT INTO itam.software_request_context'))throw Error('Synthetic context failure');return q.query(sql,args)}}))};
  await assert.rejects(()=>createSoftwareRequests(fail).submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic failure'},ids.employee),/Synthetic context failure/);
  assert.equal((await owner.query('SELECT count(*)::int n FROM request')).rows[0].n,before);
  await assert.rejects(()=>owner.query('UPDATE request SET software_product_id=NULL WHERE request_id=$1',[first.request.request_id]));
  await assert.rejects(()=>owner.query('DELETE FROM software_request_context WHERE request_id=$1',[first.request.request_id]));
 });
 await check('composed HTTP enforces session, operator pool scope and source-only body',async()=>{
  const http=createApp(app,{resolvePerson:async token=>{if(!Object.values(ids).includes(token))throw Error('Synthetic unauthenticated');return token;}});
  try{
   assert.equal((await http.inject('/api/requests/software-products')).statusCode,401);
   assert.equal((await http.inject({url:'/api/requests/software-products',headers:{authorization:ids.employee}})).statusCode,200);
   const command={idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic composed HTTP need'};
   const result=await http.inject({method:'POST',url:'/api/requests/software',headers:{authorization:ids.employee},payload:command});
   assert.equal(result.statusCode,200,result.body);const read=result.json();assert.equal(read.request.trigger_code,null);assert.equal(read.request.software_product_id,product);
   const id=read.request.request_id;
   assert.equal((await http.inject({method:'POST',url:`/api/requests/${id}/software-pool`,headers:{authorization:ids.employee},payload:{}})).statusCode,403);
   assert.equal((await http.inject({method:'POST',url:`/api/requests/${id}/software-pool`,headers:{authorization:ids.it},payload:{seats_owned:999}})).statusCode,422);
   assert.equal((await http.inject({method:'POST',url:'/api/requests/software',headers:{authorization:ids.employee},payload:{...command,actor_person_id:ids.manager}})).statusCode,422);
  }finally{await http.close();}
 });
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Actual software request source binding and approvals; no provider calls',checks:results.length,results}));
}catch(e){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,failure:e.message,sqlstate:e.code}));process.exitCode=1;}finally{await Promise.allSettled([owner.end(),pool.end()]);}
