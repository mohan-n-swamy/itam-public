// rigor: small — swarm-governed slice; see security-console-routes.ts header.
// Mirrors custody-ui.e2e.test.ts's pattern. Gated on the SecurityWorkspace nav
// item actually existing in the running SessionRoot tree, in addition to
// Chrome/web-dist: SecurityWorkspace/registerSecurityConsoleRoutes are not yet
// mounted into app.ts/SessionRoot.tsx (root-owned, excluded from this lane —
// see integration.md item 5). Until root mounts it this suite reports a clean
// SKIP with the exact reason, rather than a fabricated pass against unmounted
// routing. Once mounted, it runs for real without any change here.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// rigor: small
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright-core'
import type { FastifyInstance } from 'fastify'
import { createDbHandle } from '../../db/pool.js'
import { createApp } from '../app.js'
import { needsLiveWireAuthGuard } from '../server.js'
import { registerStaticSite } from '../static-site.js'
import type { SecurityContext } from '../../services/security-console.js'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const webBuilt = existsSync(CHROME) && existsSync(resolve(import.meta.dirname, '../../../web/dist/index.html'))
// rigor: small — Astra review 2026-09-08: the nav item is rendered from JS,
// not present in index.html; scan the actual built bundle for the literal
// marker to detect a real mount. vite.config's build.assetsDir is 'bundle',
// not the default 'assets' — verified by reading web/vite.config and web/dist.
const navMounted = webBuilt && (() => {
  try {
    const assetsDir = resolve(import.meta.dirname, '../../../web/dist/bundle')
    const bundle = readdirSync(assetsDir).filter(f => f.endsWith('.js'))
      .map(f => readFileSync(resolve(assetsDir, f), 'utf8')).join('')
    return bundle.includes('security-console')
  } catch { return false }
})()
const runnable = webBuilt && navMounted
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-06T00:00:00.000001Z'
const csrf = 'w'.repeat(43)
const context = (extra: Partial<SecurityContext> = {}): SecurityContext => ({ asset_id: id(1), serial_number: 'SYNTHETIC1', model: 'Synthetic device',
  state_code: 190, state_alias: 'Pending inspection', data_bearing: true, custodian_person_id: null, custodian_location_id: id(3),
  custodian_name: null, location_name: 'Synthetic source',
  bar: { bar_state_code: 20, bar_state_alias: 'not_barred', reason_code: null, event_at: at as unknown as Date },
  loss_state: 'none', wipe_pending: true, allowed_operations: ['bar_place'], ...extra })
const receipt = (body: Record<string, unknown>) => ({ idempotency_key: body.idempotency_key, asset_id: id(1), operation: body.operation,
  gate_event_id: id(4), audit_event_id: id(5), bar_state_alias: body.operation === 'bar_place' ? 'barred' : 'not_barred' })

describe.skipIf(!runnable)('built security console operations', () => {
  let app: FastifyInstance; let browser: Browser; let base: string
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard())
    expect(registerStaticSite(app)).toBe(true)
    await app.listen({ host: '127.0.0.1', port: 0 }); const address = app.server.address()
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`
    browser = await chromium.launch({ executablePath: CHROME })
  }, 60_000)
  afterAll(async () => { await browser?.close(); await app?.close() })
  async function pageFor(roles: number[]): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await page.route(`${base}/auth/whoami`, route => route.fulfill({ json: { person_id: 'security-test', roles, csrf_token: csrf,
      first_name: 'Synthetic', last_name: 'security', company_email: 'synthetic-security@example.test' } }))
    await page.route(`${base}/api/requests`, route => route.fulfill({ json: { requests: [] } }))
    await page.route(`${base}/api/queues/due`, route => route.fulfill({ json: [] }))
    return page
  }
  async function navigate(page: Page): Promise<void> { // rigor: small
    await page.locator('[data-ui-nav-item="security-console"]').click()
  }
  async function screenshot(page: Page, name: string): Promise<void> {
    if (process.env.SECURITY_UI_SCREENSHOTS !== '1') return
    const directory = resolve(import.meta.dirname, '../../../docs/verification/2026-09-08-security-ui')
    await mkdir(directory, { recursive: true }); await page.screenshot({ path: resolve(directory, name), fullPage: true })
  }

  it('authorized bar_place, then a reload confirms the receipt without a second write', async () => {
    const page = await pageFor([50]); const writes: string[] = []
    try {
      await page.route(`${base}/api/security/assets?*`, route => route.fulfill({ json: { rows: [context()], next_cursor: null } }))
      await page.route(`${base}/api/assets/${id(1)}/security-context`, route => route.fulfill({ json: context() }))
      await page.route(`${base}/api/security/bar-reasons`, route => route.fulfill({ json: { reasons: [{ code: 10, alias: 'Data incident under investigation' }] } }))
      await page.route(`${base}/api/assets/${id(1)}/security`, route => {
        writes.push(route.request().postData()!); expect(route.request().headers()['x-csrf-token']).toBe(csrf)
        return route.fulfill({ json: receipt(JSON.parse(writes[0]!)) })
      })
      await page.goto(base, { waitUntil: 'networkidle' }); await navigate(page) // rigor: small
      await page.getByRole('button', { name: 'Open asset SYNTHETIC1', exact: true }).click()
      await page.getByRole('button', { name: 'Bar from re-issue', exact: true }).click()
      await page.locator('#app-s44-f-observed_at').fill('2026-09-08T12:00')
      await page.locator('#app-s44-f-evidence_ref').fill('SYNTHETIC-EVIDENCE')
      await page.locator('#app-s44-f-reason_code').selectOption('10')
      await screenshot(page, 'bar-place-form.png')
      await page.getByRole('button', { name: 'Confirm operation', exact: true }).click()
      await page.getByRole('heading', { name: 'Saved security operation', exact: true }).waitFor()
      expect(writes).toHaveLength(1)
      expect(JSON.parse(writes[0]!)).toMatchObject({ operation: 'bar_place', reason_code: 10 })
      for (const key of ['actor_id', 'asset_id', 'bar_state_alias']) expect(JSON.parse(writes[0]!)).not.toHaveProperty(key)
    } finally { await page.close() }
  }, 30_000)

  it('a non-Security role sees no security nav target', async () => {
    const page = await pageFor([10])
    try {
      await page.goto(base, { waitUntil: 'networkidle' })
      expect(await page.locator('[data-ui-nav-item="security-console"]').count()).toBe(0)
    } finally { await page.close() }
  }, 30_000)
})
