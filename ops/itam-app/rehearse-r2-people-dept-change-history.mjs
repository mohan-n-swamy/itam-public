// Disposable PostgreSQL only: two synthetic hrms snapshots, the dept_change spine and departmentAsAt under itam_app.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createhrmsRuntime, createhrmsDeadman } from '../../dist/jobs/hrms-runtime.js';
import { hrms_RAW_FIELDS } from '../../dist/services/hrms-validation.js';
import { departmentAsAt } from '../../dist/services/people-read.js';
import { createDepartmentHistoryDb } from '../../dist/db/adapters/spine-adapters.js';
import { createExitRecovery } from '../../dist/services/exit-recovery.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_dept_change_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
// The sync runtime owns its session, lock and BEGIN. Every session it checks out is the app role before its first statement.
const syncPool = new pg.Pool({ connectionString: url.href, max: 2 });
const appPool = { connect: async () => {
 const client = await syncPool.connect();
 await client.query('SET ROLE itam_app');
 assert.equal((await client.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 // Destroyed on release: the session role never returns to the pool.
 return { query: (text, params) => client.query(text, params), release: () => client.release(true) };
} };
const stateDirectory = await mkdtemp(join(tmpdir(), 'itam-dept-change-'));
await writeFile(join(stateDirectory, 'hrms-sync-monitor-registered'), 'itam-hrms-monitor.timer\n');
const key = randomUUID().slice(0, 8), mover = `dept-mover-${key}`, stayer = `dept-stayer-${key}`, history = `dept-history-${key}`;
const departments = { [mover]: 'Synthetic Engineering', [stayer]: 'Synthetic Finance' };
const blank = Object.fromEntries(hrms_RAW_FIELDS.map(field => [field, null]));
// People the gate template already holds stay in every snapshot unchanged, so the sync never reads them as absent.
let carried = [];
const snapshot = () => [...carried, ...[mover, stayer].map(id => ({ ...blank, employee_id: id, first_name: 'Synthetic',
 company_email_id: `${id}@example.invalid`, employee_status: 'Active', date_of_joining: '01-Jan-2026', departments_hierarchy: departments[id] }))];
const runtime = createhrmsRuntime(appPool, createhrmsDeadman(stateDirectory), { fetchEmployeeMasterSnapshot: async () => snapshot() });
const personId = async id => (await owner.query('SELECT person_id FROM people_employee WHERE hrms_employee_id=$1', [id])).rows[0].person_id;
const events = async person => (await owner.query(`SELECT event_id::text AS event_id, payload FROM people_movement_event
 WHERE person_id=$1 AND event_type='dept_change' ORDER BY detected_at, event_id`, [person])).rows;
const asAt = (person, date) => db.transaction(q => departmentAsAt(person, date, createDepartmentHistoryDb(q)));
const images = async person => (await owner.query(`SELECT event_id::text AS event_id FROM audit_event WHERE entity_type_code=10 AND entity_id=$1
 AND action_code=100 ORDER BY event_at, recorded_at, event_id`, [person])).rows.map(row => row.event_id);
const day = async offset => (await owner.query("SELECT ((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date + $1::int)::text AS day", [offset])).rows[0].day;
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
try {
 await owner.connect();
 // Two joiners must stay inside BREAKER_JUMP_RATIO 1.5: the prior population is padded, the breaker is not bypassed.
 for (let n = 0; n < 6; n++) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status) VALUES($1,$1,'Synthetic','active')`, [`dept-filler-${key}-${n}`]);
 const existing = (await owner.query('SELECT * FROM people_employee')).rows;
 assert.ok(existing.length > 0 && existing.every(row => row.status === 'active' && row.date_of_joining === null && row.date_of_exit === null),
  'Template people must be active and undated to be carried unchanged');
 carried = existing.map(row => ({ ...blank, employee_id: row.hrms_employee_id, first_name: row.first_name, last_name: row.last_name,
  company_email_id: row.company_email, employee_status: 'Active', departments_hierarchy: row.departments_hierarchy, 'sub-function': row.sub_function,
  designation: row.designation, office_city: row.office_city, office_state: row.office_state, direct_manager_employee_id: row.manager_hrms_id,
  l2_manager_employee_id: row.l2_manager_employee_id, hod_employee_id: row.hod_employee_id }));
 let moverId, stayerId;
 await check('first snapshot records two joiners and their sync images without any dept_change', async () => {
  await runtime.run();
  moverId = await personId(mover); stayerId = await personId(stayer);
  assert.deepEqual((await owner.query('SELECT event_type, count(*)::int n FROM people_movement_event GROUP BY 1')).rows, [{ event_type: 'joiner', n: 2 }]);
  assert.deepEqual(await asAt(moverId, await day(0)), { person_id: moverId, india_date: await day(0), kind: 'recorded',
   date_basis: 'detected_at', department: 'Synthetic Engineering', basis: 'sync_image', source_event_id: (await images(moverId))[0] });
 });
 await check('second snapshot with a changed department emits one dept_change {from,to} stamped at the sync instant', async () => {
  departments[mover] = 'Synthetic Platform';
  await runtime.run();
  const rows = await events(moverId);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].payload, { from: 'Synthetic Engineering', to: 'Synthetic Platform', date_basis: 'detected_at' });
  assert.deepEqual(await events(stayerId), []);
  assert.equal((await owner.query('SELECT departments_hierarchy d FROM people_employee WHERE person_id=$1', [moverId])).rows[0].d, 'Synthetic Platform');
  // Both columns were written from one JS instant; the comparison stays inside SQL.
  assert.equal((await owner.query(`SELECT count(*)::int n FROM people_movement_event e JOIN sync_state s ON s.source='hrms.employee_master'
   WHERE e.event_id=$1 AND e.detected_at=s.last_synced_at`, [rows[0].event_id])).rows[0].n, 1);
 });
 await check('repeating the same snapshot emits nothing; a later move back appends a second event', async () => {
  await runtime.run();
  assert.equal((await events(moverId)).length, 1);
  departments[mover] = 'Synthetic Engineering';
  await runtime.run();
  const rows = await events(moverId);
  assert.deepEqual(rows.map(row => row.payload.to), ['Synthetic Platform', 'Synthetic Engineering']);
  assert.deepEqual(await asAt(moverId, await day(0)), { person_id: moverId, india_date: await day(0), kind: 'recorded',
   date_basis: 'detected_at', department: 'Synthetic Engineering', basis: 'dept_change_to', source_event_id: rows[1].event_id });
 });
 await check('outside the recorded window the answer is an omission, never the current department', async () => {
  assert.equal((await asAt(moverId, await day(0))).kind, 'recorded');
  assert.deepEqual(await asAt(moverId, await day(-1)), { person_id: moverId, india_date: await day(-1), kind: 'omitted', reason: 'before_first_recorded_snapshot' });
  assert.deepEqual(await asAt(moverId, await day(1)), { person_id: moverId, india_date: await day(1), kind: 'omitted', reason: 'after_last_recorded_snapshot' });
  assert.equal(await asAt(`absent-${key}`, await day(0)), null);
 });
 await check('dated history resolves by India calendar date, the detection date inclusive', async () => {
  // Owner-seeded fixture: a first sync image ten days ago and two moves detected at 00:10 IST, which is the previous UTC day.
  const firstImage = randomUUID(), ids = [randomUUID(), randomUUID()];
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,departments_hierarchy) VALUES($1,$1,'Synthetic','active','Synthetic C')`, [history]);
  await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
   VALUES($1,20,NULL,10,100,10,$2,clock_timestamp()-interval '10 days',clock_timestamp(),NULL,'{"after":{"departments_hierarchy":"Synthetic A"}}')`, [firstImage, history]);
  for (const [index, [offset, from, to]] of [[-6, 'Synthetic A', 'Synthetic B'], [-3, 'Synthetic B', 'Synthetic C']].entries())
   await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'dept_change',
    jsonb_build_object('from',$3::text,'to',$4::text,'date_basis','detected_at'),
    (((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date + $5::int)::timestamp + time '00:10') AT TIME ZONE 'Asia/Kolkata')`, [ids[index], history, from, to, offset]);
  const expected = [[-11, null], [-10, 'Synthetic A'], [-7, 'Synthetic A'], [-6, 'Synthetic B'], [-4, 'Synthetic B'], [-3, 'Synthetic C'], [0, 'Synthetic C']];
  for (const [offset, department] of expected) {
   const result = await asAt(history, await day(offset));
   if (department === null) assert.deepEqual([result.kind, result.reason], ['omitted', 'before_first_recorded_snapshot'], `day ${offset}`);
   else assert.deepEqual([result.kind, result.department], ['recorded', department], `day ${offset}`);
  }
  assert.deepEqual([(await asAt(history, await day(-7))).basis, (await asAt(history, await day(-7))).source_event_id], ['sync_image', firstImage]);
 });
 await check('a move made before dept_change recording began is answered from its sync images, never the current row or a later from', async () => {
  // Owner-seeded: images A (-10 days) then A->B (-8 days) with NO dept_change, as every pre-deploy production sync left them.
  // The current row is D and the only event, detected at -2 days, is C->D: both old fallbacks would answer wrongly.
  const pre = `dept-prerecording-${key}`, image = [randomUUID(), randomUUID()], later = randomUUID();
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,departments_hierarchy) VALUES($1,$1,'Synthetic','active','Synthetic D')`, [pre]);
  for (const [index, [offset, delta]] of [[-10, { after: { departments_hierarchy: 'Synthetic A' } }],
   [-8, { before: { departments_hierarchy: 'Synthetic A' }, after: { departments_hierarchy: 'Synthetic B' } }]].entries())
   await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
    VALUES($1,20,NULL,10,100,10,$2,(((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date + $3::int)::timestamp + time '00:10') AT TIME ZONE 'Asia/Kolkata',clock_timestamp(),NULL,$4::jsonb)`,
    [image[index], pre, offset, JSON.stringify(delta)]);
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'dept_change',
   '{"from":"Synthetic C","to":"Synthetic D","date_basis":"detected_at"}', (((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date - 2)::timestamp + time '00:10') AT TIME ZONE 'Asia/Kolkata')`, [later, pre]);
  const answer = async offset => { const r = await asAt(pre, await day(offset)); return [r.kind, r.department ?? r.reason, r.basis ?? null, r.source_event_id ?? null]; };
  assert.deepEqual(await answer(-2), ['recorded', 'Synthetic D', 'dept_change_to', later]);
  assert.deepEqual(await answer(-10), ['recorded', 'Synthetic A', 'sync_image', image[0]]);
  assert.deepEqual(await answer(-9), ['recorded', 'Synthetic A', 'sync_image', image[0]]);
  assert.deepEqual(await answer(-8), ['recorded', 'Synthetic B', 'sync_image', image[1]]);
  assert.deepEqual(await answer(-3), ['recorded', 'Synthetic B', 'sync_image', image[1]]);
  assert.deepEqual(await answer(-11), ['omitted', 'before_first_recorded_snapshot', null, null]);
  // An image whose after carries no department key is an explicit omission, not a guess.
  const bare = `dept-bare-${key}`;
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,departments_hierarchy) VALUES($1,$1,'Synthetic','active','Synthetic D')`, [bare]);
  await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,request_id,delta)
   VALUES($1,20,NULL,10,100,10,$2,clock_timestamp()-interval '5 days',clock_timestamp(),NULL,'{"after":{"status":"active"}}')`, [randomUUID(), bare]);
  assert.deepEqual(await asAt(bare, await day(-1)), { person_id: bare, india_date: await day(-1), kind: 'omitted', reason: 'sync_image_without_department' });
 });
 await check('invalid date refuses at the boundary; the event spine is append-only for the app role', async () => {
  assert.equal((await asAt(moverId, await day(0))).kind, 'recorded');
  await assert.rejects(asAt(moverId, '2026-02-30'), /E4 time refusal/);
  await assert.rejects(asAt(moverId, '21-09-2026'), /E4 time refusal/);
  assert.equal((await events(moverId)).length, 2, 'the app role inserted these events');
  await assert.rejects(db.transaction(q => q.query("UPDATE people_movement_event SET payload='{}' WHERE person_id=$1", [moverId])), /permission denied/);
  await assert.rejects(db.transaction(q => q.query('DELETE FROM people_movement_event WHERE person_id=$1', [moverId])), /permission denied/);
  await assert.rejects(owner.query("UPDATE people_movement_event SET payload='{}' WHERE person_id=$1", [moverId]), /append.only/i);
 });
 await check('the existing consumer stamps dept_change ignored, moves no custody and leaves the history readable', async () => {
  const before = await asAt(moverId, await day(0)), movements = (await owner.query('SELECT count(*)::int n FROM movement')).rows[0].n;
  const run = await createExitRecovery(db).run({ apply: true });
  const moves = (await owner.query("SELECT event_id::text AS event_id FROM people_movement_event WHERE event_type='dept_change'")).rows.map(row => row.event_id);
  const consumed = run.events.filter(event => moves.includes(event.event_id));
  assert.equal(consumed.length, 5, 'two live moves, two dated, one after the pre-recording images');
  assert.ok(consumed.every(event => event.outcome === 'ignored' && event.assets.length === 0));
  assert.deepEqual((await owner.query(`SELECT DISTINCT o.outcome_code FROM people_event_outcome o JOIN people_movement_event e USING(event_id) WHERE e.event_type='dept_change'`)).rows, [{ outcome_code: 30 }]);
  assert.equal((await owner.query('SELECT count(*)::int n FROM movement')).rows[0].n, movements);
  assert.deepEqual(await asAt(moverId, await day(0)), before);
 });
 await check('a leaver is taken ahead of more same-sync dept_change events than the batch limit holds', async () => {
  // One sync instant: six dept_change rows plus one leaver whose UUID sorts last, so detected_at,event_id order alone would leave it out of five.
  const queue = `dept-queue-${key}`, leaver = 'ffffffff-ffff-4fff-bfff-ffffffffffff';
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,departments_hierarchy) VALUES($1,$1,'Synthetic','active','Synthetic Z')`, [queue]);
  const at = (await owner.query('SELECT clock_timestamp()::text AS at')).rows[0].at;
  for (let n = 0; n < 6; n++) await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at)
   VALUES($1,$2,'dept_change','{"from":"Synthetic Y","to":"Synthetic Z","date_basis":"detected_at"}',$3::timestamptz)`, [randomUUID(), queue, at]);
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'leaver','{"source":"absence"}',$3::timestamptz)`, [leaver, queue, at]);
  const unconsumed = async () => (await owner.query(`SELECT e.event_type, count(*)::int n FROM people_movement_event e WHERE e.person_id=$1
   AND NOT EXISTS(SELECT 1 FROM people_event_consumed c WHERE c.event_id=e.event_id) GROUP BY 1 ORDER BY 1`, [queue])).rows;
  assert.deepEqual(await unconsumed(), [{ event_type: 'dept_change', n: 6 }, { event_type: 'leaver', n: 1 }]);
  const run = await createExitRecovery(db).run({ apply: true, limit: 5 });
  assert.equal(run.events.length, 5);
  assert.equal(run.events[0].event_id, leaver, 'the leaver leads the batch');
  assert.deepEqual(await unconsumed(), [{ event_type: 'dept_change', n: 2 }]);
  assert.equal(run.remaining_unconsumed, 2);
 });
 assert.deepEqual(outbound, [], 'no path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); await syncPool.end(); await rm(stateDirectory, { recursive: true, force: true }); }
