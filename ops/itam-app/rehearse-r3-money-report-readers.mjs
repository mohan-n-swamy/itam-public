// R10, R11 and R16 through the real report portal and HTTP routes under itam_app on a disposable local PostgreSQL clone only.
// Every Finance fact is written by its owning service (budget publication, spend manifest, procurement order, approval and
// receipt, document upload, custody movement). Identities, vendors and amounts are synthetic; nothing here is a business fact
// and nothing is sent anywhere.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { registerReportRoutes } from '../../dist/http/routes/report-routes.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createFinanceBudgetPublication } from '../../dist/services/finance-budget-publication.js';
import { createFinanceSpendPublication } from '../../dist/services/finance-spend-publication.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_money_report_readers_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const readOnly = [];
// Writers and the read-only portal both run as itam_app. The portal sets its isolation level first, which PostgreSQL refuses
// after any query, so the reader's role proof runs after the work.
const writer = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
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
const suffix = randomUUID(), FinanceLead = `r3-FinanceLead-${suffix}`;
const people = Object.fromEntries(['finance', 'leadership', 'it', 'receiver', 'security', 'employee', 'vendorOwner'].map(name => [name, `r3-${name}-${suffix}`]));
const site = randomUUID(), otherSite = randomUUID(), PLACE = `R3 store ${suffix}`, CITY = `R3 city ${suffix}`;
const LOCATION = `Synthetic Finance location ${suffix}`, OTHER = `Synthetic second location ${suffix}`, FY = 2026, QUARTER = 3, CATEGORY = '7 Synthetic Finance category';
const VENDOR = `Synthetic supplier ${suffix}`, SECOND = `Synthetic second supplier ${suffix}`;
const storageRoot = await mkdtemp(join(tmpdir(), 'itam-r3-money-report-readers-')); process.env.ITAM_DOCUMENT_ROOT = storageRoot;
const budget = createFinanceBudgetPublication(writer), spend = createFinanceSpendPublication(writer), documents = createDocumentPortal(writer, { storageRoot }), procurement = createProcurementPortal(writer);
const portal = createReportPortal({ db: reader, bindEngine: createReportEngineTx });
const today = indiaToday();
const results = []; let stage = 'setup';
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };

const app = Fastify();
registerReportRoutes(app, { reports: portal, resolvePerson: async request => {
  const who = request.headers['x-r3-fixture'];
  if (typeof who !== 'string' || !people[who]) throw new Error('Synthetic session absent');
  return people[who];
} });
const post = async (path, who, payload, status = 200) => {
  const response = await app.inject({ method: 'POST', url: path, headers: { 'x-r3-fixture': who }, payload });
  assert.equal(response.statusCode, status, response.body);
  if (status === 200) assert.equal(response.headers['cache-control'], 'no-store');
  return path.endsWith('.csv') && status === 200 ? response.body : response.json();
};
const run = (code, who = 'finance', dimensions = [], as_of = today, status = 200) => post('/api/reports/run', who, { report_code: code, as_of, dimensions }, status);
const money = result => result.figures.map(f => [...JSON.parse(f.key), f.amount_paise === null ? `${f.metric.value} ${f.metric.unit}` : `${f.amount_paise} ${f.currency}`]);
const markers = result => result.omissions.map(o => o.marker);

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const upload = (type, tag, by, extra = {}) => documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
  document_type_code: type, vendor_name: VENDOR, invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, tags: [tag], ...extra }, by);
const paise = total => ({ total_paise: total, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null });
// 2026-10-15 is India FY2026 Q3 by invoice date; no figure depends on the wall clock.
const invoice = async (number, total, vendor = VENDOR) => (await upload(10, { entity_type_code: 20, entity_id: site }, people.finance,
  { vendor_name: vendor, invoice_number: number, invoice_date: '2026-10-15', financial: paise(total) })).document_id;
