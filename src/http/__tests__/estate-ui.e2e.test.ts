// Synthetic HTTP responses exercise the actual built UI. The separate estate
// PostgreSQL rehearsal proves database reads, authorization and source matching.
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

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable = existsSync(CHROME) && existsSync(resolve(import.meta.dirname, '../../../web/dist/index.html'))
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-07T00:00:00.000001Z'
const pageOf = (items: unknown[], extra = {}) => ({ items, total: items.length, next_cursor: null, computed_at: at, people_feed_as_of: at, ...extra })
const person = { person_id: 'employee-1', employee_id: 'HR-1', name: 'Synthetic employee', company_email: 'synthetic@example.test', status: 'active',
  department: 'Synthetic department', designation: null, city: 'Synthetic city', date_of_joining: null, date_of_exit: null }
const source = { staging_row_id: id(3), file_digest: 'a'.repeat(64), sheet_tab: 'Synthetic source', sheet_row_number: 2,
  status_reported: 'Reported assignment', location_reported: 'Reported place', issue_count: 1, imported_at: at }
const asset = { kind: 'asset', asset_id: id(1), asset_tag: 'SYNTHETIC-1', serial_number: null, asset_class_code: 10, asset_class_alias: 'Synthetic class',
  model: null, active: true, state_code: null, custody_movement_id: null, custody_observed_at: null, custody_recorded_at: null,
  held_by_person: false, verified_custody: false, workbook_reported_assignment: true, loaner_return_by: null, source_links: [source] }
const location = { location_id: id(9), name: 'Synthetic stock room', city: 'Synthetic city', active: true, verified_asset_count: 0, workbook_reported_rows: 1 }
const audit = { event_id: id(10), actor_kind_code: 20, actor_person_id: null, actor_name: null, service_identity_code: 10,
  service_identity_alias: 'Synthetic sync', action_code: 10, action_alias: 'Recorded', entity_type_code: 10, entity_type_alias: 'Asset', entity_id: id(1), request_id: null,
  event_at: at, recorded_at: at, changed_fields: ['cpu'] }
const summary = { register_basis: 'active_registered_assets', active_registered_assets: 2, verified_custody_assets: 1, unverified_custody_assets: 1,
  asset_breakdown: [{ asset_class_code: 10, state_code: 110, verified_custody: true, count: 1 }, { asset_class_code: 10, state_code: null, verified_custody: false, count: 1 }],
  people_by_status: [{ status: 'active', count: 1 }], requests_by_state: [],
  workbook_evidence: { source_rows: 3, linked_rows: 3, linked_assets: 2, flagged_rows: 1 }, computed_at: at, people_feed_as_of: at }

