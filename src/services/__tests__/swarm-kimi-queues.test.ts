// swarm-kimi-queues — focused service tests for the S8 queue readers,
// policy-checked snooze and the My work projection (swarm lane kimi-queues,
// 2026-09-08). Sources: watchers.md § 1 (read/write contract, gates), C24.md
// (reminder_event shape, vocabulary), M21 (queue codes 807-812), NAVIGATION.md
// ("My work — assigned to me, snoozed by me"). All fixtures are synthetic and
// disposable; no value here is a live observation.

import { describe, expect, it } from 'vitest';
import {
  ACTOR_KIND_HUMAN,
  QUEUE_FAILED_SYNCS,
  QUEUE_ORPHAN_SEATS,
  QUEUE_OVERDUE_LOANERS,
  QUEUE_PENDING_RETRIEVAL,
  QUEUE_WIPE_PENDING,
  REMINDER_EVENT_CLEARED,
  REMINDER_EVENT_SNOOZE,
  SnoozeNotPermittedError,
  SnoozeReasonMissingError,
  StaleFeedSuppressedError,
  asserthrmsFeedTrustworthy,
  buildDueEntries,
  buildOrphanSeatEntries,
  buildSyncEntries,
  indiaDayDiff,
  needsLiveWireCadenceDial,
  queueRowUuid,
  recordSnooze,
  snoozeQueueRow,
  snoozedByActorRowIds,
  type CadenceDial,
  type QueueSourceFact,
  type ReminderEngineDb,
  type ReminderEventRow,
  type SnoozeQueueRowInput,
} from '../reminder-engine.js';
import type { SyncCodeTable, SyncHealthDb, SyncRunRow } from '../sync-health.js';

const NOW = new Date('2026-09-08T06:00:00.000Z'); // 11:30 IST — India today is 2026-09-08

function makeReminderDb(rows: ReminderEventRow[] = []): ReminderEngineDb & { rows: ReminderEventRow[] } {
  return {
    rows,
    insertReminderEvent: async (row: ReminderEventRow): Promise<void> => {
      rows.push(row);
    },
    findSendByIdempotencyKey: async (idempotency_key: string): Promise<ReminderEventRow | null> =>
      rows.find((row) => row.idempotency_key === idempotency_key) ?? null,
    listReminderEvents: async (exception_row_id: string): Promise<readonly ReminderEventRow[]> =>
      rows.filter((row) => row.exception_row_id === exception_row_id),
  };
}

const loanerFact = (overrides: Partial<QueueSourceFact> = {}): QueueSourceFact => ({
  exception_row_id: '11111111-1111-4111-8111-111111111111',
  exception_type_code: QUEUE_OVERDUE_LOANERS,
  first_due_at: '2026-09-01',
  holder: { person_id: 'EMP-9', display_name: 'A B', person_status: 'active', date_of_exit: null },
  asset: {
    asset_id: '22222222-2222-4222-8222-222222222222',
    serial_number: 'SN-1',
    asset_tag: 'ORG-0001',
    model: 'MacBook Air',
    purchase_date: '2024-02-01',
    ram: '16 GB',
    disk: '512 GB',
  },
  ...overrides,
});

const permittingDial: CadenceDial = {
  cadenceDaysFor: () => 3,
  snoozePermittedFor: () => true,
  recipientForRung: () => 'holder',
};

describe('buildDueEntries — the projection over source facts and the log', () => {
  it('projects an overdue loaner with real days overdue, holder and asset carried through', () => {
    const [entry] = buildDueEntries([loanerFact()], [], NOW);
    expect(entry.queue).toBe('overdue');
    expect(entry.exception_type_code).toBe(808);
    expect(entry.is_overdue).toBe(true);
    expect(entry.days_overdue).toBe(7);
    expect(entry.holder?.person_id).toBe('EMP-9');
    expect(entry.asset?.serial_number).toBe('SN-1');
    expect(entry.ladder_rung).toBe(0);
    expect(entry.cleared).toBe(false);
  });

  it('a not-yet-due fact is neither overdue nor day-counted', () => {
    const [entry] = buildDueEntries([loanerFact({ first_due_at: '2026-09-10' })], [], NOW);
    expect(entry.is_overdue).toBe(false);
    expect(entry.days_overdue).toBeNull();
  });

  it('a snooze hides the row without touching the source fact — no fake clear', async () => {
    const db = makeReminderDb();
    await recordSnooze(
      db,
      {
        exception_row_id: loanerFact().exception_row_id,
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'EMP-IT' },
        reason_code: 5,
        snooze_until: '2026-09-20',
      },
      NOW,
    );
    const [entry] = buildDueEntries([loanerFact()], db.rows, NOW);
    // Snoozed: visibility postponed. Still overdue, still not cleared — the
    // underlying loaner fact is untouched (watchers.md § 1.3).
    expect(entry.snooze_until).toBe('2026-09-20');
    expect(entry.snooze_reason_code).toBe(5);
    expect(entry.is_overdue).toBe(true);
    expect(entry.cleared).toBe(false);
  });

  it('only a cleared event naming its clearing reference closes the row', () => {
    const clearedEvent: ReminderEventRow = {
      reminder_event_id: 'e1',
      event_type_code: REMINDER_EVENT_CLEARED,
      exception_row_id: loanerFact().exception_row_id,
      rung: null,
      channel: null,
      recipient: null,
      actor_kind_code: null,
      actor_id: null,
      reason_code: null,
      snooze_until: null,
      cleared_by_event_id: '33333333-3333-4333-8333-333333333333',
      idempotency_key: null,
      event_at: NOW,
      recorded_at: NOW,
    };
    const [entry] = buildDueEntries([loanerFact()], [clearedEvent], NOW);
    expect(entry.cleared).toBe(true);
  });

  it('replay is a rebuild: the same facts and log project identically twice', () => {
    const first = buildDueEntries([loanerFact()], [], NOW);
    const second = buildDueEntries([loanerFact()], [], NOW);
    expect(second).toEqual(first);
  });
});

