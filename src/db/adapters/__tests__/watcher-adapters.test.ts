// watcher-adapters.test.ts — a capturing fake Queryable/DbHandle, no live
// database, no ssh. Asserts: the SQL names the right table and columns, params
// land in the right order, bigint/Date mapping round-trips, and errors from the
// db propagate untranslated (translation is the service's job, not the
// adapter's).

import { describe, expect, it } from 'vitest';
import type { DbHandle, Queryable } from '../../pool.js';
import {
  createhrmsSyncQueries,
  createReconciliationDb,
  createReminderEngineDb,
  createSyncHealthDb,
} from '../watcher-adapters.js';
import type { BreakerTransitionRow, SyncRunRow } from '../../../services/sync-health.js';
import { REMINDER_EVENT_SEND, REMINDER_EVENT_SNOOZE, type ReminderEventRow } from '../../../services/reminder-engine.js';
import type {
  DiscrepancyEventRow,
  ReconciliationAccuracyReportRow,
  ReconciliationCycleClosureRow,
  ReconciliationCycleRow,
  ReconciliationObservationRow,
} from '../../../services/reconciliation.js';
import type { MovementEventInsert, NormalizedEmployeeRow, SyncStateUpdateInput } from '../../../services/hrms-sync.js';

// ---------------------------------------------------------------------------
// The capturing fake — records every (text, values) call, replays canned
// results FIFO, or throws when a canned entry is an Error.
// ---------------------------------------------------------------------------

type QueryResult = Readonly<{ rows: readonly Record<string, unknown>[]; rowCount: number | null }>;

function sql(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

class FakeQueryable implements Queryable {
  readonly calls: Array<{ text: string; values: readonly unknown[] }> = [];
  private readonly responses: Array<QueryResult | Error>;

  constructor(responses: Array<QueryResult | Error> = []) {
    this.responses = responses;
  }

  async query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values: values ?? [] });
    const next = this.responses.shift();
    if (next === undefined) {
      return { rows: [], rowCount: 0 };
    }
    if (next instanceof Error) {
      throw next;
    }
    return { rows: next.rows as any[], rowCount: next.rowCount };
  }
}

class FakeDbHandle extends FakeQueryable implements DbHandle {
  transactionCalls = 0;

  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    this.transactionCalls += 1;
    return fn(this);
  }

  async end(): Promise<void> {}
}

const ok = (rows: readonly Record<string, unknown>[] = [], rowCount: number | null = rows.length): QueryResult => ({
  rows,
  rowCount,
});

// ===========================================================================
// createSyncHealthDb — M12 rows, bound parameters and untranslated DB errors.
// ===========================================================================

