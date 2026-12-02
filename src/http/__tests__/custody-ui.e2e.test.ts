// Built UI against synthetic HTTP fixtures. The separate real-PostgreSQL custody
// rehearsal owns transaction, role, separation-of-duties and policy acceptance.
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
import type { CustodyContext } from '../../services/custody-portal.js'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable = existsSync(CHROME) && existsSync(resolve(import.meta.dirname, '../../../web/dist/index.html'))
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-06T00:00:00.000001Z'
const csrf = 'w'.repeat(43)
const context = (extra: Partial<CustodyContext> = {}): CustodyContext => ({ asset_id: id(1), serial_number: 'SYNTHETIC1', model: 'Synthetic device',
  state_code: 110, state_alias: 'Available', expected_movement_id: id(2), movement_at: at, movement_kind_code: 10,
  custodian_person_id: null, custodian_location_id: id(3), custodian_name: null, location_name: 'Synthetic source',
  person_issuable: true, data_bearing: true, loaner_return_by: null, returned_at: null, evidence_epoch_at: at, inspection_grade: 'A', transfer: null,
  blockers: [], backup_confirmed: true, wipe_attested: true, wipe_verified: false, allowed_operations: ['transfer_dispatch'], ...extra })
const receipt = (body: Record<string, unknown>, state = 170) => ({ idempotency_key: body.idempotency_key, asset_id: id(1), operation: body.operation,
  movement_id: state === 110 ? null : id(4), audit_event_id: id(5), service_event_ids: [], gate_event_ids: state === 110 ? [id(6)] : [],
  state_code: state, loaner_return_by: state === 120 ? '2026-09-09' : null })

