// people-routes tests — bare Fastify() + registerPeopleRoutes(app, fakeDeps) +
// app.inject, the house pattern (src/http/__tests__/server.test.ts). Every dep is a
// FAKE of the service-level seam the route calls; the real service functions
// (getPersonCurrent, recordSnooze, recordCleared, computeDueQueue, getFeedHealth,
// openCycle, recordObservation, closeCycle, computeAccuracy) run for real against
// those fakes, so their refusals fire naturally and this file asserts the HTTP
// mapping, not a re-implementation of the service logic.

import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerPeopleRoutes, type PeopleRouteDeps } from '../routes/people-routes.js';
import type {
  MovementEventRow,
  PeopleEmployeeRow,
  PeopleReadDb,
  SyncStateRow,
} from '../../services/people-read.js';
import type { DueFact, ReminderEngineDb, ReminderEventRow } from '../../services/reminder-engine.js';
import { REMINDER_EVENT_SEND } from '../../services/reminder-engine.js';
import type {
  BreakerTransitionRow,
  SyncCodeTable,
  SyncHealthDb,
  SyncRunRow,
} from '../../services/sync-health.js';
import type {
  CoveragePolicy,
  DiscrepancyCodeTable,
  DiscrepancyEventRow,
  ReconciliationAccuracyReportRow,
  ReconciliationCycleClosureRow,
  ReconciliationCycleRow,
  ReconciliationDb,
  ReconciliationObservationRow,
  RegisterAssetProjection,
  RegisterRead,
} from '../../services/reconciliation.js';

// ---------------------------------------------------------------------------
// Fakes — in-memory, no adapter, no db. Each mirrors the shape the matching
// service's own *.test.ts fakes.
// ---------------------------------------------------------------------------

function makePeopleDb(person: PeopleEmployeeRow | null, syncState: SyncStateRow | null): PeopleReadDb {
  return {
    getPersonEmployee: async (): Promise<PeopleEmployeeRow | null> => person,
    gethrmsSyncState: async (): Promise<SyncStateRow | null> => syncState,
    getMovementEvent: async (): Promise<MovementEventRow | null> => null,
  };
}

function makeReminderDb(initial: readonly ReminderEventRow[] = []): ReminderEngineDb & { rows: ReminderEventRow[] } {
  const rows: ReminderEventRow[] = [...initial];
  return {
    rows,
    insertReminderEvent: async (row: ReminderEventRow): Promise<void> => {
      rows.push(row);
    },
    findSendByIdempotencyKey: async (idempotency_key: string): Promise<ReminderEventRow | null> =>
      rows.find(
        (row: ReminderEventRow): boolean =>
          row.event_type_code === REMINDER_EVENT_SEND && row.idempotency_key === idempotency_key,
      ) ?? null,
    listReminderEvents: async (exception_row_id: string): Promise<readonly ReminderEventRow[]> =>
      rows.filter((row: ReminderEventRow): boolean => row.exception_row_id === exception_row_id),
  };
}

const SYNC_CODES: SyncCodeTable = {
  codeFor: (vocabulary, alias) => {
    if (vocabulary === 'sync_outcome') return alias === 'success' ? 10 : 20;
    return alias === 'open' ? 20 : 10;
  },
  aliasFor: (vocabulary, code) => {
    if (vocabulary === 'sync_outcome') return code === 10 ? 'success' : 'failure';
    return code === 20 ? 'open' : 'closed';
  },
};

function makeSyncHealthDb(
  runs: readonly SyncRunRow[] = [],
  transitions: readonly BreakerTransitionRow[] = [],
): SyncHealthDb {
  return {
    insertSyncRun: async (): Promise<void> => {},
    insertBreakerTransition: async (): Promise<void> => {},
    listSyncRuns: async (source_code: string): Promise<readonly SyncRunRow[]> =>
      runs.filter((run: SyncRunRow): boolean => run.source_code === source_code),
    listBreakerTransitions: async (source_code: string): Promise<readonly BreakerTransitionRow[]> =>
      transitions.filter((t: BreakerTransitionRow): boolean => t.source_code === source_code),
    findSyncRun: async (sync_run_id: string): Promise<SyncRunRow | null> =>
      runs.find((run: SyncRunRow): boolean => run.sync_run_id === sync_run_id) ?? null,
    findSyncRunByIdempotencyKey: async (): Promise<SyncRunRow | null> => null,
  };
}