describe('createSyncHealthDb', () => {
  // Test-only sentinels; these do not assign production vocabulary values.
  const run: SyncRunRow = {
    sync_run_id: '00000000-0000-4000-8000-000000000001',
    source_code: "source' OR true --",
    started_at: new Date('2026-09-07T00:00:00.000Z'),
    finished_at: new Date('2026-09-07T00:01:00.000Z'),
    outcome_code: 30001,
    rows_seen: 0,
    breaker_verdict_code: null,
    error_code: null,
    idempotency_key: "key' OR true --",
  };
  const transition: BreakerTransitionRow = {
    breaker_transition_id: '00000000-0000-4000-8000-000000000002',
    source_code: run.source_code,
    sync_run_id: run.sync_run_id,
    breaker_state_code: 30002,
    breaker_reason_code: null,
    transitioned_at: run.finished_at,
  };

  it('round-trips UTC/null/code fields and keeps source and idempotency values out of SQL', async () => {
    const rawRun = { ...run, outcome_code: '30001', rows_seen: '0' };
    const rawTransition = { ...transition, breaker_state_code: '30002' };
    const fake = new FakeQueryable([
      ok(), ok(), ok([rawRun]), ok([rawTransition]), ok([rawRun]), ok([rawRun]),
    ]);
    const adapter = createSyncHealthDb(fake);

    await adapter.insertSyncRun(run);
    await adapter.insertBreakerTransition(transition);
    await expect(adapter.listSyncRuns(run.source_code)).resolves.toEqual([run]);
    await expect(adapter.listBreakerTransitions(run.source_code)).resolves.toEqual([transition]);
    await expect(adapter.findSyncRun(run.sync_run_id)).resolves.toEqual(run);
    await expect(adapter.findSyncRunByIdempotencyKey(run.idempotency_key)).resolves.toEqual(run);

    expect(fake.calls[0].values).toEqual([
      run.sync_run_id, run.source_code, run.started_at, run.finished_at, run.outcome_code,
      run.rows_seen, null, null, run.idempotency_key,
    ]);
    expect(fake.calls[1].values).toEqual([
      transition.breaker_transition_id, run.source_code, run.sync_run_id,
      transition.breaker_state_code, null, transition.transitioned_at,
    ]);
    expect(fake.calls.slice(2).map(call => call.values)).toEqual([
      [run.source_code], [run.source_code], [run.sync_run_id], [run.idempotency_key],
    ]);
    for (const call of fake.calls) {
      expect(call.text).not.toContain(run.source_code);
      expect(call.text).not.toContain(run.idempotency_key);
    }
  });

  it('returns absent rows only after successful empty queries', async () => {
    const adapter = createSyncHealthDb(new FakeQueryable());
    await expect(adapter.listSyncRuns('absent')).resolves.toEqual([]);
    await expect(adapter.listBreakerTransitions('absent')).resolves.toEqual([]);
    await expect(adapter.findSyncRun(run.sync_run_id)).resolves.toBeNull();
    await expect(adapter.findSyncRunByIdempotencyKey('absent')).resolves.toBeNull();
  });

  it('propagates the original database failure from all six operations', async () => {
    const failure = Object.assign(new Error('database unavailable'), { code: '08006' });
    const adapter = createSyncHealthDb(new FakeQueryable(Array(6).fill(failure)));
    await expect(adapter.insertSyncRun(run)).rejects.toBe(failure);
    await expect(adapter.insertBreakerTransition(transition)).rejects.toBe(failure);
    await expect(adapter.listSyncRuns(run.source_code)).rejects.toBe(failure);
    await expect(adapter.listBreakerTransitions(run.source_code)).rejects.toBe(failure);
    await expect(adapter.findSyncRun(run.sync_run_id)).rejects.toBe(failure);
    await expect(adapter.findSyncRunByIdempotencyKey(run.idempotency_key)).rejects.toBe(failure);
  });
});

// ===========================================================================
// createReminderEngineDb — over the applied reminder_event table.
// ===========================================================================

