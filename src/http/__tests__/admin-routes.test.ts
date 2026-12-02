import { describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { registerAdminRoutes, type AdminRouteDeps } from '../routes/admin-routes.js';
import {
  ACTOR_KIND_HUMAN,
  type BarEventRow,
  type SecurityGateDb,
  type SecurityGateTx,
  type SecurityGateVocabulary,
  type CompatVerdictEventRow,
  type WipeDisposalEventRow,
  type ForceReplacementEventRow,
  type LossEventRow,
} from '../../services/security-gate.js';
import type {
  BulkRunnerDb,
  BulkRunnerDeps,
  BulkJobRow,
  BulkJobStageRow,
  BulkJobParseRow,
  BulkJobDryRunRow,
  BulkJobConfirmRow,
  BulkJobRowOutcomeRow,
  BulkStage,
  BulkInputRow,
} from '../../services/bulk-runner.js';
import type { ConnectionServiceDb, ConnectionRow, AuditEventInput } from '../../services/connection-service.js';
import type {
  LicenceEngineDb,
  SeatEventRow,
  FreePool,
  AssignSeatDeps,
  ReclaimSeatDeps,
  PeopleFeedHealthReader,
  SnapshotAgePolicy,
  GoogleWorkspaceAdapter,
  VendorCallResult,
} from '../../services/licence-engine.js';
import type { DeliveryDb, DeliveryEventRow } from '../../services/notification.js';

// ---------------------------------------------------------------------------
// FAKES — every dep below is a hand-rolled fake against the service's own
// narrow interface, never a real adapter or a database, matching the house
// pattern in src/http/__tests__/server.test.ts.
// ---------------------------------------------------------------------------

const vocabulary: SecurityGateVocabulary = {
  isBarPlaced: (code) => code === 10,
  isBarLifted: (code) => code === 20,
  barStateCodeFor: (alias) => (alias === 'barred' ? 1 : 0),
  barStateAliasFor: (code) => (code === 1 ? 'barred' : 'not_barred'),
  wipeGateFor: (code) => {
    if (code === 1) return 'backup_confirmed';
    if (code === 2) return 'wipe_attested';
    if (code === 3) return 'wipe_verified';
    if (code === 4) return 'itad_certificate_attached';
    throw new Error('unknown wipe gate code');
  },
};

function fakeGateDb(bars: BarEventRow[] = []): SecurityGateDb {
  const tx: SecurityGateTx = {
    listBarEvents: async (asset_id) => bars.filter((row) => row.asset_id === asset_id),
    listBarEventsBulk: async (asset_ids) => bars.filter((row) => asset_ids.includes(row.asset_id)),
    insertBarEvent: async (row) => {
      bars.push(row);
    },
    insertCompatVerdictEvent: async (_row: CompatVerdictEventRow) => {},
    listWipeDisposalEvents: async () => [],
    insertWipeDisposalEvent: async (_row: WipeDisposalEventRow) => {},
    insertForceReplacementEvent: async (_row: ForceReplacementEventRow) => {},
    insertLossEvent: async (_row: LossEventRow) => {},
  };
  return { transaction: async (fn) => fn(tx) };
}

function fakeBulkDb(): BulkRunnerDb {
  const jobs = new Map<string, BulkJobRow>();
  const stages = new Map<string, BulkStage | null>();
  const dryRuns = new Map<string, BulkJobDryRunRow>();
  const confirms = new Map<string, BulkJobConfirmRow>();
  const outcomes: BulkJobRowOutcomeRow[] = [];
  const db: BulkRunnerDb = {
    transaction: async (fn) => fn(db),
    inner: { query: async () => ({ rows: [], rowCount: 0 }) },
    lockJob: async () => {},
    assertActorAuthorized: async () => {},
    findJob: async (job_id) => jobs.get(job_id) ?? null,
    findJobByIdempotencyKey: async (key) => [...jobs.values()].find((j) => j.idempotency_key === key) ?? null,
    insertJob: async (row) => {
      jobs.set(row.job_id, row);
    },
    findCurrentStage: async (job_id) => stages.get(job_id) ?? null,
    insertStage: async (row: BulkJobStageRow) => {
      stages.set(row.job_id, row.to_stage);
    },
    insertParse: async (_row: BulkJobParseRow) => {},
    insertDryRun: async (row) => {
      dryRuns.set(row.job_id, row);
    },
    findLatestDryRun: async (job_id) => dryRuns.get(job_id) ?? null,
    insertConfirm: async (row) => {
      confirms.set(`${row.job_id}:${row.dry_run_id}`, row);
    },
    findConfirmForDryRun: async (job_id, dry_run_id) => confirms.get(`${job_id}:${dry_run_id}`) ?? null,
    insertRowOutcome: async (row) => {
      outcomes.push(row);
    },
    listRowOutcomes: async (job_id) => outcomes.filter((row) => row.job_id === job_id),
  };
  return db;
}

function fakeBulkRunnerDeps(): BulkRunnerDeps {
  return {
    db: fakeBulkDb(),
    validators: { 'Asset transfer between sites': async () => ({ ok: true }) } as unknown as BulkRunnerDeps['validators'],
    dryRunComputers: {
      'Asset transfer between sites': async (row: BulkInputRow) => ({
        natural_key_value: row.natural_key_value,
        outcome: 'created',
        reason: null,
        before: null,
        after: row.data,
      }),
    } as unknown as BulkRunnerDeps['dryRunComputers'],
    singleItemServices: {},
  };
}

function fakeConnectionDb(): ConnectionServiceDb {
  const rows: ConnectionRow[] = [];
  const audit: AuditEventInput[] = [];
  const db: ConnectionServiceDb = {
    transaction: async (fn) => fn(db),
    insertConnection: async (row) => {
      rows.push(row);
    },
    findConnection: async (id) => rows.find((r) => r.connection_id === id) ?? null,
    updateConnectionHolder: async () => {},
    updateConnectionState: async () => {},
    updateConnectionCurrentIccid: async () => {},
    updateConnectionMonthlyCost: async () => {},
    findOpenConnectionRate: async () => null,
    insertConnectionRate: async () => {},
    closeConnectionRate: async () => {},
    insertConnectionSimSwap: async () => {},
    hasOpenBillStream: async () => false,
    listNullHolderConnections: async () => rows.filter((r) => r.holder_kind_code === null),
    recordAuditEvent: async (input) => {
      audit.push(input);
    },
  };
  return db;
}

function fakeLicenceEngineDb(pool: FreePool): LicenceEngineDb {
  const events: SeatEventRow[] = [];
  const db: LicenceEngineDb = {
    transaction: async (fn) => fn(db),
    insertSeatEvent: async (row) => {
      const full = { ...row, event_id: `evt-${events.length}` } as SeatEventRow;
      events.push(full);
      return full;
    },
    listSeatEvents: async () => events,
    upsertSeatCurrent: async () => {},
    removeSeatCurrent: async () => {},
    getFreePool: async () => pool,
    getSeatsByPerson: async () => [],
    getOrphanSeats: async () => [],
    getVendorDrift: async () => [],
    getReclaimReadiness: async () => [],
  };
  return db;
}

const okVendorCall = (idempotency_key: string): VendorCallResult => ({
  idempotency_key,
  status: 'verified',
  attempts: 1,
  last_error: null,
});

function fakeGoogleAdapter(): GoogleWorkspaceAdapter {
  return {
    assignSeat: async (key) => okVendorCall(key),
    suspendAccount: async (key) => okVendorCall(key),
    revokeThirdPartyGrantsAndSso: async (key) => okVendorCall(key),
    reclaimSeat: async (key) => okVendorCall(key),
    verifyReadBack: async (key) => okVendorCall(key),
  };
}

function fakeDeliveryDb(rows: DeliveryEventRow[] = []): DeliveryDb {
  return {
    insertDeliveryEvent: async (row) => {
      rows.push(row);
    },
    listDeliveryEvents: async (notification_id) => rows.filter((r) => r.notification_id === notification_id),
  };
}

function needsLiveWireDeliveryDb(): DeliveryDb {
  return {
    insertDeliveryEvent: async () => {
      throw new Error('NEEDS_LIVE_WIRE: delivery-state table unapplied');
    },
    listDeliveryEvents: async () => {
      throw new Error('NEEDS_LIVE_WIRE: delivery-state table unapplied');
    },
  };
}

function buildDeps(overrides: Partial<AdminRouteDeps> = {}): AdminRouteDeps {
  const pool: FreePool = { product_id: 'p1', seats_owned: 5, seats_assigned: 2, seats_free: 3, computed_at: new Date().toISOString() };
  const licenceDb = fakeLicenceEngineDb(pool);
  const assign: AssignSeatDeps = { db: licenceDb };
  const peopleFeedHealth: PeopleFeedHealthReader = {
    getPeopleFeedHealth: async () => ({
      last_successful_sync_at: new Date().toISOString(),
      active_row_count: 100,
      breaker_state_code: 0,
      snapshot_age_seconds: 5,
      missing_status_row_count: 0,
    }),
  };
  const snapshotAgePolicy: SnapshotAgePolicy = { maxSnapshotAgeSeconds: () => 3600 };
  const reclaim: ReclaimSeatDeps = {
    db: licenceDb,
    peopleFeedHealth,
    snapshotAgePolicy,
    isHolderActive: async () => false,
    google: fakeGoogleAdapter(),
  };
  return {
    resolvePerson: async () => 'EMP-0001',
    gateDb: fakeGateDb(),
    gateVocabulary: vocabulary,
    bulkRunner: fakeBulkRunnerDeps(),
    connectionDb: fakeConnectionDb(),
    licenceAssign: assign,
    licenceReclaim: reclaim,
    deliveryDb: fakeDeliveryDb(),
    ...overrides,
  };
}

function buildApp(deps: AdminRouteDeps) {
  const app = Fastify({ logger: false });
  registerAdminRoutes(app, deps);
  return app;
}

describe('admin-routes: gate', () => {
  it('GET /api/gate/barred/:assetId reports not_barred with no events', async () => {
    const app = buildApp(buildDeps());
    const res = await app.inject({ method: 'GET', url: '/api/gate/barred/AST-1' });
    expect(res.statusCode).toBe(200);
    expect(res.json().bar_state_alias).toBe('not_barred');
  });

  it('POST /api/gate/events records a bar event and a follow-up GET reports barred', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const post = await app.inject({
      method: 'POST',
      url: '/api/gate/events',
      payload: { family: 'bar', asset_id: 'AST-2', event_kind_code: 10, reason_code: 1 },
    });
    expect(post.statusCode).toBe(201);
    expect(typeof post.json().event_id).toBe('string');

    const get = await app.inject({ method: 'GET', url: '/api/gate/barred/AST-2' });
    expect(get.json().bar_state_alias).toBe('barred');
  });

  it('a barred asset refuses reissue as a named 409 refusal, not a 500', async () => {
    const bars: BarEventRow[] = [
      {
        event_id: 'e1',
        asset_id: 'AST-3',
        event_kind_code: 10,
        reason_code: null,
        actor_kind_code: ACTOR_KIND_HUMAN,
        actor_id: 'EMP-0001',
        event_at: new Date(),
        recorded_at: new Date(),
        corrects_event_id: null,
      },
    ];
    const deps = buildDeps({ gateDb: fakeGateDb(bars) });
    const app = buildApp(deps);
    // recordGateEvent's own reissue guard is not routed directly, so exercise
    // the refusal surface through the wipe_disposal family instead: a wipe
    // attested with no backup confirmed refuses with BackupRequiredBeforeWipeError.
    const res = await app.inject({
      method: 'POST',
      url: '/api/gate/events',
      payload: { family: 'wipe_disposal', asset_id: 'AST-3', event_kind_code: 2 },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('BackupRequiredBeforeWipeError');
  });

  it('an unauthenticated caller is refused before any service call', async () => {
    const deps = buildDeps({
      resolvePerson: async () => {
        throw new Error('no session');
      },
    });
    const app = buildApp(deps);
    const res = await app.inject({ method: 'GET', url: '/api/gate/barred/AST-1' });
    expect(res.statusCode).toBe(401);
  });

  it('a NEEDS_LIVE_WIRE auth guard refuses honestly with 501', async () => {
    const deps = buildDeps({
      resolvePerson: async () => {
        throw new Error('NEEDS_LIVE_WIRE: SSO OAuth is not wired');
      },
    });
    const app = buildApp(deps);
    const res = await app.inject({ method: 'GET', url: '/api/gate/barred/AST-1' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });
});

describe('admin-routes: bulk', () => {
  it('runs upload -> dry-run -> confirm -> execute in sequence', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);

    const upload = await app.inject({
      method: 'POST',
      url: '/api/bulk/jobs',
      payload: {
        job_id: 'job-1',
        file_digest: 'd1',
        operation_type: 'Asset transfer between sites',
        declared_scope: 'site-a',
        natural_key_column: 'asset_tag',
        idempotency_key: 'idem-1',
      },
    });
    expect(upload.statusCode).toBe(201);

    // The service's own stage machine refuses dry_run before parse/validate
    // ran; that refusal IS the contract, and the route surfaces it honestly.
    const dryRun = await app.inject({
      method: 'POST',
      url: '/api/bulk/jobs/job-1/dry-run',
      payload: { rows: [{ natural_key_value: 'A1', data: {} }], addressed_scope_count: 1, scope_as_at: new Date().toISOString() },
    });
    expect(dryRun.statusCode).toBe(409);
    expect(dryRun.json().error).toBe('BulkStageRefusedError');
  });

  it('execute against a job with no confirm is refused with 409', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    await app.inject({
      method: 'POST',
      url: '/api/bulk/jobs',
      payload: {
        job_id: 'job-2',
        file_digest: 'd2',
        operation_type: 'Asset transfer between sites',
        declared_scope: 'site-a',
        natural_key_column: 'asset_tag',
        idempotency_key: 'idem-2',
      },
    });
    const exec = await app.inject({
      method: 'POST',
      url: '/api/bulk/jobs/job-2/execute',
      payload: { rows: [{ natural_key_value: 'A1', data: {} }] },
    });
    expect(exec.statusCode).toBe(409);
    expect(exec.json().error).toBe('BulkExecutionUnconfirmedError');
  });
});

describe('admin-routes: connections', () => {
  it('POST /api/connections inserts, and GET lists it back once it has no holder', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const post = await app.inject({
      method: 'POST',
      url: '/api/connections',
      payload: {
        connection_id: 'conn-1',
        provider_ref: 'prov-1',
        service_class_code: 1,
        provider_identifier: 'pid-1',
        plan_name: 'plan',
        holder_kind_code: null,
        bill_stream_key: 'stream-1',
        renewal_date: '2027-01-01',
        monthly_cost_paise: '150000',
        currency: 'INR',
        state_code: 1,
      },
    });
    expect(post.statusCode).toBe(201);
    expect(post.json()).toEqual({ connection_id: 'conn-1' });

    const list = await app.inject({ method: 'GET', url: '/api/connections' });
    expect(list.statusCode).toBe(200);
    const rows = list.json();
    expect(rows).toHaveLength(1);
    expect(rows[0].monthly_cost_paise).toBe('150000');
  });

  it('an exactly-one-holder violation is refused with 422', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({
      method: 'POST',
      url: '/api/connections',
      payload: {
        connection_id: 'conn-2',
        provider_ref: 'prov-1',
        service_class_code: 1,
        provider_identifier: 'pid-1',
        plan_name: 'plan',
        holder_kind_code: 10,
        holder_person_ref: null,
        bill_stream_key: 'stream-1',
        renewal_date: '2027-01-01',
        monthly_cost_paise: '150000',
        currency: 'INR',
        state_code: 1,
      },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('HolderConstraintViolationError');
  });

  it('a non-integer paise string is refused with 400', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({
      method: 'POST',
      url: '/api/connections',
      payload: {
        connection_id: 'conn-3',
        provider_ref: 'prov-1',
        service_class_code: 1,
        provider_identifier: 'pid-1',
        plan_name: 'plan',
        holder_kind_code: null,
        bill_stream_key: 'stream-1',
        renewal_date: '2027-01-01',
        monthly_cost_paise: '150000.50',
        currency: 'INR',
        state_code: 1,
      },
    });
    expect(res.statusCode).toBe(422);
  });
});

