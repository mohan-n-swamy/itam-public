// Drive the real application in a browser and assert it does not lie.
//
// This is the only check that exercises the whole chain: the Fastify server, the built
// bundle it serves, the design system loaded from the vendored tree, the live screen
// login landing page, and what a person actually sees at the end of it.
// Login navigation has one explicitly isolated response fixture; it does not prove
// Google authentication. The landing-page checks use the actual served application.
//
// It is a test rather than an ops script because the server is TypeScript with NodeNext
// `.js` specifiers, which vitest resolves and a bare node script does not. One runner,
// not two resolution stories.
//
// Skipped when there is no build. `npm run build:web` first; ops/check-all.sh builds.

import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page, type Route } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';

const ROOT = resolve(import.meta.dirname, '../../..');
const DIST = join(ROOT, 'web/dist');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const runnable = existsSync(join(DIST, 'index.html')) && existsSync(CHROME);

/** Strings that exist ONLY in the design's sample data. If one of these reaches the
 *  screen, the live route is painting the mock — which lld-ui.md forbids: "illustrative
 *  data behind a real URL is the same lie as a placeholder number." */
const SAMPLE_TELLS = ['Sample rows for design review', 'Dell Latitude', 'ItOpsLead N', 'Ananya Rao'];

// Complete synthetic serializer rows: source-shape fixtures, never live assets.
const assetId = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const assetFixture = (n: number) => ({ asset_id: assetId(n), serial_number: `TEST-SERIAL-${n}`,
  asset_tag: `TEST-TAG-${n}`, asset_class_code: 10, person_issuable: true, location_bound: false,
  data_bearing: true, vendor_or_seller: null, invoice_number: null, po_reference: null,
  purchase_date: '2026-01-02', warranty_until: null, applecare_until: null, insurance_until: null,
  cpu: null, ram: '16 GB', disk: '512 GB', os: null, model: `Test laptop ${n}`,
  config_source_code: null, config_captured_at: null, merged_into_id: null, active: true,
  created_at: '2026-09-06T00:00:00.000Z', state_code: null, state_alias: null, as_of_movement_id: null });