describe('createReminderEngineDb', () => {
  const sendRow: ReminderEventRow = {
    reminder_event_id: 'evt-1',
    event_type_code: REMINDER_EVENT_SEND,
    exception_row_id: 'exc-1',
    rung: 1,
    channel: 'dm',
    recipient: 'holder-1',
    actor_kind_code: null,
    actor_id: null,
    reason_code: null,
    snooze_until: null,
    cleared_by_event_id: null,
    idempotency_key: 'exc-1:1:2026-08-24',
    event_at: new Date('2026-08-24T10:00:00.000Z'),
    recorded_at: new Date('2026-08-24T10:00:01.000Z'),
  };

  it('insertReminderEvent: names reminder_event and passes params in column order', async () => {
    const fake = new FakeQueryable([ok()]);
    const adapter = createReminderEngineDb(fake);

    await adapter.insertReminderEvent(sendRow);

    expect(fake.calls).toHaveLength(1);
    const [call] = fake.calls;
    expect(call.text).toContain('INSERT INTO reminder_event');
    expect(call.text).toContain('reminder_event_id');
    expect(call.values).toEqual([
      sendRow.reminder_event_id,
      sendRow.event_type_code,
      sendRow.exception_row_id,
      sendRow.rung,
      sendRow.channel,
      sendRow.recipient,
      sendRow.actor_kind_code,
      sendRow.actor_id,
      sendRow.reason_code,
      sendRow.snooze_until,
      sendRow.cleared_by_event_id,
      sendRow.idempotency_key,
      sendRow.event_at,
      sendRow.recorded_at,
    ]);
  });

  it('findSendByIdempotencyKey: filters on idempotency_key AND event_type_code = 10, maps the row back', async () => {
    const fake = new FakeQueryable([
      ok([
        {
          reminder_event_id: sendRow.reminder_event_id,
          event_type_code: '10', // pg SMALLINT can arrive as a numeric-looking value; adapter must Number() it
          exception_row_id: sendRow.exception_row_id,
          rung: '1',
          channel: sendRow.channel,
          recipient: sendRow.recipient,
          actor_kind_code: null,
          actor_id: null,
          reason_code: null,
          snooze_until: null,
          cleared_by_event_id: null,
          idempotency_key: sendRow.idempotency_key,
          event_at: sendRow.event_at,
          recorded_at: sendRow.recorded_at,
        },
      ]),
    ]);
    const adapter = createReminderEngineDb(fake);

    const found = await adapter.findSendByIdempotencyKey(sendRow.idempotency_key as string);

    expect(sql(fake.calls[0].text)).toBe(
      'SELECT reminder_event_id, event_type_code, exception_row_id, rung, channel, recipient, actor_kind_code, actor_id, reason_code, snooze_until, cleared_by_event_id, idempotency_key, event_at, recorded_at FROM reminder_event WHERE idempotency_key = $1 AND event_type_code = $2',
    );
    expect(fake.calls[0].values).toEqual([sendRow.idempotency_key, REMINDER_EVENT_SEND]);
    expect(found).toEqual(sendRow);
    expect(found?.event_type_code).toBe(10); // string '10' -> number 10
    expect(found?.rung).toBe(1); // string '1' -> number 1
  });

  it('findSendByIdempotencyKey: returns null when no row matches', async () => {
    const fake = new FakeQueryable([ok([])]);
    const adapter = createReminderEngineDb(fake);
    await expect(adapter.findSendByIdempotencyKey('missing')).resolves.toBeNull();
  });

  it('listReminderEvents: round-trips a DATE column (snooze_until) to a YYYY-MM-DD string', async () => {
    const snoozeRow: Record<string, unknown> = {
      reminder_event_id: 'evt-2',
      event_type_code: REMINDER_EVENT_SNOOZE,
      exception_row_id: 'exc-1',
      rung: null,
      channel: null,
      recipient: null,
      actor_kind_code: 10,
      actor_id: 'human-1',
      reason_code: 5,
      // node-postgres's default DATE parser returns a JS Date at UTC midnight.
      snooze_until: new Date('2026-09-01T00:00:00.000Z'),
      cleared_by_event_id: null,
      idempotency_key: null,
      event_at: new Date('2026-08-24T11:00:00.000Z'),
      recorded_at: new Date('2026-08-24T11:00:00.000Z'),
    };
    const fake = new FakeQueryable([ok([snoozeRow])]);
    const adapter = createReminderEngineDb(fake);

    const rows = await adapter.listReminderEvents('exc-1');

    expect(fake.calls[0].text).toContain('WHERE exception_row_id = $1');
    expect(fake.calls[0].values).toEqual(['exc-1']);
    expect(rows).toHaveLength(1);
    expect(rows[0].snooze_until).toBe('2026-09-01');
    expect(rows[0].actor_kind_code).toBe(10);
  });

  it('propagates a db error untranslated (no adapter-level translation)', async () => {
    const dbError = new Error('connection terminated unexpectedly');
    const fake = new FakeQueryable([dbError]);
    const adapter = createReminderEngineDb(fake);

    await expect(adapter.listReminderEvents('exc-1')).rejects.toBe(dbError);
  });
});

// ===========================================================================
// createReconciliationDb — over the five applied reconciliation_ tables.
// ===========================================================================

