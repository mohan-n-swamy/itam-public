// swarm-kimi-queues — focused HTTP tests for the S8 queue surface and My work
// (swarm lane kimi-queues, 2026-09-08): GET /api/queues/s8, GET
// /api/queues/mine, and the policy-checked POST /api/queues/:rowId/snooze.
// Fakes mirror the committed people-routes.test.ts pattern; every fixture is
// synthetic and disposable.

import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerPeopleRoutes, type PeopleRouteDeps } from '../routes/people-routes.js';
import {
  QUEUE_OVERDUE_LOANERS,
  REMINDER_EVENT_SEND,
  needsLiveWireCadenceDial,
  type CadenceDial,
  type QueueSourceFact,
  type ReminderEngineDb,
  type ReminderEventRow,
  type S8QueueFactSource,
} from '../../services/reminder-engine.js';
import type { BreakerTransitionRow, SyncCodeTable, SyncHealthDb, SyncRunRow } from '../../services/sync-health.js';

// Reuse the committed suite's own fake builders through its exports where they
// exist; it exports none, so the narrow fakes below mirror its shapes exactly.

function makeReminderDb(rows: ReminderEventRow[] = []): ReminderEngineDb & { rows: ReminderEventRow[] } {
  return {
    rows,
    insertReminderEvent: async (row: ReminderEventRow): Promise<void> => {
      rows.push(row);
    },
    findSendByIdempotencyKey: async (idempotency_key: string): Promise<ReminderEventRow | null> =>
      rows.find((row) => row.event_type_code === REMINDER_EVENT_SEND && row.idempotency_key === idempotency_key) ?? null,
    listReminderEvents: async (exception_row_id: string): Promise<readonly ReminderEventRow[]> =>
      rows.filter((row) => row.exception_row_id === exception_row_id),
  };
}

const SYNC_CODES: SyncCodeTable = {
  codeFor: (vocabulary, alias) => (vocabulary === 'sync_outcome' ? (alias === 'success' ? 10 : 20) : alias === 'open' ? 20 : 10),
  aliasFor: (vocabulary, code) => (vocabulary === 'sync_outcome' ? (code === 10 ? 'success' : 'failure') : code === 20 ? 'open' : 'closed'),
};

function makeSyncHealthDb(runs: readonly SyncRunRow[] = [], transitions: readonly BreakerTransitionRow[] = []): SyncHealthDb {
  return {
    insertSyncRun: async () => {},
    insertBreakerTransition: async () => {},
    listSyncRuns: async (source_code: string) => runs.filter((r) => r.source_code === source_code),
    listBreakerTransitions: async (source_code: string) => transitions.filter((t) => t.source_code === source_code),
    findSyncRun: async (sync_run_id: string) => runs.find((r) => r.sync_run_id === sync_run_id) ?? null,
    findSyncRunByIdempotencyKey: async () => null,
  };
}

const greenRun = (source: string): SyncRunRow => ({
  sync_run_id: `run-${source}`,
  source_code: source,
  started_at: new Date(Date.now() - 60_000),
  finished_at: new Date(Date.now() - 59_000),
  outcome_code: 10,
  rows_seen: 1,
  breaker_verdict_code: null,
  error_code: null,
  idempotency_key: `idem-${source}`,
});

const LOANER_ROW_ID = '11111111-1111-4111-8111-111111111111';

const loanerFact = (): QueueSourceFact => ({
  exception_row_id: LOANER_ROW_ID,
  exception_type_code: QUEUE_OVERDUE_LOANERS,
  first_due_at: '2020-01-01', // long past: overdue under any "today"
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
});

function makeQueueFacts(reminderRows: ReminderEventRow[] = []): S8QueueFactSource {
  return {
    listOverdueLoanerFacts: async () => [loanerFact()],
    listPendingRetrievalFacts: async () => [],
    listWipePendingFacts: async () => [],
    listReminderEventsForRows: async (ids: readonly string[]) =>
      reminderRows.filter((row) => ids.includes(row.exception_row_id)),
  };
}

const permittingDial: CadenceDial = {
  cadenceDaysFor: () => 3,
  snoozePermittedFor: () => true,
  recipientForRung: () => 'holder',
};

/** Only the deps this lane's routes touch are real; the rest are minimal
 * stand-ins borrowed from the committed suite's shapes and never exercised. */
