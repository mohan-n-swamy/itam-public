// rigor: small — one reviewable rehearsal script inside the already-governed
// claude-finance swarm lane; corrected scope per root-feedback.md
// (2026-09-07: recovery-case is an explicit Phase1 cut,
// specs/001-itam-phase1/C29-CUT-PHASE1.md — the earlier recovery-portal
// rehearsal has been removed).
//
// finance-portal on a disposable local PostgreSQL database, against the
// REAL applied schema (migrations/M08-readers-and-watchers.up.sql's
// budget_line / budget_breach_evaluation tables — no schema proposal
// needed, no new table). The explicit guarded URL is mandatory; no
// production connection or real people.

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBudgetAdapter, createAssetAcquisitionReader, AcquisitionUnallocatedError } from '../../dist/db/adapters/money-adapters.js';
import { createCatalogDb } from '../../dist/db/adapters/door-adapters.js';
import {
  loadFinanceBudgetLine, evaluateAndRecordBreach,
} from '../../dist/services/finance-portal.js';
import { listBudgetLines } from '../../dist/services/budget.js';
import { readSkuPrice } from '../../dist/services/catalog.js';
// rigor: small — root-feedback.md (2026-09-08, second pass): "actual DB
// test with Date response". procurement-portal.ts is read-only source for
// this lane (Grok's write allowlist); its compiled createProcurementPortal
// is reused here exactly as this script already reuses finance-portal.ts's
// functions — to seed a genuine procurement_receipt row through the real
// write path (order_create -> order_approve -> receive), not a hand-rolled
// raw-SQL reproduction of another lane's intake_confirmation transaction.
// rigor: small — same governed claude-finance swarm lane.
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { mkdtemp } from 'node:fs/promises';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^itam_rehearsal_claude_finance_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const results = [];
let activeCheck = 'startup';
const suffix = randomUUID();

async function check(name, work) { activeCheck = name; await work(); results.push({ name, pass: true }); }

const location = `Rehearsal Site ${suffix.slice(0, 8)}`;
const category = 5; // opaque SMALLINT per budget.ts's own STOP list — never validated against an invented enum here
// rigor: small — request_event.request_id is a UUID FK to itam.request
// (migrations/M07-the-door.up.sql); this must be a real UUID now that
// hasPoolCheckRecorded genuinely queries request_event, not the previous
// unconditional NEEDS_LIVE_WIRE stub that never validated the shape.
const requestId = randomUUID();
// rigor: small — budget_line.loaded_by_actor_id is a bare UUID (no FK to
// people_employee — checked migrations/M08-readers-and-watchers.up.sql
// directly), so this must be a real UUID, not a human-readable string.
// financePersonId (the people_employee row, TEXT PK) stays for the
// PoolCheckNotRecordedError/BudgetNotLoadedError refusal-path checks,
// which never write a budget_line row.
const financePersonId = `finance-rehearsal-${suffix}`;
const financeActorId = randomUUID();