function makeReconciliationDb(): ReconciliationDb & {
  cycles: ReconciliationCycleRow[];
  closures: ReconciliationCycleClosureRow[];
  observations: ReconciliationObservationRow[];
  discrepancies: DiscrepancyEventRow[];
  reports: ReconciliationAccuracyReportRow[];
} {
  const cycles: ReconciliationCycleRow[] = [];
  const closures: ReconciliationCycleClosureRow[] = [];
  const observations: ReconciliationObservationRow[] = [];
  const discrepancies: DiscrepancyEventRow[] = [];
  const reports: ReconciliationAccuracyReportRow[] = [];
  const db: ReconciliationDb & {
    cycles: ReconciliationCycleRow[];
    closures: ReconciliationCycleClosureRow[];
    observations: ReconciliationObservationRow[];
    discrepancies: DiscrepancyEventRow[];
    reports: ReconciliationAccuracyReportRow[];
  } = {
    cycles,
    closures,
    observations,
    discrepancies,
    reports,
    transaction: async <T>(fn: (tx: ReconciliationDb) => Promise<T>): Promise<T> => fn(db),
    insertCycle: async (row: ReconciliationCycleRow): Promise<void> => {
      cycles.push(row);
    },
    findCycle: async (cycle_id: string): Promise<ReconciliationCycleRow | null> =>
      cycles.find((c: ReconciliationCycleRow): boolean => c.cycle_id === cycle_id) ?? null,
    findCycleClosure: async (cycle_id: string): Promise<ReconciliationCycleClosureRow | null> =>
      closures.find((c: ReconciliationCycleClosureRow): boolean => c.cycle_id === cycle_id) ?? null,
    insertCycleClosure: async (row: ReconciliationCycleClosureRow): Promise<void> => {
      closures.push(row);
    },
    findObservationByIdempotencyKey: async (idempotency_key: string): Promise<ReconciliationObservationRow | null> =>
      observations.find((o: ReconciliationObservationRow): boolean => o.idempotency_key === idempotency_key) ?? null,
    insertObservation: async (row: ReconciliationObservationRow): Promise<void> => {
      observations.push(row);
    },
    listObservationsForCycle: async (cycle_id: string): Promise<readonly ReconciliationObservationRow[]> =>
      observations.filter((o: ReconciliationObservationRow): boolean => o.cycle_id === cycle_id),
    insertDiscrepancyEvent: async (row: DiscrepancyEventRow): Promise<void> => {
      discrepancies.push(row);
    },
    listDiscrepancyEventsForCycle: async (cycle_id: string): Promise<readonly DiscrepancyEventRow[]> =>
      discrepancies.filter((d: DiscrepancyEventRow): boolean => d.cycle_id === cycle_id),
    insertAccuracyReport: async (row: ReconciliationAccuracyReportRow): Promise<void> => {
      reports.push(row);
    },
    findLatestCompletedCycleReport: async () => null,
    findLatestAccuracyReportForCycle: async (cycle_id: string): Promise<ReconciliationAccuracyReportRow | null> =>
      reports
        .filter((r: ReconciliationAccuracyReportRow): boolean => r.cycle_id === cycle_id)
        .sort((a: ReconciliationAccuracyReportRow, b: ReconciliationAccuracyReportRow): number => b.computed_at.getTime() - a.computed_at.getTime())[0] ?? null,
  };
  return db;
}

function makeRegister(assets: readonly RegisterAssetProjection[]): RegisterRead {
  return {
    findInScopeAssets: async (): Promise<readonly RegisterAssetProjection[]> => assets,
    findBySerial: async (serial_normalised: string): Promise<readonly RegisterAssetProjection[]> =>
      assets.filter((a: RegisterAssetProjection): boolean => a.serial_normalised === serial_normalised),
  };
}

const DISCREPANCY_CODES: DiscrepancyCodeTable = { codeFor: () => 10 };
const ZERO_FLOOR_COVERAGE_POLICY: CoveragePolicy = { minimumCoveragePercent: () => 0 };

const PERSON: PeopleEmployeeRow = {
  person_id: 'EMP-1',
  first_name: 'A',
  last_name: 'B',
  company_email: 'a@ops.example.org',
  status: 'active',
  date_of_joining: '2020-01-01',
  date_of_exit: null,
  departments_hierarchy: 'Ops',
  sub_function: null,
  designation: 'Engineer',
  office_city: 'Bengaluru',
  office_state: 'KA',
};

