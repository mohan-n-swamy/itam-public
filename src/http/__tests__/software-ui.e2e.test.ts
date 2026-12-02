// Composed createApp and built SessionRoot; software HTTP payloads are synthetic.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const runnable = existsSync(chrome) && existsSync(resolve('web/dist/index.html'));
const at = '2026-09-01T00:00:00Z';
const product = { product_id: 'editor', product_name: 'Synthetic Editor', vendor_id: 'vendor', vendor_name: 'Synthetic vendor',
  state_code: 1240, admin_api_capability: 'none', expected_event_id: 'event', pool: null, term: null, seats: [] };
const pageOf = (items: unknown[]) => ({ items, next_cursor: null, computed_at: at, notes: [] });

describe.skipIf(!runnable)('built software shell integration', () => {
  let app: FastifyInstance; let browser: Browser; let base: string;
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard());
    expect(registerStaticSite(app)).toBe(true);
    await app.listen({ host: '127.0.0.1', port: 0 }); const address = app.server.address();
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
    browser = await chromium.launch({ executablePath: chrome });
  }, 60_000);
  afterAll(async () => { await browser?.close(); await app?.close(); });

  it.each([375, 1440])('opens products, pools and seat details through shell at %ipx', async width => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    try {
      await page.route(`${base}/auth/whoami`, r => r.fulfill({ json: { person_id: 'person', roles: [10], csrf_token: 's'.repeat(43),
        first_name: 'Synthetic', last_name: 'IT', company_email: 'synthetic@example.test' } }));
      await page.route(`${base}/api/requests`, r => r.fulfill({ json: { requests: [] } }));
      await page.route(`${base}/api/software/products?*`, r => r.fulfill({ json: pageOf([product]) }));
      await page.route(`${base}/api/software/products/editor`, r => r.fulfill({ json: product }));
      await page.route(`${base}/api/software/pools?*`, r => r.fulfill({ json: pageOf([{ product_id: 'editor', product_name: 'Synthetic Editor',
        seats_owned: 3, seats_assigned: 1, seats_free: 2, computed_at: at }]) }));
      await page.route(`${base}/api/software/seats?*`, r => r.fulfill({ json: pageOf([{ product_id: 'editor', product_name: 'Synthetic Editor',
        person_id: 'holder', vendor_seat_external_id: 'observed-seat', assigned_at: at, assignment_source_code: 20, seat_state_code: 1320 }]) }));
      const navigate = async (id: string) => {
        if (width <= 720) await page.locator('[data-ui-mobile-toggle]').click();
        await page.locator(`[data-ui-${width <= 720 ? 'mobile' : 'nav'}-item="${id}"]`).click();
      };
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await navigate('products');
      await page.getByRole('heading', { name: 'Software product register and onboarding', exact: true }).waitFor();
      await page.getByRole('button', { name: /^Open product Synthetic Editor/ }).click();
      await page.getByRole('button', { name: 'Manual seat entry (no admin API)', exact: true }).waitFor();
      await navigate('licence-pools');
      await page.getByRole('heading', { name: 'Licence pools and seats', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Seats', exact: true }).click();
      await page.getByRole('button', { name: /^Open seat Synthetic Editor/ }).click();
      await page.getByText('observed-seat', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Open product', exact: true }).click();
      await page.getByRole('button', { name: 'Manual seat entry (no admin API)', exact: true }).waitFor();
      await navigate('onboarding');
      await page.getByRole('heading', { name: 'Software product register and onboarding', exact: true }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    } finally { await page.close(); }
  }, 30_000);
});
