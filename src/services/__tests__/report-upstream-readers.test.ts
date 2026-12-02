import { describe, it, expect } from 'vitest';
import type { Queryable } from '../../db/pool.js';
import type { ReportQueryRequest } from '../report-engine.js';
import { readUpstreamReport } from '../report-upstream-readers.js';
import { DOMAIN_REPORTS, readDomainReport } from '../report-domain-readers.js';

const now = new Date('2026-09-20T06:00:00Z');
type Dimension = ReportQueryRequest['slice']['dimensions'][number];
const dimension = (name: Dimension['dimension'], value: string): Dimension => ({ saved_slice_id: 'inline', dimension: name, value });
function request(code: `R${number}`, dimensions: Dimension[] = [], as_of = '2026-09-20'): ReportQueryRequest {
  return { report_code: code, requested_by_person_id: 'reader', as_of, require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true,
    prohibit_fleet_total: true, slice: { slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now }, dimensions } };
}
type Data = { allowed?: boolean; contracts?: unknown[]; coverage?: unknown[]; terms?: unknown[]; people?: unknown[]; verdicts?: unknown[] };
function tx(data: Data, seen: { sql: string; params: unknown[] }[] = []) {
  return { query: async (sql: string, params: unknown[] = []) => { seen.push({ sql, params }); return { rowCount: 0, rows: sql.startsWith('SELECT 1') ? (data.allowed === false ? [] : [{}])
    : sql.includes('FROM itam.procurement_contract_period p JOIN') ? data.contracts ?? [] : sql.includes('FROM itam.coverage c') ? data.coverage ?? []
    : sql.includes('FROM itam.licence_product_term') ? data.terms ?? [] : sql.includes('FROM itam.people_employee p') ? data.people ?? [] : data.verdicts ?? [] }; } } as Queryable;
}
const contract = { id: 'period-1', contract_id: 'c1', reference: 'AMC-1', contract_type: 'AMC', starts_on: '2025-10-01', ends_on: '2026-10-05', notice_by: '2026-09-05', notice_days: 30,
  auto_renew: false, vendor_id: 'v1', legal_name: 'Vendor One', document_id: 'd1', recorded_at: now, value_paise: '999900' };
const cover = { id: 'cov-1', asset_id: 'a1', asset_tag: 'ORG-1', coverage_type_code: 20, coverage_type: null, provider_name: 'Apple', policy_or_contract_number: 'P1', starts_on: null,
  ends_on: '2026-01-31', document_id: null, recorded_at: now, cost_paise: 5000 };
const term = { id: 'term-1', product_id: 'p1', product_name: 'Editor', starts_on: '2026-01-01', ends_on: '2026-12-31', notice_by: '2026-12-01', notice_period_days: 30, auto_renew: true,
  renewal_type_code: 10, renewal_type: null, seats_contracted: 5, document_id: null, recorded_at: now };
const person = (id: string, extra: Record<string, unknown> = {}) => ({ person_id: id, department: 'Lab', designation: 'Analyst', person_status: 'active', profile_row_id: null,
  work_profile_code: null, work_profile: null, basis: null, classifying_hod_person_id: null, established_on: null, recorded_at: null, last_validated_on: null, ...extra });
const verdictRow = (id: string, rung: number | null, extra: Record<string, unknown> = {}) => ({ request_id: id, request_ref: 'REQ-2026-00001', trigger_code: 50, department: 'Lab',
  evaluated_at: '2026-09-19T05:00:00Z', evaluations: 1, request_state_code: 230,
  rungs: [{ rung: 0, outcome: 'refused', refusal_reason: 'hardware_constraint: diagnosed' }, ...(rung === null ? [] : [{ rung, outcome: 'selected', refusal_reason: null }])], ...extra });
const keys = (out: Awaited<ReturnType<typeof readUpstreamReport>>) => out.result.figures.map(f => JSON.parse(f.key) as string[]);

