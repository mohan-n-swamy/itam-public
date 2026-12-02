// Budget position over the published C59 Finance spend manifest: composed HTTP and itam_app PostgreSQL transactions.
// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-spend-budget-wire).
// Synthetic identities, invoices, orders and budget amounts in a disposable local database only. Nothing is sent anywhere.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBudgetAdapter, NeedsLiveWireError } from '../../dist/db/adapters/money-adapters.js';
import { getBudgetPosition } from '../../dist/services/budget.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createFinanceBudgetPublication } from '../../dist/services/finance-budget-publication.js';
import { createFinanceSpendPublication } from '../../dist/services/finance-spend-publication.js';
import { createApp } from '../../dist/http/app.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit disposable local database URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_finance_spend_budget_wire[a-z0-9_]*$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work({ query: async (sql, args) => { await hook?.(sql); return tx.query(sql, args); } });
}) };
let hook = null; // a check may observe, or act between, the statements of an app transaction
const suffix = randomUUID(), FinanceLead = `r2-FinanceLead-${suffix}`, finance = `r2-finance-${suffix}`, it = `r2-it-${suffix}`, vendorOwner = `r2-vendor-${suffix}`;
const site = randomUUID(), otherSite = randomUUID(), LOCATION = `Synthetic Finance location ${suffix}`, OTHER = `Synthetic second location ${suffix}`, FY = 2026, QUARTER = 3;
const storageRoot = await mkdtemp(join(tmpdir(), 'itam-r2-finance-spend-budget-wire-')); process.env.ITAM_DOCUMENT_ROOT = storageRoot;
const budget = createFinanceBudgetPublication(app), spend = createFinanceSpendPublication(app), documents = createDocumentPortal(app, { storageRoot }), portal = createProcurementPortal(app);
const results = []; let stage = 'setup', http;
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const upload = (type, tag, by, extra = {}) => documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
  document_type_code: type, vendor_name: 'Synthetic supplier', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, tags: [tag], ...extra }, by);
const money = total => ({ total_paise: total, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null });
// 2026-10-15 is India FY2026 Q3 by invoice date; no figure depends on the wall clock.
const invoice = async (number, total) => (await upload(10, { entity_type_code: 20, entity_id: site }, finance, { invoice_number: number, invoice_date: '2026-10-15', financial: money(total) })).document_id;
const command = (operation, rest) => ({ operation, idempotency_key: randomUUID(), ...rest });
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const approvals = new Map(); let vendorId, quote, source, doc, pub;
// Orders pass through the owning procurement commands, so approval carries its real guards.
async function order(lines) {
  const o = await portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: quote, demand_reason: 'Synthetic demand', location_id: site, ordered_on: today, currency: 'INR',
    lines: lines.map(([quantity, unit_price_paise]) => ({ request_id: null, sku_code: 1, asset_class_code: 10, quantity, unit_price_paise, ownership_mode_code: 10, contract_period_id: null, return_by: null })) }), it);
  approvals.set(o.order_id, (await upload(40, { entity_type_code: 60, entity_id: o.order_id }, finance)).document_id);
  await portal.execute(command('order_approve', { order_id: o.order_id, evidence_document_id: approvals.get(o.order_id) }), finance);
  return o.order_id;
}
const head = async () => (await owner.query('SELECT manifest_id::text FROM finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1')).rows[0]?.manifest_id ?? null;
const publish = async (fields = {}) => spend.publish({ idempotency_key: randomUUID(), reason: 'Synthetic Finance spend approval only', source_id: source.source_id, document_id: doc.document_id,
  publication_id: pub.publication_id, expected_manifest_id: await head(), external_manifest_reference: 'Synthetic ledger extract', completeness_statement: 'Synthetic statement: covers the synthetic fixture only',
  invoices: [], commitments: [], settlements: [], exclusions: [], ...fields }, FinanceLead);