const command = (operation, rest) => ({ operation, idempotency_key: randomUUID(), ...rest });
let vendorId, quote, source, doc, pub;
async function order(lines) {
  const o = await procurement.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: quote, demand_reason: 'Synthetic demand', location_id: site, ordered_on: today, currency: 'INR',
    lines: lines.map(([quantity, unit_price_paise]) => ({ request_id: null, sku_code: 1, asset_class_code: 10, quantity, unit_price_paise, ownership_mode_code: 10, contract_period_id: null, return_by: null })) }), people.it);
  const approval = (await upload(40, { entity_type_code: 60, entity_id: o.order_id }, people.finance)).document_id;
  await procurement.execute(command('order_approve', { order_id: o.order_id, evidence_document_id: approval }), people.finance);
  return o;
}
// The receiver is never the approver (procurement separation); the unit lands Available at the order's site by the real intake movement.
const receive = async (o, serial) => (await procurement.execute(command('receive', { order_id: o.order_id, line_id: o.line_ids[0], serial_number: serial, captured_on: today, observed_at: new Date().toISOString(),
  confirmed_fields: { cpu: 'Synthetic CPU', ram: '16 GB', disk: '512 GB', os: 'Synthetic OS', model: 'Synthetic model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null },
  document_id: (await upload(60, { entity_type_code: 60, entity_id: o.order_id }, people.receiver)).document_id, location_id: site, physically_present: true }), people.receiver)).asset_id;
const move = (asset, from, to, person) => writer.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: from, to_state_code: to,
  action_code: from === null ? 140 : 10, custodian_kind_code: person ? 10 : 20, custodian_person_id: person, custodian_location_id: person ? null : site,
  actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: from === null ? 30 : 10, event_at: new Date(), attribute_delta: null }));
const head = async () => (await owner.query('SELECT manifest_id::text FROM finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1')).rows[0]?.manifest_id ?? null;
const publish = async (fields = {}) => spend.publish({ idempotency_key: randomUUID(), reason: 'Synthetic Finance spend approval only', source_id: source.source_id, document_id: doc.document_id,
  publication_id: pub.publication_id, expected_manifest_id: await head(), external_manifest_reference: 'Synthetic ledger extract', completeness_statement: 'Synthetic statement: covers the synthetic fixture only',
  invoices: [], commitments: [], settlements: [], exclusions: [], ...fields }, FinanceLead);
