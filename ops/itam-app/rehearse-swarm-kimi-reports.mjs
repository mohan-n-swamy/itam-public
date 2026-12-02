// kimi-reports real-PG acceptance: S37 reports, S31 archive, S39 bulk jobs over
// HTTP and the runner. Explicit disposable local database only; never reads
// DATABASE_URL. Root creates the database (itam_rehearsal_kimi_reports_<suffix>)
// with reviewed migrations; run after a fresh `npm run build` so dist/ matches
// src/. Bulk upload/dry-run/confirm/execute are driven through the bulk-runner
// service functions directly (their HTTP routes live in root-owned
// admin-routes.ts); parse, validate and every read go through this lane's
// bulk-routes.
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
import { registerMoneyRoutes } from '../../dist/http/routes/money-routes.js';
import { createArchivePortal } from '../../dist/services/archive-portal.js';
import { registerArchiveRoutes } from '../../dist/http/routes/archive-routes.js';
import { createBulkPortal } from '../../dist/services/bulk-portal.js';
import { registerBulkRoutes } from '../../dist/http/routes/bulk-routes.js';
import {
  confirmJob, dryRunJob, executeJob, uploadJob, BulkExecutionUnconfirmedError,
} from '../../dist/services/bulk-runner.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { createBulkPortalTx } from '../../dist/db/adapters/bulk-adapters.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createReconciliationPortal } from '../../dist/services/reconciliation-portal.js';
import { POLICY_DIALS, readReconciliationCoveragePolicy } from '../../dist/services/policy-publication.js';
import { activeEmployee } from '../../dist/http/google-auth.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_kimi_reports_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const appRole = { ...pool, transaction: (work) => pool.transaction(async (tx) => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  return work(tx);
}) };

const suffix = randomUUID();
const people = Object.fromEntries(['it', 'finance', 'employee']
  .map((name) => [name, `kimi-reports-${name}-${suffix}`]));
const CITY = 'Reports City';
const locationId = randomUUID();
const locationName = `Kimi reports ${suffix}`;
const assets = { stockA: randomUUID(), stockB: randomUUID(), ageDated: randomUUID(), ageUndated: randomUUID(), mergedInto: randomUUID(), merged: randomUUID(), inactive: randomUUID() };
const bulkAssets = { ok1: randomUUID(), ok2: randomUUID(), haltA: randomUUID(), haltB: randomUUID() };
const tag = (name) => `KREP-${name}-${suffix.replaceAll('-', '').slice(0, 8).toUpperCase()}`;
const bulkTag = { ok1: tag('ok1'), ok2: tag('ok2'), haltA: tag('haltA'), haltB: tag('haltB') };
const results = [];
let stage = 'setup';
const figureForLocation = (figures) => figures.find((figure) => {
  try {
    const parts = JSON.parse(figure.key);
    return Array.isArray(parts) && parts.at(-1) === locationName;
  } catch {
    return false;
  }
});

const app = Fastify();
const resolvePerson = async (request) => {
  const role = request.headers['x-kimi-fixture'];
  if (typeof role !== 'string' || !people[role]) throw new Error('Synthetic session absent');
  return people[role];
};
registerReportRoutes(app, { reports: createReportPortal({ db: appRole, bindEngine: createReportEngineTx }), resolvePerson });
// POST /api/reports/slices is owned by money-routes.ts in the composed app.
// Keep this rehearsal composed: report-routes.ts deliberately omits that POST
// to prevent Fastify duplicate registration. Other money handlers are inert
// stubs because this lane exercises only the shared slice-save contract.
const reportPortal = createReportPortal({ db: appRole, bindEngine: createReportEngineTx });
registerMoneyRoutes(app, {
  resolvePerson,
  getAggregateBudgetPosition: async () => { throw new Error('unused in reports rehearsal'); },
  getBookValue: async () => { throw new Error('unused in reports rehearsal'); },
  getFleetRunRate: async () => { throw new Error('unused in reports rehearsal'); },
  getOrphanSpend: async () => { throw new Error('unused in reports rehearsal'); },
  getBudgetPosition: async () => { throw new Error('unused in reports rehearsal'); },
  getCoverageToday: async () => { throw new Error('unused in reports rehearsal'); },
  getHistory: async () => { throw new Error('unused in reports rehearsal'); },
  getDocument: async () => { throw new Error('unused in reports rehearsal'); },
  saveSlice: async (input) => {
    const saved = await reportPortal.saveSlice({ name: input.name, dimensions: input.dimensions }, input.owner_person_id);
    return { ...saved, slice: { ...saved.slice, created_at: new Date(saved.slice.created_at) } };
  },
  getForecast: async () => { throw new Error('unused in reports rehearsal'); },
});
registerArchiveRoutes(app, { archive: createArchivePortal(appRole), resolvePerson });

