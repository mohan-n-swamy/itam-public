import { describe, it, expect } from 'vitest';
import { dueStep, runReminderSweep, ESCALATION_DIAL, EXIT_DEADLINE_DIAL, UNCODED_FAMILY_MISSING, ReminderRefusedError } from '../reminder-runtime.js';
import type { DbHandle } from '../../db/pool.js';

const at = (iso: string) => new Date(iso);
describe('reminder step derivation', () => {
  it('is not due before first-due, step 1 at first-due, one further step per whole cadence', () => {
    const due = at('2026-09-01T00:00:00Z');
    expect(dueStep(due, at('2026-08-31T23:59:59Z'), 24)).toBeNull();
    expect(dueStep(due, due, 24)).toBe(1);
    expect(dueStep(due, at('2026-09-01T23:59:59Z'), 24)).toBe(1);
    expect(dueStep(due, at('2026-09-02T00:00:00Z'), 24)).toBe(2);
    expect(dueStep(due, at('2026-09-04T12:00:00Z'), 24)).toBe(4);
  });
  it.each([0, -1, 1.5, Number.NaN])('refuses cadence %s instead of assuming one', hours => {
    expect(() => dueStep(at('2026-09-01T00:00:00Z'), at('2026-09-02T00:00:00Z'), hours)).toThrow(/reminder\.escalation_hours must be a positive whole number/);
  });
  it('refuses an unreadable due instant', () => {
    expect(() => dueStep(new Date(Number.NaN), at('2026-09-02T00:00:00Z'), 24)).toThrow(/unreadable/);
  });
});

type Subject = Record<string, unknown>;
function fake(options: { values?: Record<string, unknown> | null; fresh?: boolean; subjects?: Subject[] | (() => Subject[]); waiting?: number; uncoded?: Subject[] }) {
  const outbox: unknown[][] = [], attempts: unknown[][] = [], seen = new Set<string>(), subjectParams: unknown[][] = [], uncodedSql: string[] = [];
  const query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('pg_advisory')) return { rows: [] };
    if (sql.includes('FROM itam.policy_publication')) return { rows: options.values === null ? [] : [{ version_id: 'policy-1', publication_number: 1, previous_version_id: null,
      effective_on: '2026-09-01', effective_at: '2026-09-01T00:00:00Z', published_at: '2026-09-01T00:00:00Z', published_by: 'p', reason: 'r',
      values: options.values ?? { [ESCALATION_DIAL]: 24 }, audit_event_id: 'a', idempotency_key: 'k' }] };
    if (sql.includes('FROM itam.sync_state')) return { rows: options.fresh === false ? [] : [{}] };
    if (sql.startsWith('SELECT count(*)::int AS n FROM itam.asset_current_state')) return { rows: [{ n: options.waiting ?? 0 }] };
    if (sql.includes('f.source_date')) { uncodedSql.push(sql); return { rows: options.uncoded ?? [] }; }
    if (sql.includes('FROM itam.request_current')) subjectParams.push(params);
    if (sql.includes('FROM itam.request_current')) return { rows: typeof options.subjects === 'function' ? options.subjects() : options.subjects ?? [] };
    if (sql.includes('INSERT INTO itam.reminder_notification_outbox')) {
      // The fake honours exactly the conflict target the statement names, so a guard keyed on a derived instant would fail here.
      if (!sql.includes('ON CONFLICT(exception_row_id,pending_since,rung) DO NOTHING')) throw new Error('step dedup must key on the episode anchor');
      const key = `${params[0]}:${new Date(params[10] as string).toISOString()}:${params[2]}`; if (seen.has(key)) return { rows: [] };
      seen.add(key); outbox.push(params); return { rows: [{ notification_id: `n${outbox.length}` }] };
    }
    if (sql.includes('INSERT INTO itam.reminder_notification_attempt')) { attempts.push(params); return { rows: [] }; }
    throw new Error(`unexpected SQL: ${sql.slice(0, 60)}`);
  };
  const db = { query, transaction: async <T>(work: (tx: { query: typeof query }) => Promise<T>) => work({ query }), end: async () => {} } as unknown as DbHandle;
  return { db, outbox, attempts, subjectParams, uncodedSql };
}
const subject = (patch: Subject = {}): Subject => ({ exception_row_id: 'row-1', exception_type_code: 808, first_due_at: '2026-09-10T18:30:00Z', pending_since: '2026-09-01T04:00:00Z',
  recipient_person_id: 'holder', recipient_known: true, recipient_active: true, request_id: null, asset_id: 'asset-1', ...patch });
const now = at('2026-09-12T19:00:00Z');

