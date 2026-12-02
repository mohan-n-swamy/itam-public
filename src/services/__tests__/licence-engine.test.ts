// licence-engine tests — behaviour plus one assertion per named refusal
// (house rule). Fakes follow notification.test.ts / sync-health.test.ts:
// narrow in-memory implementations of every injected interface, no DB, no
// live vendor calls.

import { describe, expect, it } from 'vitest';
import { paise } from '../../shared/money.js';
import {
  ActiveHolderRefusedError,
  ActivityReclaimProposeOnlyError,
  AdobeAutoAssignmentDetectedError,
  LICENCE_ENGINE_AUDIT_ACTOR_NAME,
  LICENCE_ENGINE_PROSE_NAME,
  NoApprovedRequestError,
  PoolEmptyError,
  StaleFeedRefusedError,
  VendorCallUnverifiedError,
  assertAdobeAssignable,
  assignSeat,
  getFreePool,
  getOrphanSeats,
  getReclaimReadiness,
  getSeatsByPerson,
  getVendorDrift,
  needsLiveWireAdobeAdapter,
  needsLiveWireAuditSink,
  needsLiveWireGoogleWorkspaceAdapter,
  needsLiveWireLicenceCodeTable,
  needsLiveWireLicenceEngineDb,
  needsLiveWireMicrosoftAdapter,
  needsLiveWirePeopleFeedHealthReader,
  needsLiveWireProductTermReader,
  needsLiveWireReclaimLatencyPolicy,
  needsLiveWireSeatPricingReader,
  needsLiveWireSnapshotAgePolicy,
  noticeDeadline,
  noticeDeadlinePassedUnreviewed,
  proposeActivityReclaim,
  reclaimSeat,
  verifyVendorCall,
  type AdobeAdapter,
  type FreePool,
  type GoogleWorkspaceAdapter,
  type LicenceActorRef,
  type LicenceEngineDb,
  type OrphanSeat,
  type PeopleFeedHealth,
  type PeopleFeedHealthReader,
  type ReclaimReadiness,
  type SeatEventRow,
  type SeatsByPersonRow,
  type SnapshotAgePolicy,
  type VendorCallResult,
  type VendorDrift,
} from '../licence-engine.js';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

const ACTOR: LicenceActorRef = { actor_employee_id: 'P-001', actor_role_code: 10, origin_system_code: 10 };
const T0 = new Date('2026-08-24T04:00:00.000Z');

type MemoryLicenceDb = LicenceEngineDb &
  Readonly<{
    events: SeatEventRow[];
    seatsCurrent: Map<string, unknown>;
    pools: Map<string, FreePool>;
    seatsByPerson: Map<string, SeatsByPersonRow[]>;
    orphans: OrphanSeat[];
    drift: VendorDrift[];
    reclaimReadiness: Map<string, ReclaimReadiness[]>;
  }>;

function makeDb(initialPools: Record<string, FreePool> = {}): MemoryLicenceDb {
  const events: SeatEventRow[] = [];
  const pools = new Map<string, FreePool>(Object.entries(initialPools));
  let eventSeq = 1;

  const db: MemoryLicenceDb = {
    events,
    seatsCurrent: new Map(),
    pools,
    seatsByPerson: new Map(),
    orphans: [],
    drift: [],
    reclaimReadiness: new Map(),
    transaction: async (fn) => fn(db),
    insertSeatEvent: async (row) => {
      const inserted = { ...row, event_id: `evt-${eventSeq++}` } as SeatEventRow;
      events.push(inserted);
      // Reassigning seats_assigned/free on a real assignment/reclaim so the
      // free-pool re-read inside assignSeat/reclaimSeat reflects the append,
      // mirroring "the free-seat count is computed from that projection".
      if (inserted.event_kind === 'seat_assigned') {
        const pool = pools.get(inserted.product_id);
        if (pool) {
          pools.set(inserted.product_id, {
            ...pool,
            seats_assigned: pool.seats_assigned + 1,
            seats_free: pool.seats_free - 1,
          });
        }
      }
      if (inserted.event_kind === 'seat_reclaimed') {
        const pool = pools.get(inserted.product_id);
        if (pool) {
          pools.set(inserted.product_id, {
            ...pool,
            seats_assigned: pool.seats_assigned - 1,
            seats_free: pool.seats_free + 1,
          });
        }
      }
      return inserted;
    },
    listSeatEvents: async (product_id, person_id) =>
      events.filter(
        (e): boolean =>
          ('product_id' in e ? e.product_id === product_id : true) &&
          (person_id ? 'person_id' in e && e.person_id === person_id : true),
      ),
    upsertSeatCurrent: async () => {},
    removeSeatCurrent: async () => {},
    getFreePool: async (product_id) => {
      const pool = pools.get(product_id);
      if (!pool) throw new Error(`test fixture: no pool seeded for '${product_id}'`);
      return pool;
    },
    getSeatsByPerson: async (person_id) => db.seatsByPerson.get(person_id) ?? [],
    getOrphanSeats: async () => db.orphans,
    getVendorDrift: async (vendor_code) => db.drift.filter((d) => d.vendor_code === vendor_code),
    getReclaimReadiness: async (person_id) => db.reclaimReadiness.get(person_id) ?? [],
  };
  return db;
}

