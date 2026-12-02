// C64 reminder/escalation sweep, R18 ageing and Slack receipts through actual itam_app PostgreSQL. Nothing is sent.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { createNotificationDeliveryDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createSlackInteractionStore } from '../../dist/db/adapters/slack-interaction-adapter.js';
import { executeCustodyCommand, readCustodyAsset } from '../../dist/services/custody-portal.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { runReminderSweep } from '../../dist/services/reminder-runtime.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_reminder_runtime_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const asApp = async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
};
const app = { ...pool, query: (sql, params) => pool.transaction(async tx => { await asApp(tx); return tx.query(sql, params); }),
  transaction: work => pool.transaction(async tx => { await asApp(tx); return work(tx); }) };
const suffix = randomUUID();
const ids = Object.fromEntries(['admin', 'it', 'requester', 'approver', 'holder', 'leaver'].map(name => [name, `c64-${name}-${suffix}`]));
const results = [];
let activeCheck = 'setup', counter = 64000 + Math.floor(Math.random() * 30000);
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const hours = n => n * 3_600_000;
const outbox = async () => (await owner.query('SELECT * FROM reminder_notification_outbox ORDER BY created_at,notification_id')).rows;
const fresh = () => owner.query(`INSERT INTO sync_state(source,status,last_synced_at) VALUES('hrms.employee_master','ok',clock_timestamp())
  ON CONFLICT(source) DO UPDATE SET status='ok',last_synced_at=EXCLUDED.last_synced_at`);
