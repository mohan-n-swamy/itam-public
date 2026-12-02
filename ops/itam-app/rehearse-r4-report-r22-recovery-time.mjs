// R22 recovery performance on exit through the real report portal and HTTP routes under itam_app on a disposable local
// PostgreSQL clone only. The 120->180 movements and the seat proposals are written by the real exit-recovery run under
// the M45/M60 guards; the 180->190 receipts go through the real movement function. The seat_reclaimed and reversal rows
// are synthetic owner-role inserts dated by the database clock. No provider is called and nothing here is a business fact.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { indiaToday, indiaDateFromInstant } from '../../dist/shared/india-time.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { RECOVERY_SOURCE } from '../../dist/services/report-recovery-readers.js';
import { registerReportRoutes } from '../../dist/http/routes/report-routes.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createExitRecovery, SEAT_PROPOSAL_DIAL } from '../../dist/services/exit-recovery.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r4_report_r22_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const readOnly = [];
// SET only: the exit run and the portal set their isolation level first, which PostgreSQL refuses after any query.
const asApp = tx => tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
const writer = { ...pool, query: (sql, params) => pool.transaction(async tx => { await asApp(tx); return tx.query(sql, params); }),
  transaction: work => pool.transaction(async tx => { await asApp(tx); return work(tx); }) };
const reader = { ...pool, transaction: work => pool.transaction(async tx => {
  await asApp(tx);
  const out = await work(tx);
  readOnly.push((await tx.query('SHOW transaction_read_only')).rows[0].transaction_read_only);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return out;
}) };
const suffix = randomUUID();
const people = Object.fromEntries(['it', 'finance', 'admin', 'employee'].map(name => [name, `r22-${name}-${suffix}`]));
const LAB = `R22 Lab ${suffix}`, OPS = `R22 Ops ${suffix}`, CITY = `R22 City ${suffix}`, location = randomUUID();
const today = indiaToday();
const day = offset => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
const results = [];
let stage = 'setup', head = null;
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };
const one = async (sql, params) => (await owner.query(sql, params)).rows[0];

const portal = createReportPortal({ db: reader, bindEngine: createReportEngineTx });
const exits = createExitRecovery(writer), policy = createPolicyPublication(writer);
const app = Fastify();
registerReportRoutes(app, { reports: portal, resolvePerson: async request => {
  const who = request.headers['x-r22-fixture'];
  if (typeof who !== 'string' || !people[who]) throw new Error('Synthetic session absent');
  return people[who];
} });
const post = async (path, who, payload, status = 200) => {
  const response = await app.inject({ method: 'POST', url: path, headers: { 'x-r22-fixture': who }, payload });
  assert.equal(response.statusCode, status, response.body);
  // A body refused by the route's own schema never reaches the handler that sets the header; that 400 carries no report data.
  if (status !== 400) assert.equal(response.headers['cache-control'], 'no-store');
  return path.endsWith('.csv') && status === 200 ? response.body : response.json();
};
const slice = [{ dimension: 'city', value: CITY }];
const figure = (result, ...wanted) => result.figures.find(f => JSON.stringify(JSON.parse(f.key)) === JSON.stringify(wanted));
const refused = name => error => { assert.equal(error.name, name); assert.equal(error.statusCode, 403); return true; };