function healthyFeed(): PeopleFeedHealth {
  return {
    last_successful_sync_at: T0.toISOString(),
    active_row_count: 6082,
    breaker_state_code: 0,
    snapshot_age_seconds: 60,
    missing_status_row_count: 0,
  };
}

function feedReader(health: PeopleFeedHealth): PeopleFeedHealthReader {
  return { getPeopleFeedHealth: async () => health };
}

const OK_SNAPSHOT_POLICY: SnapshotAgePolicy = { maxSnapshotAgeSeconds: () => 3600 };

function verifiedVendorResult(idempotency_key: string): VendorCallResult {
  return { idempotency_key, status: 'verified', attempts: 1, last_error: null };
}

function pendingVendorResult(idempotency_key: string): VendorCallResult {
  return { idempotency_key, status: 'pending', attempts: 1, last_error: 'read-back inconclusive' };
}

function fullyVerifiedGoogle(): GoogleWorkspaceAdapter {
  return {
    assignSeat: async (k) => verifiedVendorResult(k),
    suspendAccount: async (k) => verifiedVendorResult(k),
    revokeThirdPartyGrantsAndSso: async (k) => verifiedVendorResult(k),
    reclaimSeat: async (k) => verifiedVendorResult(k),
    verifyReadBack: async (k) => verifiedVendorResult(k),
  };
}

function stopsAfterSuspendGoogle(): GoogleWorkspaceAdapter {
  return {
    assignSeat: async (k) => verifiedVendorResult(k),
    suspendAccount: async (k) => verifiedVendorResult(k),
    revokeThirdPartyGrantsAndSso: async (k) => pendingVendorResult(k),
    reclaimSeat: async (k) => verifiedVendorResult(k),
    verifyReadBack: async (k) => verifiedVendorResult(k),
  };
}

// ---------------------------------------------------------------------------
// Naming rule
// ---------------------------------------------------------------------------

describe('licence-engine: naming rule', () => {
  it('spells the prose name licence-engine and the audit actor string license-engine', () => {
    expect(LICENCE_ENGINE_PROSE_NAME).toBe('licence-engine');
    expect(LICENCE_ENGINE_AUDIT_ACTOR_NAME).toBe('license-engine');
  });
});

// ---------------------------------------------------------------------------
// assignSeat
// ---------------------------------------------------------------------------

