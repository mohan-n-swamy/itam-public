// Disposable PostgreSQL only: the reachability store's real SQL under itam_app, against a synthetic Slack member list.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { countSlackReachability, createReachabilityStore } from '../../dist/jobs/slack-reachability-runtime.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_slack_reachability_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 return work(q);
}) };
const store = createReachabilityStore(db), key = randomUUID(), token = 'xoxb-EXAMPLE-REDACTED-TOKEN';
const email = name => `reach-${name}-${key}@example.invalid`;
// Synthetic Slack: two pages. On Slack: in, mixed (upper-cased there), exited, tomorrow. Not on Slack: out, blank, pending.
const pages = [{ ok: true, members: [{ id: 'U1', profile: { email: email('in') } }, { id: 'U2', profile: { email: email('mixed').toUpperCase() } },
  { id: 'B1', is_bot: true, profile: { email: email('out') } }], response_metadata: { next_cursor: 'page-2' } },
 { ok: true, members: [{ id: 'U3', profile: { email: email('exited') } }, { id: 'U4', profile: { email: email('tomorrow') } },
  { id: 'U5', profile: { email: email('pending') } }], response_metadata: { next_cursor: '' } }];
let calls = [];
const slack = async (input, init) => { calls.push(String(input)); assert.equal(init.headers.Authorization, `Bearer ${token}`);
 return new Response(JSON.stringify(pages[calls.length - 1])); };
const run = () => { calls = []; return countSlackReachability(store, token, slack); };
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const person = (name, companyEmail, status, exit) => owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,date_of_exit)
 VALUES($1,$1,'Synthetic',$2,$3,'Bengaluru',(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date+$4::int)`, [`reach-${name}-${key}`, companyEmail, status, exit]);
const fresh = () => owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
 ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
try {
 await owner.connect();
 await fresh();
 const before = await run();
 assert.equal(before.outcome, 'counted');
 await person('in', email('in'), 'active', null);
 await person('mixed', ` ${email('mixed')} `, 'active', null);
 await person('out', email('out'), 'active', null);
 await person('blank', '  ', 'active', null);
 await person('tomorrow', email('tomorrow'), 'active', 1);
 await person('exited', email('exited'), 'active', -1);
 await person('pending', email('pending'), 'pending', null);
 await check('counts only active, unexited people, case- and space-insensitively, relative to the clone', async () => {
  const after = await run();
  assert.deepEqual(calls, ['https://slack.com/api/users.list?limit=200', 'https://slack.com/api/users.list?limit=200&cursor=page-2']);
  assert.deepEqual({ ...after, active_employees: after.active_employees - before.active_employees, active_without_email: after.active_without_email - before.active_without_email,
   unmatched_active: after.unmatched_active - before.unmatched_active, slack_not_active_employee: undefined },
  { outcome: 'counted', slack_pages: 2, slack_members: 5, slack_members_without_email: 0, active_employees: 5, active_without_email: 1,
   matched: before.matched + 3, unmatched_active: 2, slack_not_active_employee: undefined });
  // exited and pending are on Slack but are not active employees.
  assert.equal(after.slack_not_active_employee, 2);
  assert.doesNotMatch(JSON.stringify(after), /@|reach-|xoxb|U\d/);
 });
 await check('the store leaves its itam_app transaction read only', async () => {
  // Positive control: the same write succeeds under itam_app in a transaction the store has not touched.
  const write = q => q.query("UPDATE itam.sync_state SET status='ok' WHERE source='hrms.employee_master'");
  assert.equal((await db.transaction(async q => { await write(q); return (await q.query('SELECT current_user AS role')).rows[0]; })).role, 'itam_app');
  const writeAfter = { transaction: work => db.transaction(async q => { const emails = await work(q); assert.ok(Array.isArray(emails)); await write(q); }) };
  await assert.rejects(createReachabilityStore(writeAfter).activeEmails(), /read-only transaction/);
 });
 for (const [name, stale] of [['old', "last_synced_at=clock_timestamp()-interval '2 days'"], ['failed', "status='error'"], ['future', "last_synced_at=clock_timestamp()+interval '1 hour'"]])
  await check(`${name} employee feed refuses before any Slack call`, async () => {
   await fresh();
   assert.equal((await run()).outcome, 'counted');
   await owner.query(`UPDATE sync_state SET ${stale} WHERE source='hrms.employee_master'`);
   assert.deepEqual(await run(), { outcome: 'refused', reason: 'employee_feed_stale', slack_pages: 0, slack_error: null });
   assert.deepEqual(calls, []);
  });
 assert.deepEqual(outbound, [], 'no path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
