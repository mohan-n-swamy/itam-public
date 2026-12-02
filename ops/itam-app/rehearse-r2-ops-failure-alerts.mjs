// Disposable PostgreSQL only: the read-only operations alert pass under itam_app. Nothing is posted anywhere.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';
import { DESTINATION_GAP, FEED_DIAL, readOpsCounts, runOpsAlert } from '../../dist/jobs/ops-alert-runtime.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0]?.url ?? args[0]?.host ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_ops_failure_alerts_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const asApp = async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
};
const db = { ...pool, transaction: work => pool.transaction(async q => { await asApp(q); return work(q); }) };
const key = randomUUID(), admin = `alert-admin-${key}`, it = `alert-it-${key}`, employee = `alert-employee-${key}`;
const thresholds = { backlog_max_age_seconds: 900, lookback_seconds: 1800 };
const pass = () => runOpsAlert(db, { ...thresholds, webhook_url: null }, fetch);
const results = []; let current = 'setup', counter = 70000 + Math.floor(Math.random() * 20000);
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const feed = (status, age) => owner.query(`INSERT INTO sync_state(source,status,last_synced_at) VALUES('hrms.employee_master',$1,clock_timestamp()-make_interval(secs=>$2))
 ON CONFLICT(source) DO UPDATE SET status=EXCLUDED.status,last_synced_at=EXCLUDED.last_synced_at`, [status, age]);