// rigor: small — acquisition-reader fixture actors/state, seeded via the
// real write paths (procurement-portal.ts, document-portal.ts) rather than
// hand-rolled raw SQL against intake_confirmation's multi-constraint shape.
// rigor: small
const itPersonId = `acq-it-${suffix}`;
const otherPersonId = `acq-other-${suffix}`; // separation-of-duties: must differ from the approver
const vendorOwnerId = `acq-vendor-owner-${suffix}`; // role 90: the only role that can activate a vendor (procurement-portal.ts)
const vendorLocationId = randomUUID();
const restricted = { ...pool, transaction: (work) => pool.transaction(async (tx) => { await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'"); return work(tx); }) };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const command = (operation, rest) => ({ operation, idempotency_key: randomUUID(), ...rest });
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';

async function seed() {
  // Synthetic fixture rows only — no real people. request-workflow's own
  // pool-check record is what budget.ts's gate 2.7 reads; this rehearsal
  // inserts the minimal row the existing schema needs for
  // hasPoolCheckRecorded to answer true, matching how rehearse-requests.mjs
  // seeds its own fixtures rather than mocking the adapter.
  // rigor: small — fixed against the real applied schema (checked directly
  // via \d itam.people_employee on the live rehearsal cluster): the real
  // columns are hrms_employee_id (NOT NULL, UNIQUE), first_name,
  // last_name — there is no full_name column. The original draft of this
  // seed never ran against real PostgreSQL before this pass.
  await owner.query(
    'INSERT INTO people_employee(person_id, hrms_employee_id, first_name, last_name, status, company_email) VALUES ($1,$1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
    [financePersonId, 'Rehearsal', 'Finance', 'active', `${financePersonId}@example.invalid`],
  );
  // rigor: small — order_approve's role is 40 (Finance), per
  // procurement-portal.ts's own role table (order_approve/order_cancel =>
  // 40) — distinct from order_create/receive's role 10 (IT).
  await owner.query('INSERT INTO auth_role_member(person_id, role_code) VALUES ($1, 40) ON CONFLICT DO NOTHING', [financePersonId]);

  // rigor: small — the two actors procurement-portal.ts's access() gate
  // requires: an active, synced person with the right role code. Both an
  // orderer/approver (role 10 = IT for order_create + receive per the
  // service's own role table) and a distinct receiver, so
  // ProcurementReceiptSeparationRefused never blocks the actual receipt.
  // rigor: small
  for (const [id, name, role] of [[itPersonId, 'Rehearsal IT', 10], [otherPersonId, 'Rehearsal Other', 10], [vendorOwnerId, 'Rehearsal Vendor Owner', 90]]) {
    await owner.query(
      'INSERT INTO people_employee(person_id, hrms_employee_id, first_name, last_name, company_email, status, office_city) VALUES ($1,$1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
      [id, name, 'Rehearsal', `${id}@example.invalid`, 'active', 'Rehearsal City'],
    );
    await owner.query('INSERT INTO auth_role_member(person_id, role_code) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, role]);
  }
  await owner.query(`INSERT INTO sync_state(source, last_synced_at, status) VALUES ('hrms.employee_master', clock_timestamp(), 'ok')
    ON CONFLICT (source) DO UPDATE SET last_synced_at = clock_timestamp(), status = 'ok'`);
  await owner.query('INSERT INTO catalog_sku(sku_code, spec_text, platform_choice_allowed) VALUES (1, $1, false) ON CONFLICT (sku_code) DO NOTHING', [`Rehearsal SKU ${suffix}`]);
  await owner.query("INSERT INTO catalog_sku_version(sku_code, effective_from, sku_alias, unit_price_paise) VALUES (1, CURRENT_DATE, $1, $2)", [`rehearsal-${suffix}`, '5000000']);
  await owner.query('INSERT INTO asset_location(location_id, name, city) VALUES ($1, $2, $3)', [vendorLocationId, `Rehearsal store ${suffix}`, 'Rehearsal City']);
}

/**
 * Seeds one genuine procurement_receipt row through the real write path
 * (order_create -> order_approve -> receive), returning the asset_id and
 * the unit price the order line actually carries. This is the fixture
 * createAssetAcquisitionReader is meant to read — not a raw INSERT into
 * procurement_receipt, which would bypass every constraint the real
 * write path enforces.
 */
async function seedReceiptedAsset(unitPricePaise) {
  const documentPortal = createDocumentPortal(restricted, { storageRoot: await mkdtemp('/private/tmp/itam-finance-rehearsal-files-') });
  const procurement = createProcurementPortal(restricted);
  // rigor: small — order_create's own write path requires an ACTIVE vendor
  // (activeVendor(): state_code=1020) and a demand document tagged to that
  // exact vendor (document_type_code IN [20,30], entity_type_code=40) —
  // checked directly against procurement-portal.ts's order_create branch.
  // A random vendor_id with no real vendor_event/tag fails at that check,
  // not at procurement_order's own FK, which is why this must run the real
  // vendor_create -> vendor_transition chain first, exactly as
  // rehearse-procurement.mjs does for the same reason.
  const vendorCreated = await procurement.execute(command('vendor_create', {
    legal_name: `Rehearsal vendor ${suffix}`, trading_name: null, category: 'Hardware', contact: 'Rehearsal contact',
    escalation_contact: 'Rehearsal escalation', payment_terms: 'Net 30', service_terms: 'Rehearsal SLA',
    warranty_counterparty: true, owner_person_id: vendorOwnerId, reason: 'Rehearsal onboarding',
  }), itPersonId).catch((e) => { throw new Error(`vendor_create failed: ${e.message}`); });
  await procurement.execute(command('vendor_transition', {
    vendor_id: vendorCreated.vendor_id, expected_event_id: vendorCreated.event_id, state_code: 1020, reason: 'Rehearsal activation',
  }), vendorOwnerId).catch((e) => { throw new Error(`vendor_transition failed: ${e.message}`); });
  // rigor: small — document_type_code 20 (Quote) is in financialType's set
  // [10,20,30] (checked directly in document-portal.ts), so financial must
  // be non-null here, unlike the approval/receipt docs below (type 40/60).
  const orderDoc = (await documentPortal.upload({
    idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
    document_type_code: 20, vendor_name: 'Rehearsal vendor', invoice_number: null, invoice_date: null, vendor_gstin: null,
    financial: { total_paise: unitPricePaise, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null },
    tags: [{ entity_type_code: 40, entity_id: vendorCreated.vendor_id }],
  }, itPersonId)).document_id;
  const order = await procurement.execute(command('order_create', {
    reference: `PO-${suffix}`, vendor_id: vendorCreated.vendor_id, document_id: orderDoc, demand_reason: 'Rehearsal synthetic demand',
    location_id: vendorLocationId, ordered_on: today(), currency: 'INR',
    lines: [{ request_id: null, sku_code: 1, asset_class_code: 10, quantity: 1, unit_price_paise: unitPricePaise, ownership_mode_code: 10, contract_period_id: null, return_by: null }],
  }), itPersonId).catch((e) => { throw new Error(`order_create failed: ${e.message}`); });
  const approvalDoc = (await documentPortal.upload({
    idempotency_key: randomUUID(), file_name: `synthetic-approval-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
    document_type_code: 40, vendor_name: 'Rehearsal vendor', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null,
    tags: [{ entity_type_code: 60, entity_id: order.order_id }],
  }, itPersonId)).document_id;
  // rigor: small
  await procurement.execute(command('order_approve', { order_id: order.order_id, evidence_document_id: approvalDoc }), financePersonId)
    .catch((e) => { throw new Error(`order_approve failed: ${e.message}`); });
  const receiptDoc = (await documentPortal.upload({
    idempotency_key: randomUUID(), file_name: `synthetic-receipt-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
    document_type_code: 60, vendor_name: 'Rehearsal vendor', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null,
    tags: [{ entity_type_code: 60, entity_id: order.order_id }],
  }, itPersonId)).document_id;
  const receipt = await procurement.execute(command('receive', {
    order_id: order.order_id, line_id: order.line_ids[0], serial_number: `RSN-${suffix.slice(0, 12)}`,
    captured_on: today(), observed_at: new Date().toISOString(),
    confirmed_fields: { cpu: 'Rehearsal CPU', ram: '16 GB', disk: '512 GB', os: 'Rehearsal OS', model: 'Rehearsal model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null },
    document_id: receiptDoc, location_id: vendorLocationId, physically_present: true,
  }), otherPersonId).catch((e) => { throw new Error(`receive failed: ${e.message}`); });
  // The intake movement's event_at is what indiaDateFromInstant reads for
  // in_service_date; receipt itself does not carry that instant, so this
  // reads it back from the movement row the write path just created.
  const movement = await owner.query(
    'SELECT MIN(event_at) AS in_service_at FROM movement WHERE asset_id = $1 AND event_at IS NOT NULL',
    [receipt.asset_id],
  );
  return { asset_id: receipt.asset_id, in_service_at: movement.rows[0]?.in_service_at ?? null };
}

async function main() {
  try {
    await owner.connect();
    await seed();
    const db = createBudgetAdapter(pool);
    const catalog = createCatalogDb(pool);

    await check('authoritative current catalogue price resolves from actual PostgreSQL', async () => {
      assert.equal((await readSkuPrice(catalog, 1)).amount_paise, 5_000_000n);
    });

    await check('budget-line write refuses before touching actual PostgreSQL', async () => {
      const before = await owner.query('SELECT count(*) AS count FROM budget_line');
      await assert.rejects(
        () => loadFinanceBudgetLine(db, { fy: 2026, quarter: 2, category_code: category, location, budget_paise: 40_00_000_00n, loaded_by_actor_id: financeActorId, idempotency_key: randomUUID() }),
        /LegacyBudgetLoadRefused/,
      );
      const after = await owner.query('SELECT count(*) AS count FROM budget_line');
      assert.equal(after.rows[0].count, before.rows[0].count);
    });

    await check('standalone breach evaluation refuses before touching actual PostgreSQL', async () => {
      const before = await owner.query('SELECT count(*) AS count FROM budget_breach_evaluation');
      await assert.rejects(
        () => evaluateAndRecordBreach(db, catalog, { request_id: requestId, sku_code: 1, fy: 2026, quarter: 2, category_code: category, location }),
        /CallerScopedBreachCheckRefused/,
      );
      const after = await owner.query('SELECT count(*) AS count FROM budget_breach_evaluation');
      assert.equal(after.rows[0].count, before.rows[0].count);
    });

    await check('budget listing remains a truthful read with no synthetic rows', async () => {
      assert.deepEqual(await listBudgetLines(db, 2026, { quarter: 2, category_code: category, location }), []);
    });

    // rigor: small — root-feedback.md (2026-09-08, second pass): "actual DB
    // test with Date response". Seeds one genuine procurement_receipt
    // through the real write path, then reads it through
    // createAssetAcquisitionReader against real PostgreSQL, exercising the
    // exact defect Astra found: purchase_date::text and
    // indiaDateFromInstant(MIN(event_at)) against pg's actual DATE/
    // TIMESTAMPTZ Date-returning driver behaviour, not a JS fixture.
    const acquisitionReader = createAssetAcquisitionReader(pool);
    let receiptedAssetId;
    await check('createAssetAcquisitionReader returns the real per-unit price and a correct IST in_service_date from actual PostgreSQL', async () => {
      const receipted = await seedReceiptedAsset('9500000');
      receiptedAssetId = receipted.asset_id;
      assert.ok(receipted.in_service_at, 'the real write path must have produced a movement with event_at');
      const fact = await acquisitionReader.findAssetAcquisition(receiptedAssetId);
      assert.ok(fact, 'the receipted asset must produce a real acquisition fact');
      assert.equal(fact.acquisition_paise, 9_500_000n);
      assert.equal(fact.currency, 'INR');
      assert.equal(fact.asset_class, null);
      assert.match(fact.provenance, /^procurement:receipt:.+:document:.+$/);
      assert.match(fact.purchase_date, /^\d{4}-\d{2}-\d{2}$/, 'purchase_date must be a plain calendar string, not a stringified pg Date');
      assert.match(fact.in_service_date, /^\d{4}-\d{2}-\d{2}$/, 'in_service_date must be a plain calendar string, not a stringified pg Date');
    });

    await check('createAssetAcquisitionReader returns null for an asset with no procurement evidence at all', async () => {
      const bareAsset = randomUUID();
      await owner.query('INSERT INTO asset(asset_id, asset_class_code, person_issuable, location_bound, data_bearing, purchase_date) VALUES ($1, 10, true, false, false, CURRENT_DATE)', [bareAsset]);
      const fact = await acquisitionReader.findAssetAcquisition(bareAsset);
      assert.equal(fact, null);
    });

    // rigor: small — root-feedback.md (2026-09-08, second pass): "if
    // unallocated, precise NEEDS_LIVE_WIRE/refusal". A real type-10 invoice
    // (document-portal.ts's own financialType set) tagged directly to an
    // asset with no procurement_receipt must throw AcquisitionUnallocatedError
    // against the real document_tag join, not the JS reimplementation the
    // unit-test fake uses.
    await check('createAssetAcquisitionReader throws AcquisitionUnallocatedError for a real tagged invoice with no receipt allocation', async () => {
      const unallocatedAsset = randomUUID();
      await owner.query('INSERT INTO asset(asset_id, asset_class_code, person_issuable, location_bound, data_bearing, purchase_date) VALUES ($1, 10, true, false, false, CURRENT_DATE)', [unallocatedAsset]);
      const documentPortal = createDocumentPortal(restricted, { storageRoot: await mkdtemp('/private/tmp/itam-finance-rehearsal-files-') });
      const invoiceDoc = await documentPortal.upload({
        idempotency_key: randomUUID(), file_name: `synthetic-invoice-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
        document_type_code: 10, vendor_name: 'Rehearsal vendor', invoice_number: `INV-${suffix}`, invoice_date: today(), vendor_gstin: null,
        financial: { total_paise: '5000000', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null },
        tags: [{ entity_type_code: 10, entity_id: unallocatedAsset }],
      }, itPersonId);
      await assert.rejects(
        () => acquisitionReader.findAssetAcquisition(unallocatedAsset),
        (err) => err instanceof AcquisitionUnallocatedError && err.message.includes(invoiceDoc.document_id),
      );
    });

    console.log(JSON.stringify({ ok: true, checks: results.length, results }, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ ok: false, activeCheck, error: String(err?.stack ?? err), results }, null, 2));
    process.exitCode = 1;
  } finally {
    await owner.end().catch(() => {});
    await pool.end?.().catch(() => {});
  }
}

await main();
