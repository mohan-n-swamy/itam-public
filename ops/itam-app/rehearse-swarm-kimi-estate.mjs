// kimi-estate real-PG acceptance: estate reads + reconciliation drive over HTTP.
// Explicit disposable local database only; never reads DATABASE_URL. Root creates the
// database (itam_rehearsal_kimi_estate_<suffix>) with reviewed migrations; run after a
// fresh `npm run build` so dist/ matches src/.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createEstatePortal } from '../../dist/services/estate-portal.js';
import { registerEstateRoutes } from '../../dist/http/routes/estate-routes.js';
import { createReconciliationPortal } from '../../dist/services/reconciliation-portal.js';
import { registerReconciliationRoutes } from '../../dist/http/routes/reconciliation-routes.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_kimi_estate_[a-z0-9_]+$/);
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
const people = Object.fromEntries(['employee', 'it', 'security', 'finance', 'sysadmin']
  .map((name) => [name, `kimi-estate-${name}-${suffix}`]));
const CITY = 'Recon City';
const locations = [randomUUID(), randomUUID()];
const locationName = [`Kimi alpha ${suffix}`, `Kimi beta ${suffix}`];
const assets = { held: randomUUID(), stock: randomUUID(), identityless: randomUUID(), workbookOnly: randomUUID(), provisional: randomUUID() };
const serial = { held: `KHELD${suffix.replaceAll('-', '').toUpperCase()}`, stock: `KSTOCK${suffix.replaceAll('-', '').toUpperCase()}` };
const policyFixture = randomUUID();
const results = [];
let stage = 'setup';

// Test-only published-policy fixture read through the real injected reader contract
// (tx, decisionAt). Not a production dial; every run uses a distinct fixture id.
const readPolicy = async (tx, _decisionAt) => {
  const row = (await tx.query('SELECT version_id,minimum_coverage_percent FROM itam.rehearsal_coverage_policy WHERE fixture_id=$1', [policyFixture])).rows[0];
  return row ? { version_id: row.version_id, minimum_coverage_percent: Number(row.minimum_coverage_percent) } : null;
};

const app = Fastify();
registerEstateRoutes(app, { estate: createEstatePortal(appRole), resolvePerson: async (request) => {
  const role = request.headers['x-kimi-fixture'];
  if (typeof role !== 'string' || !people[role]) throw new Error('Synthetic session absent');
  return people[role];
} });
const portal = createReconciliationPortal(appRole, readPolicy);
registerReconciliationRoutes(app, { ...portal, resolvePerson: async (request) => {
  const role = request.headers['x-kimi-fixture'];
  if (typeof role !== 'string' || !people[role]) throw new Error('Synthetic session absent');
  return people[role];
} });

async function check(name, work) { stage = name; await work(); results.push({ name, result: 'PASS' }); }
async function get(path, actor = 'it', status = 200) {
  const response = await app.inject({ method: 'GET', url: path, headers: actor ? { 'x-kimi-fixture': actor } : {} });
  assert.equal(response.statusCode, status, `GET ${path}: ${response.body}`);
  return response.json();
}
async function post(body, actor = 'it', status = 200) {
  const response = await app.inject({ method: 'POST', url: '/api/reconciliation/operations',
    headers: actor ? { 'x-kimi-fixture': actor } : {}, payload: body });
  assert.equal(response.statusCode, status, `POST ${body.operation}: ${response.body}`);
  return response.json();
}
const command = (operation, extra = {}) => ({ operation, idempotency_key: randomUUID(), reason: 'Synthetic named physical drive evidence', ...extra });
async function move(asset, person) {
  await appRole.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: null, to_state_code: 110,
    action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locations[0],
    actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 30, event_at: new Date(Date.now() - 120_000), attribute_delta: null }));
  if (person) await appRole.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: 110, to_state_code: 120,
    action_code: 10, custodian_kind_code: 10, custodian_person_id: person, custodian_location_id: null,
    actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 10, event_at: new Date(Date.now() - 60_000), attribute_delta: null }));
}