describe('createReconciliationDb', () => {
  const cycleRow: ReconciliationCycleRow = {
    cycle_id: 'cycle-1',
    scope: { sites: ['blr'], asset_filter: null },
    window_start: new Date('2026-08-01T00:00:00.000Z'),
    window_end: new Date('2026-08-08T00:00:00.000Z'),
    opened_by_actor_id: 'itlead-1',
    opened_at: new Date('2026-08-01T00:00:00.000Z'),
  };

  it('insertCycle: names reconciliation_cycle, JSON-stringifies scope, passes the rest positionally', async () => {
    const fake = new FakeDbHandle([ok()]);
    const adapter = createReconciliationDb(fake);

    await adapter.insertCycle(cycleRow);

    const [call] = fake.calls;
    expect(call.text).toContain('INSERT INTO reconciliation_cycle');
    expect(call.values).toEqual([
      cycleRow.cycle_id,
      JSON.stringify(cycleRow.scope),
      cycleRow.window_start,
      cycleRow.window_end,
      cycleRow.opened_by_actor_id,
      cycleRow.opened_at,
    ]);
  });

  it('findCycle: selects by cycle_id and maps the jsonb scope back as an object', async () => {
    const fake = new FakeDbHandle([
      ok([
        {
          cycle_id: cycleRow.cycle_id,
          scope: cycleRow.scope, // pg pre-parses jsonb into a JS object
          window_start: cycleRow.window_start,
          window_end: cycleRow.window_end,
          opened_by_actor_id: cycleRow.opened_by_actor_id,
          opened_at: cycleRow.opened_at,
        },
      ]),
    ]);
    const adapter = createReconciliationDb(fake);

    const found = await adapter.findCycle('cycle-1');

    expect(fake.calls[0].text).toContain('FROM reconciliation_cycle WHERE cycle_id = $1');
    expect(fake.calls[0].values).toEqual(['cycle-1']);
    expect(found).toEqual(cycleRow);
  });

  it('findCycle: returns null when no row matches', async () => {
    const fake = new FakeDbHandle([ok([])]);
    const adapter = createReconciliationDb(fake);
    await expect(adapter.findCycle('missing')).resolves.toBeNull();
  });

  it('insertCycleClosure / findCycleClosure round-trip', async () => {
    const closure: ReconciliationCycleClosureRow = {
      cycle_id: 'cycle-1',
      closed_by_actor_id: 'itlead-1',
      closed_at: new Date('2026-08-08T09:00:00.000Z'),
    };
    const fake = new FakeDbHandle([ok(), ok([closure as unknown as Record<string, unknown>])]);
    const adapter = createReconciliationDb(fake);

    await adapter.insertCycleClosure(closure);
    const found = await adapter.findCycleClosure('cycle-1');

    expect(fake.calls[0].text).toContain('INSERT INTO reconciliation_cycle_closure');
    expect(fake.calls[1].text).toContain('FROM reconciliation_cycle_closure WHERE cycle_id = $1');
    expect(found).toEqual(closure);
  });

  it('insertObservation / listObservationsForCycle: names reconciliation_observation, orders by observed_at', async () => {
    const observation: ReconciliationObservationRow = {
      observation_id: 'obs-1',
      cycle_id: 'cycle-1',
      observation_kind: 'scan',
      serial_normalised: 'SN123',
      location_code: 'blr-hq',
      custodian_person_id: 'person-1',
      observed_at: new Date('2026-08-02T10:00:00.000Z'),
      recorded_at: new Date('2026-08-02T10:00:05.000Z'),
      idempotency_key: 'obs-key-1',
    };
    const fake = new FakeDbHandle([ok(), ok([observation as unknown as Record<string, unknown>])]);
    const adapter = createReconciliationDb(fake);

    await adapter.insertObservation(observation);
    const rows = await adapter.listObservationsForCycle('cycle-1');

    expect(fake.calls[0].text).toContain('INSERT INTO reconciliation_observation');
    expect(fake.calls[1].text).toContain('FROM reconciliation_observation WHERE cycle_id = $1 ORDER BY observed_at');
    expect(rows).toEqual([observation]);
  });

  it('findObservationByIdempotencyKey: filters on idempotency_key', async () => {
    const fake = new FakeDbHandle([ok([])]);
    const adapter = createReconciliationDb(fake);
    await adapter.findObservationByIdempotencyKey('obs-key-1');
    expect(fake.calls[0].text).toContain('WHERE idempotency_key = $1');
    expect(fake.calls[0].values).toEqual(['obs-key-1']);
  });

  it('insertDiscrepancyEvent / listDiscrepancyEventsForCycle: names reconciliation_discrepancy_event, maps discrepancy_type_code to number|null', async () => {
    const raised: DiscrepancyEventRow = {
      discrepancy_event_id: 'disc-1',
      cycle_id: 'cycle-1',
      event_kind: 'raised',
      observation_id: 'obs-1',
      asset_id: null,
      discrepancy_type_code: 3,
      resolves_discrepancy_event_id: null,
      resolved_by_movement_id: null,
      event_at: new Date('2026-08-02T10:00:10.000Z'),
      recorded_at: new Date('2026-08-02T10:00:10.000Z'),
    };
    const fake = new FakeDbHandle([
      ok(),
      ok([{ ...raised, discrepancy_type_code: '3' } as unknown as Record<string, unknown>]),
    ]);
    const adapter = createReconciliationDb(fake);

    await adapter.insertDiscrepancyEvent(raised);
    const rows = await adapter.listDiscrepancyEventsForCycle('cycle-1');

    expect(fake.calls[0].text).toContain('INSERT INTO reconciliation_discrepancy_event');
    expect(fake.calls[1].text).toContain('FROM reconciliation_discrepancy_event WHERE cycle_id = $1 ORDER BY event_at');
    expect(rows).toEqual([raised]);
    expect(rows[0].discrepancy_type_code).toBe(3);
  });

  it('insertAccuracyReport: names reconciliation_accuracy_report', async () => {
    const report: ReconciliationAccuracyReportRow = {
      report_id: 'report-1',
      cycle_id: 'cycle-1',
      matched_count: 90,
      in_scope_count: 100,
      computed_at: new Date('2026-08-08T10:00:00.000Z'),
    };
    const fake = new FakeDbHandle([ok()]);
    const adapter = createReconciliationDb(fake);

    await adapter.insertAccuracyReport(report);

    expect(fake.calls[0].text).toContain('INSERT INTO reconciliation_accuracy_report');
    expect(fake.calls[0].values).toEqual([
      report.report_id,
      report.cycle_id,
      report.matched_count,
      report.in_scope_count,
      report.computed_at,
    ]);
  });

  it('findLatestCompletedCycleReport: joins accuracy_report to cycle_closure, orders newest-first, maps counts to number', async () => {
    const fake = new FakeDbHandle([
      ok([{ cycle_id: 'cycle-1', in_scope_count: '100', computed_at: new Date('2026-08-08T10:00:00.000Z') }]),
    ]);
    const adapter = createReconciliationDb(fake);

    const result = await adapter.findLatestCompletedCycleReport();

    expect(fake.calls[0].text).toContain('FROM reconciliation_accuracy_report ar');
    expect(fake.calls[0].text).toContain('JOIN reconciliation_cycle_closure c ON c.cycle_id = ar.cycle_id');
    expect(fake.calls[0].text).toContain('ORDER BY ar.computed_at DESC');
    expect(result).toEqual({ cycle_id: 'cycle-1', in_scope_count: 100, computed_at: new Date('2026-08-08T10:00:00.000Z') });
  });

  it('findLatestAccuracyReportForCycle: scoped to the cycle, newest computed_at first, counts only — no ratio in SQL', async () => {
    const fake = new FakeDbHandle([
      ok([{ report_id: 'rep-2', cycle_id: 'cycle-1', matched_count: '178', in_scope_count: '194', computed_at: new Date('2026-08-23T04:40:00.000Z') }]),
    ]);
    const adapter = createReconciliationDb(fake);

    const result = await adapter.findLatestAccuracyReportForCycle('cycle-1');

    expect(fake.calls[0].text).toContain('FROM reconciliation_accuracy_report');
    expect(fake.calls[0].text).toContain('WHERE cycle_id = $1');
    expect(fake.calls[0].text).toContain('ORDER BY computed_at DESC');
    expect(fake.calls[0].text).toContain('LIMIT 1');
    expect(fake.calls[0].text).not.toContain('JOIN');
    expect(fake.calls[0].text).not.toMatch(/\/|percent|round/i);
    expect(fake.calls[0].values).toEqual(['cycle-1']);
    expect(result).toEqual({
      report_id: 'rep-2',
      cycle_id: 'cycle-1',
      matched_count: 178,
      in_scope_count: 194,
      computed_at: new Date('2026-08-23T04:40:00.000Z'),
    });
  });

  it('findLatestAccuracyReportForCycle: returns null before the first compute', async () => {
    const fake = new FakeDbHandle([ok([])]);
    const adapter = createReconciliationDb(fake);
    await expect(adapter.findLatestAccuracyReportForCycle('cycle-1')).resolves.toBeNull();
  });

  it('findLatestCompletedCycleReport: returns null when no cycle has completed', async () => {
    const fake = new FakeDbHandle([ok([])]);
    const adapter = createReconciliationDb(fake);
    await expect(adapter.findLatestCompletedCycleReport()).resolves.toBeNull();
  });

  it('transaction: opens exactly one real BEGIN/COMMIT via DbHandle.transaction and hands the callback a working ReconciliationDb', async () => {
    const fake = new FakeDbHandle([ok()]);
    const adapter = createReconciliationDb(fake);

    const result = await adapter.transaction(async (tx) => {
      await tx.insertCycle(cycleRow);
      return 'done';
    });

    expect(result).toBe('done');
    expect(fake.transactionCalls).toBe(1);
    expect(fake.calls[0].text).toContain('INSERT INTO reconciliation_cycle');
  });

  it('transaction: a nested transaction() call inside the callback is a passthrough, not a second BEGIN', async () => {
    const fake = new FakeDbHandle([ok()]);
    const adapter = createReconciliationDb(fake);

    await adapter.transaction(async (tx) => {
      await tx.transaction(async (nested) => {
        await nested.insertCycle(cycleRow);
      });
    });

    expect(fake.transactionCalls).toBe(1); // still exactly one real BEGIN/COMMIT
  });

  it('propagates a db error untranslated', async () => {
    const dbError = new Error('duplicate key value violates unique constraint');
    const fake = new FakeDbHandle([dbError]);
    const adapter = createReconciliationDb(fake);

    await expect(adapter.insertCycle(cycleRow)).rejects.toBe(dbError);
  });
});

