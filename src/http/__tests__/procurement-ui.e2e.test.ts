// Built UI with synthetic, source-shaped HTTP fixtures. Real PostgreSQL acceptance
// separately owns locks, roles, physical receipt, document storage and replay.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright-core'
import type { FastifyInstance } from 'fastify'
import { createDbHandle } from '../../db/pool.js'
import { createApp } from '../app.js'
import { needsLiveWireAuthGuard } from '../server.js'
import { registerStaticSite } from '../static-site.js'
import { parseDocumentUpload } from '../../services/document-portal.js'
import { parseProcurementCommand } from '../../services/procurement-portal.js'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable = existsSync(CHROME) && existsSync(resolve(import.meta.dirname, '../../../web/dist/index.html'))
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-06T00:00:00.000001Z'; const csrf = 'p'.repeat(43)
const prefix = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n'
const bytes = Buffer.from(`${prefix}xref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n${String(prefix.indexOf('2 0 obj')).padStart(10, '0')} 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n${prefix.length}\n%%EOF\n`)
const hash = createHash('sha256').update(bytes).digest('hex')
const vendor = { vendor_id: id(1), event_id: id(2), previous_event_id: null, state_code: 1020, state_alias: 'Active', legal_name: 'Synthetic vendor', trading_name: null,
  category: 'Hardware', contact: 'Recorded contact', escalation_contact: 'Recorded escalation', payment_terms: 'Net 30', service_terms: 'Recorded service terms', warranty_counterparty: false,
  owner_person_id: 'owner-text', reason: 'Recorded approval', actor_person_id: 'human-text', recorded_at: at }
const contract = { period_id: id(3), contract_id: id(4), previous_period_id: null, vendor_id: id(1), vendor_event_id: id(2), reference: 'Synthetic contract', contract_type: 'Rental',
  starts_on: '2026-09-01', ends_on: '2027-08-31', notice_days: 30, value_paise: '9007199254740993', currency: 'INR', auto_renew: false, owner_person_id: 'owner-text',
  document_id: id(5), conditions: 'Recorded contract terms', actor_person_id: 'human-text', recorded_at: at, state_code: 1110, state_alias: 'Active', cancellation: null }
const orderRecord = { order_id: id(7), reference: 'Synthetic PO', vendor_id: id(1), vendor_event_id: id(2), document_id: id(5), demand_reason: 'Recorded demand', location_id: id(6),
  ordered_on: '2026-09-01', currency: 'INR', actor_person_id: 'human-text', recorded_at: at, state_code: 920, state_alias: 'Approved' }
const order = (state = 920) => ({ ...orderRecord, state_code: state, state_alias: state === 910 ? 'Draft' : state === 940 ? 'Cancelled' : 'Approved',
  approved_by: state === 910 ? null : 'finance-text', approved_at: state === 910 ? null : at, cancellation: state === 940 ? { order_id: id(7), actor_person_id: 'finance-text', evidence_document_id: id(5), reason: 'Recorded cancellation', recorded_at: at } : null,
  total_paise: '18014398509481986', receipts: [], receipts_truncated: false, unit_page_url: `/api/procurement/orders/${id(7)}/units`,
  lines: [{ order_id: id(7), line_id: id(8), request_id: null, sku_code: 1, asset_class_code: 10, quantity: 2, unit_price_paise: '9007199254740993', ownership_mode_code: 10,
    contract_period_id: null, return_by: null, received_quantity: 0, provisional_quantity: state === 910 ? 0 : 2 }] })
const documentFixture = (type = 30, entity = 40, entityId = id(1), financial: unknown = undefined) => ({ document_id: id(5), document_type_code: type,
  document_type_alias: ({ 30: 'Purchase order', 40: 'Approval', 50: 'Contract', 60: 'Receipt proof' } as Record<number, string>)[type] || 'Invoice',
  is_financial: [10, 20, 30].includes(type), vendor_name: 'Synthetic issuer', invoice_number: null, invoice_date: null, vendor_gstin: null,
  financial: financial ?? ([10, 20, 30].includes(type) ? { total_paise: '9007199254740993', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null } : null),
  uploaded_by_person_id: 'uploader-text', recorded_at: at, tags: [{ entity_type_code: entity, entity_id: entityId, entity_type_alias: entity === 40 ? 'Vendor' : entity === 50 ? 'Contract' : 'Order' }],
  blob: { sha256: hash, byte_length: bytes.length, content_type: 'application/pdf', file_name: 'synthetic-evidence.pdf', audit_event_id: id(9) } })
