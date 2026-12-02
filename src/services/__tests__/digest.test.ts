import { beforeEach, describe, expect, it, vi } from 'vitest';

const roles = vi.hoisted(() => ({ current: [10] as number[] }));
vi.mock('../../http/google-auth.js', () => ({ activeEmployee: vi.fn(async (_q: unknown, _email: string, personId: string) => ({ personId, roles: roles.current })) }));
vi.mock('../audit-log.js', () => ({ recordAuditEvent: vi.fn(async () => '00000000-0000-4000-8000-0000000000aa') }));
vi.mock('../../db/adapters/spine-adapters.js', () => ({ createAuditDb: vi.fn(() => ({})) }));

import { createDigests, DIGEST_FAILED, DIGEST_MONTHLY, DIGEST_RENDERED, DIGEST_WEEKLY, DigestRefused } from '../digest.js';
import { recordAuditEvent } from '../audit-log.js';
import { ReportRefusedError } from '../report-portal.js';
import type { ReportQueryRequest, ReportResult } from '../report-engine.js';

const runId = '00000000-0000-4000-8000-000000000001', at = '2026-09-21T04:30:00.123456Z';
type Insert = unknown[];
function fakeDb(state: { rendered?: Record<string, unknown>; earlier?: { period_key: string; content: unknown }; stored?: Record<string, unknown> } = {}) {
  const inserts: Insert[] = []; let transactions = 0; const sql: string[] = [];
  const q = { query: async (text: string, params: unknown[] = []) => {
    sql.push(text);
    if (text.includes('clock_timestamp() AS now')) return { rows: [{ at, period: params[0] === 'YYYY-MM' ? '2026-09' : '2026-W39', as_of: '2026-09-21' }] };
    if (text.includes('pg_advisory_xact_lock')) return { rows: [] };
    if (text.includes('r.period_key=$2')) return { rows: state.rendered ? [state.rendered] : [] };
    if (text.includes('SELECT period_key,content')) return { rows: state.earlier ? [state.earlier] : [] };
    if (text.includes('INSERT INTO itam.digest_run')) { inserts.push(params); return { rows: [] }; }
    if (text.includes('company_email FROM itam.people_employee')) return { rows: [{ company_email: 'it@example.invalid' }] };
    if (text.includes('WHERE r.run_id=$1')) return { rows: state.stored ? [state.stored] : inserts.length ? [{ run_id: inserts.at(-1)![0], digest_kind_code: inserts.at(-1)![1], outcome_code: inserts.at(-1)![5] }] : [] };
    throw Error(`unexpected SQL: ${text}`);
  } };
  return { db: { transaction: async <T,>(fn: (tx: typeof q) => Promise<T>) => { transactions += 1; return fn(q); } } as never, inserts, sql, count: () => transactions };
}
const result = (request: ReportQueryRequest, patch: Partial<ReportResult>): ReportResult =>
  ({ report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [], ...patch });
const figure = (key: string[], value: object) => ({ key: JSON.stringify(key), computed_at: new Date(), evidence_refs: [], ...value });

beforeEach(() => { roles.current = [10]; vi.mocked(recordAuditEvent).mockClear(); });