// ===========================================================================
// createhrmsSyncQueries — over people_employee, people_movement_event,
// sync_state. recordAuditEvent is still NEEDS_LIVE_WIRE, now because
// AuditEventInput carries no actor -- itam.audit_event itself is applied (M13).
// ===========================================================================

describe('createhrmsSyncQueries', () => {
  const employee: NormalizedEmployeeRow = {
    person_id: 'person-1',
    hrms_employee_id: 'DB-1',
    first_name: 'Asha',
    last_name: 'Rao',
    company_email: 'asha.rao@example.com',
    status: 'active',
    employee_status: 'Active',
    date_of_joining: '2026-01-01',
    date_of_exit: null,
    departments_hierarchy: 'Engineering',
    sub_function: 'Platform',
    designation: 'SDE2',
    office_city: 'Bengaluru',
    office_state: 'Karnataka',
    manager_hrms_id: 'DB-2',
    l2_manager_employee_id: 'DB-3',
    hod_employee_id: 'DB-4',
  };

  it('getAllPreviousRows: selects person_id, status, absent_syncs and maps absent_syncs to number', async () => {
    const fake = new FakeQueryable([ok([{ ...employee, status: 'active', absent_syncs: '2' }])]);
    const adapter = createhrmsSyncQueries(fake);

    const rows = await adapter.getAllPreviousRows();

    expect(fake.calls[0].text).toContain('date_of_joining::text AS date_of_joining');
    expect(fake.calls[0].text).toContain('first_name, last_name, company_email');
    expect(rows).toEqual([{ ...employee, status: 'active', absent_syncs: 2, date_of_exit: null }]);
  });

  it('getExistingPersonId: prefers open external_identity then legacy people_employee', async () => {
    const fakeMapped = new FakeQueryable([ok([{ person_id: 'person-1' }])]);
    const adapterMapped = createhrmsSyncQueries(fakeMapped);
    await expect(adapterMapped.getExistingPersonId('DB-1')).resolves.toBe('person-1');
    expect(fakeMapped.calls[0].text).toContain('FROM external_identity');
    expect(fakeMapped.calls[0].values).toEqual([10, 'DB-1']);

    const fakeLegacy = new FakeQueryable([ok([]), ok([{ person_id: 'person-legacy' }])]);
    const adapterLegacy = createhrmsSyncQueries(fakeLegacy);
    await expect(adapterLegacy.getExistingPersonId('DB-1')).resolves.toBe('person-legacy');
    expect(fakeLegacy.calls[1].text).toContain('WHERE hrms_employee_id = $1');

    const fakeMissing = new FakeQueryable([ok([]), ok([])]);
    const adapterMissing = createhrmsSyncQueries(fakeMissing);
    await expect(adapterMissing.getExistingPersonId('DB-nope')).resolves.toBeNull();
  });

  it('rejects ambiguous open external_identity mappings', async () => {
    const adapter = createhrmsSyncQueries(new FakeQueryable([ok([{ person_id: 'p1' }, { person_id: 'p2' }])]));
    await expect(adapter.getExistingPersonId('DB-1')).rejects.toThrow('ambiguous open hrms external_identity mapping');
  });

  it('rejects ambiguous legacy people_employee hrms IDs', async () => {
    const adapter = createhrmsSyncQueries(new FakeQueryable([ok([]), ok([{ person_id: 'p1' }, { person_id: 'p2' }])]));
    await expect(adapter.getExistingPersonId('DB-1')).rejects.toThrow('ambiguous existing hrms employee ID');
  });

  it('resolves a formerly used ID through recorded history instead of allocating a new person', async () => {
    const fake = new FakeQueryable([ok([]), ok([]), ok([{ person_id: 'historical-person' }])]);
    await expect(createhrmsSyncQueries(fake).getExistingPersonId('DB-1')).resolves.toBe('historical-person');
    expect(fake.calls[2]?.text).toContain('SELECT DISTINCT person_id FROM external_identity');
  });

  it('refuses ambiguous historical identity instead of choosing a holder', async () => {
    const fake = new FakeQueryable([ok([]), ok([]), ok([{ person_id: 'p1' }, { person_id: 'p2' }])]);
    await expect(createhrmsSyncQueries(fake).getExistingPersonId('DB-1')).rejects.toThrow('ambiguous historical hrms identity');
  });

  it('refuses audit delta keys outside the shared serializer allowlist', async () => {
    const fake = new FakeQueryable();
    await expect(createhrmsSyncQueries(fake).recordAuditEvent({ action: 'hrms-sync-upsert', entity_type: 'people_employee', entity_id: 'p1', delta: { status: 'active' }, actor_kind_code: 20, service_identity_code: 10, action_code: 100, entity_type_code: 10 })).rejects.toThrow('serialiser allowlist');
    expect(fake.calls).toEqual([]);
  });

  it('upsertEmployee: refuses ID change, writes employee, bootstraps external_identity', async () => {
    // assertIdentityWritable: mapped ok, open-for-person none, people_employee none;
    // then INSERT employee; then open-check empty; then INSERT external_identity.
    const fake = new FakeQueryable([ok([]), ok([]), ok([]), ok(), ok([]), ok()]);
    const adapter = createhrmsSyncQueries(fake);

    await adapter.upsertEmployee({ ...employee, absent_syncs: 0 });

    const insertCall = fake.calls.find((call) => call.text.includes('INSERT INTO people_employee'));
    expect(insertCall?.text).toContain('ON CONFLICT (person_id) DO UPDATE SET');
    expect(insertCall?.values).toEqual([
      employee.person_id,
      employee.hrms_employee_id,
      employee.first_name,
      employee.last_name,
      employee.company_email,
      employee.status,
      employee.employee_status,
      0,
      employee.date_of_joining,
      employee.date_of_exit,
      employee.departments_hierarchy,
      employee.sub_function,
      employee.designation,
      employee.office_city,
      employee.office_state,
      employee.manager_hrms_id,
      employee.l2_manager_employee_id,
      employee.hod_employee_id,
    ]);
    const identityInsert = fake.calls.find((call) => call.text.includes('INSERT INTO external_identity'));
    expect(identityInsert?.values).toEqual([employee.person_id, 10, employee.hrms_employee_id]);
  });

  it('upsertEmployee: refuses conflicting open mapping to another person', async () => {
    const fake = new FakeQueryable([ok([{ person_id: 'other-person' }])]);
    const adapter = createhrmsSyncQueries(fake);
    await expect(adapter.upsertEmployee({ ...employee, absent_syncs: 0 })).rejects.toThrow(
      'hrms employee ID already mapped to a different person',
    );
  });

  it('upsertEmployee: refuses hrms ID change against open mapping', async () => {
    const fake = new FakeQueryable([ok([]), ok([{ external_id: 'DB-OLD' }])]);
    const adapter = createhrmsSyncQueries(fake);
    await expect(adapter.upsertEmployee({ ...employee, absent_syncs: 0 })).rejects.toThrow(
      'refusing hrms ID change for existing person mapping',
    );
  });

  it('upsertEmployee: refuses historical-ID reuse when the employee already has another ID', async () => {
    const fake = new FakeQueryable([ok([]), ok([]), ok([{ hrms_employee_id: 'DB-CURRENT' }])]);
    await expect(createhrmsSyncQueries(fake).upsertEmployee({ ...employee, absent_syncs: 0 })).rejects.toThrow('refusing hrms ID change for existing person row');
    expect(fake.calls.some((call) => call.text.startsWith('INSERT'))).toBe(false);
  });

  it('markMissing: sets status to missing and the given absent_syncs, keyed by person_id', async () => {
    const fake = new FakeQueryable([ok()]);
    const adapter = createhrmsSyncQueries(fake);

    await adapter.markMissing('person-1', 2);

    expect(fake.calls[0].text).toContain("SET status = $3, absent_syncs = $2 WHERE person_id = $1");
    expect(fake.calls[0].values).toEqual(['person-1', 2, 'missing']);
  });

  it('insertMovementEvent: names people_movement_event and JSON-stringifies payload', async () => {
    const row: MovementEventInsert = {
      event_id: 'evt-1',
      person_id: 'person-1',
      event_type: 'joiner',
      payload: { rejoin: true },
      detected_at: new Date('2026-08-24T09:00:00.000Z'),
    };
    const fake = new FakeQueryable([ok()]);
    const adapter = createhrmsSyncQueries(fake);

    await adapter.insertMovementEvent(row);

    expect(fake.calls[0].text).toContain('INSERT INTO people_movement_event');
    expect(fake.calls[0].values).toEqual([
      row.event_id,
      row.person_id,
      row.event_type,
      JSON.stringify(row.payload),
      row.detected_at,
    ]);
  });

  it('updateSyncState: upserts sync_state keyed on source', async () => {
    const row: SyncStateUpdateInput = {
      source: 'hrms.employee_master',
      last_synced_at: new Date('2026-08-24T09:00:00.000Z'),
      status: 'ok',
      error: null,
      records_synced: 6082,
    };
    const fake = new FakeQueryable([ok()]);
    const adapter = createhrmsSyncQueries(fake);

    await adapter.updateSyncState(row);

    expect(fake.calls[0].text).toContain('INSERT INTO sync_state');
    expect(fake.calls[0].text).toContain('ON CONFLICT (source) DO UPDATE SET');
    expect(fake.calls[0].values).toEqual([
      row.source,
      row.last_synced_at,
      row.status,
      row.error,
      row.records_synced,
    ]);
  });

  it('records hrms sync audit events as the seeded service identity with action 100', async () => {
    const fake = new FakeQueryable();
    const adapter = createhrmsSyncQueries(fake);

    await adapter.recordAuditEvent({ action: 'hrms-sync-upsert', entity_type: 'people_employee', entity_id: 'person-1', delta: {}, actor_kind_code: 20, service_identity_code: 10, action_code: 100, entity_type_code: 10 });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.text).toContain('INSERT INTO audit_event');
    expect(fake.calls[0]?.values).toEqual([
      expect.any(String), 20, 10, 100, 10, 'person-1', '{}',
    ]);
  });

  it('propagates a db error untranslated', async () => {
    const dbError = new Error('relation "people_employee" does not exist');
    const fake = new FakeQueryable([dbError]);
    const adapter = createhrmsSyncQueries(fake);

    await expect(adapter.getAllPreviousRows()).rejects.toBe(dbError);
  });
});
