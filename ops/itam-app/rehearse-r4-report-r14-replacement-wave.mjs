// R14's replacement wave through the real report portal and HTTP routes under itam_app on a disposable local PostgreSQL clone only.
// Custody is written by the movement service; assets, people and catalogue prices are synthetic fixtures. Purchase dates are derived
// from the database's own India date, so no figure depends on the wall clock. Nothing here is a business fact and nothing is sent anywhere.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { indiaFyQuarterForDate, indiaToday } from '../../dist/shared/india-time.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { registerReportRoutes } from '../../dist/http/routes/report-routes.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r4_report_r14_replacement_wave_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const readOnly = [];
const writer = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
}) };
// The portal sets its isolation level first, which PostgreSQL refuses after any query, so the reader's role proof runs after the work.
const reader = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  const out = await work(tx);
  readOnly.push((await tx.query('SHOW transaction_read_only')).rows[0].transaction_read_only);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return out;
}) };
const suffix = randomUUID(), short = suffix.replaceAll('-', '').slice(0, 10).toUpperCase();
const people = Object.fromEntries(['finance', 'leadership', 'sysadmin', 'it', 'security', 'employee'].map(name => [name, `r4w-${name}-${suffix}`]));
const site = randomUUID(), PLACE = `R4W store ${suffix}`, CITY = `R4W city ${suffix}`, HOME = `R4W office city ${suffix}`, MODEL = `Synthetic laptop ${suffix}`, DESK = `Synthetic desktop ${suffix}`;
const portal = createReportPortal({ db: reader, bindEngine: createReportEngineTx });
const today = indiaToday(), OVERDUE = 'Already past 5 years';
const results = []; let stage = 'setup';
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };

