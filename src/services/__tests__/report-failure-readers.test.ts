import { describe, it, expect } from 'vitest';
import type { Queryable } from '../../db/pool.js';
import type { ReportQueryRequest } from '../report-engine.js';
import { readFailureReport } from '../report-failure-readers.js';
import { DOMAIN_REPORTS, readDomainReport } from '../report-domain-readers.js';
import { REPORT_CATALOGUE, renderReportCsv } from '../report-portal.js';

const now = new Date('2026-09-20T06:00:00Z');
type Dimension = ReportQueryRequest['slice']['dimensions'][number];
const dimension = (name: Dimension['dimension'], value: string): Dimension => ({ saved_slice_id: 'inline', dimension: name, value });
function request(dimensions: Dimension[] = [], as_of = '2026-09-20'): ReportQueryRequest {
  return { report_code: 'R20', requested_by_person_id: 'reader', as_of, require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true,
    prohibit_fleet_total: true, slice: { slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now }, dimensions } };
}
function tx(events: unknown[], allowed = true, seen: { sql: string; params: unknown[] }[] = []) {
  return { query: async (sql: string, params: unknown[] = []) => { seen.push({ sql, params }); return { rowCount: 0, rows: sql.startsWith('SELECT 1') ? (allowed ? [{}] : []) : events }; } } as Queryable;
}
const event = (id: string, type: number, extra: Record<string, unknown> = {}) => ({ event_id: id, event_type_code: type,
  event_type: ({ 20: 'Repair sent', 30: 'Repair received', 50: 'Local fault reported' } as Record<number, string>)[type] ?? null, event_at: '2026-09-01T05:00:00Z', asset_id: 'asset-1', asset_tag: 'ORG-1',
  model: 'Latitude 5440', report_id: type === 50 ? `report-${id}` : null, snapshot_model: type === 50 ? 'Latitude 5440' : null, custodian_kind_code: 10, location_name: null, city: 'Bengaluru',
  in_12_months: true, cost_paise: 123400, vendor_name: 'Secret Vendor', reporter_person_id: 'secret-reporter', description: 'secret description', ...extra });
const keys = (out: Awaited<ReturnType<typeof readFailureReport>>) => out.result.figures.map(f => [...(JSON.parse(f.key) as string[]), f.count]);

