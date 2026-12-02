import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';
import { parseRepairCost, parseWarrantyCheck } from '../../services/warranty-repair.js';

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = '2026-09-21T10:00:00.000Z';
const repair = { repair_event_id: id(1), asset_id: id(2), event_at: at, vendor_name: 'Synthetic Repairs', description: 'Synthetic hinge fault', sent_by_person_id: 'it', asset_tag: null, serial_number: 'SYNTHETIC1', model: 'Synthetic laptop' };
const clock = { coverage_id: id(9), coverage_type_code: 10, provider_name: 'Synthetic manufacturer', starts_on: null, coverage_until: '2027-09-21', in_force: true };
const check = (n: number, override: string | null) => ({ check_id: id(n), asset_id: id(2), repair_event_id: id(1), checked_at: at, verdict_code: 5910, coverage_in_force_codes: [10], actor_person_id: 'it',
  override_reason: override, override_actor_person_id: override && 'it', audit_event_id: id(4) });
const cost = { record_id: id(5), asset_id: id(2), repair_event_id: id(1), check_id: id(11), vendor_name: 'Synthetic Repairs', cost_paise: 125050, currency: 'INR', evidence_document_id: id(7),
  evidence_sha256: 'a'.repeat(64), actor_person_id: 'it', service_event_id: id(6), audit_event_id: id(8), recorded_at: at };
const evidence = { document_id: id(7), document_type_code: 60, document_type_alias: 'Receipt proof', vendor_name: 'Synthetic Repairs', invoice_number: null, invoice_date: null, vendor_gstin: null,
  is_financial: false, financial: null, recorded_at: at, uploaded_by_person_id: 'it', tags: [{ entity_type_code: 10, entity_type_alias: 'Asset', entity_id: id(2) }],
  blob: { file_name: 'receipt.png', content_type: 'image/png', byte_length: 68, sha256: 'a'.repeat(64), audit_event_id: id(8) } };

