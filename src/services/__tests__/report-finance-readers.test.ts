import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import type { Queryable } from '../../db/pool.js';
import { assertReportGrainSpecified, type ReportCode, type ReportQueryRequest } from '../report-engine.js';
import { readFinanceReport } from '../report-finance-readers.js';
import { DOMAIN_REPORTS, readDomainReport } from '../report-domain-readers.js';
import { REPORT_CATALOGUE, renderReportCsv } from '../report-portal.js';

const now = new Date('2026-09-20T06:00:00Z'), TODAY = '2026-09-20';
type Dimension = ReportQueryRequest['slice']['dimensions'][number];
const dimension = (name: Dimension['dimension'], value: string): Dimension => ({ saved_slice_id: 'inline', dimension: name, value });
function request(report_code: ReportCode, dimensions: Dimension[] = [], as_of = TODAY): ReportQueryRequest {
  return { report_code, requested_by_person_id: 'reader', as_of, require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true,
    prohibit_fleet_total: true, slice: { slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now }, dimensions } };
}
const DIGEST = createHash('sha256').update(JSON.stringify({ invoices: [], orders: [] })).digest('hex');
const MANIFEST = { manifest_id: 'm1', manifest_number: '3', publication_id: 'p1', source_digest: DIGEST, external_manifest_reference: 'Ledger extract', completeness_statement: 'Covers the fixture',
  exclusions: [], actor_person_id: 'finance-person', recorded_at: '2026-09-19T00:00:00.000Z' };
type World = { allowed?: boolean; manifest?: Record<string, unknown> | null; publication_id?: string; attributions?: unknown[]; lines?: unknown[]; assets?: unknown[];
  receipts?: Record<string, unknown>; tagged?: string[]; seen?: string[]; locations?: unknown[]; sites?: { location_id: string; name: string }[] };
/** Routes each statement of the owning readers by the table it reads. */
function tx(world: World): Queryable {
  const rows = (sql: string, params: unknown[]): unknown[] => {
    world.seen?.push(sql);
    if (sql.startsWith('SELECT 1 FROM itam.auth_role_member')) { expect(params).toEqual(['reader', [40, 60, 70]]); return world.allowed === false ? [] : [{}]; }
    if (sql.includes('FROM itam.finance_source_publication')) return [{ publication_id: world.publication_id ?? 'p1', categories: [{ category_code: 7, label: 'Laptops' }], locations: world.locations ?? [] }];
    if (sql.includes('FROM itam.asset_location WHERE name')) return (world.sites ?? []).filter(site => (params[0] as string[]).includes(site.name));
    if (sql.includes('FROM itam.finance_spend_manifest')) return world.manifest === null ? [] : [world.manifest ?? MANIFEST];
    if (sql.includes('FROM itam.document d LEFT JOIN itam.document_blob')) return [{ invoices: [], orders: [] }];
    if (sql.includes('FROM itam.finance_spend_attribution')) return world.attributions ?? [];
    if (sql.includes('FROM itam.budget_line')) return (world.lines ?? []).filter(row => !(params[0] as string[]).length || (params[0] as string[]).includes((row as { location: string }).location));
    if (sql.includes('FROM itam.asset a JOIN itam.asset_current_state')) return world.assets ?? [];
    if (sql.includes('FROM asset WHERE asset_id')) return [{ asset_id: params[0], asset_class_code: 10 }];
    if (sql.includes('FROM procurement_receipt')) { const r = world.receipts?.[String(params[0])]; return r ? [r] : []; }
    if (sql.includes('FROM document d')) return world.tagged?.includes(String(params[0])) ? [{ document_id: 'doc-tagged' }] : [];
    if (sql.includes('FROM movement')) return [{ in_service_at: '2026-08-01T05:00:00Z' }];
    throw new Error(`Unrouted statement: ${sql.slice(0, 80)}`);
  };
  return { query: async (sql: string, params: unknown[] = []) => { const out = rows(sql, params); return { rowCount: out.length, rows: out }; } } as Queryable;
}
const line = (id: string, location: string, budget: string, extra: Record<string, unknown> = {}) => ({ budget_line_id: id, fy: 2026, quarter: 2, category_code: 7, location, budget_paise: budget, currency: 'INR',
  loaded_by_actor_id: 'finance-person', valid_from: '2026-07-01T00:00:00.000000Z', ...extra });