describe('buildSyncEntries — failed syncs arrive from sync-health only', () => {
  it('only red sources become queue rows; a green source is not a row of any kind', () => {
    const entries = buildSyncEntries([
      { source_code: 'hrms.employee_master', health: 'red', health_reason: 'breaker open' },
      { source_code: 'osticket.sync', health: 'green', health_reason: 'last run ok' },
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe('sync:hrms.employee_master');
    expect(entries[0].exception_type_code).toBe(QUEUE_FAILED_SYNCS);
    expect(entries[0].queue).toBe('syncs');
    expect(entries[0].detail).toContain('breaker open');
  });
});

describe('buildOrphanSeatEntries — detection in licence-engine, chase here', () => {
  const seat = { product_id: 'm365-e3', person_id: 'EMP-7', vendor_seat_external_id: 'v-1', orphan_reason: 'date_of_exit_passed' as const };

  it('mints a deterministic UUID per seat so events stick across reads', () => {
    const a = buildOrphanSeatEntries([seat], [], NOW);
    const b = buildOrphanSeatEntries([seat], [], NOW);
    expect(a[0].id).toBe(b[0].id);
    expect(a[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a[0].queue).toBe('seats');
    expect(a[0].exception_type_code).toBe(QUEUE_ORPHAN_SEATS);
    expect(a[0].detail).toBe('m365-e3: date_of_exit_passed');
    // No source carries a due date for an orphan seat; none is invented.
    expect(a[0].days_overdue).toBeNull();
  });

  it('distinct seats never collide', () => {
    const other = buildOrphanSeatEntries([{ ...seat, person_id: 'EMP-8' }], [], NOW);
    expect(buildOrphanSeatEntries([seat], [], NOW)[0].id).not.toBe(other[0].id);
  });
});

describe('queueRowUuid', () => {
  it('is stable and namespace-separated by exception type', () => {
    expect(queueRowUuid(810, 'a:b:c')).toBe(queueRowUuid(810, 'a:b:c'));
    expect(queueRowUuid(810, 'a:b:c')).not.toBe(queueRowUuid(811, 'a:b:c'));
  });
});

describe('snoozeQueueRow — the policy-checked snooze path', () => {
  const input: SnoozeQueueRowInput = {
    exception_row_id: loanerFact().exception_row_id,
    exception_type_code: QUEUE_OVERDUE_LOANERS,
    actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'EMP-IT' },
    reason_code: 5,
    snooze_until: '2026-09-20',
  };

  it('records the snooze when the policy permits it', async () => {
    const db = makeReminderDb();
    const row = await snoozeQueueRow(db, permittingDial, input, NOW);
    expect(row.event_type_code).toBe(REMINDER_EVENT_SNOOZE);
    expect(row.actor_id).toBe('EMP-IT');
    expect(db.rows).toHaveLength(1);
  });

  it('refuses when the policy marks the type non-snoozable', async () => {
    const db = makeReminderDb();
    const refusingDial: CadenceDial = { ...permittingDial, snoozePermittedFor: () => false };
    await expect(snoozeQueueRow(db, refusingDial, input, NOW)).rejects.toBeInstanceOf(SnoozeNotPermittedError);
    expect(db.rows).toHaveLength(0);
  });

  it('unknown policy refuses loudly — the NEEDS_LIVE_WIRE dial throws, nothing is written', async () => {
    const db = makeReminderDb();
    await expect(snoozeQueueRow(db, needsLiveWireCadenceDial(), input, NOW)).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    expect(db.rows).toHaveLength(0);
  });

  it.each(['', 'not-a-date', '2026-13-40', '20-09-2026'])('refuses a malformed return date %j', async (bad) => {
    const db = makeReminderDb();
    await expect(snoozeQueueRow(db, permittingDial, { ...input, snooze_until: bad }, NOW)).rejects.toBeInstanceOf(
      SnoozeReasonMissingError,
    );
    expect(db.rows).toHaveLength(0);
  });

  it('refuses a return date already past — a snooze never retires a row backwards', async () => {
    const db = makeReminderDb();
    await expect(
      snoozeQueueRow(db, permittingDial, { ...input, snooze_until: '2026-09-01' }, NOW),
    ).rejects.toBeInstanceOf(SnoozeReasonMissingError);
    expect(db.rows).toHaveLength(0);
  });

  it('still refuses a snooze without a reason code even when policy permits', async () => {
    const db = makeReminderDb();
    await expect(
      snoozeQueueRow(db, permittingDial, { ...input, reason_code: Number.NaN }, NOW),
    ).rejects.toBeInstanceOf(SnoozeReasonMissingError);
    expect(db.rows).toHaveLength(0);
  });
});

describe('snoozedByActorRowIds — the snoozed-by-me half of My work', () => {
  const rowId = loanerFact().exception_row_id;
  const snoozeEvent = (actor: string, until: string, at: Date = NOW): ReminderEventRow => ({
    reminder_event_id: `s-${actor}-${until}`,
    event_type_code: REMINDER_EVENT_SNOOZE,
    exception_row_id: rowId,
    rung: null,
    channel: null,
    recipient: null,
    actor_kind_code: ACTOR_KIND_HUMAN,
    actor_id: actor,
    reason_code: 5,
    snooze_until: until,
    cleared_by_event_id: null,
    idempotency_key: null,
    event_at: at,
    recorded_at: at,
  });

  it('includes rows whose active snooze belongs to the caller', () => {
    expect([...snoozedByActorRowIds([snoozeEvent('EMP-IT', '2026-09-20')], 'EMP-IT', NOW)]).toEqual([rowId]);
  });

  it("excludes another actor's snooze, an expired snooze, and a snooze superseded by a clear", () => {
    expect(snoozedByActorRowIds([snoozeEvent('EMP-OTHER', '2026-09-20')], 'EMP-IT', NOW).size).toBe(0);
    expect(snoozedByActorRowIds([snoozeEvent('EMP-IT', '2026-09-01')], 'EMP-IT', NOW).size).toBe(0);
    const cleared: ReminderEventRow = {
      ...snoozeEvent('EMP-IT', '2026-09-20'),
      reminder_event_id: 'c1',
      event_type_code: REMINDER_EVENT_CLEARED,
      actor_kind_code: null,
      actor_id: null,
      reason_code: null,
      snooze_until: null,
      cleared_by_event_id: 'evt',
      event_at: new Date('2026-09-08T07:00:00.000Z'),
    };
    expect(snoozedByActorRowIds([snoozeEvent('EMP-IT', '2026-09-20'), cleared], 'EMP-IT', NOW).size).toBe(0);
  });
});

describe('the 1.7 gate — stale HR suppresses person-driven chases', () => {
  const SYNC_CODES: SyncCodeTable = {
    codeFor: (vocabulary, alias) => (vocabulary === 'sync_outcome' ? (alias === 'success' ? 10 : 20) : alias === 'open' ? 20 : 10),
    aliasFor: (vocabulary, code) => (vocabulary === 'sync_outcome' ? (code === 10 ? 'success' : 'failure') : code === 20 ? 'open' : 'closed'),
  };
  const syncDb = (runs: readonly SyncRunRow[]): SyncHealthDb => ({
    insertSyncRun: async () => {},
    insertBreakerTransition: async () => {},
    listSyncRuns: async (source_code: string) => runs.filter((r) => r.source_code === source_code),
    listBreakerTransitions: async () => [],
    findSyncRun: async () => null,
    findSyncRunByIdempotencyKey: async () => null,
  });

  it('a source with no run rows is red from registration, and the suppression throws per row', async () => {
    await expect(
      asserthrmsFeedTrustworthy(
        { syncHealth: { db: syncDb([]), codes: SYNC_CODES }, hrms_source_code: 'hrms.employee_master' },
        loanerFact().exception_row_id,
        NOW,
      ),
    ).rejects.toBeInstanceOf(StaleFeedSuppressedError);
  });
});

describe('indiaDayDiff', () => {
  it('counts calendar days between two dates', () => {
    expect(indiaDayDiff('2026-09-01', '2026-09-08')).toBe(7);
    expect(indiaDayDiff('2026-09-08', '2026-09-08')).toBe(0);
  });
});
