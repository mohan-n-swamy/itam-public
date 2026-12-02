import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';
import { parseFaultCapture, parseFaultTicketLink } from '../../services/fault-report.js';

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = '2026-09-19T10:00:00.000Z', none = { external_submission_available: false, classification_available: false },
  withheld = { ...none, loaner_view_available: false, asset_custody: null, linked_loans: [], swap_back_due: false, loaner_pool_in_reporter_city: null },
  offered = { ...none, loaner_view_available: true, asset_custody: { state_code: 120, state_alias: 'Issued', movement_at: at }, linked_loans: [], swap_back_due: false, loaner_pool_in_reporter_city: 2 };
const report = { report_id: id(1), asset_id: id(2), reporter_person_id: 'ORG-TEXT-EMPLOYEE-007', description: 'Synthetic keyboard fault', service_event_id: id(3), audit_event_id: id(4), recorded_at: at,
  asset_snapshot: { asset_id: id(2), asset_tag: null, serial_number: 'SYNTHETIC1', model: 'Synthetic laptop', ram: '8 GB' } };
const evidence = { document_id: id(7), document_type_code: 40, document_type_alias: 'Evidence', vendor_name: 'Synthetic support source', invoice_number: null, invoice_date: null, vendor_gstin: null,
  is_financial: false, financial: null, recorded_at: at, uploaded_by_person_id: 'it', tags: [{ entity_type_code: 80, entity_type_alias: 'Fault report', entity_id: id(1) }],
  blob: { file_name: 'proof.png', content_type: 'image/png', byte_length: 68, sha256: 'a'.repeat(64), audit_event_id: id(8) } };