const inv = id => ({ external_record_id: `EXT-${id}`, invoice_document_id: id, category_code: 7, location: LOCATION });
const com = id => ({ external_record_id: `EXT-${id}`, order_id: id, category_code: 7, location: LOCATION, fy: FY, quarter: QUARTER });
const writes = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM finance_spend_manifest) manifests,
  (SELECT count(*)::int FROM movement) movements,(SELECT count(*)::int FROM saved_slice) slices`)).rows[0];
const line = [`FY${FY} Q${QUARTER}`, CATEGORY, LOCATION], second = [`FY${FY} Q${QUARTER}`, CATEGORY, OTHER];
// Budget alone: the manifest gap is named and no overrun statement is made without spend.
const BUDGET_ONLY_MARKERS = ['source:finance_spend_manifest', 'no_blended_total', 'department'];
const BUDGET_ONLY = [[...line, 'Budget', '40000000 INR'], [...second, 'Budget', '10000000 INR']];

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=50')).rows[0].n, 1);
  for (const [person, email] of [[FinanceLead, 'staff1@ops.example.org'], ...Object.values(people).map(person => [person, `${person}@example.invalid`])])
    await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,'Synthetic',$2,'active')", [person, email]);
  for (const [person, role] of [[FinanceLead, 40], [people.finance, 40], [people.leadership, 60], [people.it, 10], [people.receiver, 10], [people.security, 50], [people.vendorOwner, 90]])
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (const [id, name] of [[site, PLACE], [otherSite, `R3 second store ${suffix}`]]) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [id, name, CITY]);
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic report test SKU',false) ON CONFLICT(sku_code) DO NOTHING");
  const created = await procurement.execute(command('vendor_create', { legal_name: VENDOR, trading_name: null, category: 'Hardware', contact: 'Synthetic', escalation_contact: 'Synthetic',
    payment_terms: 'Synthetic', service_terms: 'Synthetic', warranty_counterparty: false, owner_person_id: people.vendorOwner, reason: 'Synthetic onboarding' }), people.it);
  vendorId = created.vendor_id;
  await procurement.execute(command('vendor_transition', { vendor_id: vendorId, expected_event_id: created.event_id, state_code: 1020, reason: 'Synthetic verification' }), people.vendorOwner);
  quote = (await upload(20, { entity_type_code: 40, entity_id: vendorId }, people.finance, { financial: paise('1') })).document_id;
  const mapping = { reason: 'Synthetic Finance approval only', locations: [{ location: LOCATION, location_ids: [site] }, { location: OTHER, location_ids: [otherSite] }],
    categories: [{ category_code: 7, source_account_code: `SYNTHETIC-${suffix}`, label: 'Synthetic Finance category' }] };
  source = await budget.execute(command('prepare_source', { reason: mapping.reason, title: 'Synthetic R3 Finance evidence' }), FinanceLead);
  doc = await upload(40, { entity_type_code: 70, entity_id: source.source_id }, FinanceLead);
  pub = await budget.execute(command('publish_categories', { source_id: source.source_id, document_id: doc.document_id, expected_publication_id: null, ...mapping }), FinanceLead);
  const load = (location, budget_paise) => budget.execute(command('load_budget_line', { reason: mapping.reason, source_id: source.source_id, document_id: doc.document_id, publication_id: pub.publication_id,
    expected_budget_line_id: null, fy: FY, quarter: QUARTER, category_code: 7, location, budget_paise, currency: 'INR' }), FinanceLead);

  await check('catalogue lists R10, R11 and R16 computable and keeps the blocked money reports omitted, each naming its missing input', async () => {
    const catalogue = await portal.catalogue(people.finance), by = code => catalogue.reports.find(entry => entry.report_code === code);
    for (const code of ['R10', 'R11', 'R16']) assert.deepEqual([by(code).availability, by(code).omission_reason], ['computable', null]);
    for (const code of ['R5', 'R6', 'R7', 'R8', 'R9', 'R28']) { assert.equal(by(code).availability, 'omitted'); assert.match(by(code).omission_reason, /The missing input is/); }
    // IT and Security are refused the money reports, so their catalogue never offers them as runnable; their count reports are untouched.
    for (const who of ['it', 'security']) {
      const theirs = (await portal.catalogue(people[who])).reports, entry = code => theirs.find(e => e.report_code === code);
      for (const code of ['R10', 'R11', 'R16']) { assert.equal(entry(code).availability, 'omitted'); assert.match(entry(code).omission_reason, /Finance, Leadership and Sysadmin roles only/); }
      assert.equal(entry('R2').availability, 'computable');
    }
  });

  await check('with no budget line, no manifest and no never-issued stock, every report is a stated omission naming the Finance input, never a zero', async () => {
    const r16 = await run('R16'); assert.deepEqual(r16.figures, []);
    assert.deepEqual(markers(r16), ['source:finance_spend_manifest', 'source:budget_line']);
    assert.match(r16.omissions[0].reason, /NEEDS_LIVE_WIRE: no Finance spend manifest has been published/); assert.match(r16.omissions[1].reason, /missing input is the Finance budget load/);
    const r11 = await run('R11'); assert.deepEqual(r11.figures, []); assert.deepEqual(markers(r11), ['source:finance_spend_manifest']);
    const r10 = await run('R10', 'finance', [{ dimension: 'location', value: PLACE }]); assert.deepEqual(r10.figures, []); assert.deepEqual(markers(r10), ['source:store_new']);
  });

  await check('a loaded budget with no spend manifest shows the budget alone; spend, remaining, burn and overrun are the named gap', async () => {
    await load(LOCATION, '40000000'); await load(OTHER, '10000000');
    const r16 = await run('R16');
    assert.deepEqual(money(r16), BUDGET_ONLY); assert.deepEqual(markers(r16), BUDGET_ONLY_MARKERS);
  });

  let paid, open, settled, settlement, other, fresh, returned, bare;
  await check('R16 reads budget, actual, committed, remaining, burn and overrun per line from the head manifest, with no blended total', async () => {
    paid = await invoice(`SYN-${suffix}-A`, '25000000'); other = await invoice(`SYN-${suffix}-C`, '1000000', SECOND);
    open = await order([[2, '4500000'], [1, '1000000']]); settled = await order([[1, '250000']]); settlement = await invoice(`SYN-${suffix}-S`, '250000');
    await publish({ invoices: [inv(paid), inv(other), inv(settlement)], commitments: [com(open.order_id)], settlements: [{ invoice_document_id: settlement, order_id: settled.order_id }] });
    const before = await writes(), r16 = await run('R16');
    // 25000000 + 1000000 + 250000 invoiced; the settled order is actual once and never also committed. Burn 36250000/40000000 = 90.625 -> 91.
    assert.deepEqual(money(r16), [[...line, 'Budget', '40000000 INR'], [...line, 'Actual (invoices)', '26250000 INR'], [...line, 'Committed (approved orders not yet invoiced)', '10000000 INR'],
      [...line, 'Remaining (budget less actual less committed)', '3750000 INR'], [...line, 'Burn', '91 percent'],
      // The current manifest attributes nothing to the second location: Finance's sourced zero, drillable to the manifest.
      [...second, 'Budget', '10000000 INR'], [...second, 'Actual (invoices)', '0 INR'], [...second, 'Committed (approved orders not yet invoiced)', '0 INR'],
      [...second, 'Remaining (budget less actual less committed)', '10000000 INR'], [...second, 'Burn', '0 percent']]);
    assert.deepEqual(markers(r16), ['no_blended_total', 'overrun', 'department']);
    assert.ok(r16.figures.every(f => JSON.parse(f.key).length === 4)); // one figure, one budget line: no roll-up key exists
    const drill = key => post('/api/reports/drilldown', 'finance', { report_code: 'R16', as_of: today, dimensions: [], figure_key: JSON.stringify(key) });
    const actual = await drill([...line, 'Actual (invoices)']);
    assert.deepEqual(actual.evidence_rows.map(r => r.kind), ['finance_spend_manifest', 'finance_spend_attribution', 'finance_spend_attribution', 'finance_spend_attribution']);
    assert.deepEqual(actual.evidence_rows.slice(1).map(r => r.fields.invoice_document_id).sort(), [paid, other, settlement].sort());
    assert.deepEqual((await drill([...second, 'Actual (invoices)'])).evidence_rows.map(r => [r.kind, r.fields.completeness_statement]), [['finance_spend_manifest', 'Synthetic statement: covers the synthetic fixture only']]);
    assert.deepEqual((await drill([...line, 'Committed (approved orders not yet invoiced)'])).evidence_rows.slice(1).map(r => [r.fields.order_id, r.fields.amount_paise]), [[open.order_id, '10000000']]);
    assert.deepEqual((await drill([...line, 'Budget'])).evidence_rows.map(r => [r.kind, r.fields.budget_paise, r.fields.loaded_by_actor_id]), [['finance_budget_line', '40000000', FinanceLead]]);
    assert.deepEqual(await writes(), before); // reads write nothing
  });

  await check('R16 honours quarter and location slices and states the unsupported ones', async () => {
    assert.deepEqual(money(await run('R16', 'finance', [{ dimension: 'location', value: OTHER }, { dimension: 'time', value: '2026-11-02' }])).map(row => row[2]), Array(5).fill(OTHER));
    // The location master's own name reaches the same line through the publication's mapping (R10 and every count report slice by that name).
    assert.deepEqual(money(await run('R16', 'finance', [{ dimension: 'location', value: PLACE }])), money(await run('R16', 'finance', [{ dimension: 'location', value: LOCATION }])));
    assert.equal(money(await run('R16', 'finance', [{ dimension: 'location', value: PLACE }])).length, 5); // positive control: figures, not an empty pair
    const nowhere = await run('R16', 'finance', [{ dimension: 'location', value: `Nowhere ${suffix}` }]);
    assert.deepEqual(nowhere.figures, []); assert.deepEqual(markers(nowhere), ['slice:location']); assert.match(nowhere.omissions[0].reason, /not one of its labels or mapped sites/);
    const q1 = await run('R16', 'finance', [{ dimension: 'time', value: '2026-04-10' }]); // India FY2026 Q1: nothing is loaded or attributed there
    assert.deepEqual(q1.figures, []); assert.deepEqual(markers(q1), ['source:budget_line']);
    assert.deepEqual(markers(await run('R16', 'finance', [{ dimension: 'department', value: 'Ops' }])), ['slice:department']);
    const dated = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
    assert.deepEqual(markers(await run('R16', 'finance', [], dated)), ['as_of']);
  });

  await check('an overrun is the positive excess with a negative remainder', async () => {
    const more = await invoice(`SYN-${suffix}-B`, '10000000');
    paid = [paid, more];
    await publish({ invoices: [...paid.map(inv), inv(other), inv(settlement)], commitments: [com(open.order_id)], settlements: [{ invoice_document_id: settlement, order_id: settled.order_id }] });
    assert.deepEqual(money(await run('R16', 'finance', [{ dimension: 'location', value: LOCATION }])).slice(1), [[...line, 'Actual (invoices)', '36250000 INR'],
      [...line, 'Committed (approved orders not yet invoiced)', '10000000 INR'], [...line, 'Remaining (budget less actual less committed)', '-6250000 INR'], [...line, 'Burn', '116 percent'],
      [...line, 'Projected overrun', '6250000 INR']]);
    // CSV parity on the overrun: the negative remainder is a signed integer, and every row, omissions included, has the header's nine cells.
    const csv = (await post('/api/reports/export.csv', 'finance', { report_code: 'R16', as_of: today, dimensions: [{ dimension: 'location', value: LOCATION }] })).split('\n');
    assert.ok(csv.some(row => row.includes('Remaining') && row.endsWith(',-6250000,INR')), csv.join('\n'));
    const body = csv.slice(4, csv.indexOf(''));
    assert.ok(body.some(row => row.startsWith('OMITTED no_blended_total')));
    assert.deepEqual([...new Set(body.map(row => row.replace(/"([^"]|"")*"/g, 'q').split(',').length))], [9]);
  });

  await check('R11 sums invoice actuals by vendor and quarter with drilldown and CSV parity; a commitment is never vendor spend', async () => {
    const r11 = await run('R11');
    assert.deepEqual(money(r11).sort(), [[SECOND, `FY${FY} Q${QUARTER}`, 'INR', '1000000 INR'], [VENDOR, `FY${FY} Q${QUARTER}`, 'INR', '35250000 INR']].sort());
    assert.deepEqual(markers(r11), ['vendor_grain', 'committed', 'completeness']);
    assert.deepEqual(money(await run('R11', 'finance', [{ dimension: 'vendor', value: SECOND }, { dimension: 'time', value: '2026-12-31' }])), [[SECOND, `FY${FY} Q${QUARTER}`, 'INR', '1000000 INR']]);
    const absent = await run('R11', 'finance', [{ dimension: 'vendor', value: `Nobody ${suffix}` }]);
    assert.deepEqual(absent.figures, []); assert.deepEqual(markers(absent), ['source:invoice_attribution']);
    const key = JSON.stringify([VENDOR, `FY${FY} Q${QUARTER}`, 'INR']);
    const drilled = await post('/api/reports/drilldown', 'finance', { report_code: 'R11', as_of: today, dimensions: [], figure_key: key });
    assert.deepEqual(drilled.evidence_rows.slice(1).map(r => r.fields.invoice_document_id).sort(), [...paid, settlement].sort());
    assert.ok(drilled.evidence_rows.every(r => r.fields.order_id === null || r.fields.order_id === undefined));
    const csv = await post('/api/reports/export.csv', 'finance', { report_code: 'R11', as_of: today, dimensions: [] });
    assert.match(csv, /^figure_key,count,metric_value,metric_unit,metric_label,computed_at,evidence_refs,amount_paise,currency$/m);
    assert.ok(csv.split('\n').some(row => row.includes(VENDOR) && row.endsWith(',35250000,INR')), csv);
    assert.ok(!csv.includes(open.order_id)); // the committed order appears nowhere in a vendor report
  });

  await check('R10 prices never-issued stock from its receipt, leaves out a returned unit, and omits an asset with no purchase evidence', async () => {
    fresh = await receive(open, `R3NEW${suffix.replaceAll('-', '').slice(0, 12).toUpperCase()}`);
    returned = await receive(open, `R3RET${suffix.replaceAll('-', '').slice(0, 12).toUpperCase()}`);
    await move(returned, 110, 120, people.employee); await move(returned, 120, 190, null); await move(returned, 190, 110, null);
    bare = randomUUID(); const bareTag = `R3B-${suffix.slice(0, 8).toUpperCase()}`;
    await owner.query(`INSERT INTO asset(asset_id,asset_tag,serial_number,asset_class_code,model,person_issuable,location_bound,data_bearing,config_source_code,config_captured_at)
      VALUES($1,$2,$3,10,'Synthetic model',true,false,false,10,clock_timestamp())`, [bare, bareTag, `R3BARE${bare.replaceAll('-', '').toUpperCase()}`]);
    await move(bare, null, 110, null);
    // Positive control for the exclusion below: the returned unit is Available at the same store, and carries a receipt.
    assert.deepEqual((await owner.query('SELECT state_code,custodian_location_id::text AS place FROM asset_current_state WHERE asset_id=$1', [returned])).rows[0], { state_code: 110, place: site });
    const before = await writes(), r10 = await run('R10', 'leadership', [{ dimension: 'location', value: PLACE }]);
    assert.deepEqual(r10.evidence_rows.map(r => [r.kind, r.id]), [['asset_acquisition', fresh]]);
    assert.deepEqual(r10.figures.map(f => [JSON.parse(f.key)[0], f.amount_paise, f.currency]), [['Per asset', '4500000', 'INR'], ['By location and currency', '4500000', 'INR']]);
    assert.deepEqual(markers(r10), [`asset:${bareTag}`, 'store_new_grain', 'no_blended_total']);
    assert.match(r10.omissions[0].reason, /No purchase evidence.*never zero/);
    assert.match(r10.evidence_rows[0].fields.provenance, /^procurement:receipt:/); assert.equal(r10.evidence_rows[0].fields.in_store_since, today);
    const drilled = await post('/api/reports/drilldown', 'leadership', { report_code: 'R10', as_of: today, dimensions: [{ dimension: 'location', value: PLACE }], figure_key: r10.figures[1].key });
    assert.deepEqual(drilled.evidence_rows.map(r => [r.id, r.fields.acquisition_paise]), [[fresh, '4500000']]);
    assert.deepEqual(money(await run('R10', 'finance', [{ dimension: 'city', value: CITY }])), money(r10));
    assert.deepEqual(markers(await run('R10', 'finance', [{ dimension: 'city', value: `Elsewhere ${suffix}` }])), ['source:store_new']);
    assert.deepEqual(markers(await run('R10', 'finance', [{ dimension: 'time', value: today }])), ['slice:time']);
    assert.deepEqual(await writes(), before);
  });

  await check('money reports are read by Finance, Leadership and Sysadmin only; IT and Security are refused on run, drilldown and export', async () => {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [people.vendorOwner]);
    for (const code of ['R10', 'R11', 'R16']) {
      for (const who of ['finance', 'leadership', 'vendorOwner']) assert.ok((await run(code, who)).figures.length > 0, `${code} ${who}`); // positive control
      for (const who of ['it', 'security']) {
        assert.equal((await run(code, who, [], today, 403)).error, 'ReportSourceAccessRefusedError');
        await post('/api/reports/drilldown', who, { report_code: code, as_of: today, dimensions: [], figure_key: '["x"]' }, 403);
        await post('/api/reports/export.csv', who, { report_code: code, as_of: today, dimensions: [] }, 403);
      }
      await run(code, 'employee', [], today, 403);
    }
    assert.ok((await run('R2', 'it')).report_code === 'R2'); // IT still reads the count reports
  });

  await check('a source recorded after the manifest, and a republished mapping, each strand R11 and the spend side of R16 until Finance publishes again', async () => {
    const body = { invoices: [...paid.map(inv), inv(other), inv(settlement)], commitments: [com(open.order_id)], settlements: [{ invoice_document_id: settlement, order_id: settled.order_id }] };
    assert.equal((await run('R11')).figures.length, 2); // positive control: current before the new source lands
    const late = await invoice(`SYN-${suffix}-LATE`, '500000');
    for (const pattern of [/Recorded invoices or approved orders changed after this manifest/]) {
      const r16 = await run('R16'); assert.deepEqual(money(r16), BUDGET_ONLY); assert.deepEqual(markers(r16), BUDGET_ONLY_MARKERS); assert.match(r16.omissions[0].reason, pattern);
      const r11 = await run('R11'); assert.deepEqual(r11.figures, []); assert.match(r11.omissions[0].reason, pattern);
      const csv = await post('/api/reports/export.csv', 'finance', { report_code: 'R16', as_of: today, dimensions: [] });
      assert.match(csv, /OMITTED source:finance_spend_manifest/); assert.ok(!csv.includes('Actual (invoices)'));
    }
    body.invoices.push(inv(late)); await publish(body);
    assert.equal((await run('R11')).figures.length, 2); // restored: positive control for the next refusal
    const { reason, ...republished } = mapping;
    const newer = await budget.execute(command('publish_categories', { reason, source_id: source.source_id, document_id: doc.document_id, expected_publication_id: pub.publication_id, ...republished }), FinanceLead);
    const stranded = await run('R16'); assert.deepEqual(money(stranded), BUDGET_ONLY); assert.match(stranded.omissions[0].reason, /category and location publication changed after this manifest/);
    pub = newer; await publish(body);
    assert.equal((await run('R16')).figures.length, 11); // six for the overrun line, five for the second
    assert.deepEqual(await run('R10', 'finance', [{ dimension: 'location', value: PLACE }]).then(money), [['Per asset', PLACE, (await owner.query('SELECT serial_number FROM asset WHERE asset_id=$1', [fresh])).rows[0].serial_number, '4500000 INR'],
      ['By location and currency', PLACE, 'INR', '4500000 INR']]); // custody and receipts, not the manifest, source R10
  });

  assert.ok(readOnly.length > 0 && readOnly.every(flag => flag === 'on'));
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'R10, R11 and R16 through the report portal and HTTP routes under itam_app; Finance facts written by their owning services; synthetic amounts only',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, checks: results.length, results, failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null, stack: error.stack }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([app.close(), owner.end(), pool.end()]);
}