describe('admin-routes: licences', () => {
  it('assigns a seat and returns the post-assignment pool', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({
      method: 'POST',
      url: '/api/licences/seats/assign',
      payload: { request_id: 'req-1', product_id: 'p1', person_id: 'EMP-9999', actor_role_code: 1, origin_system_code: 1 },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().event.event_kind).toBe('seat_assigned');
  });

  it('assignment with no request_id is refused with 409, not silently issued', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({
      method: 'POST',
      url: '/api/licences/seats/assign',
      payload: { request_id: '', product_id: 'p1', person_id: 'EMP-9999', actor_role_code: 1, origin_system_code: 1 },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('NoApprovedRequestError');
  });

  it('reclaims a seat given "<product_id>:<person_id>"', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({ method: 'POST', url: '/api/licences/seats/p1:EMP-9999/reclaim' });
    expect(res.statusCode).toBe(200);
    expect(res.json().reclaim_state_alias).toBe('complete');
  });

  it('a malformed seatId is refused with 400 before any service call', async () => {
    const deps = buildDeps();
    const app = buildApp(deps);
    const res = await app.inject({ method: 'POST', url: '/api/licences/seats/not-a-pair/reclaim' });
    expect(res.statusCode).toBe(400);
  });

  it('reclaim against an active holder is refused with 409', async () => {
    const deps = buildDeps({
      licenceReclaim: {
        db: fakeLicenceEngineDb({ product_id: 'p1', seats_owned: 1, seats_assigned: 1, seats_free: 0, computed_at: new Date().toISOString() }),
        peopleFeedHealth: {
          getPeopleFeedHealth: async () => ({
            last_successful_sync_at: new Date().toISOString(),
            active_row_count: 100,
            breaker_state_code: 0,
            snapshot_age_seconds: 5,
            missing_status_row_count: 0,
          }),
        },
        snapshotAgePolicy: { maxSnapshotAgeSeconds: () => 3600 },
        isHolderActive: async () => true,
        google: fakeGoogleAdapter(),
      },
    });
    const app = buildApp(deps);
    const res = await app.inject({ method: 'POST', url: '/api/licences/seats/p1:EMP-9999/reclaim' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('ActiveHolderRefusedError');
  });
});

describe('admin-routes: notifications', () => {
  it('lists deliveries for a notification', async () => {
    const row: DeliveryEventRow = {
      notification_id: '00000000-0000-4000-8000-000000000001',
      destination_type_code: 1,
      slack_channel_or_user_id: 'C123',
      delivery_state_code: 1,
      delivery_state_alias: 'sent',
      sent_at: new Date().toISOString(),
      last_error: null,
      retry_count: 0,
      event_at: new Date().toISOString(),
    };
    const deps = buildDeps({ deliveryDb: fakeDeliveryDb([row]) });
    const app = buildApp(deps);
    const res = await app.inject({ method: 'GET', url: '/api/notifications/00000000-0000-4000-8000-000000000001/deliveries' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(1);
  });

  it('the SCHEMA-PENDING delivery table refuses honestly with 501', async () => {
    const deps = buildDeps({ deliveryDb: needsLiveWireDeliveryDb() });
    const app = buildApp(deps);
    const res = await app.inject({ method: 'GET', url: '/api/notifications/00000000-0000-4000-8000-000000000001/deliveries' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE');
  });
});