describe('digest run', () => {
  it('builds the weekly lines from report readers only, states missing readers, and records 6610 under the service actor', async () => {
    const fake = fakeDb(), asked: string[] = [];
    const run = await createDigests(fake.db, { reader: () => ({ run: async request => { asked.push(request.report_code);
      expect(request.requested_by_person_id).toBe('service:digest-engine'); expect(request.as_of).toBe('2026-09-21');
      if (request.report_code === 'R18') return result(request, { figures: [figure(['Overdue loaners'], { count: 3, metric: { value: 86400, unit: 'seconds', label: 'Oldest open row' } })],
        evidence_rows: [{ id: 'x', kind: 'exception_row', fields: { holder: 'ORG-SECRET-PERSON' } }] });
      return result(request, { omissions: [{ marker: `catalogue:${request.report_code}`, reason: `${request.report_code} has no source.` }] }); } }) }).run(DIGEST_WEEKLY);
    expect(asked).toEqual(['R18', 'R22', 'R2', 'R19']); expect(run.replayed).toBe(false);
    expect(fake.inserts).toHaveLength(1);
    const [, kind, period, asAt, , outcome, content, failure] = fake.inserts[0]!;
    expect([kind, period, asAt, outcome, failure]).toEqual([DIGEST_WEEKLY, '2026-W39', at, DIGEST_RENDERED, null]); // the instant stays SQL text with its microseconds
    const stored = JSON.parse(String(content));
    expect(String(content)).not.toContain('ORG-SECRET-PERSON');
    expect(stored.lines[0].text).toBe('Overdue loaners: 3, Oldest open row 86400 seconds; No earlier run to compare with.');
    expect(stored.lines[1].text).toMatch(/^Omitted: No report reader returns loaners out by city/);
    expect(stored.lines[2].text).toBe('Omitted (R22): R22 has no source.');
    expect(stored.lines[3].text).toMatch(/^Omitted: No report reader returns sync health/);
    expect(stored.rendered[0]).toContain('as at 2026-09-21 IST'); expect(stored.rendered.at(-1)).toMatch(/^Slice: All cities/);
    expect(vi.mocked(recordAuditEvent).mock.calls[0]!.slice(1, 5)).toEqual([{ kind: 'service', service_identity: 'digest-engine' }, 710, 710, fake.inserts[0]![0]]);
  });
  it('turns a role-gated money reader into an omission naming the missing reader identity, never a zero', async () => {
    const fake = fakeDb();
    await createDigests(fake.db, { reader: () => ({ run: async request => {
      if (['R10', 'R16', 'R21'].includes(request.report_code)) throw new ReportRefusedError('ReportSourceAccessRefusedError', 403);
      return result(request, { omissions: [{ marker: 'catalogue', reason: `${request.report_code} is not sourced.` }] }); } }) }).run(DIGEST_MONTHLY);
    const stored = JSON.parse(String(fake.inserts[0]![6]));
    expect(fake.inserts[0]![2]).toBe('2026-09');
    expect(stored.rendered[4]).toBe('4. Orphan spend: Omitted: R9 is not sourced.');
    expect(stored.rendered[5]).toMatch(/^5\. Undeployed capital in store-new: Omitted: R10 is omitted: this reader demands a human role/);
    expect(stored.rendered.join('\n')).not.toMatch(/INR 0\.00|: 0\b/);
    expect(stored.rendered[8]).toContain('as of no completed cycle returned by R17');
  });
  it('prints money figures by label and the direction of travel against the earlier recorded run', async () => {
    const earlier = { period_key: '2026-08', content: { lines: [{ reports: [{ report_code: 'R12', figures: [{ key: '["0-1"]', count: 4, amount_paise: null, currency: null, metric: null }] }] }] } };
    const fake = fakeDb({ earlier });
    await createDigests(fake.db, { reader: () => ({ run: async request => result(request, { figures: request.report_code === 'R10' ? [figure(['Bengaluru'], { amount_paise: 1234500n, currency: 'INR' })]
      : request.report_code === 'R12' ? [figure(['0-1'], { count: 6 }), figure(['5+'], { count: 1 })] : [] }) }) }).run(DIGEST_MONTHLY);
    const stored = JSON.parse(String(fake.inserts[0]![6]));
    expect(stored.compared_with_period).toBe('2026-08');
    expect(stored.rendered[5]).toBe('5. Undeployed capital in store-new: Bengaluru: INR 12345.00');
    expect(stored.rendered[6]).toBe('6. Ageing and obsolescence: 0-1: 6 (was 4); 5+: 1 (not in the earlier run)');
    expect(stored.lines[4].reports[0].figures[0].amount_paise).toBe(1234500);
  });
  it('returns the recorded row for a period already rendered without building or writing', async () => {
    const fake = fakeDb({ rendered: { run_id: runId, digest_kind_code: '10', outcome_code: '6610' } }), reader = vi.fn();
    const run = await createDigests(fake.db, { reader }).run(DIGEST_WEEKLY);
    expect(run).toMatchObject({ run_id: runId, outcome_code: DIGEST_RENDERED, replayed: true });
    expect(reader).not.toHaveBeenCalled(); expect(fake.inserts).toHaveLength(0); expect(recordAuditEvent).not.toHaveBeenCalled();
    expect(fake.sql.findIndex(text => text.includes('pg_advisory_xact_lock'))).toBeLessThan(fake.sql.findIndex(text => text.includes('r.period_key=$2')));
  });
  it('records a failed build as a visible 6690 row in its own transaction, with its own audit event and no content', async () => {
    const fake = fakeDb();
    const run = await createDigests(fake.db, { reader: () => ({ run: async () => { throw Error('reader exploded'); } }) }).run(DIGEST_WEEKLY);
    expect(fake.count()).toBe(2); expect(run.outcome_code).toBe(DIGEST_FAILED);
    expect(fake.inserts).toHaveLength(1); expect(fake.inserts[0]!.slice(5, 8)).toEqual([DIGEST_FAILED, null, 'reader exploded']);
    expect(recordAuditEvent).toHaveBeenCalledTimes(1);
  });
  it('refuses an unknown digest kind before opening a transaction', async () => {
    const fake = fakeDb();
    await expect(createDigests(fake.db).run(30 as never)).rejects.toThrow(DigestRefused); expect(fake.count()).toBe(0);
  });
});

