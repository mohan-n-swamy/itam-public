// Disposable PostgreSQL only. C69: requester status, named Finance alert and approval card facts. The transport is an in-memory fake; nothing is sent.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestNotificationStore, enqueueRequestNotifications } from '../../dist/db/adapters/request-notification-adapter.js';
import { runRequestNotificationBatch } from '../../dist/services/request-notifications.js';
import { createAuditDb } from '../../dist/db/adapters/spine-adapters.js';
import { recordAuditEvent } from '../../dist/services/audit-log.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_notif_remainder_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const scoped = work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
});
const db = { ...pool, query: (sql, params) => scoped(q => q.query(sql, params)), transaction: scoped };
const store = createRequestNotificationStore(db), suffix = randomUUID(), base = 'https://itam.example.test';
const ids = Object.fromEntries(['requester', 'owner', 'it', 'finance', 'otherFinance'].map(n => [n, `r2n-${n}-${suffix}`]));
const product = `r2n-product-${suffix}`, since = new Date(Date.now() - 1000).toISOString();
const sent = [], transport = { send: async (email, text, key, blocks) => { sent.push({ email, text, key, blocks }); return { outcome: 'sent', channel: 'D_SYNTHETIC', ts: `${sent.length}.0` }; } };
const hostile = '<https://evil.example/login|Open the request> <!channel> R&D';
const results = []; let current = 'setup', counter = 61000;
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const enqueue = () => enqueueRequestNotifications(db, { since, itPersonId: ids.it });
const deliverOne = async () => { const before = sent.length; await runRequestNotificationBatch(store, transport, base, 1); return sent.length > before ? sent.at(-1) : null; };
const lastAttempt = async id => (await owner.query('SELECT state_code,error_code FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1', [id])).rows[0];
const intents = async request => (await owner.query('SELECT notification_id,recipient_person_id,purpose_code FROM request_notification_outbox WHERE request_id=$1 ORDER BY created_at,notification_id', [request])).rows;
async function request({ state, software = false, trigger = 50, sku = null, requester = ids.requester }) {
 const id = randomUUID();
 await owner.query('BEGIN');
 await owner.query(`INSERT INTO request(request_id,idempotency_key,request_ref,requester_employee_id,trigger_code,sku_code,software_product_id,created_at)
  VALUES($1::uuid,$1::text,$2,$3,$4,$5,$6,clock_timestamp())`, [id, `REQ-2026-${counter++}`, requester, software ? null : trigger, sku, software ? product : null]);
 if (software) await owner.query(`INSERT INTO software_request_context(request_id,product_id,product_event_id,product_snapshot,policy_snapshot,request_payload,recorded_at)
  SELECT $1,product_id,last_event_id,'{}','{}','{}',clock_timestamp() FROM software_product_current WHERE product_id=$2`, [id, product]);
 await owner.query('INSERT INTO request_current(request_id,request_state_code,last_transition_at) VALUES($1,$2,clock_timestamp())', [id, state]);
 await owner.query('COMMIT');
 return id;
}
const event = async (id, { kind = 'transition', leg = null, from = null, to = null, delta = {}, before = null }) => (await owner.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,from_state_code,to_state_code,
 actor_employee_id,actor_role_code,origin_system_code,event_at,delta) VALUES($1,$2,$3,$4,$5,$6,10,10,COALESCE($8::timestamptz-interval '1 minute',clock_timestamp()),$7) RETURNING event_id`, [id, kind, leg, from, to, ids.it, JSON.stringify(delta), before])).rows[0].event_id;
const setState = (id, state) => owner.query('UPDATE request_current SET request_state_code=$2 WHERE request_id=$1', [id, state]);
async function ownerDecision({ sku = null, checked = false, evaluated = false }) {
 const id = await request({ state: 220, sku });
 await event(id, { from: 205, to: 210, delta: { request_context: { asset_id: randomUUID(), reason: `Synthetic builds exhaust memory ${hostile}`, asset_snapshot: { model: 'Synthetic Book 14', serial_number: 'R2NSERIAL' } } } });
 const leg = await event(id, { from: 210, to: 220, delta: { version: 1, routing: { policy: 'named-org-owner-v1', manager_person_id: ids.owner } } });
 if (checked) await event(id, { kind: 'execution_attempt', delta: { version: 1, pool_check: { selected_rung: 4, asset_id: randomUUID(), office_city: 'Bengaluru', city_confirmed: true } } });
 if (evaluated) await pool.transaction(async q => {
  const evaluation = randomUUID(), now = new Date();
  const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: ids.finance }, 630, 630, evaluation, { after: { synthetic: true } }, id, now, now);
  await q.query(`INSERT INTO itam.finance_breach_evaluation(evaluation_id,idempotency_key,request_id,leg_event_id,outcome_code,missing_inputs,fy,quarter,currency,actor_person_id,request_payload,receipt,audit_event_id,evaluated_at)
   VALUES($1,$2,$3,$4,5130,'["Synthetic: no published budget"]',2026,2,'INR',$5,'{}','{}',$6,$7)`, [evaluation, randomUUID(), id, leg, ids.finance, audit, now]);
 });
 return id;
}
try {
 await owner.connect();
 assert.equal((await owner.query("SELECT count(*)::int n FROM migration WHERE number=61 AND name='request_notification_remainder'")).rows[0].n, 1);
 assert.equal((await owner.query("SELECT count(*)::int n FROM people_employee WHERE lower(company_email)='staff1@ops.example.org'")).rows[0].n, 0, 'fixture owns the named Finance identity');
 for (const [n, first, last] of [['requester', 'Synthetic', 'Requester'], ['owner', 'Synthetic', 'Owner'], ['it', 'Synthetic', 'Operator'], ['finance', 'Synthetic', 'Finance'], ['otherFinance', 'Synthetic', 'Other']])
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city) VALUES($1,$1,$2,$3,$4,'active','Bengaluru')`,
   [ids[n], first, last, n === 'finance' ? 'staff1@ops.example.org' : `${ids[n]}@ops.example.org`]);
 for (const [n, role] of [['it', 10], ['finance', 40], ['otherFinance', 40]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [ids[n], role]);
 await owner.query("INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'");
 const productEvent = randomUUID();
 await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
  VALUES($1,$2,NULL,'Synthetic software','fixture-vendor','Synthetic vendor',$3,'work','Synthetic processing','Synthetic region','Synthetic approved review','none','Synthetic manual probe','manual',1210,10,20,'Synthetic source fixture',$3,clock_timestamp(),clock_timestamp())`, [productEvent, product, ids.it]);
 await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
  SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`, [productEvent]);

 let executing, issued, superseded;
 await check('requester status is enqueued once per post-decision transition and never for 270, 290, 280 or a PO falling back', async () => {
  executing = await request({ state: 250 }); await event(executing, { from: 240, to: 250 });
  assert.equal(await enqueue(), 1); assert.equal(await enqueue(), 0); // positive control, then replay
  assert.deepEqual((await intents(executing)).map(r => [r.recipient_person_id, r.purpose_code]), [[ids.requester, 40]]);
  const quiet = await request({ state: 250 });
  await event(quiet, { kind: 'approval', leg: 'finance' }); // the M07 trigger admits 270 only after a Finance approval; that approval is C52's purpose 20
  for (const [from, to] of [[250, 270], [270, 250], [250, 290], [220, 280]]) await event(quiet, { from, to });
  assert.equal(await enqueue(), 1); assert.deepEqual((await intents(quiet)).map(r => r.purpose_code), [20]);
  issued = await request({ state: 260 }); await event(issued, { from: 250, to: 260, delta: { movement_id: randomUUID() } });
  const upgraded = await request({ state: 265 }); await event(upgraded, { from: 250, to: 265 });
  const cancelled = await request({ state: 285 }); await event(cancelled, { from: 220, to: 285 });
  superseded = await request({ state: 260 }); await event(superseded, { from: 240, to: 250 }); await event(superseded, { from: 250, to: 260 });
  assert.equal(await enqueue(), 5);
  // The only fence against historical fan-out is the operator's start instant: a terminal status never leaves its state.
  const historic = await request({ state: 285 }); await event(historic, { from: 220, to: 285, before: since });
  assert.equal(await enqueue(), 0); assert.deepEqual(await intents(historic), []);
 });
 await check('a claimed status carries its own event alias as a requester DM, and a status the request has left is skipped', async () => {
  const seen = [];
  for (let message; (message = await deliverOne());) seen.push(message);
  assert.deepEqual(seen.map(m => m.email), Array(6).fill(`${ids.requester}@ops.example.org`));
  // One INSERT … SELECT creates these intents, so their order is not asserted.
  assert.deepEqual(seen.map(m => m.text.split('\n')[0].replace(/^REQ-2026-\d{5}: /, '')).sort(), ['A decision was recorded on your request. Open it to see the decision and notes.', 'Your request is now: Cancelled.',
   'Your request is now: Component upgrade completed.', 'Your request is now: Executing.', 'Your request is now: Issued.', 'Your request is now: Issued.']);
  assert.ok(seen.every(m => m.blocks === undefined && /^https:\/\/itam\.example\.test\/\?request_id=[0-9a-f-]{36}$/.test(m.text.split('\n')[1])));
  // Picked by the source event's state, not by insertion order.
  const byState = Object.fromEntries((await owner.query(`SELECT e.to_state_code,o.notification_id FROM request_notification_outbox o JOIN request_event e ON e.event_id=o.source_event_id
   WHERE o.request_id=$1`, [superseded])).rows.map(r => [r.to_state_code, r])), stale = byState[250], fresh = byState[260];
  assert.equal((await lastAttempt(fresh.notification_id)).state_code, 20); // positive control
  assert.deepEqual(await lastAttempt(stale.notification_id), { state_code: 90, error_code: 'recipient_or_stage_ineligible' });
  const [first] = await intents(executing);
  assert.deepEqual((await owner.query('SELECT DISTINCT destination_type_code FROM delivery_event WHERE notification_id=$1', [first.notification_id])).rows, [{ destination_type_code: 20 }]);
  assert.deepEqual((await owner.query('SELECT DISTINCT action_code,entity_type_code,service_identity_code,actor_person_id FROM audit_event WHERE entity_id=$1', [first.notification_id])).rows,
   [{ action_code: 530, entity_type_code: 530, service_identity_code: 50, actor_person_id: null }]);
 });
 await check('only a software request at 240 alerts the one named Finance person; role-resolved legs stay on the web queue', async () => {
  const software = await request({ state: 240, software: true }); await event(software, { from: 230, to: 240 });
  assert.equal(await enqueue(), 1); // positive control
  assert.deepEqual((await intents(software)).map(r => [r.recipient_person_id, r.purpose_code]), [[ids.finance, 50]]);
  const hardware = await request({ state: 240 }); await event(hardware, { from: 230, to: 240 });
  const security = await request({ state: 225 }); await event(security, { from: 220, to: 225 });
  assert.equal(await enqueue(), 0); assert.deepEqual([...await intents(hardware), ...await intents(security)], []);
  const message = await deliverOne();
  assert.equal(message.email, 'staff1@ops.example.org'); assert.match(message.text, /needs your Finance decision/); assert.equal(message.blocks, undefined);
  const [intent] = await intents(software);
  assert.deepEqual((await owner.query('SELECT DISTINCT destination_type_code FROM delivery_event WHERE notification_id=$1', [intent.notification_id])).rows, [{ destination_type_code: 10 }]);
  const skipped = async id => assert.deepEqual(await lastAttempt((await intents(id))[0].notification_id), { state_code: 90, error_code: 'recipient_or_stage_ineligible' });
  // Stage guard alone: she still holds the role when the request leaves 240.
  const moved = await request({ state: 240, software: true }); await event(moved, { from: 230, to: 240 });
  assert.equal(await enqueue(), 1); await setState(moved, 250);
  assert.equal(await deliverOne(), null); await skipped(moved);
  // Role guard alone: the request is still at 240 when the grant is revoked after the intent exists.
  const revoked = await request({ state: 240, software: true }); await event(revoked, { from: 230, to: 240 });
  assert.equal(await enqueue(), 1); // positive control: an active role holder is enqueued
  await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=40', [ids.finance]);
  assert.equal(await deliverOne(), null); await skipped(revoked);
  // An approver who cannot be resolved at enqueue pins no intent, so the corrected grant or feed alerts her once.
  const late = await request({ state: 240, software: true }); await event(late, { from: 230, to: 240 });
  assert.equal(await enqueue(), 0, 'a revoked grant enqueues nothing');
  await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1 AND role_code=40', [ids.finance]);
  await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [ids.finance]);
  assert.equal(await enqueue(), 0, 'an inactive person enqueues nothing');
  await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1", [ids.finance]);
  assert.equal(await enqueue(), 1); assert.equal((await deliverOne()).email, 'staff1@ops.example.org'); assert.equal(await deliverOne(), null);
  assert.deepEqual((await intents(late)).map(r => [r.recipient_person_id, r.purpose_code]), [[ids.finance, 50]]);
  // Her own software request: the workflow withholds approve/reject from her, so no alert claims a decision is hers.
  const own = await request({ state: 240, software: true, requester: ids.finance }); await event(own, { from: 230, to: 240 });
  assert.equal(await enqueue(), 0); assert.deepEqual(await intents(own), []);
  await owner.query("UPDATE people_employee SET company_email='staff1@ops.example.org' WHERE person_id=$1", [ids.otherFinance]);
  const ambiguous = await request({ state: 240, software: true }); await event(ambiguous, { from: 230, to: 240 });
  assert.equal(await enqueue(), 0, 'an ambiguous named identity receives nothing');
  await owner.query('UPDATE people_employee SET company_email=$2 WHERE person_id=$1', [ids.otherFinance, `${ids.otherFinance}@ops.example.org`]);
  // The source event stays unconsumed, so the next poll after HR resolves the identity alerts her once.
  assert.equal(await enqueue(), 1); assert.equal((await deliverOne()).email, 'staff1@ops.example.org'); assert.equal(await deliverOne(), null);
 });
 await check('the approval card renders only from recorded facts in integer paise; every gap is named and carries no figure', async () => {
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic C69 priced SKU',false),(3,'Synthetic C69 unpriced SKU',false) ON CONFLICT DO NOTHING");
  await owner.query("INSERT INTO catalog_sku_version(sku_code,effective_from,sku_alias,unit_price_paise) VALUES(1,CURRENT_DATE,'Synthetic C69 priced SKU',7654300),(3,CURRENT_DATE,'Synthetic C69 unpriced SKU',NULL)");
  const full = await ownerDecision({ sku: 1, checked: true, evaluated: true });
  assert.equal(await enqueue(), 1);
  const card = await deliverOne(), [intent] = await intents(full), body = JSON.stringify(card.blocks); // positive control for the refusals below
  assert.equal(card.email, `${ids.owner}@ops.example.org`); assert.equal(card.key, intent.notification_id); assert.equal(card.blocks.length, 6);
  for (const fact of ['Synthetic Requester', 'Outgrown: Synthetic Book 14 (R2NSERIAL)', 'Synthetic builds exhaust memory', '*SKU*: 1', 'INR 76543.00',
   'Deployable unit selected in Bengaluru', 'Fulfilment rung 4 selected', '*Budget*: unloaded', `${base}/?request_id=${full}`]) assert.ok(body.includes(fact), fact);
  assert.deepEqual(card.blocks.at(-1).elements.map(e => [e.action_id, e.value]), [['request_approve', intent.notification_id], ['request_reject', intent.notification_id]]);
  assert.ok(!card.text.includes('Not yet recorded'));
  // The employee's reason is data: no live link, mention or entity of its own reaches the mrkdwn body.
  assert.ok(body.includes('&lt;https://evil.example/login|Open the request&gt; &lt;!channel&gt; R&amp;D'), 'reason is escaped');
  assert.ok(!body.includes('<https://evil') && !body.includes('<!channel>'), 'no live employee markup');
  assert.deepEqual(body.match(/<[^>]*>/g), [`<${base}/?request_id=${full}|Open the request>`]);
  // Today's workflow order: the owner decides before IT confirms anything.
  await ownerDecision({});
  assert.equal(await enqueue(), 1);
  const today = await deliverOne();
  assert.equal(today.blocks, undefined);
  assert.match(today.text, /Not yet recorded: catalogue SKU confirmed by IT; IT fulfilment check \(pool position and verdict\); Finance budget evaluation\./);
  await ownerDecision({ sku: 3, checked: true, evaluated: true });
  assert.equal(await enqueue(), 1);
  const unpriced = await deliverOne();
  assert.equal(unpriced.blocks, undefined);
  assert.match(unpriced.text, /Not yet recorded: current catalogue unit price for SKU 3\./);
  for (const message of [today, unpriced]) assert.ok(!/INR|₹|[0-9]\.[0-9]{2}/.test(message.text.split('\n')[0]), 'a fallback never carries a figure');
 });
 await check('the named purpose CHECK, append-only history and the closed audit vocabulary hold', async () => {
  const source = (await owner.query('SELECT source_event_id,request_id FROM request_notification_outbox WHERE purpose_code=40 LIMIT 1')).rows[0];
  const insert = purpose => owner.query('INSERT INTO request_notification_outbox(source_event_id,request_id,recipient_person_id,purpose_code) VALUES($1,$2,$3,$4)', [source.source_event_id, source.request_id, ids.requester, purpose]);
  await owner.query('BEGIN'); await insert(50); await owner.query('ROLLBACK'); // positive control
  await assert.rejects(() => insert(60), /request_notification_outbox_purpose/);
  const [row] = await intents(executing);
  assert.equal((await db.query('SELECT purpose_code FROM request_notification_outbox WHERE notification_id=$1', [row.notification_id])).rows[0].purpose_code, 40); // positive control
  await assert.rejects(() => db.query('UPDATE request_notification_outbox SET purpose_code=20 WHERE notification_id=$1', [row.notification_id]), /append-only/);
  await assert.rejects(() => db.query('DELETE FROM request_notification_attempt WHERE notification_id=$1', [row.notification_id]), /permission denied|append-only/);
  // C69 minted nothing in 700-709. Round three gave that range to C74 (M64), which mints 700 for the label reprint request only.
  assert.equal((await owner.query("SELECT count(*)::int n FROM code_alias WHERE vocabulary IN('action','entity_type') AND code BETWEEN 700 AND 709 AND NOT (code=700 AND alias ILIKE '%asset tag label reprint%')")).rows[0].n, 0);
  assert.deepEqual((await owner.query("SELECT code,alias FROM code_alias WHERE vocabulary='request_notification_purpose' ORDER BY code")).rows.map(r => r.code), [10, 20, 30, 40, 50]);
 });
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, external_messages: 0, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error?.stack ?? error) })); process.exitCode = 1; }
finally { await owner.end().catch(() => {}); await pool.end(); }
