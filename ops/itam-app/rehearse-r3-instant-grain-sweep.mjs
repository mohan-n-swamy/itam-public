// Disposable PostgreSQL only. A JS Date keeps milliseconds; a timestamptz row keeps microseconds. Every fixture row here sits
// at T+<1ms where T is the exact millisecond-grain clock the code is handed, so the outcome never depends on timing.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createExitRecovery } from '../../dist/services/exit-recovery.js';
import { readDomainReport } from '../../dist/services/report-domain-readers.js';
import { createSqlSoftwareSession } from '../../dist/services/software-portal.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_instant_grain_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 // SET only: exit recovery's dry run sets its isolation level first, which PostgreSQL refuses after any query.
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 return work(q);
}) };
// What exit recovery sees when it reads the DB clock: the same instant after its JS Date round trip. Every other statement is real.
let clockReads = 0;
const clockAt = at => ({ ...db, transaction: work => db.transaction(q => work({ query: (sql, args) =>
 sql === 'SELECT clock_timestamp() AS at' ? (clockReads += 1, Promise.resolve({ rows: [{ at }] })) : q.query(sql, args) })) });
const suffix = randomUUID(), it = `grain-it-${suffix}`, results = []; let current = 'setup';
// GRAIN_SWEEP_ALL=1 runs every check past a failure: that is how the unfixed tree was shown to fail each one, not just the first.
const check = async (name, run) => { current = name; try { await run(); results.push({ name, result: 'PASS' }); }
 catch (error) { if (!process.env.GRAIN_SWEEP_ALL) throw error; results.push({ name, result: 'FAIL', error: error.message }); process.exitCode = 1; } };
const person = async (exited = false) => { const id = `grain-person-${randomUUID()}`;
 await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,date_of_exit)
  VALUES($1,$1,'Synthetic',$2,CASE WHEN $3 THEN (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 END)`, [id, exited ? 'exited' : 'active', exited]); return id; };
// offset is microseconds from T; the row is addressed by its id, never by this instant.
const signal = async (holder, kind, T, offset) => { const id = randomUUID();
 await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at)
  SELECT $1,$2,$3,jsonb_build_object('source','hrms','date_of_exit',date_of_exit::text),$4::timestamptz+make_interval(secs=>$5::numeric/1000000)
  FROM people_employee WHERE person_id=$2`, [id, holder, kind, T, offset]); return id; };
const report = (code, now, dimensions = []) => db.transaction(q => readDomainReport(q, { report_code: code, requested_by_person_id: it, as_of: indiaDateFromInstant(now.toISOString()),
 require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true, prohibit_fleet_total: true,
 slice: { slice: { saved_slice_id: 'inline', owner_person_id: it, name: 'Inline', created_at: now }, dimensions: dimensions.map(d => ({ saved_slice_id: 'inline', ...d })) } }, now));
