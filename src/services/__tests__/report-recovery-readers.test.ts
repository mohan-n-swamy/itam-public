import { describe, it, expect } from 'vitest';
import type { Queryable } from '../../db/pool.js';
import type { ReportQueryRequest } from '../report-engine.js';
import { readRecoveryReport, RECOVERY_SOURCE } from '../report-recovery-readers.js';
import { DOMAIN_REPORTS, readDomainReport } from '../report-domain-readers.js';
import { REPORT_CATALOGUE, renderReportCsv } from '../report-portal.js';

const now = new Date('2026-09-20T06:00:00Z');
type Dimension = ReportQueryRequest['slice']['dimensions'][number];
const dimension = (name: Dimension['dimension'], value: string): Dimension => ({ saved_slice_id: 'inline', dimension: name, value });
function request(dimensions: Dimension[] = [], as_of = '2026-09-20'): ReportQueryRequest {
  return { report_code: 'R22', requested_by_person_id: 'reader', as_of, require_slice_and_as_at: true, require_drillable_evidence: true, prohibit_blended_money: true,
    prohibit_fleet_total: true, slice: { slice: { saved_slice_id: 'inline', owner_person_id: 'reader', name: 'Inline', created_at: now }, dimensions } };
}
function tx(rows: unknown[], allowed = true, seen: { sql: string; params: unknown[] }[] = []) {
  return { query: async (sql: string, params: unknown[] = []) => { seen.push({ sql, params }); return { rowCount: 0, rows: sql.startsWith('SELECT 1') ? (allowed ? [{}] : []) : rows }; } } as Queryable;
}
// Rows as the SQL returns them: instants are ISO text, seconds and both means are already computed by PostgreSQL.
const row = (unit: 'device' | 'seat', id: string, extra: Record<string, unknown> = {}) => ({ unit, id, signal_id: 'signal-1', person_id: 'leaver-1', asset_id: unit === 'device' ? 'asset-1' : null,
  asset_tag: unit === 'device' ? 'ORG-1' : null, model: unit === 'device' ? 'Latitude 5440' : null, product_id: unit === 'seat' ? 'figma' : null, department: 'Lab', city: 'Bengaluru', ended_by: null,
  corrected: false, lapsed: false, seconds: null, started_at: '2026-09-01T05:00:00.000000Z', ended_at: null, expires_at: null, date_of_exit: '2026-08-31', mean_all: null, mean_department: null, ...extra });
const back = (seconds: number, mean_all: number, mean_department = mean_all) => ({ ended_at: '2026-09-03T05:00:00.000000Z', ended_by: 'receipt', seconds, mean_all, mean_department });
const keys = (out: Awaited<ReturnType<typeof readRecoveryReport>>) => out.result.figures.map(f => [...(JSON.parse(f.key) as string[]), f.count, f.metric?.value ?? null]);

