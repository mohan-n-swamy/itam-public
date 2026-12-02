// reminder-engine tests — behaviour plus one assertion per named refusal (house
// rule). The db fake follows sync-health.test.ts's shape: a narrow in-memory
// implementation of the injected interface, no DB.

import { describe, expect, it } from 'vitest';
import {
  ACTOR_KIND_HUMAN,
  ACTOR_KIND_SERVICE,
  asserthrmsFeedTrustworthy,
  ClearedEventMissingReferenceError,
  computeDueQueue,
  needsLiveWireCadenceDial,
  recordCleared,
  recordSend,
  recordSnooze,
  refuseAutoClose,
  RefusedCloseError,
  REMINDER_EVENT_CLEARED,
  REMINDER_EVENT_SEND,
  REMINDER_EVENT_SNOOZE,
  SendIdempotencyConflictError,
  SnoozeReasonMissingError,
  StaleFeedSuppressedError,
  type DueFact,
  type ReminderEngineDb,
  type ReminderEventRow,
} from '../reminder-engine.js';
import type { BreakerTransitionRow, SyncCodeTable, SyncHealthDb, SyncRunRow } from '../sync-health.js';
import { recordSyncRun } from '../sync-health.js';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

type MemoryDb = ReminderEngineDb & Readonly<{ rows: ReminderEventRow[] }>;

function makeDb(): MemoryDb {
  const rows: ReminderEventRow[] = [];
  return {
    rows,
    insertReminderEvent: async (row: ReminderEventRow): Promise<void> => {
      rows.push(row);
    },
    findSendByIdempotencyKey: async (idempotency_key: string): Promise<ReminderEventRow | null> =>
      rows.find(
        (row: ReminderEventRow): boolean => row.event_type_code === REMINDER_EVENT_SEND && row.idempotency_key === idempotency_key,
      ) ?? null,
    listReminderEvents: async (exception_row_id: string): Promise<readonly ReminderEventRow[]> =>
      rows.filter((row: ReminderEventRow): boolean => row.exception_row_id === exception_row_id),
  };
}

// The sync-health fake, reused unmodified from sync-health.test.ts's own pattern,
// so asserthrmsFeedTrustworthy exercises the real getFeedHealth projection.
const SYNC_CODES: SyncCodeTable = {
  codeFor: (vocabulary, alias) => {
    if (vocabulary === 'sync_outcome') return alias === 'success' ? 10 : 20;
    return alias === 'open' ? 20 : 10; // breaker_state
  },
  aliasFor: (vocabulary, code) => {
    if (vocabulary === 'sync_outcome') return code === 10 ? 'success' : 'failure';
    return code === 20 ? 'open' : 'closed';
  },
};

function makeSyncHealthDb(): SyncHealthDb & Readonly<{ runs: SyncRunRow[]; transitions: BreakerTransitionRow[] }> {
  const runs: SyncRunRow[] = [];
  const transitions: BreakerTransitionRow[] = [];
  return {
    runs,
    transitions,
    insertSyncRun: async (row: SyncRunRow): Promise<void> => {
      runs.push(row);
    },
    insertBreakerTransition: async (row: BreakerTransitionRow): Promise<void> => {
      transitions.push(row);
    },
    listSyncRuns: async (source_code: string): Promise<readonly SyncRunRow[]> =>
      runs.filter((row: SyncRunRow): boolean => row.source_code === source_code),
    listBreakerTransitions: async (source_code: string): Promise<readonly BreakerTransitionRow[]> =>
      transitions.filter((row: BreakerTransitionRow): boolean => row.source_code === source_code),
    findSyncRun: async (sync_run_id: string): Promise<SyncRunRow | null> =>
      runs.find((row: SyncRunRow): boolean => row.sync_run_id === sync_run_id) ?? null,
    findSyncRunByIdempotencyKey: async (idempotency_key: string): Promise<SyncRunRow | null> =>
      runs.find((row: SyncRunRow): boolean => row.idempotency_key === idempotency_key) ?? null,
  };
}

const T0 = new Date('2026-08-24T05:00:00.000Z'); // 2026-08-24 10:30 IST

// ---------------------------------------------------------------------------
// recordSend
// ---------------------------------------------------------------------------