// The bulk runner deps: real PG writes, a rehearsal validator/dry-run pair for
// 'Asset transfer between sites', and a movement apply that writes real
// movement rows. The 'bad' tag's apply throws, exercising halted recovery.
const bulkDb = createBulkRunnerDb(appRole);
const findAssetByTag = async (assetTag) => {
  const rows = await appRole.transaction(async (tx) =>
    (await tx.query('SELECT asset_id FROM itam.asset WHERE asset_tag=$1 AND active', [assetTag])).rows);
  return rows.length === 1 ? rows[0].asset_id : null;
};
const transferRow = (assetTag, fail = false) => ({ natural_key_value: assetTag,
  data: { asset_tag: assetTag, to_location: locationName, ...(fail ? { simulate_failure: true } : {}) } });
// rigor: small — root feedback follow-up: capture the actor arg so a rehearsal
// check can assert it equals the seeded authorized IT identity, not invent a fixture.
const bulkMovementActorsSeen = [];
const bulkRunnerDeps = {
  db: bulkDb,
  validators: {
    'Asset transfer between sites': async (row) =>
      (await findAssetByTag(row.natural_key_value)) !== null
        ? { ok: true }
        : { ok: false, reason: 'no active asset carries this tag' },
  },
  dryRunComputers: {
    'Asset transfer between sites': async (row) => ({
      natural_key_value: row.natural_key_value, outcome: 'updated', reason: null,
      before: null, after: { custodian_location: locationName },
    }),
  },
  singleItemServices: {
    movement: {
      // rigor: small — additive actor param on an already-planned, already-tested seam.
      apply: async (_tx, row, actor) => {
        bulkMovementActorsSeen.push(actor);
        if (row.data.simulate_failure === true) throw new Error('synthetic write failure');
        const assetId = await findAssetByTag(row.natural_key_value);
        if (!assetId) throw new Error('apply refused: no active asset carries this tag');
        return appRole.transaction(async (tx) => {
          const movement = await createMovementDb(tx).applyMovement({
            asset_id: assetId, from_state_code: null, to_state_code: 110, action_code: 140,
            custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
            actor_kind_code: 10, actor_id: actor, origin_system_code: 10, movement_kind_code: 30,
            event_at: new Date(), attribute_delta: null,
          });
          return { movement_row_id: movement?.movement_id ?? null, audit_row_id: null };
        });
      },
    },
  },
};
// rigor: small — root feedback follow-up, additive rehearsal assertion only.
registerBulkRoutes(app, { bulk: createBulkPortal({ db: appRole, bindReader: createBulkPortalTx }), bulkRunner: bulkRunnerDeps, resolvePerson });

async function check(name, work) { stage = name; await work(); results.push({ name, result: 'PASS' }); }
async function get(path, actor = 'it', status = 200) {
  const response = await app.inject({ method: 'GET', url: path, headers: actor ? { 'x-kimi-fixture': actor } : {} });
  assert.equal(response.statusCode, status, `GET ${path}: ${response.body}`);
  return response.json();
}
async function post(path, body, actor = 'it', status = 200) {
  const response = await app.inject({ method: 'POST', url: path,
    headers: actor ? { 'x-kimi-fixture': actor } : {}, payload: body });
  assert.equal(response.statusCode, status, `POST ${path}: ${response.body}`);
  return response.json();
}
const today = indiaToday();

