import { describe, it, expect } from 'vitest';
import { readQueueAgeing } from '../report-queue-ageing.js';
import { REPORT_CATALOGUE } from '../report-portal.js';
import { DOMAIN_REPORTS } from '../report-domain-readers.js';
import type { ReportQueryRequest } from '../report-engine.js';
import type { Queryable } from '../../db/pool.js';

const now = new Date('2026-09-20T06:30:00Z'); // 12:00 India, 2026-09-20
const request = (patch: Partial<ReportQueryRequest> = {}): ReportQueryRequest => ({ report_code: 'R18', as_of: '2026-09-20', slice: { dimensions: [] }, requested_by_person_id: 'reader', ...patch } as ReportQueryRequest);
const loanRow = { exception_row_id: '00000000-0000-4000-8000-000000000001', asset_id: 'a', loaner_return_by: '2026-09-17', event_at: new Date('2026-09-01T00:00:00Z'),
  custodian_person_id: 'holder', first_name: 'H', last_name: null, person_status: 'active', date_of_exit: null, serial_number: null, asset_tag: null, model: null, purchase_date: null, ram: null, disk: null };
function tx(seen: string[] = [], cadence: number | null = 24): Queryable {
  return { query: async (sql: string) => {
    seen.push(sql);
    const rows = sql.includes('pg_advisory_xact_lock_shared') ? [{}]
      : sql.includes('FROM itam.policy_publication') ? [{ version_id: 'v1', effective_at: now, published_at: now, values: { 'reminder.escalation_hours': cadence } }]
      : sql.includes('loaner_return_by <') ? [loanRow]
      : sql.includes('FROM asset_current_state') ? []
      : sql.includes('FROM itam.people_employee') ? [{ person_id: 'holder', office_city: 'Bengaluru' }]
      : sql.includes('FROM itam.request_current') ? [{ request_id: 'r1', last_transition_at: '2026-09-19T06:30:00Z', office_city: 'Mumbai' }, { request_id: 'r2', last_transition_at: '2026-09-18T06:30:00Z', office_city: null },
        { request_id: 'r3', last_transition_at: '2026-09-19T06:30:01Z', office_city: 'Mumbai' }]
      : sql.includes('reminder_notification_outbox') ? [{ exception_row_id: 'r2', n: 2 }]
      : sql.includes('code_alias') ? [{ code: 801, alias: 'Approval overdue' }, { code: 808, alias: 'Overdue loaners' }] : null;
    if (rows === null) throw new Error(`unexpected SQL ${sql.slice(0, 50)}`);
    return { rows, rowCount: rows.length };
  } };
}

describe('R18 open-queue ageing', () => {
  it('is catalogued as computable and routed to the domain reader', () => {
    expect(REPORT_CATALOGUE.find(entry => entry.report_code === 'R18')).toMatchObject({ availability: 'computable', omission_reason: null, native_slices: ['city'] });
    expect(DOMAIN_REPORTS.has('R18')).toBe(true);
  });
  it('counts open rows per queue with the oldest age, from source facts only', async () => {
    const { result, members } = await readQueueAgeing(tx(), request(), now);
    expect(result.figures.map(f => [f.key, f.count, f.metric])).toEqual([
      // r3 has been pending one second short of the 24-hour cadence: not overdue, not counted. Age runs from first-due, as for a loan.
      ['["Approval overdue"]', 2, { value: 24 * 3600, unit: 'seconds', label: 'Oldest open row' }],
      // return-by 17 Sep: overdue from 18 Sep 00:00 India, i.e. 2 days 12 hours at 12:00 on 20 Sep
      ['["Overdue loaners"]', 1, { value: 60 * 3600, unit: 'seconds', label: 'Oldest open row' }],
    ]);
    expect(members.get('["Approval overdue"]')!.find(row => row.id === 'r2')!.fields).toMatchObject({ reminder_steps_enqueued: 2, age_seconds: 24 * 3600, first_due_at: '2026-09-19T06:30:00.000Z', city: null });
    expect(members.get('["Approval overdue"]')!.map(row => row.id)).toEqual(['r1', 'r2']);
    expect(JSON.stringify(result)).not.toContain('holder');
    expect(result.omissions.map(o => o.marker)).toEqual(['closed_rows']);
  });
  it('omits the approval queue by name when no cadence is published, and still reports loaners', async () => {
    const { result } = await readQueueAgeing(tx([], null), request(), now);
    expect(result.figures.map(f => f.key)).toEqual(['["Overdue loaners"]']);
    expect(result.omissions.map(o => o.marker)).toEqual(['approval_queue', 'closed_rows']);
    expect(result.omissions[0]!.reason).toContain('reminder.escalation_hours');
  });
  it('filters by city and never returns an unfiltered figure for a row with no city', async () => {
    expect((await readQueueAgeing(tx(), request({ slice: { dimensions: [{ dimension: 'city', value: 'Bengaluru' }] } } as never), now)).result.figures.map(f => [f.key, f.count])).toEqual([['["Overdue loaners"]', 1]]);
    expect((await readQueueAgeing(tx(), request({ slice: { dimensions: [{ dimension: 'city', value: 'Nowhere' }] } } as never), now)).result.figures).toEqual([]);
  });
  it.each([
    [{ as_of: '2026-09-19' }, 'as_of'], [{ as_of: 'soon' }, 'as_of'],
    [{ slice: { dimensions: [{ dimension: 'department', value: 'Ops' }] } }, 'slice:department'],
  ])('omits without reading for %j', async (patch, marker) => {
    const seen: string[] = [];
    expect((await readQueueAgeing(tx(seen), request(), now)).result.figures.length).toBeGreaterThan(0); // positive control
    seen.length = 0;
    const { result } = await readQueueAgeing(tx(seen), request(patch as never), now);
    expect(result.figures).toEqual([]); expect(result.omissions.map(o => o.marker)).toEqual([marker]); expect(seen).toEqual([]);
  });
});
