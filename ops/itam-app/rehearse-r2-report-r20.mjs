// R20 failure patterns through the real report portal and HTTP routes under itam_app on a disposable local
// PostgreSQL clone only. The fault is captured by the real fault-report service (M49 triggers); repair events are
// synthetic owner-role inserts dated in SQL. Nothing here is a business fact.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { registerReportRoutes } from '../../dist/http/routes/report-routes.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { createFaultReports } from '../../dist/services/fault-report.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_report_r20_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const readOnly = [];
// Writers (capture, movement) and the read-only portal both run as itam_app; the portal sets its isolation level
// first, which PostgreSQL refuses after any query, so its role proof runs after the work.
const writer = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
}) };
const reader = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  const out = await work(tx);
  readOnly.push((await tx.query('SHOW transaction_read_only')).rows[0].transaction_read_only);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return out;
}) };
const suffix = randomUUID();
const people = Object.fromEntries(['it', 'finance', 'employee'].map(name => [name, `r20-${name}-${suffix}`]));
const MODEL = `R20 Model ${suffix}`, PLACE = `R20 Bench ${suffix}`, CITY = `R20 City ${suffix}`;
const held = randomUUID(), benched = randomUUID(), location = randomUUID(), heldTag = `R20H-${suffix.slice(0, 8).toUpperCase()}`;
const today = indiaToday();
const day = offset => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
const results = [];
let stage = 'setup';
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };

const portal = createReportPortal({ db: reader, bindEngine: createReportEngineTx });
const faults = createFaultReports(writer);
const app = Fastify();
registerReportRoutes(app, { reports: portal, resolvePerson: async request => {
  const who = request.headers['x-r20-fixture'];
  if (typeof who !== 'string' || !people[who]) throw new Error('Synthetic session absent');
  return people[who];
} });
const post = async (path, who, payload, status = 200) => {
  const response = await app.inject({ method: 'POST', url: path, headers: { 'x-r20-fixture': who }, payload });
  assert.equal(response.statusCode, status, response.body);
  return path.endsWith('.csv') && status === 200 ? response.body : response.json();
};
const model = [{ dimension: 'model_sku', value: MODEL }];
const figure = (result, ...wanted) => result.figures.find(f => JSON.stringify(JSON.parse(f.key)) === JSON.stringify(wanted));
const refused = name => error => { assert.equal(error.name, name); assert.equal(error.statusCode, 403); return true; };
const move = (asset, from, to, person) => writer.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: from, to_state_code: to,
  action_code: from === null ? 140 : 10, custodian_kind_code: person ? 10 : 20, custodian_person_id: person, custodian_location_id: person ? null : location,
  actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: from === null ? 30 : 10, event_at: new Date(), attribute_delta: null }));