async function leaverPerson(department) {
  const id = `r22-leaver-${randomUUID()}`;
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,status,departments_hierarchy,office_city) VALUES($1,$1,'Synthetic','active',$2,$3)`, [id, department, CITY]);
  return id;
}
async function asset(holder) {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)`, [id, id]);
  await writer.transaction(async tx => {
    const db = createMovementDb(tx), base = { asset_id: id, actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, event_at: new Date(), attribute_delta: null };
    await db.applyMovement({ ...base, from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location, movement_kind_code: 30 });
    await db.applyMovement({ ...base, from_state_code: 110, to_state_code: 120, action_code: 10, custodian_kind_code: 10, custodian_person_id: holder, custodian_location_id: null, movement_kind_code: 10 });
  });
  return id;
}
// A seat as the Software lane leaves it: one seat_assigned event and its current projection row.
async function seat(holder, days = 1) {
  const eventId = randomUUID(), product = `r22-product-${randomUUID()}`, vendorSeat = `seat-of-${product}`, at = `clock_timestamp()-interval '${Number(days)} days'`;
  await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,vendor_call_outcome,event_at,recorded_at,assignment_source_code)
    VALUES($1,10,$2,$3,$4,10,$5,10,'verified',${at},${at},20)`, [eventId, product, holder, vendorSeat, people.it]);
  await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id)
    VALUES($1,$2,$3,${at},20,1320,$4)`, [product, holder, vendorSeat, eventId]);
  return product;
}
async function verifiedExit(holder, days = 0) {
  await owner.query(`UPDATE people_employee SET status='exited',date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1`, [holder]);
  const id = randomUUID();
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) SELECT $1,$2,'leaver',
    jsonb_build_object('source','hrms','date_of_exit',date_of_exit::text),clock_timestamp()-make_interval(days=>$3::integer) FROM people_employee WHERE person_id=$2`, [id, holder, days]);
  await new Promise(resolve => setTimeout(resolve, 5)); // the run's clock is millisecond grain; the signal must predate it
  const result = await exits.run({ apply: true, event_id: id });
  assert.equal(result.events[0].outcome, 'verified_exit', JSON.stringify(result));
  return result.events[0];
}
// The custody-portal asset_return move: 180 -> 190 at a location, action 20, kind 10, by the IT operator.
const receive = (assetId, eventAt = new Date()) => writer.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: assetId, from_state_code: 180, to_state_code: 190, action_code: 20,
  custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location, actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 10, event_at: eventAt, attribute_delta: null }));
const reclaim = (product, person) => one(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,actor_kind_code,actor_id,origin_system_code,resulting_pool_position,event_at,recorded_at)
  VALUES($1,70,$2,$3,10,$4,10,1,clock_timestamp(),clock_timestamp()) RETURNING event_id::text`, [randomUUID(), product, person, people.it]).then(row => row.event_id);
// The database's own arithmetic over the same rows, so the report's seconds are checked against SQL and never against a JS Date.
const expectedDevice = ids => one(`SELECT round(avg(EXTRACT(EPOCH FROM back.event_at-m.event_at)))::float8 AS mean FROM movement m JOIN movement back ON back.asset_id=m.asset_id AND back.from_state_code=180 AND back.to_state_code=190
  WHERE m.action_code=570 AND m.asset_id=ANY($1::uuid[])`, [ids]).then(row => row.mean);