const evidenceIds = out => new Set([...out.members.values()].flat().map(row => row.id));
try {
 await owner.connect();
 // T is already millisecond grain, so the JS Date holds it exactly; by the first service call the real clock is past T+999µs.
 assert.equal((await db.transaction(q => q.query('SELECT current_user AS role'))).rows[0].role, 'itam_app');
 const T = (await owner.query("SELECT date_trunc('milliseconds',clock_timestamp()) AS t")).rows[0].t;
 await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status) VALUES($1,$1,'IT','active')`, [it]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [it]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);

 await check('R26 audit extract as of now keeps an event written in the same millisecond as the read', async () => {
  const before = randomUUID(), same = randomUUID(), next = randomUUID();
  for (const [id, offset] of [[before, -1000], [same, 500], [next, 1000]]) await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,
   service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,delta) SELECT $1::uuid,20,NULL,10,560,560,($1::uuid)::text,at,at,'{"after":{}}'::jsonb
   FROM (SELECT $2::timestamptz+make_interval(secs=>$3::numeric/1000000) AS at) x`, [id, T, offset]);
  const seen = evidenceIds(await report('R26', T));
  assert.ok(seen.has(before), 'positive control: an event one millisecond before the read is in the extract');
  assert.ok(seen.has(same), 'an event 500 microseconds into the read millisecond is not in the future');
  assert.ok(!seen.has(next), 'an event in the next millisecond stays out');
 });

 await check('R24 wipe evidence as of now keeps an event written in the same millisecond', async () => {
  const asset = randomUUID(), before = randomUUID(), same = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1::uuid,($1::uuid)::text,10,true,false,true)`, [asset]);
  for (const [id, offset] of [[before, -1000], [same, 500]]) await owner.query(`INSERT INTO wipe_disposal_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at)
   SELECT $1,$2,20,10,$3,at,at FROM (SELECT $4::timestamptz+make_interval(secs=>$5::numeric/1000000) AS at) x`, [id, asset, it, T, offset]);
  const seen = evidenceIds(await report('R24', T));
  assert.ok(seen.has(before), 'positive control: the earlier wipe event is evidence');
  assert.ok(seen.has(same), 'the same-millisecond wipe event is evidence');
 });

 await check('R31 ladder verdict as of now keeps an evaluation written in the same millisecond', async () => {
  const requester = await person(), before = randomUUID(), same = randomUUID();
  for (const [id, offset] of [[before, -1000], [same, 500]]) {
   await owner.query(`INSERT INTO request(request_id,idempotency_key,requester_employee_id,trigger_code,created_at) VALUES($1,$2,$3,50,$4::timestamptz-interval '1 hour')`, [id, randomUUID(), requester, T]);
   await owner.query(`INSERT INTO request_fulfilment_rung(request_id,evaluated_at,rung,outcome,refusal_reason) VALUES($1,$2::timestamptz+make_interval(secs=>$3::numeric/1000000),0,'selected',NULL)`, [id, T, offset]);
  }
  const seen = evidenceIds(await report('R31', T));
  assert.ok(seen.has(before), 'positive control: the earlier evaluation is a verdict');
  assert.ok(seen.has(same), 'the same-millisecond evaluation is a verdict');
 });

 await check('a licence term held at microsecond grain is not a later term than itself', async () => {
  const product = `grain-product-${suffix}`, insert = (offset) => owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,term_end,renewal_type_code,
   auto_renew,notice_period_days,seats_contracted,valid_from,event_at,recorded_at) SELECT $1,$2,'2000-01-01','2999-12-31',10,false,0,1,at,at,at
   FROM (SELECT $3::timestamptz+make_interval(secs=>$4::numeric/1000000) AS at) x`, [randomUUID(), product, T, offset]);
  await insert(500);
  const later = () => db.transaction(async q => { const session = createSqlSoftwareSession(q, T), term = await session.getTerm(product); return session.hasLaterTerm(product, term.valid_from); });
  // Read through getTerm, exactly as assignment does: valid_from reaches hasLaterTerm as millisecond ISO text.
  const first = await db.transaction(q => createSqlSoftwareSession(q, T).getTerm(product));
  assert.equal(await db.transaction(q => createSqlSoftwareSession(q, T).hasLaterTerm(product, first.valid_from)), false, 'the only term does not outrank itself');
  await insert(2000);
  assert.equal(await db.transaction(q => createSqlSoftwareSession(q, T).hasLaterTerm(product, first.valid_from)), true, 'positive control: a term two milliseconds later is later');
  assert.equal(await later(), false, 'the newest term has nothing after it');
 });

 await check('a joiner signal microseconds before the leaver signal is not a rejoin', async () => {
  const rejoined = await person(true), rl = await signal(rejoined, 'leaver', T, 500); await signal(rejoined, 'joiner', T, 900);
  assert.equal((await createExitRecovery(db).run({ event_id: rl })).events[0].outcome, 'human_proposal_rejoined', 'positive control: a joiner after the leaver blocks recovery');
  const left = await person(true); await signal(left, 'joiner', T, 200); const ll = await signal(left, 'leaver', T, 500);
  assert.equal((await createExitRecovery(db).run({ event_id: ll })).events[0].outcome, 'verified_exit');
 });

 await check('a hrms mapping opened in the same millisecond as the recovery clock still closes', async () => {
  const mapping = async (offset) => { const p = await person();
   await owner.query(`INSERT INTO external_identity(person_id,system_code,external_id,valid_from) VALUES($1,10,$2,$3::timestamptz+make_interval(secs=>$4::numeric/1000000))`, [p, `old-${p}`, T, offset]);
   await createExitRecovery(clockAt(T)).run({ apply: true, event_id: await signal(p, 'joiner', T, -1000000) });
   return (await owner.query(`SELECT external_id,valid_to IS NOT NULL AS closed,valid_to=$2::timestamptz AS at_clock,valid_to>=valid_from AS ordered,
     valid_from=lag(valid_to) OVER (ORDER BY valid_from) AS opens_at_close
    FROM external_identity WHERE person_id=$1 AND system_code=10 ORDER BY valid_from`, [p, T])).rows.map(row => ({ ...row, external_id: row.external_id === p ? 'new' : 'old' })); };
  assert.deepEqual(await mapping(-1000000), [{ external_id: 'old', closed: true, at_clock: true, ordered: true, opens_at_close: null }, { external_id: 'new', closed: false, at_clock: null, ordered: null, opens_at_close: true }],
   'positive control: an older mapping closes at the recovery clock');
  const same = await mapping(500);
  assert.equal(clockReads, 2, 'exit recovery read its clock through the rehearsal both times; otherwise this check depends on timing');
  // Rows arrive ORDER BY valid_from and are not re-sorted: the successor must follow its predecessor and open at the microsecond it closed.
  assert.deepEqual(same.map(row => [row.external_id, row.closed, row.ordered, row.opens_at_close]), [['old', true, true, null], ['new', false, null, true]],
   'never closed before it opened, never left open, and the new mapping never opens before the old one closes');
  // The close-only trigger is what the old write tripped; it must still refuse a close that really precedes the opening.
  const p = await person(); await owner.query(`INSERT INTO external_identity(person_id,system_code,external_id,valid_from) VALUES($1,10,'guard',$2)`, [p, T]);
  await assert.rejects(() => db.transaction(q => q.query(`UPDATE itam.external_identity SET valid_to=valid_from-interval '1 microsecond' WHERE person_id=$1`, [p])), /closed once and never reopened/);
 });

 console.log(JSON.stringify({ result: process.exitCode ? 'FAIL' : 'PASS', checks: results.length, results }, null, 2));
} catch (error) {
 console.error(JSON.stringify({ result: 'FAIL', stage: current, checks: results.length, error: error.message, code: error.code }, null, 2)); process.exitCode = 1;
} finally { await owner.end(); await pool.end(); }