describe('licence-engine: assignSeat', () => {
  it('appends a seat_assigned event and recomputes the free pool from the projection', async () => {
    const db = makeDb({
      'prod-1': { product_id: 'prod-1', seats_owned: 10, seats_assigned: 3, seats_free: 7, computed_at: T0.toISOString() },
    });
    const result = await assignSeat(
      { db },
      { request_id: 'req-1', product_id: 'prod-1', person_id: 'P-001', actor: ACTOR, now: T0 },
    );

    expect(result.event.event_kind).toBe('seat_assigned');
    expect(result.pool.seats_free).toBe(6);
    expect(result.pool.seats_assigned).toBe(4);
    expect(db.events).toHaveLength(1);
  });

  it('refuses NoApprovedRequestError on an assignment instruction carrying no approved request_id', async () => {
    const db = makeDb();
    await expect(
      assignSeat({ db }, { request_id: '', product_id: 'prod-1', person_id: 'P-001', actor: ACTOR, now: T0 }),
    ).rejects.toThrow(NoApprovedRequestError);
    expect(db.events).toHaveLength(0);
  });

  it('refuses PoolEmptyError when seats_free = 0, writing an assignment-blocked event with the pool position at refusal', async () => {
    const db = makeDb({
      'prod-1': { product_id: 'prod-1', seats_owned: 5, seats_assigned: 5, seats_free: 0, computed_at: T0.toISOString() },
    });
    await expect(
      assignSeat({ db }, { request_id: 'req-2', product_id: 'prod-1', person_id: 'P-002', actor: ACTOR, now: T0 }),
    ).rejects.toThrow(PoolEmptyError);

    expect(db.events).toHaveLength(1);
    expect(db.events[0].event_kind).toBe('assignment_blocked');
    if (db.events[0].event_kind === 'assignment_blocked') {
      expect(db.events[0].pool_position_at_refusal).toBe(0);
      expect(db.events[0].request_id).toBe('req-2');
    }
  });

  it('never over-assigns beyond seats_free even when called twice against a one-seat pool', async () => {
    const db = makeDb({
      'prod-1': { product_id: 'prod-1', seats_owned: 1, seats_assigned: 0, seats_free: 1, computed_at: T0.toISOString() },
    });
    await assignSeat({ db }, { request_id: 'req-a', product_id: 'prod-1', person_id: 'P-A', actor: ACTOR, now: T0 });
    await expect(
      assignSeat({ db }, { request_id: 'req-b', product_id: 'prod-1', person_id: 'P-B', actor: ACTOR, now: T0 }),
    ).rejects.toThrow(PoolEmptyError);
  });
});

// ---------------------------------------------------------------------------
// reclaimSeat — the four-step checklist and its three gate refusals.
// ---------------------------------------------------------------------------

