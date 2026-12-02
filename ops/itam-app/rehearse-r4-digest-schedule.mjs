// Disposable PostgreSQL only: C76 digest runs rendered and recorded, never sent. Every person is synthetic.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createDigests } from '../../dist/services/digest.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r4_digest_schedule_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='20s'; SET LOCAL lock_timeout='20s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const digests = createDigests(db), failing = createDigests(db, { reader: () => ({ run: async () => { throw new Error('Synthetic reader failure'); } }) });
const key = randomUUID(), it = `digest-it-${key}`, finance = `digest-fin-${key}`, both = `digest-both-${key}`, sysadmin = `digest-sys-${key}`, plain = `digest-plain-${key}`;
const SERVICE = { kind: 'service', service_identity: 'digest-engine' };
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM digest_run) runs,(SELECT count(*)::int FROM digest_run WHERE outcome_code=6690) failures,
 (SELECT count(*)::int FROM audit_event WHERE action_code=710) audits`)).rows[0];
// The database's own reading of the current period; nothing here derives a key in JavaScript.
const period = async kind => (await owner.query(`SELECT to_char(clock_timestamp() AT TIME ZONE 'Asia/Kolkata',$1) AS p`, [kind === 10 ? 'IYYY-"W"IW' : 'YYYY-MM'])).rows[0].p;
// A raw insert under itam_app with a chosen audit event: the legal-move boundary, not the service, is what is exercised.
const rawInsert = (patch = {}, audit = [710, 710]) => db.transaction(async q => {
 const run = { run_id: randomUUID(), kind: 10, period: null, as_at: null, outcome: 6690, content: null, failure: 'Synthetic failure', ...patch };
 const event = await recordAuditEvent(createAuditDb(q), SERVICE, audit[0], audit[1], run.run_id, { after: { run_id: run.run_id } });
 await q.query(`INSERT INTO itam.digest_run(run_id,digest_kind_code,period_key,as_at,slice,outcome_code,content,failure_reason,audit_event_id,recorded_at)
  SELECT $1::uuid,$2::int,COALESCE($3::text,to_char(t AT TIME ZONE 'Asia/Kolkata',CASE $2::int WHEN 10 THEN 'IYYY-"W"IW' ELSE 'YYYY-MM' END)),t,'Synthetic slice',$4::int,$5::jsonb,$6::text,$7::uuid,clock_timestamp()
  FROM (SELECT COALESCE($8::timestamptz,clock_timestamp()) AS t) c`, [run.run_id, run.kind, run.period, run.outcome, run.content, run.failure, event, run.as_at]);
 return run.run_id;
});
try {
 await owner.connect();
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=66')).rows[0].n, 1, 'M66 must be applied by the ordered gate');
 for (const id of [it, finance, both, sysadmin, plain]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 for (const [id, role] of [[it, 10], [finance, 40], [both, 10], [both, 40], [sysadmin, 70]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [id, role]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 let weekly, monthly;
 await check('a failed build is a visible 6690 row with its own service audit event, and failures accumulate', async () => {
  const before = await counts(), first = await failing.run(20), second = await failing.run(20), after = await counts();
  assert.equal(first.outcome_code, 6690); assert.notEqual(first.run_id, second.run_id);
  assert.deepEqual([after.runs - before.runs, after.failures - before.failures, after.audits - before.audits], [2, 2, 2]);
  const row = (await owner.query('SELECT failure_reason,content,period_key FROM digest_run WHERE run_id=$1', [first.run_id])).rows[0];
  assert.equal(row.failure_reason, 'Synthetic reader failure'); assert.equal(row.content, null); assert.equal(row.period_key, await period(20));
 });
 await check('three concurrent weekly runs record one 6610 row under service identity 710, none sees a unique violation, and every missing reader is named', async () => {
  const before = await counts(), runs = await Promise.all([digests.run(10), digests.run(10), digests.run(10)]);
  assert.equal(new Set(runs.map(run => run.run_id)).size, 1); assert.equal(runs.filter(run => !run.replayed).length, 1);
  assert.deepEqual([(await counts()).runs - before.runs, (await counts()).audits - before.audits], [1, 1]);
  weekly = runs.find(run => !run.replayed);
  assert.equal(weekly.outcome_code, 6610); assert.equal(weekly.period_key, await period(10));
  assert.match(weekly.as_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/);
  const row = (await owner.query(`SELECT r.content,r.slice,e.actor_kind_code,e.service_identity_code,e.actor_person_id,
   r.period_key=to_char(r.as_at AT TIME ZONE 'Asia/Kolkata','IYYY-"W"IW') AS bound FROM digest_run r JOIN audit_event e ON e.event_id=r.audit_event_id WHERE r.run_id=$1`, [weekly.run_id])).rows[0];
  assert.deepEqual([row.actor_kind_code, row.service_identity_code, row.actor_person_id, row.bound], [20, 710, null, true]);
  assert.deepEqual(row.content.lines.map(line => line.field), ['breaching_queues_summary', 'loaners_out_by_city', 'exits_and_recoveries', 'sync_health_summary', 'deployable_stock_by_city', 'requests_stuck_awaiting_approver']);
  assert.match(row.content.lines[1].text, /^Omitted: No report reader returns loaners out by city/);
  assert.match(row.content.lines[3].text, /^Omitted: No report reader returns sync health/);
  assert.equal(row.content.rendered.length, 8); assert.match(row.content.rendered.at(-1), /^Slice: /);
  assert.ok(!JSON.stringify(row.content).includes('evidence_rows'));
 });
 await check('a monthly run after two failures renders; every role-gated money reader is an omission naming the missing reader identity, never a zero', async () => {
  monthly = await digests.run(20);
  assert.equal(monthly.outcome_code, 6610);
  const content = (await owner.query('SELECT content FROM digest_run WHERE run_id=$1', [monthly.run_id])).rows[0].content;
  for (const index of [3, 5]) assert.match(content.rendered[index], /demands a human role and the digest has no reader identity/);
  assert.match(content.rendered[4], /^4\. Orphan spend: Omitted: /);
  assert.ok(!/INR 0\.00/.test(content.rendered.join('\n')));
  assert.equal(content.lines.flatMap(line => line.reports).filter(report => ['R10', 'R16'].includes(report.report_code)).every(report => report.figures.length === 0), true);
 });
 await check('a re-run in a rendered period returns the recorded row and writes nothing', async () => {
  const before = await counts(), again = await digests.run(10), failed = await failing.run(10);
  assert.equal(again.run_id, weekly.run_id); assert.equal(again.replayed, true);
  assert.equal(failed.run_id, weekly.run_id, 'a rendered period is returned before any build, so the failing reader is never reached');
  assert.deepEqual(await counts(), before);
 });
 await check('the insert guard: a failure row is insertable in a rendered period; everything else illegal is refused by the database', async () => {
  const before = await counts();
  await rawInsert(); // positive control: same writer, same period that already holds a rendered row, legal 6690 with its 710/710 event
  assert.equal((await counts()).failures, before.failures + 1);
  await assert.rejects(rawInsert({}, [600, 600]), /DigestRunAuditBindingRequired/);
  await assert.rejects(rawInsert({ period: '2020-W01' }), /DigestPeriodMismatch/);
  await assert.rejects(rawInsert({ as_at: '2027-01-01T00:00:00+05:30', period: '2027-W01' }), /DigestPeriodMismatch/); // 1 Jan 2027 IST is ISO 2026-W53
  await rawInsert({ as_at: '2027-01-01T00:00:00+05:30', period: '2026-W53' });
  // An impossible period can never equal the database's reading of as_at, so the guard refuses it before the range CHECK is reached.
  await assert.rejects(rawInsert({ period: '2026-W99' }), /DigestPeriodMismatch/);
  await assert.rejects(rawInsert({ kind: 20, period: '2026-13' }), /DigestPeriodMismatch/);
  await assert.rejects(rawInsert({ outcome: 6610, content: '{}', failure: null }), /digest_run_once/);
  for (const outcome of [6620, 6630]) await assert.rejects(rawInsert({ outcome, content: '{}', failure: null }), /digest_run_outcome_code_check/);
  await assert.rejects(rawInsert({ outcome: 6690, failure: null }), /digest_run_check/);
  assert.equal((await counts()).runs, before.runs + 2);
 });
 await check('history is append-only: UPDATE DELETE and TRUNCATE are refused to the owner and denied to itam_app', async () => {
  assert.ok((await counts()).runs > 0);
  await assert.rejects(owner.query('UPDATE itam.digest_run SET slice=slice'), /append.only/i);
  await assert.rejects(owner.query('DELETE FROM itam.digest_run'), /append.only/i);
  await assert.rejects(owner.query('TRUNCATE itam.digest_run'), /append.only/i);
  for (const sql of ['UPDATE itam.digest_run SET slice=slice', 'DELETE FROM itam.digest_run', 'TRUNCATE itam.digest_run'])
   await assert.rejects(db.transaction(q => q.query(sql)), /permission denied/);
 });
 await check('history reads: IT and Sysadmin only; monthly content only to a money role; pages by cursor', async () => {
  const page = await digests.list(it, { limit: 2 });
  assert.equal(page.runs.length, 2); assert.equal(page.delivery_available, false); assert.ok(page.next_before);
  const next = await digests.list(it, { limit: 100, before: page.next_before });
  assert.equal(page.runs.length + next.runs.length, (await counts()).runs); assert.equal(next.next_before, null);
  assert.ok((await digests.read(weekly.run_id, it)).content.rendered.length);
  const withheld = await digests.read(monthly.run_id, it);
  assert.equal(withheld.content, null); assert.match(withheld.content_withheld_reason, /Finance, Leadership and Sysadmin/);
  for (const reader of [both, sysadmin]) assert.equal((await digests.read(monthly.run_id, reader)).content.rendered.length, 10);
  for (const refused of [finance, plain]) { await assert.rejects(digests.list(refused), /DigestAccessRefused/); await assert.rejects(digests.read(monthly.run_id, refused), /DigestAccessRefused/); }
  await assert.rejects(digests.read(randomUUID(), it), /DigestRunUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  await assert.rejects(digests.list(it), /DigestIdentityUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  assert.ok((await digests.list(it)).runs.length);
 });
 await check('the job: its own flag refuses and writes nothing; the request-notification flag changes nothing', async () => {
  const before = await counts();
  const job = env => spawnSync(process.execPath, ['dist/jobs/digest-run.js', '--kind', 'weekly'], { encoding: 'utf8', env: { PATH: process.env.PATH, DATABASE_URL: url.href, ...env } });
  const replay = job({ ITAM_REQUEST_NOTIFICATIONS_ENABLED: 'true' }); // positive control: the job runs, and the other feature's flag does not open a delivery state
  assert.equal(replay.status, 0, replay.stderr); assert.deepEqual([JSON.parse(replay.stdout).run_id, JSON.parse(replay.stdout).outcome_code], [weekly.run_id, 6610]);
  const refused = job({ ITAM_DIGEST_DELIVERY_ENABLED: 'true' });
  assert.notEqual(refused.status, 0); assert.match(refused.stderr, /no digest sender exists/);
  const unnamed = spawnSync(process.execPath, ['dist/jobs/digest-run.js'], { encoding: 'utf8', env: { PATH: process.env.PATH, DATABASE_URL: url.href } });
  assert.notEqual(unnamed.status, 0); assert.match(unnamed.stderr, /--kind weekly\|monthly/);
  assert.deepEqual(await counts(), before);
 });
 assert.deepEqual(outbound, [], 'no digest path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