describe.skipIf(!existsSync(chrome) || !existsSync(resolve('web/dist/index.html')))('built fault reporting', () => {
  let app: FastifyInstance, browser: Browser, base: string;
  beforeAll(async () => {
    app = createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'), needsLiveWireAuthGuard()); registerStaticSite(app);
    await app.listen({ host: '127.0.0.1', port: 0 }); const a = app.server.address(); base = `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`;
    browser = await chromium.launch({ executablePath: chrome });
  }, 60000);
  afterAll(async () => { await browser?.close(); await app?.close(); });
  const enter = async (page: Awaited<ReturnType<Browser['newPage']>>, width: number, roles: number[], item: string, email = 'person@example.test') => {
    await page.route(`${base}/auth/whoami`, r => r.fulfill({ json: { person_id: roles.length ? 'it' : report.reporter_person_id, roles, csrf_token: 's'.repeat(43), first_name: 'Synthetic', last_name: 'Person', company_email: email } }));
    await page.route(`${base}/api/requests`, r => r.fulfill({ json: { requests: [] } }));
    await page.goto(base, { waitUntil: 'networkidle' }); if (width <= 720) await page.locator('[data-ui-mobile-toggle]').click();
    return page.locator(`[data-ui-${width <= 720 ? 'mobile' : 'nav'}-item="${item}"]`);
  };

  it.each([375, 1440])('employee reports a fault on an assigned device and retries the same attempt at %i', async width => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } }); page.setDefaultTimeout(8000); const bodies: string[] = []; let saved = false;
    try {
      await page.route(`${base}/api/faults?*`, r => { expect(new URL(r.request().url()).searchParams.get('own')).toBe('true'); return r.fulfill({ json: { reports: saved ? [report] : [], next_before: null, ...none } }); });
      await page.route(`${base}/api/faults/assets`, r => r.fulfill({ json: { assets: [{ asset_id: id(2), asset_tag: null, serial_number: 'SYNTHETIC1', asset_class_code: 10, model: 'Synthetic laptop' }] } }));
      await page.route(`${base}/api/faults`, r => { bodies.push(r.request().postData() ?? ''); if (bodies.length === 1) return r.fulfill({ status: 502, json: { error: 'upstream' } }); saved = true; return r.fulfill({ json: { ...report, external_references: [], ...withheld } }); });
      const item = await enter(page, width, [], 'report-a-fault'); expect(await page.locator('[data-ui-nav-item="fault-reports"],[data-ui-mobile-item="fault-reports"]').count()).toBe(0); await item.click();
      await page.getByText('You have not reported a fault on this page of results.').waitFor();
      await page.getByRole('button', { name: 'Report a new fault', exact: true }).click();
      await expect.poll(() => page.locator('#app-s44-f-asset_id').inputValue()).toBe(id(2));
      await page.locator('#app-s44-f-description').fill('Synthetic keyboard fault');
      await page.getByRole('button', { name: 'Record fault report', exact: true }).click();
      await page.getByRole('button', { name: 'Retry the same attempt', exact: true }).click();
      await page.getByText('Fault recorded against your device. It was not sent to the IT ticket system; IT reads it here.').waitFor();
      expect(bodies).toHaveLength(2); expect(bodies[1]).toBe(bodies[0]);
      expect(parseFaultCapture(JSON.parse(bodies[0]!))).toMatchObject({ asset_id: id(2), description: 'Synthetic keyboard fault' });
      expect(await page.getByText('Unavailable — no classification source is connected.', { exact: true }).count()).toBe(1);
      expect(await page.getByRole('button', { name: /ticket evidence|classif|close|resolve/i }).count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    } finally { await page.close(); }
  }, 30000);

  it.each([375, 1440])('operator reads all reports and links an evidenced external ticket at %i', async width => {
    const page = await browser.newPage({ viewport: { width, height: 1000 } }); page.setDefaultTimeout(8000); let linked: string | null = null;
    try {
      await page.route(`${base}/api/faults?*`, r => { expect(new URL(r.request().url()).searchParams.has('own')).toBe(false); return r.fulfill({ json: { reports: [report], next_before: null, ...none } }); });
      await page.route(`${base}/api/faults/${id(1)}`, r => r.fulfill({ json: { ...report, external_references: [], ...offered } }));
      await page.route(`${base}/api/documents?*`, r => r.fulfill({ json: { rows: [evidence], next_cursor: null } }));
      await page.route(`${base}/api/faults/${id(1)}/external-ticket`, r => { linked = r.request().postData(); return r.fulfill({ json: { ...report, ...offered, external_references: [{ link_id: id(5), service_event_id: id(6),
        actor_person_id: 'it', recorded_at: at, evidence_sha256: 'a'.repeat(64), source_system: 'osticket', source_base_url: 'https://tickets.example.invalid/support', ticket_no: '000045-A' }] } }); });
      await (await enter(page, width, [10], 'fault-reports')).click();
      await page.getByRole('button', { name: /Open fault report/ }).click(); await page.getByText('Synthetic keyboard fault', { exact: true }).waitFor();
      expect(await page.getByRole('button', { name: 'Issue a loaner for this fault', exact: true }).count()).toBe(1);
      expect(await page.getByText('2 pool units recorded', { exact: true }).count()).toBe(1);
      await page.getByRole('button', { name: 'Choose ticket evidence', exact: true }).click();
      await page.getByRole('button', { name: /Open document/ }).click(); await page.getByRole('button', { name: 'Use document', exact: true }).click();
      await page.locator('#app-s44-f-source_base_url').fill('https://tickets.example.invalid/support/'); await page.locator('#app-s44-f-ticket_no').fill('000045-A');
      await page.getByRole('button', { name: 'Record external ticket reference', exact: true }).click();
      await page.getByText('External ticket reference recorded with its evidence. No ticket was created, read or changed.').waitFor();
      expect(parseFaultTicketLink(JSON.parse(linked!))).toMatchObject({ ticket_no: '000045-A', evidence_document_id: id(7), source_base_url: 'https://tickets.example.invalid/support' });
      expect(await page.getByText('000045-A · https://tickets.example.invalid/support', { exact: true }).count()).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    } finally { await page.close(); }
  }, 30000);

  it('a named sysadmin operator reads reports but is never offered the evidence link the server refuses', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); page.setDefaultTimeout(8000);
    try {
      await page.route(`${base}/api/faults?*`, r => r.fulfill({ json: { reports: [report], next_before: null, ...none } }));
      await page.route(`${base}/api/faults/${id(1)}`, r => r.fulfill({ json: { ...report, external_references: [], ...withheld } }));
      await (await enter(page, 1440, [70], 'fault-reports', 'staff2@ops.example.org')).click();
      await page.getByRole('button', { name: /Open fault report/ }).click(); await page.getByText('Synthetic keyboard fault', { exact: true }).waitFor();
      expect(await page.getByRole('button', { name: 'Reload report', exact: true }).count()).toBe(1); // positive control: the detail actions rendered
      expect(await page.getByRole('button', { name: /ticket evidence/i }).count()).toBe(0);
    } finally { await page.close(); }
  }, 30000);
});
