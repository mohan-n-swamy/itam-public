import { describe, it, expect } from 'vitest';
import type { Queryable } from '../../db/pool.js';
import type { ReportCode, ReportQueryRequest } from '../report-engine.js';
import { readFinanceReport } from '../report-finance-readers.js';
import { DOMAIN_REPORTS } from '../report-domain-readers.js';
import { REPORT_CATALOGUE, renderReportCsv } from '../report-portal.js';

// India FY2026 runs 2026-04-01 to 2027-03-31, so the horizon from this day is 2028-03-31.
const now = new Date('2026-09-20T06:00:00Z'), TODAY = '2026-09-20';
type Dimension = ReportQueryRequest['slice']['dimensions'][number];
const dimension = (name: Dimension['dimension'], value: string): Dimension => ({ saved_slice_id: 'inline', dimension: name, value });
const request = (dimensions: Dimension[] = [], as_of = TODAY, report_code: ReportCode = 'R14'): ReportQueryRequest => ({ report_code, requested_by_person_id: 'reader', as_of,
  require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true, prohibit_fleet_total: true,
  slice: { slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now }, dimensions } });
const asset = (id: string, purchase_date: string, due_on: string, extra: Record<string, unknown> = {}) => ({ asset_id: id, asset_tag: `TAG-${id}`, serial_number: `SER-${id}`, asset_class_code: 10,
  model: 'Synthetic model', purchase_date, due_on, city: 'Bengaluru', state_code: 120, ...extra });
type World = { allowed?: boolean; assets?: unknown[]; undated?: number; skus?: number[]; versions?: Record<number, unknown[]>; seen?: { sql: string; params: unknown[] }[] };
function tx(world: World): Queryable {
  const rows = (sql: string, params: unknown[]): unknown[] => {
    world.seen?.push({ sql, params });
    if (sql.startsWith('SELECT 1 FROM itam.auth_role_member')) return world.allowed === false ? [] : [{}];
    if (sql.startsWith('SELECT count(*)::int AS n FROM itam.asset')) return [{ n: world.undated ?? 0 }];
    if (sql.includes('FROM itam.asset a LEFT JOIN itam.asset_current_state')) {
      // The double applies the read's own time predicate ($4 slice dates, $5 as-at), so a test can tell a slice pushed into the read from one applied after the cap.
      const [, , , dates, as_of] = params as [unknown, unknown, unknown, string[], string], quarter = (d: string) => `${d.slice(0, 4)}:${Math.floor((Number(d.slice(5, 7)) - 1) / 3)}`;
      return (world.assets as { due_on: string }[] ?? []).filter(a => !dates.length || (a.due_on > as_of && dates.some(d => quarter(d) === quarter(a.due_on))));
    }
    if (sql.includes('FROM catalog_sku_version')) return world.versions?.[Number(params[0])] ?? [];
    if (sql.includes('FROM catalog_sku')) return (world.skus ?? []).map(sku_code => ({ sku_code, active: true, spec_text: 'Synthetic', platform_choice_allowed: false }));
    throw new Error(`Unrouted statement: ${sql.slice(0, 80)}`);
  };
  return { query: async (sql: string, params: unknown[] = []) => { const out = rows(sql, params); return { rowCount: out.length, rows: out }; } } as Queryable;
}
type Out = Awaited<ReturnType<typeof readFinanceReport>>;
const shown = (out: Out) => out.result.figures.map(f => [...(JSON.parse(f.key) as string[]), f.amount_paise === undefined ? f.count : `${f.amount_paise} ${f.currency}`]);
const markers = (out: Out) => out.result.omissions.map(o => o.marker);
const STANDING = ['wave:joiner', 'sku_mapping', 'trigger_10_legs', 'horizon', 'no_blended_total'];