describe.skipIf(!runnable)('built custody operations', () => {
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
    await page.route(`${base}/auth/whoami`, route => route.fulfill({ json: { person_id: 'employee-test', roles, csrf_token: csrf,
      first_name: 'Synthetic', last_name: 'employee', company_email: 'synthetic@example.test' } }))
    await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [] } }))
    await page.route(`${base}/api/queues/due`, route => route.fulfill({ json: [] }))
    await page.route(`${base}/api/intake/locations`, route => route.fulfill({ json: { locations: [
      { location_id: id(3), name: 'Synthetic source', city: 'Synthetic city' }, { location_id: id(7), name: 'Synthetic destination', city: 'Synthetic city' },
    ] } }))
    return page
  }
  async function navigate(page: Page, destination: string): Promise<void> {
    const mobile = page.viewportSize()!.width <= 720
    if (mobile) { await page.locator('[data-ui-mobile-toggle]').click(); await page.locator('[data-ui-mobile-dialog]').waitFor() }
    await page.locator(`[data-ui-${mobile ? 'mobile' : 'nav'}-item="${destination}"]`).click()
    if (mobile) await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' })
  }
  async function observations(page: Page): Promise<void> {
    await page.locator('#app-s44-f-observed_at').fill('2026-09-06T12:30')
    await page.locator('#app-s44-f-evidence_ref').fill('SYNTHETIC-EVIDENCE')
  }
  async function screenshot(page: Page, name: string): Promise<void> {
    if (process.env.CUSTODY_UI_SCREENSHOTS !== '1') return
    const directory = resolve(import.meta.dirname, '../../../docs/verification/2026-09-07-custody-ui')
    await mkdir(directory, { recursive: true }); await page.screenshot({ path: resolve(directory, name), fullPage: true })
  }
  const body = (page: Page) => page.locator('[data-ui-screen-body]')

  it.each([375, 1440])('dispatches through actual selections and retries one immutable ambiguous attempt at %ipx', async width => {
    const page = await pageFor(width); const writes: string[] = []; const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
    try {
      await page.route(`${base}/api/custody/assets?*`, route => route.fulfill({ json: { rows: new URL(route.request().url()).searchParams.get('view') === 'all' ? [context()] : [], next_cursor: null } }))
      await page.route(`${base}/api/assets/${id(1)}/custody-context`, route => route.fulfill({ json: context() }))
      await page.route(`${base}/api/assets/${id(1)}/custody`, route => {
        writes.push(route.request().postData()!); expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return writes.length === 1 ? route.fulfill({ status: 503, json: { error: 'unavailable' } }) : route.fulfill({ json: receipt(JSON.parse(writes[0]!)) })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'transfers')
      await page.getByRole('button', { name: 'Choose an asset', exact: true }).click()
      await page.getByRole('button', { name: 'Open asset SYNTHETIC1', exact: true }).click()
      await page.getByRole('button', { name: 'Dispatch transfer', exact: true }).click()
      expect(await page.locator('#app-s44-f-observed_at').inputValue()).toBe('')
      expect(await page.locator('#app-s44-f-source_location_id').count()).toBe(0)
      await observations(page); await page.locator('#app-s44-f-destination_location_id').selectOption(id(7))
      await page.locator('#app-s44-f-carrier').fill('Synthetic carrier'); await page.locator('#app-s44-f-courier_reference').fill('SYNTHETIC-WAYBILL')
      expect(await page.getByRole('button', { name: 'Confirm operation', exact: true }).evaluate(button => button.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      await screenshot(page, `transfer-form-${width}.png`)
      await page.getByRole('button', { name: 'Confirm operation', exact: true }).evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click() })
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).waitFor()
      expect(writes).toHaveLength(1); expect(await page.locator('#app-s44-f-carrier').getAttribute('readonly')).not.toBeNull()
      expect(await page.locator('#app-s44-f-destination_location_id').isDisabled()).toBe(true)
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).click()
      await page.getByRole('heading', { name: 'Saved custody operation', exact: true }).waitFor()
      expect(writes).toHaveLength(2); expect(writes[1]).toBe(writes[0])
      expect(JSON.parse(writes[0]!)).toMatchObject({ operation: 'transfer_dispatch', expected_movement_id: id(2), source_location_id: id(3), destination_location_id: id(7) })
      for (const key of ['actor_id', 'asset_id', 'state_code', 'evidence_epoch_at']) expect(JSON.parse(writes[0]!)).not.toHaveProperty(key)
      expect(await page.locator('[data-ui-screen-body]').count()).toBe(1); expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      expect(errors).toEqual([])
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('selects a real borrower and records the underlying need date without choosing the final return date at %ipx', async width => {
    const page = await pageFor(width); const writes: Record<string, unknown>[] = []
    const asset = context({ state_code: 140, state_alias: 'Loaner pool', allowed_operations: ['loan_issue'] })
    try {
      await page.route(`${base}/api/custody/assets?*`, route => route.fulfill({ json: { rows: [asset], next_cursor: null } }))
      await page.route(`${base}/api/assets/${id(1)}/custody-context`, route => route.fulfill({ json: asset }))
      await page.route(`${base}/api/people?*`, route => route.fulfill({ json: { items: [{ person_id: 'borrower-text-key', employee_id: 'HR-TEST', name: 'Synthetic borrower',
        company_email: 'borrower@example.test', status: 'active', department: null, designation: null, city: 'Synthetic city', date_of_joining: null, date_of_exit: null }],
      total: 1, next_cursor: null, computed_at: at, people_feed_as_of: at } }))
      await page.route(`${base}/api/assets/${id(1)}/custody`, route => { const write = route.request().postDataJSON() as Record<string, unknown>; writes.push(write); return route.fulfill({ json: receipt(write, 120) }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'loaner-pool')
      await page.getByRole('button', { name: 'Open asset SYNTHETIC1', exact: true }).click(); await page.getByRole('button', { name: 'Issue loaner', exact: true }).click()
      await page.locator('#app-s44-f-borrower_person_id').selectOption('borrower-text-key'); await observations(page)
      await page.locator('#app-s44-f-loan_reason').fill('Synthetic repair cover')
      expect(await page.locator('#app-s44-f-basis_return_on').inputValue()).toBe('')
      await page.getByRole('button', { name: 'Confirm operation', exact: true }).click(); await page.getByRole('alert').waitFor(); expect(writes).toHaveLength(0)
      await page.locator('#app-s44-f-basis_return_on').fill('2026-09-09'); await screenshot(page, `loaner-form-${width}.png`)
      await page.getByRole('button', { name: 'Confirm operation', exact: true }).click()
      await page.getByRole('heading', { name: 'Saved custody operation', exact: true }).waitFor()
      expect(writes).toHaveLength(1); expect(writes[0]).toMatchObject({ borrower_person_id: 'borrower-text-key', loan_reason: 'Synthetic repair cover', basis_return_on: '2026-09-09' })
      expect(writes[0]).not.toHaveProperty('loaner_return_by'); expect(await body(page).getByText('2026-09-09', { exact: true }).count()).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('keeps Security verification explicit and surfaces separation-of-duties refusal at %ipx', async width => {
    const page = await pageFor(width, [50]); let reads = 0; let writes = 0
    const asset = context({ state_code: 190, state_alias: 'Pending inspection', allowed_operations: ['wipe_verify'] })
    try {
      await page.route(`${base}/api/custody/assets?*`, route => route.fulfill({ json: { rows: [asset], next_cursor: null } }))
      await page.route(`${base}/api/assets/${id(1)}/custody-context`, route => route.fulfill({ json: ++reads === 1 ? asset : { ...asset, allowed_operations: [] } }))
      await page.route(`${base}/api/assets/${id(1)}/custody`, route => { writes++; return route.fulfill({ status: 422, json: { error: 'AttesterVerifierMatchError' } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'returns-and-disposal')
      await page.getByRole('button', { name: 'Open asset SYNTHETIC1', exact: true }).click()
      expect(await page.getByRole('button', { name: 'Record wipe', exact: true }).count()).toBe(0)
      await page.getByRole('button', { name: 'Verify wipe', exact: true }).click(); await observations(page)
      expect(await page.locator('#app-s44-f-wipe_verified').isChecked()).toBe(false)
      await page.getByRole('button', { name: 'Confirm operation', exact: true }).click(); await page.getByRole('alert').waitFor(); expect(writes).toBe(0)
      await page.locator('#app-s44-f-wipe_verified').check(); await page.getByRole('button', { name: 'Confirm operation', exact: true }).click()
      await page.getByText('A different Security person must verify this wipe.', { exact: true }).waitFor()
      expect(writes).toBe(1); expect(await page.locator('#app-s44-f-wipe_verified').isDisabled()).toBe(true)
      await page.getByRole('button', { name: 'Reload current custody', exact: true }).click()
      await page.getByRole('heading', { name: 'SYNTHETIC1', exact: true }).waitFor()
      expect(await page.getByRole('button', { name: 'Verify wipe', exact: true }).count()).toBe(0); expect(reads).toBe(2)
    } finally { await page.close() }
  }, 30_000)

  it('retries the same failed detail read and requires fresh context after a version conflict', async () => {
    const page = await pageFor(1440); let reads = 0; const writes: Record<string, unknown>[] = []
    const asset = context({ allowed_operations: ['backup_confirm'] })
    try {
      await page.route(`${base}/api/custody/assets?*`, route => route.fulfill({ json: { rows: [asset], next_cursor: null } }))
      await page.route(`${base}/api/assets/${id(1)}/custody-context`, route => ++reads === 1
        ? route.fulfill({ status: 503, json: { error: 'unavailable' } }) : route.fulfill({ json: { ...asset, expected_movement_id: reads > 2 ? id(9) : id(2) } }))
      await page.route(`${base}/api/assets/${id(1)}/custody`, route => { const write = route.request().postDataJSON() as Record<string, unknown>; writes.push(write)
        return writes.length === 1 ? route.fulfill({ status: 409, json: { error: 'CustodyVersionConflict' } }) : route.fulfill({ json: receipt(write, 110) }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'returns-and-disposal')
      await page.getByRole('button', { name: 'Open asset SYNTHETIC1', exact: true }).click()
      await page.getByRole('button', { name: 'Retry read', exact: true }).click(); await page.getByRole('button', { name: 'Confirm backup', exact: true }).click()
      await observations(page); await page.locator('#app-s44-f-backup_confirmed').check(); await page.getByRole('button', { name: 'Confirm operation', exact: true }).click()
      await page.getByText('This asset changed. Reload current custody before starting another attempt.', { exact: true }).waitFor()
      expect(await page.getByRole('button', { name: 'Confirm operation', exact: true }).count()).toBe(0)
      await page.getByRole('button', { name: 'Reload current custody', exact: true }).click(); await page.getByRole('button', { name: 'Confirm backup', exact: true }).click()
      await observations(page); await page.locator('#app-s44-f-backup_confirmed').check(); await page.getByRole('button', { name: 'Confirm operation', exact: true }).click()
      await page.getByRole('heading', { name: 'Saved custody operation', exact: true }).waitFor()
      expect(reads).toBe(3); expect(writes).toHaveLength(2); expect(writes[0]!.expected_movement_id).toBe(id(2)); expect(writes[1]!.expected_movement_id).toBe(id(9))
      expect(writes[0]!.idempotency_key).not.toBe(writes[1]!.idempotency_key)
    } finally { await page.close() }
  }, 30_000)
})