try {
  await owner.connect();
  assert.equal((await one('SELECT count(*)::int n FROM migration WHERE number IN (45,60,67)')).n, 3, 'Real M45, M60 and M67 required');
  for (const [name, role] of [['it', 10], ['finance', 40], ['admin', 70], ['employee', null]]) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city) VALUES($1,$1,'Synthetic',$2,'active',$3)`, [people[name], `${people[name]}@ops.example.org`, CITY]);
    if (role) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [people[name], role]);
  }
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, `R22 store ${suffix}`, CITY]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  head = await one('SELECT version_id FROM policy_publication ORDER BY publication_number DESC LIMIT 1') ?? null;
  // A synthetic expiry so the real run raises seat proposals; the value is rehearsal-only and is no business fact.
  head = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null,
    effective_on: indiaDateFromInstant(new Date().toISOString()), changes: { [SEAT_PROPOSAL_DIAL]: 7 }, reason: 'Synthetic seat proposal expiry for disposable R22 acceptance' }, people.admin);

  await check('catalogue lists R22 computable with no recovery-case dependency', async () => {
    const entry = (await portal.catalogue(people.it)).reports.find(report => report.report_code === 'R22');
    assert.deepEqual([entry.availability, entry.omission_reason, entry.native_slices], ['computable', null, ['department', 'city']]);
  });

  await check('an absent source is a stated omission for devices and seats separately, never a zero', async () => {
    const result = await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.it);
    assert.deepEqual(result.figures, []);
    assert.deepEqual(result.omissions.map(o => o.marker), ['source:device', 'source:seat']);
    for (const o of result.omissions) assert.match(o.reason, /no zero and no duration was emitted/);
  });

  const lab = await leaverPerson(LAB), ops = await leaverPerson(OPS);
  const labDevice = await asset(lab), opsDevice = await asset(ops), opsSecond = await asset(ops), labProduct = await seat(lab), opsProduct = await seat(ops);
  let labExit, opsExit;
  await check('the real exit run marks three devices pending retrieval and proposes two seats', async () => {
    labExit = await verifiedExit(lab); opsExit = await verifiedExit(ops);
    assert.deepEqual([...labExit.assets, ...opsExit.assets].map(item => item.disposition), ['recorded', 'recorded', 'recorded']);
    assert.deepEqual([...labExit.seats, ...opsExit.seats].map(item => item.disposition), ['proposed', 'proposed']);
  });

  await check('with nothing back yet, counts are shown and recovered counts and means are omissions, not zeros', async () => {
    const run = await post('/api/reports/run', 'it', { report_code: 'R22', as_of: today, dimensions: slice });
    assert.equal(figure(run, 'Devices', 'Marked pending retrieval on a verified exit').count, 3);
    assert.equal(figure(run, 'Devices', 'Still pending retrieval').count, 3);
    assert.equal(figure(run, 'Seats', 'Reclaim proposed on a verified exit').count, 2);
    assert.equal(figure(run, 'Seats', 'Proposal open, seat not reclaimed').count, 2);
    assert.equal(figure(run, 'Devices by department', 'Marked pending retrieval on a verified exit', OPS).count, 2);
    assert.ok(!run.figures.some(f => f.count === 0 || f.metric !== null), 'no zero and no duration before any recovery');
    assert.equal(figure(run, 'Devices', 'Received back'), undefined); assert.equal(figure(run, 'Seats', 'Seat reclaimed'), undefined);
    assert.deepEqual(run.omissions.map(o => o.marker), ['recovered:device', 'recovered:seat', 'clock', 'coverage', 'department_grain', 'money']);
  });

  let reversedReclaim;
  await check('two devices are received through the movement function; one seat is reclaimed, one reclaim is reversed', async () => {
    await new Promise(resolve => setTimeout(resolve, 1100)); await receive(labDevice);
    await new Promise(resolve => setTimeout(resolve, 1100)); await receive(opsDevice);
    await reclaim(labProduct, lab);
    reversedReclaim = await reclaim(opsProduct, ops);
    await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,actor_kind_code,actor_id,origin_system_code,corrects_event_id,event_at,recorded_at)
      VALUES($1,80,$2,$3,10,$4,10,$5,clock_timestamp(),clock_timestamp())`, [randomUUID(), opsProduct, ops, people.it, reversedReclaim]);
  });

  let run;
  await check('run shows how much came back and the SQL mean per unit and per department; devices and seats are separate', async () => {
    run = await post('/api/reports/run', 'it', { report_code: 'R22', as_of: today, dimensions: slice });
    assert.equal(figure(run, 'Devices', 'Marked pending retrieval on a verified exit').count, 3);
    assert.equal(figure(run, 'Devices', 'Received back').count, 2);
    assert.equal(figure(run, 'Devices', 'Still pending retrieval').count, 1);
    const mean = figure(run, 'Devices', 'Mean time to recovery');
    assert.deepEqual([mean.count, mean.metric.unit, mean.metric.value], [2, 'seconds', await expectedDevice([labDevice, opsDevice])]);
    assert.ok(mean.metric.value >= 1, 'the receipts were a second or more after the exit run');
    assert.equal(figure(run, 'Devices by department', 'Mean time to recovery', LAB).metric.value, await expectedDevice([labDevice]));
    assert.equal(figure(run, 'Devices by department', 'Mean time to recovery', OPS).metric.value, await expectedDevice([opsDevice]));
    assert.equal(figure(run, 'Devices by department', 'Still pending retrieval', OPS).count, 1);
    assert.equal(figure(run, 'Seats', 'Seat reclaimed').count, 1);
    assert.equal(figure(run, 'Seats', 'Proposal open, seat not reclaimed').count, 1, 'a reversed reclaim is not a recovery');
    const seatMean = figure(run, 'Seats', 'Mean time to recovery');
    assert.deepEqual([seatMean.count, seatMean.metric.unit], [1, 'seconds']);
    assert.equal(seatMean.metric.value, (await one(`SELECT round(EXTRACT(EPOCH FROM r.event_at-q.event_at))::float8 AS s FROM licence_seat_event q JOIN licence_seat_event r ON r.product_id=q.product_id AND r.event_kind_code=70
      WHERE q.event_kind_code=30 AND q.product_id=$1`, [labProduct])).s);
    assert.ok(!run.evidence_rows.some(row => row.fields.seat_reclaimed_event_id === reversedReclaim));
    assert.deepEqual(run.omissions.map(o => o.marker), ['clock', 'coverage', 'department_grain', 'money']);
    assert.ok(!run.figures.some(f => f.amount_paise !== null || f.currency !== null), 'R22 carries no money');
  });

  await check('drilldown resolves a figure to its movement and seat evidence rows; an unknown key is 404', async () => {
    const drill = await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: slice, figure_key: figure(run, 'Devices', 'Received back').key });
    assert.equal(drill.total, 2);
    assert.deepEqual(drill.evidence_rows.map(row => [row.kind, row.fields.asset_id, row.fields.leaver_signal_id, row.fields.receipt_corrected]).sort(),
      [['exit_recovery_device', labDevice, labExit.event_id, 'no'], ['exit_recovery_device', opsDevice, opsExit.event_id, 'no']].sort());
    for (const row of drill.evidence_rows) { assert.match(row.fields.marked_pending_retrieval_at, /\.\d{6}Z$/); assert.ok(row.fields.seconds_to_recovery >= 1); assert.equal(row.fields.hr_date_of_exit, day(-1)); }
    const pending = await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: slice, figure_key: figure(run, 'Devices', 'Still pending retrieval').key });
    assert.deepEqual(pending.evidence_rows.map(row => [row.fields.asset_id, row.fields.received_at, row.fields.seconds_to_recovery]), [[opsSecond, null, null]]);
    const seats = await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: slice, figure_key: figure(run, 'Seats', 'Seat reclaimed').key });
    assert.deepEqual(seats.evidence_rows.map(row => [row.kind, row.fields.product_id, row.fields.person_id]), [['exit_recovery_seat', labProduct, lab]]);
    await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: slice, figure_key: JSON.stringify(['Devices', 'Received back', 'no such scope']) }, 404);
  });

  await check('CSV export carries the same figures, the seconds metric and the omissions, and no money column', async () => {
    const csv = await post('/api/reports/export.csv', 'it', { report_code: 'R22', as_of: today, dimensions: slice });
    for (const f of run.figures) assert.ok(csv.includes(`,${f.count},${f.metric ? `${f.metric.value},seconds` : ','}`) && csv.includes(JSON.parse(f.key)[1]), f.key);
    assert.ok(csv.includes('OMITTED clock') && csv.includes('OMITTED money') && csv.includes(`slice=city=${CITY}`));
    assert.doesNotMatch(csv, /amount_paise|paise/);
  });

  await check('a receipt observed before the exit was verified is recovered but left out of the mean, and the report says so', async () => {
    const before = figure(run, 'Devices', 'Mean time to recovery').metric.value;
    // The operator's observed instant, one day earlier, from the database clock; no row is addressed by it.
    await receive(opsSecond, (await one("SELECT clock_timestamp()-interval '1 day' AS at")).at);
    const after = await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.it);
    assert.equal(figure(after, 'Devices', 'Received back').count, 3);
    assert.deepEqual([figure(after, 'Devices', 'Mean time to recovery').count, figure(after, 'Devices', 'Mean time to recovery').metric.value], [2, before]);
    assert.match(after.omissions.find(o => o.marker === 'duration_exclusions:device').reason, /1 recovered record/);
  });

  await check('department, city and exact-day slices narrow the read; an unsupported slice returns no unfiltered figures', async () => {
    const labOnly = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: LAB }] }, people.it);
    assert.equal(figure(labOnly, 'Devices', 'Marked pending retrieval on a verified exit').count, 1);
    assert.equal(figure(labOnly, 'Seats', 'Seat reclaimed').count, 1);
    assert.equal(figure(labOnly, 'Devices by department', 'Received back', OPS), undefined);
    const elsewhere = await portal.run({ report_code: 'R22', as_of: today, dimensions: [{ dimension: 'city', value: `${CITY} elsewhere` }] }, people.it);
    assert.deepEqual([elsewhere.figures, elsewhere.omissions.map(o => o.marker)], [[], ['source:device', 'source:seat']]);
    const dayOnly = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'time', value: today }] }, people.it);
    assert.equal(figure(dayOnly, 'Devices', 'Marked pending retrieval on a verified exit').count, 3);
    const otherDay = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'time', value: day(-3) }] }, people.it);
    assert.deepEqual(otherDay.figures, []);
    const vendor = await portal.run({ report_code: 'R22', as_of: today, dimensions: [{ dimension: 'vendor', value: 'x' }] }, people.it);
    assert.deepEqual([vendor.figures, vendor.omissions.map(o => o.marker)], [[], ['slice:vendor']]);
  });

  await check('a historical as-at before the exits shows nothing; a future as-at is refused as an omission', async () => {
    const past = await portal.run({ report_code: 'R22', as_of: day(-2), dimensions: slice }, people.it);
    assert.deepEqual([past.figures, past.omissions.map(o => o.marker)], [[], ['source:device', 'source:seat']]);
    const future = await portal.run({ report_code: 'R22', as_of: day(2), dimensions: slice }, people.it);
    assert.deepEqual([future.figures, future.omissions.map(o => o.marker)], [[], ['as_of']]);
  });

  await check('bad input is 400, never 500', async () => {
    await post('/api/reports/run', 'it', { report_code: 'R22', as_of: 'yesterday', dimensions: slice }, 400);
    await post('/api/reports/run', 'it', { report_code: 'R22', as_of: today, dimensions: [{ dimension: 'colour', value: 'x' }] }, 400);
    await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: slice }, 400);
  });

  await check('after the IT positive control, Sysadmin reads; a report reader outside the source roles and a person with no role are refused', async () => {
    assert.ok((await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.it)).figures.length > 0);
    assert.ok((await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.admin)).figures.length > 0);
    await assert.rejects(portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.finance), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(portal.exportCsv({ report_code: 'R22', as_of: today, dimensions: slice }, people.finance), refused('ReportSourceAccessRefusedError'));
    await post('/api/reports/drilldown', 'finance', { report_code: 'R22', as_of: today, dimensions: slice, figure_key: run.figures[0].key }, 403);
    await assert.rejects(portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.employee), refused('ReportAccessRefusedError'));
  });

  // One seat, two leaver signals (exit, rejoin with the seat kept, exit again), one reclaim: the reclaim closes only the latest proposal before it.
  const TWICE = `R22 Twice ${suffix}`, twice = await leaverPerson(TWICE), twiceProduct = await seat(twice, 3);
  await check('one reclaim after two proposals on the same seat is one recovery, not two', async () => {
    const first = await verifiedExit(twice);
    await owner.query(`UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1`, [twice]);
    await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at) VALUES($1,$2,'joiner',jsonb_build_object('source','hrms'),clock_timestamp())`, [randomUUID(), twice]);
    await new Promise(resolve => setTimeout(resolve, 5));
    const second = await verifiedExit(twice);
    assert.deepEqual([...first.seats, ...second.seats].map(item => item.disposition), ['proposed', 'proposed']);
    const only = { report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: TWICE }] };
    // Positive control: both proposals are open before the reclaim.
    assert.equal(figure(await portal.run(only, people.it), 'Seats', 'Proposal open, seat not reclaimed').count, 2);
    const reclaimed = await reclaim(twiceProduct, twice);
    const after = await portal.run(only, people.it);
    assert.equal(figure(after, 'Seats', 'Reclaim proposed on a verified exit').count, 2);
    assert.equal(figure(after, 'Seats', 'Seat reclaimed').count, 1);
    assert.equal(figure(after, 'Seats', 'Proposal open, seat not reclaimed').count, 1);
    assert.equal(figure(after, 'Seats', 'Mean time to recovery').count, 1);
    assert.deepEqual(after.evidence_rows.map(row => [row.fields.leaver_signal_id, row.fields.seat_reclaimed_event_id]).sort(), [[first.event_id, null], [second.event_id, reclaimed]].sort());
  });

  // The real run cannot date a proposal in the past, so this one is an owner insert that still passes the M60 guard: the run consumes
  // and verifies the signal while no seat exists, then the seat and its proposal are written with database-clock instants.
  await check('a proposal whose expiry has passed with no reclaim is lapsed by the SQL expression, not open and not recovered', async () => {
    const LAPSE = `R22 Lapse ${suffix}`, lapse = await leaverPerson(LAPSE), signal = await verifiedExit(lapse, 3), lapseProduct = await seat(lapse, 4);
    assert.deepEqual(signal.seats, []);
    const proposal = key => owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,leaver_signal_id,snapshot_id,proposal_expires_at,idempotency_key,event_at,recorded_at)
      SELECT $1,30,$2,$3,$4,20,'hrms-sync',20,$5::text,'hrms.employee_master@'||to_char(sync.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),at.at+interval '1 day',$6,at.at,at.at
      FROM sync_state sync,(SELECT clock_timestamp()-interval '2 days' AS at) at WHERE sync.source='hrms.employee_master'`,
      [randomUUID(), lapseProduct, lapse, `seat-of-${lapseProduct}`, signal.event_id, key]);
    await proposal(`people-exit-seat:${signal.event_id}:${lapseProduct}:seat-of-${lapseProduct}`); // positive control: the guard accepts the true key
    await assert.rejects(proposal('people-exit-seat:not-the-key'), /SeatReclaimProposalRefused/);
    const result = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: LAPSE }] }, people.it);
    assert.equal(figure(result, 'Seats', 'Reclaim proposed on a verified exit').count, 1);
    assert.equal(figure(result, 'Seats', 'Proposal lapsed, seat not reclaimed').count, 1);
    assert.equal(figure(result, 'Seats', 'Proposal open, seat not reclaimed'), undefined);
    assert.equal(figure(result, 'Seats', 'Seat reclaimed'), undefined);
    assert.ok(result.omissions.some(o => o.marker === 'recovered:seat'));
    // As at a day before the expiry the same proposal was still open.
    const earlier = await portal.run({ report_code: 'R22', as_of: day(-2), dimensions: [...slice, { dimension: 'department', value: LAPSE }] }, people.it);
    assert.equal(figure(earlier, 'Seats', 'Proposal open, seat not reclaimed').count, 1);
    assert.equal(figure(earlier, 'Seats', 'Proposal lapsed, seat not reclaimed'), undefined);
  });

  await check('a proposal confirmed by a human before its expiry is pending reclaim, not lapsed and not open, until the seat comes back', async () => {
    const CONF = `R22 Confirm ${suffix}`, person = await leaverPerson(CONF), signal = await verifiedExit(person, 3), product = await seat(person, 4);
    const proposalId = randomUUID(), confirmationId = randomUUID();
    await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,leaver_signal_id,snapshot_id,proposal_expires_at,idempotency_key,event_at,recorded_at)
      SELECT $1,30,$2,$3,$4,20,'hrms-sync',20,$5::text,'hrms.employee_master@'||to_char(sync.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),at.at+interval '1 day',$6,at.at,at.at
      FROM sync_state sync,(SELECT clock_timestamp()-interval '2 days' AS at) at WHERE sync.source='hrms.employee_master'`,
      [proposalId, product, person, `seat-of-${product}`, signal.event_id, `people-exit-seat:${signal.event_id}:${product}:seat-of-${product}`]);
    // The same rows exit-seat-confirm writes: a kind 40 keyed on the proposal, dated inside the expiry window.
    await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,leaver_signal_id,confirmed_by,idempotency_key,event_at,recorded_at)
      VALUES($1,40,$2,$3,$4,10,$5,10,$6::text,'human_acknowledgement',$7,clock_timestamp()-interval '36 hours',clock_timestamp()-interval '36 hours')`,
      [confirmationId, product, person, `seat-of-${product}`, people.it, signal.event_id, `exit-seat-confirm:${proposalId}`]);
    const result = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: CONF }] }, people.it);
    assert.equal(figure(result, 'Seats', 'Reclaim proposed on a verified exit').count, 1);
    assert.equal(figure(result, 'Seats', 'Confirmed, reclaim pending').count, 1);
    assert.equal(figure(result, 'Seats', 'Proposal lapsed, seat not reclaimed'), undefined, 'a confirmed proposal is owed by the worker, not lapsed');
    assert.equal(figure(result, 'Seats', 'Proposal open, seat not reclaimed'), undefined);
    const drill = await post('/api/reports/drilldown', 'it', { report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: CONF }], figure_key: figure(result, 'Seats', 'Confirmed, reclaim pending').key });
    assert.ok(drill.evidence_rows.some(r => r.kind === 'exit_recovery_seat' && typeof r.fields.confirmed_at === 'string'));
    // A reversed confirmation (kind 80 citing the 40) puts the proposal back on the lapsed side.
    await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,actor_kind_code,actor_id,origin_system_code,corrects_event_id,idempotency_key,event_at,recorded_at)
      VALUES($1,80,$2,$3,$4,10,$5,10,$6,$7,clock_timestamp(),clock_timestamp())`, [randomUUID(), product, person, `seat-of-${product}`, people.it, confirmationId, `r22-reverse-${confirmationId}`]);
    const reversed = await portal.run({ report_code: 'R22', as_of: today, dimensions: [...slice, { dimension: 'department', value: CONF }] }, people.it);
    assert.equal(figure(reversed, 'Seats', 'Proposal lapsed, seat not reclaimed').count, 1);
    assert.equal(figure(reversed, 'Seats', 'Confirmed, reclaim pending'), undefined);
  });

  // No product path corrects a 180->190 receipt yet; the legal next move 190->150 through the real movement function carries the citation.
  await check('a receipt later cited by a correction movement stays recovered, shows receipt_corrected yes and leaves the mean', async () => {
    const before = await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.it);
    assert.equal(figure(before, 'Devices', 'Mean time to recovery').count, 2); // positive control: the lab receipt is in the mean
    const receipt = (await one('SELECT movement_id::text AS id FROM movement WHERE asset_id=$1 AND from_state_code=180 AND to_state_code=190', [labDevice])).id;
    await writer.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: labDevice, from_state_code: 190, to_state_code: 150, action_code: 90, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location,
      actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 40, event_at: new Date(), attribute_delta: null, corrects_movement_id: receipt }));
    const after = await portal.run({ report_code: 'R22', as_of: today, dimensions: slice }, people.it);
    assert.equal(figure(after, 'Devices', 'Received back').count, figure(before, 'Devices', 'Received back').count);
    const mean = figure(after, 'Devices', 'Mean time to recovery');
    assert.deepEqual([mean.count, mean.metric.value], [1, await expectedDevice([opsDevice])]);
    assert.equal(figure(after, 'Devices by department', 'Mean time to recovery', LAB), undefined);
    const row = after.evidence_rows.find(item => item.fields.asset_id === labDevice);
    assert.deepEqual([row.fields.receipt_corrected, row.fields.receipt_movement_id, row.fields.seconds_to_recovery], ['yes', receipt, null]);
    assert.match(after.omissions.find(o => o.marker === 'duration_exclusions:device').reason, /2 recovered record/);
  });

  await check('the leaver signal joins are hashable and no per-row subquery reads people_movement_event', async () => {
    // With nested loops penalised the planner still has to use one for a join key that spans both relations; a hashable key never does.
    await owner.query('SET enable_nestloop=off');
    // A utility statement takes no bind parameters, so the plan is read from a prepared statement; today is a checked date literal.
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
    await owner.query(`PREPARE r22_plan(date,text[],text[],text[]) AS ${RECOVERY_SOURCE}`);
    const plan = (await owner.query(`EXPLAIN (FORMAT JSON) EXECUTE r22_plan('${today}','{}','{}','{}')`)).rows[0]['QUERY PLAN'][0].Plan;
    await owner.query('DEALLOCATE r22_plan; RESET enable_nestloop');
    const scans = [];
    const walk = (node, path) => { if (node['Relation Name'] === 'people_movement_event') scans.push(path); for (const child of node.Plans ?? []) walk(child, [...path, child]); };
    walk(plan, [plan]);
    assert.equal(scans.length, 2, 'one signal read for devices and one for seats');
    for (const path of scans) {
      assert.ok(!path.some(node => ['SubPlan', 'InitPlan'].includes(node['Parent Relationship'])), 'no subquery reads the signal');
      const join = path.slice(0, -1).reverse().find(node => /Join|Nested Loop/.test(node['Node Type']));
      assert.match(join['Node Type'], /^(Hash|Merge) Join$/);
    }
  });

  await check('every portal read ran read-only under itam_app and wrote nothing', async () => {
    assert.ok(readOnly.length > 0 && readOnly.every(value => value === 'on'), JSON.stringify(readOnly));
    assert.equal((await one('SELECT count(*)::int n FROM movement WHERE action_code=570')).n, 3);
    assert.equal((await one('SELECT count(*)::int n FROM licence_seat_event WHERE event_kind_code=30')).n, 6); // two from the exit run, one duplicate, one lapsed, one confirmed, one reversed-confirm fixture
  });

  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: stage, checks: results.length, results, message: error.message, code: error.code, detail: error.detail, where: error.where }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await app.close(); await pool.end(); await owner.end().catch(() => {}); }