const pageOf = (items: unknown[], next: string | null = null) => ({ items, next_cursor: next, computed_at: at })

describe.skipIf(!runnable)('built procurement and actual file selection', () => {
  let app: FastifyInstance; let browser: Browser; let base: string
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard()); expect(registerStaticSite(app)).toBe(true)
    await app.listen({ host: '127.0.0.1', port: 0 }); const address = app.server.address(); base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
    browser = await chromium.launch({ executablePath: CHROME })
  }, 60_000)
  afterAll(async () => { await browser?.close(); await app?.close() })
  async function pageFor(width: number, roles = [10]): Promise<Page> {
    const page = await browser.newPage({ viewport: { width, height: 1000 } })
    await page.route(`${base}/auth/whoami`, r => r.fulfill({ json: { person_id: 'employee-test', roles, csrf_token: csrf, first_name: 'Synthetic', last_name: 'employee', company_email: 'synthetic@example.test' } }))
    await page.route(`${base}/api/requests`, r => r.fulfill({ json: { requests: [] } })); await page.route(`${base}/api/queues/due`, r => r.fulfill({ json: [] }))
    await page.route(`${base}/api/intake/locations`, r => r.fulfill({ json: { locations: [{ location_id: id(6), name: 'Actual receiving place', city: 'Actual city' }] } }))
    await page.route(`${base}/api/procurement/vendors?*`, r => r.fulfill({ json: pageOf([vendor]) }))
    await page.route(`${base}/api/procurement/contracts?*`, r => r.fulfill({ json: pageOf([contract]) }))
    await page.route(`${base}/api/procurement/owners?*`, r => r.fulfill({ json: pageOf([{ person_id: 'owner-text', first_name: 'Actual owner', last_name: null }]) }))
    await page.route(`${base}/api/procurement/skus?*`, r => r.fulfill({ json: pageOf([{ sku_code: 1, sku_alias: 'Actual SKU', active: true, spec_text: 'Recorded specification', unit_price_paise: null, effective_from: '2026-09-01' }]) }))
    await page.route(`${base}/api/procurement/orders?*`, r => r.fulfill({ json: pageOf([orderRecord]) }))
    await page.route(`${base}/api/procurement/orders/${id(7)}`, r => r.fulfill({ json: order() }))
    // Detail reads the procurement lane added (GET vendors/:vendorId, contracts/:periodId); the
    // list rows above stay the source of the current event id so the amendment-conflict test can
    // hand out a fresh event on reload.
    let vendorDetailReads = 0
    await page.route(`${base}/api/procurement/vendors/${id(1)}`, r => {
      // Second open of the vendor (after the amendment-conflict reload) carries the fresh event id(23).
      const current = { ...vendor, event_id: ++vendorDetailReads === 1 ? id(2) : id(23) }
      return r.fulfill({ json: { ...current, computed_at: at, history: [{ event_id: current.event_id, previous_event_id: null, state_code: 1020, reason: 'Recorded approval', actor_person_id: 'human-text', recorded_at: at }],
        spend: { currency: 'INR', open_order_count: 1, cancelled_order_count: 0, committed_paise: '18014398509481986', received_paise: '0', finance_actuals: null, finance_actuals_reason: 'Finance actuals are not wired to vendor spend' },
        orders: [{ order_id: id(7), reference: 'Synthetic PO', ordered_on: '2026-09-01', total_paise: '18014398509481986', cancelled: false, state_code: 920 }], orders_truncated: false } }) })
    await page.route(`${base}/api/procurement/contracts/${id(3)}`, r => r.fulfill({ json: { ...contract, computed_at: at,
      assets: { items: [], truncated: false }, services: { items: [], truncated: false }, seats: { items: [], unavailable: true, reason: 'Seat linkage is not wired for contracts' } } }))
    return page
  }
  async function navigate(page: Page, destination: string): Promise<void> {
    const mobile = page.viewportSize()!.width <= 720
    if (mobile) { await page.locator('[data-ui-mobile-toggle]').click(); await page.locator('[data-ui-mobile-dialog]').waitFor() }
    await page.locator(`[data-ui-${mobile ? 'mobile' : 'nav'}-item="${destination}"]`).click()
    if (mobile) await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' })
  }
  async function selectDocument(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Choose document evidence', exact: true }).click()
    await page.getByRole('button', { name: 'Open document synthetic-evidence.pdf', exact: true }).click()
    await page.getByRole('button', { name: 'Use document', exact: true }).click()
  }
  async function screenshot(page: Page, name: string): Promise<void> {
    if (process.env.PROCUREMENT_UI_SCREENSHOTS !== '1') return
    const dir = resolve(import.meta.dirname, '../../../docs/verification/2026-09-07-procurement-ui'); await mkdir(dir, { recursive: true })
    await page.evaluate(() => { document.querySelector('[data-ui-content]')?.scrollTo(0, 0); document.querySelector('[data-ui-shell-body]')?.scrollTo(0, 0) })
    await page.screenshot({ path: resolve(dir, name), fullPage: true })
  }
  const control = (page: Page, field: string) => page.locator(`#app-s44-f-${field}`)

  it.each([375, 1440])('uploads selected bytes and retries both file and purchase attempts unchanged at %ipx', async width => {
    const page = await pageFor(width); const uploads: Record<string, unknown>[] = []; const writes: Record<string, unknown>[] = []
    try {
      await page.route(`${base}/api/documents?*`, r => r.fulfill({ json: { rows: [], next_cursor: null } }))
      await page.route(`${base}/api/documents/upload`, async r => {
        expect(r.request().headers()['x-csrf-token']).toBe(csrf); const payload = r.request().postDataJSON(); parseDocumentUpload(payload); uploads.push(payload)
        if (uploads.length === 1) return r.fulfill({ status: 503, json: { error: 'DocumentStorageOrDatabaseUnavailable' } })
        return r.fulfill({ status: 201, json: documentFixture(30, 40, id(1), payload.financial) })
      })
      await page.route(`${base}/api/procurement/orders`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'order_create' }); writes.push(payload)
        return writes.length === 1 ? r.fulfill({ status: 503, json: { error: 'unavailable' } }) : r.fulfill({ json: { idempotency_key: payload.idempotency_key, order_id: id(7), line_ids: [id(8)], state_code: 910, audit_event_id: id(12) } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'procurement-and-pos')
      await page.getByRole('button', { name: 'Create purchase order', exact: true }).click()
      await control(page, 'reference').fill('Synthetic PO'); await control(page, 'vendor_id').selectOption(id(1)); await control(page, 'demand_reason').fill('Recorded demand')
      await control(page, 'location_id').selectOption(id(6)); await control(page, 'ordered_on').fill('2026-09-01')
      await control(page, 'line_0_sku_code').selectOption('1'); await control(page, 'line_0_asset_class_code').selectOption('10'); await control(page, 'line_0_quantity').fill('1')
      await control(page, 'line_0_unit_price_paise').fill('9007199254740993'); await control(page, 'line_0_ownership_mode_code').selectOption('10')
      await page.getByRole('button', { name: 'Choose document evidence', exact: true }).click(); await page.getByRole('button', { name: 'Upload a new document', exact: true }).click()
      const chosen = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Choose file', exact: true }).click()
      await (await chosen).setFiles({ name: 'synthetic-evidence.pdf', mimeType: 'application/pdf', buffer: bytes })
      await page.getByText('synthetic-evidence.pdf', { exact: true }).waitFor()
      await control(page, 'document_type_code').selectOption('30'); await control(page, 'vendor_name').fill('Synthetic issuer')
      await control(page, 'total_paise').fill('9007199254740993'); await control(page, 'currency').fill('INR'); await screenshot(page, `document-upload-${width}.png`)
      await page.getByRole('button', { name: 'Upload document', exact: true }).click(); await page.getByRole('button', { name: 'Retry the same upload', exact: true }).waitFor()
      expect(uploads).toHaveLength(1); expect(await control(page, 'vendor_name').isDisabled()).toBe(true)
      await page.getByRole('button', { name: 'Retry the same upload', exact: true }).click(); await page.getByRole('button', { name: 'Use document', exact: true }).click()
      expect(uploads).toHaveLength(2); expect(uploads[1]).toEqual(uploads[0]); expect(uploads[0]!.content_base64).toBe(bytes.toString('base64'))
      await screenshot(page, `order-form-${width}.png`)
      await page.getByRole('button', { name: 'Create purchase order', exact: true }).click(); await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).waitFor()
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).click(); await page.getByRole('heading', { name: 'Saved procurement operation', exact: true }).waitFor()
      expect(writes).toHaveLength(2); expect(writes[1]).toEqual(writes[0]); expect(writes[0]!.document_id).toBe(id(5))
      expect((writes[0]!.lines as { unit_price_paise: string }[])[0]!.unit_price_paise).toBe('9007199254740993')
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 45_000)

  it.each([375, 1440])('approves, pages actual provisional identities and records Finance cancellation at %ipx', async width => {
    const page = await pageFor(width, [40]); const writes: Record<string, unknown>[] = []; let state = 910
    try {
      await page.route(`${base}/api/documents?*`, r => r.fulfill({ json: { rows: [documentFixture(40, 60, id(7))], next_cursor: null } }))
      await page.route(`${base}/api/procurement/orders/${id(7)}`, r => r.fulfill({ json: order(state) }))
      await page.route(`${base}/api/procurement/orders/${id(7)}/units?*`, r => {
        const next = new URL(r.request().url()).searchParams.has('after'); return r.fulfill({ json: pageOf([{ asset_id: id(next ? 22 : 21), line_id: id(8), unit_number: next ? 2 : 1, serial_number: null, receipt: null }], next ? null : id(21)) }) })
      await page.route(`${base}/api/procurement/orders/${id(7)}/approve`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'order_approve', order_id: id(7) }); writes.push(payload); state = 920
        return r.fulfill({ json: { idempotency_key: payload.idempotency_key, order_id: id(7), state_code: 920, approved_by: 'finance-text', audit_event_id: id(12) } }) })
      await page.route(`${base}/api/procurement/orders/${id(7)}/cancel`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'order_cancel', order_id: id(7) }); writes.push(payload); state = 940
        return r.fulfill({ json: { idempotency_key: payload.idempotency_key, order_id: id(7), state_code: 940, audit_event_id: id(13) } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'procurement-and-pos'); await page.getByRole('button', { name: 'Open order Synthetic PO', exact: true }).click()
      expect(await page.getByRole('button', { name: 'Receive an ordered asset', exact: true }).count()).toBe(0)
      await page.getByRole('button', { name: 'Approve purchase order', exact: true }).click(); await selectDocument(page)
      await page.getByRole('button', { name: 'Approve purchase order', exact: true }).click(); await page.getByRole('button', { name: 'Reload current record', exact: true }).click()
      await page.getByRole('button', { name: 'View ordered assets', exact: true }).click(); await page.getByRole('button', { name: 'Open ordered asset ' + id(21), exact: true }).waitFor()
      await screenshot(page, `provisional-assets-${width}.png`); await page.getByRole('button', { name: 'Next page', exact: true }).click()
      await page.getByRole('button', { name: 'Open ordered asset ' + id(22), exact: true }).click(); await page.getByText('Not recorded; provisional identity', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Back', exact: true }).click(); await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByRole('button', { name: 'Cancel purchase order', exact: true }).click(); await control(page, 'reason').fill('Recorded cancellation'); await selectDocument(page)
      await page.getByRole('button', { name: 'Cancel purchase order', exact: true }).click(); await page.getByRole('button', { name: 'Reload current record', exact: true }).click()
      await page.getByText('0940 · Cancelled', { exact: true }).waitFor(); expect(writes).toHaveLength(2)
      expect(await page.getByRole('button', { name: 'Approve purchase order', exact: true }).count()).toBe(0); expect(await page.getByRole('button', { name: 'Cancel purchase order', exact: true }).count()).toBe(0)
    } finally { await page.close() }
  }, 40_000)

  it.each([375, 1440])('records only an explicitly observed first receipt at the reviewed location at %ipx', async width => {
    const page = await pageFor(width); const writes: Record<string, unknown>[] = []
    try {
      await page.route(`${base}/api/documents?*`, r => r.fulfill({ json: { rows: [documentFixture(60, 60, id(7))], next_cursor: null } }))
      await page.route(`${base}/api/procurement/orders/${id(7)}/receive`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'receive', order_id: id(7) }); writes.push(payload)
        return r.fulfill({ json: { idempotency_key: payload.idempotency_key, order_id: id(7), line_id: id(8), asset_id: id(21), capture_id: id(31), procurement_receipt_id: id(32),
          reversal_capture_id: null, movement_ids: [id(33)], coverage_ids: [], document_links: [], audit_event_ids: [id(34)], audit_event_id: id(35), ownership_mode_code: 10 } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'procurement-and-pos'); await page.getByRole('button', { name: 'Open order Synthetic PO', exact: true }).click()
      await page.getByRole('button', { name: 'Receive an ordered asset', exact: true }).click()
      expect(await control(page, 'serial_number').inputValue()).toBe(''); expect(await control(page, 'observed_at').inputValue()).toBe(''); expect(await control(page, 'physically_present').isChecked()).toBe(false)
      await control(page, 'line_id').selectOption(id(8)); await control(page, 'serial_number').fill('PHYSICAL-SERIAL'); await control(page, 'captured_on').fill('2026-09-06')
      await control(page, 'observed_at').fill('2026-09-06T12:30'); await control(page, 'model').fill('Observed model'); await selectDocument(page)
      await page.getByRole('button', { name: 'Receive an ordered asset', exact: true }).click(); await page.getByRole('alert').waitFor(); expect(writes).toHaveLength(0)
      await control(page, 'physically_present').check(); await screenshot(page, `first-receipt-${width}.png`)
      await page.getByRole('button', { name: 'Receive an ordered asset', exact: true }).click(); await page.getByRole('heading', { name: 'Saved procurement operation', exact: true }).waitFor()
      expect(writes).toHaveLength(1); expect(writes[0]!.location_id).toBe(id(6)); expect(writes[0]).not.toHaveProperty('actor'); expect(writes[0]).not.toHaveProperty('asset_id')
      expect(writes[0]).not.toHaveProperty('state_code'); expect(writes[0]!.confirmed_fields).toMatchObject({ model: 'Observed model', cpu: null, is_intel_mac: null })
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 40_000)

  it.each([375, 1440])('uses a fresh vendor event after amendment conflict at %ipx', async width => {
    const page = await pageFor(width, [90]); const writes: Record<string, unknown>[] = []; let reads = 0
    try {
      await page.route(`${base}/api/procurement/vendors?*`, r => r.fulfill({ json: pageOf([{ ...vendor, event_id: ++reads === 1 ? id(2) : id(23) }]) }))
      await page.route(`${base}/api/procurement/vendors/${id(1)}/amend`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'vendor_amend', vendor_id: id(1) }); writes.push(payload)
        return writes.length === 1 ? r.fulfill({ status: 409, json: { error: 'ProcurementVendorVersionConflict' } })
          : r.fulfill({ json: { idempotency_key: payload.idempotency_key, vendor_id: id(1), event_id: id(24), state_code: 1020, audit_event_id: id(25) } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'vendors'); await page.getByRole('button', { name: 'Open vendor Synthetic vendor', exact: true }).click()
      await page.getByRole('button', { name: 'Amend vendor details', exact: true }).click(); await control(page, 'reason').fill('Updated terms'); await control(page, 'payment_terms').fill('Net 45')
      await page.getByRole('button', { name: 'Amend vendor details', exact: true }).click(); await page.getByText('The vendor changed. Reload the current record before amending or changing its state.', { exact: true }).waitFor()
      expect(await control(page, 'warranty_counterparty').isDisabled()).toBe(true)
      // Reload in detail context re-reads the vendor detail (fresh event id(23)) and stays on the record.
      await page.getByRole('button', { name: 'Reload current record', exact: true }).click(); await page.getByText(`Current event ${id(23)}`).or(page.getByText(id(23), { exact: true })).first().waitFor()
      await page.getByRole('button', { name: 'Amend vendor details', exact: true }).click(); await control(page, 'reason').fill('Updated terms'); await control(page, 'payment_terms').fill('Net 45')
      await page.getByRole('button', { name: 'Amend vendor details', exact: true }).click(); await page.getByRole('heading', { name: 'Saved procurement operation', exact: true }).waitFor()
      expect(writes).toHaveLength(2); expect(writes[0]!.expected_event_id).toBe(id(2)); expect(writes[1]!.expected_event_id).toBe(id(23)); expect(writes[0]!.idempotency_key).not.toBe(writes[1]!.idempotency_key)
      expect(writes[1]).not.toHaveProperty('legal_name'); expect(writes[1]).not.toHaveProperty('state_code')
    } finally { await page.close() }
  }, 35_000)

  it('records a contract using scoped owner options and cancellation evidence linked to that contract', async () => {
    const page = await pageFor(1440, [40]); const writes: Record<string, unknown>[] = []; let forbiddenPeopleReads = 0
    try {
      await page.route(`${base}/api/people?*`, r => { forbiddenPeopleReads++; return r.fulfill({ status: 403, json: { error: 'forbidden' } }) })
      await page.route(`${base}/api/documents?*`, r => { const q = new URL(r.request().url()).searchParams; return r.fulfill({ json: { rows: [q.get('entity_type_code') === '50' ? documentFixture(40, 50, id(4)) : documentFixture(50)], next_cursor: null } }) })
      await page.route(`${base}/api/procurement/contracts`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'contract_create' }); writes.push(payload)
        return r.fulfill({ json: { idempotency_key: payload.idempotency_key, contract_id: id(4), period_id: id(3), audit_event_id: id(41) } }) })
      await page.route(`${base}/api/procurement/contracts/${id(3)}/cancel-outside`, r => { const payload = r.request().postDataJSON(); parseProcurementCommand({ ...payload, operation: 'contract_cancel_outside', period_id: id(3) }); writes.push(payload)
        return r.fulfill({ json: { idempotency_key: payload.idempotency_key, contract_id: id(4), period_id: id(3), state_code: 1150, notice_action_code: 20, audit_event_id: id(42) } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'contracts-and-renewals'); await page.getByRole('button', { name: 'Record contract period', exact: true }).click()
      await control(page, 'vendor_id').selectOption(id(1)); await control(page, 'reference').fill('Synthetic contract'); await control(page, 'contract_type').fill('Rental')
      await control(page, 'starts_on').fill('2026-09-01'); await control(page, 'ends_on').fill('2027-08-31'); await control(page, 'notice_days').fill('30')
      await control(page, 'value_paise').fill('9007199254740993'); await control(page, 'owner_person_id').selectOption('owner-text'); await control(page, 'conditions').fill('Recorded contract terms'); await selectDocument(page)
      await page.getByRole('button', { name: 'Record contract period', exact: true }).click(); await page.getByRole('button', { name: 'Reload current record', exact: true }).click()
      await page.getByRole('button', { name: 'Open contract Synthetic contract', exact: true }).click(); await page.getByRole('button', { name: 'Cancel outside notice window', exact: true }).click()
      await control(page, 'cancelled_on').fill('2026-09-06'); await control(page, 'reason').fill('Recorded cancellation outside notice'); await selectDocument(page)
      await page.getByRole('button', { name: 'Cancel outside notice window', exact: true }).click(); await page.getByRole('heading', { name: 'Saved procurement operation', exact: true }).waitFor()
      expect(forbiddenPeopleReads).toBe(0); expect(writes).toHaveLength(2); expect(writes[0]!.owner_person_id).toBe('owner-text'); expect(writes[1]).not.toHaveProperty('period_id')
    } finally { await page.close() }
  }, 40_000)
})