describe.skipIf(!existsSync(chrome) || !existsSync(resolve('web/dist/index.html')))('built repairs and warranty', () => {
  let app: FastifyInstance, browser: Browser, base: string;
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard()); registerStaticSite(app);
    await app.listen({ host: '127.0.0.1', port: 0 }); const a = app.server.address(); base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`;
    browser = await chromium.launch({ executablePath: chrome });
  }, 60000);
  afterAll(async () => { await browser?.close(); await app?.close(); });
  const enter = async (page: Awaited<ReturnType<Browser['newPage']>>, width: number, roles: number[]) => {
    await page.route(`${base}/auth/whoami`, r => r.fulfill({ json: { person_id: 'it', roles, csrf_token: 's'.repeat(43), first_name: 'Synthetic', last_name: 'Person', company_email: 'person@example.test' } }));
    await page.route(`${base}/api/requests`, r => r.fulfill({ json: { requests: [] } }));
    await page.route(`${base}/api/custody/assets?*`, r => r.fulfill({ json: { rows: [], next_cursor: null } }));
    await page.goto(base, { waitUntil: 'networkidle' }); if (width <= 720) await page.locator('[data-ui-mobile-toggle]').click();
    await page.locator(`[data-ui-${width <= 720 ? 'mobile' : 'nav'}-item="returns-and-disposal"]`).click();
    await page.getByRole('button', { name: 'Choose an asset', exact: true }).waitFor(); // positive control: the custody list actions rendered
  };

  it.each([375, 1440])('IT is refused a paid cost on a covered asset until an override check, then records it with evidence at %i', async width => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } }); page.setDefaultTimeout(8000);
    const checks: ReturnType<typeof check>[] = [], costs: (typeof cost)[] = [], posted: { checks: string[]; costs: string[] } = { checks: [], costs: [] };
    const detail = () => ({ ...repair, derived_verdict_code: 5910, coverage_today: [clock], checks, costs });
    try {
      await page.route(`${base}/api/repairs?*`, r => r.fulfill({ json: { repairs: [{ ...repair, latest_verdict_code: checks[0]?.verdict_code ?? null, latest_overridden: checks[0] ? !!checks[0].override_reason : null,
        cost_count: costs.length, cost_total_paise: costs.reduce((sum, row) => sum + row.cost_paise, 0) }], next_before: null } }));
      await page.route(`${base}/api/repairs/${id(1)}`, r => r.fulfill({ json: detail() }));
      await page.route(`${base}/api/documents?*`, r => r.fulfill({ json: { rows: [evidence], next_cursor: null } }));
      await page.route(`${base}/api/warranty-checks`, r => { posted.checks.push(r.request().postData() ?? ''); const made = check(10 + posted.checks.length, JSON.parse(posted.checks.at(-1)!).override_reason); checks.unshift(made); return r.fulfill({ json: made }); });
      await page.route(`${base}/api/repairs/${id(1)}/costs`, r => { posted.costs.push(r.request().postData() ?? ''); costs.push(cost); return r.fulfill({ json: detail() }); });
      await enter(page, width, [10]);
      await page.getByRole('button', { name: 'Repairs and warranty', exact: true }).click();
      await page.getByText('No warranty check yet', { exact: true }).waitFor();
      await page.getByRole('button', { name: /Open repair/ }).click();
      await page.getByText('Record a warranty check for this repair first. No cost is recorded without one.').waitFor();
      expect(await page.getByRole('button', { name: 'Choose cost evidence', exact: true }).isDisabled()).toBe(true);
      // A plain check: the server derives Covered. No verdict field exists to type.
      await page.getByRole('button', { name: 'Record warranty check', exact: true }).click();
      expect(await page.locator('#app-s44-f-verdict_code,#app-s44-f-verdict').count()).toBe(0);
      await page.getByRole('button', { name: 'Record warranty check', exact: true }).click();
      await page.getByText('Warranty check recorded: Covered. No payment was approved or made.').waitFor();
      await page.getByRole('button', { name: 'Choose cost evidence', exact: true }).click();
      await page.getByRole('button', { name: /Open document/ }).click(); await page.getByRole('button', { name: 'Use document', exact: true }).click();
      await page.locator('#app-s44-f-cost_rupees').fill('1250.50');
      await page.getByRole('button', { name: 'Record repair cost', exact: true }).click();
      await page.getByText(/A paid repair on a covered asset needs a warranty check with a human override/).waitFor();
      expect(posted.costs).toHaveLength(0);
      // The override check, with its reason; then the same cost goes through.
      await page.getByRole('button', { name: /^Back/ }).first().click();
      await page.getByRole('button', { name: 'Record warranty check', exact: true }).click();
      await page.locator('#app-s44-f-override').check(); await page.locator('#app-s44-f-override_reason').fill('Vendor declined the claim: liquid damage');
      await page.getByRole('button', { name: 'Record warranty check', exact: true }).click();
      await page.getByText('Warranty check recorded: Covered · human override. No payment was approved or made.').waitFor();
      await page.getByRole('button', { name: 'Choose cost evidence', exact: true }).click();
      await page.getByRole('button', { name: /Open document/ }).click(); await page.getByRole('button', { name: 'Use document', exact: true }).click();
      await page.locator('#app-s44-f-cost_rupees').fill('1250.50');
      await page.getByRole('button', { name: 'Record repair cost', exact: true }).click();
      await page.getByText("Repair cost recorded in this asset's service history with its evidence. No payment was approved or made.").waitFor();
      expect(posted.checks.map(body => parseWarrantyCheck(JSON.parse(body)).override_reason)).toEqual([null, 'Vendor declined the claim: liquid damage']);
      expect(parseRepairCost(JSON.parse(posted.costs[0]!))).toMatchObject({ vendor_name: 'Synthetic Repairs', cost_paise: 125050, evidence_document_id: id(7) });
      expect(await page.getByText('₹1,250.50 · Synthetic Repairs', { exact: true }).count()).toBe(1);
      expect(await page.getByRole('button', { name: /approve|pay\b|authori/i }).count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    } finally { await page.close(); }
  }, 40000);

  it('a register reader without IT role 10 is never offered Repairs and warranty', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); page.setDefaultTimeout(8000);
    try { await enter(page, 1440, [50]); expect(await page.getByRole('button', { name: 'Repairs and warranty', exact: true }).count()).toBe(0); }
    finally { await page.close(); }
  }, 30000);
});
