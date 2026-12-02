// Synthetic local PostgreSQL only; transport is never constructed or called.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestNotificationStore, enqueueRequestNotifications } from '../../dist/db/adapters/request-notification-adapter.js';
import { createNotificationDeliveryDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createApp } from '../../dist/http/app.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';
const url = new URL(process.env.DATABASE_URL ?? '');
assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
assert.match(url.pathname,/^\/itam_rehearsal_[a-z0-9_]+$/);
const db=createDbHandle(url.href);
const app={...db,query:(sql,params)=>db.transaction(async tx=>{await tx.query('SET LOCAL ROLE itam_app');return tx.query(sql,params);}),
  transaction:fn=>db.transaction(async tx=>{await tx.query('SET LOCAL ROLE itam_app');return fn(tx);})};
const store=createRequestNotificationStore(app), prefix=`notify-${randomUUID()}`;
const requester=`${prefix}-employee`,owner=`${prefix}-owner`,it=`${prefix}-it`;
let checks=0;
try {
  for(const person of [requester,owner,it]) await db.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES($1,$1,'Synthetic','Notification',$2,'active')`,[person,`${person}@ops.example.org`]);
  await db.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[it]);
  await db.query(`INSERT INTO sync_state(source,status,last_synced_at) VALUES('hrms.employee_master','ok',clock_timestamp())
    ON CONFLICT(source) DO UPDATE SET status='ok',last_synced_at=EXCLUDED.last_synced_at`);
  const since=new Date().toISOString();
  let counter=80000;
  async function source({state=220,kind='transition',recipient=owner}={}) {
    const id=randomUUID();
    await db.query(`INSERT INTO request(request_id,idempotency_key,request_ref,requester_employee_id,trigger_code,created_at)
      VALUES($1::uuid,$1::text,$2,$3,50,clock_timestamp())`,[id,`REQ-2026-${counter++}`,requester]);
    await db.query(`INSERT INTO request_current(request_id,request_state_code,last_transition_at) VALUES($1,$2,clock_timestamp())`,[id,state]);
    await db.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
      VALUES($1,$2,$3,$4,$5,$6,10,10,clock_timestamp(),$7)`,[id,kind,kind==='approval'?'manager':null,state===220?210:220,kind==='transition'?state:null,owner,
      JSON.stringify({routing:{policy:'named-org-owner-v1',manager_person_id:recipient}})]);
    return id;
  }
  const first=await source();
  assert.equal(await enqueueRequestNotifications(app,{since,itPersonId:it}),1);
  assert.equal(await enqueueRequestNotifications(app,{since,itPersonId:it}),0);checks++;
  const claims=await Promise.all([store.claim(),store.claim()]);
  assert.equal(claims.filter(Boolean).length,1);
  const claim=claims.find(Boolean);assert.equal(claim.request_id,first);assert.equal(claim.recipient_person_id,owner);checks++;
  await store.finish(claim,{outcome:'sent',channel:'D_SYNTHETIC',ts:'123.456'});
  assert.equal(await store.claim(),null);
  const receipt=await db.query('SELECT provider_ts,state_code FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1',[claim.id]);
  assert.deepEqual(receipt.rows[0],{provider_ts:'123.456',state_code:20});checks++;
  const delivery = await createNotificationDeliveryDb(app).listDeliveryEvents(claim.id);
  assert.deepEqual(delivery.map(row=>row.delivery_state_alias),['queued','sending','sent']);
  assert.equal(delivery.at(-1).slack_channel_or_user_id,'D_SYNTHETIC');
  assert.ok(delivery.at(-1).sent_at);checks++;
  // Synthetic identity only; exercise the composed route and central scope.
  let identity={personId:it,roles:[10]};
  const http=createApp(app,{resolvePerson:async()=>identity.personId,
    install(server){server.addHook('preHandler',async(request,reply)=>{
      if(request.url.startsWith('/api/')&&!await authorizeRoute(app,identity,request))
        return reply.code(403).send({error:'forbidden'});
    });}});
  try{
    const path=`/api/notifications/${claim.id}/deliveries`;
    const response=await http.inject(path);assert.equal(response.statusCode,200);
    assert.deepEqual(response.json().map(row=>row.delivery_state_alias),['queued','sending','sent']);
    identity={personId:requester,roles:[]};assert.equal((await http.inject(path)).statusCode,403);
    identity={personId:it,roles:[10]};assert.equal((await http.inject('/api/notifications/not-a-uuid/deliveries')).statusCode,400);
    checks++;
  }finally{await http.close();}
  await source({state:230});await source({state:230,kind:'approval'});
  assert.equal(await enqueueRequestNotifications(app,{since,itPersonId:it}),2);
  assert.equal(await enqueueRequestNotifications(app,{since,itPersonId:owner}),0,'Changing configured IT must not fan historical events out again');
  const next=await store.claim();assert.equal(next.recipient_person_id,it);
  await store.finish(next,{outcome:'uncertain',error:'slack_send_outcome_unknown'});
  const uncertain=await createNotificationDeliveryDb(app).listDeliveryEvents(next.id);
  assert.equal(uncertain.at(-1).delivery_state_alias,'uncertain');
  assert.equal(uncertain.at(-1).sent_at,null);checks++;
  const decision=await store.claim();assert.equal(decision.recipient_person_id,requester);
  await store.finish(decision,{outcome:'failed',error:'slack_identity_unavailable'});
  assert.equal(await store.claim(),null);checks++;
  await source();await enqueueRequestNotifications(app,{since,itPersonId:it});
  await db.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  assert.equal(await store.claim(),null);
  await db.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  const retry=await store.claim();await store.finish(retry,{outcome:'retry',error:'slack_rate_limited',retryAfter:60});
  assert.equal(await store.claim(),null);checks++;
  // A rolled-back attempt must leave neither attempt, delivery nor audit rows.
  const before=(await db.query('SELECT count(*)::int n FROM request_notification_attempt')).rows[0].n;
  await assert.rejects(db.transaction(async tx=>{await tx.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number,error_code)
    VALUES($1,40,2,'synthetic_rollback')`,[retry.id]);throw new Error('rollback');}));
  assert.equal((await db.query('SELECT count(*)::int n FROM request_notification_attempt')).rows[0].n,before);checks++;
  await assert.rejects(app.query('UPDATE request_notification_outbox SET purpose_code=20 WHERE notification_id=$1',[retry.id]),/append-only/);checks++;
  const audit=await db.query(`SELECT count(*)::int n FROM audit_event WHERE service_identity_code=50 AND entity_id=$1`,[claim.id]);
  assert.equal(audit.rows[0].n,3);checks++;
  // Three attempts are a hard ceiling, even when the provider explicitly refuses.
  const requestId=await source();await enqueueRequestNotifications(app,{since,itPersonId:it});
  const queued=(await db.query('SELECT notification_id FROM request_notification_outbox WHERE request_id=$1',[requestId])).rows[0].notification_id;
  await db.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number,error_code,retry_at)
    VALUES($1,50,2,'slack_rate_limited',clock_timestamp()-interval '1 second')`,[queued]);
  const third=await store.claim();assert.equal(third.id,queued);assert.equal(third.attempt,3);
  await store.finish(third,{outcome:'retry',error:'slack_rate_limited'});
  assert.equal((await db.query('SELECT state_code FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1',[queued])).rows[0].state_code,40);checks++;
  // A crashed sender becomes uncertain and cannot be claimed again.
  const crashId=await source();await enqueueRequestNotifications(app,{since,itPersonId:it});
  const crash=(await db.query('SELECT notification_id FROM request_notification_outbox WHERE request_id=$1',[crashId])).rows[0].notification_id;
  await db.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number,event_at)
    VALUES($1,70,1,clock_timestamp()-interval '6 minutes')`,[crash]);
  assert.equal(await store.claim(),null);
  assert.equal((await db.query('SELECT state_code FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1',[crash])).rows[0].state_code,80);checks++;
  // Ambiguous HR email cannot receive a private alert. Ineligible rows drain.
  await db.query('UPDATE people_employee SET company_email=(SELECT company_email FROM people_employee WHERE person_id=$1) WHERE person_id=$2',[owner,requester]);
  await source();await enqueueRequestNotifications(app,{since,itPersonId:it});
  assert.equal(await store.claim(),null);checks++;
  console.log(JSON.stringify({checks,passed:checks,external_messages:0}));
} finally {await db.end();}