const inv = id => ({ external_record_id: `EXT-${id}`, invoice_document_id: id, category_code: 7, location: LOCATION });
const com = id => ({ external_record_id: `EXT-${id}`, order_id: id, category_code: 7, location: LOCATION, fy: FY, quarter: QUARTER });
const writes = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM finance_spend_manifest) manifests,
  (SELECT count(*)::int FROM budget_breach_evaluation) legacy_evaluations`)).rows[0];
const key = `fy=${FY}&quarter=${QUARTER}&category_code=7`;
const position = (as, location = LOCATION) => http.inject({ url: `/api/budget/position?${key}&location=${encodeURIComponent(location)}`, headers: as ? { 'x-r2-fixture': as } : {} });
const aggregate = as => http.inject({ url: `/api/budget/aggregate?${key}&locations=${encodeURIComponent(LOCATION)}&locations=${encodeURIComponent(OTHER)}`, headers: { 'x-r2-fixture': as } });
const served = async expected => { const res = await position('finance'); assert.equal(res.statusCode, 200, res.body); assert.equal(res.headers['cache-control'], 'no-store');
  const { computed_at, ...figures } = res.json(); assert.match(computed_at, /^\d{4}-\d\d-\d\dT/); assert.deepEqual(figures, { budget_loaded: true, budget_paise: '40000000', currency: 'INR', ...expected }); };
const refused = async message => { const res = await position('finance'); assert.equal(res.statusCode, 501, res.body); assert.equal(res.headers['cache-control'], 'no-store'); assert.match(res.json().error, message);
  await assert.rejects(() => getBudgetPosition(createBudgetAdapter(app), FY, QUARTER, 7, LOCATION), error => error instanceof NeedsLiveWireError && message.test(error.message)); };

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=50')).rows[0].n, 1);
  for (const [person, email] of [[FinanceLead, 'staff1@ops.example.org'], [finance, `${finance}@example.invalid`], [it, `${it}@example.invalid`], [vendorOwner, `${vendorOwner}@example.invalid`]])
    await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,'Synthetic',$2,'active')", [person, email]);
  for (const [person, role] of [[FinanceLead, 40], [finance, 40], [it, 10], [vendorOwner, 90]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (const [id, name] of [[site, `R2 site ${suffix}`], [otherSite, `R2 second site ${suffix}`]]) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [id, name, `Synthetic city ${suffix}`]);
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic spend test SKU',false) ON CONFLICT(sku_code) DO NOTHING");
  const created = await portal.execute(command('vendor_create', { legal_name: 'Synthetic supplier', trading_name: null, category: 'Hardware', contact: 'Synthetic', escalation_contact: 'Synthetic',
    payment_terms: 'Synthetic', service_terms: 'Synthetic', warranty_counterparty: false, owner_person_id: vendorOwner, reason: 'Synthetic onboarding' }), it);
  vendorId = created.vendor_id; await portal.execute(command('vendor_transition', { vendor_id: vendorId, expected_event_id: created.event_id, state_code: 1020, reason: 'Synthetic verification' }), vendorOwner);
  quote = (await upload(20, { entity_type_code: 40, entity_id: vendorId }, finance, { financial: money('1') })).document_id;
  const mapping = { reason: 'Synthetic Finance approval only', locations: [{ location: LOCATION, location_ids: [site] }, { location: OTHER, location_ids: [otherSite] }],
    categories: [{ category_code: 7, source_account_code: `SYNTHETIC-${suffix}`, label: 'Synthetic Finance category' }] };
  source = await budget.execute(command('prepare_source', { reason: mapping.reason, title: 'Synthetic R2 Finance evidence' }), FinanceLead);
  doc = await upload(40, { entity_type_code: 70, entity_id: source.source_id }, FinanceLead);
  pub = await budget.execute(command('publish_categories', { source_id: source.source_id, document_id: doc.document_id, expected_publication_id: null, ...mapping }), FinanceLead);
  const load = (location, budget_paise) => budget.execute(command('load_budget_line', { reason: mapping.reason, source_id: source.source_id, document_id: doc.document_id, publication_id: pub.publication_id,
    expected_budget_line_id: null, fy: FY, quarter: QUARTER, category_code: 7, location, budget_paise, currency: 'INR' }), FinanceLead);
  await load(LOCATION, '40000000'); await load(OTHER, '10000000');
  const fixturePerson = request => { const person = { finance, it }[request.headers['x-r2-fixture']]; if (!person) throw Error('Synthetic session absent'); return person; };
  http = createApp(app, {
    resolvePerson: async () => { throw Error('Synthetic request identity required'); }, resolveRequest: async request => fixturePerson(request),
    install: server => server.addHook('preHandler', async (request, reply) => {
      if (!request.url.startsWith('/api/')) return;
      let personId; try { personId = fixturePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
      const roles = (await owner.query('SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL', [personId])).rows.map(r => Number(r.role_code));
      if (!await authorizeRoute(app, { personId, roles }, request)) return reply.code(403).send({ error: 'forbidden' });
    }),
  });

  await check('a loaded budget with no published spend manifest is the designed gap, never a zero position; session and role still gate the read', async () => {
    const before = await writes();
    await refused(/NEEDS_LIVE_WIRE: no Finance spend manifest has been published/); // positive control: Finance passes the policy and reaches the reader
    assert.equal((await position()).statusCode, 401); assert.equal((await position('it')).statusCode, 403);
    assert.equal((await aggregate('finance')).statusCode, 501);
    assert.deepEqual(await writes(), before);
  });

  await check('an explicit empty manifest is Finance\'s sourced zero', async () => {
    await publish();
    await served({ actual_paise: '0', committed_paise: '0', burn_percent: 0, remaining_paise: '40000000', projected_overrun_paise: null });
  });

  let paid, open, settled, settlement;
  await check('sources recorded after the manifest refuse the position until Finance publishes; then actual, committed, burn and remaining are exact', async () => {
    paid = await invoice(`SYN-${suffix}-A`, '25000000');
    await refused(/NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed after this manifest/);
    open = await order([[2, '4500000'], [1, '1000000']]); settled = await order([[1, '250000']]); settlement = await invoice(`SYN-${suffix}-S`, '250000');
    await refused(/NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed after this manifest/);
    const before = await writes();
    await publish({ invoices: [inv(paid), inv(settlement)], commitments: [com(open)], settlements: [{ invoice_document_id: settlement, order_id: settled }] });
    // 25000000 + 250000 invoiced; the settled order's 250000 is actual once and never also committed. Burn 35250000/40000000 = 88.125 -> 88.
    await served({ actual_paise: '25250000', committed_paise: '10000000', burn_percent: 88, remaining_paise: '4750000', projected_overrun_paise: null });
    const after = await writes(); assert.deepEqual(after, { ...before, audits: before.audits + 1, manifests: before.manifests + 1 }); // reads write nothing; only the publication did
  });

  await check('the aggregate sums per-location positions from the same manifest; an unattributed location is its sourced zero', async () => {
    const res = await aggregate('finance'); assert.equal(res.statusCode, 200, res.body); const body = res.json();
    assert.deepEqual(body.locations, [LOCATION, OTHER]);
    assert.deepEqual(body.per_location.map(p => [p.actual_paise, p.committed_paise, p.remaining_paise]), [['25250000', '10000000', '4750000'], ['0', '0', '10000000']]);
    assert.deepEqual([body.aggregate.budget_paise, body.aggregate.actual_paise, body.aggregate.committed_paise, body.aggregate.burn_percent, body.aggregate.remaining_paise],
      ['50000000', '25250000', '10000000', 71, '14750000']); // 35250000/50000000 = 70.5 -> 71, rounded once at the total
    const elsewhere = await position('finance', OTHER); assert.equal(elsewhere.statusCode, 200, elsewhere.body); assert.equal(elsewhere.json().actual_paise, '0');
  });

  await check('one request is one head-manifest check: a manifest published mid-read never pairs figures from two manifests', async () => {
    const seen = []; hook = async sql => { if (/FROM itam\.document d|FROM itam\.finance_spend_attribution/.test(sql)) seen.push(/attribution/.test(sql) ? 'sum' : 'fingerprint'); };
    try { await served({ actual_paise: '25250000', committed_paise: '10000000', burn_percent: 88, remaining_paise: '4750000', projected_overrun_paise: null }); assert.deepEqual(seen, ['fingerprint', 'sum']);
      seen.length = 0; assert.equal((await aggregate('finance')).statusCode, 200); assert.deepEqual(seen, ['fingerprint', 'sum']); // two locations, still one of each
    } finally { hook = null; }
    // Finance moves the unsettled invoice to the second location (an order, and the invoice settling it, stay with the order's site), committing between this aggregate's head check and its sum.
    const moved = { invoices: [{ ...inv(paid), location: OTHER }, inv(settlement)], commitments: [com(open)], settlements: [{ invoice_document_id: settlement, order_id: settled }] };
    let raced = false; hook = async sql => { if (!raced && /FROM itam\.finance_spend_attribution/.test(sql)) { raced = true; const resume = hook; hook = null; try { await publish(moved); } finally { hook = resume; } } };
    let body; try { const res = await aggregate('finance'); assert.equal(res.statusCode, 200, res.body); body = res.json(); } finally { hook = null; }
    assert.equal(raced, true);
    // Every city from the manifest that was checked: a mix would show that invoice in neither city or in both.
    assert.deepEqual(body.per_location.map(p => [p.actual_paise, p.committed_paise]), [['25250000', '10000000'], ['0', '0']]);
    const next = (await aggregate('finance')).json(); // the next read is wholly the new manifest
    assert.deepEqual(next.per_location.map(p => [p.actual_paise, p.committed_paise]), [['250000', '10000000'], ['25000000', '0']]);
    assert.deepEqual([next.aggregate.actual_paise, next.aggregate.committed_paise], [body.aggregate.actual_paise, body.aggregate.committed_paise]);
    await publish({ invoices: [inv(paid), inv(settlement)], commitments: [com(open)], settlements: [{ invoice_document_id: settlement, order_id: settled }] }); // restore for the checks below
  });

  await check('an overrun is the positive excess with a negative remainder', async () => {
    const more = await invoice(`SYN-${suffix}-B`, '10000000');
    await refused(/NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed/);
    await publish({ invoices: [inv(paid), inv(settlement), inv(more)], commitments: [com(open)], settlements: [{ invoice_document_id: settlement, order_id: settled }] });
    await served({ actual_paise: '35250000', committed_paise: '10000000', burn_percent: 113, remaining_paise: '-5250000', projected_overrun_paise: '5250000' });
    paid = [paid, more];
  });

  await check('a cancelled commitment and a republished mapping each strand the manifest; republishing restores the position', async () => {
    await served({ actual_paise: '35250000', committed_paise: '10000000', burn_percent: 113, remaining_paise: '-5250000', projected_overrun_paise: '5250000' }); // positive control
    await portal.execute(command('order_cancel', { order_id: open, evidence_document_id: approvals.get(open), reason: 'Synthetic cancellation' }), finance);
    await refused(/NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed/);
    const body = { invoices: [...paid.map(inv), inv(settlement)], settlements: [{ invoice_document_id: settlement, order_id: settled }] };
    await publish(body);
    await served({ actual_paise: '35250000', committed_paise: '0', burn_percent: 88, remaining_paise: '4750000', projected_overrun_paise: null });
    const { reason, ...republished } = mapping;
    const newer = await budget.execute(command('publish_categories', { reason, source_id: source.source_id, document_id: doc.document_id, expected_publication_id: pub.publication_id, ...republished }), FinanceLead);
    await refused(/NEEDS_LIVE_WIRE: The Finance category and location publication changed after this manifest/);
    pub = newer; await publish(body);
    await served({ actual_paise: '35250000', committed_paise: '0', burn_percent: 88, remaining_paise: '4750000', projected_overrun_paise: null });
    assert.equal((await writes()).legacy_evaluations, 0); // nothing here writes the M08 evaluation table
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'budget position and aggregate over the published C59 spend manifest through composed HTTP and itam_app PostgreSQL; synthetic amounts only',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, checks: results.length, results, failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null, stack: error.stack }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([http?.close(), owner.end(), pool.end()]);
}