describe.skipIf(!runnable)('the live route', { timeout: 30_000 }, () => {
  let app: FastifyInstance;
  let browser: Browser;
  let baseUrl: string;
  let text = '';
  let nodes = 0;
  const badRequests: string[] = [];
  const apiStatuses: string[] = [];
  const authStatuses: number[] = [];

  async function newPage(options?: Parameters<Browser['newPage']>[0]): Promise<Page> {
    const page = await browser.newPage(options);
    // Contract tests must not wait on Google Fonts. Keep Montserrat metrics using
    // the application's bundled font; these screens do not use Material Symbols.
    // The independent pixel gate still exercises the unmodified design assets.
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({
      contentType: 'text/css',
      body: new URL(route.request().url()).searchParams.get('family')?.startsWith('Montserrat')
        ? `@import url("${baseUrl}/vendor/montserrat/montserrat.css");` : '',
    }));
    return page;
  }

  beforeAll(async () => {
    const db = createDbHandle(process.env.DATABASE_URL ?? 'postgres://itam@127.0.0.1:5432/itam');
    app = createApp(db, needsLiveWireAuthGuard());
    expect(registerStaticSite(app), 'the site should mount').toBe(true);
    await app.listen({ port: 0, host: '127.0.0.1' });
    const addr = app.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;

    browser = await chromium.launch({ executablePath: CHROME, args: ['--force-color-profile=srgb', '--hide-scrollbars'] });
    const page = await newPage();
    page.on('response', (r) => {
      const u = new URL(r.url());
      if (u.pathname === '/auth/whoami') authStatuses.push(r.status());
      else if (u.pathname.startsWith('/api/')) apiStatuses.push(`${u.pathname} -> ${r.status()}`);
      else if (r.status() >= 400 && !u.pathname.endsWith('/favicon.ico')) badRequests.push(`${u.pathname} -> ${r.status()}`);
    });
    // `requestfailed` hands over the Request itself, not a response wrapper. The
    // earlier form called r.request() and would have thrown the first time a request
    // actually failed — which no test could have caught, because it only runs on the
    // failure path. tsc caught it; that is the argument for the server half having no
    // @ts-nocheck anywhere.
    page.on('requestfailed', (req) => {
      const u = new URL(req.url());
      if (!u.pathname.startsWith('/api/')) badRequests.push(`${u.pathname} -> ${req.failure()?.errorText}`);
    });

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const seen = await page.evaluate(() => ({ text: document.body.innerText, nodes: document.querySelectorAll('*').length }));
    text = seen.text;
    nodes = seen.nodes;
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    await app?.close();
  });

  it('renders — a blank page is how a mis-mounted asset prefix fails', () => {
    expect(nodes).toBeGreaterThan(20);
    expect(text.trim().length).toBeGreaterThan(50);
  });

  it('shows no design-review sample data', () => {
    const found = SAMPLE_TELLS.filter((t) => text.includes(t));
    expect(found, `sample data on a built screen: ${found.join(', ')}`).toEqual([]);
  });

  it('shows the login contract', () => {
    expect(text).toContain('ITAM');
    expect(text).not.toContain('Work email');
    expect(text).toContain('All IT assets and operations, in one place.');
    expect(text).toContain('Continue with Google');
    expect(text).toContain('ops.example.org');
    // The header names the host that served the page, never a fixed deployment.
    expect(text).toContain(new URL(baseUrl).host);
    expect(text).not.toContain('app.example.org');
  });

  it('shows no sample rows', () => {
    // Neither the unauthenticated landing nor the session error may expose mock rows.
    for (const rowTell of ['hrms HR sync', 'Reminder engine', 'MacBook Air']) {
      expect(text, `${rowTell} is a seeded row and must not render live`).not.toContain(rowTell);
    }
  });

  it('refuses the unavailable session endpoint without loading protected queues', () => {
    expect(authStatuses).toEqual([404]);
    expect(text).toContain('Your session could not be checked. Please try signing in again.');
    expect(text).not.toContain('Google OAuth is not connected yet');
    expect(apiStatuses).toEqual([]);
  });

  it('serves every asset the page asks for', () => {
    expect(badRequests).toEqual([]);
  });

  it('continues to the same-origin login endpoint instead of simulating a timed error', async () => {
    const page = await newPage();
    try {
      // Navigation-only fixture: avoid contacting Google or needing credentials.
      await page.route(`${baseUrl}/auth/login`, (route) => route.fulfill({
        status: 200, contentType: 'text/html', body: '<p>Login navigation fixture</p>',
      }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      expect(await page.locator('input[type=email]').count()).toBe(0);
      const navigation = page.waitForRequest((request) => request.isNavigationRequest()
        && request.url() === `${baseUrl}/auth/login`);
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      const request = await navigation;
      expect(request.method()).toBe('GET');
      expect(request.postData()).toBeNull();
      await page.waitForURL(`${baseUrl}/auth/login`);
      expect(await page.locator('body').innerText()).toContain('Login navigation fixture');
    } finally {
      await page.close();
    }
  });

  // Isolated transport fixtures exercise the actual built bundle; these do not
  // authenticate with Google, read production data, or prove server authorization.
  it('mounts role 10 queues and retries a refused read without claiming all clear', async () => {
    const page = await newPage();
    let reads = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: '11111111-1111-4111-8111-111111111111', roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => {
        reads++;
        return reads === 1 ? route.fulfill({ status: 501, json: { error: 'NEEDS_LIVE_WIRE' } })
          : route.fulfill({ status: 200, json: { queues: { syncs: [], overdue: [], retrieval: [], seats: [], wipe: [], security: [] }, unsourced: [], read_at: '2026-09-08T04:00:00.000Z', people_feed_trusted: true } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-nav-item="exception-queues"]').click();
      await page.waitForSelector('[data-ui-shell] [data-ui-s8]');
      await page.getByText('The queues did not load.', { exact: true }).waitFor();
      expect(await page.locator('[data-ui-s8]').innerText()).toContain('The queues did not load.');
      expect(await page.locator('[data-ui-s8]').innerText()).not.toContain('No overdue loaners.');
      const proof = await mkdtemp('/private/tmp/itam-live-session-proof-');
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: join(proof, `signed-in-error-${width}.png`), fullPage: true });
      }
      console.info(`Live session response-fixture screenshots: ${proof}`);
      await page.getByRole('button', { name: 'Load the queues again', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[data-ui-s8]')?.textContent?.includes('No overdue loaners.'));
      expect(reads).toBe(2);
      expect(await page.locator('[data-ui-shell]').count()).toBe(1);
      expect(await page.locator('[data-ui-row]').count()).toBe(0);
    } finally { await page.close(); }
  });

  it.each([{ roles: [] }, { roles: [40] }])('opens Requests without IT queues for roles $roles', async ({ roles }) => {
    const page = await newPage();
    const queueReads: string[] = [];
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: '22222222-2222-4222-8222-222222222222', roles, csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/requests`, route => route.fulfill({ status: 200, json: { requests: [] } }));
      page.on('request', request => { if (new URL(request.url()).pathname === '/api/queues/s8') queueReads.push(request.url()); });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'New request', exact: true }).waitFor();
      expect(await page.locator('[data-ui-shell]').count()).toBe(1);
      expect(await page.locator('[data-ui-nav-item="request-register"]').getAttribute('aria-current')).toBe('page');
      expect(await page.locator('[data-ui-nav-item="exception-queues"], [data-ui-nav-item="register"], [data-ui-nav-item="intake-and-capture"]').count()).toBe(0);
      expect(await page.locator('[data-ui-s8]').count()).toBe(0);
      expect(queueReads).toEqual([]);
      expect(await page.locator('body').innerText()).not.toContain('No overdue loaners.');
    } finally { await page.close(); }
  });

  it('returns to login when the queue read reports an expired session', async () => {
    const page = await newPage();
    let queueReads = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: '33333333-3333-4333-8333-333333333333', roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => {
        queueReads++;
        return route.fulfill({ status: 401, json: { error: 'Unauthenticated' } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-nav-item="exception-queues"]').click();
      await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
      expect(queueReads).toBe(1);
      expect(await page.locator('[data-ui-s8]').count()).toBe(0);
      expect(await page.locator('body').innerText()).not.toContain('No overdue loaners.');
      expect(await page.getByRole('button', { name: 'Continue with Google' }).isVisible()).toBe(true);
    } finally { await page.close(); }
  });

  it('advances sponsored records beyond the first page and returns to the previous page', async () => {
    const page = await newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(5000);
    const reads: string[] = [];
    const person = (n: number) => ({ sponsored_person_id: assetId(n), full_name: `Sponsored test ${n}`,
      company_email: null, cost_centre: null, sponsor_person_id: assetId(99), sponsor_name: 'Synthetic sponsor',
      sponsor_status: 'active', sponsor_date_of_exit: null, end_date: '2026-12-31', state_code: 20,
      state_alias: 'Active', latest_event_id: assetId(n + 100), expiry_status: 'future', days_to_end: 113,
      recorded_at: '2026-09-09T00:00:00Z' });
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [70], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/sponsored/people?*`, route => {
        const query = new URL(route.request().url()).searchParams; reads.push(query.toString());
        const second = query.has('after');
        return route.fulfill({ status: 200, json: { rows: second ? [person(51)] : Array.from({ length: 50 }, (_, i) => person(i + 1)),
          today: '2026-09-09', next_after: second ? null : assetId(50) } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-nav-item="sponsored-people"]').click();
      await page.getByText('Sponsored test 1', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Next page', exact: true }).click();
      await page.getByText('Sponsored test 51', { exact: true }).waitFor();
      expect(new URLSearchParams(reads.at(-1)).get('after')).toBe(assetId(50));
      expect(await page.getByText('Sponsored test 1', { exact: true }).count()).toBe(0);
      expect(await page.getByRole('button', { name: 'Next page', exact: true }).count()).toBe(0);
      await page.getByRole('button', { name: 'Previous page', exact: true }).click();
      await page.getByText('Sponsored test 1', { exact: true }).waitFor();
      expect(reads.at(-1)).toBe('limit=50');
    } finally { await page.close(); }
  });

  it('keeps multi-select filters usable during reads and exports the complete selection in both themes', async () => {
    const page = await newPage({ viewport: { width: 1440, height: 1000 } });
    const reads: URL[] = [];
    let release: (() => void) | undefined;
    const groups = [{ id: 'spec', label: 'Specification', options: [
      { value: 'asset_class_code:10', label: 'Laptop' }, { value: 'asset_class_code:30', label: 'Desktop' }] }];
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/assets?*`, async route => {
        const url = new URL(route.request().url()); reads.push(url);
        const codes = url.searchParams.getAll('asset_class_code');
        if (codes.length === 1 && codes[0] === '10') await new Promise<void>(resolve => { release = resolve; });
        const rows = [assetFixture(1), { ...assetFixture(2), asset_class_code: 30 }]
          .filter(row => !codes.length || codes.includes(String(row.asset_class_code)));
        await route.fulfill({ status: 200, json: { rows, next_cursor: null, filter_groups: groups } }).catch(() => {});
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-nav-item="register"]').click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      const origin = await page.evaluate(() => performance.timeOrigin);
      for (const theme of ['light', 'dark']) {
        if (await page.locator('[data-ui-shell]').getAttribute('data-theme') !== theme)
          await page.getByRole('button', { name: /Switch to the .* theme/ }).click();
        const laptop = page.locator('[data-ui-filters]').getByRole('button', { name: 'Laptop', exact: true });
        const desktop = page.locator('[data-ui-filters]').getByRole('button', { name: 'Desktop', exact: true });
        await laptop.click();
        await expect.poll(() => Boolean(release)).toBe(true);
        expect(await desktop.isVisible()).toBe(true);
        expect(await page.getByRole('button', { name: 'Export', exact: true }).isDisabled()).toBe(true);
        expect(await page.getByText('No asset matches these filters', { exact: true }).count()).toBe(0);
        expect(await page.locator('[data-ui-row]').count()).toBe(0);
        await desktop.click();
        await page.getByRole('button', { name: 'No physical scan', exact: true }).click();
        await page.getByRole('button', { name: 'Test laptop 2', exact: true }).waitFor();
        release?.(); release = undefined;
        await page.waitForTimeout(100);
        expect(await laptop.getAttribute('aria-pressed')).toBe('true');
        expect(await desktop.getAttribute('aria-pressed')).toBe('true');
        expect(reads.at(-1)!.searchParams.getAll('asset_class_code')).toEqual(['10', '30']);
        expect(reads.at(-1)!.searchParams.get('scan')).toBe('missing');
        expect(await page.locator('[data-ui-row]').count()).toBe(2);
        const download = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Export', exact: true }).click();
        const file = await download; const path = await file.path();
        const csv = await readFile(path!, 'utf8');
        expect(csv).toContain('""asset_class_code"":[10,30]');
        expect(csv).toContain('""scan"":""missing""');
        expect(csv).toContain(assetId(1)); expect(csv).toContain(assetId(2));
        await laptop.focus(); await page.keyboard.press('Space');
        await expect.poll(() => reads.at(-1)!.searchParams.getAll('asset_class_code')).toEqual(['30']);
        expect(await desktop.getAttribute('aria-pressed')).toBe('true');
        await page.locator('[data-ui-filters]').getByRole('button', { name: 'Clear every filter', exact: true }).click();
        await expect.poll(() => reads.at(-1)!.searchParams.size).toBe(1);
        await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      }
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
    } finally { release?.(); await page.close(); }
  });

  it('navigates to source-backed register pages and retries the same failed cursor', async () => {
    const page = await newPage();
    const assetReads: string[] = [];
    let nextAttempts = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: { error: 'NEEDS_LIVE_WIRE' } }));
      await page.route(`${baseUrl}/api/assets?*`, route => {
        const url = new URL(route.request().url());
        assetReads.push(url.search);
        if (url.searchParams.has('after')) {
          nextAttempts++;
          return nextAttempts === 1 ? route.fulfill({ status: 500, json: { error: 'fixture failure' } })
            : route.fulfill({ status: 200, json: { rows: [assetFixture(51)], next_cursor: null } });
        }
        return route.fulfill({ status: 200, json: { rows: Array.from({ length: 50 }, (_, i) => assetFixture(i + 1)), next_cursor: assetId(50) } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      expect(assetReads).toEqual([]);
      const entryProof = await mkdtemp('/private/tmp/itam-mobile-navigation-proof-');
      await page.setViewportSize({ width: 375, height: 1000 });
      const mobileToggle = page.locator('[data-ui-mobile-toggle]');
      await mobileToggle.focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-ui-mobile-dialog]');
      expect(await page.locator('[data-ui-mobile-item="register"]').isVisible()).toBe(true);
      await expect.poll(() => page.locator('[data-ui-mobile-dialog]')
        .evaluate(element => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement === document.querySelector('[data-ui-mobile-toggle]'));
      await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' });
      expect(await page.locator('[data-ui-mobile-dialog]').count()).toBe(0);
      await page.setViewportSize({ width: 720, height: 1000 });
      await mobileToggle.click();
      await page.waitForSelector('[data-ui-mobile-dialog]');
      expect(await page.locator('[data-ui-mobile-item="register"]').isVisible()).toBe(true);
      await page.screenshot({ path: join(entryProof, 'destinations-720.png'), fullPage: true });
      await page.setViewportSize({ width: 721, height: 1000 });
      await page.waitForFunction(() => !document.querySelector('[data-ui-mobile-dialog]'));
      await page.setViewportSize({ width: 375, height: 1000 });
      await mobileToggle.click();
      await page.screenshot({ path: join(entryProof, 'destinations-375.png'), fullPage: true });
      await page.locator('[data-ui-mobile-item="register"]').click();
      await page.waitForFunction(() => !document.querySelector('[data-ui-mobile-dialog]'));
      console.info(`Mobile navigation screenshots: ${entryProof}`);
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      expect(await page.locator('[data-ui-nav-item="register"]').getAttribute('aria-current')).toBe('page');
      expect(await page.locator('[data-ui-s8]').count()).toBe(0);
      const first = page.locator('[data-ui-s9] [data-ui-row]').first();
      expect(await first.innerText()).toContain('TEST-TAG-1');
      expect(await first.innerText()).toContain('TEST-SERIAL-1');
      expect(await first.innerText()).toContain('16 GB');
      expect(await first.locator('[data-ui-cell="state"]').innerText()).toContain('Unavailable');
      expect(await first.locator('[data-ui-cell="holder"]').innerText()).toContain('Unavailable');
      expect(await first.locator('[data-ui-cell="scan"]').innerText()).toContain('Unavailable');
      expect(await page.getByRole('button', { name: 'Test laptop 1', exact: true }).isDisabled()).toBe(false);
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByText('The register did not load.', { exact: true }).waitFor();
      expect(await page.locator('[data-ui-s9] [data-ui-row]').count()).toBe(0);
      expect(await page.getByRole('button', { name: 'Previous page', exact: true }).isVisible()).toBe(true);
      await page.getByRole('button', { name: 'Load the register again', exact: true }).click();
      await page.getByRole('button', { name: 'Test laptop 51', exact: true }).waitFor();
      const proof = await mkdtemp('/private/tmp/itam-live-register-proof-');
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: join(proof, `register-${width}.png`), fullPage: true });
      }
      console.info(`Live register response-fixture screenshots: ${proof}`);
      expect(await page.getByRole('button', { name: 'Next', exact: true }).isDisabled()).toBe(true);
      await page.getByRole('button', { name: 'Previous', exact: true }).click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      expect(assetReads).toEqual(['?limit=50', `?limit=50&after=${assetId(50)}`, `?limit=50&after=${assetId(50)}`, '?limit=50']);
      await page.setViewportSize({ width: 375, height: 1000 });
      await page.locator('[data-ui-mobile-toggle]').click();
      await page.locator('[data-ui-mobile-item="exception-queues"]').click();
      await page.waitForSelector('[data-ui-s8]');
      expect(await page.locator('[data-ui-mobile-dialog]').count()).toBe(0);
      expect(await page.locator('[data-ui-s9]').count()).toBe(0);
    } finally { await page.close(); }
  }, 30_000);

  it('opens a detail from page two, retries honestly and returns without losing the cursor', async () => {
    const page = await newPage({ viewport: { width: 375, height: 1000 } });
    page.setDefaultTimeout(5000);
    const reads: string[] = [];
    let attempts = 0;
    let historyAttempts = 0;
    let movementAttempts = 0;
    let coverageReads = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: {} }));
      await page.route(`${baseUrl}/api/assets?*`, route => {
        const url = new URL(route.request().url()); reads.push(url.search);
        return route.fulfill({ status: 200, json: url.searchParams.has('after')
          ? { rows: [assetFixture(51)], next_cursor: null }
          : { rows: Array.from({ length: 50 }, (_, i) => assetFixture(i + 1)), next_cursor: assetId(50) } });
      });
      await page.route(`${baseUrl}/api/assets/${assetId(51)}`, route => {
        attempts++;
        return route.fulfill(attempts === 1 ? { status: 500, json: {} }
          : { status: 200, json: { ...assetFixture(51), purchase_date: '2026-01-02', invoice_number: 'DETAIL-INVOICE' } });
      });
      await page.route(`${baseUrl}/api/assets/${assetId(51)}/movements`, route => {
        movementAttempts++;
        const original = { movement_id: assetId(201), asset_id: assetId(51), from_state_code: null,
          to_state_code: 110, action_code: 10, custodian_kind_code: 10, custodian_person_id: 'EMP-holder',
          custodian_location_id: null, actor_kind_code: 10, actor_id: 'EMP-operator', origin_system_code: 10,
          movement_kind_code: 10, event_at: '2026-09-01T00:00:00.000Z', recorded_at: '2026-09-02T00:00:00.000Z',
          corrects_movement_id: null, attribute_delta: null, loaner_return_by: null, trigger_code: null };
        return route.fulfill(movementAttempts === 1 ? { status: 500, json: {} } : { status: 200,
          json: { asset_id: assetId(51), movements: [original, { ...original, movement_id: assetId(202),
            event_at: null, origin_system_code: 40, corrects_movement_id: assetId(201), attribute_delta: { ram: '16 GB' } }] } });
      });
      await page.route(`${baseUrl}/api/assets/${assetId(51)}/history`, route => {
        historyAttempts++;
        return route.fulfill(historyAttempts === 1 ? { status: 500, json: {} }
          : { status: 200, json: [{ event_id: assetId(100), asset_id: assetId(51), event_type_code: 101,
            event_at: '2026-09-01T00:00:00.000Z', recorded_at: '2026-09-01T01:00:00.000Z', actor_id: assetId(99),
            vendor_name: null, cost_paise: '9007199254740993123', currency: 'INR', description: 'Recorded service description',
            ticket_id: null, document_id: null, corrects_event_id: null }] });
      });
      await page.route(`${baseUrl}/api/assets/${assetId(51)}/coverage`, route => {
        coverageReads++;
        return route.fulfill({ status: 200, json: { in_coverage_today: false, coverages: [] } });
      });
      await page.route(`${baseUrl}/api/assets/${assetId(51)}/source`, route => route.fulfill({ status: 200,
        json: { asset_id: assetId(51), current_holder: null, source_rows: [] } }));
      await page.goto(baseUrl);
      await page.locator('[data-ui-mobile-toggle]').click();
      await page.locator('[data-ui-mobile-item="register"]').click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      const opener = page.getByRole('button', { name: 'Test laptop 51', exact: true });
      await opener.focus(); await page.keyboard.press('Enter');
      await page.getByText('This asset did not load', { exact: true }).waitFor();
      expect(await page.getByRole('button', { name: 'Back to register', exact: true }).evaluate(el => el === document.activeElement)).toBe(true);
      expect(await page.locator('[data-ui-s9]').isVisible()).toBe(false);
      await page.getByRole('button', { name: 'Load this asset again', exact: true }).click();
      await page.getByText('Invoice: DETAIL-INVOICE', { exact: true }).waitFor();
      await page.getByText('Service history did not load.', { exact: true }).waitFor();
      await page.getByText('No current coverage recorded.', { exact: true }).waitFor();
      await page.getByText('Movement history did not load.', { exact: true }).waitFor();
      const movementSection = page.getByRole('heading', { name: 'Movement history', exact: true }).locator('..').locator('..');
      const serviceSection = page.getByRole('heading', { name: 'Service history', exact: true }).locator('..').locator('..');
      await movementSection.getByRole('button', { name: 'Load this section again', exact: true }).click();
      await page.getByText('Event time unavailable', { exact: true }).waitFor();
      expect(await movementSection.innerText()).toContain(`Corrected by: ${assetId(202)}`);
      expect(await movementSection.innerText()).toContain(`Corrects: ${assetId(201)}`);
      expect(await movementSection.innerText()).toContain('EMP-operator');
      expect(await movementSection.innerText()).toContain('16 GB');
      await page.setViewportSize({ width: 1280, height: 1000 });
      for (let theme = 0; theme < 2; theme++) {
        await page.getByRole('button', { name: /Switch to the .* theme/ }).click();
        expect(await movementSection.locator('li').count()).toBe(2);
        expect(await movementSection.innerText()).toContain('Event time unavailable');
      }
      await page.setViewportSize({ width: 375, height: 1000 });
      await serviceSection.getByRole('button', { name: 'Load this section again', exact: true }).click();
      await page.getByText('Service event 0101', { exact: true }).waitFor();
      const detail = page.locator('[data-ui-s10]');
      expect(await detail.innerText()).toContain('2026-01-02');
      expect(await detail.innerText()).toContain('Unavailable');
      expect(await detail.innerText()).toContain('9007199254740993123 paise (INR)');
      expect(await detail.innerText()).not.toContain('Not covered');
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      const back = page.getByRole('button', { name: 'Back to register', exact: true });
      await back.focus(); await page.keyboard.press('Enter');
      await opener.waitFor();
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Test laptop 51');
      expect(reads).toEqual(['?limit=50', `?limit=50&after=${assetId(50)}`]);
      expect(attempts).toBe(2);
      expect(historyAttempts).toBe(2);
      expect(movementAttempts).toBe(2);
      expect(coverageReads).toBe(1);
      expect(await detail.count()).toBe(0);
    } finally { await page.close(); }
  }, 30_000);

  it.each([404, 401])('handles detail HTTP %i without stale asset facts', async status => {
    const page = await newPage();
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [50], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: {} }));
      await page.route(`${baseUrl}/api/assets?*`, route => route.fulfill({ status: 200,
        json: { rows: [assetFixture(1)], next_cursor: null } }));
      await page.route(`${baseUrl}/api/assets/${assetId(1)}`, route => route.fulfill({ status, json: {} }));
      await page.goto(baseUrl);
      await page.locator('[data-ui-nav-item="register"]').click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).click();
      if (status === 404) {
        await page.getByText('No asset with this reference is on the register', { exact: true }).waitFor();
        expect(await page.locator('[data-ui-s10]').innerText()).not.toContain('TEST-SERIAL-1');
        expect(await page.getByRole('button', { name: 'Load this asset again', exact: true }).count()).toBe(0);
        await page.getByRole('button', { name: 'Back to register', exact: true }).click();
        await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      } else {
        await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
        expect(await page.locator('[data-ui-s10], [data-ui-s9]').count()).toBe(0);
      }
    } finally { await page.close(); }
  });

  it('recovers a failed next page through Previous page using the mobile keyboard', async () => {
    const page = await newPage({ viewport: { width: 375, height: 1000 } });
    const reads: string[] = [];
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: {} }));
      await page.route(`${baseUrl}/api/assets?*`, route => {
        const url = new URL(route.request().url()); reads.push(url.search);
        return url.searchParams.has('after') ? route.fulfill({ status: 500, json: { error: 'fixture failure' } })
          : route.fulfill({ status: 200, json: { rows: Array.from({ length: 50 }, (_, i) => assetFixture(i + 1)), next_cursor: assetId(50) } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-mobile-toggle]').click();
      await page.locator('[data-ui-mobile-item="register"]').click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByText('The register did not load.', { exact: true }).waitFor();
      expect(await page.locator('[data-ui-s9] [data-ui-row]').count()).toBe(0);
      const previous = page.getByRole('button', { name: 'Previous page', exact: true });
      expect(await previous.isEnabled()).toBe(true);
      const proof = await mkdtemp('/private/tmp/itam-live-recovery-proof-');
      await page.screenshot({ path: join(proof, 'failed-next-page-375.png'), fullPage: true });
      await previous.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      expect(await page.locator('[data-ui-s9] [data-ui-row]').count()).toBe(50);
      expect(await page.getByRole('button', { name: 'Previous', exact: true }).isDisabled()).toBe(true);
      expect(reads).toEqual(['?limit=50', `?limit=50&after=${assetId(50)}`, '?limit=50']);
      console.info(`Live recovery response-fixture screenshot: ${proof}`);
    } finally { await page.close(); }
  });

  it('clears the register on an expired asset-read session', async () => {
    const page = await newPage();
    let assetReads = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: {} }));
      await page.route(`${baseUrl}/api/assets?*`, route => { assetReads++; return route.fulfill({ status: 401, json: {} }); });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-nav-item="register"]').click();
      await page.getByRole('button', { name: 'Continue with Google' }).waitFor();
      expect(assetReads).toBe(1);
      expect(await page.locator('[data-ui-shell]').count()).toBe(0);
      expect(await page.locator('[data-ui-s9]').count()).toBe(0);
    } finally { await page.close(); }
  });

  it.each([70, 80])('exposes Register to Admin only and avoids eager asset reads for role %i', async role => {
    const page = await newPage();
    const assetReads: string[] = [];
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [role], csrf_token: 'a'.repeat(43) } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 501, json: {} }));
      page.on('request', request => { if (new URL(request.url()).pathname === '/api/assets') assetReads.push(request.url()); });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.waitForSelector('[data-ui-s44]');
      expect(await page.locator('[data-ui-nav-item="register"]').count()).toBe(role === 70 ? 1 : 0);
      await page.setViewportSize({ width: 375, height: 1000 });
      await page.locator('[data-ui-mobile-toggle]').click();
      await page.waitForSelector('[data-ui-mobile-dialog]');
      expect(await page.locator('[data-ui-mobile-item="register"]').count()).toBe(role === 70 ? 1 : 0);
      expect(await page.locator('[data-ui-mobile-item="exception-queues"]').isVisible()).toBe(true);
      expect(assetReads).toEqual([]);
    } finally { await page.close(); }
  });

  it('opens the account dialog with current identity and roles and restores keyboard focus', async () => {
    const page = await newPage();
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10, 40], csrf_token: 'a'.repeat(43),
          first_name: 'Account Fixture', last_name: null, company_email: 'account.fixture@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      const trigger = page.locator('[data-ui-identity][data-ui-auth="signed-in"]');
      await trigger.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
      await dialog.waitFor();
      expect(await dialog.getByText('Account Fixture', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.getByText('account.fixture@example.test', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.getByText('IT', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.getByText('Finance', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.innerText()).not.toContain('null');
      await expect.poll(() => dialog.getByRole('button', { name: 'Close', exact: true })
        .evaluate(element => element === document.activeElement)).toBe(true);
      for (const shortcut of ['Meta+k', 'Control+k']) {
        await page.keyboard.press(shortcut);
        expect(await dialog.evaluate(element => element.contains(document.activeElement)), shortcut).toBe(true);
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await expect.poll(() => trigger.evaluate(element => element === document.activeElement)).toBe(true);
    } finally { await page.close(); }
  });

  it('opens the account from its visible mobile entry at 375, 440 and 720 pixels', async () => {
    const page = await newPage();
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43),
          first_name: 'Mobile Account', last_name: null, company_email: 'mobile.account@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      for (const width of [375, 440, 720]) {
        await page.setViewportSize({ width, height: 1000 });
        const trigger = page.locator('[data-ui-mobile-identity]:visible, [data-ui-identity]:visible');
        expect(await trigger.count(), `visible account entry at ${width}px`).toBe(1);
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
        await dialog.waitFor();
        expect(await dialog.getByText('mobile.account@example.test', { exact: true }).isVisible()).toBe(true);
        await expect.poll(() => dialog.getByRole('button', { name: 'Close', exact: true })
          .evaluate(element => element === document.activeElement)).toBe(true);
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await expect.poll(() => trigger.evaluate(element => element === document.activeElement)).toBe(true);
      }
    } finally { await page.close(); }
  });

  it.each([
    { from: 375, to: 1440, dismissal: 'Escape' },
    { from: 1440, to: 375, dismissal: 'Close' },
  ])('restores visible account-entry focus after resizing $from to $to and using $dismissal', async ({ from, to, dismissal }) => {
    const page = await newPage({ viewport: { width: from, height: 1000 } });
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'a'.repeat(43),
          first_name: 'Resized Account', last_name: null, company_email: 'resized.account@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      const visibleEntry = page.locator('[data-ui-mobile-identity]:visible, [data-ui-identity]:visible');
      expect(await visibleEntry.count()).toBe(1);
      await visibleEntry.click();
      const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
      const close = dialog.getByRole('button', { name: 'Close', exact: true });
      await expect.poll(() => close.evaluate(element => element === document.activeElement)).toBe(true);
      await page.setViewportSize({ width: to, height: 1000 });
      expect(await dialog.isVisible()).toBe(true);
      if (dismissal === 'Escape') await page.keyboard.press('Escape');
      else await close.click();
      await dialog.waitFor({ state: 'hidden' });
      expect(await visibleEntry.count()).toBe(1);
      await expect.poll(() => visibleEntry.evaluate(element => element === document.activeElement)).toBe(true);
    } finally { await page.close(); }
  });

  it('keeps account and protected content after logout 503 and retries the real POST with CSRF', async () => {
    const page = await newPage();
    const logouts: { method: string; csrf: string | undefined; body: string | null }[] = [];
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10, 40], csrf_token: 'b'.repeat(43),
          first_name: 'Account', last_name: 'Fixture', company_email: 'account.fixture@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.route(`${baseUrl}/auth/logout`, route => {
        const request = route.request();
        logouts.push({ method: request.method(), csrf: request.headers()['x-csrf-token'], body: request.postData() });
        return logouts.length === 1 ? route.fulfill({ status: 503, json: { error: 'logout_unavailable' } })
          : route.fulfill({ status: 204 });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-identity][data-ui-auth="signed-in"]').click();
      const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
      await dialog.getByRole('button', { name: 'Sign out', exact: true }).click();
      const retry = dialog.getByRole('button', { name: 'Try signing out again', exact: true });
      await retry.waitFor();
      expect(await dialog.getByText('Account Fixture', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.getByText('account.fixture@example.test', { exact: true }).isVisible()).toBe(true);
      expect(await page.locator('[data-ui-shell]').count()).toBe(1);
      expect(await page.locator('[data-ui-s44]').count()).toBe(1);
      expect(logouts).toEqual([{ method: 'POST', csrf: 'b'.repeat(43), body: null }]);
      await retry.click();
      await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
      expect(await page.locator('[data-ui-shell]').count()).toBe(0);
      expect(await page.locator('[data-ui-s8]').count()).toBe(0);
      expect(await dialog.count()).toBe(0);
      await page.waitForFunction(() => document.activeElement?.matches('.itam-login__cta'));
      expect(logouts).toEqual(Array.from({ length: 2 }, () => ({ method: 'POST', csrf: 'b'.repeat(43), body: null })));
    } finally { await page.close(); }
  });

  it('expires the account on logout 401 and focuses the real sign-in action', async () => {
    const page = await newPage();
    let logouts = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'c'.repeat(43),
          first_name: 'Account', last_name: null, company_email: 'account.fixture@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.route(`${baseUrl}/auth/logout`, route => {
        logouts++;
        return route.fulfill({ status: 401, json: { error: 'unauthenticated' } });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-identity][data-ui-auth="signed-in"]').click();
      await page.getByRole('dialog', { name: 'Your account', exact: true })
        .getByRole('button', { name: 'Sign out', exact: true }).click();
      await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement?.matches('.itam-login__cta'));
      expect(await page.locator('[data-ui-shell]').count()).toBe(0);
      expect(await page.locator('[data-ui-s8]').count()).toBe(0);
      expect(logouts).toBe(1);
    } finally { await page.close(); }
  });

  it('retains pending logout across double activation and account close-reopen with one POST', async () => {
    const page = await newPage();
    let logouts = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [10], csrf_token: 'd'.repeat(43),
          first_name: 'Account', last_name: 'Fixture', company_email: 'account.fixture@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.route(`${baseUrl}/auth/logout`, async route => {
        logouts++;
        await pending;
        await route.fulfill({ status: 204 });
      });
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      const trigger = page.locator('[data-ui-identity][data-ui-auth="signed-in"]');
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
      const signout = dialog.getByRole('button', { name: 'Sign out', exact: true });
      await signout.focus();
      await signout.click({ clickCount: 2 });
      const busy = dialog.getByRole('button', { name: 'Signing out…', exact: true });
      await busy.waitFor();
      expect(await busy.isDisabled()).toBe(true);
      await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
      for (const key of ['Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        expect(await dialog.evaluate(element => element.contains(document.activeElement)), `pending logout ${key}`).toBe(true);
      }
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      await trigger.click();
      await busy.waitFor();
      expect(await busy.isDisabled()).toBe(true);
      expect(logouts).toBe(1);
      release();
      await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
      expect(logouts).toBe(1);
      expect(await page.locator('[data-ui-shell]').count()).toBe(0);
    } finally { release(); await page.close(); }
  });

  it('retries missing account identity through whoami without blocking sign out', async () => {
    const page = await newPage();
    let reads = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    try {
      await page.route(`${baseUrl}/auth/whoami`, async route => {
        reads++;
        if (reads > 1) await pending;
        return route.fulfill({ status: 200, json: { person_id: assetId(99), roles: [10, 40], csrf_token: 'e'.repeat(43),
          ...(reads > 1 ? { first_name: 'Recovered', last_name: null, company_email: 'recovered@example.test', roles: [10, 40, 50] } : {}) } });
      });
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      const trigger = page.locator('[data-ui-identity][data-ui-auth="signed-in"]');
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
      await dialog.getByText('Account details did not load.', { exact: true }).waitFor();
      expect(await dialog.getByRole('button', { name: 'Sign out', exact: true }).isEnabled()).toBe(true);
      expect(await dialog.getByText('Finance', { exact: true }).isVisible()).toBe(true);
      await dialog.getByRole('button', { name: 'Retry', exact: true }).focus();
      await page.keyboard.press('Enter');
      await dialog.getByText('Loading account details…', { exact: true }).waitFor();
      expect(await dialog.getByRole('button', { name: 'Retry', exact: true }).count()).toBe(0);
      await expect.poll(() => dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await expect.poll(() => trigger.evaluate(element => element === document.activeElement)).toBe(true);
      await trigger.click();
      await dialog.getByText('Loading account details…', { exact: true }).waitFor();
      const signout = dialog.getByRole('button', { name: 'Sign out', exact: true });
      await expect.poll(() => dialog.getByRole('button', { name: 'Close', exact: true })
        .evaluate(element => element === document.activeElement)).toBe(true);
      await signout.focus();
      release();
      await dialog.getByText('Recovered', { exact: true }).waitFor();
      expect(await dialog.getByText('recovered@example.test', { exact: true }).isVisible()).toBe(true);
      expect(await dialog.getByText('Security', { exact: true }).isVisible()).toBe(true);
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      expect(await signout.evaluate(element => element === document.activeElement)).toBe(true);
      expect(reads).toBe(2);
      expect(await page.locator('[data-ui-s44]').count()).toBe(1);
    } finally { release(); await page.close(); }
  });

  it.each(['person_id', 'csrf_token'] as const)('clears protected views when account Retry changes %s', async changedField => {
    const page = await newPage();
    let reads = 0;
    try {
      await page.route(`${baseUrl}/auth/whoami`, route => {
        reads++;
        return route.fulfill({ status: 200, json: { person_id: assetId(99), roles: [10], csrf_token: 'f'.repeat(43),
          ...(reads > 1 ? { first_name: 'Changed Account', last_name: null, company_email: 'changed@example.test',
            [changedField]: changedField === 'person_id' ? assetId(98) : 'g'.repeat(43) } : {}) } });
      });
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.route(`${baseUrl}/api/assets?*`, route => route.fulfill({ status: 200,
        json: { rows: [assetFixture(1)], next_cursor: null } }));
      await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
      expect(await page.locator('[data-ui-s44]').count()).toBe(1);
      await page.locator('[data-ui-nav-item="register"]').click();
      await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
      await page.locator('[data-ui-identity][data-ui-auth="signed-in"]').click();
      await page.getByRole('dialog', { name: 'Your account', exact: true })
        .getByRole('button', { name: 'Retry', exact: true }).click();
      await page.getByText('Your session changed. Please sign in again.', { exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement?.matches('.itam-login__cta'));
      expect(await page.locator('[data-ui-shell], [data-ui-s44], [data-ui-s8], [data-ui-s9], [data-ui-s10]').count()).toBe(0);
      expect(await page.getByText('TEST-TAG-1', { exact: true }).count()).toBe(0);
      expect(reads).toBe(2);
    } finally { await page.close(); }
  });

  describe('intake register checks', () => {
    async function intakePage(width = 1440, role = 10) {
      const page = await newPage({ viewport: { width, height: 1000 } });
      const mutations: string[] = [];
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (path.startsWith('/api/') && !['GET', 'HEAD'].includes(request.method())) mutations.push(`${request.method()} ${path}`);
      });
      await page.route(`${baseUrl}/auth/whoami`, route => route.fulfill({ status: 200,
        json: { person_id: assetId(99), roles: [role], csrf_token: 'h'.repeat(43),
          first_name: 'Intake Fixture', last_name: null, company_email: 'intake@example.test' } }));
      await page.route(`${baseUrl}/api/queues/s8`, route => route.fulfill({ status: 200, json: [] }));
      await page.route(`${baseUrl}/api/assets?*`, route => route.fulfill({ status: 200,
        json: { rows: [assetFixture(1)], next_cursor: null } }));
      return { page, mutations };
    }

    async function navigate(page: Page, destination: 'intake-and-capture' | 'register') {
      const mobile = page.viewportSize()!.width <= 720;
      if (mobile) {
        await page.locator('[data-ui-mobile-toggle]').focus();
        await page.keyboard.press('Enter');
        await page.locator('[data-ui-mobile-dialog]').waitFor();
      }
      const entry = page.locator(`[data-ui-${mobile ? 'mobile' : 'nav'}-item="${destination}"]`);
      await entry.focus();
      await page.keyboard.press('Enter');
      if (mobile) await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' });
    }

    it.each([375, 1440])('checks an entered serial at %ipx, opens its detail and preserves only input on return', async width => {
      const { page, mutations } = await intakePage(width);
      const scans: string[] = []; const details: string[] = [];
      const rawSerial = ' test - serial / 1 ';
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          scans.push(new URL(route.request().url()).pathname);
          return route.fulfill({ status: 200, json: assetFixture(1) });
        });
        await page.route(`${baseUrl}/api/assets/${assetId(1)}`, route => {
          details.push(new URL(route.request().url()).pathname);
          return route.fulfill({ status: 200, json: assetFixture(1) });
        });
        await page.route(`${baseUrl}/api/assets/${assetId(1)}/movements`, route => route.fulfill({ status: 200, json: { asset_id: assetId(1), movements: [] } }));
        await page.route(`${baseUrl}/api/assets/${assetId(1)}/history`, route => route.fulfill({ status: 200, json: [] }));
        await page.route(`${baseUrl}/api/assets/${assetId(1)}/coverage`, route => route.fulfill({ status: 200,
          json: { in_coverage_today: false, coverages: [] } }));
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        const serial = page.getByLabel('Serial number', { exact: true });
        await serial.waitFor();
        await expect.poll(() => serial.evaluate(element => element === document.activeElement)).toBe(true);
        expect(await page.getByRole('button', { name: 'Check register', exact: true }).isVisible()).toBe(true);
        await serial.pressSequentially(rawSerial);
        expect(scans).toEqual([]);
        expect(await serial.evaluate(element => element === document.activeElement)).toBe(true);
        await serial.press('Enter');
        await page.getByText('Matching register record', { exact: true }).waitFor();
        expect(scans).toEqual(['/api/assets/by-serial/TESTSERIAL1']);
        expect(await page.locator('body').innerText()).toContain('TEST-TAG-1');
        expect(await page.locator('body').innerText()).toContain('Test laptop 1');
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
        await page.getByRole('button', { name: 'Open asset detail', exact: true }).click();
        await page.locator('[data-ui-s10]').waitFor();
        await expect.poll(() => page.locator('[data-ui-s10]').innerText()).toContain('TEST-SERIAL-1');
        expect(details).toEqual([`/api/assets/${assetId(1)}`]);
        expect(await serial.count()).toBe(0);
        await page.getByRole('button', { name: 'Back to register', exact: true }).click();
        await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
        expect(await page.locator('[data-ui-s10]').count()).toBe(0);
        await navigate(page, 'intake-and-capture');
        await serial.waitFor();
        expect(await serial.inputValue()).toBe(rawSerial);
        expect(await page.getByText('Matching register record', { exact: true }).isVisible()).toBe(false);
        expect(scans).toHaveLength(1);
        await serial.press('Enter');
        await page.getByText('Matching register record', { exact: true }).waitFor();
        expect(scans).toEqual(Array(2).fill('/api/assets/by-serial/TESTSERIAL1'));
        await page.getByRole('button', { name: 'Back to register', exact: true }).click();
        await page.locator('[data-ui-s9]').waitFor();
        expect(await serial.count()).toBe(0);
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);

    it('keeps account Close focused when intake Back queues focus before the dialog opens', async () => {
      const { page, mutations } = await intakePage(1440);
      try {
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        await page.getByLabel('Serial number', { exact: true }).waitFor();
        const deferred = await page.getByRole('button', { name: 'Back to register', exact: true }).evaluateHandle(element => {
          const identity = document.querySelector<HTMLButtonElement>('[data-ui-identity][data-ui-auth="signed-in"]');
          if (!identity?.getClientRects().length) throw new Error('Visible desktop account trigger required');
          const frames: FrameRequestCallback[] = [];
          const schedule = window.requestAnimationFrame.bind(window);
          // Release Back's queued frame after the modal's normal entry focus lands.
          window.requestAnimationFrame = callback => { frames.push(callback); return 0; };
          try { (element as HTMLButtonElement).click(); }
          finally { window.requestAnimationFrame = schedule; }
          identity.click();
          return { queued: frames.length, release: () => new Promise<boolean>(resolve => schedule(time => {
            for (const frame of frames) frame(time);
            resolve(document.activeElement?.matches('[data-ui-account-dialog] [data-ui-account-close]') === true);
          })) };
        });
        expect(await deferred.evaluate(state => state.queued)).toBeGreaterThan(0);
        const dialog = page.getByRole('dialog', { name: 'Your account', exact: true });
        await dialog.waitFor();
        const close = dialog.getByRole('button', { name: 'Close', exact: true });
        await expect.poll(() => close.evaluate(element => element === document.activeElement)).toBe(true);
        expect(await dialog.getAttribute('aria-modal')).toBe('true');
        expect(await deferred.evaluate(state => state.release())).toBe(true);
        expect(await dialog.isVisible()).toBe(true);
        expect(await close.evaluate(element => element === document.activeElement)).toBe(true);
        expect(await page.locator('[data-ui-s9]').isVisible()).toBe(true);
        expect(await page.getByLabel('Serial number', { exact: true }).count()).toBe(0);
        expect(mutations).toEqual([]);
        await deferred.dispose();
      } finally { await page.close(); }
    }, 30_000);

    it('rejects invalid serials locally and keeps missing records distinct from a retryable failure', async () => {
      const { page, mutations } = await intakePage();
      const scans: string[] = []; let retries = 0;
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          const serial = new URL(route.request().url()).pathname.split('/').at(-1)!;
          scans.push(serial);
          if (serial === 'NOTFOUND') return route.fulfill({ status: 404, json: { error: 'not_found' } });
          retries++;
          return retries === 1 ? route.fulfill({ status: 501, json: { error: 'NEEDS_LIVE_WIRE' } })
            : route.fulfill({ status: 200, json: { ...assetFixture(2), serial_number: 'RETRY' } });
        });
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        const serial = page.getByLabel('Serial number', { exact: true });
        for (const invalid of ['', ' -- /._ ', 'A'.repeat(101)]) {
          await serial.fill(invalid);
          await page.getByRole('button', { name: 'Check register', exact: true }).click();
          await page.getByText('Enter a valid serial with up to 100 letters or numbers.', { exact: true }).waitFor();
          expect(scans).toEqual([]);
        }
        await serial.fill('not-found');
        await serial.press('Enter');
        await page.getByText('No matching register record', { exact: true }).waitFor();
        expect(await page.getByRole('button', { name: 'Open asset detail', exact: true }).isVisible()).toBe(false);
        await serial.fill('re-try');
        await serial.press('Enter');
        await page.getByText('The register could not be checked.', { exact: true }).waitFor();
        expect(await page.getByText('No matching register record', { exact: true }).isVisible()).toBe(false);
        const retry = page.getByRole('button', { name: 'Retry', exact: true });
        await retry.focus();
        await page.keyboard.press('Enter');
        await page.getByText('Matching register record', { exact: true }).waitFor();
        expect(await page.locator('body').innerText()).toContain('TEST-TAG-2');
        expect(await serial.inputValue()).toBe('re-try');
        expect(scans).toEqual(['NOTFOUND', 'RETRY', 'RETRY']);
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);

    it.each([200, 401])('ignores a cancelled HTTP %i scan after input changes and suppresses repeated Enter', async lateStatus => {
      const { page, mutations } = await intakePage();
      const scans: string[] = []; let oldRoute: Route | undefined;
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          const serial = new URL(route.request().url()).pathname.split('/').at(-1)!;
          scans.push(serial);
          if (serial === 'TESTSERIAL1') { oldRoute = route; return; }
          return route.fulfill({ status: 200, json: assetFixture(2) });
        });
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        const serial = page.getByLabel('Serial number', { exact: true });
        await serial.fill('test-serial-1');
        await serial.press('Enter');
        await page.getByText('Checking the asset register…', { exact: true }).waitFor();
        await expect.poll(() => scans.length).toBe(1);
        await serial.press('Enter');
        await serial.press('Enter');
        expect(scans).toEqual(['TESTSERIAL1']);
        await serial.fill('test-serial-2');
        expect(await page.getByText('Checking the asset register…', { exact: true }).isVisible()).toBe(false);
        expect(await page.getByText('Matching register record', { exact: true }).isVisible()).toBe(false);
        expect(scans).toEqual(['TESTSERIAL1']);
        await serial.press('Enter');
        await page.getByText('Matching register record', { exact: true }).waitFor();
        expect(await page.locator('body').innerText()).toContain('TEST-TAG-2');
        await oldRoute!.fulfill({ status: lateStatus, json: lateStatus === 401 ? { error: 'unauthenticated' } : assetFixture(1) });
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        expect(await page.locator('[data-ui-shell]').isVisible()).toBe(true);
        expect(await serial.inputValue()).toBe('test-serial-2');
        expect(await page.locator('body').innerText()).toContain('TEST-TAG-2');
        expect(await page.locator('body').innerText()).not.toContain('TEST-TAG-1');
        expect(await page.getByRole('button', { name: 'Continue with Google', exact: true }).isVisible()).toBe(false);
        expect(scans).toEqual(['TESTSERIAL1', 'TESTSERIAL2']);
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);

    it('checks the latest value when input and form submission occur in one browser task', async () => {
      const { page, mutations } = await intakePage();
      const scans: string[] = [];
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          const serial = new URL(route.request().url()).pathname.split('/').at(-1)!;
          scans.push(serial);
          return route.fulfill({ status: 200, json: assetFixture(serial === 'TESTSERIAL2' ? 2 : 1) });
        });
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        const serial = page.getByLabel('Serial number', { exact: true });
        await serial.fill('test-serial-1');
        expect(scans).toEqual([]);
        await serial.evaluate(element => {
          const input = element as HTMLInputElement;
          const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
          if (!setValue || !input.form) throw new Error('Serial input must belong to a real form');
          setValue.call(input, 'test-serial-2');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.form.requestSubmit();
        });
        await page.getByText('Matching register record', { exact: true }).waitFor();
        expect(scans).toEqual(['TESTSERIAL2']);
        expect(await serial.inputValue()).toBe('test-serial-2');
        expect(await page.locator('body').innerText()).toContain('TEST-TAG-2');
        expect(await page.locator('body').innerText()).not.toContain('TEST-TAG-1');
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);

    it('clears intake and returns to sign-in on a current scan 401', async () => {
      const { page, mutations } = await intakePage();
      const scans: string[] = [];
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          scans.push(new URL(route.request().url()).pathname);
          return route.fulfill({ status: 401, json: { error: 'unauthenticated' } });
        });
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        await navigate(page, 'intake-and-capture');
        const serial = page.getByLabel('Serial number', { exact: true });
        await serial.fill('test-serial-1');
        await serial.press('Enter');
        await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
        await page.waitForFunction(() => document.activeElement?.matches('.itam-login__cta'));
        expect(await serial.count()).toBe(0);
        expect(await page.locator('[data-ui-shell], [data-ui-s9], [data-ui-s10]').count()).toBe(0);
        expect(scans).toEqual(['/api/assets/by-serial/TESTSERIAL1']);
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);

    it('keeps intake out of Security navigation on desktop and mobile while retaining Register', async () => {
      const { page, mutations } = await intakePage(1440, 50);
      const scans: string[] = [];
      try {
        await page.route(`${baseUrl}/api/assets/by-serial/*`, route => {
          scans.push(route.request().url());
          return route.fulfill({ status: 404, json: { error: 'not_found' } });
        });
        await page.goto(baseUrl, { waitUntil: 'networkidle' });
        expect(await page.locator('[data-ui-nav-item="intake-and-capture"]').count()).toBe(0);
        expect(await page.locator('[data-ui-nav-item="register"]').isVisible()).toBe(true);
        await page.setViewportSize({ width: 375, height: 1000 });
        await page.locator('[data-ui-mobile-toggle]').click();
        await page.locator('[data-ui-mobile-dialog]').waitFor();
        expect(await page.locator('[data-ui-mobile-item="intake-and-capture"]').count()).toBe(0);
        expect(await page.locator('[data-ui-mobile-item="register"]').isVisible()).toBe(true);
        await expect.poll(() => page.locator('[data-ui-mobile-dialog]')
          .evaluate(element => element.contains(document.activeElement))).toBe(true);
        await page.keyboard.press('Escape');
        await page.locator('[data-ui-mobile-dialog]').waitFor({ state: 'detached' });
        await navigate(page, 'register');
        await page.getByRole('button', { name: 'Test laptop 1', exact: true }).waitFor();
        expect(await page.getByLabel('Serial number', { exact: true }).count()).toBe(0);
        expect(scans).toEqual([]);
        expect(mutations).toEqual([]);
      } finally { await page.close(); }
    }, 30_000);
  });
});