describe('R20 failure patterns', () => {
  it('is computable and a domain report', () => {
    expect(DOMAIN_REPORTS.has('R20')).toBe(true);
    expect(REPORT_CATALOGUE.find(e => e.report_code === 'R20')).toMatchObject({ availability: 'computable', omission_reason: null });
  });
  it('names the missing owner input for R13, R23 and R30', () => {
    const reason = (code: string) => REPORT_CATALOGUE.find(e => e.report_code === code)?.omission_reason ?? '';
    expect(reason('R13')).toMatch(/N23: IT owns the minimum spec bar/);
    expect(reason('R23')).toMatch(/clock start, clock stop and denominator/);
    expect(reason('R30')).toMatch(/LLD decision naming the record/);
  });
  it('refuses a reader outside IT and Sysadmin, after a positive control', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readFailureReport(tx([event('e1', 50)], true, seen), request(), now)).result.figures.length).toBeGreaterThan(0);
    expect(seen[0]?.params).toEqual(['reader', [10, 70]]);
    await expect(readFailureReport(tx([event('e1', 50)], false), request(), now)).rejects.toThrow('ReportSourceAccessRefusedError');
  });
  it('refuses an unsupported slice, a bad day and a future as-at without reading', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readFailureReport(tx([], true, seen), request([dimension('city', 'Bengaluru')]), now)).result.omissions[0]?.marker).toBe('slice:city');
    expect((await readFailureReport(tx([], true, seen), request([dimension('time', '2026-02-30')]), now)).result.omissions[0]?.marker).toBe('slice:time');
    expect((await readFailureReport(tx([], true, seen), request([], '2026-09-21'), now)).result.omissions[0]?.marker).toBe('as_of');
    expect(seen).toEqual([]);
  });
  it('states an absent source instead of a zero', async () => {
    const out = await readFailureReport(tx([]), request(), now);
    expect(out.result.figures).toEqual([]);
    expect(out.result.omissions).toEqual([expect.objectContaining({ marker: 'source:service_history', reason: expect.stringMatching(/no zero was emitted/) })]);
  });
  it('omits an oversized source whole, never a partial count', async () => {
    const out = await readFailureReport(tx(Array.from({ length: 5001 }, (_, i) => event(`e${i}`, 50))), request(), now);
    expect(out.result.figures).toEqual([]);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['source_limit']);
  });

  it('counts by model and by current place as separate distributions, and repairs per asset by "Repair sent" only', async () => {
    const events = [event('f1', 50), event('f2', 50, { asset_id: 'asset-2', asset_tag: null, model: null, custodian_kind_code: 20, location_name: 'Central Lab 1', city: 'Bengaluru' }),
      event('s1', 20), event('r1', 30), event('s2', 20), event('s3', 20), event('old', 20, { in_12_months: false }), event('x', 99, { event_type: null, custodian_kind_code: null })];
    const out = await readDomainReport(tx(events), request(), now);
    expect(keys(out)).toEqual([
      ['By model', 'Local fault reported', 'Latitude 5440', 1], ['By model', 'Local fault reported', 'Model not recorded', 1],
      ['By model', 'Repair sent', 'Latitude 5440', 4], ['By model', 'Repair received', 'Latitude 5440', 1], ['By model', 'Unmapped service event type 99', 'Latitude 5440', 1],
      ['By current custody place', 'Local fault reported', 'Held by a person', 1], ['By current custody place', 'Local fault reported', 'Central Lab 1', 1],
      ['By current custody place', 'Repair sent', 'Held by a person', 4], ['By current custody place', 'Repair received', 'Held by a person', 1],
      ['By current custody place', 'Unmapped service event type 99', 'Custody not recorded', 1],
      ['Repair sent events in the 12 months to as-at, per asset', 'Latitude 5440', 'ORG-1', 3],
    ]);
    // Every figure drills to exactly the rows it counted, and the export is the same result.
    for (const figure of out.result.figures) expect(out.members.get(figure.key)).toHaveLength(figure.count!);
    expect(out.members.get(out.result.figures.at(-1)!.key)?.map(row => row.id)).toEqual(['s1', 's2', 's3']);
    expect(out.members.get(out.result.figures[0]!.key)?.[0]).toEqual({ id: 'f1', kind: 'service_failure_event', fields: { event_type_code: 50, event_type: 'Local fault reported',
      event_at: '2026-09-01T05:00:00.000Z', asset_id: 'asset-1', asset_tag: 'ORG-1', model_current: 'Latitude 5440', snapshot_model: 'Latitude 5440', report_id: 'report-f1',
      custody_place_current: 'Held by a person', city_current: 'Bengaluru', within_12_months_to_as_at: 'yes' } });
    expect(out.result.evidence_rows).toHaveLength(events.length);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['classification', 'lemon_verdict', 'model_grain', 'location_grain', 'money', 'completeness']);
    expect(out.result.omissions[0]?.reason).toMatch(/classification vocabulary not supplied/);
    const exported = JSON.stringify(out.result) + renderReportCsv(out.result);
    expect(exported).not.toMatch(/paise|123400|Secret Vendor|secret-reporter|secret description/);
    expect(renderReportCsv(out.result)).toContain('OMITTED classification');
  });

  it('groups a fault by the current register model, keeps the captured snapshot model on the evidence row, and says so', async () => {
    const out = await readFailureReport(tx([event('f1', 50, { model: 'Latitude 5430', snapshot_model: 'Latitude 5420' })]), request(), now);
    expect(keys(out)[0]).toEqual(['By model', 'Local fault reported', 'Latitude 5430', 1]);
    expect(out.members.get(out.result.figures[0]!.key)?.[0]?.fields).toMatchObject({ model_current: 'Latitude 5430', snapshot_model: 'Latitude 5420' });
    expect(out.result.omissions.find(o => o.marker === 'model_grain')?.reason).toMatch(/current register model.*snapshot_model/);
  });

  it('passes the as-at text and slices to SQL and drops the 12-month figure under a day slice', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    const out = await readFailureReport(tx([event('s1', 20)], true, seen), request([dimension('time', '2026-09-01'), dimension('model_sku', 'Latitude 5440'), dimension('location', 'Central Lab 1')], '2026-09-10'), now);
    expect(seen[1]?.params).toEqual(['2026-09-10', ['2026-09-01'], ['Latitude 5440'], ['Central Lab 1']]);
    expect(seen[1]?.sql).toMatch(/event_type_code IN \(20,30,50\) AND se\.corrects_event_id IS NULL\s+AND NOT EXISTS\(SELECT 1 FROM itam\.service_event reversal/);
    expect(keys(out).some(key => String(key[0]).startsWith('Repair sent events in the 12 months'))).toBe(false);
    expect(out.result.omissions[0]?.marker).toBe('repairs_12_months');
  });
});