function baseDeps(overrides: Partial<PeopleRouteDeps> = {}): PeopleRouteDeps {
  return {
    resolvePerson: async () => 'EMP-CALLER',
    peopleDb: makePeopleDb(PERSON, { source: 'hrms.employee_master', last_synced_at: new Date(), status: 'ok', error: null, records_synced: 1 }),
    staleFeedBoundMs: 60_000,
    loadDueQueueInputs: async () => ({ facts: [], events: [] }),
    reminderDb: makeReminderDb(),
    feedHealth: { db: makeSyncHealthDb(), codes: SYNC_CODES },
    feedSources: [],
    reconciliationDb: makeReconciliationDb(),
    register: makeRegister([]),
    discrepancyCodeTable: DISCREPANCY_CODES,
    coveragePolicy: ZERO_FLOOR_COVERAGE_POLICY,
    ...overrides,
  };
}

function buildApp(deps: PeopleRouteDeps) {
  const app = Fastify({ logger: false });
  registerPeopleRoutes(app, deps);
  return app;
}

// ---------------------------------------------------------------------------
// GET /api/people/:personId
// ---------------------------------------------------------------------------

describe('GET /api/people/:personId', () => {
  it('returns the person with a fresh feed stamp', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({ method: 'GET', url: '/api/people/EMP-1' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.person_id).toBe('EMP-1');
    expect(body.first_name).toBe('A');
    expect(body.status).toBe('active');
    expect(body.feed_stale).toBe(false);
  });

  it('404s when the person is unknown', async () => {
    const app = buildApp(baseDeps({ peopleDb: makePeopleDb(null, null) }));
    const res = await app.inject({ method: 'GET', url: '/api/people/GHOST' });
    expect(res.statusCode).toBe(404);
  });

  it('409s on purpose=authorise past the staleness bound', async () => {
    const staleSync: SyncStateRow = {
      source: 'hrms.employee_master',
      last_synced_at: new Date(Date.now() - 10 * 60_000),
      status: 'ok',
      error: null,
      records_synced: 1,
    };
    const app = buildApp(baseDeps({ peopleDb: makePeopleDb(PERSON, staleSync), staleFeedBoundMs: 1_000 }));
    const res = await app.inject({ method: 'GET', url: '/api/people/EMP-1?purpose=authorise' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('StaleFeedRefusedError');
  });

  it('401s when the caller cannot be resolved', async () => {
    const app = buildApp(
      baseDeps({
        resolvePerson: async () => {
          throw new Error('no session');
        },
      }),
    );
    const res = await app.inject({ method: 'GET', url: '/api/people/EMP-1' });
    expect(res.statusCode).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// GET /api/queues/due
// ---------------------------------------------------------------------------

describe('GET /api/queues/due', () => {
  it('projects computeDueQueue over the injected facts', async () => {
    const fact: DueFact = { exception_row_id: 'ROW-1', exception_type_code: 10, first_due_at: '2020-01-01' };
    const app = buildApp(baseDeps({ loadDueQueueInputs: async () => ({ facts: [fact], events: [] }) }));
    const res = await app.inject({ method: 'GET', url: '/api/queues/due' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveLength(1);
    expect(body[0]).toEqual({
      exception_row_id: 'ROW-1',
      exception_type_code: 10,
      first_due_at: '2020-01-01',
      is_overdue: true,
      ladder_rung: 0,
      last_chase_at: null,
      last_chased_actor: null,
      snooze_until: null,
      snooze_reason_code: null,
      cleared: false,
    });
  });

  it('501s with the NEEDS_LIVE_WIRE marker when the fact loader is unwired', async () => {
    const app = buildApp(
      baseDeps({
        loadDueQueueInputs: async () => {
          throw new Error('NEEDS_LIVE_WIRE: due-fact fan-out is C24a, out of scope here');
        },
      }),
    );
    const res = await app.inject({ method: 'GET', url: '/api/queues/due' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });
});

// ---------------------------------------------------------------------------
// POST /api/queues/:rowId/snooze and /clear
// ---------------------------------------------------------------------------

describe('POST /api/queues/:rowId/snooze', () => {
  it('records a snooze row with the resolved actor', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/queues/ROW-1/snooze',
      payload: { reason_code: 5, snooze_until: '2030-01-01' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.actor_id).toBe('EMP-CALLER');
    expect(body.reason_code).toBe(5);
    expect(body.snooze_until).toBe('2030-01-01');
  });

  it('422s when reason_code and snooze_until are missing — the service refusal, not a schema 400', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({ method: 'POST', url: '/api/queues/ROW-1/snooze', payload: {} });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('SnoozeReasonMissingError');
  });
});

describe('POST /api/queues/:rowId/clear', () => {
  it('records a cleared row', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/queues/ROW-1/clear',
      payload: { cleared_by_event_id: 'EVT-9' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().cleared_by_event_id).toBe('EVT-9');
  });

  it('422s when cleared_by_event_id is missing', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({ method: 'POST', url: '/api/queues/ROW-1/clear', payload: {} });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('ClearedEventMissingReferenceError');
  });
});

// ---------------------------------------------------------------------------
// GET /api/feeds/health
// ---------------------------------------------------------------------------

describe('GET /api/feeds/health', () => {
  it('reports one row per registered source', async () => {
    const finishedAt = new Date('2026-08-20T00:00:00.000Z');
    const run: SyncRunRow = {
      sync_run_id: 'RUN-1',
      source_code: 'hrms.employee_master',
      started_at: finishedAt,
      finished_at: finishedAt,
      outcome_code: 10,
      rows_seen: 5,
      breaker_verdict_code: 10,
      error_code: null,
      idempotency_key: 'k1',
    };
    const app = buildApp(
      baseDeps({
        feedSources: ['hrms.employee_master'],
        feedHealth: { db: makeSyncHealthDb([run], []), codes: SYNC_CODES },
      }),
    );
    const res = await app.inject({ method: 'GET', url: '/api/feeds/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveLength(1);
    expect(body[0].source_code).toBe('hrms.employee_master');
    expect(body[0].health).toBe('green');
    expect(body[0].consecutive_failures).toBe(0);
  });

  it('reports red from registration when a source has no runs', async () => {
    const app = buildApp(baseDeps({ feedSources: ['no-runs-source'] }));
    const res = await app.inject({ method: 'GET', url: '/api/feeds/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()[0].health).toBe('red');
  });
});

// ---------------------------------------------------------------------------
// POST /api/reconciliation/cycles (open)
// ---------------------------------------------------------------------------

describe('POST /api/reconciliation/cycles', () => {
  it('opens a cycle with the resolved actor', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().cycle_id).toBeTruthy();
  });

  it('422s on an invalid window (end before start)', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-02-01T00:00:00Z', window_end: '2026-01-01T00:00:00Z' },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('InvalidCycleWindowError');
  });

  it('400s on an unparseable date', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: 'not-a-date', window_end: '2026-01-01T00:00:00Z' },
    });
    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/reconciliation/cycles/:cycleId/observations
// ---------------------------------------------------------------------------

describe('POST /api/reconciliation/cycles/:cycleId/observations', () => {
  async function openedCycleDeps(register: RegisterRead = makeRegister([])) {
    const reconciliationDb = makeReconciliationDb();
    const deps = baseDeps({ reconciliationDb, register });
    const app = buildApp(deps);
    const openRes = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    const cycle_id = openRes.json().cycle_id as string;
    return { app, cycle_id, deps };
  }

  it('records an observation and raises unknown_asset_found_in_the_field when the register has no match', async () => {
    const { app, cycle_id } = await openedCycleDeps();
    const res = await app.inject({
      method: 'POST',
      url: `/api/reconciliation/cycles/${cycle_id}/observations`,
      payload: {
        observation_kind: 'scan',
        serial_normalised: 'SN1',
        location_code: 'BLR-1',
        observed_at: '2026-01-05T00:00:00Z',
        idempotency_key: 'idem-1',
      },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.observation.serial_normalised).toBe('SN1');
    expect(body.observation.observed_at).toBe('2026-01-05T00:00:00.000Z');
    expect(body.observation.idempotency_key).toBe('idem-1');
    expect(body.discrepancies_raised).toHaveLength(1);
    expect(body.discrepancies_raised[0].discrepancy_type_code).toBe(10);
    expect(body.discrepancies_raised[0].event_at).toBeTruthy();
  });

  it('409s on a repeated idempotency key', async () => {
    const { app, cycle_id } = await openedCycleDeps();
    const payload = {
      observation_kind: 'scan' as const,
      serial_normalised: 'SN2',
      location_code: 'BLR-1',
      observed_at: '2026-01-05T00:00:00Z',
      idempotency_key: 'idem-dup',
    };
    const first = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/observations`, payload });
    expect(first.statusCode).toBe(201);
    const second = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/observations`, payload });
    expect(second.statusCode).toBe(409);
    expect(second.json().error).toBe('ObservationConflictError');
  });

  it('404s when the cycle does not exist', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles/GHOST/observations',
      payload: {
        observation_kind: 'scan',
        serial_normalised: 'SN1',
        location_code: 'BLR-1',
        observed_at: '2026-01-05T00:00:00Z',
        idempotency_key: 'idem-x',
      },
    });
    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/reconciliation/cycles/:cycleId/close
// ---------------------------------------------------------------------------

describe('POST /api/reconciliation/cycles/:cycleId/close', () => {
  it('closes the cycle and returns the accuracy number', async () => {
    const asset: RegisterAssetProjection = {
      asset_id: 'A-1',
      serial_normalised: 'SN1',
      location_code: 'BLR-1',
      custodian_person_id: null,
    };
    const reconciliationDb = makeReconciliationDb();
    const register = makeRegister([asset]);
    const deps = baseDeps({ reconciliationDb, register });
    const app = buildApp(deps);

    const openRes = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    const cycle_id = openRes.json().cycle_id as string;

    await app.inject({
      method: 'POST',
      url: `/api/reconciliation/cycles/${cycle_id}/observations`,
      payload: {
        observation_kind: 'scan',
        serial_normalised: 'SN1',
        location_code: 'BLR-1',
        observed_at: '2026-01-05T00:00:00Z',
        idempotency_key: 'idem-close-1',
      },
    });

    const closeRes = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/close` });
    expect(closeRes.statusCode).toBe(200);
    const body = closeRes.json();
    expect(body.cycle_id).toBe(cycle_id);
    expect(body.matched_count).toBe(1);
    expect(body.in_scope_count).toBe(1);
    expect(body.coverage_percent).toBe(100);
    expect(body.accuracy_percent).toBe(100);
    expect(typeof body.computed_at).toBe('string');
    expect(body.computed_at).toBeTruthy();
  });

  it('404s on an unknown cycle', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({ method: 'POST', url: '/api/reconciliation/cycles/GHOST/close' });
    expect(res.statusCode).toBe(404);
  });

  it('409s on a cycle already closed', async () => {
    const reconciliationDb = makeReconciliationDb();
    const deps = baseDeps({ reconciliationDb });
    const app = buildApp(deps);
    const openRes = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    const cycle_id = openRes.json().cycle_id as string;
    const first = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/close` });
    expect(first.statusCode).toBe(200);
    const second = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/close` });
    expect(second.statusCode).toBe(409);
    expect(second.json().error).toBe('CycleAlreadyClosedError');
  });

  it('422s below the coverage floor', async () => {
    const asset: RegisterAssetProjection = {
      asset_id: 'A-1',
      serial_normalised: 'SN1',
      location_code: 'BLR-1',
      custodian_person_id: null,
    };
    const reconciliationDb = makeReconciliationDb();
    const register = makeRegister([asset]);
    const deps = baseDeps({ reconciliationDb, register, coveragePolicy: { minimumCoveragePercent: () => 100 } });
    const app = buildApp(deps);
    const openRes = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    const cycle_id = openRes.json().cycle_id as string;
    // No observation recorded: coverage stays 0%, below the 100% floor.
    const res = await app.inject({ method: 'POST', url: `/api/reconciliation/cycles/${cycle_id}/close` });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('CoverageFloorRefusedError');
  });
});

// ---------------------------------------------------------------------------
// GET /api/reconciliation/cycles/:cycleId/accuracy — a read of the stored
// report. The writer is the close POST above; this must never write.
// ---------------------------------------------------------------------------

describe('GET /api/reconciliation/cycles/:cycleId/accuracy', () => {
  const report = (cycle_id: string, report_id: string, matched: number, in_scope: number, at: string): ReconciliationAccuracyReportRow => ({
    report_id,
    cycle_id,
    matched_count: matched,
    in_scope_count: in_scope,
    computed_at: new Date(at),
  });

  async function openedCycle(app: ReturnType<typeof buildApp>): Promise<string> {
    const openRes = await app.inject({
      method: 'POST',
      url: '/api/reconciliation/cycles',
      payload: { sites: ['BLR'], window_start: '2026-01-01T00:00:00Z', window_end: '2026-02-01T00:00:00Z' },
    });
    return openRes.json().cycle_id as string;
  }

  it('accuracy read: latest report, writes nothing', async () => {
    const reconciliationDb = makeReconciliationDb();
    const app = buildApp(baseDeps({ reconciliationDb }));
    const cycle_id = await openedCycle(app);
    reconciliationDb.reports.push(report(cycle_id, 'rep-1', 100, 194, '2026-08-20T00:00:00.000Z'));
    reconciliationDb.reports.push(report(cycle_id, 'rep-2', 178, 194, '2026-08-23T04:40:00.000Z'));
    const before = {
      reports: reconciliationDb.reports.length,
      discrepancies: reconciliationDb.discrepancies.length,
      observations: reconciliationDb.observations.length,
      closures: reconciliationDb.closures.length,
    };

    const res = await app.inject({ method: 'GET', url: `/api/reconciliation/cycles/${cycle_id}/accuracy` });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Object.keys(body).sort()).toEqual(['accuracy_percent', 'computed_at', 'cycle_id', 'in_scope_count', 'matched_count', 'report_id']);
    expect(body.report_id).toBe('rep-2');
    expect(body.cycle_id).toBe(cycle_id);
    expect(body.matched_count).toBe(178);
    expect(body.in_scope_count).toBe(194);
    expect(body.accuracy_percent).toBeCloseTo((178 / 194) * 100, 10);
    expect(typeof body.computed_at).toBe('string');
    expect(new Date(body.computed_at).toISOString()).toBe('2026-08-23T04:40:00.000Z');
    expect({
      reports: reconciliationDb.reports.length,
      discrepancies: reconciliationDb.discrepancies.length,
      observations: reconciliationDb.observations.length,
      closures: reconciliationDb.closures.length,
    }).toEqual(before);
  });

  it('accuracy read: unknown cycle is 404 CycleNotFoundError', async () => {
    const app = buildApp(baseDeps());
    const res = await app.inject({ method: 'GET', url: '/api/reconciliation/cycles/no-such-cycle/accuracy' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('CycleNotFoundError');
  });

  it('accuracy read: open cycle with no report is 404 AccuracyNotComputedError, never 0', async () => {
    const reconciliationDb = makeReconciliationDb();
    const app = buildApp(baseDeps({ reconciliationDb }));
    const cycle_id = await openedCycle(app);
    const res = await app.inject({ method: 'GET', url: `/api/reconciliation/cycles/${cycle_id}/accuracy` });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('AccuracyNotComputedError');
    expect(res.json().accuracy_percent).toBeUndefined();
  });

  it('accuracy read: empty scope is 0 percent, never 100', async () => {
    const reconciliationDb = makeReconciliationDb();
    const app = buildApp(baseDeps({ reconciliationDb }));
    const cycle_id = await openedCycle(app);
    reconciliationDb.reports.push(report(cycle_id, 'rep-0', 0, 0, '2026-08-23T04:40:00.000Z'));
    const res = await app.inject({ method: 'GET', url: `/api/reconciliation/cycles/${cycle_id}/accuracy` });
    expect(res.statusCode).toBe(200);
    expect(res.json().accuracy_percent).toBe(0);
  });

  it('accuracy read: guard refusal is 401, no read happens', async () => {
    let reads = 0;
    const reconciliationDb = makeReconciliationDb();
    const spied: ReconciliationDb = {
      ...reconciliationDb,
      findCycle: async (cycle_id: string) => {
        reads += 1;
        return reconciliationDb.findCycle(cycle_id);
      },
    };
    const app = buildApp(baseDeps({ reconciliationDb: spied, resolvePerson: async () => { throw new Error('NEEDS_LIVE_WIRE: guard'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/reconciliation/cycles/c/accuracy' });
    expect(res.statusCode).toBe(401);
    expect(reads).toBe(0);
  });

  it('accuracy read: an unexpected error is a 500 with no message text', async () => {
    const reconciliationDb = makeReconciliationDb();
    const broken: ReconciliationDb = {
      ...reconciliationDb,
      findCycle: async () => { throw new Error('connection reset by peer at 10.0.0.7'); },
    };
    const app = buildApp(baseDeps({ reconciliationDb: broken }));
    const res = await app.inject({ method: 'GET', url: '/api/reconciliation/cycles/c/accuracy' });
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.json())).not.toContain('10.0.0.7');
  });
});