describe('reminder sweep', () => {
  it('enqueues the current step once and nothing on replay', async () => {
    const f = fake({ subjects: [subject()] });
    expect(await runReminderSweep(f.db, now)).toMatchObject({ enqueued: 1, already_enqueued: 0, escalation_hours: 24, policy_version_id: 'policy-1', reminder_day: '2026-09-13' });
    expect(f.outbox[0]!.slice(0, 4)).toEqual(['row-1', 808, 3, '2026-09-13']);
    expect(await runReminderSweep(f.db, now)).toMatchObject({ enqueued: 0, already_enqueued: 1 });
    expect(f.outbox).toHaveLength(1);
  });
  it('never repeats a step when a republished cadence moves the derived due instant of the same pending episode', async () => {
    let due = '2026-09-11T19:00:00Z'; // pending since 10 Sep 19:00 under a 24-hour cadence
    const f = fake({ subjects: () => [subject({ exception_type_code: 801, request_id: 'row-1', asset_id: null, pending_since: '2026-09-10T19:00:00Z', first_due_at: due })] });
    expect((await runReminderSweep(f.db, now)).enqueued).toBe(1);
    due = '2026-09-12T19:00:00Z'; // same episode, cadence republished to 48: the same step is due again on a later India day
    expect(await runReminderSweep(f.db, at('2026-09-13T19:00:00Z'))).toMatchObject({ enqueued: 0, already_enqueued: 1 });
    expect(f.outbox.map(row => row[2])).toEqual([2]);
  });
  it('counts, never broadcasts, a subject with no recorded recipient', async () => {
    const f = fake({ subjects: [subject({ recipient_person_id: null, recipient_known: false }), subject({ exception_row_id: 'row-2', recipient_known: false })] });
    expect(await runReminderSweep(f.db, now)).toMatchObject({ enqueued: 0, unresolved_recipient: 2 });
    expect(f.outbox).toHaveLength(0);
  });
  it('records a durable skipped outcome for an inactive recipient and leaves a future subject alone', async () => {
    const f = fake({ subjects: [subject({ recipient_active: false }), subject({ exception_row_id: 'row-3', first_due_at: '2026-09-20T00:00:00Z' })] });
    expect(await runReminderSweep(f.db, now)).toMatchObject({ enqueued: 1, skipped_ineligible: 1, not_yet_due: 1 });
    expect(f.attempts).toEqual([['n1']]);
  });
  it('enqueues before refusing: a published cadence is the positive control', async () => {
    expect((await runReminderSweep(fake({ subjects: [subject()] }).db, now)).enqueued).toBe(1);
  });
  it.each([[null], [{}], [{ [ESCALATION_DIAL]: null }], [{ [ESCALATION_DIAL]: '24' }]])('refuses by name when the cadence is unpublished: %j', async values => {
    const f = fake({ values, subjects: [subject()] });
    await expect(runReminderSweep(f.db, now)).rejects.toThrow(/reminder\.escalation_hours is not published/);
    await expect(runReminderSweep(f.db, now)).rejects.toBeInstanceOf(ReminderRefusedError);
    expect(f.outbox).toHaveLength(0);
  });
  it('withholds pending retrieval by key while the exit deadline is unpublished, and derives it once published', async () => {
    const withheld = fake({ waiting: 2 });
    expect(await runReminderSweep(withheld.db, now)).toMatchObject({ withheld: [{ exception_type_code: 809, missing_policy: EXIT_DEADLINE_DIAL, subjects: 2 }], subjects_by_type: {} });
    expect(withheld.subjectParams).toEqual([[24, null]]);
    const published = fake({ values: { [ESCALATION_DIAL]: 24, [EXIT_DEADLINE_DIAL]: 7 }, subjects: [subject({ exception_type_code: 809, recipient_person_id: null, recipient_known: false })] });
    expect(await runReminderSweep(published.db, now)).toMatchObject({ withheld: [], subjects_by_type: { 809: 1 }, unresolved_recipient: 1, enqueued: 0 });
    expect(published.subjectParams).toEqual([[24, 7]]);
  });
  it.each([['7'], [null], [undefined]])('treats exit deadline %j as unpublished, never as a number of days', async days => {
    const f = fake({ values: { [ESCALATION_DIAL]: 24, [EXIT_DEADLINE_DIAL]: days } });
    expect((await runReminderSweep(f.db, now)).withheld).toHaveLength(1);
    expect(f.subjectParams).toEqual([[24, null]]);
  });
  it('counts wipe pending as unresolved and enqueues none: no source names who to chase', async () => {
    const f = fake({ subjects: [subject({ exception_row_id: 'row-811', exception_type_code: 811, recipient_person_id: null, recipient_known: false })] });
    expect(await runReminderSweep(f.db, now)).toMatchObject({ enqueued: 0, unresolved_recipient: 1, subjects_by_type: { 811: 1 } });
    expect(f.outbox).toHaveLength(0);
  });
  it('names the coverage and licence-notice families by source date and gives them no queue code, subject or outbox row', async () => {
    const f = fake({ subjects: [subject()], uncoded: [{ source_date: 'asset.warranty_until', subjects: 3, lapsed: 1 }, { source_date: 'licence_product_term.term_end-notice_period_days', subjects: 2, lapsed: 2 }] });
    const swept = await runReminderSweep(f.db, now);
    expect(swept.uncoded_date_families).toEqual([{ source_date: 'asset.warranty_until', subjects: 3, lapsed: 1, missing: UNCODED_FAMILY_MISSING },
      { source_date: 'licence_product_term.term_end-notice_period_days', subjects: 2, lapsed: 2, missing: UNCODED_FAMILY_MISSING }]);
    expect(swept.subjects_by_type).toEqual({ 808: 1 }); expect(f.outbox).toHaveLength(1);
    // The S8 exception_queue vocabulary closes at 812: no unreserved code is minted in the sweep's SQL or its result.
    expect(f.uncodedSql.join()).not.toMatch(/\b81[3-9]\b/); expect(JSON.stringify(swept)).not.toMatch(/\b81[3-9]\b/);
  });
  it('pauses on a stale people feed', async () => {
    const f = fake({ fresh: false, subjects: [subject()] });
    await expect(runReminderSweep(f.db, now)).rejects.toThrow(/People feed is stale/);
    expect(f.outbox).toHaveLength(0);
  });
});