try {
  await owner.connect();
  for (const [index, name] of ['it', 'finance', 'employee'].entries()) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,
      office_city,date_of_joining) VALUES ($1,$2,$3,'Acceptance',$4,'active',$5,'2026-09-01')`,
    [people[name], `KIMI-R-${suffix}-${index}`, `Kimi ${name}`, `kimi-r-${name}-${suffix}@example.invalid`, CITY]);
  }
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,
    date_of_joining,date_of_exit) VALUES ($1,$2,'Kimi exited',$3,'exited',$4,'2024-01-01','2026-06-01')`,
    [`kimi-reports-exited-${suffix}`, `KIMI-R-X-${suffix}`, `kimi-r-exited-${suffix}@example.invalid`, CITY]);
  for (const [name, role] of Object.entries({ it: 10, finance: 40 })) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,$2)', [people[name], role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT (source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status=EXCLUDED.status`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES ($1,$2,$3)', [locationId, locationName, CITY]);

  for (const [key, id] of Object.entries({ stockA: assets.stockA, stockB: assets.stockB, mergedInto: assets.mergedInto })) {
    await owner.query('INSERT INTO asset(asset_id,asset_tag,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,$3,10,true,false,false)',
      [id, tag(key), `KRS-${suffix.replaceAll('-', '').slice(0, 10)}-${key}`]);
  }
  await owner.query("INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,model,purchase_date,config_source_code,config_captured_at) VALUES($1,$2,10,true,false,false,$3,CURRENT_DATE - interval '6 months',10,CURRENT_DATE)",
    [assets.ageDated, tag('age-dated'), 'No custody dated | pipe']);
  await owner.query('INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,model,config_source_code,config_captured_at) VALUES($1,$2,10,true,false,false,$3,10,CURRENT_DATE)',
    [assets.ageUndated, tag('age-undated'), 'No custody undated']);
  await owner.query('INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,merged_into_id) VALUES($1,$2,10,true,false,false,$3)',
    [assets.merged, tag('merged'), assets.mergedInto]);
  await owner.query('INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,active) VALUES($1,$2,10,true,false,false,false)',
    [assets.inactive, tag('inactive')]);
  for (const [name, id] of Object.entries(bulkAssets)) {
    await owner.query('INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [id, tag(name)]);
  }
  // Location custody for the two stock assets, and a movement trail on the merged one.
  for (const id of [assets.stockA, assets.stockB, assets.merged]) {
    await appRole.transaction((tx) => createMovementDb(tx).applyMovement({
      asset_id: id, from_state_code: null, to_state_code: 110, action_code: 140,
      custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
      actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 30,
      event_at: new Date(Date.now() - 60_000), attribute_delta: null,
    }));
  }

  // -- S37 reports -----------------------------------------------------------
  let sliceId;
  await check('catalogue lists 31 reports with the twenty-one source-backed codes computable', async () => {
    const catalogue = await get('/api/reports/catalogue', 'finance');
    assert.equal(catalogue.reports.length, 31);
    // IT holds no money role: R10, R11 and R16 are listed to it as omitted, never as runnable.
    assert.deepEqual((await get('/api/reports/catalogue')).reports.filter((r) => r.availability === 'computable').map((r) => r.report_code), ['R2', 'R3', 'R4', 'R12', 'R15', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R24', 'R25', 'R26', 'R27', 'R29', 'R31']);
    assert.deepEqual(catalogue.reports.filter((r) => r.availability === 'computable').map((r) => r.report_code), ['R2', 'R3', 'R4', 'R10', 'R11', 'R12', 'R14', 'R15', 'R16', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R24', 'R25', 'R26', 'R27', 'R29', 'R31']);
    await get('/api/reports/catalogue', 'employee', 403);
  });

  // rigor: small — root task follow-up: real-PG acceptance for the direct
  // (no saved_slice_id) run path, before any slice exists, so the check
  // proves nothing was persisted as a side effect of running unscoped.
  await check('direct run with no saved_slice_id: visible empty scope, expected figures, drill and export match; no slice persisted', async () => {
    const beforeSlices = await get('/api/reports/slices');
    assert.equal(beforeSlices.slices.length, 0, `slices already exist before any save: ${JSON.stringify(beforeSlices.slices)}`);
    const run = await post('/api/reports/run', { report_code: 'R4', as_of: today });
    assert.equal(run.omissions.length, 0);
    assert.deepEqual(run.slice.dimensions, [], `direct run must show its scope as empty, not omitted: ${JSON.stringify(run.slice)}`);
    const figure = figureForLocation(run.figures);
    assert.ok(figure, `no R4 figure for ${locationName}: ${JSON.stringify(run.figures)}`);
    assert.equal(figure.count, 2);
    const drill = await post('/api/reports/drilldown', { report_code: 'R4', figure_key: figure.key, as_of: today });
    assert.equal(drill.total, 2);
    assert.deepEqual(drill.members.map((m) => m.asset_id).sort(), [assets.stockA, assets.stockB].sort());
    const exportResponse = await app.inject({ method: 'POST', url: '/api/reports/export.csv',
      headers: { 'x-kimi-fixture': 'it' }, payload: { report_code: 'R4', as_of: today } });
    assert.equal(exportResponse.statusCode, 200, exportResponse.body);
    assert.ok(exportResponse.body.includes(`# as_of=${today}`), `export as_of must match the run's as_of: ${exportResponse.body.slice(0, 200)}`);
    assert.ok(exportResponse.body.includes(figure.key.replaceAll('"', '""')), `export must carry the same figure/scope the run showed: ${exportResponse.body.slice(0, 200)}`);
    const afterSlices = await get('/api/reports/slices');
    assert.equal(afterSlices.slices.length, 0, `a direct run must never persist a slice: ${JSON.stringify(afterSlices.slices)}`);
  });

  await check('R12 includes registry age facts without custody and keeps unknown slices honest', async () => {
    const dated = await post('/api/reports/run', { report_code: 'R12', as_of: today,
      dimensions: [{ dimension: 'model_sku', value: 'No custody dated | pipe' }] });
    assert.deepEqual(dated.omissions, []);
    assert.equal(dated.figures.length, 1);
    assert.equal(dated.figures[0].count, 1);
    assert.equal(JSON.parse(dated.figures[0].key).at(-1), '0-1');
    const datedDrill = await post('/api/reports/drilldown', { report_code: 'R12', figure_key: dated.figures[0].key, as_of: today,
      dimensions: [{ dimension: 'model_sku', value: 'No custody dated | pipe' }] });
    assert.equal(datedDrill.total, 1);
    assert.deepEqual(datedDrill.members, [{ asset_id: assets.ageDated, asset_tag: tag('age-dated'), serial_number: null, model: 'No custody dated | pipe', state_code: null }]);

    const undated = await post('/api/reports/run', { report_code: 'R12', as_of: today,
      dimensions: [{ dimension: 'model_sku', value: 'No custody undated' }] });
    assert.deepEqual(undated.omissions, []);
    assert.equal(undated.figures.length, 1);
    assert.equal(undated.figures[0].count, 1);
    assert.equal(JSON.parse(undated.figures[0].key).at(-1), 'undated');
    const undatedDrill = await post('/api/reports/drilldown', { report_code: 'R12', figure_key: undated.figures[0].key, as_of: today,
      dimensions: [{ dimension: 'model_sku', value: 'No custody undated' }] });
    assert.equal(undatedDrill.total, 1);
    assert.deepEqual(undatedDrill.members, [{ asset_id: assets.ageUndated, asset_tag: tag('age-undated'), serial_number: null, model: 'No custody undated', state_code: null }]);

    for (const dimension of ['city', 'department']) {
      const scoped = await post('/api/reports/run', { report_code: 'R12', as_of: today, dimensions: [
        { dimension: 'model_sku', value: 'No custody dated | pipe' }, { dimension, value: dimension === 'city' ? CITY : 'No such department' },
      ] });
      assert.deepEqual(scoped.figures, [], `R12 must not invent a ${dimension} for an asset without that source fact`);
      assert.deepEqual(scoped.omissions, []);
    }
  });

  await check('multiple values for one dimension are ORed while drill and export keep the same scope', async () => {
    const dimensions = [
      { dimension: 'location', value: locationName },
      { dimension: 'location', value: `not-${locationName}` },
    ];
    const run = await post('/api/reports/run', { report_code: 'R4', as_of: today, dimensions });
    assert.deepEqual(run.slice.dimensions.map(({ dimension, value }) => ({ dimension, value })), dimensions);
    const figure = figureForLocation(run.figures);
    assert.ok(figure, `no R4 figure for ${locationName}: ${JSON.stringify(run.figures)}`);
    assert.equal(figure.count, 2);
    const drill = await post('/api/reports/drilldown', { report_code: 'R4', figure_key: figure.key, as_of: today, dimensions });
    assert.equal(drill.total, 2);
    assert.deepEqual(drill.members.map((m) => m.asset_id).sort(), [assets.stockA, assets.stockB].sort());
    const exported = await app.inject({ method: 'POST', url: '/api/reports/export.csv',
      headers: { 'x-kimi-fixture': 'it' }, payload: { report_code: 'R4', as_of: today, dimensions } });
    assert.equal(exported.statusCode, 200, exported.body);
    assert.ok(exported.body.includes(figure.key.replaceAll('"', '""')), `export must keep the multi-value scope: ${exported.body.slice(0, 200)}`);
  });

  await check('save slice, run R4, drill its figure, export the CSV', async () => {
    const saved = await post('/api/reports/slices', { name: `all-fleet-${suffix}`, dimensions: [] }, 'it', 201);
    sliceId = saved.saved_slice_id ?? saved.slice?.saved_slice_id;
    assert.ok(sliceId, `slice id missing: ${JSON.stringify(saved)}`);
    const slices = await get('/api/reports/slices');
    assert.ok(slices.slices.some((row) => row.saved_slice_id === sliceId));
    const run = await post('/api/reports/run', { saved_slice_id: sliceId, report_code: 'R4', as_of: today });
    assert.equal(run.omissions.length, 0);
    const figure = figureForLocation(run.figures);
    assert.ok(figure, `no R4 figure for ${locationName}: ${JSON.stringify(run.figures)}`);
    assert.equal(figure.count, 2);
    const drill = await post('/api/reports/drilldown', { saved_slice_id: sliceId, report_code: 'R4', figure_key: figure.key, as_of: today });
    assert.equal(drill.total, 2);
    assert.deepEqual(drill.members.map((m) => m.asset_id).sort(), [assets.stockA, assets.stockB].sort());
    const exportResponse = await app.inject({ method: 'POST', url: '/api/reports/export.csv',
      headers: { 'x-kimi-fixture': 'it' }, payload: { saved_slice_id: sliceId, report_code: 'R4', as_of: today } });
    assert.equal(exportResponse.statusCode, 200, exportResponse.body);
    assert.ok(exportResponse.body.includes('figure_key,count,computed_at,evidence_refs'));
  });

  await check('another user slice run is a 404, and a historical as-of is an omission', async () => {
    const foreign = await post('/api/reports/slices', { name: `finance-${suffix}`, dimensions: [] }, 'finance', 201);
    const foreignId = foreign.saved_slice_id ?? foreign.slice?.saved_slice_id;
    await post('/api/reports/run', { saved_slice_id: foreignId, report_code: 'R4', as_of: today }, 'it', 404);
    const historical = await post('/api/reports/run', { saved_slice_id: sliceId, report_code: 'R4', as_of: '2026-01-01' });
    assert.equal(historical.figures.length, 0);
    assert.ok(historical.omissions.some((o) => o.reason.includes('N50')));
  });

  await check('R19 stage durations use immutable transitions; run/drill/CSV retain department scope and fulfilled outcome', async () => {
    const requestId = randomUUID(), department = `Timing-${suffix}`;
    await owner.query('UPDATE people_employee SET departments_hierarchy=$2 WHERE person_id=$1',[people.employee, department]);
    const created = new Date(Date.now()-120000);
    await owner.query(`INSERT INTO request(request_id,idempotency_key,requester_employee_id,trigger_code,created_at) VALUES($1,$2,$3,50,$4)`,[requestId,randomUUID(),people.employee,created]);
    let from=205;
    for (const [index,to] of [210,220,230,250,265].entries()) {
      await owner.query(`INSERT INTO request_event(request_id,event_kind,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta) VALUES($1,'transition',$2,$3,$4,10,10,$5,'{}')`,[requestId,from,to,people.it,new Date(created.getTime()+(index+1)*10000)]); from=to;
    }
    const body={report_code:'R19',as_of:today,dimensions:[{dimension:'department',value:department}]};
    const run=await post('/api/reports/run',body);
    assert.deepEqual(run.omissions,[]);
    const outcome=run.figures.find(f=>JSON.parse(f.key).includes('fulfilled cycle'));
    assert.equal(outcome.metric.value,40); assert.equal(outcome.metric.unit,'seconds');
    const drill=await post('/api/reports/drilldown',{...body,figure_key:outcome.key});
    assert.equal(drill.total,1); assert.equal(drill.evidence_rows[0].fields.request_id,requestId);
    const csv=await app.inject({method:'POST',url:'/api/reports/export.csv',headers:{'x-kimi-fixture':'it'},payload:body});
    assert.equal(csv.statusCode,200); assert.ok(csv.body.includes(requestId)); assert.ok(csv.body.includes('metric_value,metric_unit'));
    const other=await post('/api/reports/run',{...body,dimensions:[{dimension:'department',value:'absent'}]}); assert.deepEqual(other.figures,[]);
  });

  await check('R26 uses safe audit evidence, preserves scoped export and refuses Finance run/drill/export', async () => {
    const auditId=randomUUID();
    await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta) VALUES($1,10,$2,140,10,$3,clock_timestamp()-interval '1 second',clock_timestamp()-interval '1 second',$4::jsonb)`,[auditId,people.it,assets.stockA,JSON.stringify({after:{ram_gb:16,private_note:'NOT-FOR-REPORT-EXPORT'}})]);
    const body={report_code:'R26',as_of:today,dimensions:[{dimension:'time',value:today}]};
    const run=await post('/api/reports/run',body); const evidence=run.evidence_rows.find(e=>e.id===auditId);
    assert.equal(evidence.fields.actor_person_id,people.it); assert.ok(evidence.fields.changed_fields.includes('ram_gb'));
    assert.ok(!JSON.stringify(run).includes('NOT-FOR-REPORT-EXPORT'));
    const figure=run.figures.find(f=>JSON.parse(f.key).includes(`human:${people.it}`));
    const drill=await post('/api/reports/drilldown',{...body,figure_key:figure.key}); assert.ok(drill.evidence_rows.some(e=>e.id===auditId));
    const csv=await app.inject({method:'POST',url:'/api/reports/export.csv',headers:{'x-kimi-fixture':'it'},payload:body});
    assert.equal(csv.statusCode,200); assert.ok(csv.body.includes(auditId)); assert.ok(!csv.body.includes('NOT-FOR-REPORT-EXPORT'));
    await post('/api/reports/run',body,'finance',403);
    await post('/api/reports/drilldown',{...body,figure_key:figure.key},'finance',403);
    await post('/api/reports/export.csv',body,'finance',403);
  });

  await check('R17 reads actual closed reconciliation reports and comparable-cycle drift; own close receipt is not stale', async () => {
    const policyId=randomUUID(), auditId=randomUUID();
    const head=(await owner.query('SELECT version_id,dial_values FROM policy_publication ORDER BY publication_number DESC LIMIT 1')).rows[0];
    const dials={...Object.fromEntries(POLICY_DIALS.map(d=>[d.key,null])),...head?.dial_values,'reconciliation.minimum_coverage_percent':100};
    await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta) VALUES($1,10,$2,400,400,$3,clock_timestamp(),clock_timestamp(),'{}')`,[auditId,people.it,policyId]);
    await owner.query(`INSERT INTO policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
      VALUES($1,$2,(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date,clock_timestamp(),clock_timestamp()-interval '1 second',$3,'Synthetic report rehearsal',$4::jsonb,$5,$6,'{}')`,[policyId,head?.version_id??null,people.it,JSON.stringify(dials),auditId,randomUUID()]);
    const recon=createReconciliationPortal(appRole,readReconciliationCoveragePolicy), cycles=[];
    const command=(operation,rest)=>({operation,idempotency_key:randomUUID(),reason:'Synthetic report evidence',...rest});
    for(let n=0;n<2;n++) {
      const opened=await recon.execute(command('open',{asset_ids:[assets.stockA,assets.stockB],site_ids:[locationId],scanner_person_ids:[people.it],window_start:new Date(Date.now()-60000).toISOString(),window_end:new Date(Date.now()+60000).toISOString()}),people.it);
      const cycle_id=opened.cycle_id; cycles.push(cycle_id);
      await recon.execute(command('walk_start',{cycle_id,location_id:locationId}),people.it);
      for (const asset_id of [assets.stockA,assets.stockB]) {
        const serial=(await owner.query('SELECT serial_number FROM asset WHERE asset_id=$1',[asset_id])).rows[0].serial_number;
        await recon.execute(command('scan',{cycle_id,location_id:locationId,serial_number:serial,custodian_person_id:null,physically_present:true,custodian_checked:true,observed_at:new Date().toISOString()}),people.it);
      }
      await recon.execute(command('walk_complete',{cycle_id,location_id:locationId}),people.it);
      await recon.execute(command('close',{cycle_id}),people.it);
      assert.equal((await recon.detail(cycle_id,people.it)).accuracy.status,'published');
    }
    const body={report_code:'R17',as_of:today,dimensions:[{dimension:'location',value:locationId}]};
    const run=await post('/api/reports/run',body);
    assert.equal(run.figures.filter(f=>f.metric?.unit==='percent').length,2,JSON.stringify(run));
    assert.deepEqual(run.figures.filter(f=>f.metric?.unit==='percent').map(f=>f.metric.value),[100,100]);
    const drift=run.figures.find(f=>f.metric?.unit==='percentage_points'); assert.equal(drift.metric.value,0);
    const drill=await post('/api/reports/drilldown',{...body,figure_key:drift.key}); assert.deepEqual(drill.evidence_rows.map(e=>e.id),cycles);
    const csv=await app.inject({method:'POST',url:'/api/reports/export.csv',headers:{'x-kimi-fixture':'it'},payload:body}); assert.equal(csv.statusCode,200); assert.ok(cycles.every(id=>csv.body.includes(id)));
  });

  await check('R21/R25 preserve actual seat allocation, unknown pools and source authorization',async()=>{
    const product=`reports-product-${suffix}`, unknown=`reports-unknown-${suffix}`, event=randomUUID();
    await owner.query(`INSERT INTO software_product_event(event_id,product_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code,reason,actor_person_id,event_at,recorded_at)
      VALUES($1,$2,'Report Editor','fixture-vendor','Fixture vendor',$3,'editor','none','IN','none','manual',1210,10,'Synthetic report fixture',$3,clock_timestamp(),clock_timestamp())`,[event,product,people.it]);
    await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code)
      SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code FROM software_product_event WHERE event_id=$1`,[event]);
    await owner.query(`INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,10,2,clock_timestamp())`,[product]);
    for(const id of [product,unknown]){
      const eid=randomUUID();await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,vendor_seat_external_id,event_at,recorded_at) VALUES($1,10,$2,$3,'observed-seat',clock_timestamp(),clock_timestamp())`,[eid,id,people.employee]);
      await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,assignment_source_code,seat_state_code,last_event_id) VALUES($1,$2,'observed-seat',clock_timestamp(),20,1330,$3)`,[id,people.employee,eid]);
    }
    const body={report_code:'R21',as_of:today,dimensions:[{dimension:'software_product',value:product}]};
    const run=await post('/api/reports/run',body);assert.equal(run.figures.find(f=>f.metric)?.metric.value,50);
    assert.equal(run.figures.find(f=>f.key.includes('free pool')).count,1);
    const figure=run.figures.find(f=>f.metric),drill=await post('/api/reports/drilldown',{...body,figure_key:figure.key});assert.ok(drill.evidence_rows.some(e=>e.kind==='licence_seat'&&e.fields.seat_state_code===1330));
    const missing=await post('/api/reports/run',{...body,dimensions:[{dimension:'software_product',value:unknown}]});assert.ok(missing.omissions.some(o=>o.marker===`pool:${unknown}`));
    await post('/api/reports/run',body,'finance',403);
    await post('/api/reports/run',{...body,report_code:'R25'},'it',403);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,50)',[people.it]);
    const access=await post('/api/reports/run',{...body,report_code:'R25'});assert.ok(access.evidence_rows.some(e=>e.kind==='licence_seat'));assert.ok(access.omissions.some(o=>o.marker==='itam_roles'));
    const allAccess=await post('/api/reports/run',{report_code:'R25',as_of:today});assert.ok(allAccess.evidence_rows.some(e=>e.kind==='role_grant'&&e.fields.person_id===people.it));
    const csv=await app.inject({method:'POST',url:'/api/reports/export.csv',headers:{'x-kimi-fixture':'it'},payload:{report_code:'R25',as_of:today}});assert.equal(csv.statusCode,200);assert.ok(csv.body.includes('role_grant'));
  });
  await check('R24 effective correction history survives event-day scope and exports safe evidence',async()=>{
    const original=randomUUID(),correction=randomUUID();
    await owner.query(`INSERT INTO wipe_disposal_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at) VALUES($1,$2,20,10,$3,clock_timestamp()-interval '2 days',clock_timestamp()-interval '2 days')`,[original,assets.stockA,people.it]);
    await owner.query(`INSERT INTO wipe_disposal_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at,corrects_event_id) VALUES($1,$2,20,10,$3,clock_timestamp()-interval '1 second',clock_timestamp()-interval '1 second',$4)`,[correction,assets.stockA,people.it,original]);
    const eventDay=(await owner.query(`SELECT (event_at AT TIME ZONE 'Asia/Kolkata')::date::text AS day FROM wipe_disposal_event WHERE event_id=$1`,[original])).rows[0].day;
    const body={report_code:'R24',as_of:today,dimensions:[{dimension:'time',value:eventDay}]},run=await post('/api/reports/run',body);
    const evidence=run.evidence_rows.find(e=>e.id===original);assert.equal(evidence.fields.evidence_status,'superseded evidence');assert.equal(evidence.fields.correction_event_ids,correction);
    const figure=run.figures.find(f=>f.key.includes('superseded evidence'));const drill=await post('/api/reports/drilldown',{...body,figure_key:figure.key});assert.ok(drill.evidence_rows.some(e=>e.id===original));
    const csv=await app.inject({method:'POST',url:'/api/reports/export.csv',headers:{'x-kimi-fixture':'it'},payload:body});assert.equal(csv.statusCode,200);assert.ok(csv.body.includes(correction));
    await post('/api/reports/run',body,'finance',403);
  });

  // -- S31 archive -----------------------------------------------------------
  await check('archive lists merged, inactive and exited rows with the coverage basis', async () => {
    const page = await get('/api/archive?limit=50');
    const ids = page.items.map((row) => row.id);
    assert.ok(ids.includes(assets.merged) && ids.includes(assets.inactive) && ids.includes(`kimi-reports-exited-${suffix}`));
    assert.ok(!ids.includes(assets.stockA), 'an active asset is not an archive entry');
    assert.ok(page.coverage.omitted_entity_kinds.length > 0);
    await get('/api/archive', 'employee', 403);
  });

  await check('archive detail returns the append-only movement trail; a live asset is 404', async () => {
    const detail = await get(`/api/archive/asset/${assets.merged}`);
    assert.equal(detail.entry.disposition, 'merged');
    assert.ok(detail.history.length >= 1);
    assert.ok(detail.history_basis.includes('movement_no_update'));
    await get(`/api/archive/asset/${assets.stockA}`, 'it', 404);
    const person = await get(`/api/archive/person/kimi-reports-exited-${suffix}`);
    assert.equal(person.entry.disposition, 'exited');
  });

  await check('archive CSV export carries the basis header and rows', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/archive/export.csv?limit=100', headers: { 'x-kimi-fixture': 'it' } });
    assert.equal(response.statusCode, 200, response.body);
    assert.ok(response.body.startsWith('# basis='));
    assert.ok(response.body.includes('kind,id,reference,disposition,model_or_title,location_or_city,archived_signal_at'));
  });

  // -- S39 bulk jobs ---------------------------------------------------------
  const jobOk = { job_id: `BJ-KIMI-${suffix.slice(0, 8)}-1`, file_digest: `sha256:kimi-${suffix}`, operation_type: 'Asset transfer between sites',
    declared_scope: 'synthetic rehearsal site', natural_key_column: 'asset_tag', actor: people.it, idempotency_key: randomUUID() };

  await check('upload is idempotent; parse and validate advance through this lane routes', async () => {
    const first = await uploadJob(bulkRunnerDeps, jobOk);
    const replay = await uploadJob(bulkRunnerDeps, { ...jobOk, job_id: `BJ-KIMI-${suffix.slice(0, 8)}-9` });
    assert.equal(replay.job_id, first.job_id);
    const parsed = await post(`/api/bulk/jobs/${jobOk.job_id}/parse`, { column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag' });
    assert.equal(parsed.job_id, jobOk.job_id);
    const outcomes = await post(`/api/bulk/jobs/${jobOk.job_id}/validate`, { rows: [transferRow(bulkTag.ok1), transferRow(bulkTag.ok2)] });
    assert.ok(Array.isArray(outcomes) && outcomes.length === 2);
    const seededItRole = await appRole.transaction(async (tx) => (await tx.query(
      'SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL', [people.it])).rows);
    assert.ok(seededItRole.some(row => Number(row.role_code) === 10), `seeded IT role missing: ${JSON.stringify(seededItRole)}`);
    const raceJob = { ...jobOk, job_id: `BJ-KIMI-${suffix.slice(0, 8)}-R`, idempotency_key: randomUUID() };
    await uploadJob(bulkRunnerDeps, raceJob);
    const raceResponses = await Promise.all([
      app.inject({ method: 'POST', url: `/api/bulk/jobs/${raceJob.job_id}/parse`,
        headers: { 'x-kimi-fixture': 'it' }, payload: { column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag' } }),
      app.inject({ method: 'POST', url: `/api/bulk/jobs/${raceJob.job_id}/parse`,
        headers: { 'x-kimi-fixture': 'it' }, payload: { column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag' } }),
    ]);
    assert.deepEqual(raceResponses.map(response => response.statusCode).sort((a, b) => a - b), [200, 409]);
    const raceStage = await get(`/api/bulk/jobs/${raceJob.job_id}`);
    assert.deepEqual(raceStage.stages.map(row => row.to_stage), ['upload', 'parse']);
  });

  await check('dry-run, confirm, execute apply real rows; detail shows the trail and the unset bar', async () => {
    const rows = [transferRow(bulkTag.ok1), transferRow(bulkTag.ok2)];
    const identity = await appRole.transaction(async (tx) => activeEmployee(
      tx, `kimi-r-it-${suffix}@example.invalid`, people.it));
    assert.ok(identity.roles.includes(10), `activeEmployee roles missing IT: ${JSON.stringify(identity.roles)}`);
    const dryRun = await dryRunJob(bulkRunnerDeps, { job_id: jobOk.job_id, rows, actor: people.it, addressed_scope_count: 2, scope_as_at: new Date() });
    await confirmJob(bulkRunnerDeps, { job_id: jobOk.job_id, dry_run_id: dryRun.dry_run_id, confirmer: people.it, written_reason: 'synthetic acceptance of the rehearsal diff' });
    const executed = await executeJob(bulkRunnerDeps, { job_id: jobOk.job_id, rows, actor: people.it });
    assert.deepEqual(executed.map((row) => row.outcome), ['applied', 'applied']);
    assert.ok(executed.every((row) => row.movement_row_id !== null));
    // rigor: small — root feedback follow-up: prove the single-item handler
    // receives executeJob's own actor, not a default or a row-supplied column.
    assert.deepEqual(bulkMovementActorsSeen, [people.it, people.it],
      `single-item handler must receive executeJob's own actor: ${JSON.stringify(bulkMovementActorsSeen)}`);
    const detail = await get(`/api/bulk/jobs/${jobOk.job_id}`);
    assert.deepEqual(detail.stages.map((row) => row.to_stage), ['upload', 'parse', 'validate', 'dry_run', 'confirm', 'execute', 'result']);
    assert.equal(detail.outcome_counts.applied, 2);
    assert.equal(detail.bar.status, 'refused-unset');
    assert.ok(detail.bar.reason.includes('N58'));
    const bar = await get('/api/bulk/bar');
    assert.equal(bar.bar.status, 'refused-unset');
  });

  await check('a changed execute payload is refused before any write', async () => {
    const jobChanged = { ...jobOk, job_id: `BJ-KIMI-${suffix.slice(0, 8)}-2`, idempotency_key: randomUUID() };
    await uploadJob(bulkRunnerDeps, jobChanged);
    await post(`/api/bulk/jobs/${jobChanged.job_id}/parse`, { column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag' });
    const rows = [transferRow(bulkTag.ok1)];
    await post(`/api/bulk/jobs/${jobChanged.job_id}/validate`, { rows });
    const dryRun = await dryRunJob(bulkRunnerDeps, { job_id: jobChanged.job_id, rows, actor: people.it, addressed_scope_count: 1, scope_as_at: new Date() });
    await confirmJob(bulkRunnerDeps, { job_id: jobChanged.job_id, dry_run_id: dryRun.dry_run_id, confirmer: people.it, written_reason: 'synthetic acceptance' });
    await assert.rejects(
      executeJob(bulkRunnerDeps, { job_id: jobChanged.job_id, rows: [transferRow(bulkTag.ok2)], actor: people.it }),
      BulkExecutionUnconfirmedError,
    );
    const detail = await get(`/api/bulk/jobs/${jobChanged.job_id}`);
    assert.equal(detail.stages.at(-1).to_stage, 'confirm');
  });

  await check('a row-level write failure halts with applied rows retained; failures CSV names the row', async () => {
    const jobHalt = { ...jobOk, job_id: `BJ-KIMI-${suffix.slice(0, 8)}-3`, idempotency_key: randomUUID() };
    await uploadJob(bulkRunnerDeps, jobHalt);
    await post(`/api/bulk/jobs/${jobHalt.job_id}/parse`, { column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag' });
    // haltB passes validation (a real active asset carries the tag) but its
    // apply throws — the halted path: applied rows retained, never rolled back.
    const rows = [transferRow(bulkTag.haltA), transferRow(bulkTag.haltB, true)];
    await post(`/api/bulk/jobs/${jobHalt.job_id}/validate`, { rows });
    const dryRun = await dryRunJob(bulkRunnerDeps, { job_id: jobHalt.job_id, rows, actor: people.it, addressed_scope_count: 2, scope_as_at: new Date() });
    await confirmJob(bulkRunnerDeps, { job_id: jobHalt.job_id, dry_run_id: dryRun.dry_run_id, confirmer: people.it, written_reason: 'synthetic acceptance' });
    const executed = await executeJob(bulkRunnerDeps, { job_id: jobHalt.job_id, rows, actor: people.it });
    assert.deepEqual(executed.map((row) => [row.natural_key_value, row.outcome]),
      [[bulkTag.haltA, 'applied'], [bulkTag.haltB, 'failed to write']]);
    const detail = await get(`/api/bulk/jobs/${jobHalt.job_id}`);
    assert.equal(detail.stages.at(-1).to_stage, 'halted');
    const response = await app.inject({ method: 'GET', url: `/api/bulk/jobs/${jobHalt.job_id}/failures.csv`, headers: { 'x-kimi-fixture': 'it' } });
    assert.equal(response.statusCode, 200, response.body);
    assert.ok(response.body.includes(bulkTag.haltB));
    const outcomeRows = await get(`/api/bulk/jobs/${jobHalt.job_id}/results?stage=execute`);
    assert.equal(outcomeRows.outcomes.length, 2);
    await get('/api/bulk/jobs', 'employee', 403);
  });


  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: stage, checks: results.length, results, message: error.message, code: error.code, detail: error.detail, where: error.where }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await app.close(); await pool.end(); await owner.end(); }