describe('R14 replacement wave', () => {
  it('is a computable money report in the catalogue', () => {
    expect(DOMAIN_REPORTS.has('R14')).toBe(true);
    expect(REPORT_CATALOGUE.find(e => e.report_code === 'R14')).toMatchObject({ availability: 'computable', omission_reason: null, native_slices: ['time', 'city', 'model_sku'] });
  });

  it('counts units by the quarter they reach five years, keeps overdue units out of every quarter, and names the joiner wave as missing', async () => {
    const seen: World['seen'] = [];
    const out = await readFinanceReport(tx({ seen, assets: [asset('a', '2020-01-10', '2025-01-10'), asset('b', '2021-11-05', '2026-11-05'), asset('c', '2021-12-01', '2026-12-01'),
      asset('d', '2022-05-02', '2027-05-02', { city: null, model: null })] }), request(), now);
    expect(shown(out)).toEqual([['Replacement wave', 'Already past 5 years', 'Bengaluru', 'Synthetic model', 1], ['Replacement wave', 'FY2026 Q3', 'Bengaluru', 'Synthetic model', 2],
      ['Replacement wave', 'FY2027 Q1', 'City not recorded', 'Model not recorded', 1]]);
    expect(markers(out)).toEqual(STANDING);
    expect(out.result.omissions[0]!.reason).toMatch(/hiring plan as a machine-readable artifact.*PeopleLead.*pool-absorption rule.*Finance/);
    expect(out.result.figures.every(f => f.amount_paise === undefined)).toBe(true); // counted, never priced
    // Laptops and desktops only, dated, inside this financial year and the next.
    const read = seen.find(s => s.sql.includes('due_on'))!;
    expect(read.sql).toContain('a.asset_class_code IN (10,30)'); expect(read.params).toEqual([[], [], '2028-03-31', [], TODAY]);
    expect(out.members.get(out.result.figures[1]!.key)!.map(r => [r.kind, r.id, r.fields.purchase_date, r.fields.five_years_on])).toEqual([['asset_replacement_due', 'b', '2021-11-05', '2026-11-05'],
      ['asset_replacement_due', 'c', '2021-12-01', '2026-12-01']]);
  });

  it('a unit that turns five today is already eligible; one that turns five tomorrow is still in its quarter', async () => {
    const out = await readFinanceReport(tx({ assets: [asset('today', '2021-09-20', TODAY), asset('tomorrow', '2021-09-21', '2026-09-21')] }), request(), now);
    expect(shown(out).map(row => [row[1], row[4]])).toEqual([['Already past 5 years', 1], ['FY2026 Q2', 1]]);
  });

  it('lists a sourced unit price beside the counts without multiplying it, and names an unpriced or unversioned SKU instead of a zero', async () => {
    const version = (sku_code: number, unit_price_paise: string | null) => [{ sku_code, effective_from: '2026-04-01', sku_alias: `Synthetic SKU ${sku_code}`, unit_price_paise, superseded_on: null }];
    const out = await readFinanceReport(tx({ assets: [asset('b', '2021-11-05', '2026-11-05')], skus: [1, 2, 3], versions: { 1: version(1, '9500000'), 2: version(2, null) } }), request(), now);
    expect(shown(out)).toEqual([['Replacement wave', 'FY2026 Q3', 'Bengaluru', 'Synthetic model', 1], ['Catalogue unit price (reference, not multiplied)', 'SKU 1 Synthetic SKU 1', '9500000 INR']]);
    expect(markers(out)).toEqual(['sku_price:2', 'sku_price:3', ...STANDING]);
    expect(out.result.omissions[0]!.reason).toMatch(/never zero/);
    expect(out.members.get(out.result.figures[1]!.key)).toEqual([{ id: '1:2026-04-01', kind: 'catalog_sku_price', fields: { sku_code: 1, sku_alias: 'Synthetic SKU 1', effective_from: '2026-04-01', unit_price_paise: '9500000', currency: 'INR' } }]);
    const csv = renderReportCsv(out.result);
    expect(csv).toMatch(/Replacement wave.*,1,/); expect(csv).toMatch(/,9500000,INR$/m); expect(csv).toContain('OMITTED wave:joiner');
  });

  it('honours quarter, city and model slices, and states the rest', async () => {
    const seen: World['seen'] = [];
    const assets = [asset('a', '2020-01-10', '2025-01-10'), asset('b', '2021-11-05', '2026-11-05'), asset('d', '2022-05-02', '2027-05-02')];
    expect(shown(await readFinanceReport(tx({ assets }), request(), now))).toHaveLength(3); // positive control
    expect(shown(await readFinanceReport(tx({ assets, seen }), request([dimension('time', '2026-12-31'), dimension('city', 'Bengaluru'), dimension('model_sku', 'Synthetic model')]), now)))
      .toEqual([['Replacement wave', 'FY2026 Q3', 'Bengaluru', 'Synthetic model', 1]]);
    expect(seen.find(s => s.sql.includes('due_on'))!.params).toEqual([['Bengaluru'], ['Synthetic model'], '2028-03-31', ['2026-12-31'], TODAY]);
    for (const [dims, as_of, marker] of [[[dimension('department', 'Ops')], TODAY, 'slice:department'], [[dimension('time', '2026-02-30')], TODAY, 'slice:time'], [[], '2026-09-19', 'as_of']] as const) {
      const refused: World['seen'] = [], out = await readFinanceReport(tx({ assets, seen: refused }), request([...dims], as_of), now);
      expect([out.result.figures, markers(out)]).toEqual([[], [marker]]); expect(refused).toHaveLength(1); // the role check only: no source was read
    }
  });

  it('states an empty wave, undated units and an oversize slice rather than a zero or a partial count', async () => {
    const empty = await readFinanceReport(tx({ undated: 4 }), request(), now);
    expect(empty.result.figures).toEqual([]); expect(markers(empty)).toEqual(['source:asset_age', 'source:purchase_date', ...STANDING]);
    expect(empty.result.omissions[1]!.reason).toMatch(/^4 active laptops and desktops.*no purchase date/);
    const many = Array.from({ length: 501 }, (_, i) => asset(`m${i}`, '2021-11-05', '2026-11-05'));
    expect(shown(await readFinanceReport(tx({ assets: many.slice(0, 500) }), request(), now))[0]).toEqual(['Replacement wave', 'FY2026 Q3', 'Bengaluru', 'Synthetic model', 500]); // positive control
    const over = await readFinanceReport(tx({ assets: many }), request(), now);
    expect([over.result.figures, markers(over)]).toEqual([[], ['source_limit', ...STANDING]]); // the refused slice still names the joiner half
    expect(renderReportCsv(over.result)).toContain('OMITTED wave:joiner');
  });

  it('applies the quarter slice before the 500-unit cap, so an oversize fleet narrows by quarter as the refusal advises', async () => {
    const overdue = Array.from({ length: 501 }, (_, i) => asset(`o${i}`, '2020-01-10', '2025-01-10')), q3 = Array.from({ length: 300 }, (_, i) => asset(`q${i}`, '2021-11-05', '2026-11-05'));
    const assets = [...overdue, ...q3, asset('next', '2022-05-02', '2027-05-02'), asset('sameQuarterLastYear', '2020-11-05', '2025-11-05')], seen: World['seen'] = [];
    expect(markers(await readFinanceReport(tx({ assets }), request(), now))).toEqual(['source_limit', ...STANDING]); // positive control: unsliced, the fleet is over the cap
    const sliced = await readFinanceReport(tx({ assets, seen }), request([dimension('time', '2026-10-01')]), now);
    expect(shown(sliced)).toEqual([['Replacement wave', 'FY2026 Q3', 'Bengaluru', 'Synthetic model', 300]]); expect(markers(sliced)).toEqual(STANDING);
    const read = seen.find(s => s.sql.includes('due_on'))!;
    expect(read.sql).toMatch(/> \$5::date\s+AND date_trunc\('quarter'/); expect(read.sql.indexOf('$4::date[]')).toBeLessThan(read.sql.indexOf('LIMIT'));
    // Two quarters select two periods; the quarter between them and every overdue unit stay out.
    expect(shown(await readFinanceReport(tx({ assets: [...assets, asset('q4', '2022-02-01', '2027-02-01')] }), request([dimension('time', '2026-10-01'), dimension('time', '2027-04-15')]), now)).map(r => [r[1], r[4]]))
      .toEqual([['FY2026 Q3', 300], ['FY2027 Q1', 1]]);
  });

  it('refuses a reader outside Finance, Leadership and Sysadmin, after a positive control', async () => {
    const world = { assets: [asset('b', '2021-11-05', '2026-11-05')] };
    expect((await readFinanceReport(tx(world), request(), now)).result.figures).toHaveLength(1);
    await expect(readFinanceReport(tx({ ...world, allowed: false }), request(), now)).rejects.toThrow('ReportSourceAccessRefusedError');
  });
});