describe('licence-engine: reclaimSeat', () => {
  it('completes only when all four Google steps verify, marking reclaim_state_alias complete', async () => {
    const db = makeDb({
      'prod-1': { product_id: 'prod-1', seats_owned: 10, seats_assigned: 5, seats_free: 5, computed_at: T0.toISOString() },
    });
    const result = await reclaimSeat(
      {
        db,
        peopleFeedHealth: feedReader(healthyFeed()),
        snapshotAgePolicy: OK_SNAPSHOT_POLICY,
        isHolderActive: async () => false,
        google: fullyVerifiedGoogle(),
      },
      { person_id: 'P-001', product_id: 'prod-1', actor: ACTOR, now: T0 },
    );

    expect(result.reclaim_state_alias).toBe('complete');
    expect(result.outstanding_steps).toHaveLength(0);
    const kinds = db.events.map((e) => e.event_kind);
    expect(kinds).toEqual(['suspend_executed', 'token_revocation_executed', 'seat_reclaimed']);
  });

  it('records incomplete with the outstanding step named when a run stops partway (suspend verifies, revocation pending)', async () => {
    const db = makeDb({
      'prod-1': { product_id: 'prod-1', seats_owned: 10, seats_assigned: 5, seats_free: 5, computed_at: T0.toISOString() },
    });
    const result = await reclaimSeat(
      {
        db,
        peopleFeedHealth: feedReader(healthyFeed()),
        snapshotAgePolicy: OK_SNAPSHOT_POLICY,
        isHolderActive: async () => false,
        google: stopsAfterSuspendGoogle(),
      },
      { person_id: 'P-002', product_id: 'prod-1', actor: ACTOR, now: T0 },
    );

    expect(result.reclaim_state_alias).toBe('incomplete');
    expect(result.outstanding_steps).toEqual(
      expect.arrayContaining(['revoke_third_party_grants_and_sso', 'reclaim_seat', 'verify_read_back']),
    );
    // never rendered as finished: no seat_reclaimed event on an incomplete run
    expect(db.events.some((e) => e.event_kind === 'seat_reclaimed')).toBe(false);
  });

  it('refuses StaleFeedRefusedError when the people-feed snapshot age exceeds the maximum', async () => {
    const db = makeDb();
    const staleHealth: PeopleFeedHealth = { ...healthyFeed(), snapshot_age_seconds: 999_999 };
    await expect(
      reclaimSeat(
        {
          db,
          peopleFeedHealth: feedReader(staleHealth),
          snapshotAgePolicy: OK_SNAPSHOT_POLICY,
          isHolderActive: async () => false,
          google: fullyVerifiedGoogle(),
        },
        { person_id: 'P-003', product_id: 'prod-1', actor: ACTOR, now: T0 },
      ),
    ).rejects.toThrow(StaleFeedRefusedError);
    expect(db.events).toHaveLength(0);
  });

  it('refuses StaleFeedRefusedError when the breaker_state_code is not verified closed', async () => {
    const db = makeDb();
    const trippedHealth: PeopleFeedHealth = { ...healthyFeed(), breaker_state_code: 1 };
    await expect(
      reclaimSeat(
        {
          db,
          peopleFeedHealth: feedReader(trippedHealth),
          snapshotAgePolicy: OK_SNAPSHOT_POLICY,
          isHolderActive: async () => false,
          google: fullyVerifiedGoogle(),
        },
        { person_id: 'P-004', product_id: 'prod-1', actor: ACTOR, now: T0 },
      ),
    ).rejects.toThrow(StaleFeedRefusedError);
  });

  it('refuses StaleFeedRefusedError when missing-status rows exceed active rows (implausible feed shape)', async () => {
    const db = makeDb();
    const shapeDrift: PeopleFeedHealth = { ...healthyFeed(), active_row_count: 10, missing_status_row_count: 50 };
    await expect(
      reclaimSeat(
        {
          db,
          peopleFeedHealth: feedReader(shapeDrift),
          snapshotAgePolicy: OK_SNAPSHOT_POLICY,
          isHolderActive: async () => false,
          google: fullyVerifiedGoogle(),
        },
        { person_id: 'P-005', product_id: 'prod-1', actor: ACTOR, now: T0 },
      ),
    ).rejects.toThrow(StaleFeedRefusedError);
  });

  it('refuses ActiveHolderRefusedError when the people feed reports the holder active (the Microsoft trap)', async () => {
    const db = makeDb();
    await expect(
      reclaimSeat(
        {
          db,
          peopleFeedHealth: feedReader(healthyFeed()),
          snapshotAgePolicy: OK_SNAPSHOT_POLICY,
          isHolderActive: async () => true,
          google: fullyVerifiedGoogle(),
        },
        { person_id: 'P-006', product_id: 'prod-1', actor: ACTOR, now: T0 },
      ),
    ).rejects.toThrow(ActiveHolderRefusedError);
    expect(db.events).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Activity-reclaim: propose, never execute (G-6b).
// ---------------------------------------------------------------------------

describe('licence-engine: proposeActivityReclaim (G-6b)', () => {
  it('files a Microsoft activity-freed-while-active signal as an S8 exception proposal, never a pool change', () => {
    const proposal = proposeActivityReclaim({ product_id: 'prod-2', person_id: 'P-007', detected_at: T0 });
    expect(proposal.filed_as).toBe('exception');
    expect(proposal.vendor_code).toBe('microsoft_365');
  });

  it('refuses ActivityReclaimProposeOnlyError when a caller asks it to execute', () => {
    expect(() =>
      proposeActivityReclaim({ product_id: 'prod-2', person_id: 'P-007', detected_at: T0, execute: true }),
    ).toThrow(ActivityReclaimProposeOnlyError);
  });
});

// ---------------------------------------------------------------------------
// Adobe auto-assignment gate (1.8 point 5).
// ---------------------------------------------------------------------------

describe('licence-engine: assertAdobeAssignable', () => {
  const adapter = (autoOn: boolean): AdobeAdapter => ({
    assignSeat: async (k) => verifiedVendorResult(k),
    reclaimSeat: async (k) => verifiedVendorResult(k),
    isAutoAssignmentOn: async () => autoOn,
  });

  it('passes silently when Adobe auto-assignment is off', async () => {
    await expect(assertAdobeAssignable(adapter(false))).resolves.toBeUndefined();
  });

  it('refuses AdobeAutoAssignmentDetectedError when Adobe auto-assignment is detected as on', async () => {
    await expect(assertAdobeAssignable(adapter(true))).rejects.toThrow(AdobeAutoAssignmentDetectedError);
  });
});

// ---------------------------------------------------------------------------
// verifyVendorCall — gate 1.8 point 3, gotcha 6.1's mocked 500-then-200 case.
// ---------------------------------------------------------------------------

describe('licence-engine: verifyVendorCall', () => {
  it('accepts a verified vendor call outcome', () => {
    const result = verifiedVendorResult('idem-1');
    expect(verifyVendorCall(result)).toBe(result);
  });

  it('refuses VendorCallUnverifiedError on a pending outcome — a timeout is never recorded as a success (gotcha 6.1)', () => {
    // gotcha § 6.1's own enforcement case: a mocked 500-then-200 vendor leaves
    // an ambiguous outcome mid-flight as `pending`, never silently `verified`.
    const result = pendingVendorResult('idem-mocked-500-then-200');
    expect(() => verifyVendorCall(result)).toThrow(VendorCallUnverifiedError);
  });

  it('refuses VendorCallUnverifiedError on a failed outcome', () => {
    const failed: VendorCallResult = { idempotency_key: 'idem-2', status: 'failed', attempts: 3, last_error: 'timeout' };
    expect(() => verifyVendorCall(failed)).toThrow(VendorCallUnverifiedError);
  });
});

// ---------------------------------------------------------------------------
// product_term / renewal clock — pure functions, § 1.1a.
// ---------------------------------------------------------------------------

describe('licence-engine: renewal clock', () => {
  it('computes the notice deadline as term_end minus notice_period_days', () => {
    const deadline = noticeDeadline({ term_end: '2026-12-31', notice_period_days: 30 });
    expect(deadline).toBe('2026-12-01');
  });

  it('flags a renewal whose notice deadline has passed unreviewed as an exception', () => {
    const term = { term_end: '2026-01-31', notice_period_days: 30 };
    const passed = noticeDeadlinePassedUnreviewed(term, false, new Date('2026-06-01T00:00:00.000Z'));
    expect(passed).toBe(true);
  });

  it('does not flag a renewal that has been reviewed, even past the deadline', () => {
    const term = { term_end: '2026-01-31', notice_period_days: 30 };
    const passed = noticeDeadlinePassedUnreviewed(term, true, new Date('2026-06-01T00:00:00.000Z'));
    expect(passed).toBe(false);
  });

  it('does not flag a renewal before its notice deadline', () => {
    const term = { term_end: '2026-12-31', notice_period_days: 30 };
    const passed = noticeDeadlinePassedUnreviewed(term, false, new Date('2026-08-24T00:00:00.000Z'));
    expect(passed).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// The six reads (§ 1.2), all answered from local state.
// ---------------------------------------------------------------------------

describe('licence-engine: reads', () => {
  it('getFreePool answers from the injected db, never a vendor call', async () => {
    const db = makeDb({
      'prod-3': { product_id: 'prod-3', seats_owned: 20, seats_assigned: 12, seats_free: 8, computed_at: T0.toISOString() },
    });
    expect(await getFreePool(db, 'prod-3')).toMatchObject({ seats_free: 8 });
  });

  it('getSeatsByPerson answers from the injected db', async () => {
    const db = makeDb();
    db.seatsByPerson.set('P-010', [
      { product_id: 'prod-1', vendor_seat_external_id: 'gws-abc', assigned_at: T0.toISOString(), assignment_source_code: 1 },
    ]);
    expect(await getSeatsByPerson(db, 'P-010')).toHaveLength(1);
  });

  it('getOrphanSeats answers from the injected db', async () => {
    const db = makeDb();
    db.orphans.push({ product_id: 'prod-1', person_id: 'P-011', vendor_seat_external_id: 'gws-xyz', orphan_reason: 'date_of_exit_passed' });
    expect(await getOrphanSeats(db)).toHaveLength(1);
  });

  it('getVendorDrift answers from the injected db, scoped to one vendor', async () => {
    const db = makeDb();
    db.drift.push({ vendor_code: 'microsoft_365', product_id: 'prod-2', diff_description: 'vendor free count disagrees', detected_at: T0.toISOString() });
    db.drift.push({ vendor_code: 'adobe', product_id: 'prod-4', diff_description: 'unmatched assignment', detected_at: T0.toISOString() });
    expect(await getVendorDrift(db, 'microsoft_365')).toHaveLength(1);
  });

  it('getReclaimReadiness answers from the injected db', async () => {
    const db = makeDb();
    db.reclaimReadiness.set('P-012', [
      { person_id: 'P-012', product_id: 'prod-1', reclaim_state_code: 20, reclaim_state_alias: 'incomplete', outstanding_steps: ['reclaim_seat'] },
    ]);
    expect(await getReclaimReadiness(db, 'P-012')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// NEEDS_LIVE_WIRE seams — the vendor seam and the schema-pending db each
// default to a throwing implementation; no field name or value is guessed.
// ---------------------------------------------------------------------------

describe('licence-engine: NEEDS_LIVE_WIRE seams', () => {
  it('needsLiveWireLicenceEngineDb throws NEEDS_LIVE_WIRE on every persistence method (blocker 2 — no licence table applied)', async () => {
    const db = needsLiveWireLicenceEngineDb();
    await expect(db.getFreePool('prod-1')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(db.getOrphanSeats()).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(db.insertSeatEvent({} as never)).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('needsLiveWireGoogleWorkspaceAdapter throws NEEDS_LIVE_WIRE on every method (N6/N7 — no vendor field assumed)', async () => {
    const adapter = needsLiveWireGoogleWorkspaceAdapter();
    await expect(adapter.assignSeat('k', 'p', 'person')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(adapter.revokeThirdPartyGrantsAndSso('k', 'person')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(adapter.verifyReadBack('k')).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('needsLiveWireMicrosoftAdapter throws NEEDS_LIVE_WIRE on every method', async () => {
    const adapter = needsLiveWireMicrosoftAdapter();
    await expect(adapter.assignSeat('k', 'p', 'person')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(adapter.getVendorReportedFreeSeatCount('p')).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('needsLiveWireAdobeAdapter throws NEEDS_LIVE_WIRE on every method', async () => {
    const adapter = needsLiveWireAdobeAdapter();
    await expect(adapter.assignSeat('k', 'p', 'person')).rejects.toThrow('NEEDS_LIVE_WIRE');
    await expect(adapter.isAutoAssignmentOn()).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('needsLiveWirePeopleFeedHealthReader throws NEEDS_LIVE_WIRE (the mandatory gate 1.8.1 input is unbuilt)', async () => {
    await expect(needsLiveWirePeopleFeedHealthReader().getPeopleFeedHealth()).rejects.toThrow('NEEDS_LIVE_WIRE');
  });

  it('needsLiveWireSnapshotAgePolicy throws NEEDS_LIVE_WIRE / N17', () => {
    expect(() => needsLiveWireSnapshotAgePolicy().maxSnapshotAgeSeconds()).toThrow('N17');
  });

  it('needsLiveWireReclaimLatencyPolicy throws NEEDS_LIVE_WIRE / N6', () => {
    expect(() => needsLiveWireReclaimLatencyPolicy().maxLatencySecondsFor('google_workspace', 'prod-1')).toThrow('N6');
  });

  it('needsLiveWireProductTermReader throws NEEDS_LIVE_WIRE / N41', async () => {
    await expect(needsLiveWireProductTermReader().getProductTerm('prod-1')).rejects.toThrow('N41');
  });

  it('needsLiveWireSeatPricingReader throws NEEDS_LIVE_WIRE / N40', async () => {
    await expect(needsLiveWireSeatPricingReader().getSeatUnitPrice('prod-1')).rejects.toThrow('N40');
  });

  it('needsLiveWireLicenceCodeTable throws NEEDS_LIVE_WIRE / N53 for every vocabulary', () => {
    const codes = needsLiveWireLicenceCodeTable();
    expect(() => codes.codeFor('acquisition_lane', 'subscription')).toThrow('N53');
    expect(() => codes.aliasFor('reclaim_state', 20)).toThrow('N53');
  });

  it('needsLiveWireAuditSink throws NEEDS_LIVE_WIRE (no code table seeds a licence-engine action_code/entity_type_code)', async () => {
    const sink = needsLiveWireAuditSink();
    await expect(sink.recordSeatEvent({ event: {} as SeatEventRow, event_at: T0 })).rejects.toThrow('NEEDS_LIVE_WIRE');
  });
});

// Money is E3 integer-paise, re-exported for callers composing cost figures
// against this module's reads.
describe('licence-engine: money re-export', () => {
  it('re-exports paise from shared/money.ts as bigint-backed Money', () => {
    expect(paise(500).amount_paise).toBe(500n);
  });
});
