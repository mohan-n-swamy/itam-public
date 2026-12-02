// Browser contract tests use synthetic route responses. The separate scratch-PG
// journey proves persistence; these regressions cover UI races and exact payloads.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright-core'
import type { FastifyInstance } from 'fastify'
import { createDbHandle } from '../../db/pool.js'
import { createApp } from '../app.js'
import { needsLiveWireAuthGuard } from '../server.js'
import { registerStaticSite } from '../static-site.js'
import type { AssetRecord } from '../../../web/src/screens/live/asset-detail-read.js'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable = existsSync(CHROME) && existsSync(resolve(import.meta.dirname, '../../../web/dist/index.html'))
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const csrf = 'w'.repeat(43)
const time = '2026-09-06T00:00:00.000Z'
const asset = { asset_id: id(1), serial_number: 'TEST-SERIAL-1', asset_tag: 'TEST-TAG-1', asset_class_code: 10,
  person_issuable: true, location_bound: false, data_bearing: true, vendor_or_seller: null, invoice_number: null, po_reference: null,
  purchase_date: null, warranty_until: null, applecare_until: null, insurance_until: null, cpu: null, ram: '16 GB', disk: null, os: null,
  model: 'Synthetic device', config_source_code: 20, config_captured_at: null, merged_into_id: null, active: true,
  created_at: time, state_code: null, state_alias: null, as_of_movement_id: null }
const context = { asset_id: id(1), serial_number: 'TEST-SERIAL-1', expected_serial: 'TEST-SERIAL-1', expected_capture_id: null,
  expected_movement_id: null, captured_on: null, observed_at: null, baseline_custody_eligible: true,
  confirmed_fields: { cpu: null, ram: '16 GB', disk: null, os: null, model: 'Synthetic device', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null } }
const sourceLink = { staging_row_id: id(7), file_digest: 'a'.repeat(64), sheet_tab: 'Laptop register', sheet_row_number: 2,
  status_reported: 'In Use', location_reported: 'Synthetic office', issue_count: 0, imported_at: time }
const holding = { kind: 'asset', asset_id: id(1), asset_tag: asset.asset_tag, serial_number: asset.serial_number, model: asset.model,
  active: true, asset_class_code: 10, asset_class_alias: 'Laptop', state_code: null, custody_movement_id: null,
  custody_observed_at: null, custody_recorded_at: null, verified_custody: false, held_by_person: false,
  workbook_reported_assignment: true, loaner_return_by: null, source_links: [sourceLink] }
