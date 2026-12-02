// prd.md:403 human confirm of an exit seat reclaim proposal, on disposable PostgreSQL under the app role.
// The leaver signal proposes and reaches no provider operation; only the IT confirm runs the Software reclaim. No credential, no network: every HTTP client entry point refuses and is counted.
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
import {createPolicyPublication} from '../../dist/services/policy-publication.js';
import {createExitRecovery,SEAT_PROPOSAL_DIAL} from '../../dist/services/exit-recovery.js';
import {createExitSeatConfirm} from '../../dist/services/exit-seat-confirm.js';
const outbound=[];
const refuseOutbound=kind=>(...args)=>{outbound.push(`${kind} ${String(args[0]?.href??args[0]?.url??args[0]?.host??args[0])}`);throw new Error('OutboundCallRefused');};
globalThis.fetch=async(...args)=>refuseOutbound('fetch')(...args);
for(const [name,client] of [['http',http],['https',https]]){client.request=refuseOutbound(`${name}.request`);client.get=refuseOutbound(`${name}.get`);}
syncBuiltinESMExports();
const {values}=parseArgs({options:{'database-url':{type:'string'}}});assert.ok(values['database-url'],'Explicit local rehearsal URL required');
const url=new URL(values['database-url']);assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.equal(url.hostname,'localhost');
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_r4_exit_proposal_confirm_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k=>k==='host'));if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),pool=createDbHandle(url.href);
// No query precedes the work: the reads set their isolation level first.
const app={...pool,transaction:work=>pool.transaction(async q=>{await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");return work(q);})};
const software=createSoftwareRequests(app),requests=createRequestPortalDb(app),mappings=createProviderAssignmentStore(app,readApprovedSoftwareBinding);
const policy=createPolicyPublication(app),recovery=createExitRecovery(app),seats=createExitSeatConfirm(app);
const suffix=randomUUID(),ids=Object.fromEntries(['a','b','c','d','e','f','g','h','manager','it','it2','admin','finance'].map(n=>[n,`confirm-${n}-${suffix}`]));
const results=[];let stage='setup';const check=async(name,fn)=>{stage=name;await fn();results.push({name,result:'PASS'});};
const one=async(sql,params)=>(await owner.query(sql,params)).rows[0];
const counts=()=>one(`SELECT (SELECT count(*)::int FROM provider_reclaim) operations,(SELECT count(*)::int FROM provider_reclaim_attempt) attempts,
 (SELECT count(*)::int FROM licence_seat_event) events,(SELECT count(*)::int FROM licence_seat_current) seats,(SELECT count(*)::int FROM audit_event) audits,
 (SELECT count(*)::int FROM software_operation) receipts`);
const refusal=(message,status)=>error=>{assert.equal(error.message,message);assert.equal(error.status,status);return true;};

async function setupProduct(capability){
 const product=`confirm-product-${randomUUID()}`;let previous=null;
 for(const state of [1210,1220,1230,1240]){const event=randomUUID();await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
  product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
  admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,$3,'Synthetic exit software','fixture-vendor','Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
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
const microsoftTarget=()=>({provider:'microsoft_365',tenant_id:randomUUID(),user_id:randomUUID(),sku_id:randomUUID(),disabled_plans:[]});
const googleTarget=person=>({provider:'google_workspace',tenant_id:'synthetic-customer',user_id:person,product_id:'synthetic-vendor-product',sku_id:'synthetic-sku'});
/** A recorded seat held by a live employee. With a target, the source-backed (product, person) mapping is published first through its own command. */
async function seat(person,capability,target){
 const product=await setupProduct(capability);
 let view=await software.submit({idempotency_key:randomUUID(),software_product_id:product,request_reason:'Synthetic source-backed software need'},person);
 view=await decidePortalRequest(requests,{request_id:view.request.request_id,person_id:ids.manager,expected_state_code:220,action:'approve',reason:'Synthetic need approved'});
 view=await software.checkPool(view.request.request_id,ids.it);assert.equal(view.stamp.request_state_code,250);
 const request=view.request.request_id;
 await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,auto_renew,notice_period_days,seats_contracted,document_id,valid_from,event_at,recorded_at)
  VALUES($1,$2,'2000-01-01','2099-01-01',10,false,0,2,$3,clock_timestamp(),clock_timestamp(),clock_timestamp())`,[randomUUID(),product,await source(request,50)]);
 if(target)await mappings.publishMapping(ids.it,{idempotency_key:randomUUID(),request_id:request,expected_mapping_id:null,document_id:await source(request),target,reason:'Synthetic verified source mapping'});
 const event=randomUUID(),identity=target?expectedIdentity(target):`manual-${randomUUID()}`;
 await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,request_id,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,
  origin_system_code,vendor_call_outcome,idempotency_key,event_at,recorded_at,assignment_source_code) VALUES($1,10,$2,$3,$4,$5,10,$6,10,'verified',$7,clock_timestamp(),clock_timestamp(),10)`,
  [event,request,product,person,identity,ids.it,`fixture-seat:${event}`]);
 await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
  VALUES($1,$2,$3,clock_timestamp(),10,1320,$4)`,[product,person,identity,event]);
 return {product,person,event,identity};
}
/** HR records the exit, the feed raises the leaver signal, and the C68 engine run consumes it. Returns the signal and the proposals it wrote. */
async function leave(person){
 await owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1`,[person]);
 const signal=randomUUID();
 await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) SELECT $1,$2,'leaver',
  jsonb_build_object('source','hrms','date_of_exit',date_of_exit::text),clock_timestamp() FROM people_employee WHERE person_id=$2`,[signal,person]);
 await new Promise(done=>setTimeout(done,5)); // the run's clock is millisecond grain; the signal must predate it
 const run=await recovery.run({apply:true,event_id:signal});
 return {signal,run,proposals:(await owner.query('SELECT event_id,product_id FROM licence_seat_event WHERE event_kind_code=30 AND leaver_signal_id=$1 ORDER BY product_id',[signal])).rows};
}
const current=s=>one('SELECT seat_state_code,reclaim_state_code,last_event_id FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[s.product,s.person]);
// The exit proposals workspace row for one signal: [open, lapsed, confirmed] seat proposal counts.
const workspace=async signal=>{const row=(await recovery.listProposals({requested_by_person_id:ids.it,limit:100})).proposals.find(p=>p.event_id===signal);
 return row&&[row.open_seat_proposal_count,row.expired_seat_proposal_count,row.confirmed_seat_proposal_count];};
const body=(key=randomUUID())=>({idempotency_key:key,evidence_ref:'Synthetic HR exit confirmation'});
const today=()=>new Date(Date.now()+330*60_000).toISOString().slice(0,10);
async function publish(changes,reason){
 const head=await one('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1');
 return policy.execute({operation:'publish',idempotency_key:randomUUID(),expected_version_id:head?.version_id??null,effective_on:today(),changes,reason},ids.admin);
}
try{
 await owner.connect();assert.equal(await app.transaction(async q=>(await q.query('SELECT current_user AS role')).rows[0].role),'itam_app');
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number IN(60,67)')).rows[0].n,2);
 for(const n of Object.keys(ids))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
  VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`,[ids[n],`dbx-${ids[n]}`,n,`${n}-${suffix}@ops.example.org`,n.length===1?`dbx-${ids.manager}`:null]);
 for(const [n,role]of[['it',10],['it2',10],['admin',70],['finance',40]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[ids[n],role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status,records_synced) VALUES('hrms.employee_master',clock_timestamp(),'ok',100) ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok',records_synced=100");
 await publish({'people_feed.maximum_snapshot_age_seconds':86400,[SEAT_PROPOSAL_DIAL]:7},'Synthetic N17 and proposal expiry for disposable confirm acceptance');
 process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';
 const A=await seat(ids.a,'microsoft_365',microsoftTarget()),B=await seat(ids.b,'none',null),C=await seat(ids.c,'google_workspace',googleTarget(ids.c));
 const D=await seat(ids.d,'none',null),E=await seat(ids.e,'none',null),F=await seat(ids.f,'microsoft_365',microsoftTarget()),G=await seat(ids.g,'none',null),H=await seat(ids.h,'none',null);
 let leftA,leftB;

 await check('the leaver signal proposes and reaches no provider operation, reclaim event, seat change or confirmation, with the provider gate on',async()=>{
  const before=await counts();leftA=await leave(A.person);leftB=await leave(B.person);
  assert.deepEqual([leftA.run.events[0].outcome,leftA.run.events[0].seats.map(s=>s.disposition)],['verified_exit',['proposed']]);
  assert.equal(leftA.proposals.length,1);assert.equal(leftB.proposals.length,1);
  const after=await counts();assert.deepEqual([after.operations,after.attempts,after.seats,after.receipts],[before.operations,before.attempts,before.seats,before.receipts]);
  assert.equal((await one('SELECT count(*)::int n FROM licence_seat_event WHERE event_kind_code IN(40,50,60,70)')).n,0);
  assert.deepEqual(await current(A),{seat_state_code:1320,reclaim_state_code:null,last_event_id:A.event});
  assert.deepEqual(await workspace(leftA.signal),[1,0,0]);
  // A replayed run is still only a proposal.
  assert.deepEqual((await recovery.run({apply:true,event_id:leftA.signal})).events[0].seats.map(s=>s.disposition),['already_proposed']);
  assert.equal((await counts()).operations,before.operations);
 });
 await check('the reader lists a signal\'s proposals for IT and sysadmin only, and names an unknown signal',async()=>{
  const page=await seats.list(leftA.signal,ids.admin);assert.equal(page.event_id,leftA.signal);
  assert.deepEqual(page.seat_proposals.map(p=>[p.proposal_event_id,p.product_id,p.admin_api_capability,p.lapsed,p.signal_open,p.seat_assigned,p.confirmed_at,p.confirmable]),
   [[leftA.proposals[0].event_id,A.product,'microsoft_365',false,true,true,null,true]]);
  assert.match(page.seat_proposals[0].proposal_expires_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
  await assert.rejects(()=>seats.list(leftA.signal,ids.finance),refusal('ExitSeatConfirmAccessRefused',403));
  await assert.rejects(()=>seats.list(leftA.signal,ids.a),refusal('ExitSeatConfirmAccessRefused',403)); // the exited holder
  await assert.rejects(()=>seats.list(randomUUID(),ids.it),refusal('ExitProposalNotFound',404));
  await assert.rejects(()=>seats.list('not-a-uuid',ids.it),refusal('InvalidExitSeatConfirmInput',400));
 });
 await check('only IT role 10 confirms; sysadmin, another role and malformed input are refused and write nothing',async()=>{
  const before=await counts(),proposal=leftA.proposals[0].event_id;
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.admin),refusal('ExitSeatConfirmAccessRefused',403));
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.finance),refusal('ExitSeatConfirmAccessRefused',403));
  for(const bad of [null,[],{},{idempotency_key:randomUUID()},{...body(),evidence_ref:'  '},{...body(),evidence_ref:'x'.repeat(2001)},{...body(),idempotency_key:'k'},{...body(),actor:ids.it},{...body(),evidence_ref:'a\u0000b'}])
   await assert.rejects(()=>seats.confirm(proposal,bad,ids.it),refusal('InvalidExitSeatConfirmInput',400));
  await assert.rejects(()=>seats.confirm(randomUUID(),body(),ids.it),refusal('ExitSeatProposalNotFound',404));
  // A seat_assigned event is not a proposal.
  await assert.rejects(()=>seats.confirm(A.event,body(),ids.it),refusal('ExitSeatProposalNotFound',404));
  assert.deepEqual(await counts(),before);
 });
 await check('with the provider gate off an API confirm is refused by name and leaves the proposal unconfirmed',async()=>{
  const before=await counts();process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='false';
  try{await assert.rejects(()=>seats.confirm(leftA.proposals[0].event_id,body(),ids.it),refusal('PROVIDER_DISPATCH_DISABLED',422));}
  finally{process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED='true';}
  assert.deepEqual(await counts(),before);assert.equal((await seats.list(leftA.signal,ids.it)).seat_proposals[0].confirmable,true);
 });
 await check('an API confirm writes one human confirmation, one human audit and one 1510 provider reclaim, and calls no vendor; replay adds nothing',async()=>{
  const before=await counts(),proposal=leftA.proposals[0].event_id,command=body();
  const receipt=await seats.confirm(proposal,command,ids.it);
  assert.deepEqual({code:receipt.reclaim_state_code,kept:receipt.seat_remaining,state:receipt.provider_state_code,owed:receipt.outstanding_steps,confirmable:receipt.confirmable,key:receipt.idempotency_key},
   {code:10,kept:true,state:1510,owed:['reclaim_seat'],confirmable:false,key:command.idempotency_key});
  assert.deepEqual(await one(`SELECT event_kind_code,actor_kind_code,actor_id,origin_system_code,confirmed_by,leaver_signal_id,product_id,person_id,vendor_seat_external_id,idempotency_key,(event_at=recorded_at) AS one_instant
   FROM licence_seat_event WHERE event_id=$1`,[receipt.confirmation_event_id]),{event_kind_code:40,actor_kind_code:10,actor_id:ids.it,origin_system_code:10,confirmed_by:'human_acknowledgement',
   leaver_signal_id:leftA.signal,product_id:A.product,person_id:A.person,vendor_seat_external_id:A.identity,idempotency_key:`exit-seat-confirm:${proposal}`,one_instant:true});
  assert.deepEqual(await one(`SELECT actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,delta->'after'->>'operation_key' AS key,delta->'after'->>'confirmation_event_id' AS confirmation,
   (delta->'after'->>'reclaim_state_code')::int AS code FROM audit_event WHERE event_id=$1`,[receipt.audit_event_id]),
   {actor_kind_code:10,actor_person_id:ids.it,service_identity_code:null,action_code:480,entity_type_code:680,entity_id:proposal,key:command.idempotency_key,confirmation:receipt.confirmation_event_id,code:10});
  // The queued operation is the C71 one: keyed on the seat's own event, requested by the confirming human, never claimed.
  assert.deepEqual(await one('SELECT seat_event_id,requested_by_person_id,state_code,attempt_count FROM provider_reclaim WHERE operation_id=$1',[receipt.provider_operation_id]),
   {seat_event_id:A.event,requested_by_person_id:ids.it,state_code:1510,attempt_count:0});
  assert.deepEqual(await current(A),{seat_state_code:1320,reclaim_state_code:10,last_event_id:A.event});
  const after=await counts();assert.deepEqual(after,{...before,operations:before.operations+1,attempts:before.attempts+1,events:before.events+1,audits:before.audits+2,receipts:before.receipts+1});
  assert.deepEqual(await seats.confirm(proposal,command,ids.it),receipt);assert.deepEqual(await counts(),after);
  // The workspace stops counting it as open work and keeps it reachable as confirmed; the seat is still 1320, and it is not reported lapsed later either.
  assert.deepEqual(await workspace(leftA.signal),[0,0,1]);
  // Same key: another payload, another actor, or another proposal is a conflict, never a second reclaim.
  await assert.rejects(()=>seats.confirm(proposal,{...command,evidence_ref:'changed'},ids.it),refusal('SoftwareIdempotencyConflict',409));
  await assert.rejects(()=>seats.confirm(proposal,command,ids.it2),refusal('SoftwareIdempotencyConflict',409));
  await assert.rejects(()=>seats.confirm(leftB.proposals[0].event_id,command,ids.it),refusal('ExitSeatConfirmIdempotencyConflict',409));
  // A fresh key on a confirmed proposal is refused: one confirmation per proposal.
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.it),refusal('ExitSeatProposalAlreadyConfirmed',409));
  assert.deepEqual(await counts(),after);
 });
 await check('a product with no admin API records the manual reclaim: the seat returns to the pool under the confirming human',async()=>{
  const before=await counts(),proposal=leftB.proposals[0].event_id,receipt=await seats.confirm(proposal,body(),ids.it2);
  assert.deepEqual({code:receipt.reclaim_state_code,kept:receipt.seat_remaining,operation:receipt.provider_operation_id,state:receipt.provider_state_code,seat:receipt.seat_assigned,owed:receipt.outstanding_steps},
   {code:30,kept:false,operation:null,state:null,seat:false,owed:[]});
  assert.equal(await current(B),undefined);
  // The portal's manual seat_reclaimed row names no actor_id (software-adapters insertSeatEvent carries none for this kind); the confirming human is in its 480 audit, which is what is asserted.
  assert.deepEqual(await one(`SELECT e.event_kind_code,e.actor_kind_code FROM licence_seat_event e WHERE e.product_id=$1 AND e.event_kind_code=70`,[B.product]),{event_kind_code:70,actor_kind_code:10});
  assert.deepEqual(await one('SELECT actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code FROM audit_event WHERE event_id=$1',[receipt.reclaim_audit_event_id]),
   {actor_kind_code:10,actor_person_id:ids.it2,service_identity_code:null,action_code:480,entity_type_code:480});
  const after=await counts();assert.deepEqual(after,{...before,seats:before.seats-1,events:before.events+2,audits:before.audits+2,receipts:before.receipts+1});
  // One instant for the whole confirm: the log never orders the reclaim before the confirmation that caused it.
  assert.deepEqual(await one(`SELECT (k.event_at<=r.event_at) AS ordered,(k.event_at=k.recorded_at) AS one_instant,(a.event_at=k.event_at) AS audit_instant FROM licence_seat_event k,licence_seat_event r,audit_event a
   WHERE k.event_id=$1 AND r.product_id=$2 AND r.event_kind_code=70 AND a.event_id=$3`,[receipt.confirmation_event_id,B.product,receipt.audit_event_id]),{ordered:true,one_instant:true,audit_instant:true});
  assert.deepEqual(await workspace(leftB.signal),[0,0,1]);
 });
 await check('a Google proposal stays refused (C71) and unconfirmed',async()=>{
  const left=await leave(C.person);assert.equal(left.proposals.length,1); // positive control: the proposal exists and is open
  assert.equal((await seats.list(left.signal,ids.it)).seat_proposals[0].confirmable,true);
  const before=await counts();
  await assert.rejects(()=>seats.confirm(left.proposals[0].event_id,body(),ids.it),refusal('GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED',422));
  assert.deepEqual(await counts(),before);assert.deepEqual(await current(C),{seat_state_code:1320,reclaim_state_code:null,last_event_id:C.event});
 });
 await check('a lapsed proposal cannot be confirmed',async()=>{
  // Proposals are append-only, so the lapsed one is the lawful engine row with the shortest legal life on its own leaver; then the clock passes it.
  await owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1`,[D.person]);
  const signal=randomUUID(),proposal=randomUUID();
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) SELECT $1,$2,'leaver',jsonb_build_object('source','hrms','date_of_exit',date_of_exit::text),clock_timestamp() FROM people_employee WHERE person_id=$2`,[signal,D.person]);
  await owner.query(`INSERT INTO people_event_consumed(event_id,person_id,event_type,leaver_source_code,detected_at,consumed_at) SELECT event_id,person_id,event_type,NULL,detected_at,clock_timestamp() FROM people_movement_event WHERE event_id=$1`,[signal]);
  await owner.query('INSERT INTO people_event_outcome(event_id,outcome_code,recorded_at) VALUES($1,10,clock_timestamp())',[signal]);
  await new Promise(done=>setTimeout(done,5));
  await app.transaction(q=>q.query(`INSERT INTO itam.licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,leaver_signal_id,snapshot_id,
   proposal_expires_at,idempotency_key,event_at,recorded_at) SELECT $1,30,$2,$3,$4,20,'hrms-sync',20,$5::text,'hrms.employee_master@'||to_char(last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   statement_timestamp()+interval '1 millisecond','people-exit-seat:'||$5::text||':'||$2::text||':'||$4::text,statement_timestamp(),statement_timestamp() FROM itam.sync_state WHERE source='hrms.employee_master'`,
   [proposal,D.product,D.person,D.identity,signal]));
  await new Promise(done=>setTimeout(done,20));
  const listed=(await seats.list(signal,ids.it)).seat_proposals[0];assert.deepEqual([listed.lapsed,listed.seat_assigned,listed.signal_open,listed.confirmable],[true,true,true,false]);
  const before=await counts();
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.it),refusal('ExitSeatProposalLapsed',409));
  assert.deepEqual(await counts(),before);assert.deepEqual(await current(D),{seat_state_code:1320,reclaim_state_code:null,last_event_id:D.event});
 });
 await check('a rejoin closes the proposal: the confirm is refused and the live employee keeps the seat',async()=>{
  const left=await leave(E.person);assert.equal((await seats.list(left.signal,ids.it)).seat_proposals[0].confirmable,true); // positive control
  await owner.query("UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1",[E.person]);
  const joiner=randomUUID();
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'joiner',jsonb_build_object('source','hrms'),clock_timestamp())`,[joiner,E.person]);
  await new Promise(done=>setTimeout(done,5));assert.equal((await recovery.run({apply:true,event_id:joiner})).events[0].outcome,'cancel_open_proposals');
  const before=await counts();
  await assert.rejects(()=>seats.confirm(left.proposals[0].event_id,body(),ids.it),refusal('ExitSeatProposalClosed',409));
  assert.deepEqual(await counts(),before);assert.deepEqual(await current(E),{seat_state_code:1320,reclaim_state_code:null,last_event_id:E.event});
 });
 await check('a rehire whose joiner signal has landed but no exit run has consumed it, HR status pending, keeps the seat',async()=>{
  const left=await leave(H.person);assert.equal((await seats.list(left.signal,ids.it)).seat_proposals[0].confirmable,true); // positive control
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'joiner',jsonb_build_object('source','hrms'),clock_timestamp())`,[randomUUID(),H.person]);
  await owner.query("UPDATE people_employee SET status='pending',date_of_exit=NULL WHERE person_id=$1",[H.person]);
  // No recovery run: the signal's latest outcome is still 10, and the portal's holder gate passes a pending row.
  assert.equal((await one('SELECT outcome_code FROM people_event_outcome WHERE event_id=$1 ORDER BY recorded_at DESC,outcome_row_id DESC LIMIT 1',[left.signal])).outcome_code,10);
  const before=await counts(),closed=async()=>{
   const listed=(await seats.list(left.signal,ids.it)).seat_proposals[0];assert.deepEqual([listed.signal_open,listed.lapsed,listed.seat_assigned,listed.confirmable],[false,false,true,false]);
   await assert.rejects(()=>seats.confirm(left.proposals[0].event_id,body(),ids.it),refusal('ExitSeatProposalClosed',409));
   assert.deepEqual(await counts(),before);assert.deepEqual(await current(H),{seat_state_code:1320,reclaim_state_code:null,last_event_id:H.event});};
  await closed();
  // The joiner signal alone closes it, even while the HR row still reads as the exit the signal carried.
  await owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(SELECT (payload->>'date_of_exit')::date FROM people_movement_event WHERE event_id=$2) WHERE person_id=$1`,[H.person,left.signal]);
  await closed();
 });
 await check('a seat already gone, and a holder HR reports active again without a joiner signal, are refused and write nothing',async()=>{
  const gone=await leave(G.person);
  await owner.query('DELETE FROM licence_seat_current WHERE product_id=$1 AND person_id=$2',[G.product,G.person]); // the Software screen reclaimed it first
  let before=await counts();
  await assert.rejects(()=>seats.confirm(gone.proposals[0].event_id,body(),ids.it),refusal('ExitSeatNotAssigned',409));assert.deepEqual(await counts(),before);
  const left=await leave(F.person);
  await owner.query("UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1",[F.person]);before=await counts();
  // No joiner signal exists: HR no longer reporting the exit the signal carried is what closes the proposal, before the portal's holder gate is reached.
  assert.equal((await seats.list(left.signal,ids.it)).seat_proposals[0].signal_open,false);
  await assert.rejects(()=>seats.confirm(left.proposals[0].event_id,body(),ids.it),refusal('ExitSeatProposalClosed',409));
  assert.deepEqual(await counts(),before);assert.deepEqual(await current(F),{seat_state_code:1320,reclaim_state_code:null,last_event_id:F.event});
 });
 await check('two first attempts on one proposal leave exactly one confirmation and one operation',async()=>{
  await owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1`,[F.person]);
  const proposal=(await one('SELECT event_id FROM licence_seat_event WHERE event_kind_code=30 AND person_id=$1',[F.person])).event_id,before=await counts();
  const settled=await Promise.allSettled([seats.confirm(proposal,body(),ids.it),seats.confirm(proposal,body(),ids.it2)]);
  assert.deepEqual(settled.map(s=>s.status).sort(),['fulfilled','rejected']);
  assert.ok(refusal('ExitSeatProposalAlreadyConfirmed',409)(settled.find(s=>s.status==='rejected').reason));
  const after=await counts();assert.deepEqual([after.operations-before.operations,after.events-before.events,after.receipts-before.receipts],[1,1,1]);
 });
 await check('a reversed confirmation is reported, never read as live, and the proposal is refused by name',async()=>{
  const proposal=leftB.proposals[0].event_id,row=(await seats.list(leftB.signal,ids.it)).seat_proposals[0];
  assert.deepEqual([row.confirmation_reversed,row.confirmable,row.confirmed_at!==null],[false,false,true]); // positive control: confirmed, not reversed
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.it),refusal('ExitSeatProposalAlreadyConfirmed',409));
  // Fixture: the row the Software reverse_event command writes for a correction of the confirmation.
  await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,actor_kind_code,corrects_event_id,event_at,recorded_at) VALUES($1,80,$2,$3,10,$4,clock_timestamp(),clock_timestamp())`,
   [randomUUID(),B.product,B.person,row.confirmation_event_id]);
  const before=await counts(),after=(await seats.list(leftB.signal,ids.it)).seat_proposals[0];
  assert.deepEqual([after.confirmation_reversed,after.confirmable,after.confirmation_event_id],[true,false,row.confirmation_event_id]);
  await assert.rejects(()=>seats.confirm(proposal,body(),ids.it),refusal('ExitSeatConfirmationReversed',409));assert.deepEqual(await counts(),before);
 });
 await check('a confirmation is immutable under the app role and the owner',async()=>{
  const row=await one('SELECT event_id FROM licence_seat_event WHERE event_kind_code=40 LIMIT 1');
  assert.equal(await app.transaction(async q=>(await q.query('SELECT count(*)::int n FROM itam.licence_seat_event WHERE event_id=$1',[row.event_id])).rows[0].n),1); // positive control: the app role reads it
  for(const sql of ["UPDATE itam.licence_seat_event SET confirmed_by='next_snapshot' WHERE event_id=$1",'DELETE FROM itam.licence_seat_event WHERE event_id=$1']){
   await assert.rejects(()=>app.transaction(q=>q.query(sql,[row.event_id])),/permission denied/);
   await assert.rejects(()=>owner.query(sql,[row.event_id]),/append-only/);}
 });
 assert.deepEqual(outbound,[]);
 console.log(JSON.stringify({rehearsal:'PASS',scope:'Human confirm of an exit seat reclaim proposal on actual PostgreSQL under itam_app; synthetic people, products and document metadata; no credential, no vendor network, no worker run',outbound_http_calls:outbound.length,checks:results.length,results}));
}catch(error){console.error(JSON.stringify({rehearsal:'FAIL',stage,results,error:error.message,status:error.status,sqlstate:error.code,outbound}));process.exitCode=1;}
finally{delete process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED;await Promise.allSettled([owner.end(),pool.end()]);}