const spend = (id: string, kind: 'invoice' | 'order', amount: string, extra: Record<string, unknown> = {}) => ({ external_record_id: id, invoice_document_id: kind === 'invoice' ? `doc-${id}` : null,
  order_id: kind === 'order' ? `order-${id}` : null, category_code: 7, location: 'Bengaluru', fy: 2026, quarter: 2, amount_paise: amount, currency: 'INR',
  vendor_name: kind === 'invoice' ? 'Acme Supplies' : null, invoice_number: kind === 'invoice' ? `INV-${id}` : null, invoice_date: kind === 'invoice' ? '2026-08-10' : null, ...extra });
type Out = Awaited<ReturnType<typeof readFinanceReport>>;
const money = (out: Out) => out.result.figures.map(f => [...(JSON.parse(f.key) as string[]), f.amount_paise === undefined ? `${f.metric?.value}${f.metric?.unit}` : `${f.amount_paise} ${f.currency}`]);
const markers = (out: Out) => out.result.omissions.map(o => o.marker);

describe('money report readers R10, R11 and R16', () => {
  it('are computable domain reports; the reports still blocked each name their missing Finance input', () => {
    for (const code of ['R10', 'R11', 'R16']) {
      expect(DOMAIN_REPORTS.has(code)).toBe(true);
      expect(REPORT_CATALOGUE.find(e => e.report_code === code)).toMatchObject({ availability: 'computable', omission_reason: null });
    }
    expect(() => assertReportGrainSpecified('R16')).not.toThrow();
    expect(() => assertReportGrainSpecified('R14')).not.toThrow(); // R14's replacement wave is read live (report-replacement-wave.test.ts)
    const reason = (code: string) => REPORT_CATALOGUE.find(e => e.report_code === code)?.omission_reason ?? '';
    const named: Record<string, RegExp> = { R5: /recurring-cost record/, R6: /depreciation method and life years/, R7: /cost centre as at their own period/, R8: /per-asset run cost/,
      R9: /cost per seat/, R28: /rental contracts read/ };
    for (const [code, pattern] of Object.entries(named)) { expect(reason(code)).toMatch(/The missing input is/); expect(reason(code)).toMatch(pattern); }
    const reasons = Object.keys(named).map(reason); expect(new Set(reasons).size).toBe(reasons.length);
  });

  it('refuses a reader outside Finance, Leadership and Sysadmin, after a positive control', async () => {
    const world = { lines: [line('l1', 'Bengaluru', '1000')] };
    expect((await readFinanceReport(tx(world), request('R16'), now)).result.figures.length).toBeGreaterThan(0);
    for (const code of ['R10', 'R11', 'R16'] as const) await expect(readFinanceReport(tx({ ...world, allowed: false }), request(code), now)).rejects.toThrow('ReportSourceAccessRefusedError');
  });

  it('states an unsupported slice, a bad day and any as-at other than today without reading a source', async () => {
    const seen: string[] = [];
    expect(markers(await readFinanceReport(tx({ seen }), request('R16', [dimension('department', 'Ops')]), now))).toEqual(['slice:department']);
    expect(markers(await readFinanceReport(tx({ seen }), request('R10', [dimension('time', TODAY)]), now))).toEqual(['slice:time']);
    expect(markers(await readFinanceReport(tx({ seen }), request('R11', [dimension('time', '2026-02-30')]), now))).toEqual(['slice:time']);
    expect(markers(await readFinanceReport(tx({ seen }), request('R16', [], '2026-09-19'), now))).toEqual(['as_of']);
    expect(markers(await readFinanceReport(tx({ seen }), request('R16', [], '2026-09-21'), now))).toEqual(['as_of']);
    expect(seen.every(sql => sql.startsWith('SELECT 1 FROM itam.auth_role_member'))).toBe(true);
  });

  it('R16 reports budget, actual, committed, remaining, burn and overrun per line and never a blended total', async () => {
    const out = await readFinanceReport(tx({ lines: [line('l1', 'Bengaluru', '40000000'), line('l2', 'Mumbai', '10000000')],
      attributions: [spend('a', 'invoice', '35250000'), spend('b', 'order', '10000000')] }), request('R16'), now);
    const b = ['FY2026 Q2', '7 Laptops', 'Bengaluru'], m = ['FY2026 Q2', '7 Laptops', 'Mumbai'];
    expect(money(out)).toEqual([
      [...b, 'Budget', '40000000 INR'], [...b, 'Actual (invoices)', '35250000 INR'], [...b, 'Committed (approved orders not yet invoiced)', '10000000 INR'],
      [...b, 'Remaining (budget less actual less committed)', '-5250000 INR'], [...b, 'Burn', '113percent'], [...b, 'Projected overrun', '5250000 INR'],
      // The current manifest attributes nothing to Mumbai: Finance's sourced zero, drillable to the manifest, and no overrun figure.
      [...m, 'Budget', '10000000 INR'], [...m, 'Actual (invoices)', '0 INR'], [...m, 'Committed (approved orders not yet invoiced)', '0 INR'],
      [...m, 'Remaining (budget less actual less committed)', '10000000 INR'], [...m, 'Burn', '0percent'],
    ]);
    expect(out.result.figures.some(f => (JSON.parse(f.key) as string[]).length !== 4)).toBe(false); // every figure is one line; no roll-up key exists
    expect(markers(out)).toEqual(['no_blended_total', 'overrun', 'department']);
    expect(out.members.get(JSON.stringify([...m, 'Actual (invoices)']))?.map(r => r.kind)).toEqual(['finance_spend_manifest']);
    expect(out.members.get(JSON.stringify([...b, 'Actual (invoices)']))?.map(r => [r.kind, r.fields.amount_paise ?? null])).toEqual([['finance_spend_manifest', null], ['finance_spend_attribution', '35250000']]);
    expect(out.members.get(JSON.stringify([...b, 'Projected overrun']))?.map(r => r.kind)).toEqual(['finance_budget_line', 'finance_spend_manifest', 'finance_spend_attribution', 'finance_spend_attribution']);
    for (const f of out.result.figures) expect(out.members.has(f.key)).toBe(true);
  });

  it('R16 keeps the budget and omits every spend-derived figure when the manifest is missing, stale or superseded by a new publication', async () => {
    const lines = [line('l1', 'Bengaluru', '40000000')];
    for (const [world, pattern] of [[{ manifest: null }, /no Finance spend manifest has been published/], [{ manifest: { ...MANIFEST, source_digest: 'f'.repeat(64) } }, /changed after this manifest/],
      [{ publication_id: 'p2' }, /category and location publication changed/]] as const) {
      const out = await readFinanceReport(tx({ lines, attributions: [spend('a', 'invoice', '1')], ...world }), request('R16'), now);
      expect(money(out)).toEqual([['FY2026 Q2', '7 Laptops', 'Bengaluru', 'Budget', '40000000 INR']]);
      expect(out.result.omissions[0]).toMatchObject({ marker: 'source:finance_spend_manifest', reason: expect.stringMatching(pattern) });
      expect(out.result.omissions[0]?.reason).toMatch(/The missing input is a current Finance spend manifest/);
      expect(markers(out)).toEqual(['source:finance_spend_manifest', 'no_blended_total', 'department']); // no overrun claim without spend
      const r11 = await readFinanceReport(tx({ attributions: [spend('a', 'invoice', '1')], ...world }), request('R11'), now);
      expect(r11.result.figures).toEqual([]); expect(markers(r11)).toEqual(['source:finance_spend_manifest']);
    }
  });

  it('R16 names the missing budget line, with and without attributed spend, and filters by quarter and location', async () => {
    const none = await readFinanceReport(tx({}), request('R16'), now);
    expect(none.result.figures).toEqual([]);
    expect(none.result.omissions).toEqual([expect.objectContaining({ marker: 'source:budget_line', reason: expect.stringMatching(/missing input is the Finance budget load/) })]);
    const unbudgeted = await readFinanceReport(tx({ attributions: [spend('a', 'invoice', '700'), spend('b', 'order', '300', { category_code: 9 })] }), request('R16'), now);
    expect(money(unbudgeted)).toEqual([['FY2026 Q2', '7 Laptops', 'Bengaluru', 'Actual (invoices)', '700 INR'],
      ['FY2026 Q2', '9 (not in the current Finance category publication)', 'Bengaluru', 'Committed (approved orders not yet invoiced)', '300 INR']]);
    expect(markers(unbudgeted).filter(marker => marker.startsWith('budget_line:'))).toHaveLength(2);
    const world = { lines: [line('l1', 'Bengaluru', '1000'), line('l2', 'Bengaluru', '2000', { quarter: 3 })], attributions: [spend('a', 'invoice', '10'), spend('b', 'invoice', '20', { quarter: 3 })] };
    const q3 = await readFinanceReport(tx(world), request('R16', [dimension('time', '2026-10-15')]), now); // 15 October is India FY2026 Q3
    expect(new Set(q3.result.figures.map(f => (JSON.parse(f.key) as string[])[0]))).toEqual(new Set(['FY2026 Q3']));
    expect(money(q3)[1]).toEqual(['FY2026 Q3', '7 Laptops', 'Bengaluru', 'Actual (invoices)', '20 INR']);
  });

  it('R16 takes a Finance label or a location-master name for the location slice, and states a value that is neither', async () => {
    const world = { lines: [line('l1', 'South region', '1000'), line('l2', 'Mumbai', '2000')], attributions: [spend('a', 'invoice', '10', { location: 'South region' })],
      locations: [{ location: 'South region', location_ids: ['site-1', 'site-2'] }, { location: 'Mumbai', location_ids: ['site-3'] }], sites: [{ location_id: 'site-2', name: 'Metro Central store' }] };
    const byLabel = await readFinanceReport(tx(world), request('R16', [dimension('location', 'South region')]), now); // positive control
    expect(money(byLabel)[1]).toEqual(['FY2026 Q2', '7 Laptops', 'South region', 'Actual (invoices)', '10 INR']);
    expect(money(await readFinanceReport(tx(world), request('R16', [dimension('location', 'Metro Central store')]), now))).toEqual(money(byLabel));
    const wrong = await readFinanceReport(tx(world), request('R16', [dimension('location', 'Nowhere')]), now);
    expect(wrong.result.figures).toEqual([]);
    expect(wrong.result.omissions).toEqual([expect.objectContaining({ marker: 'slice:location', reason: expect.stringMatching(/Nowhere is not one of its labels or mapped sites/) })]);
    // A label a later publication dropped still reads its open line; a published label with no line is the budget-load gap.
    expect(money(await readFinanceReport(tx({ ...world, locations: [] }), request('R16', [dimension('location', 'Mumbai')]), now))[0]).toEqual(['FY2026 Q2', '7 Laptops', 'Mumbai', 'Budget', '2000 INR']);
    expect(markers(await readFinanceReport(tx({ ...world, lines: [], attributions: [] }), request('R16', [dimension('location', 'Mumbai')]), now))).toEqual(['source:budget_line']);
  });

  it('R16 derives no remainder for a budget in another currency and refuses a partial read of an oversized source', async () => {
    const usd = await readFinanceReport(tx({ lines: [line('l1', 'Bengaluru', '1000', { currency: 'USD' })], attributions: [spend('a', 'invoice', '10')] }), request('R16'), now);
    expect(money(usd).map(row => row[3])).toEqual(['Budget', 'Actual (invoices)', 'Committed (approved orders not yet invoiced)']);
    expect(markers(usd)).toContain('position:l1');
    const many = await readFinanceReport(tx({ lines: Array.from({ length: 5001 }, (_, i) => line(`l${i}`, `Site ${i}`, '1')) }), request('R16'), now);
    expect(many.result.figures).toEqual([]); expect(markers(many)).toEqual(['source_limit']);
    const wide = await readFinanceReport(tx({ attributions: Array.from({ length: 5001 }, (_, i) => spend(`a${i}`, 'invoice', '1')) }), request('R11'), now);
    expect(wide.result.figures).toEqual([]); expect(markers(wide)).toEqual(['source_limit']);
  });

  it('R11 sums invoice actuals by vendor and quarter, excludes commitments, and states an empty slice instead of a zero', async () => {
    const attributions = [spend('a', 'invoice', '9007199254740993'), spend('b', 'invoice', '7'), spend('c', 'invoice', '50', { quarter: 3 }),
      spend('d', 'invoice', '11', { vendor_name: 'Zenith Traders' }), spend('e', 'order', '999999')];
    const out = await readFinanceReport(tx({ attributions }), request('R11'), now);
    expect(money(out)).toEqual([['Acme Supplies', 'FY2026 Q2', 'INR', '9007199254741000 INR'], ['Acme Supplies', 'FY2026 Q3', 'INR', '50 INR'], ['Zenith Traders', 'FY2026 Q2', 'INR', '11 INR']]);
    expect(renderReportCsv(out.result)).not.toContain('999999'); // a commitment is never vendor spend
    expect(markers(out)).toEqual(['vendor_grain', 'committed', 'completeness']);
    const filtered = await readFinanceReport(tx({ attributions }), request('R11', [dimension('vendor', 'Zenith Traders'), dimension('time', '2026-08-01')]), now);
    expect(money(filtered)).toEqual([['Zenith Traders', 'FY2026 Q2', 'INR', '11 INR']]);
    const empty = await readFinanceReport(tx({ attributions }), request('R11', [dimension('vendor', 'Nobody')]), now);
    expect(empty.result.figures).toEqual([]);
    expect(empty.result.omissions).toEqual([expect.objectContaining({ marker: 'source:invoice_attribution', reason: expect.stringMatching(/No zero was emitted/) })]);
  });

  it('R10 prices each never-issued asset from its receipt, omits an asset without purchase evidence, and never sums across currencies', async () => {
    const asset = (id: string, tag: string, place = 'Store A') => ({ asset_id: id, asset_tag: tag, serial_number: `SN-${id}`, model: 'Model X', location_name: place, city: 'Bengaluru' });
    const receipt = (price: string, currency = 'INR') => ({ receipt_id: 'r', document_id: 'd', unit_price_paise: price, currency, ordered_on: '2026-07-15' });
    const out = await readFinanceReport(tx({ assets: [asset('a1', 'T1'), asset('a2', 'T2'), asset('a3', 'T3'), asset('a4', 'T4'), asset('a5', 'T5')],
      receipts: { a1: receipt('8000000'), a2: receipt('2000000'), a3: receipt('150000', 'USD') }, tagged: ['a5'] }), request('R10'), now);
    expect(money(out)).toEqual([['Per asset', 'Store A', 'T1', '8000000 INR'], ['Per asset', 'Store A', 'T2', '2000000 INR'], ['Per asset', 'Store A', 'T3', '150000 USD'],
      ['By location and currency', 'Store A', 'INR', '10000000 INR'], ['By location and currency', 'Store A', 'USD', '150000 USD']]);
    expect(out.result.omissions.find(o => o.marker === 'asset:T4')?.reason).toMatch(/No purchase evidence.*never zero/);
    expect(out.result.omissions.find(o => o.marker === 'asset:T5')?.reason).toMatch(/NEEDS_LIVE_WIRE: asset 'a5' has invoice evidence/);
    expect(out.members.get(JSON.stringify(['By location and currency', 'Store A', 'INR']))?.map(r => r.id)).toEqual(['a1', 'a2']);
    expect(out.members.get(JSON.stringify(['Per asset', 'Store A', 'T1']))?.[0]?.fields).toMatchObject({ acquisition_paise: '8000000', currency: 'INR', purchase_date: '2026-07-15', in_store_since: '2026-08-01' });
    const none = await readFinanceReport(tx({}), request('R10'), now);
    expect(none.result.figures).toEqual([]); expect(markers(none)).toEqual(['source:store_new']);
    const many = await readFinanceReport(tx({ assets: Array.from({ length: 501 }, (_, i) => asset(`a${i}`, `T${i}`)) }), request('R10'), now);
    expect(many.result.figures).toEqual([]); expect(markers(many)).toEqual(['source_limit']);
  });

  it('dispatches through the domain reader, and the CSV carries integer paise and currency without disturbing count reports', async () => {
    const out = await readDomainReport(tx({ lines: [line('l1', 'Bengaluru', '40000000')], attributions: [spend('a', 'invoice', '=1')].map(row => ({ ...row, amount_paise: '25' })) }), request('R16'), now);
    const csv = renderReportCsv(out.result).split('\n');
    expect(csv[4]).toBe('figure_key,count,metric_value,metric_unit,metric_label,computed_at,evidence_refs,amount_paise,currency');
    expect(csv.find(row => row.includes('Actual (invoices)'))).toMatch(/,25,INR$/);
    expect(csv.find(row => row.includes('Burn'))).toMatch(/,0,percent,.*,,$/);
    expect(csv.find(row => row.includes('Remaining'))).toMatch(/,39999975,INR$/);
    // An overrun's negative remainder stays a signed integer (the formula guard would make it text), and every row has the header's width.
    const over = renderReportCsv((await readDomainReport(tx({ lines: [line('l1', 'Bengaluru', '40000000')], attributions: [spend('a', 'invoice', '46250000')] }), request('R16'), now)).result).split('\n');
    expect(over.find(row => row.includes('Remaining'))).toMatch(/,-6250000,INR$/);
    expect(over.join('\n')).not.toContain("'-");
    const width = (row: string) => row.replace(/"([^"]|"")*"/g, 'q').split(',').length; // quoted cells hold the only embedded commas
    const body = over.slice(4, over.indexOf(''));
    expect(body.some(row => row.startsWith('OMITTED'))).toBe(true);
    expect(new Set(body.map(width))).toEqual(new Set([9]));
    const counts = renderReportCsv({ ...out.result, figures: [{ key: 'k', count: 2, computed_at: now, evidence_refs: [] }] });
    expect(counts.split('\n')[4]).toBe('figure_key,count,metric_value,metric_unit,metric_label,computed_at,evidence_refs');
  });
});