describe('reminder-engine: recordSend', () => {
  it('appends one send row carrying every send-shape contract field, keyed by (exception_row_id, rung, day)', async () => {
    const db = makeDb();
    const row = await recordSend(
      db,
      { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@ops.example.org' },
      T0,
    );
    expect(row).toMatchObject({
      event_type_code: REMINDER_EVENT_SEND,
      exception_row_id: 'loaner-1',
      rung: 1,
      channel: 'slack_dm',
      recipient: 'holder@ops.example.org',
      idempotency_key: 'loaner-1:1:2026-08-24',
      actor_kind_code: null,
      actor_id: null,
    });
    expect(db.rows).toHaveLength(1);
  });

  it('refuses a second send for the same (exception_row_id, rung, day) — overlapping runs cannot double-send', async () => {
    const db = makeDb();
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0);
    await expect(
      recordSend(
        db,
        { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x', event_at: new Date('2026-08-24T09:00:00.000Z') },
        T0,
      ),
    ).rejects.toThrow(SendIdempotencyConflictError);
    await expect(
      recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0),
    ).rejects.toThrow('overlapping runs cannot double-send');
    expect(db.rows).toHaveLength(1);
  });

  it('does not conflict across different rungs or different India-calendar days', async () => {
    const db = makeDb();
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0);
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 2, channel: 'slack_dm', recipient: 'manager@x' }, T0);
    await recordSend(
      db,
      { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' },
      new Date('2026-08-25T05:00:00.000Z'),
    );
    expect(db.rows).toHaveLength(3);
  });
});

// ---------------------------------------------------------------------------
// recordSnooze
// ---------------------------------------------------------------------------