describe.skipIf(!runnable)('built estate workspace', () => {
  let app: FastifyInstance; let browser: Browser; let base: string
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard())
    expect(registerStaticSite(app)).toBe(true)
    await app.listen({ host: '127.0.0.1', port: 0 }); const address = app.server.address()
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
    browser = await chromium.launch({ executablePath: CHROME })
  }, 60_000)
  afterAll(async () => { await browser?.close(); await app?.close() })
  async function pageFor(width: number, roles: number[] = [10], email = 'synthetic@example.test'): Promise<Page> {
    const page = await browser.newPage({ viewport: { width, height: 1000 } })
    await page.route(`${base}/auth/whoami`, route => route.fulfill({ json: { person_id: 'employee-test', roles, csrf_token: 'w'.repeat(43),
      first_name: 'Synthetic', last_name: 'employee', company_email: email } }))
    await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [] } }))
    await page.route(`${base}/api/queues/due`, route => route.fulfill({ json: [] }))
    return page
  }
  async function navigate(page: Page, destination: string, label?: string): Promise<void> {
    const mobile = page.viewportSize()!.width <= 720
    if (mobile) { await page.locator('[data-ui-mobile-toggle]').click(); await page.locator('[data-ui-mobile-dialog]').waitFor() }
    const entry = page.locator(`[data-ui-${mobile ? 'mobile' : 'nav'}-item="${destination}"]`)
    if (label) expect((await entry.textContent())?.trim()).toBe(label)
    await entry.click()
    if (mobile) await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' })
  }
  async function screenshot(page: Page, name: string): Promise<void> {
    if (process.env.ESTATE_UI_SCREENSHOTS !== '1') return
    const directory = resolve(import.meta.dirname, '../../../docs/verification/2026-09-07-estate-ui')
    await mkdir(directory, { recursive: true }); await page.screenshot({ path: resolve(directory, name), fullPage: true })
  }
  const body = (page: Page) => page.locator('[data-ui-screen-body]')

  it('shows bulk navigation only to named Finance approver and keeps upload unavailable', async () => {
    for (const email of ['staff1@ops.example.org', 'staff3@ops.example.org']) {
      const page = await pageFor(1440, [40], email)
      try {
        await page.route(`${base}/api/bulk/jobs?*`, route => route.fulfill({ json: { jobs: [], next_cursor: null } }))
        await page.route(`${base}/api/bulk/bar`, route => route.fulfill({ json: { bar: { status: 'published', bar_percent: 20, policy_version_id: id(72) } } }))
        await page.goto(base, { waitUntil: 'networkidle' })
        expect(await page.locator('[data-ui-nav-item="bulk-jobs"]').count()).toBe(email.startsWith('FinanceLead@') ? 1 : 0)
        if (email.startsWith('FinanceLead@')) {
          await navigate(page, 'bulk-jobs')
          expect(await page.locator('[data-ui-action="new-job"]').count()).toBe(0)
        }
      } finally { await page.close() }
    }
  })

  it('uses known transfer sites and server-derived scope; Admin-only bulk stays read-only', async () => {
    const jobId = id(71)
    const rows = [{ natural_key_value: id(1), data: { asset_id: id(1) } }]
    const uploads: Record<string, unknown>[] = []; const previews: unknown[] = []
    const bar = { status: 'published', bar_percent: 100, policy_version_id: id(72) }
    for (const roles of [[10], [70]]) {
      const page = await pageFor(1440, roles)
      try {
        await page.route(`${base}/api/bulk/jobs?*`, route => route.fulfill({ json: { jobs: [], next_cursor: null } }))
        await page.route(`${base}/api/bulk/bar`, route => route.fulfill({ json: { bar } }))
        await page.route(`${base}/api/intake/locations`, route => route.fulfill({ json: { locations: [location] } }))
        await page.route(`${base}/api/bulk/jobs`, route => {
          uploads.push(route.request().postDataJSON()); return route.fulfill({ status: 201, json: { job_id: jobId } })
        })
        await page.route(`${base}/api/bulk/jobs/${jobId}`, route => route.fulfill({ json: {
          job: { job_id: jobId, operation_type: 'Asset transfer between sites', natural_key_column: 'asset_id' },
          stages: [{ from_stage: 'parse', to_stage: 'validate' }], dry_runs: [], bar,
        } }))
        await page.route(`${base}/api/bulk/jobs/${jobId}/dry-run`, route => {
          previews.push(route.request().postDataJSON()); return route.fulfill({ json: {} })
        })
        await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'bulk-jobs')
        if (roles[0] === 70) {
          expect(await page.locator('[data-ui-action="new-job"]').count()).toBe(0)
          continue
        }
        await page.locator('[data-ui-action="new-job"]').click()
        await page.getByLabel(/Job ID/).fill(jobId)
        await page.getByLabel(/File digest/).fill('a'.repeat(64))
        await page.getByLabel(/^Site/).selectOption(location.location_id)
        await page.locator('[data-ui-action="submit-upload"]').click()
        await page.locator('[data-ui-action="stage:dry_run"]').click()
        expect(await page.getByLabel(/Addressed scope count|Scope as at/).count()).toBe(0)
        await page.getByLabel(/Rows \(JSON array\)/).fill(JSON.stringify(rows))
        await page.locator('[data-ui-action="submit-stage"]').click()
        await page.locator('[data-ui-action="stage:dry_run"]').waitFor()
      } finally { await page.close() }
    }
    expect(JSON.parse(String(uploads[0]!.declared_scope))).toEqual({ operation: 'transfer_dispatch', location_id: location.location_id })
    expect(uploads[0]!.natural_key_column).toBe('asset_id')
    expect(previews).toEqual([{ rows }])
  }, 30_000)

  it('defaults report run and export to the India day before UTC midnight', async () => {
    const page = await pageFor(1440)
    page.setDefaultTimeout(10_000)
    const requests: Record<string, unknown>[] = []
    try {
      await page.clock.setFixedTime(new Date('2026-09-09T20:00:00Z'))
      await page.route(`${base}/api/reports/catalogue`, route => route.fulfill({ json: { reports: [
        { report_code: 'R4', question: 'Stock', native_slices: [], availability: 'computable', omission_reason: null },
      ] } }))
      await page.route(`${base}/api/reports/slices`, route => route.fulfill({ json: { slices: [] } }))
      await page.route(`${base}/api/reports/run`, route => {
        requests.push(route.request().postDataJSON())
        return route.fulfill({ json: { report_code: 'R4', as_of: '2026-09-10', figures: [], omissions: [] } })
      })
      await page.route(`${base}/api/reports/export.csv`, route => {
        requests.push(route.request().postDataJSON())
        return route.fulfill({ contentType: 'text/csv', body: '# as_of=2026-09-10\nfigure_key,count\n' })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'reports')
      await page.locator('[data-ui-open="R4"]').click()
      expect(await page.getByLabel(/As of date/).inputValue()).toBe('2026-09-10')
      await page.locator('[data-ui-action="submit-run"]').click()
      const download = page.waitForEvent('download')
      await page.locator('[data-ui-action="export-csv"]').click()
      expect((await download).suggestedFilename()).toBe('R4-2026-09-10.csv')
      expect(requests).toEqual(Array(2).fill({ report_code: 'R4', as_of: '2026-09-10', dimensions: [] }))
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('opens person evidence, filters once and paginates with accurate labels at %ipx', async width => {
    const page = await pageFor(width); const reads: URL[] = []; const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
    try {
      await page.route(`${base}/api/people?*`, route => {
        const url = new URL(route.request().url()); reads.push(url)
        return route.fulfill({ json: pageOf([url.searchParams.has('after') ? { ...person, person_id: 'employee-2', name: 'Second employee' } : person],
          { total: 2, next_cursor: url.searchParams.has('after') ? null : 'cursor-2' }) })
      })
      await page.route(`${base}/api/people/employee-1/holdings?*`, route => route.fulfill({ json: pageOf([asset],
        { source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' }) }))
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'holdings-by-person')
      const open = page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }); await open.waitFor()
      expect(await body(page).locator('thead th').allTextContents()).toEqual(['Name', 'Email', 'Department', 'HR status', 'Office city', 'Action'])
      expect(await body(page).locator('tbody td[data-ui-label]').evaluateAll(cells => cells.map(cell => cell.getAttribute('data-ui-label'))))
        .toEqual(['Name', 'Email', 'Department', 'HR status', 'Office city'])
      if (width === 375) expect(await body(page).locator('tbody td').first().evaluate(cell => getComputedStyle(cell, '::before').content)).toBe('"Name"')
      expect(await open.evaluate(button => button.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
      expect(await body(page).getByText('Open request', { exact: true }).count()).toBe(0)
      expect(await page.locator('[data-ui-screen-body]').count()).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      await screenshot(page, `people-${width}.png`)
      await open.click(); await page.getByRole('button', { name: 'View holdings', exact: true }).click()
      await page.getByText('Workbook report only', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Open holding SYNTHETIC-1', exact: true }).click()
      await page.getByText('Workbook source · Synthetic source, row 2', { exact: true }).waitFor()
      expect(await body(page).getByText('Verified custody for this selection', { exact: true }).count()).toBe(1)
      expect(await body(page).getByText('No', { exact: true }).count()).toBeGreaterThan(0)
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Back', exact: true }).click()
      await page.getByLabel('Search people', { exact: true }).fill('Synthetic')
      await page.getByRole('button', { name: 'Apply filters', exact: true }).evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click() })
      await page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }).waitFor()
      expect(reads).toHaveLength(2); expect(reads[1]!.searchParams.get('q')).toBe('Synthetic')
      await page.getByRole('button', { name: 'Next page', exact: true }).click()
      await page.getByRole('button', { name: 'Open person Second employee', exact: true }).waitFor()
      expect(reads).toHaveLength(3); expect(reads[2]!.searchParams.get('after')).toBe('cursor-2')
      expect(reads[2]!.searchParams.get('q')).toBe('Synthetic'); expect(errors).toEqual([])
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('opens actual location detail and stock provenance at %ipx', async width => {
    const page = await pageFor(width)
    try {
      await page.route(`${base}/api/locations?*`, route => route.fulfill({ json: pageOf([location]) }))
      await page.route(`${base}/api/locations/${id(9)}`, route => route.fulfill({ json: { ...location, state_counts: [], workbook_reported_assets: 1, computed_at: at, people_feed_as_of: at } }))
      await page.route(`${base}/api/locations/${id(9)}/stock?*`, route => route.fulfill({ json: pageOf([{ ...asset, recorded_at_location: false, workbook_reported_at_location: true }]) }))
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'locations-and-cities')
      await page.getByRole('button', { name: 'Open location Synthetic stock room', exact: true }).click()
      await page.getByRole('button', { name: 'View location assets', exact: true }).click()
      await page.getByText('Workbook report only', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Open asset SYNTHETIC-1', exact: true }).click()
      await page.getByText('Ledger names this location', { exact: true }).waitFor()
      expect(await body(page).getByText('Workbook source · Synthetic source, row 2', { exact: true }).isVisible()).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      await screenshot(page, `location-evidence-${width}.png`)
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('distinguishes malformed audit reads, successful emptiness and actual service actors at %ipx', async width => {
    const page = await pageFor(width); let attempt = 0
    try {
      await page.route(`${base}/api/audit/events?*`, route => route.fulfill({ json: pageOf(++attempt === 1 ? [{ ...audit, actor_person_id: 'forged-human' }] : attempt === 2 ? [] : [audit]) }))
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'audit-log')
      await page.getByRole('alert').waitFor()
      expect(await body(page).getByText('No matching records were returned.', { exact: false }).count()).toBe(0)
      await page.getByRole('button', { name: 'Retry read', exact: true }).click()
      await body(page).getByText('No matching records were returned.', { exact: false }).waitFor()
      await page.getByRole('button', { name: 'Refresh', exact: true }).click()
      await page.getByRole('button', { name: new RegExp('^Open event ') }).click()
      await page.getByText('Service identity', { exact: true }).waitFor()
      expect(await body(page).getByText('Human', { exact: true }).count()).toBe(0)
      expect(await body(page).getByText('0010 · Synthetic sync', { exact: true }).count()).toBe(1)
      expect(attempt).toBe(3)
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('shows measured sync unknowns and sourced portfolio counts at %ipx', async width => {
    const page = await pageFor(width)
    try {
      await page.route(`${base}/api/sync/status?*`, route => route.fulfill({ json: pageOf([{ source: 'synthetic.source', status: 'error', freshness: 'unknown',
        last_synced_at: null, has_error: true, records_synced: null, age_seconds: null, maximum_age_seconds: null }]) }))
      await page.route(`${base}/api/estate/summary`, route => route.fulfill({ json: summary }))
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'integrations-and-sync-health')
      await page.getByRole('button', { name: 'Open source synthetic.source', exact: true }).waitFor()
      expect(await body(page).getByText('unknown', { exact: true }).count()).toBe(1)
      expect(await body(page).getByText('Not recorded', { exact: true }).count()).toBe(2)
      await navigate(page, 'portfolio'); await page.getByText('Active registered assets', { exact: true }).first().waitFor()
      expect(await body(page).getByText('Assets without verified custody', { exact: true }).count()).toBe(1)
      expect(await body(page).getByText('Class 0010 · custody Not recorded · unverified', { exact: true }).count()).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it.each(['light', 'dark'])('keeps person filters above results and preserves pending drafts in %s mode', async theme => {
    const page = await pageFor(1440); const reads: string[] = []; let release: (() => void) | undefined
    try {
      await page.route(`${base}/api/people?*`, async route => {
        const q = new URL(route.request().url()).searchParams.get('q') ?? ''; reads.push(q)
        if (q === 'pending') await new Promise<void>(resolve => { release = resolve })
        await route.fulfill({ json: pageOf([person]) }).catch(() => {})
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'holdings-by-person')
      await page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }).waitFor()
      if (await page.locator('[data-ui-shell]').getAttribute('data-theme') !== theme)
        await page.getByRole('button', { name: /Switch to the .* theme/ }).click()
      const search = page.getByLabel('Search people', { exact: true })
      expect(await search.isVisible()).toBe(true)
      expect(await search.evaluate(input => Boolean(input.closest('form')!.compareDocumentPosition(document.querySelector('[data-ui-list]')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true)
      const origin = await page.evaluate(() => performance.timeOrigin)
      await search.fill('pending'); await search.press('Enter')
      await expect.poll(() => Boolean(release)).toBe(true)
      expect(await search.isEnabled()).toBe(true)
      await search.fill('next draft'); release?.(); release = undefined
      await page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }).waitFor()
      expect(await search.inputValue()).toBe('next draft')
      expect(reads).toEqual(['', 'pending'])
      await search.press('Enter')
      await expect.poll(() => reads.at(-1)).toBe('next draft')
      await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
      await expect.poll(() => reads.at(-1)).toBe('')
      expect(await search.inputValue()).toBe('')
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin)
    } finally { release?.(); await page.close() }
  }, 30_000)

  it('keeps Archive validation errors and refuses stale rows or exports after failed filters', async () => {
    const page = await pageFor(1440); let release: (() => void) | undefined
    const payload = { items: [{ kind: 'asset', id: id(1), reference: 'ARCHIVE-A', disposition: 'inactive' }],
      next_cursor: 'next-A', computed_at: at, people_feed_as_of: at, coverage: { basis: 'Synthetic', omitted_entity_kinds: [] } }
    try {
      await page.route(`${base}/api/archive?*`, async route => {
        const q = new URL(route.request().url()).searchParams.get('q')
        if (q === 'pending') await new Promise<void>(resolve => { release = resolve })
        await route.fulfill(q === 'fail' ? { status: 500, json: { error: 'read_failed' } } : { json: payload }).catch(() => {})
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'archive')
      await page.getByText('ARCHIVE-A', { exact: true }).waitFor()
      const search = page.getByLabel('Search reference or title', { exact: true })
      await search.fill('pending'); await search.press('Enter')
      await expect.poll(() => Boolean(release)).toBe(true)
      await page.getByLabel('Signal from', { exact: true }).fill('10000-01-01')
      await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
      await page.getByRole('alert').waitFor(); release?.(); release = undefined
      await page.waitForTimeout(150)
      expect(await page.getByRole('alert').isVisible()).toBe(true)
      expect(await page.getByRole('button', { name: 'Export CSV', exact: true }).isDisabled()).toBe(true)
      expect(await page.getByText('ARCHIVE-A', { exact: true }).count()).toBe(0)
      await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
      await page.getByText('ARCHIVE-A', { exact: true }).waitFor()
      await search.fill('fail'); await search.press('Enter'); await page.getByRole('alert').waitFor()
      expect(await page.getByText('ARCHIVE-A', { exact: true }).count()).toBe(0)
      expect(await page.getByRole('button', { name: 'Next page', exact: true }).count()).toBe(0)
      expect(await page.getByRole('button', { name: 'Export CSV', exact: true }).isDisabled()).toBe(true)
    } finally { release?.(); await page.close() }
  }, 30_000)

  it('exports Archive applied filters while preserving an unsubmitted search draft', async () => {
    const page = await pageFor(1440); const reads: URL[] = []; const exports: URL[] = []
    try {
      await page.route(`${base}/api/archive?*`, route => {
        reads.push(new URL(route.request().url()))
        return route.fulfill({ json: { items: [], next_cursor: null, computed_at: at, people_feed_as_of: at,
          coverage: { basis: 'Synthetic archive', omitted_entity_kinds: [] } } })
      })
      await page.route(`${base}/api/archive/export.csv?*`, route => {
        exports.push(new URL(route.request().url()))
        return route.fulfill({ contentType: 'text/csv', body: 'kind,reference\nasset,SYNTHETIC\n' })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'archive')
      const search = page.getByLabel('Search reference or title', { exact: true })
      await search.fill('applied query'); await search.press('Enter')
      await expect.poll(() => reads.at(-1)?.searchParams.get('q')).toBe('applied query')
      await expect.poll(() => page.getByRole('button', { name: 'Export CSV', exact: true }).isEnabled()).toBe(true)
      await search.fill('unsaved draft')
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Export CSV', exact: true }).click(); await download
      expect(exports).toHaveLength(1)
      expect(exports[0]!.searchParams.get('q')).toBe('applied query')
      expect(await search.inputValue()).toBe('unsaved draft')
      await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
      await expect.poll(() => reads.at(-1)?.searchParams.has('q')).toBe(false)
    } finally { await page.close() }
  }, 30_000)

  it('lets a refused filter be corrected and applies an Enter submission once', async () => {
    const page = await pageFor(1440); const reads: URL[] = []
    try {
      await page.route(`${base}/api/people?*`, route => {
        const url = new URL(route.request().url()); reads.push(url)
        return url.searchParams.get('q') === 'bad' ? route.fulfill({ status: 400, json: { error: 'EstateInputRefusedError' } })
          : route.fulfill({ json: pageOf([person]) })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'holdings-by-person')
      await page.getByLabel('Search people', { exact: true }).fill('bad'); await page.getByLabel('Search people', { exact: true }).press('Enter')
      await page.getByRole('alert').waitFor()
      await page.getByLabel('Search people', { exact: true }).fill('Synthetic'); await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
      await page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }).waitFor()
      expect(reads.map(url => url.searchParams.get('q'))).toEqual([null, 'bad', 'Synthetic'])
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('opens exact portfolio and holding record drilldowns once at %ipx', async width => {
    const page = await pageFor(width); const registerReads: URL[] = []; let detailReads = 0
    try {
      await page.route(`${base}/api/estate/summary`, route => route.fulfill({ json: summary }))
      await page.route(`${base}/api/assets?*`, route => { registerReads.push(new URL(route.request().url())); return route.fulfill({ json: { rows: [], next_cursor: null } }) })
      await page.route(`${base}/api/people?*`, route => route.fulfill({ json: pageOf([person]) }))
      await page.route(`${base}/api/people/employee-1/holdings?*`, route => route.fulfill({ json: pageOf([asset], { source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' }) }))
      // A deleted-between-reads record proves the callback reaches the actual S10
      // reader and retains its not-found posture instead of copying dossier data.
      await page.route(`${base}/api/assets/${id(1)}`, route => { detailReads++; return route.fulfill({ status: 404, json: { error: 'not_found' } }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'portfolio')
      await page.getByRole('button', { name: 'Class 10 · no state · unverified', exact: true }).click()
      await page.locator('[data-ui-s9]').waitFor()
      expect(registerReads).toHaveLength(1)
      expect(Object.fromEntries(registerReads[0]!.searchParams)).toEqual({ limit: '50', asset_class_code: '10', verified_custody: 'false', custody_state_missing: 'true' })
      await navigate(page, 'holdings-by-person'); await page.getByRole('button', { name: 'Open person Synthetic employee', exact: true }).click()
      await page.getByRole('button', { name: 'View holdings', exact: true }).click(); await page.getByRole('button', { name: 'Open holding SYNTHETIC-1', exact: true }).click()
      await page.getByRole('button', { name: 'Open asset record', exact: true }).click(); await page.locator('[data-ui-s10]').waitFor()
      await page.getByText('Check the reference and search again from the register.', { exact: true }).waitFor(); expect(detailReads).toBe(1)
    } finally { await page.close() }
  }, 30_000)

  it.each([375, 1440])('lets an employee read own software holdings/history without directory access at %ipx', async width => {
    const page = await pageFor(width, []); let directoryReads = 0; const historyReads: string[] = []
    try {
      await page.route(`${base}/api/people?*`, route => { directoryReads++; return route.fulfill({ status: 403, json: { error: 'EstateAccessRefusedError' } }) })
      await page.route(`${base}/api/people/employee-test/holdings?*`, route => route.fulfill({ json: pageOf([
        { kind: 'licence', product_id: 'estate-product-reader', vendor_seat_external_id: 'synthetic-seat', assigned_at: at,
          seat_state_code: 10, assignment_source_code: 10, last_event_id: id(5), basis: 'licence_seat_ledger' },
      ], { source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' }) }))
      await page.route(`${base}/api/people/employee-test/history?*`, route => { historyReads.push(route.request().url()); return route.fulfill({ json: pageOf([
        { kind: 'licence', event_id: id(5), product_id: 'estate-product-reader', event_kind_code: 10, event_at: at, recorded_at: at,
          request_id: null, actor_kind_code: 10, actor_id: 'employee-test', corrects_event_id: null },
      ]) }) })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page, 'holdings-by-person', 'My holdings')
      await page.getByRole('heading', { name: 'My holdings', exact: true }).waitFor()
      await page.getByRole('button', { name: 'Open holding synthetic-seat', exact: true }).waitFor()
      expect(await body(page).getByText('estate-product-reader', { exact: true }).count()).toBe(1)
      await page.getByRole('button', { name: 'View history', exact: true }).click()
      await page.getByRole('button', { name: /^Open event / }).click()
      expect(await body(page).getByText('estate-product-reader', { exact: true }).count()).toBe(1)
      expect(directoryReads).toBe(0); expect(historyReads).toHaveLength(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      await screenshot(page, `own-history-${width}.png`)
    } finally { await page.close() }
  }, 30_000)
})