function baseDeps(overrides: Partial<PeopleRouteDeps> = {}): PeopleRouteDeps {
  return {
    resolvePerson: async () => 'EMP-CALLER',
    peopleDb: {
      findPerson: async () => null,
      findLatestSync: async () => null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    staleFeedBoundMs: 60_000,
    loadDueQueueInputs: async () => ({ facts: [], events: [] }),
    reminderDb: makeReminderDb(),
    feedHealth: { db: makeSyncHealthDb([greenRun('hrms.employee_master')]), codes: SYNC_CODES },
    feedSources: ['hrms.employee_master'],
    reconciliationDb: {} as never,
    register: { findInScopeAssets: async () => [], findBySerial: async () => [] },
    discrepancyCodeTable: { codeFor: () => 10 },
    coveragePolicy: { minimumCoveragePercent: () => 0 },
    queueFacts: makeQueueFacts(),
    cadenceDial: permittingDial,
    hrmsSourceCode: 'hrms.employee_master',
    ...overrides,
  };
}

function buildApp(deps: PeopleRouteDeps) {
  const app = Fastify({ logger: false });
  registerPeopleRoutes(app, deps);
  return app;
}

describe('GET /api/queues/s8', () => {
  it('serves the six-queue payload with real source facts and the security queue named unsourced', async () => {
    const res = await buildApp(baseDeps()).inject({ method: 'GET', url: '/api/queues/s8' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.queues.overdue).toHaveLength(1);
    const row = body.queues.overdue[0];
    expect(row.id).toBe(LOANER_ROW_ID);
    expect(row.exception_type_code).toBe(808);
    expect(row.is_overdue).toBe(true);
    expect(row.days_overdue).toBeGreaterThan(0);
    expect(row.holder.person_id).toBe('EMP-9');
    expect(row.asset.serial_number).toBe('SN-1');
    expect(body.queues.security).toEqual([]);
    expect(body.unsourced).toContain('security');
    expect(body.people_feed_trusted).toBe(true);
    expect(typeof body.read_at).toBe('string');
  });

  it('marks the seats queue unsourced when licence-engine detection is not mounted', async () => {
    const res = await buildApp(baseDeps()).inject({ method: 'GET', url: '/api/queues/s8' });
    expect(res.json().unsourced).toContain('seats');
  });

  it('surfaces a red people feed without draining the retrieval queue', async () => {
    const res = await buildApp(
      baseDeps({ feedHealth: { db: makeSyncHealthDb(), codes: SYNC_CODES } }),
    ).inject({ method: 'GET', url: '/api/queues/s8' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.people_feed_trusted).toBe(false);
    // The failed hrms sync is itself a syncs-queue row (watchers.md § 1.2).
    expect(body.queues.syncs).toHaveLength(1);
    expect(body.queues.syncs[0].id).toBe('sync:hrms.employee_master');
  });

  it('501s with the NEEDS_LIVE_WIRE marker when the fact readers are not wired', async () => {
    const res = await buildApp(baseDeps({ queueFacts: undefined })).inject({ method: 'GET', url: '/api/queues/s8' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });

  it('401s when the caller cannot be resolved', async () => {
    const res = await buildApp(
      baseDeps({
        resolvePerson: async () => {
          throw new Error('no session');
        },
      }),
    ).inject({ method: 'GET', url: '/api/queues/s8' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/queues/:rowId/snooze — the policy-checked path', () => {
  const future = '2030-01-01';

  it('records the snooze against the resolved actor when policy permits', async () => {
    const res = await buildApp(baseDeps()).inject({
      method: 'POST',
      url: `/api/queues/${LOANER_ROW_ID}/snooze`,
      payload: { reason_code: 5, snooze_until: future },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.event_type_code).toBe(20);
    expect(body.actor_id).toBe('EMP-CALLER');
    expect(body.reason_code).toBe(5);
  });

  it('the snoozed row still reads overdue on the next queue read — no fake clear', async () => {
    const reminderDb = makeReminderDb();
    const app = buildApp(baseDeps({ reminderDb, queueFacts: makeQueueFacts(reminderDb.rows) }));
    await app.inject({ method: 'POST', url: `/api/queues/${LOANER_ROW_ID}/snooze`, payload: { reason_code: 5, snooze_until: future } });
    const res = await app.inject({ method: 'GET', url: '/api/queues/s8' });
    const row = res.json().queues.overdue[0];
    expect(row.snooze_until).toBe(future);
    expect(row.is_overdue).toBe(true);
    expect(row.cleared).toBe(false);
  });

  it('404s a snooze against a row no live queue carries', async () => {
    const res = await buildApp(baseDeps()).inject({
      method: 'POST',
      url: '/api/queues/99999999-9999-4999-8999-999999999999/snooze',
      payload: { reason_code: 5, snooze_until: future },
    });
    expect(res.statusCode).toBe(404);
  });

  it('422s when policy marks the type non-snoozable', async () => {
    const res = await buildApp(
      baseDeps({ cadenceDial: { ...permittingDial, snoozePermittedFor: () => false } }),
    ).inject({ method: 'POST', url: `/api/queues/${LOANER_ROW_ID}/snooze`, payload: { reason_code: 5, snooze_until: future } });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('SnoozeNotPermittedError');
  });

  it('501s when the policy dial itself is unseeded — unknown policy refuses', async () => {
    const res = await buildApp(baseDeps({ cadenceDial: needsLiveWireCadenceDial() })).inject({
      method: 'POST',
      url: `/api/queues/${LOANER_ROW_ID}/snooze`,
      payload: { reason_code: 5, snooze_until: future },
    });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });

  it.each([
    [{ reason_code: 5 }, 'missing return date'],
    [{ snooze_until: future }, 'missing reason'],
    [{ reason_code: 5, snooze_until: 'not-a-date' }, 'malformed date'],
    [{ reason_code: 5, snooze_until: '2020-01-01' }, 'past return date'],
  ])('422s on invalid snooze input (%s)', async (payload, _label) => {
    const res = await buildApp(baseDeps()).inject({
      method: 'POST',
      url: `/api/queues/${LOANER_ROW_ID}/snooze`,
      payload: payload as Record<string, unknown>,
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('SnoozeReasonMissingError');
  });

  it('501s a snooze against a failed-sync row — sync-health owns that write', async () => {
    const res = await buildApp(
      baseDeps({ feedHealth: { db: makeSyncHealthDb(), codes: SYNC_CODES } }),
    ).inject({
      method: 'POST',
      url: '/api/queues/sync:hrms.employee_master/snooze',
      payload: { reason_code: 5, snooze_until: future },
    });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('sync-health');
  });

  it('401s unauthenticated', async () => {
    const res = await buildApp(
      baseDeps({
        resolvePerson: async () => {
          throw new Error('no session');
        },
      }),
    ).inject({ method: 'POST', url: `/api/queues/${LOANER_ROW_ID}/snooze`, payload: { reason_code: 5, snooze_until: future } });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/queues/mine — My work', () => {
  it('returns rows snoozed by the caller and refuses to invent assignment', async () => {
    const reminderDb = makeReminderDb();
    const app = buildApp(baseDeps({ reminderDb, queueFacts: makeQueueFacts(reminderDb.rows) }));
    await app.inject({ method: 'POST', url: `/api/queues/${LOANER_ROW_ID}/snooze`, payload: { reason_code: 5, snooze_until: '2030-01-01' } });
    const res = await app.inject({ method: 'GET', url: '/api/queues/mine' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.snoozed_by_me.map((row: { id: string }) => row.id)).toEqual([LOANER_ROW_ID]);
    expect(body.assigned_to_me).toBeNull();
    expect(body.assignment_unwired).toBe(true);
  });

  it('excludes rows snoozed by somebody else', async () => {
    const otherSnooze: ReminderEventRow = {
      reminder_event_id: 's1',
      event_type_code: 20,
      exception_row_id: LOANER_ROW_ID,
      rung: null,
      channel: null,
      recipient: null,
      actor_kind_code: 10,
      actor_id: 'EMP-OTHER',
      reason_code: 5,
      snooze_until: '2030-01-01',
      cleared_by_event_id: null,
      idempotency_key: null,
      event_at: new Date(),
      recorded_at: new Date(),
    };
    const app = buildApp(baseDeps({ queueFacts: makeQueueFacts([otherSnooze]) }));
    const res = await app.inject({ method: 'GET', url: '/api/queues/mine' });
    expect(res.json().snoozed_by_me).toEqual([]);
  });
});