describe('R22 recovery performance on exit', () => {
  it('is computable, a domain report dispatched to this reader, and carries no recovery-case dependency', async () => {
    expect(DOMAIN_REPORTS.has('R22')).toBe(true);
    expect(REPORT_CATALOGUE.find(e => e.report_code === 'R22')).toMatchObject({ availability: 'computable', omission_reason: null, native_slices: ['department', 'city'] });
    expect((await readDomainReport(tx([row('device', 'm1')]), request(), now)).result.figures.length).toBeGreaterThan(0);
  });
  it('refuses a reader outside IT and Sysadmin, after a positive control', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readRecoveryReport(tx([row('device', 'm1')], true, seen), request(), now)).result.figures.length).toBeGreaterThan(0);
    expect(seen[0]?.params).toEqual(['reader', [10, 70]]);
    await expect(readRecoveryReport(tx([row('device', 'm1')], false), request(), now)).rejects.toThrow('ReportSourceAccessRefusedError');
  });
  it('refuses an unsupported slice, a bad day and a future as-at without reading', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    expect((await readRecoveryReport(tx([], true, seen), request([dimension('vendor', 'Dell')]), now)).result.omissions[0]?.marker).toBe('slice:vendor');
    expect((await readRecoveryReport(tx([], true, seen), request([dimension('time', '2026-02-30')]), now)).result.omissions[0]?.marker).toBe('slice:time');
    expect((await readRecoveryReport(tx([], true, seen), request([], '2026-09-22'), now)).result.omissions[0]?.marker).toBe('as_of');
    expect(seen).toEqual([]);
  });
  it('binds the as-at date text and the slices as parameters; no JS Date reaches the SQL', async () => {
    const seen: { sql: string; params: unknown[] }[] = [];
    await readRecoveryReport(tx([], true, seen), request([dimension('department', 'Lab'), dimension('city', 'Bengaluru'), dimension('time', '2026-09-01')], '2026-09-10'), now);
    expect(seen[1]?.params).toEqual(['2026-09-10', ['2026-09-01'], ['Lab'], ['Bengaluru']]);
    expect(seen[1]?.sql).toMatch(/action_code=570/); expect(seen[1]?.sql).toMatch(/from_state_code=180 AND r\.to_state_code=190/);
    expect(seen[1]?.sql).toMatch(/event_kind_code=30/); expect(seen[1]?.sql).toMatch(/event_kind_code=70/); expect(seen[1]?.sql).toMatch(/event_kind_code=80/);
    expect(seen[1]?.sql).not.toMatch(/paise|recovery_case/);
  });
  it('states an absent source for devices and seats separately and emits no zero', async () => {
    const out = await readRecoveryReport(tx([]), request(), now);
    expect(out.result.figures).toEqual([]);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['source:device', 'source:seat']);
    for (const o of out.result.omissions) expect(o.reason).toMatch(/no zero and no duration was emitted/);
  });
  it('where nothing has come back, the recovered count and the mean are omissions, never zero', async () => {
    const out = await readRecoveryReport(tx([row('device', 'm1'), row('seat', 's1', { expires_at: '2026-09-08T05:00:00.000000Z', lapsed: true })]), request(), now);
    expect(keys(out)).toEqual([
      ['Devices', 'Marked pending retrieval on a verified exit', 1, null], ['Devices', 'Still pending retrieval', 1, null],
      ['Devices by department', 'Marked pending retrieval on a verified exit', 'Lab', 1, null], ['Devices by department', 'Still pending retrieval', 'Lab', 1, null],
      ['Seats', 'Reclaim proposed on a verified exit', 1, null], ['Seats', 'Proposal lapsed, seat not reclaimed', 1, null],
      ['Seats by department', 'Reclaim proposed on a verified exit', 'Lab', 1, null], ['Seats by department', 'Proposal lapsed, seat not reclaimed', 'Lab', 1, null]]);
    expect(out.result.figures.some(f => f.count === 0 || f.metric)).toBe(false);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['recovered:device', 'recovered:seat', 'clock', 'coverage', 'department_grain', 'money']);
    expect(out.result.omissions[0]?.reason).toMatch(/absent figure, not a zero/);
  });
  it('shows the SQL mean in seconds per unit and per department, devices and seats never blended', async () => {
    const out = await readRecoveryReport(tx([
      row('device', 'm1', back(172800, 216000, 172800)), row('device', 'm2', { department: 'Ops', ...back(259200, 216000, 259200) }), row('device', 'm3', { department: 'Ops', mean_all: 216000, mean_department: 259200 }),
      row('seat', 's1', back(3600, 3600))]), request(), now);
    const figure = (...key: string[]) => out.result.figures.find(f => f.key === JSON.stringify(key));
    expect(figure('Devices', 'Received back')?.count).toBe(2);
    expect(figure('Devices', 'Mean time to recovery')).toMatchObject({ count: 2, metric: { value: 216000, unit: 'seconds' } });
    expect(figure('Devices by department', 'Mean time to recovery', 'Ops')).toMatchObject({ count: 1, metric: { value: 259200, unit: 'seconds' } });
    expect(figure('Devices by department', 'Still pending retrieval', 'Ops')?.count).toBe(1);
    expect(figure('Seats', 'Mean time to recovery')).toMatchObject({ count: 1, metric: { value: 3600, unit: 'seconds' } });
    expect(out.members.get(JSON.stringify(['Seats', 'Seat reclaimed']))?.[0]).toMatchObject({ id: 's1', kind: 'exit_recovery_seat', fields: { product_id: 'figma', seconds_to_recovery: 3600, hr_date_of_exit: '2026-08-31' } });
    expect(out.members.get(JSON.stringify(['Devices', 'Received back']))?.[0]).toMatchObject({ id: 'm1', kind: 'exit_recovery_device', fields: { asset_tag: 'ORG-1', received_at: '2026-09-03T05:00:00.000000Z', receipt_corrected: 'no' } });
  });
  it('counts a corrected or backdated receipt as recovered but leaves it out of the mean, and says so', async () => {
    const out = await readRecoveryReport(tx([row('device', 'm1', { ...back(0, 0), seconds: null, corrected: true, mean_all: null, mean_department: null }),
      row('device', 'm2', { ...back(-60, 0), mean_all: null, mean_department: null })]), request(), now);
    expect(out.result.figures.find(f => f.key === JSON.stringify(['Devices', 'Received back']))?.count).toBe(2);
    expect(out.result.figures.some(f => f.metric)).toBe(false);
    expect(out.result.omissions.map(o => o.marker)).toEqual(['duration:device', 'duration_exclusions:device', 'source:seat', 'clock', 'coverage', 'department_grain', 'money']);
    expect(out.result.omissions[1]?.reason).toMatch(/2 recovered record/);
  });
  it('refuses a partial read past the source limit', async () => {
    const out = await readRecoveryReport(tx(Array.from({ length: 5001 }, (_, i) => row('device', `m${i}`))), request(), now);
    expect([out.result.figures, out.result.omissions.map(o => o.marker)]).toEqual([[], ['source_limit']]);
  });
  it('exports figures, the seconds metric and omissions to CSV with no money column', async () => {
    const csv = renderReportCsv((await readRecoveryReport(tx([row('device', 'm1', back(172800, 172800))]), request(), now)).result);
    expect(csv).toMatch(/figure_key,count,metric_value,metric_unit,metric_label,computed_at,evidence_refs\n/);
    expect(csv).toMatch(/,1,172800,seconds,Mean time from start to recovery,/);
    expect(csv).toMatch(/OMITTED money/); expect(csv).toMatch(/exit_recovery_device/); expect(csv).not.toMatch(/amount_paise/);
  });

  it('reads each leaver signal once on a hashable key and gives a reclaim only to the latest proposal before it', () => {
    // The plan and both behaviours are proven on real PostgreSQL in rehearse-r4-report-r22-recovery-time.mjs; this pins the shape.
    expect(RECOVERY_SOURCE.match(/people_movement_event/g)).toHaveLength(2);
    expect(RECOVERY_SOURCE).toContain("e.event_id::text=split_part(m.external_id,':',2)");
    expect(RECOVERY_SOURCE).toContain('e.event_id::text=q.leaver_signal_id');
    expect(RECOVERY_SOURCE).not.toMatch(/\(SELECT payload/);
    expect(RECOVERY_SOURCE).toMatch(/nxt\.event_kind_code=30[^)]*\(nxt\.recorded_at,nxt\.event_id\)>\(q\.recorded_at,q\.event_id\) AND nxt\.recorded_at<=r\.recorded_at/);
  });
});