const policy = createPolicyPublication(app);
let head = null;
async function publish(changes, reason) {
  head = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null,
    effective_on: indiaDateFromInstant(new Date().toISOString()), changes, reason }, ids.admin);
  return head;
}
// Fixture rows mirror rehearse-request-notifications: an approval pending since `staleHours` ago.
async function pendingApproval({ state = 220, recipient = ids.approver, staleHours, routing = 'named-org-owner-v1' }) {
  const id = randomUUID();
  await owner.query(`INSERT INTO request(request_id,idempotency_key,request_ref,requester_employee_id,trigger_code,created_at)
    VALUES($1::uuid,$1::text,$2,$3,50,clock_timestamp())`, [id, `REQ-2026-${counter++}`, ids.requester]);
  await owner.query('INSERT INTO request_current(request_id,request_state_code,last_transition_at) VALUES($1,$2,clock_timestamp()-make_interval(hours=>$3))', [id, state, staleHours]);
  await owner.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
    VALUES($1,'transition',NULL,$2,$3,$4,10,10,clock_timestamp()-make_interval(hours=>$5),$6)`,
  [id, state === 220 ? 210 : 220, state, ids.requester, staleHours, JSON.stringify({ routing: { policy: routing, manager_person_id: recipient } })]);
  return id;
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=55')).rows[0].n, 1);
  for (const [name, id] of Object.entries(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic reminder',$2,$3,$4,'Bengaluru')`, [id, name, `${id}@example.invalid`, name === 'leaver' ? 'exited' : 'active']);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70),($2,10)', [ids.admin, ids.it]);
  await fresh();
  head = (await owner.query('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] ?? null;
  let approval, notYetDue, now;

  await check('a published cadence enqueues one step for a stale named approval, audited as reminder-engine and visible as queued', async () => {
    await publish({ 'reminder.escalation_hours': 24, 'loaner.maximum_days': 14, 'loaner.substandard_cap_days': 14 }, 'Synthetic cadence for disposable reminder acceptance');
    now = new Date(); // after publication: a sweep reads the policy effective at its decision instant
    approval = await pendingApproval({ staleHours: 30 });
    notYetDue = await pendingApproval({ staleHours: 2 });
    const swept = await runReminderSweep(app, now);
    assert.deepEqual([swept.enqueued, swept.not_yet_due, swept.escalation_hours, swept.policy_version_id], [1, 1, 24, head.version_id]);
    const [row] = await outbox();
    assert.deepEqual([row.exception_row_id, row.exception_type_code, row.rung, row.recipient_person_id, row.request_id, row.asset_id, row.policy_version_id],
      [approval, 801, 1, ids.approver, approval, null, head.version_id]);
    const delivery = await createNotificationDeliveryDb(app).listDeliveryEvents(row.notification_id);
    assert.deepEqual(delivery.map(d => [d.delivery_state_alias, d.destination_type_code, d.sent_at]), [['queued', 10, null]]);
    const audit = (await owner.query('SELECT actor_kind_code,actor_person_id,service_identity_code,action_code FROM audit_event WHERE entity_type_code=640 AND entity_id=$1', [row.notification_id])).rows;
    assert.deepEqual(audit, [{ actor_kind_code: 20, actor_person_id: null, service_identity_code: 30, action_code: 640 }]);
    assert.equal((await owner.query('SELECT count(*)::int n FROM reminder_event')).rows[0].n, 0, 'a queued reminder is not a recorded chase');
  });
  await check('a repeat sweep enqueues nothing, and two concurrent sweeps enqueue a fresh subject exactly once', async () => {
    const repeat = await runReminderSweep(app, now);
    assert.deepEqual([repeat.enqueued, repeat.already_enqueued], [0, 1]);
    // 26 hours: due now at step 1, and its step 2 falls outside every later sweep instant in this rehearsal.
    const raced = await pendingApproval({ staleHours: 26 });
    const pair = await Promise.all([runReminderSweep(app, now), runReminderSweep(app, now)]);
    assert.equal(pair[0].enqueued + pair[1].enqueued, 1, 'one of the two racing sweeps enqueues the fresh approval, the other finds it enqueued');
    assert.deepEqual((await outbox()).filter(r => r.exception_row_id === raced).map(r => r.rung), [1]);
    assert.equal((await outbox()).length, 2);
  });
  await check('the next step appears only after one further cadence and never twice', async () => {
    assert.equal((await runReminderSweep(app, new Date(now.getTime() + hours(17)))).enqueued, 0);
    const later = new Date(now.getTime() + hours(19));
    assert.equal((await runReminderSweep(app, later)).enqueued, 1, 'step 2 of the stale approval only');
    assert.equal((await runReminderSweep(app, new Date(later.getTime() + hours(1)))).enqueued, 0);
    assert.deepEqual((await outbox()).filter(r => r.exception_row_id === approval).map(r => r.rung), [1, 2]);
  });
  await check('a republished cadence moves the derived due instant but never repeats a step of the same pending episode', async () => {
    const episode = await pendingApproval({ staleHours: 30 });
    assert.equal((await runReminderSweep(app, new Date())).enqueued, 1, 'step 1 under the 24-hour cadence');
    await publish({ 'reminder.escalation_hours': 48 }, 'Synthetic cadence change for disposable step-dedup proof');
    // Pending 54 hours on a later India day: step 1 under 48 hours, first-due now 24 hours later than the enqueued row's.
    const swept = await runReminderSweep(app, new Date(Date.now() + hours(24)));
    assert.deepEqual([swept.escalation_hours, swept.enqueued], [48, 0]);
    const rows = (await outbox()).filter(r => r.exception_row_id === episode);
    assert.deepEqual(rows.map(r => [r.rung, r.escalation_hours]), [[1, 24]]);
    await publish({ 'reminder.escalation_hours': 24 }, 'Synthetic cadence restored after disposable step-dedup proof');
  });
  await check('approvals without a recorded named approver are counted, never broadcast', async () => {
    const security = await pendingApproval({ state: 225, staleHours: 50 });
    const unknown = await pendingApproval({ recipient: `c64-absent-${suffix}`, staleHours: 50 });
    const legacy = await pendingApproval({ routing: 'immediate-manager', staleHours: 50 });
    const swept = await runReminderSweep(app, now);
    assert.equal(swept.unresolved_recipient, 3);
    assert.equal((await outbox()).filter(r => [security, unknown, legacy].includes(r.exception_row_id)).length, 0);
  });
  await check('an inactive recipient gets a durable skipped outcome, not a pending send', async () => {
    const gone = await pendingApproval({ recipient: ids.leaver, staleHours: 30 });
    const swept = await runReminderSweep(app, now);
    assert.deepEqual([swept.enqueued, swept.skipped_ineligible], [1, 1]);
    const row = (await outbox()).find(r => r.exception_row_id === gone);
    const delivery = await createNotificationDeliveryDb(app).listDeliveryEvents(row.notification_id);
    assert.deepEqual(delivery.map(d => [d.delivery_state_alias, d.last_error]), [['queued', null], ['skipped', 'recipient_ineligible']]);
  });
  await check('no attempt can claim a delivery: only a first skipped attempt is a legal move under the app role', async () => {
    const attempt = (id, state, n, sent) => app.query(`INSERT INTO reminder_notification_attempt(notification_id,state_code,attempt_number,error_code,provider_channel,provider_ts)
      VALUES($1,$2,$3,$4,$5,$6)`, [id, state, n, sent ? null : 'recipient_ineligible', sent ? 'D1' : null, sent ? '1' : null]);
    const rows = await outbox(), closed = (await owner.query('SELECT notification_id FROM reminder_notification_attempt LIMIT 1')).rows[0].notification_id;
    const queued = rows.find(r => r.exception_row_id === approval && r.rung === 2).notification_id, control = rows.find(r => r.exception_row_id === approval && r.rung === 1).notification_id;
    await attempt(control, 90, 1, false); // positive control: the one legal move is accepted for the app role
    await assert.rejects(() => attempt(queued, 20, 1, true), /no reminder sender exists/);
    await assert.rejects(() => attempt(queued, 40, 1, false), /no reminder sender exists/);
    await assert.rejects(() => attempt(closed, 20, 2, true), /no reminder sender exists/);
    await assert.rejects(() => attempt(closed, 90, 1, false), /is already closed/);
    assert.equal((await owner.query('SELECT count(*)::int n FROM delivery_event d JOIN reminder_notification_outbox o USING(notification_id) WHERE d.delivery_state_code=20 OR d.sent_at IS NOT NULL')).rows[0].n, 0,
      'no reminder has a sent delivery row');
  });
  await check('an overdue loan issued through the real custody service reminds its holder from the day after return-by', async () => {
    const site = randomUUID(), asset_id = randomUUID(), it = { kind: 'human', person_id: ids.it }, custody = createCustodyPortalDb(app);
    await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `Synthetic reminder site ${suffix}`, 'Bengaluru']);
    await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)',
      [asset_id, `C64${randomUUID().replaceAll('-', '').toUpperCase()}`]);
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id, from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 20,
      custodian_person_id: null, custodian_location_id: site, actor_kind_code: 10, actor_id: ids.it, origin_system_code: 10, movement_kind_code: 30,
      event_at: new Date(Date.now() - 120_000), attribute_delta: null }));
    const next = async () => (await readCustodyAsset(custody, it, asset_id)).expected_movement_id;
    await executeCustodyCommand(custody, it, { asset_id, operation: 'inspection_record', idempotency_key: randomUUID(), expected_movement_id: await next(),
      observed_at: new Date().toISOString(), evidence_ref: 'Synthetic inspection', inspection_grade: 'A', inspection_note: 'Synthetic boot and ports inspected' });
    await executeCustodyCommand(custody, it, { asset_id, operation: 'loaner_pool_entry', idempotency_key: randomUUID(), expected_movement_id: await next(),
      observed_at: new Date().toISOString(), evidence_ref: 'Synthetic loaner pool entry', ready_for_loan: true, recovered_machine: true });
    const loan = await executeCustodyCommand(custody, it, { asset_id, operation: 'loan_issue', idempotency_key: randomUUID(), expected_movement_id: await next(),
      observed_at: new Date().toISOString(), evidence_ref: 'Synthetic loan issue', borrower_person_id: ids.holder, loan_reason: 'Synthetic repair cover',
      basis_return_on: indiaDateFromInstant(new Date(Date.now() + hours(24 * 30)).toISOString()) });
    const returnBy = (await owner.query('SELECT loaner_return_by::text AS due FROM movement WHERE movement_id=$1', [loan.movement_id])).rows[0].due;
    assert.match(returnBy, /^\d{4}-\d{2}-\d{2}$/, 'loan issue must bind the published return-by');
    const dueFrom = Date.parse(`${returnBy}T00:00:00+05:30`) + hours(24);
    await runReminderSweep(app, new Date(dueFrom - 1000));
    assert.equal((await outbox()).filter(r => r.exception_type_code === 808).length, 0, 'not overdue on its return-by day');
    await runReminderSweep(app, new Date(dueFrom + hours(25)));
    const rows = (await outbox()).filter(r => r.exception_type_code === 808);
    assert.deepEqual(rows.map(r => [r.exception_row_id, r.rung, r.recipient_person_id, r.asset_id, r.request_id]), [[loan.movement_id, 2, ids.holder, asset_id, null]]);
    const delivery = await createNotificationDeliveryDb(app).listDeliveryEvents(rows[0].notification_id);
    // prd.md § 4 surface table: loaner due-date reminders ride the "DM to the requester" surface (destination_type 20); the recipient is the holder.
    assert.deepEqual(delivery.map(d => [d.delivery_state_alias, d.destination_type_code]), [['queued', 20]]);
  });
  await check('R18 reads open-queue ageing from the same source facts for a report reader only', async () => {
    // The report portal sets its isolation level first, so the role is set without a preceding SELECT.
    const reportDb = { ...pool, transaction: work => pool.transaction(async tx => { await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'"); return work(tx); }) };
    const reports = createReportPortal({ db: reportDb, bindEngine: createReportEngineTx }), today = indiaDateFromInstant(new Date().toISOString());
    const request = { report_code: 'R18', as_of: today, dimensions: [] };
    const run = await reports.run(request, ids.it);
    const figure = name => run.figures.find(f => JSON.parse(f.key)[0] === name);
    assert.ok(figure('Approval overdue').count >= 7, 'every approval pending past one cadence is an open row');
    assert.ok(figure('Approval overdue').metric.unit === 'seconds' && figure('Approval overdue').metric.value >= 26 * 3600, 'the 50-hour approval has been overdue for at least 26 hours');
    assert.equal(figure('Overdue loaners'), undefined, 'the synthetic loan is not overdue today');
    const drill = await reports.drilldown({ ...request, figure_key: figure('Approval overdue').key }, ids.it);
    assert.ok(drill.evidence_rows.some(row => row.id === approval && row.fields.reminder_steps_enqueued >= 2));
    assert.ok(!drill.evidence_rows.some(row => row.id === notYetDue), 'an approval pending two hours under a 24-hour cadence is not overdue');
    assert.ok(!JSON.stringify(run).includes(ids.approver), 'no person identifier leaves the ageing report');
    assert.deepEqual((await reports.run({ ...request, dimensions: [{ dimension: 'city', value: 'Nowhere' }] }, ids.it)).figures, []);
    assert.equal((await reports.run({ ...request, dimensions: [{ dimension: 'city', value: 'Bengaluru' }] }, ids.it)).figures[0].count, figure('Approval overdue').count, 'the city filter keeps matching rows');
    await assert.rejects(() => reports.run(request, ids.requester), /ReportAccessRefusedError/);
  });
  await check('an unpublished cadence refuses by name and writes nothing', async () => {
    await pendingApproval({ staleHours: 30 });
    const before = (await outbox()).length;
    await publish({ 'reminder.escalation_hours': null }, 'Synthetic withdrawal of cadence for disposable refusal proof');
    await assert.rejects(() => runReminderSweep(app), /reminder\.escalation_hours is not published/);
    assert.equal((await outbox()).length, before);
    await publish({ 'reminder.escalation_hours': 24 }, 'Synthetic cadence restored for disposable acceptance');
    assert.ok((await runReminderSweep(app)).enqueued >= 1, 'restored cadence enqueues the waiting approval');
  });
  await check('a stale people feed pauses derivation', async () => {
    await pendingApproval({ staleHours: 30 });
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    const before = (await outbox()).length;
    await assert.rejects(() => runReminderSweep(app), /People feed is stale/);
    assert.equal((await outbox()).length, before);
    await fresh();
    assert.equal((await runReminderSweep(app)).enqueued, 1);
  });
  await check('Slack receipts claim an event id once under concurrency and keep only the body hash', async () => {
    const event = `trigger-${suffix}`, raw = `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', trigger_id: event, note: 'never stored' }))}`;
    const stores = [createSlackInteractionStore(app, raw), createSlackInteractionStore(app, raw)];
    assert.deepEqual((await Promise.all(stores.map(store => store.hasSeenEventId(event)))).sort(), [false, true]);
    await stores.find(store => store.repeated()).recordRawPayload(event, raw, true);
    await stores.find(store => !store.repeated()).recordRawPayload(event, raw, true);
    await createSlackInteractionStore(app, 'forged').recordRawPayload(randomUUID(), 'forged', false);
    const rows = (await owner.query('SELECT * FROM slack_interaction_receipt ORDER BY receipt_id')).rows;
    assert.deepEqual(rows.map(r => [r.verified, r.duplicate]), [[true, false], [true, true]], 'unsigned traffic writes no row');
    await assert.rejects(() => app.query("INSERT INTO slack_interaction_receipt(event_id,body_sha256,verified) VALUES('forged',repeat('0',64),false)"), /slack_interaction_receipt_verified_check/);
    assert.ok(rows.every(r => /^[0-9a-f]{64}$/.test(r.body_sha256)) && !JSON.stringify(rows).includes('never stored'));
  });
  await check('all three tables are append-only for the app role and for the owner', async () => {
    const [row] = await outbox();
    assert.equal((await app.query('SELECT count(*)::int n FROM reminder_notification_outbox WHERE notification_id=$1', [row.notification_id])).rows[0].n, 1, 'app role reads what it may not change');
    for (const [table, key] of [['reminder_notification_outbox', 'notification_id'], ['reminder_notification_attempt', 'attempt_id'], ['slack_interaction_receipt', 'receipt_id']]) {
      assert.ok((await owner.query(`SELECT count(*)::int n FROM ${table}`)).rows[0].n >= 1, `${table} has a row to protect`);
      await assert.rejects(() => app.query(`UPDATE ${table} SET ${key}=${key}`), /permission denied/);
      await assert.rejects(() => app.query(`DELETE FROM ${table}`), /permission denied/);
      await assert.rejects(() => owner.query(`UPDATE ${table} SET ${key}=${key}`), /is append-only/);
      await assert.rejects(() => owner.query(`DELETE FROM ${table}`), /is append-only/);
    }
    await assert.rejects(() => app.query(`INSERT INTO reminder_notification_outbox(exception_row_id,exception_type_code,rung,reminder_day,first_due_at,pending_since,recipient_person_id,request_id,policy_version_id,escalation_hours)
      SELECT exception_row_id,801,rung,reminder_day+1,first_due_at+interval '1 day',pending_since,recipient_person_id,request_id,policy_version_id,escalation_hours FROM reminder_notification_outbox WHERE notification_id=$1`, [row.notification_id]),
    /duplicate key value violates unique constraint "reminder_notification_outbox_exception_row_id_pending_since/);
  });
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'Reminder and escalation enqueue and Slack receipts through actual itam_app PostgreSQL; no message sent',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([owner.end(), pool.end()]);
}