describe('digest history reads', () => {
  const monthly = { run_id: runId, digest_kind_code: '20', outcome_code: '6610', content: { lines: [], rendered: ['3. Budget position: INR 5.00'] } };
  it('withholds monthly content from a history reader outside the money roles and states why', async () => {
    const digests = createDigests(fakeDb({ stored: monthly }).db);
    const withheld = await digests.read(runId, 'ORG-IT');
    expect(withheld.content).toBeNull(); expect(withheld.content_withheld_reason).toMatch(/Finance, Leadership and Sysadmin/); expect(withheld.delivery_available).toBe(false);
    roles.current = [70];
    expect(await digests.read(runId, 'ORG-SYS')).toMatchObject({ content: monthly.content, content_withheld_reason: null });
    roles.current = [10, 40];
    expect((await digests.read(runId, 'ORG-BOTH')).content).toEqual(monthly.content);
  });
  it('returns weekly content to IT, and refuses a caller with neither IT nor Sysadmin even when they hold Finance', async () => {
    const digests = createDigests(fakeDb({ stored: { ...monthly, digest_kind_code: '10' } }).db);
    expect((await digests.read(runId, 'ORG-IT')).content).toEqual(monthly.content);
    roles.current = [40];
    await expect(digests.read(runId, 'ORG-FIN')).rejects.toMatchObject({ message: 'DigestAccessRefused', status: 403 });
    await expect(digests.list('ORG-FIN')).rejects.toMatchObject({ status: 403 });
  });
  it('refuses malformed identifiers and paging as 400 and an unknown run as 404', async () => {
    const digests = createDigests(fakeDb().db);
    await expect(digests.read('not-a-run', 'ORG-IT')).rejects.toMatchObject({ status: 400 });
    await expect(digests.list('ORG-IT', { limit: 0 })).rejects.toMatchObject({ status: 400 });
    await expect(digests.list('ORG-IT', { before: 'x' })).rejects.toMatchObject({ status: 400 });
    await expect(digests.read(runId, 'ORG-IT')).rejects.toMatchObject({ message: 'DigestRunUnavailable', status: 404 });
  });
});