const written = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM delivery_event) deliveries,
 (SELECT count(*)::int FROM request_notification_attempt) request_attempts,(SELECT count(*)::int FROM reminder_notification_attempt) reminder_attempts,
 (SELECT count(*)::int FROM provider_assignment_attempt) provider_attempts`)).rows[0];
async function request() {
 const id = randomUUID();
 await owner.query(`INSERT INTO request(request_id,idempotency_key,request_ref,requester_employee_id,trigger_code,created_at)
  VALUES($1::uuid,$1::text,$2,$3,50,clock_timestamp())`, [id, `REQ-2026-${counter++}`, employee]);
 await owner.query('INSERT INTO request_current(request_id,request_state_code,last_transition_at) VALUES($1,220,clock_timestamp())', [id]);
 const event = (await owner.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
  VALUES($1,'transition',NULL,210,220,$2,10,10,clock_timestamp(),'{}') RETURNING event_id`, [id, employee])).rows[0].event_id;
 return { id, event };
}
/** One outbox intent `ageSeconds` old with the given attempt trail; every attempt is `attemptAge` seconds old. */
async function notification(ageSeconds, trail = [], attemptAge = 0) {
 const source = await request();
 const id = (await owner.query(`INSERT INTO request_notification_outbox(source_event_id,request_id,recipient_person_id,purpose_code,created_at)
  VALUES($1,$2,$3,10,clock_timestamp()-make_interval(secs=>$4)) RETURNING notification_id`, [source.event, source.id, it, ageSeconds])).rows[0].notification_id;
 for (const [state, number] of trail) await owner.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number,event_at,error_code,retry_at)
  VALUES($1,$2::smallint,$3,clock_timestamp()-make_interval(secs=>$4),CASE WHEN $2::smallint IN(40,80) THEN 'synthetic' END,
   CASE WHEN $2::smallint=50 THEN clock_timestamp()-interval '1 second' END)`, [id, state, number, attemptAge]);
 return id;
}
try {
 await owner.connect();
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number IN (43,48,55)')).rows[0].n, 3);
 for (const person of [admin, it, employee]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic','Alert',$2,'active','Bengaluru')`, [person, `${person}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70),($2,10)', [admin, it]);
 const head = (await owner.query('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] ?? null;
 let policyVersion;

 await check('an unpublished freshness limit and a feed that never synced are each named, never defaulted', async () => {
  await owner.query("DELETE FROM sync_state WHERE source='hrms.employee_master'");
  const report = await pass();
  assert.equal(report.healthy, false);
  assert.ok(report.reasons.includes('people_feed_never_synced') && report.reasons.includes('people_feed_status_not_ok'));
  if (!head) { assert.ok(report.reasons.includes(`policy_unpublished:${FEED_DIAL}`)); assert.equal(report.counts.people_feed_maximum_age_seconds, null); }
  assert.equal(report.delivery, DESTINATION_GAP);
 });
 await check('a published limit, a fresh feed and empty history read healthy, as itam_app, writing nothing', async () => {
  await feed('ok', 60); // publication itself refuses without a fresh ok feed
  policyVersion = (await createPolicyPublication(db).execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null,
   effective_on: indiaDateFromInstant(new Date().toISOString()), changes: { [FEED_DIAL]: 86400 }, reason: 'Synthetic freshness limit for disposable alert acceptance' }, admin)).version_id;
  const before = await written(), report = await pass();
  assert.deepEqual(report.reasons, []); assert.equal(report.healthy, true);
  assert.deepEqual(Object.entries(report.counts).filter(([name, v]) => !name.startsWith('people_feed_') && v !== 0), []);
  assert.equal(report.counts.people_feed_maximum_age_seconds, 86400);
  assert.ok(report.counts.people_feed_age_seconds >= 60 && report.counts.people_feed_age_seconds < 120);
  assert.deepEqual(await written(), before);
 });
 await check('the entrypoint prints one JSON line: exit 0 healthy, a read blocked by a publisher, a named refusal without thresholds, and no post while the gate is off', async () => {
  const run = env => spawnSync(process.execPath, [fileURLToPath(new URL('../../dist/jobs/ops-alert-run.js', import.meta.url))], { encoding: 'utf8', timeout: 60_000, env: { PATH: process.env.PATH, DATABASE_URL: url.href, ...env } });
  const line = result => { const lines = result.stdout.trim().split('\n'); assert.equal(lines.length, 1, result.stdout + result.stderr); return JSON.parse(lines[0]); };
  const configured = { ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS: '900', ITAM_ALERT_LOOKBACK_SECONDS: '1800' };
  // Gate off with a destination present: the child is outside the fetch shim, so .invalid keeps even a defect from resolving.
  const healthy = run({ ...configured, ITAM_ALERT_WEBHOOK_URL: 'https://alerts.invalid/hook' });
  assert.equal(healthy.status, 0, healthy.stdout + healthy.stderr);
  assert.deepEqual([line(healthy).healthy, line(healthy).delivery], [true, DESTINATION_GAP]);
  // A publisher holding the exclusive policy lock: the pass gives up at its own lock_timeout with one line, instead of hanging lineless.
  await owner.query("BEGIN; SELECT pg_advisory_xact_lock(hashtextextended('itam-policy-publication',0))");
  let blocked; try { blocked = run(configured); } finally { await owner.query('ROLLBACK'); }
  assert.equal(blocked.status, 1, blocked.stdout + blocked.stderr);
  assert.deepEqual([line(blocked).healthy, line(blocked).reasons, line(blocked).delivery], [false, ['ops_alert_read_failed'], DESTINATION_GAP]);
  assert.match(line(blocked).message, /lock timeout/);
  const refused = run({ ITAM_ALERT_LOOKBACK_SECONDS: '1800' });
  assert.equal(refused.status, 1);
  assert.deepEqual([line(refused).healthy, line(refused).missing_input], [false, 'ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS']);
  await feed('ok', 200000);
  const stale = run(configured);
  assert.equal(stale.status, 1);
  assert.deepEqual([line(stale).reasons, line(stale).delivery], [['people_feed_stale'], DESTINATION_GAP]);
  await feed('ok', 60);
 });
 await check('a failed (40) and an uncertain (80) attempt inside the lookback are counted; the same states outside it are not', async () => {
  await notification(10, [[70, 1], [40, 1]]); await notification(10, [[70, 1], [80, 1]]);
  await notification(10, [[70, 1], [40, 1]], 7200); await notification(10, [[70, 1], [80, 1]], 7200);
  await notification(10, [[70, 1]]); // a live claim inside its lease is healthy
  const report = await pass();
  assert.deepEqual(report.reasons, ['request_notification_failed_40', 'request_notification_uncertain_80']);
  assert.deepEqual([report.counts.request_notification_failed_40, report.counts.request_notification_uncertain_80, report.counts.request_notification_lease_expired_70], [1, 1, 0]);
  const wide = await db.transaction(q => readOpsCounts(q, { ...thresholds, lookback_seconds: 86400 }));
  assert.deepEqual([wide.request_notification_failed_40, wide.request_notification_uncertain_80], [2, 2]);
 });
 await check('unclaimed work older than the threshold is backlog, including a due retry; young or closed work is not', async () => {
  assert.equal((await pass()).counts.request_notification_backlog, 0);
  await notification(3600); await notification(3600, [[70, 1], [50, 1]]); await notification(60); await notification(3600, [[70, 1], [90, 1]]);
  const report = await pass();
  assert.equal(report.counts.request_notification_backlog, 2);
  assert.ok(report.reasons.includes('request_notification_backlog'));
  assert.equal((await db.transaction(q => readOpsCounts(q, { ...thresholds, backlog_max_age_seconds: 30 }))).request_notification_backlog, 3);
 });
 await check('a sender claim past the five-minute lease is counted once no worker closes it', async () => {
  await notification(10, [[70, 1]], 360);
  assert.equal((await pass()).counts.request_notification_lease_expired_70, 1);
 });
 await check('an enqueued reminder is backlog until closed as skipped; the guard refuses a seeded reminder failure', async () => {
  const source = await request();
  const id = (await owner.query(`INSERT INTO reminder_notification_outbox(exception_row_id,exception_type_code,rung,reminder_day,first_due_at,pending_since,recipient_person_id,request_id,policy_version_id,escalation_hours,created_at)
   VALUES($1,801,1,current_date,clock_timestamp(),clock_timestamp(),$2,$1,$3,24,clock_timestamp()-interval '1 hour') RETURNING notification_id`, [source.id, it, policyVersion])).rows[0].notification_id;
  assert.equal((await pass()).counts.reminder_notification_backlog, 1);
  await db.transaction(q => q.query(`INSERT INTO reminder_notification_attempt(notification_id,state_code,attempt_number,error_code) VALUES($1,90,1,'synthetic_skip')`, [id]));
  const report = await pass();
  assert.deepEqual([report.counts.reminder_notification_backlog, report.counts.reminder_notification_failed_40, report.counts.reminder_notification_uncertain_80], [0, 0, 0]);
  const other = await request();
  const open = (await owner.query(`INSERT INTO reminder_notification_outbox(exception_row_id,exception_type_code,rung,reminder_day,first_due_at,pending_since,recipient_person_id,request_id,policy_version_id,escalation_hours)
   VALUES($1,801,1,current_date,clock_timestamp(),clock_timestamp(),$2,$1,$3,24) RETURNING notification_id`, [other.id, it, policyVersion])).rows[0].notification_id;
  await assert.rejects(owner.query(`INSERT INTO reminder_notification_attempt(notification_id,state_code,attempt_number,error_code) VALUES($1,40,1,'synthetic')`, [open]), /only a skipped \(90\) first attempt/);
 });
 await check('an expired provider lease and recent retry (1530) and reconciliation (1540) attempts are counted by code', async () => {
  const product = `alert-product-${key}`; let previous = null;
  for (const state of [1210, 1220, 1230, 1240]) { const event = randomUUID(); await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,
   product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
   admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
   VALUES($1,$2,$3,'Synthetic alert software','fixture-vendor','Fixture',$4,'work','Synthetic','Synthetic','Approved source review',
   'google_workspace','Fixture only','sso',$5,$6,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,
  [event, product, previous, it, state, state === 1210 ? 10 : 20]); previous = event; }
  await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,
   data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
   SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,
   admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`, [previous]);
  const source = await request(), doc = randomUUID(), audit = randomUUID(), mapping = randomUUID(), operation = randomUUID();
  const hash = createHash('sha256').update('Synthetic alert mapping source').digest('hex');
  // Synthetic stored blob metadata fixture, not a claim of a real uploaded business file. One transaction: M06 refuses an untagged document at commit.
  await owner.query('BEGIN');
  try {
   await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
    VALUES($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}')`, [audit, it, doc]);
   await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,currency,uploaded_by_person_id,recorded_at,is_financial)
    VALUES($1,40,'Synthetic alert source',NULL,$2,clock_timestamp(),false)`, [doc, it]);
   await owner.query(`INSERT INTO document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
    VALUES($1,$2,$3,$3,30,'application/pdf','fixture.pdf',$4)`, [doc, randomUUID(), hash, audit]);
   await owner.query('INSERT INTO document_tag VALUES($1,30,$2,10,clock_timestamp())', [doc, source.id]);
   await owner.query('COMMIT');
  } catch (error) { await owner.query('ROLLBACK'); throw error; }
  await owner.query(`INSERT INTO provider_mapping(mapping_id,product_id,person_id,target,expected_identity,source_request_id,source_document_id,source_sha256,reason,actor_person_id,command,audit_event_id,recorded_at)
   VALUES($1,$2,$3,'{"provider":"google_workspace"}','synthetic@example.invalid',$4,$5,$6,'Synthetic mapping fixture',$7,'{}',$8,clock_timestamp())`,
  [mapping, product, employee, source.id, doc, hash, it, audit]);
  await owner.query(`INSERT INTO provider_assignment(operation_id,request_id,product_id,person_id,mapping_id,binding,reserved_by_person_id,state_code,attempt_count,lease_token,lease_until,created_at,updated_at)
   VALUES($1,$2,$3,$4,$5,'{}',$6,1520,1,$7,clock_timestamp()+interval '5 minutes',clock_timestamp(),clock_timestamp())`, [operation, source.id, product, employee, mapping, it, randomUUID()]);
  assert.equal((await pass()).counts.provider_assignment_lease_expired_1520, 0, 'a lease still running is healthy');
  await owner.query("UPDATE provider_assignment SET lease_until=clock_timestamp()-interval '1 minute' WHERE operation_id=$1", [operation]);
  for (const [state, age] of [[1530, 0], [1540, 0], [1540, 7200], [1550, 0]]) await owner.query(`INSERT INTO provider_assignment_attempt(attempt_id,operation_id,attempt_number,state_code,observation,audit_event_id,recorded_at)
   VALUES($1,$2,1,$3,'{}',$4,clock_timestamp()-make_interval(secs=>$5))`, [randomUUID(), operation, state, audit, age]);
  const report = await pass();
  assert.deepEqual([report.counts.provider_assignment_lease_expired_1520, report.counts.provider_assignment_retry_1530, report.counts.provider_assignment_reconciliation_1540], [1, 1, 1]);
  for (const reason of ['provider_assignment_lease_expired_1520', 'provider_assignment_retry_1530', 'provider_assignment_reconciliation_1540']) assert.ok(report.reasons.includes(reason));
 });
 await check('a feed status other than ok, and a feed older than the published limit, are each unhealthy', async () => {
  assert.ok(!(await pass()).reasons.some(reason => reason.startsWith('people_feed')), 'positive control: the fresh ok feed raises no feed reason');
  await feed('error', 60); assert.ok((await pass()).reasons.includes('people_feed_status_not_ok'));
  await feed('ok', 86400 + 120); assert.ok((await pass()).reasons.includes('people_feed_stale'));
  await feed('ok', 60);
 });
 await check('the pass is read-only in PostgreSQL itself and leaves every history table untouched', async () => {
  const open = await notification(10), before = await written();
  const attempt = q => q.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number) VALUES($1,70,1)`, [open]);
  await db.transaction(async q => { await readOpsCounts(q, thresholds); await assert.rejects(attempt(q), /read-only transaction/); });
  await db.transaction(attempt); // positive control: the same insert, as itam_app, outside the pass
  const after = await written(); // the one attempt, with its delivery and audit receipts
  assert.deepEqual(after, { ...before, request_attempts: before.request_attempts + 1, deliveries: before.deliveries + 1, audits: before.audits + 1 });
  const report = await pass();
  assert.deepEqual(await written(), after);
  const text = JSON.stringify(report);
  for (const secret of [key, 'REQ-2026', 'example.invalid']) assert.ok(!text.includes(secret), `the report must carry no identifier (${secret})`);
 });
 assert.deepEqual(outbound, [], 'no path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