try {
  await owner.connect();
  await owner.query(`CREATE TABLE IF NOT EXISTS itam.rehearsal_coverage_policy(fixture_id UUID PRIMARY KEY,
    version_id TEXT NOT NULL, minimum_coverage_percent NUMERIC NOT NULL)`);
  await owner.query('GRANT SELECT ON itam.rehearsal_coverage_policy TO itam_app');

  const named = ['employee', 'it', 'security', 'finance', 'sysadmin'];
  for (const [index, name] of named.entries()) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,
      office_city,date_of_joining) VALUES ($1,$2,$3,'Acceptance',$4,'active',$5,'2026-09-01')`,
    [people[name], `KIMI-HR-${suffix}-${index}`, `Kimi ${name}`, `kimi-${name}-${suffix}@example.invalid`, CITY]);
  }
  for (let i = 0; i < 24; i++) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,date_of_joining)
      VALUES ($1,$2,$3,$4,'active',$5,'2026-09-01')`,
    [`kimi-extra-${i}-${suffix}`, `KIMI-X-${suffix}-${i}`, `Extra ${i}`, `kimi-x${i}-${suffix}@example.invalid`, CITY]);
  }
  for (const [name, role] of Object.entries({ it: 10, security: 50, finance: 40, sysadmin: 70 })) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,$2)', [people[name], role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES ($1,$2,$3),($4,$5,$3)',
    [locations[0], locationName[0], CITY, locations[1], locationName[1]]);

  await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [assets.held, serial.held]);
  await owner.query('INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [assets.stock, serial.stock]);
  await owner.query('INSERT INTO asset(asset_id,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,10,true,false,false)', [assets.identityless]);
  await owner.query('INSERT INTO asset(asset_id,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,10,true,false,false)', [assets.workbookOnly]);
  await move(assets.held, people.employee);
  await move(assets.stock, null);
  await move(assets.identityless, null);

  const employeeRow = await owner.query('SELECT hrms_employee_id AS id FROM people_employee WHERE person_id=$1', [people.employee]);
  const payload = Array(17).fill(null); payload[15] = 'Synthetic employee name'; payload[16] = employeeRow.rows[0].id;
  const staged = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
    row_payload,status_raw,site_raw,row_content_hash) VALUES ($1,$2,'Synthetic estate source',1,$3,'In Use',$4,$1) RETURNING staging_row_id`,
  [`kimi-${suffix}`, randomUUID(), JSON.stringify(payload), locationName[0]]);
  await owner.query('INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES ($1,$2,$3,$4)',
    [staged.rows[0].staging_row_id, assets.workbookOnly, '[]', people.it]);

  // Cancelled provisional identity: order -> line -> approval -> provisional (one tx), then cancellation.
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES (1,'synthetic rehearsal sku',false) ON CONFLICT (sku_code) DO NOTHING");
  const docs = [randomUUID(), randomUUID(), randomUUID()];
  for (const doc of docs) {
    await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,total_paise,uploaded_by_actor_id,recorded_at)
      VALUES ($1,10,'Synthetic vendor',100,$2,clock_timestamp())`, [doc, randomUUID()]);
  }
  const vendorId = randomUUID(), vendorEvent = randomUUID(), orderId = randomUUID(), lineId = randomUUID();
  await owner.query('INSERT INTO asset(asset_id,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,10,true,false,false)', [assets.provisional]);
  await owner.query(`INSERT INTO procurement_vendor_event(event_id,vendor_id,previous_event_id,state_code,legal_name,category,contact,
    escalation_contact,payment_terms,service_terms,warranty_counterparty,owner_person_id,reason,actor_person_id)
    VALUES ($1,$2,NULL,1010,'Synthetic vendor','Hardware','Test contact','Test escalation','Net 30','Synthetic terms',false,$3,'Synthetic',$3)`,
  [vendorEvent, vendorId, people.it]);
  await owner.query('BEGIN');
  try {
    await owner.query(`INSERT INTO procurement_order(order_id,reference,vendor_id,vendor_event_id,document_id,demand_reason,
      location_id,ordered_on,currency,actor_person_id) VALUES ($1,$2,$3,$4,$5,'Synthetic demand',$6,CURRENT_DATE,'INR',$7)`,
    [orderId, `KPO-${suffix}`, vendorId, vendorEvent, docs[0], locations[0], people.it]);
    await owner.query(`INSERT INTO procurement_order_line(line_id,order_id,sku_code,asset_class_code,quantity,unit_price_paise,ownership_mode_code)
      VALUES ($1,$2,1,10,1,100,10)`, [lineId, orderId]);
    await owner.query('INSERT INTO procurement_approval(order_id,actor_person_id,evidence_document_id) VALUES ($1,$2,$3)', [orderId, people.it, docs[1]]);
    await owner.query('INSERT INTO procurement_provisional(asset_id,line_id,unit_number,actor_person_id) VALUES ($1,$2,1,$3)', [assets.provisional, lineId, people.it]);
    await owner.query('COMMIT');
  } catch (error) { await owner.query('ROLLBACK'); throw error; }
  await owner.query('INSERT INTO procurement_cancellation(order_id,actor_person_id,evidence_document_id,reason) VALUES ($1,$2,$3,$4)',
    [orderId, people.it, docs[2], 'Synthetic cancellation before receipt']);

  await check('employee reads own holdings with verified and workbook-only evidence, never the directory', async () => {
    const own = await get(`/api/people/${people.employee}/holdings`, 'employee');
    const held = own.items.find((row) => row.asset_id === assets.held);
    assert.equal(held.verified_custody, true); assert.equal(held.held_by_person, true);
    const reported = own.items.find((row) => row.asset_id === assets.workbookOnly);
    assert.equal(reported.verified_custody, false); assert.equal(reported.workbook_reported_assignment, true);
    assert.equal(reported.custody_movement_id, null);
    await get('/api/people', 'employee', 403);
    await get(`/api/people/${people.it}/holdings`, 'employee', 403);
    await get('/api/audit/events', 'employee', 403);
  });

  await check('directory drilldown pages with a real cursor over 29 people', async () => {
    const first = await get('/api/people?limit=25');
    assert.equal(first.items.length, 25); assert.equal(first.total, 29); assert.ok(first.next_cursor);
    const second = await get(`/api/people?limit=25&after=${encodeURIComponent(first.next_cursor)}`);
    assert.equal(second.items.length, 4); assert.equal(second.next_cursor, null);
  });

  await check('finance reads the portfolio but not the directory; security reads audit', async () => {
    await get('/api/people', 'finance', 403);
    await get('/api/audit/events', 'finance', 403);
    const summary = await get('/api/estate/summary', 'finance');
    assert.equal(summary.register_basis, 'active_registered_assets');
    await get('/api/audit/events', 'security');
    await get('/api/locations', 'security');
  });

  await check('cancelled provisional identity is excluded from portfolio counts', async () => {
    const summary = await get('/api/estate/summary', 'finance');
    assert.equal(summary.active_registered_assets, 4);
    const classes = summary.asset_breakdown.reduce((sum, row) => sum + row.count, 0);
    assert.equal(classes, 4);
  });

  await check('location detail keeps verified and unverified counts distinct', async () => {
    const detail = await get(`/api/locations/${locations[0]}`);
    assert.equal(detail.name, locationName[0]);
    const counts = Object.fromEntries(detail.state_counts.map((row) => [row.state_code, row]));
    assert.equal(counts[110].verified_asset_count, 2);
    const stock = await get(`/api/locations/${locations[0]}/stock`);
    assert.equal(stock.items.find((row) => row.asset_id === assets.stock).verified_custody, true);
    assert.equal(stock.items.find((row) => row.asset_id === assets.workbookOnly).workbook_reported_at_location, true);
  });

  let cycleA;
  const windowStart = '2026-01-01T09:00:00+05:30';
  const windowEnd = new Date(Date.now() + 30 * 86400_000).toISOString();
  await check('open accepts an India Jan 1 window and replays the identical attempt', async () => {
    const open = command('open', { site_ids: [locations[0]], asset_ids: [assets.held, assets.stock],
      scanner_person_ids: [people.it], window_start: windowStart, window_end: windowEnd });
    const receipt = await post(open);
    cycleA = receipt.cycle_id;
    const replay = await post(open);
    assert.equal(replay.cycle_id, cycleA); assert.equal(replay.audit_event_id, receipt.audit_event_id);
  });

  await check('compute refuses while the coverage floor is unpublished; raw counts stay readable', async () => {
    const refused = await post(command('compute', { cycle_id: cycleA }), 'it', 422);
    assert.equal(refused.error, 'ReconciliationCoveragePolicyUnavailable');
    const detail = await get(`/api/reconciliation/cycles/${cycleA}`);
    assert.equal(detail.accuracy.status, 'policy_unavailable');
    assert.equal(detail.checklist_count, 2); assert.equal(detail.in_scope_count, 2);
  });

  await check('a non-roster write and a stale session are refused before any mutation', async () => {
    const denied = await post(command('walk_start', { cycle_id: cycleA, location_id: locations[0] }), 'security', 403);
    assert.equal(denied.error, 'ReconciliationAccessRefused');
    await post(command('walk_start', { cycle_id: cycleA, location_id: locations[0] }), null, 401);
    await get('/api/reconciliation/cycles', null, 401);
    const asSecurity = await get(`/api/reconciliation/cycles/${cycleA}`, 'security');
    assert.equal(asSecurity.cycle_id, cycleA);
    await get(`/api/reconciliation/cycles/${cycleA}`, 'finance', 403);
  });

  await check('walk, two physical scans, publish, compute and close report real accuracy', async () => {
    await post(command('walk_start', { cycle_id: cycleA, location_id: locations[0] }));
    const observed = new Date(Date.now() - 60_000).toISOString();
    await post(command('scan', { cycle_id: cycleA, location_id: locations[0], serial_number: serial.held,
      custodian_person_id: people.employee, observed_at: observed, physically_present: true, custodian_checked: true }));
    await post(command('scan', { cycle_id: cycleA, location_id: locations[0], serial_number: serial.stock,
      custodian_person_id: null, observed_at: observed, physically_present: true, custodian_checked: true }));
    await post(command('walk_complete', { cycle_id: cycleA, location_id: locations[0] }));
    await owner.query(`INSERT INTO itam.rehearsal_coverage_policy(fixture_id,version_id,minimum_coverage_percent)
      VALUES ($1,$2,50)`, [policyFixture, `kimi-policy-${suffix}`]);
    const computed = await post(command('compute', { cycle_id: cycleA }));
    assert.ok(computed.report_id); assert.ok(computed.policy_version_id);
    const closed = await post(command('close', { cycle_id: cycleA }));
    assert.ok(closed.closed_at);
    const detail = await get(`/api/reconciliation/cycles/${cycleA}`);
    assert.equal(detail.coverage_percent, 100); assert.equal(detail.accuracy.status, 'published');
    assert.equal(detail.accuracy.accuracy_percent, 100); assert.equal(detail.closed_at, closed.closed_at);
  });

  await check('audit log returns the correlated reconciliation events within scope', async () => {
    const events = await get(`/api/audit/events?action_code=390&entity_type_code=390&entity_id=${cycleA}`);
    assert.ok(events.total >= 4);
    assert.ok(events.items.every((row) => row.actor_person_id === people.it && row.entity_id === cycleA));
  });

  await check('a cycle with no eligible accuracy population refuses compute explicitly', async () => {
    const opened = await post(command('open', { site_ids: [locations[0]], asset_ids: [assets.identityless],
      scanner_person_ids: [people.it], window_start: windowStart, window_end: windowEnd }));
    const detail = await get(`/api/reconciliation/cycles/${opened.cycle_id}`);
    assert.equal(detail.in_scope_count, 0); assert.equal(detail.coverage_percent, null);
    assert.equal(detail.excluded_from_accuracy, 1);
    const refused = await post(command('compute', { cycle_id: opened.cycle_id }), 'it', 422);
    assert.equal(refused.error, 'ReconciliationAccuracyPopulationEmpty');
  });

  await check('estate reads refuse while the people feed is stale and recover after sync', async () => {
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    const stale = await get('/api/people', 'it', 403);
    assert.equal(stale.error, 'EstatePeopleFeedRefusedError');
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
    await get('/api/people?limit=1');
  });

  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: stage, message: error.message, code: error.code, detail: error.detail, where: error.where }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await app.close(); await pool.end(); await owner.end(); }