describe('reminder-engine: recordSnooze', () => {
  it('appends a snooze row with actor, reason and return date all carried', async () => {
    const db = makeDb();
    const row = await recordSnooze(
      db,
      {
        exception_row_id: 'loaner-1',
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
        reason_code: 10,
        snooze_until: '2026-09-01',
      },
      T0,
    );
    expect(row).toMatchObject({
      event_type_code: REMINDER_EVENT_SNOOZE,
      actor_kind_code: ACTOR_KIND_HUMAN,
      actor_id: 'ItOpsLead',
      reason_code: 10,
      snooze_until: '2026-09-01',
      rung: null,
      channel: null,
    });
  });

  it('refuses without a reason code and a return date — a silent snooze is how a queue becomes a spreadsheet', async () => {
    const db = makeDb();
    await expect(
      recordSnooze(
        db,
        {
          exception_row_id: 'loaner-1',
          actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
          reason_code: NaN,
          snooze_until: '',
        },
        T0,
      ),
    ).rejects.toThrow(SnoozeReasonMissingError);
    await expect(
      recordSnooze(
        db,
        {
          exception_row_id: 'loaner-1',
          actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
          reason_code: 10,
          snooze_until: '',
        },
        T0,
      ),
    ).rejects.toThrow('a silent snooze is how a queue becomes a spreadsheet');
    expect(db.rows).toHaveLength(0);
  });

  it('refuses a snooze with no actor — actor NOT NULL is the same refusal', async () => {
    const db = makeDb();
    await expect(
      recordSnooze(
        db,
        {
          exception_row_id: 'loaner-1',
          actor: { actor_kind_code: ACTOR_KIND_SERVICE, actor_id: '' },
          reason_code: 10,
          snooze_until: '2026-09-01',
        },
        T0,
      ),
    ).rejects.toThrow(SnoozeReasonMissingError);
    expect(db.rows).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// recordCleared
// ---------------------------------------------------------------------------

describe('reminder-engine: recordCleared', () => {
  it('appends a cleared row naming the movement or seat event that removed the condition', async () => {
    const db = makeDb();
    const row = await recordCleared(db, { exception_row_id: 'loaner-1', cleared_by_event_id: 'movement-99' }, T0);
    expect(row).toMatchObject({
      event_type_code: REMINDER_EVENT_CLEARED,
      exception_row_id: 'loaner-1',
      cleared_by_event_id: 'movement-99',
      rung: null,
      actor_kind_code: null,
    });
  });

  it('refuses a cleared row with no naming event — the CHECK this mirrors requires one', async () => {
    const db = makeDb();
    await expect(recordCleared(db, { exception_row_id: 'loaner-1', cleared_by_event_id: '' }, T0)).rejects.toThrow(
      ClearedEventMissingReferenceError,
    );
    expect(db.rows).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// computeDueQueue — the pure projection
// ---------------------------------------------------------------------------

describe('reminder-engine: computeDueQueue', () => {
  const FACT: DueFact = { exception_row_id: 'loaner-1', exception_type_code: 10, first_due_at: '2026-08-01' };

  it('is overdue with rung 0 and no chase history when no events exist yet', () => {
    const [row] = computeDueQueue([FACT], [], T0);
    expect(row).toMatchObject({
      exception_row_id: 'loaner-1',
      is_overdue: true,
      ladder_rung: 0,
      last_chase_at: null,
      last_chased_actor: null,
      snooze_until: null,
      cleared: false,
    });
  });

  it('is not overdue when the due date is still ahead of India-calendar today', () => {
    const future: DueFact = { ...FACT, first_due_at: '2027-01-01' };
    const [row] = computeDueQueue([future], [], T0);
    expect(row.is_overdue).toBe(false);
  });

  it('climbs the ladder rung with each recorded send, never a stored column', async () => {
    const db = makeDb();
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0);
    await recordSend(
      db,
      { exception_row_id: 'loaner-1', rung: 2, channel: 'slack_dm', recipient: 'manager@x' },
      new Date('2026-08-25T05:00:00.000Z'),
    );
    const events = await db.listReminderEvents('loaner-1');
    const [row] = computeDueQueue([FACT], events, new Date('2026-08-26T05:00:00.000Z'));
    expect(row.ladder_rung).toBe(2);
    expect(row.last_chase_at).toEqual(new Date('2026-08-25T05:00:00.000Z'));
    expect(row.last_chased_actor).toBe('manager@x');
  });

  it('is snoozed when the newest event is an unexpired snooze, and carries its reason', async () => {
    const db = makeDb();
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0);
    await recordSnooze(
      db,
      {
        exception_row_id: 'loaner-1',
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
        reason_code: 20,
        snooze_until: '2026-09-01',
      },
      new Date('2026-08-25T05:00:00.000Z'),
    );
    const events = await db.listReminderEvents('loaner-1');
    const [row] = computeDueQueue([FACT], events, new Date('2026-08-26T05:00:00.000Z'));
    expect(row.snooze_until).toBe('2026-09-01');
    expect(row.snooze_reason_code).toBe(20);
  });

  it('is no longer snoozed once the snooze return date has passed', async () => {
    const db = makeDb();
    await recordSnooze(
      db,
      {
        exception_row_id: 'loaner-1',
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
        reason_code: 20,
        snooze_until: '2026-08-20',
      },
      T0,
    );
    const events = await db.listReminderEvents('loaner-1');
    const [row] = computeDueQueue([FACT], events, new Date('2026-08-26T05:00:00.000Z'));
    expect(row.snooze_until).toBeNull();
  });

  it('is no longer snoozed once a later send re-chases the row', async () => {
    const db = makeDb();
    await recordSnooze(
      db,
      {
        exception_row_id: 'loaner-1',
        actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: 'ItOpsLead' },
        reason_code: 20,
        snooze_until: '2026-12-01',
      },
      T0,
    );
    await recordSend(
      db,
      { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' },
      new Date('2026-08-25T05:00:00.000Z'),
    );
    const events = await db.listReminderEvents('loaner-1');
    const [row] = computeDueQueue([FACT], events, new Date('2026-08-26T05:00:00.000Z'));
    expect(row.snooze_until).toBeNull();
    expect(row.ladder_rung).toBe(1);
  });

  it('resets the ladder to 0 after a cleared event, and rung count only counts sends since the clear', async () => {
    const db = makeDb();
    await recordSend(db, { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' }, T0);
    await recordCleared(
      db,
      { exception_row_id: 'loaner-1', cleared_by_event_id: 'movement-1' },
      new Date('2026-08-25T05:00:00.000Z'),
    );
    const clearedOnly = await db.listReminderEvents('loaner-1');
    const [clearedRow] = computeDueQueue([FACT], clearedOnly, new Date('2026-08-26T05:00:00.000Z'));
    expect(clearedRow.cleared).toBe(true);
    expect(clearedRow.ladder_rung).toBe(0);

    await recordSend(
      db,
      { exception_row_id: 'loaner-1', rung: 1, channel: 'slack_dm', recipient: 'holder@x' },
      new Date('2026-08-27T05:00:00.000Z'),
    );
    const afterReopen = await db.listReminderEvents('loaner-1');
    const [reopenedRow] = computeDueQueue([FACT], afterReopen, new Date('2026-08-28T05:00:00.000Z'));
    expect(reopenedRow.cleared).toBe(false);
    expect(reopenedRow.ladder_rung).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// The gate — asserthrmsFeedTrustworthy
// ---------------------------------------------------------------------------

describe('reminder-engine: asserthrmsFeedTrustworthy (the gate, § 1.7)', () => {
  it('resolves silently when the feed reports green', async () => {
    const syncDb = makeSyncHealthDb();
    await recordSyncRun(syncDb, SYNC_CODES, {
      source_code: 'hrms.employee_master',
      outcome: 'success',
      breaker_verdict: 'closed',
      idempotency_key: 'ok-1',
      started_at: T0,
      finished_at: T0,
      rows_seen: 6082,
      error_code: null,
    });
    await expect(
      asserthrmsFeedTrustworthy(
        { syncHealth: { db: syncDb, codes: SYNC_CODES }, hrms_source_code: 'hrms.employee_master' },
        'leaver-1',
        T0,
      ),
    ).resolves.toBeUndefined();
  });

  it('suppresses per row with StaleFeedSuppressedError when the feed has never reported success — red from registration', async () => {
    const syncDb = makeSyncHealthDb();
    await expect(
      asserthrmsFeedTrustworthy(
        { syncHealth: { db: syncDb, codes: SYNC_CODES }, hrms_source_code: 'hrms.employee_master' },
        'leaver-1',
        T0,
      ),
    ).rejects.toThrow(StaleFeedSuppressedError);
    await expect(
      asserthrmsFeedTrustworthy(
        { syncHealth: { db: syncDb, codes: SYNC_CODES }, hrms_source_code: 'hrms.employee_master' },
        'leaver-1',
        T0,
      ),
    ).rejects.toThrow('every exit- and leaver-driven chase is suppressed');
  });

  it('suppresses when the breaker is open, even after a prior successful run', async () => {
    const syncDb = makeSyncHealthDb();
    const run = await recordSyncRun(syncDb, SYNC_CODES, {
      source_code: 'hrms.employee_master',
      outcome: 'success',
      breaker_verdict: 'open',
      idempotency_key: 'ok-1',
      started_at: T0,
      finished_at: T0,
      rows_seen: 6082,
      error_code: null,
    });
    await syncDb.insertBreakerTransition({
      breaker_transition_id: 'bt-1',
      source_code: 'hrms.employee_master',
      sync_run_id: run.sync_run_id,
      breaker_state_code: SYNC_CODES.codeFor('breaker_state', 'open'),
      breaker_reason_code: null,
      transitioned_at: T0,
    });
    await expect(
      asserthrmsFeedTrustworthy(
        { syncHealth: { db: syncDb, codes: SYNC_CODES }, hrms_source_code: 'hrms.employee_master' },
        'leaver-1',
        T0,
      ),
    ).rejects.toThrow(StaleFeedSuppressedError);
  });
});

// ---------------------------------------------------------------------------
// refuseAutoClose
// ---------------------------------------------------------------------------

describe('reminder-engine: refuseAutoClose (§ 1.7 — missing is never closeable)', () => {
  it('always refuses; there is no write path in this module that closes or expires a row', () => {
    expect(() => refuseAutoClose('loaner-1', 'aged out after 90 days')).toThrow(RefusedCloseError);
    expect(() => refuseAutoClose('loaner-1', 'aged out after 90 days')).toThrow('missing is not a closeable state');
  });
});

// ---------------------------------------------------------------------------
// needsLiveWireCadenceDial
// ---------------------------------------------------------------------------

describe('reminder-engine: needsLiveWireCadenceDial (N16, N20/N21 — an unset dial refuses)', () => {
  it('throws NEEDS_LIVE_WIRE on every dial read rather than inventing a cadence, permission or recipient', () => {
    const dial = needsLiveWireCadenceDial();
    expect(() => dial.cadenceDaysFor(10)).toThrow('NEEDS_LIVE_WIRE');
    expect(() => dial.snoozePermittedFor(10)).toThrow('NEEDS_LIVE_WIRE');
    expect(() => dial.recipientForRung(10, 1)).toThrow('NEEDS_LIVE_WIRE');
  });
});
