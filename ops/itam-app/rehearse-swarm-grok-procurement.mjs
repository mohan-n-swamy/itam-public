// Disposable local PostgreSQL rehearsal for grok-procurement. Root prepares schema.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createCatalogPortal } from '../../dist/services/catalog-portal.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { mkdtemp } from 'node:fs/promises';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_grok_procurement_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const db = createDbHandle(url.href);
const restricted = { ...db, transaction: work => db.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'"); return work(tx);
}) };
const portal = createProcurementPortal(restricted);
const catalog = createCatalogPortal(restricted);
const suffix = randomUUID();
const results = [];
const actors = { it: `gproc-it-${suffix}`, finance: `gproc-finance-${suffix}`, vendor: `gproc-vendor-${suffix}`, sku: `gproc-sku-${suffix}` };
const locationId = randomUUID();
const storageRoot = await mkdtemp('/private/tmp/itam-gproc-files-');
const documentPortal = createDocumentPortal(restricted, { storageRoot });
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const command = (operation, rest) => ({ operation, idempotency_key: randomUUID(), ...rest });
let active = 'setup'; let vendorId; let documents = [];
async function check(name, work) { active = name; await work(); results.push({ name, result: 'PASS' }); }
async function upload(type, entityType, entityId, actor = actors.finance) {
  return documentPortal.upload({
    idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: png,
    document_type_code: type, vendor_name: 'Synthetic supplier', invoice_number: null, invoice_date: null, vendor_gstin: null,
    financial: [10, 20, 30].includes(type) ? { total_paise: '9900000', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null } : null,
    tags: [{ entity_type_code: entityType, entity_id: entityId }],
  }, actor);
}
try {
  await owner.connect();
  for (const [name, id] of Object.entries(actors)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
      VALUES($1,$1,$2,'Acceptance',$3,'active','Procurement city')`, [id, name, `${id}@example.invalid`]);
  }
  for (const [name, role] of [['it', 10], ['finance', 40], ['vendor', 90], ['sku', 100]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [actors[name], role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=clock_timestamp(),status='ok'`);
  await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic SKU',false) ON CONFLICT(sku_code) DO NOTHING`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [locationId, `Store ${suffix}`, 'Procurement city']);

  await check('receipt-binding SECURITY DEFINER function denies PUBLIC execute and grants only the application role', async () => {
    const privilege = await owner.query(`SELECT
      EXISTS (
        SELECT 1
        FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = 'itam.procurement_bind_receipt(uuid,text)'::regprocedure
          AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
      ) AS public_execute,
      has_function_privilege('itam_app', 'itam.procurement_bind_receipt(uuid,text)', 'EXECUTE') AS application_execute`);
    assert.equal(privilege.rows[0].public_execute, false);
    assert.equal(privilege.rows[0].application_execute, true);
  });

  await check('vendor history and quoted spend links; finance actuals stay null', async () => {
    const created = await portal.execute(command('vendor_create', { legal_name: 'Synthetic supplier', trading_name: null, category: 'Hardware', contact: 'Contact', escalation_contact: 'Escalation', payment_terms: 'Terms', service_terms: 'SLA', warranty_counterparty: true, owner_person_id: actors.vendor, reason: 'Onboarding' }), actors.it);
    vendorId = created.vendor_id;
    await portal.execute(command('vendor_transition', { vendor_id: vendorId, expected_event_id: created.event_id, state_code: 1020, reason: 'Verified' }), actors.vendor);
    documents.push((await upload(20, 40, vendorId)).document_id, (await upload(50, 40, vendorId)).document_id);
    const detail = await portal.readVendor(vendorId, actors.vendor);
    assert.ok(detail.history.length >= 2);
    assert.equal(detail.spend.finance_actuals, null);
    assert.equal(detail.spend.currency, 'INR');
    assert.match(detail.spend.committed_paise, /^(0|[1-9][0-9]*)$/);
  });

  await check('wrong document tag or metadata-only id cannot create a PO', async () => {
    const other = await portal.execute(command('vendor_create', { legal_name: 'Other supplier', trading_name: null, category: 'Hardware', contact: 'Contact', escalation_contact: 'Escalation', payment_terms: 'Terms', service_terms: 'SLA', warranty_counterparty: false, owner_person_id: actors.vendor, reason: 'Other' }), actors.it);
    await portal.execute(command('vendor_transition', { vendor_id: other.vendor_id, expected_event_id: other.event_id, state_code: 1020, reason: 'Verified' }), actors.vendor);
    const foreign = (await upload(20, 40, other.vendor_id)).document_id;
    const line = { request_id: null, sku_code: 1, asset_class_code: 10, quantity: 1, unit_price_paise: '9900000', ownership_mode_code: 10, contract_period_id: null, return_by: null };
    await assert.rejects(portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: foreign, demand_reason: 'Demand', location_id: locationId, ordered_on: today(), currency: 'INR', lines: [line] }), actors.it), /ProcurementDocumentUnavailable/);
    await assert.rejects(portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: randomUUID(), demand_reason: 'Demand', location_id: locationId, ordered_on: today(), currency: 'INR', lines: [line] }), actors.it), /ProcurementDocumentUnavailable/);
  });

  await check('contract asset links exclude live cancelled provisionals from operational counts and keep history', async () => {
    const end = new Date(`${today()}T00:00:00Z`); end.setUTCFullYear(end.getUTCFullYear() + 1);
    const periodEnd = end.toISOString().slice(0, 10);
    const contract = await portal.execute(command('contract_create', { contract_id: null, previous_period_id: null, vendor_id: vendorId, reference: `RENT-${suffix}`, contract_type: 'Rental', starts_on: today(), ends_on: periodEnd, notice_days: 30, value_paise: '12000000', currency: 'INR', auto_renew: false, owner_person_id: actors.it, document_id: documents[1], conditions: 'Synthetic terms' }), actors.finance);
    const rented = { request_id: null, sku_code: 1, asset_class_code: 10, quantity: 1, unit_price_paise: '9900000', ownership_mode_code: 20, contract_period_id: contract.period_id, return_by: periodEnd };
    const created = await portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: documents[0], demand_reason: 'Rental demand', location_id: locationId, ordered_on: today(), currency: 'INR', lines: [rented] }), actors.it);
    const approval = (await upload(40, 60, created.order_id)).document_id;
    await portal.execute(command('order_approve', { order_id: created.order_id, evidence_document_id: approval }), actors.finance);
    const before = await portal.readContract(contract.period_id, actors.finance);
    assert.equal(before.assets.items.length, 1);
    assert.equal(before.assets.items[0].cancelled_order, false);
    assert.equal(before.seats.unavailable, true);
    await portal.execute(command('order_cancel', { order_id: created.order_id, evidence_document_id: approval, reason: 'Replacement PO' }), actors.finance);
    const after = await portal.readContract(contract.period_id, actors.finance);
    assert.equal(after.assets.items[0].cancelled_order, true);
    const spend = await portal.readVendor(vendorId, actors.finance);
    assert.ok(spend.orders.some(o => o.order_id === created.order_id && o.cancelled === true));
  });

  await check('notice-window boundary refuses the other action', async () => {
    const endDate = new Date(`${today()}T00:00:00Z`); endDate.setUTCDate(endDate.getUTCDate() + 5);
    const end = endDate.toISOString().slice(0, 10);
    const c = await portal.execute(command('contract_create', { contract_id: null, previous_period_id: null, vendor_id: vendorId, reference: `N-${randomUUID()}`, contract_type: 'Support', starts_on: today(), ends_on: end, notice_days: 30, value_paise: '12000', currency: 'INR', auto_renew: false, owner_person_id: actors.it, document_id: documents[1], conditions: 'Notice terms' }), actors.finance);
    const evidence = (await upload(40, 50, c.contract_id)).document_id;
    const cancel = command('contract_cancel_inside', { period_id: c.period_id, cancelled_on: today(), evidence_document_id: evidence, reason: 'Inside window' });
    await assert.rejects(portal.execute({ ...cancel, operation: 'contract_cancel_outside' }, actors.finance), /ProcurementContractNoticeWindowRefused/);
    const receipt = await portal.execute(cancel, actors.finance);
    assert.equal(receipt.notice_action_code, 10);
  });

  await check('catalogue reads as-of today; hardware writes refuse even for role 100', async () => {
    const listed = await catalog.list({ limit: '4' }, actors.sku);
    const sku1 = listed.items.find(s => s.sku_code === 1);
    assert.ok(sku1);
    assert.ok(Array.isArray(sku1.scheduled_versions));
    assert.match(sku1.authorisation, /software SKUs/);
    const detail = await catalog.readSku('1', actors.it);
    assert.equal(detail.sku_code, 1);
    assert.ok(Array.isArray(detail.scheduled_versions));
    await assert.rejects(catalog.execute(command('sku_authorise', { sku_code: 1 }), actors.sku), /CatalogAuthorisationUnavailable/);
    await assert.rejects(catalog.execute(command('sku_version', { sku_code: 1, sku_alias: 'Priced', effective_from: today(), unit_price_paise: '9900000' }), actors.sku), /CatalogPriceSourceUnavailable/);
    await assert.rejects(catalog.execute(command('sku_retire', { sku_code: 1, reason: 'Role 100 is software SKU, not hardware' }), actors.sku), /CatalogHardwareWriteUnavailable/);
    await assert.rejects(catalog.execute(command('grade_rule', { resolved_sku_code: 2, grade_code: 'NA', role_class: null, resolution_reason_code: 301, effective_from: today() }), actors.sku), /CatalogGradeNaUnmapped/);
  });

  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: active, message: error.message, code: error.code, detail: error.detail, name: error.name }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await db.end(); await owner.end(); }