const holdings = (items = [holding]) => ({ items, total: items.length, next_cursor: null, computed_at: time, people_feed_as_of: time,
  source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' })
const savedContext = (chosen: AssetRecord = asset, reason = 'My workload needs more memory.') => ({ asset_id: chosen.asset_id, reason,
  asset_snapshot: { ...chosen, source_links: [sourceLink] } })
const contextEvent = (chosen: AssetRecord = asset, reason?: string) => ({ event_id: '1', request_id: id(20), event_kind: 'submission', event_at: time,
  actor_employee_id: 'person-test', delta: { request_context: savedContext(chosen, reason) } })
const requestRecord = (key: string, trigger = 30) => ({ request: { request_id: id(20), idempotency_key: key, request_ref: 'REQ-TEST-20', requester_employee_id: 'person-test', trigger_code: trigger, sku_code: null, platform_choice: false, created_at: time },
  stamp: { request_id: id(20), request_state_code: 210, submitted_at: time, last_transition_at: time, terminal_outcome: null },
  requester: { person_id: 'person-test', name: 'Synthetic employee', company_email: 'synthetic@example.test', office_city: 'Synthetic city', date_of_joining: '2026-09-01' },
  approvers: [], allowed_actions: ['cancel'], events: [], pending_reason: null })

describe.skipIf(!runnable)('live workflow browser contracts', () => {
  let app: FastifyInstance; let browser: Browser; let base: string
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard())
    expect(registerStaticSite(app)).toBe(true)
    await app.listen({ host: '127.0.0.1', port: 0 }); const address = app.server.address()
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
    browser = await chromium.launch({ executablePath: CHROME })
  }, 60_000)
  afterAll(async () => { await browser?.close(); await app?.close() })
  async function pageFor(width: number, roles = [10]): Promise<Page> {
    const page = await browser.newPage({ viewport: { width, height: 1000 } })
    // Isolate third-party font availability while retaining the bundled Montserrat
    // metrics. These contract screens use local Phosphor, not Material Symbols.
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({
      contentType: 'text/css',
      body: new URL(route.request().url()).searchParams.get('family')?.startsWith('Montserrat')
        ? `@import url("${base}/vendor/montserrat/montserrat.css");` : '',
    }))
    await page.route(`${base}/auth/whoami`, route => route.fulfill({ json: { person_id: 'person-test', roles, csrf_token: csrf, first_name: 'Synthetic', last_name: 'employee', company_email: 'synthetic@example.test' } }))
    await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [] } }))
    await page.route(`${base}/api/queues/due`, route => route.fulfill({ json: [] }))
    await page.route(`${base}/api/assets?*`, route => route.fulfill({ json: { rows: [asset], next_cursor: null } }))
    await page.route(`${base}/api/people/person-test/holdings?*`, route => route.fulfill({ json: holdings() }))
    await page.route(`${base}/api/assets/${id(1)}`, route => route.fulfill({ json: asset }))
    return page
  }
  async function navigate(page: Page, destination: string): Promise<void> {
    const mobile = page.viewportSize()!.width <= 720
    if (mobile) { await page.locator('[data-ui-mobile-toggle]').click(); await page.locator('[data-ui-mobile-dialog]').waitFor() }
    await page.locator(`[data-ui-${mobile ? 'mobile' : 'nav'}-item="${destination}"]`).click()
    if (mobile) await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' })
  }
  async function screenshot(page: Page, name: string): Promise<void> {
    if (process.env.WORKFLOW_UI_SCREENSHOTS !== '1') return
    const directory = resolve(import.meta.dirname, '../../../docs/verification/2026-09-07-workflow-ui')
    await mkdir(directory, { recursive: true })
    await page.screenshot({ path: resolve(directory, name), fullPage: true })
  }
  it('checks software seats using the request action and routes software_assign only to the source-bound provider flow', async () => {
    const page = await pageFor(375, [10]); const original = requestRecord('software-pool')
    const ticket = { ...original, request: { ...original.request, trigger_code: null, platform_choice: null, software_product_id: 'editor-product' },
      stamp: { ...original.stamp, request_state_code: 230 }, allowed_actions: ['software_pool_check'],
      events: [{ ...contextEvent(), delta: { request_context: { request_kind: 'software', product_id: 'editor-product', reason: 'Edit reports.', product_snapshot: { product_id: 'editor-product', product_name: 'Approved editor' } } } }],
    }
    let writes = 0
    try {
      await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [ticket] } }))
      await page.route(`${base}/api/requests/${id(20)}`, route => route.fulfill({ json: ticket }))
      await page.route(`${base}/api/requests/${id(20)}/software-pool`, route => {
        writes++; expect(route.request().postData()).toBe('{}'); expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return route.fulfill({ json: { ...ticket, stamp: { ...ticket.stamp, request_state_code: 250 }, allowed_actions: ['software_assign'] } })
      })
      await page.goto(base, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Open request REQ-TEST-20', exact: true }).click()
      await page.getByRole('button', { name: 'Check seat availability', exact: true }).click()
      await page.getByText(/Awaiting verified IT assignment/).waitFor()
      expect(writes).toBe(1)
      expect(await page.getByRole('button', { name: 'Check seat availability', exact: true }).count()).toBe(0)
      // software_assign is never a generic write: its only control opens the source-bound provider flow.
      expect(await page.getByRole('button', { name: /assign|Issue selected stock/i }).count()).toBe(1)
      let providerWrites = 0
      await page.route(`${base}/api/requests/${id(20)}/provider-mapping`, route => { providerWrites++; return route.abort() })
      await page.route(`${base}/api/requests/${id(20)}/provider-assignment`, route => { if (route.request().method() !== 'GET') { providerWrites++; return route.abort() }
        return route.fulfill({ json: { request_id: id(20), product_id: 'editor-product', person_id: 'ORG-TEST', provider_capability: 'adobe', dispatch_enabled: false, head_mapping_id: null, mapping: null, source_documents: [], operation: null, resolution_mappings: [], resolution: null, attempts: [] } }) })
      await page.getByRole('button', { name: 'Provider assignment', exact: true }).click()
      await page.getByText(/Adobe assignment stays refused/).waitFor()
      expect(await page.getByRole('button', { name: /Publish mapping|Reserve assignment/ }).count()).toBe(0)
      expect(providerWrites).toBe(0); expect(writes).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)
  it.each([375, 1440])('submits source-bound software access with immutable history and retry at %ipx', async width => {
    const page = await pageFor(width, []); const bodies: string[] = []
    try {
      await page.route(`${base}/api/requests/software-products`, route => route.fulfill({ json: { items: [{ product_id: 'editor-product', product_name: 'Approved editor' }], truncated: false } }))
      await page.route(`${base}/api/requests/software`, route => {
        bodies.push(route.request().postData()!); expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        const original = requestRecord('software-attempt')
        return bodies.length === 1 ? route.fulfill({ status: 503, json: { error: 'unavailable' } }) : route.fulfill({ status: 201, json: {
          ...original, request: { ...original.request, trigger_code: null, platform_choice: null, software_product_id: 'editor-product' },
          events: [{ ...contextEvent(), delta: { request_context: { request_kind: 'software', product_id: 'editor-product', reason: 'Review and edit reports.', product_snapshot: { product_id: 'editor-product', product_name: 'Approved editor', vendor_name: 'Recorded vendor', last_event_id: id(91) } } } }],
        } })
      })
      await page.goto(base, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'New request', exact: true }).click()
      await page.locator('#app-s44-f-request_kind').selectOption('software')
      await page.locator('#app-s44-f-software_product_id option[value="editor-product"]').waitFor({ state: 'attached' })
      await page.locator('#app-s44-f-software_product_id').selectOption('editor-product')
      expect(await page.locator('#app-s44-f-trigger_code').count()).toBe(0)
      expect(await page.locator('#app-s44-f-existing_asset_id').count()).toBe(0)
      await page.locator('#app-s44-f-request_reason').fill('Review and edit reports.')
      await page.getByRole('button', { name: 'Submit request', exact: true }).click()
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).click()
      await page.getByText('REQ-TEST-20', { exact: true }).waitFor()
      expect(bodies).toHaveLength(2); expect(bodies[1]).toBe(bodies[0])
      expect(JSON.parse(bodies[0]!)).toEqual({ idempotency_key: expect.any(String), software_product_id: 'editor-product', request_reason: 'Review and edit reports.' })
      await page.getByText('Approved editor', { exact: true }).waitFor()
      await page.getByText('Review and edit reports.', { exact: true }).waitFor()
      expect(await page.getByText('Saved at submission; later catalogue changes do not alter this ticket.', { exact: true }).isVisible()).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)
  it.each([
    { width: 375, roles: [10], trigger: 30 }, { width: 1440, roles: [10], trigger: 30 },
    { width: 375, roles: [], trigger: 50 }, { width: 1440, roles: [], trigger: 50 },
  ])('submits trigger $trigger at $width px, retries the identical attempt and respects returned actions', async ({ width, roles, trigger }) => {
    const page = await pageFor(width, roles); const bodies: string[] = []
    try {
      await page.route(`${base}/api/requests`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: { requests: [] } })
        bodies.push(route.request().postData()!); expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return bodies.length === 1 ? route.fulfill({ status: 503, json: { error: 'unavailable' } })
          : route.fulfill({ status: 201, json: { ...requestRecord(JSON.parse(bodies[0]!).idempotency_key, trigger), events: trigger === 50 ? [contextEvent()] : [] } })
      })
      await page.goto(base, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'New request', exact: true }).click()
      await page.locator('#app-s44-f-trigger_code').selectOption(String(trigger))
      if (trigger === 50) expect(await page.locator('#app-s44-f-trigger_code option:checked').textContent()).toBe('Outgrown / memory upgrade')
      if (trigger === 50) {
        await page.getByText('16 GB', { exact: true }).waitFor()
        await page.locator('#app-s44-f-request_reason').fill('My workload needs more memory.')
        expect(await page.locator('#app-s44-f-existing_asset_id').inputValue()).toBe(id(1))
      }
      expect(await page.locator('#app-s44-f-trigger_code').evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      expect(await page.getByRole('button', { name: 'Submit request', exact: true }).evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      await screenshot(page, `request-form-${width}.png`)
      await page.getByRole('button', { name: 'Submit request', exact: true }).evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click() })
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).waitFor()
      expect(bodies).toHaveLength(1)
      expect(await page.locator('#app-s44-f-trigger_code').isDisabled()).toBe(true)
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).click()
      await page.getByText('REQ-TEST-20', { exact: true }).waitFor()
      expect(bodies).toHaveLength(2); expect(bodies[1]).toBe(bodies[0])
      expect(JSON.parse(bodies[0]!)).toMatchObject({ trigger_code: trigger, platform_choice: false })
      expect(JSON.parse(bodies[0]!)).not.toHaveProperty('actor_person_id')
      expect(JSON.parse(bodies[0]!)).not.toHaveProperty('sku_code')
      if (trigger === 50) {
        expect(JSON.parse(bodies[0]!)).toMatchObject({ existing_asset_id: id(1), request_reason: 'My workload needs more memory.' })
        await page.getByText('My workload needs more memory.', { exact: true }).waitFor()
        expect(await page.getByText('Saved at submission; later register changes do not alter this ticket.', { exact: true }).isVisible()).toBe(true)
      }
      expect(await page.getByRole('button', { name: 'Cancel request', exact: true }).isVisible()).toBe(true)
      expect(await page.getByRole('button', { name: 'Approve', exact: true }).count()).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('selects among owned devices and preserves submitted snapshot and approval notes at %ipx', async width => {
    const page = await pageFor(width, []); const writes: Record<string, unknown>[] = []
    const desktop = { ...asset, asset_id: id(2), asset_tag: 'DESKTOP-TAG', serial_number: 'DESKTOP-SERIAL', asset_class_code: 30,
      model: 'Desktop at submission', cpu: 'Intel Core i5', ram: '8 GB', disk: '256 GB', os: 'Windows 11', purchase_date: '2023-01-01', warranty_until: '2026-01-01' }
    const reason = 'Large spreadsheets exhaust desktop memory.'
    let record = { ...requestRecord('snapshot', 50), events: [contextEvent(desktop, reason)], allowed_actions: ['approve', 'reject'] }
    try {
      await page.route(`${base}/api/people/person-test/holdings?*`, route => route.fulfill({ json: holdings([holding,
        { ...holding, asset_id: id(2), asset_tag: desktop.asset_tag, serial_number: desktop.serial_number, asset_class_code: 30 }]) }))
      await page.route(`${base}/api/assets/${id(2)}`, route => route.fulfill({ json: desktop }))
      await page.route(`${base}/api/requests`, route => {
        if (route.request().method() === 'GET') return route.fulfill({ json: { requests: [] } })
        writes.push(route.request().postDataJSON()); return route.fulfill({ json: record })
      })
      await page.route(`${base}/api/requests/${id(20)}`, route => route.fulfill({ json: record }))
      await page.route(`${base}/api/requests/${id(20)}/decision`, route => {
        const body = route.request().postDataJSON(); writes.push(body)
        record = { ...record, allowed_actions: [], events: [...record.events,
          { event_id: '2', request_id: id(20), event_kind: 'approval', event_at: time, actor_employee_id: 'supervisor-test', delta: { reason: body.reason } } as never] }
        return route.fulfill({ json: record })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await page.getByRole('button', { name: 'New request', exact: true }).click()
      await page.locator('#app-s44-f-trigger_code').selectOption('50')
      await page.locator('#app-s44-f-existing_asset_id option[value="' + id(2) + '"]').waitFor({ state: 'attached' })
      expect(await page.locator('#app-s44-f-existing_asset_id').inputValue()).toBe('')
      await page.locator('#app-s44-f-existing_asset_id').selectOption(id(2))
      await page.getByText('Desktop at submission', { exact: true }).waitFor()
      await page.locator('#app-s44-f-request_reason').fill(reason)
      await page.getByRole('button', { name: 'Submit request', exact: true }).click()
      await page.getByRole('heading', { name: 'Request tracker', exact: true }).waitFor()
      expect(writes[0]).toMatchObject({ existing_asset_id: id(2), request_reason: reason })
      expect(writes[0]).not.toHaveProperty('asset_snapshot')
      await page.route(`${base}/api/assets/${id(2)}`, route => route.fulfill({ json: { ...desktop, model: 'Later register edit', ram: '64 GB' } }))
      await page.getByRole('button', { name: 'Approve', exact: true }).click()
      await page.locator('#app-s44-f-reason').fill('Yes, the workload justifies this change. ItOpsLead to assess RAM expansion.')
      expect(await page.getByText(reason, { exact: true }).isVisible()).toBe(true)
      await page.getByRole('button', { name: 'Confirm approval', exact: true }).click()
      await page.getByText('Approved · Yes', { exact: true }).waitFor()
      expect(writes[1]).toMatchObject({ action: 'approve', reason: 'Yes, the workload justifies this change. ItOpsLead to assess RAM expansion.' })
      expect(await page.getByText('Desktop at submission', { exact: true }).isVisible()).toBe(true)
      expect(await page.getByText('8 GB', { exact: true }).isVisible()).toBe(true)
      expect(await page.getByText('Later register edit', { exact: true }).count()).toBe(0)
      expect(await page.getByText(/Recorded by supervisor-test/).isVisible()).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it('blocks submission when current asset details fail, and recovers by reloading holdings', async () => {
    const page = await pageFor(375, []); let posts = 0
    try {
      await page.route(`${base}/api/assets/${id(1)}`, route => route.fulfill({ status: 503, json: { error: 'unavailable' } }))
      await page.route(`${base}/api/requests`, route => { if (route.request().method() === 'POST') posts++; return route.fulfill({ json: { requests: [] } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await page.getByRole('button', { name: 'New request', exact: true }).click()
      await page.locator('#app-s44-f-trigger_code').selectOption('50')
      await page.getByRole('alert').waitFor()
      await page.locator('#app-s44-f-request_reason').fill('Memory upgrade needed.')
      await page.getByRole('button', { name: 'Submit request', exact: true }).click()
      await page.getByText('Load and review your selected device before submitting.', { exact: true }).waitFor()
      expect(posts).toBe(0)
      await page.route(`${base}/api/assets/${id(1)}`, route => route.fulfill({ json: asset }))
      await page.getByRole('button', { name: 'Reload current record', exact: true }).click()
      await page.getByText('16 GB', { exact: true }).waitFor()
      expect(await page.locator('#app-s44-f-request_reason').inputValue()).toBe('Memory upgrade needed.')
    } finally { await page.close() }
  }, 30_000)

  it('retains rejection notes beside the submitted asset and employee reason on mobile', async () => {
    const page = await pageFor(375, []); const decisions: Record<string, unknown>[] = []
    const pending = { ...requestRecord('reject-context', 50), events: [contextEvent()], allowed_actions: ['approve', 'reject'] }
    try {
      await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [pending] } }))
      await page.route(`${base}/api/requests/${id(20)}`, route => route.fulfill({ json: pending }))
      await page.route(`${base}/api/requests/${id(20)}/decision`, route => {
        const decision = route.request().postDataJSON(); decisions.push(decision)
        return route.fulfill({ json: { ...pending, allowed_actions: [], stamp: { ...pending.stamp, request_state_code: 280 },
          events: [...pending.events, { event_id: '2', request_id: id(20), event_kind: 'rejection', event_at: time,
            actor_employee_id: 'supervisor-test', delta: { reason: decision.reason } }] } })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await page.getByRole('button', { name: 'Open request REQ-TEST-20', exact: true }).click()
      await page.getByRole('button', { name: 'Reject', exact: true }).click()
      await page.getByRole('button', { name: 'Confirm rejection', exact: true }).click()
      expect(decisions).toHaveLength(0)
      await page.locator('#app-s44-f-reason').fill('No: first remove unused workloads and measure again.')
      await page.getByRole('button', { name: 'Confirm rejection', exact: true }).click()
      await page.getByText('Rejected · No', { exact: true }).waitFor()
      expect(decisions).toEqual([{ expected_state_code: 210, action: 'reject', reason: 'No: first remove unused workloads and measure again.' }])
      expect(await page.getByText('My workload needs more memory.', { exact: true }).isVisible()).toBe(true)
      expect(await page.getByText(/No: first remove unused workloads and measure again/).isVisible()).toBe(true)
      expect(await page.getByText('16 GB', { exact: true }).isVisible()).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it('records an IT assessment for an outgrown Windows device at 375px', async () => {
    const page = await pageFor(375); const writes: Record<string, unknown>[] = []
    const pending = { ...requestRecord('upgrade-assessment', 50), allowed_actions: ['verify'] }
    const verified = { ...pending, stamp: { ...pending.stamp, request_state_code: 220 }, allowed_actions: [],
      approvers: [{ person_id: 'manager-test', company_email: 'manager@example.test', leg_rule: 'manager' }] }
    try {
      await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [pending] } }))
      await page.route(`${base}/api/requests/${id(20)}`, route => route.fulfill({ json: pending }))
      await page.route(`${base}/api/catalog/skus/*/current`, route => {
        const code = Number(new URL(route.request().url()).pathname.split('/')[4])
        return route.fulfill({ json: { sku_code: code, sku_alias: `Catalogue item ${code}`, active: true } })
      })
      await page.route(`${base}/api/assets/by-serial/*`, route => route.fulfill({ json: { ...asset, os: 'Windows 11', model: 'Windows device' } }))
      await page.route(`${base}/api/requests/${id(20)}/evidence`, route => {
        writes.push(route.request().postDataJSON()); return route.fulfill({ json: verified })
      })
      await page.goto(base, { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Open request REQ-TEST-20', exact: true }).click()
      await page.getByRole('button', { name: 'Verify evidence', exact: true }).click()
      await page.locator('#app-s44-f-evidence_ref').fill('IT assessment evidence')
      await page.locator('#app-s44-f-sku_code').selectOption('3')
      await page.locator('#app-s44-f-device_serial').fill('TEST-SERIAL-1')
      await page.getByRole('button', { name: 'Find device', exact: true }).click()
      await page.getByText('Device found. Check its identity against the evidence before verifying.', { exact: true }).waitFor()
      await page.locator('#app-s44-f-workload_constraint_verified').check()
      await page.locator('#app-s44-f-constraint_details').fill('Measured memory pressure; assess a RAM upgrade.')
      await page.locator('#app-s44-f-measurement_from').fill('2026-09-01')
      await page.locator('#app-s44-f-measurement_to').fill('2026-09-08')
      await page.locator('#app-s44-f-workload_ref').fill('Normal workload trace')
      expect(await page.locator('#app-s44-f-is_memory_bound_m1').count()).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      await page.getByRole('button', { name: 'Confirm evidence', exact: true }).click()
      await page.getByRole('heading', { name: 'Request tracker', exact: true }).waitFor()
      expect(writes).toEqual([{ expected_state_code: 210, evidence: { evidence_ref: 'IT assessment evidence', sku_code: 3, asset_id: id(1),
        facts: { workload_constraint_verified: true, constraint_details: 'Measured memory pressure; assess a RAM upgrade.',
          measurement_from: '2026-09-01', measurement_to: '2026-09-08', workload_ref: 'Normal workload trace' } } }])
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('captures a device at %ipx and separately confirms observed available stock', async width => {
    const page = await pageFor(width); const captures: Record<string, unknown>[] = []; const stocks: Record<string, unknown>[] = []
    try {
      await page.route(`${base}/api/assets/by-serial/*`, route => route.fulfill({ json: asset }))
      await page.route(`${base}/api/assets/${id(1)}/intake-context`, route => route.fulfill({ json: { ...context, expected_capture_id: captures.length ? id(3) : null } }))
      await page.route(`${base}/api/intake/locations`, route => route.fulfill({ json: { locations: [{ location_id: id(2), name: 'Synthetic stock room', city: 'Synthetic city' }] } }))
      await page.route(`${base}/api/intake/confirm`, route => {
        const body = route.request().postDataJSON() as Record<string, unknown>; captures.push(body)
        expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return route.fulfill({ json: { idempotency_key: body.idempotency_key, asset_id: id(1), capture_id: id(3), reversal_capture_id: null, movement_ids: [], coverage_ids: [], document_links: [], audit_event_ids: [id(4)] } })
      })
      await page.route(`${base}/api/intake/baseline-custody`, route => {
        const body = route.request().postDataJSON() as Record<string, unknown>; stocks.push(body)
        expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return route.fulfill({ json: { idempotency_key: body.idempotency_key, asset_id: id(1), movement_id: id(5), audit_event_id: id(6), state_code: 110 } })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'intake-and-capture')
      await page.getByLabel('Serial number', { exact: true }).fill('TEST-SERIAL-1')
      await page.getByRole('button', { name: 'Check register', exact: true }).click()
      await page.getByRole('button', { name: 'Capture configuration', exact: true }).click()
      await page.locator('#app-s44-f-captured_on').fill('2026-09-06')
      await page.locator('#app-s44-f-cpu').fill('Observed CPU')
      expect(await page.locator('#app-s44-f-cpu').evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      expect(await page.getByRole('button', { name: 'Confirm capture', exact: true }).evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      await screenshot(page, `capture-form-${width}.png`)
      await page.getByRole('button', { name: 'Confirm capture', exact: true }).click()
      await page.getByText('Configuration capture saved. The saved receipt is shown below.', { exact: true }).waitFor()
      expect(captures).toHaveLength(1); expect(stocks).toHaveLength(0)
      expect(captures[0]).toMatchObject({ source_code: 10, config_source_code: 10, expected_capture_id: null, expected_movement_id: null, confirmed_fields: { cpu: 'Observed CPU', is_intel_mac: null } })
      expect(captures[0]).not.toHaveProperty('actor_person_id')
      await page.getByRole('button', { name: 'Check stock confirmation', exact: true }).click()
      await page.locator('#app-s44-f-location_id').selectOption(id(2))
      await page.locator('#app-s44-f-stock_observed_at').fill('2026-09-06T10:30')
      await page.getByRole('button', { name: 'Confirm available stock', exact: true }).click()
      await page.getByRole('alert').waitFor(); expect(stocks).toHaveLength(0)
      await page.locator('#app-s44-f-available_for_issue').check()
      await page.getByRole('button', { name: 'Confirm available stock', exact: true }).click()
      await page.getByText('Available stock confirmed. The saved receipt is shown below.', { exact: true }).waitFor()
      expect(stocks).toHaveLength(1); expect(stocks[0]).toMatchObject({ asset_id: id(1), expected_movement_id: null, location_id: id(2), available_for_issue: true })
      expect(stocks[0]!.idempotency_key).not.toBe(captures[0]!.idempotency_key)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)
})