const app = Fastify();
registerReportRoutes(app, { reports: portal, resolvePerson: async request => {
  const who = request.headers['x-r4w-fixture'];
  if (typeof who !== 'string' || !people[who]) throw new Error('Synthetic session absent');
  return people[who];
} });
const post = async (path, who, payload, status = 200) => {
  const response = await app.inject({ method: 'POST', url: path, headers: { 'x-r4w-fixture': who }, payload });
  assert.equal(response.statusCode, status, response.body);
  if (status === 200) assert.equal(response.headers['cache-control'], 'no-store');
  return path.endsWith('.csv') && status === 200 ? response.body : response.json();
};
const here = [{ dimension: 'city', value: CITY }];
const run = (who = 'finance', dimensions = here, as_of = today, status = 200) => post('/api/reports/run', who, { report_code: 'R14', as_of, dimensions }, status);
const wave = result => result.figures.filter(f => JSON.parse(f.key)[0] === 'Replacement wave').map(f => [...JSON.parse(f.key).slice(1), f.count, f.amount_paise]);
const markers = result => result.omissions.map(o => o.marker);
const STANDING = ['wave:joiner', 'sku_mapping', 'trigger_10_legs', 'horizon', 'no_blended_total'];
const stored = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM forecast_report) forecast_rows,(SELECT count(*)::int FROM hiring_plan_snapshot) plans,
  (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM movement) movements`)).rows[0];

// purchase_date is India-today less five years plus an offset in days: negative is already past five years, positive falls due later.
const unit = async (label, klass, model, offsetDays, extra = {}) => {
  const id = randomUUID();
  const row = (await owner.query(`INSERT INTO asset(asset_id,asset_tag,serial_number,asset_class_code,model,person_issuable,location_bound,data_bearing,config_source_code,config_captured_at,purchase_date,active)
    VALUES($1,$2,$3,$4,$5,true,false,false,10,clock_timestamp(),
      CASE WHEN $6::int IS NULL THEN NULL ELSE (($7::date - interval '5 years')::date + $6::int) END,$8)
    RETURNING purchase_date::text AS purchase_date,(purchase_date + interval '5 years')::date::text AS due_on`,
    [id, `R4W-${label}-${short}`, `R4W${label}${short}`, klass, model, offsetDays, today, extra.active ?? true])).rows[0];
  return { id, tag: `R4W-${label}-${short}`, ...row };
};
const move = (asset, from, to, person) => writer.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: from, to_state_code: to,
  action_code: from === null ? 140 : 10, custodian_kind_code: person ? 10 : 20, custodian_person_id: person, custodian_location_id: person ? null : site,
  actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: from === null ? 30 : 10, event_at: new Date(), attribute_delta: null }));
const periodOf = due => { const q = indiaFyQuarterForDate(due); return `FY${q.fy} Q${q.quarter}`; };

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=8')).rows[0].n, 1);
  for (const person of Object.values(people))
    await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city) VALUES($1,$1,'Synthetic',$2,'active',$3)", [person, `${person}@example.invalid`, HOME]);
  for (const [person, role] of [[people.finance, 40], [people.leadership, 60], [people.sysadmin, 70], [people.it, 10], [people.security, 50]])
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, PLACE, CITY]);

  await check('the catalogue offers R14 to the money readers and refuses it to IT and Security', async () => {
    const by = async who => (await portal.catalogue(people[who])).reports.find(entry => entry.report_code === 'R14');
    for (const who of ['finance', 'leadership', 'sysadmin']) assert.deepEqual([(await by(who)).availability, (await by(who)).omission_reason], ['computable', null]);
    for (const who of ['it', 'security']) { assert.equal((await by(who)).availability, 'omitted'); assert.match((await by(who)).omission_reason, /Finance, Leadership and Sysadmin roles only/); }
  });

  await check('with no dated unit in the slice the wave is a stated omission, never a zero, and the joiner half names its missing inputs', async () => {
    const empty = await run();
    assert.deepEqual(wave(empty), []); assert.deepEqual(markers(empty).filter(m => !m.startsWith('sku_price:')), ['source:asset_age', ...STANDING]);
    const joiner = empty.omissions.find(o => o.marker === 'wave:joiner').reason;
    assert.match(joiner, /hiring plan as a machine-readable artifact.*PeopleLead/); assert.match(joiner, /pool-absorption rule \(Finance, FinanceLead\)/); assert.match(joiner, /No headcount, growth rate or joiner figure is assumed/);
  });

  let old, soon, later, held, undatedUnit;
  await check('units are counted by the quarter they reach five years; overdue units sit in no quarter; other classes, inactive, far-off and undated units are in no count', async () => {
    old = await unit('OLD', 10, MODEL, -400); soon = await unit('SOON', 10, MODEL, 40); later = await unit('SOON2', 10, MODEL, 40);
    held = await unit('DESK', 30, DESK, 40); undatedUnit = await unit('UNDATED', 10, MODEL, null);
    const printer = await unit('PRINTER', 50, MODEL, -400), retired = await unit('RETIRED', 10, MODEL, -400, { active: false }), young = await unit('YOUNG', 10, MODEL, 1500);
    for (const asset of [old, soon, later, held, undatedUnit, printer, retired, young]) await move(asset.id, null, 110, null);
    await move(held.id, 110, 120, people.employee); // city then comes from the holder's office city
    assert.equal(soon.due_on > today, true); assert.equal(old.due_on < today, true);
    // Positive control for the exclusions: every excluded unit sits at the same store in the same city.
    assert.equal((await owner.query('SELECT count(*)::int n FROM asset_current_state WHERE custodian_location_id=$1', [site])).rows[0].n, 7);
    const before = await stored(), result = await run();
    assert.deepEqual(wave(result), [[OVERDUE, CITY, MODEL, 1, null], [periodOf(soon.due_on), CITY, MODEL, 2, null]]);
    assert.deepEqual(markers(result).filter(m => !m.startsWith('sku_price:')), ['source:purchase_date', ...STANDING]);
    assert.match(result.omissions.find(o => o.marker === 'source:purchase_date').reason, /^1 active laptops and desktops/);
    assert.deepEqual(wave(await run('leadership', [{ dimension: 'city', value: HOME }])), [[periodOf(held.due_on), HOME, DESK, 1, null]]);
    const drilled = await post('/api/reports/drilldown', 'finance', { report_code: 'R14', as_of: today, dimensions: here, figure_key: JSON.stringify(['Replacement wave', periodOf(soon.due_on), CITY, MODEL]) });
    assert.deepEqual(drilled.evidence_rows.map(r => [r.kind, r.id, r.fields.asset_tag, r.fields.purchase_date, r.fields.five_years_on]).sort((a, b) => a[2].localeCompare(b[2])),
      [['asset_replacement_due', soon.id, soon.tag, soon.purchase_date, soon.due_on], ['asset_replacement_due', later.id, later.tag, later.purchase_date, later.due_on]]);
    assert.deepEqual(await stored(), before); // a read: no forecast row, no plan, no audit, no movement
    assert.deepEqual([before.forecast_rows, before.plans], [0, 0]);
  });

  await check('quarter and model slices select; an overdue unit is outside every quarter; unsupported slices and another as-at are stated', async () => {
    assert.deepEqual(wave(await run('finance', [...here, { dimension: 'time', value: soon.due_on }])), [[periodOf(soon.due_on), CITY, MODEL, 2, null]]);
    assert.deepEqual(wave(await run('finance', [{ dimension: 'model_sku', value: DESK }])), [[periodOf(held.due_on), HOME, DESK, 1, null]]);
    assert.equal(wave(await run('finance', [...here, { dimension: 'model_sku', value: MODEL }])).length, 2); // positive control for the empty answer below
    const none = await run('finance', [...here, { dimension: 'model_sku', value: `Nothing ${suffix}` }]);
    assert.deepEqual(wave(none), []); assert.ok(markers(none).includes('source:asset_age'));
    assert.deepEqual(markers(await run('finance', [{ dimension: 'department', value: 'Ops' }])), ['slice:department']);
    assert.deepEqual(markers(await run('finance', [{ dimension: 'time', value: '2026-02-30' }])), ['slice:time']);
    const dated = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
    assert.deepEqual(markers(await run('finance', here, dated)), ['as_of']);
  });

  await check('a sourced catalogue price is listed beside the counts and never multiplied; an unpriced SKU is named, never zero', async () => {
    await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic R4W SKU',false),(2,'Synthetic R4W SKU',false) ON CONFLICT(sku_code) DO NOTHING");
    await owner.query(`INSERT INTO catalog_sku_version(sku_code,effective_from,sku_alias,unit_price_paise) VALUES(1,CURRENT_DATE,'Synthetic R4W priced',9500000),(2,CURRENT_DATE,'Synthetic R4W unpriced',NULL)
      ON CONFLICT(sku_code,effective_from) DO NOTHING`);
    const result = await run(), prices = result.figures.filter(f => JSON.parse(f.key)[0].startsWith('Catalogue unit price'));
    assert.deepEqual(prices.filter(f => JSON.parse(f.key)[1].startsWith('SKU 1 ')).map(f => [JSON.parse(f.key)[1], f.amount_paise, f.currency, f.count]), [['SKU 1 Synthetic R4W priced', '9500000', 'INR', null]]);
    assert.ok(markers(result).includes('sku_price:2')); assert.match(result.omissions.find(o => o.marker === 'sku_price:2').reason, /omitted, never zero/);
    assert.deepEqual(wave(result).map(row => row[4]), [null, null]); // the wave stays a count
    assert.ok(result.figures.every(f => !/total/i.test(f.key)));
    const csv = await post('/api/reports/export.csv', 'finance', { report_code: 'R14', as_of: today, dimensions: here });
    assert.ok(csv.split('\n').some(row => row.includes('SKU 1 Synthetic R4W priced') && row.endsWith(',9500000,INR')), csv);
    assert.match(csv, /OMITTED wave:joiner/); assert.match(csv, /OMITTED sku_mapping/);
  });

  await check('R14 is read by Finance, Leadership and Sysadmin only; IT, Security and an employee are refused on run, drilldown and export', async () => {
    for (const who of ['finance', 'leadership', 'sysadmin']) assert.equal(wave(await run(who)).length, 2, who); // positive control
    for (const who of ['it', 'security']) {
      assert.equal((await run(who, here, today, 403)).error, 'ReportSourceAccessRefusedError');
      await post('/api/reports/drilldown', who, { report_code: 'R14', as_of: today, dimensions: here, figure_key: '["x"]' }, 403);
      await post('/api/reports/export.csv', who, { report_code: 'R14', as_of: today, dimensions: here }, 403);
    }
    await run('employee', here, today, 403);
    assert.equal((await post('/api/reports/run', 'it', { report_code: 'R12', as_of: today, dimensions: here })).report_code, 'R12'); // IT still reads the ageing counts
  });

  await check('the quarter slice is applied before the 500-unit cap: an oversize model narrows by quarter, and the refused run still names the joiner half', async () => {
    const BULK = `Synthetic bulk laptop ${suffix}`, bulk = [{ dimension: 'model_sku', value: BULK }];
    const next = await unit('BULKNEXT', 10, BULK, 40), far = await unit('BULKFAR', 10, BULK, 300);
    await owner.query(`INSERT INTO asset(asset_id,asset_tag,serial_number,asset_class_code,model,person_issuable,location_bound,data_bearing,config_source_code,config_captured_at,purchase_date,active)
      SELECT gen_random_uuid(),$1||n,$2||n,10,$3,true,false,false,10,clock_timestamp(),(($4::date - interval '5 years')::date - 400),true FROM generate_series(1,499) n`, [`R4W-BULK-${short}-`, `R4WBULK${short}`, BULK, today]);
    // Positive control: 499 overdue units and two dated ones are 501 rows, one past the cap.
    assert.equal((await owner.query('SELECT count(*)::int n FROM asset WHERE model=$1', [BULK])).rows[0].n, 501);
    const refused = await run('finance', bulk);
    assert.deepEqual(wave(refused), []); assert.deepEqual(markers(refused), ['source_limit', ...STANDING]);
    assert.match(await post('/api/reports/export.csv', 'finance', { report_code: 'R14', as_of: today, dimensions: bulk }), /OMITTED wave:joiner/);
    assert.deepEqual(wave(await run('finance', [...bulk, { dimension: 'time', value: next.due_on }])), [[periodOf(next.due_on), 'City not recorded', BULK, 1, null]]);
    // Two quarters select both dated units when they fall in different quarters, and never an overdue one.
    const both = wave(await run('finance', [...bulk, { dimension: 'time', value: next.due_on }, { dimension: 'time', value: far.due_on }]));
    assert.equal(both.reduce((n, row) => n + row[3], 0), 2); assert.ok(both.every(row => row[0] !== OVERDUE));
    // A quarter that holds only overdue units is an empty slice, stated, not a refusal.
    const past = (await owner.query(`SELECT (($1::date - interval '5 years')::date - 400 + interval '5 years')::date::text d`, [today])).rows[0].d;
    const none = await run('finance', [...bulk, { dimension: 'time', value: past }]);
    assert.deepEqual(wave(none), []); assert.ok(markers(none).includes('source:asset_age') && !markers(none).includes('source_limit'));
  });

  await check('itam_app cannot clear or rewrite the forecast tables, so a stored wave was never an option for this reader', async () => {
    await writer.transaction(tx => tx.query('SELECT count(*) FROM forecast_report')); // positive control: the role reads the table
    await assert.rejects(writer.transaction(tx => tx.query('DELETE FROM forecast_report')), /permission denied for table forecast_report/);
    await assert.rejects(writer.transaction(tx => tx.query("UPDATE hiring_plan_snapshot SET plan_source='x'")), /permission denied for table hiring_plan_snapshot/);
  });

  assert.ok(readOnly.length > 0 && readOnly.every(flag => flag === 'on'));
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'R14 replacement wave through the report portal and HTTP routes under itam_app; custody by the movement service; synthetic units and prices only',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, checks: results.length, results, failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null, stack: error.stack }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([app.close(), owner.end(), pool.end()]);
}