describe('upstream reports R15/R29/R31', () => {
  it('are domain reports so run, drilldown and CSV share one reader', () => {
    for (const code of ['R15', 'R29', 'R31']) expect(DOMAIN_REPORTS.has(code)).toBe(true);
  });
  it.each(['R15', 'R29', 'R31'] as const)('%s refuses a reader outside its source role set', async code => {
    expect((await readUpstreamReport(tx({ contracts: [contract], people: [person('a', { profile_row_id: 'w' })], verdicts: [verdictRow('r', 4)] }), request(code), now)).result.figures.length).toBeGreaterThan(0);
    await expect(readUpstreamReport(tx({ allowed: false }), request(code), now)).rejects.toThrow('ReportSourceAccessRefusedError');
  });
  it('binds each report to its own reader roles', async () => {
    for (const [code, roles] of [['R15', [10, 40, 70]], ['R29', [10, 60, 70]], ['R31', [10, 40, 60, 70]]] as const) {
      const seen: { sql: string; params: unknown[] }[] = [];
      await readUpstreamReport(tx({}, seen), request(code), now);
      expect(seen[0]?.params).toEqual(['reader', roles]);
    }
  });
  it.each(['R15', 'R29', 'R31'] as const)('%s states an absent source instead of a zero', async code => {
    const out = await readUpstreamReport(tx({ people: [person('a')] }), request(code), now);
    expect(out.result.figures).toEqual([]);
    expect(out.result.omissions.some(o => o.marker.startsWith('source:') && /no zero was emitted/.test(o.reason))).toBe(true);
  });
  it.each(['R15', 'R29', 'R31'] as const)('%s refuses an unsupported slice and a future as-at without reading', async code => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readUpstreamReport(tx({}, seen), request(code, [dimension('city', 'Bengaluru')]), now)).result.omissions[0]?.marker).toBe('slice:city');
    expect((await readUpstreamReport(tx({}, seen), request(code, [], '2026-09-21'), now)).result.omissions[0]?.marker).toBe('as_of');
    expect(seen).toEqual([]);
  });

  it('R15 classifies due state against the as-at, never exposes money, and drills to the same rows', async () => {
    const out = await readDomainReport(tx({ contracts: [contract], coverage: [cover], terms: [term] }), request('R15'), now);
    expect(keys(out)).toEqual([
      ['Procurement contract period', 'AMC', 'Inside notice window', 'manual renewal', 'ends 2026-10'],
      ['Device coverage', 'Unmapped coverage type 20', 'Ended', 'renewal terms not recorded', 'ends 2026-01'],
      ['Licence term', 'Editor', 'Upcoming', 'auto-renews', 'ends 2026-12'],
    ]);
    expect(JSON.stringify(out.result)).not.toMatch(/paise|999900|5000/);
    expect(out.members.get(out.result.figures[0]!.key)?.[0]?.fields).toMatchObject({ reference: 'AMC-1', notice_by: '2026-09-05', vendor_name_on_contract: 'Vendor One' });
    expect(out.result.omissions.map(o => o.marker)).toEqual(['money', 'connections', 'completeness']);
    expect(out.result.evidence_rows).toHaveLength(3);
  });
  it('R15 historical as-at is omitted; vendor and product slices never silently widen', async () => {
    expect((await readUpstreamReport(tx({ contracts: [contract] }), request('R15', [], '2026-09-19'), now)).result.figures).toEqual([]);
    const seen: { sql: string; params: unknown[] }[] = [];
    const byVendor = await readUpstreamReport(tx({ contracts: [contract], terms: [term] }, seen), request('R15', [dimension('vendor', 'Vendor One'), dimension('time', '2026-10-05')]), now);
    expect(seen.some(q => q.sql.includes('licence_product_term'))).toBe(false);
    expect(seen.find(q => q.sql.includes('procurement_contract_period p JOIN'))?.params).toEqual([['Vendor One'], ['2026-10-05']]);
    expect(byVendor.result.omissions.some(o => o.marker === 'slice:vendor:licence_term')).toBe(true);
    const byProduct = await readUpstreamReport(tx({ contracts: [contract], terms: [term] }), request('R15', [dimension('software_product', 'Editor')]), now);
    expect(keys(byProduct).map(k => k[0])).toEqual(['Licence term']);
    expect(byProduct.result.omissions.some(o => o.marker === 'slice:software_product:other_sources')).toBe(true);
  });
  it('R15 claims a missing successor only where the query tested it, never for staggered coverage clocks', async () => {
    const out = await readUpstreamReport(tx({ contracts: [{ ...contract, ends_on: '2026-08-31', notice_by: '2026-08-01' }], coverage: [cover, { ...cover, id: 'cov-2', coverage_type_code: 30, ends_on: '2027-06-30' }] }), request('R15'), now);
    expect(keys(out).map(k => [k[0], k[2]])).toEqual([['Procurement contract period', 'Ended without a recorded successor'], ['Device coverage', 'Ended'], ['Device coverage', 'Upcoming']]);
    expect(out.result.evidence_rows!.filter(row => row.fields.source === 'Device coverage').map(row => row.fields.due_state)).toEqual(['Ended', 'Upcoming']);
  });
  it('R15 omits only the oversized source whole and still answers the others', async () => {
    const out = await readUpstreamReport(tx({ contracts: [contract], terms: [term], coverage: Array.from({ length: 5001 }, (_, i) => ({ ...cover, id: `c${i}` })) }), request('R15'), now);
    expect(keys(out).map(k => k[0])).toEqual(['Procurement contract period', 'Licence term']);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['source_limit:Device coverage', 'money', 'connections', 'completeness']);
    expect(out.result.evidence_rows).toHaveLength(2);
  });
  it.each(['R15', 'R29', 'R31'] as const)('%s names the bad input once: as_of for the as-at, slice:time for a time value', async code => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readUpstreamReport(tx({}, seen), request(code, [], '2026-13-45'), now)).result.omissions.map(o => o.marker)).toEqual(['as_of']);
    const markers = (await readUpstreamReport(tx({}, seen), request(code, [dimension('time', '2026-09')]), now)).result.omissions.map(o => o.marker);
    expect(markers).toEqual(['slice:time']);
    expect(seen).toEqual([]);
  });

  it('R29 shows profile and designation as separate distributions with no inflation verdict', async () => {
    const out = await readUpstreamReport(tx({ people: [
      person('a', { profile_row_id: 'w1', work_profile_code: 50, work_profile: 'AI-assisted builder', basis: 'evidenced', established_on: '2026-08-01', recorded_at: now }),
      person('b'), person('c', { person_status: 'exited', profile_row_id: 'w2', work_profile_code: 10, work_profile: null, basis: 'declared', recorded_at: now }) ] }), request('R29'), now);
    expect(keys(out)).toEqual([
      ['Work profile', 'Lab', 'AI-assisted builder', 'evidenced', 'HR status active'], ['Work profile', 'Lab', 'Not classified', 'no basis', 'HR status active'],
      ['Work profile', 'Lab', 'Unmapped work profile 10', 'declared', 'HR status exited'],
      ['HR designation', 'Lab', 'Analyst', 'HR status active'], ['HR designation', 'Lab', 'Analyst', 'HR status exited'] ]);
    expect(out.result.figures.map(f => f.count)).toEqual([1, 1, 1, 2, 1]);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['inflation_verdict', 'trend']);
    expect(out.result.evidence_rows).toHaveLength(3);
    expect((await readUpstreamReport(tx({ people: [person('a', { profile_row_id: 'w1' })] }), request('R29', [], '2026-09-19'), now)).result.figures).toEqual([]);
  });
  it('R29 omits an undrillable over-long group instead of emitting it', async () => {
    const out = await readUpstreamReport(tx({ people: [person('a', { profile_row_id: 'w1', work_profile: 'Builder', basis: 'declared', designation: 'x'.repeat(600) })] }), request('R29'), now);
    expect(out.result.figures.every(f => f.key.length <= 500)).toBe(true);
    expect(out.result.omissions.some(o => o.marker.startsWith('key:'))).toBe(true);
  });

  it('R31 groups the latest verdict by rung, keeps purchases out of the avoided figure, and honours a historical as-at', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    const out = await readUpstreamReport(tx({ verdicts: [verdictRow('r1', 2), verdictRow('r2', 9), verdictRow('r3', 8), verdictRow('r4', null, { request_state_code: null })] }, seen),
      request('R31', [dimension('department', 'Lab')], '2026-09-19'), now);
    expect(keys(out).map(k => k.at(-1))).toEqual(['Rung 2: Component upgrade', 'Rung 9: New purchase', 'Rung 8: Refurbished or ex-lease purchase', 'No rung selected',
      'Latest ladder verdict below the purchase rungs (0-7)']);
    expect(out.result.figures.at(-1)?.count).toBe(1);
    expect(seen[1]?.params).toEqual([new Date('2026-09-19T18:30:00.000Z'), ['Lab'], []]);
    expect(out.members.get(out.result.figures[0]!.key)?.[0]?.fields).toMatchObject({ selected_rung: 2, request_state_code: 230, event_at: '2026-09-19T05:00:00.000Z',
      rungs_ruled_out: '0 refused: hardware_constraint: diagnosed' });
    expect(out.result.omissions.map(o => o.marker)).toEqual(['fulfilment_outcome', 'money']);
  });
});