// event_at is set by the database clock so no row is dated, or later addressed, through a JS Date.
// M59 refuses a cost on Repair sent/received (20/30) without a gated cost record, so those rows carry the secret vendor and note only.
const service = async (asset, type, age, corrects = null) => (await owner.query(`INSERT INTO service_event(event_id,asset_id,event_type_code,event_at,recorded_at,actor_id,
    vendor_name,cost_paise,currency,description,corrects_event_id) VALUES($1,$2,$3,clock_timestamp()-$4::interval,clock_timestamp(),$5,'R20 Secret Vendor',$7::integer,'INR','R20 secret repair note',$6)
  RETURNING event_id::text`, [randomUUID(), asset, type, age, people.it, corrects, [20, 30].includes(type) ? null : 987600])).rows[0].event_id;

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 49')).rows[0].n, 49, 'Real ordered M1-M49 required');
  for (const [index, name] of Object.keys(people).entries()) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,
      status,office_city,date_of_joining) VALUES($1,$2,$3,'Rehearsal',$4,'active',$5,'2026-01-01')`,
  [people[name], `R20-${suffix}-${index}`, `R20 ${name}`, `r20-${name}-${suffix}@example.invalid`, CITY]);
  for (const [name, role] of Object.entries({ it: 10, finance: 40 })) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [people[name], role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT (source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status=EXCLUDED.status`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, PLACE, CITY]);
  for (const [id, tag] of [[held, heldTag], [benched, null]]) await owner.query(`INSERT INTO asset(asset_id,asset_tag,serial_number,asset_class_code,model,person_issuable,location_bound,data_bearing,config_source_code,config_captured_at)
    VALUES($1,$2,$3,10,$4,true,false,false,10,clock_timestamp())`, [id, tag, `R20${id.replaceAll('-', '').toUpperCase()}`, MODEL]);
  await move(held, null, 110, null); await move(held, 110, 120, people.employee); await move(benched, null, 110, null);

  await check('catalogue lists R20 computable and keeps the owner-blocked reports omitted with their reasons', async () => {
    const catalogue = await portal.catalogue(people.it), by = code => catalogue.reports.find(entry => entry.report_code === code);
    assert.deepEqual([by('R20').availability, by('R20').omission_reason], ['computable', null]);
    for (const [code, names] of [['R13', /IT owns the minimum spec bar/], ['R23', /clock start, clock stop and denominator/], ['R30', /LLD decision naming the record/]]) assert.match(by(code).omission_reason, names);
  });

  await check('an absent source is a stated omission under the app role, never a zero figure', async () => {
    const result = await portal.run({ report_code: 'R20', as_of: today, dimensions: model }, people.it);
    assert.deepEqual(result.figures, []);
    assert.ok(result.omissions.some(o => o.marker === 'source:service_history' && /no zero was emitted/.test(o.reason)));
  });

  let report, reversed;
  await check('the real fault capture and dated repair events are seeded; one repair is reversed', async () => {
    report = await faults.capture({ idempotency_key: randomUUID(), asset_id: held, description: 'R20 secret fault description' }, people.employee);
    assert.equal(report.asset_snapshot.model, MODEL);
    for (const age of ['30 days', '100 days', '11 months']) await service(held, 20, age);
    await service(held, 20, '400 days'); await service(held, 30, '20 days');
    reversed = await service(held, 20, '10 days'); await service(held, 20, '10 days', reversed);
    await service(benched, 20, '5 days');
  });

  let run;
  await check('run counts uncorrected events by model and by current place as separate distributions', async () => {
    run = await post('/api/reports/run', 'it', { report_code: 'R20', as_of: today, dimensions: model });
    assert.equal(figure(run, 'By model', 'Local fault reported', MODEL).count, 1);
    // 30d, 100d, 11 months, 400d on the held unit plus 5d on the benched unit; the reversed event and its reversal row are not counted.
    assert.equal(figure(run, 'By model', 'Repair sent', MODEL).count, 5);
    assert.equal(figure(run, 'By model', 'Repair received', MODEL).count, 1);
    assert.equal(figure(run, 'By current custody place', 'Local fault reported', 'Held by a person').count, 1);
    assert.equal(figure(run, 'By current custody place', 'Repair sent', 'Held by a person').count, 4);
    assert.equal(figure(run, 'By current custody place', 'Repair sent', PLACE).count, 1);
    assert.ok(!run.evidence_rows.some(row => row.id === reversed), 'a reversed repair must not appear');
    assert.equal(run.evidence_rows.length, 7);
    assert.deepEqual(run.omissions.map(o => o.marker), ['classification', 'lemon_verdict', 'model_grain', 'location_grain', 'money', 'completeness']);
    assert.match(run.omissions[0].reason, /classification vocabulary not supplied/);
  });

  await check('the 12-month per-asset figure counts Repair sent only, excludes the 13-month-old repair, and drills to its rows', async () => {
    const perAsset = figure(run, 'Repair sent events in the 12 months to as-at, per asset', MODEL, heldTag);
    assert.equal(perAsset.count, 3);
    assert.equal(figure(run, 'Repair sent events in the 12 months to as-at, per asset', MODEL, benched).count, 1);
    const drill = await post('/api/reports/drilldown', 'it', { report_code: 'R20', as_of: today, dimensions: model, figure_key: perAsset.key });
    assert.equal(drill.total, 3); assert.equal(drill.evidence_rows.length, 3);
    for (const row of drill.evidence_rows) assert.deepEqual([row.kind, row.fields.event_type_code, row.fields.asset_id, row.fields.within_12_months_to_as_at, row.fields.city_current],
      ['service_failure_event', 20, held, 'yes', CITY]);
    const fault = await post('/api/reports/drilldown', 'it', { report_code: 'R20', as_of: today, dimensions: model, figure_key: figure(run, 'By model', 'Local fault reported', MODEL).key });
    assert.deepEqual([fault.evidence_rows[0].fields.report_id, fault.evidence_rows[0].fields.snapshot_model], [report.report_id, MODEL]);
    await post('/api/reports/drilldown', 'it', { report_code: 'R20', as_of: today, dimensions: model, figure_key: JSON.stringify(['By model', 'Repair sent', 'no such model']) }, 404);
  });

  await check('CSV export carries the same figures and omissions; no money, vendor, reporter or description leaves', async () => {
    const csv = await post('/api/reports/export.csv', 'it', { report_code: 'R20', as_of: today, dimensions: model });
    for (const f of run.figures) assert.ok(csv.includes(`,${f.count},`) && csv.includes(JSON.parse(f.key)[0]), f.key);
    assert.ok(csv.includes('OMITTED classification') && csv.includes('OMITTED lemon_verdict'));
    const drill = await post('/api/reports/drilldown', 'it', { report_code: 'R20', as_of: today, dimensions: model, figure_key: figure(run, 'By model', 'Repair sent', MODEL).key });
    for (const body of [JSON.stringify(run), JSON.stringify(drill), csv]) assert.doesNotMatch(body, /paise":[^n]|R20 Secret Vendor|R20 secret|r20-employee/);
  });

  await check('location and exact-day slices narrow the read; a day slice drops the 12-month figure', async () => {
    const placed = await portal.run({ report_code: 'R20', as_of: today, dimensions: [...model, { dimension: 'location', value: PLACE }] }, people.it);
    assert.deepEqual(placed.figures.map(f => [JSON.parse(f.key)[0], f.count]), [['By model', 1], ['By current custody place', 1], ['Repair sent events in the 12 months to as-at, per asset', 1]]);
    const dayOnly = await portal.run({ report_code: 'R20', as_of: today, dimensions: [...model, { dimension: 'time', value: today }] }, people.it);
    assert.equal(figure(dayOnly, 'By model', 'Local fault reported', MODEL).count, 1);
    assert.ok(!dayOnly.figures.some(f => JSON.parse(f.key)[0].startsWith('Repair sent events in the 12 months')));
    assert.equal(dayOnly.omissions[0].marker, 'repairs_12_months');
    const city = await portal.run({ report_code: 'R20', as_of: today, dimensions: [{ dimension: 'city', value: CITY }] }, people.it);
    assert.deepEqual([city.figures, city.omissions.map(o => o.marker)], [[], ['slice:city']]);
  });

  await check('a historical as-at is honoured from event instants; a future as-at is refused as an omission', async () => {
    const past = await portal.run({ report_code: 'R20', as_of: day(-15), dimensions: model }, people.it);
    assert.equal(figure(past, 'By model', 'Local fault reported', MODEL), undefined);
    assert.equal(figure(past, 'By model', 'Repair sent', MODEL).count, 4);
    assert.equal(figure(past, 'By model', 'Repair received', MODEL).count, 1);
    const future = await portal.run({ report_code: 'R20', as_of: day(2), dimensions: model }, people.it);
    assert.deepEqual([future.figures, future.omissions.map(o => o.marker)], [[], ['as_of']]);
  });

  await check('after the IT positive control, a report reader outside the source roles and a person with no role are refused', async () => {
    assert.ok((await portal.run({ report_code: 'R20', as_of: today, dimensions: model }, people.it)).figures.length > 0);
    await assert.rejects(portal.run({ report_code: 'R20', as_of: today, dimensions: model }, people.finance), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(portal.exportCsv({ report_code: 'R20', as_of: today, dimensions: model }, people.finance), refused('ReportSourceAccessRefusedError'));
    await post('/api/reports/drilldown', 'finance', { report_code: 'R20', as_of: today, dimensions: model, figure_key: run.figures[0].key }, 403);
    await assert.rejects(portal.run({ report_code: 'R20', as_of: today, dimensions: model }, people.employee), refused('ReportAccessRefusedError'));
  });

  await check('every portal read ran read-only under itam_app and wrote nothing', async () => {
    assert.ok(readOnly.length > 0 && readOnly.every(value => value === 'on'), JSON.stringify(readOnly));
    assert.equal((await owner.query('SELECT count(*)::int n FROM service_event WHERE asset_id=ANY($1::uuid[])', [[held, benched]])).rows[0].n, 9);
  });

  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: stage, checks: results.length, results, message: error.message, code: error.code, detail: error.detail, where: error.where }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await app.close(); await pool.end(); await owner.end().catch(() => {}); }
