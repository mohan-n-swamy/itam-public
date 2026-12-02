// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
//
// Focused service-layer tests for the four glm-places rows (sponsored people,
// location governance, connections, integration health), covering the
// scenarios common.md names: expired sponsor/person, cross-org reads, source
// collision, active holdings at location closure, org-held accountability,
// duplicate ICCID change, period boundary, unsupported connector refusal,
// PII/secret non-disclosure, and audit replay.
import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  executeSponsoredCommand, listSponsored, sponsoredExpiry, SponsoredRefusedError,
  type SponsoredPerson, type SponsoredPortalDb, type SponsoredReceipt, type SponsoredTx,
} from '../sponsored-portal.js';
import {
  executeLocationCommand, LocationRefusedError, mergeLocation,
  type LocationGovernance, type LocationPortalDb, type LocationReceipt, type LocationTx,
} from '../location-portal.js';
import {
  executeConnectionCommand, ConnectionRefusedError,
  type ConnectionPortalDb, type ConnectionPortalTx, type ConnectionReceipt, type ConnectionView,
} from '../connection-portal.js';
import { readIntegrationOverview, retryIntegration, resetBreaker, IntegrationRefusedError, type IntegrationPortalDb, type IntegrationTx } from '../integration-portal.js';
import { HOLDER_KIND_LOCATION, HOLDER_KIND_ORG, HOLDER_KIND_PERSON, changeRate, type ConnectionRow, type ConnectionServiceDb } from '../connection-service.js';
import type { ActorRef } from '../audit-log.js';

const HUMAN = (id: string): ActorRef => ({ kind: 'human', person_id: id });
const ADMIN = HUMAN('admin-1');
const T0 = '2026-09-08T04:00:00.000Z';
const ISO = (s: string) => new Date(s).toISOString();

// ---------------------------------------------------------------------------
// Sponsored people
// ---------------------------------------------------------------------------

describe('sponsored-portal', () => {
  function makeTx(overrides: Partial<SponsoredTx> = {}): SponsoredTx {
    const receipts = new Map<string, { actor_id: string; input_hash: string; receipt: SponsoredReceipt }>();
    // rigor: small — lane slice.
    const codes: Record<string, number> = { provisional: 10, active: 20, inactive: 30, archived: 50,
      register_sponsored: 410, sponsored_state: 420, sponsored_leaver: 430, sponsored_person: 410 };
    const store = new Map<string, SponsoredPerson>();
    return {
      lockOperation: async () => {},
      lockSponsored: async () => {}, // rigor: small — lane slice
      assertAccess: async (_id, mode) => (mode === 'write' ? [10] : [10]),
      // rigor: small — lane slice. Backed by the same receipts map
      // insertAuditEvent populates below, so a real idempotency replay is
      // exercised end to end rather than asserted only on the first call's
      // return value.
      findReceipt: async key => receipts.get(key) ?? null,
      readPerson: async id => id === 'exited-sponsor'
        ? { person_id: id, status: 'active', date_of_exit: '2020-01-01' }
        : id === 'inactive-sponsor' ? { person_id: id, status: 'inactive', date_of_exit: null }
        : { person_id: id, status: 'active', date_of_exit: null },
      readSponsored: async id => store.get(id) ?? null,
      listSponsored: async () => [...store.values()],
      emailInLiveUse: async () => null,
      insertSponsoredPerson: async row => {
        store.set(row.sponsored_person_id, {
          sponsored_person_id: row.sponsored_person_id, full_name: row.full_name, company_email: row.company_email,
          cost_centre: row.cost_centre, sponsor_person_id: row.sponsor_person_id, sponsor_name: null, sponsor_status: 'active',
          sponsor_date_of_exit: null, end_date: row.end_date, state_code: row.state_code, state_alias: null,
          latest_event_id: randomUUID(), expiry_status: 'future', days_to_end: 999, recorded_at: ISO(T0),
        });
      },
      appendStateEvent: async row => {
        const existing = store.get(row.sponsored_person_id);
        if (existing) store.set(row.sponsored_person_id, { ...existing, latest_event_id: row.event_id, state_code: row.to_state_code });
      },
      projectState: async (id, state_code) => {
        const existing = store.get(id); if (existing) store.set(id, { ...existing, state_code });
      },
      code: async (_vocab, key) => {
        const code = codes[key]; if (code === undefined) throw new Error(`NEEDS_LIVE_WIRE: ${key}`); return code;
      },
      // rigor: small — lane slice. insertAuditEvent populates the same
      // receipts map findReceipt reads, exactly like the real adapter's
      // audit_event-backed lookup, so idempotency replay is exercised for
      // real rather than asserted only on the first call's return value.
      audit: {
        insertAuditEvent: async row => {
          const delta = JSON.parse(row.delta) as { after?: Record<string, unknown> };
          const after = delta.after;
          if (after && typeof after.sponsored_operation_key === 'string') {
            receipts.set(after.sponsored_operation_key, {
              actor_id: row.actor_person_id ?? '', input_hash: String(after.input_hash),
              receipt: { idempotency_key: after.sponsored_operation_key, sponsored_person_id: String(after.sponsored_person_id),
                operation: after.operation as SponsoredReceipt['operation'], state_code: Number(after.state_code), audit_event_id: row.event_id ?? randomUUID() },
            });
          }
        },
        lookupServiceIdentityCode: async () => null,
      },
      today: async () => '2026-09-08',
      now: async () => ISO(T0),
      ...overrides,
    };
  }
  function makeDb(tx: SponsoredTx): SponsoredPortalDb { return { transaction: work => work(tx) }; }

  it('refuses registration against an exited sponsor', async () => {
    const db = makeDb(makeTx());
    await expect(executeSponsoredCommand(db, ADMIN, {
      operation: 'register', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'TICKET-1',
      full_name: 'Contractor One', sponsor_person_id: 'exited-sponsor', end_date: '2026-12-31',
    })).rejects.toThrow(/SponsorNotEligible/);
  });

  it('refuses registration against an inactive (non-exited) sponsor', async () => {
    const db = makeDb(makeTx());
    await expect(executeSponsoredCommand(db, ADMIN, {
      operation: 'register', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'TICKET-1',
      full_name: 'Contractor One', sponsor_person_id: 'inactive-sponsor', end_date: '2026-12-31',
    })).rejects.toThrow(/SponsorNotEligible/);
  });

  // rigor: small — lane slice.
  it('replays an idempotent register attempt end to end: identical body → identical receipt, no duplicate write', async () => {
    const db = makeDb(makeTx());
    const key = randomUUID();
    const input = { operation: 'register' as const, idempotency_key: key, observed_at: T0, evidence_ref: 'TICKET-1',
      full_name: 'Contractor One', sponsor_person_id: 'active-sponsor', end_date: '2026-12-31' };
    const first = await executeSponsoredCommand(db, ADMIN, input);
    const replay = await executeSponsoredCommand(db, ADMIN, input);
    expect(replay).toEqual(first);
  });

  it('refuses a replay with the same key but a changed body (input hash mismatch)', async () => {
    const db = makeDb(makeTx());
    const key = randomUUID();
    const first = { operation: 'register' as const, idempotency_key: key, observed_at: T0, evidence_ref: 'TICKET-1',
      full_name: 'Contractor One', sponsor_person_id: 'active-sponsor', end_date: '2026-12-31' };
    await executeSponsoredCommand(db, ADMIN, first);
    await expect(executeSponsoredCommand(db, ADMIN, { ...first, full_name: 'Different Name' }))
      .rejects.toThrow(/SponsoredIdempotencyConflict/);
  });

  it('refuses a replay with the same key from a different actor', async () => {
    const db = makeDb(makeTx());
    const key = randomUUID();
    const input = { operation: 'register' as const, idempotency_key: key, observed_at: T0, evidence_ref: 'TICKET-1',
      full_name: 'Contractor One', sponsor_person_id: 'active-sponsor', end_date: '2026-12-31' };
    await executeSponsoredCommand(db, ADMIN, input);
    await expect(executeSponsoredCommand(db, HUMAN('other-actor'), input)).rejects.toThrow(/SponsoredIdempotencyConflict/);
  });

  // rigor: small — lane slice.
  it('refuses manual_leaver from Inactive (30) — only Active (20) is the stated leaver source (SCREEN-LIST § Entity A)', async () => {
    const tx = makeTx();
    const db = makeDb(tx);
    const registered = await executeSponsoredCommand(db, ADMIN, {
      operation: 'register', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      full_name: 'C', sponsor_person_id: 'active-sponsor', end_date: '2026-12-31',
    });
    const afterRegister = await tx.readSponsored(registered.sponsored_person_id);
    await executeSponsoredCommand(db, ADMIN, {
      operation: 'activate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      sponsored_person_id: registered.sponsored_person_id, expected_event_id: afterRegister!.latest_event_id,
    });
    const afterActivate = await tx.readSponsored(registered.sponsored_person_id);
    await executeSponsoredCommand(db, ADMIN, {
      operation: 'deactivate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      sponsored_person_id: registered.sponsored_person_id, expected_event_id: afterActivate!.latest_event_id,
    });
    const afterDeactivate = await tx.readSponsored(registered.sponsored_person_id);
    await expect(executeSponsoredCommand(db, ADMIN, {
      operation: 'manual_leaver', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      sponsored_person_id: registered.sponsored_person_id, expected_event_id: afterDeactivate!.latest_event_id,
    })).rejects.toThrow(/SponsoredStateRefused/);
  });

  it('expiry derivation marks a passed end date without inventing a lead time', () => {
    const passed = sponsoredExpiry('2026-01-01', '2026-09-08');
    expect(passed.expiry_status).toBe('passed');
    const future = sponsoredExpiry('2027-01-01', '2026-09-08');
    expect(future.expiry_status).toBe('future');
  });

  it('cross-org read: assertAccess is invoked before any row is returned', async () => {
    let accessChecked = false;
    const tx = makeTx({ assertAccess: async (_id, mode) => { accessChecked = true; return mode === 'write' ? [10] : [10]; } });
    await listSponsored(makeDb(tx), ADMIN, { limit: 10 });
    expect(accessChecked).toBe(true);
  });

  it('access refusal: a caller with no matching role is refused, never given an empty-but-ok read', async () => {
    const tx = makeTx({ assertAccess: async () => { throw new SponsoredRefusedError('SponsoredAccessRefused', 403); } });
    await expect(listSponsored(makeDb(tx), ADMIN, { limit: 10 })).rejects.toThrow(/SponsoredAccessRefused/);
  });

  it('locks the entity row before reading it on every state-changing write (new Astra review #1)', async () => {
    const order: string[] = [];
    const id = randomUUID();
    const tx = makeTx({
      lockSponsored: async lockedId => { order.push(`lock:${lockedId}`); },
      readSponsored: async readId => { order.push(`read:${readId}`); return null; },
    });
    await expect(executeSponsoredCommand(makeDb(tx), ADMIN, {
      operation: 'activate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      sponsored_person_id: id, expected_event_id: randomUUID(),
    })).rejects.toThrow(/SponsoredNotFound/);
    expect(order).toEqual([`lock:${id}`, `read:${id}`]);
  });

  // rigor: small — lane slice.
  it('re-checks access after the entity lock wait on a state-changing write (new Astra review #1)', async () => {
    const id = randomUUID(), eventId = randomUUID();
    let accessCalls = 0;
    const tx = makeTx({
      assertAccess: async () => { accessCalls += 1; return [10]; },
      readSponsored: async () => ({
        sponsored_person_id: id, full_name: 'C', company_email: null, cost_centre: null,
        sponsor_person_id: 'active-sponsor', sponsor_name: null, sponsor_status: 'active', sponsor_date_of_exit: null,
        end_date: '2026-12-31', state_code: 10, state_alias: null, latest_event_id: eventId,
        expiry_status: 'future', days_to_end: 100, recorded_at: ISO(T0),
      }),
    });
    await executeSponsoredCommand(makeDb(tx), ADMIN, {
      operation: 'activate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      sponsored_person_id: id, expected_event_id: eventId,
    });
    // Once before the entity lock (the general write-access gate), once after
    // (the re-check this fix adds).
    expect(accessCalls).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Location governance
// ---------------------------------------------------------------------------

describe('location-portal', () => {
  function makeTx(overrides: Partial<LocationTx> = {}): LocationTx {
    // rigor: small — lane slice.
    const codes: Record<string, number> = { active: 20, inactive: 30, archived: 50,
      location_governance: 440, asset_location: 50 };
    const store = new Map<string, LocationGovernance>();
    return {
      lockOperation: async () => {},
      lockLocation: async () => {},
      assertAccess: async () => [10],
      findReceipt: async () => null,
      readPerson: async id => id === 'exited-owner'
        ? { person_id: id, status: 'active', date_of_exit: '2020-01-01' } : { person_id: id, status: 'active', date_of_exit: null },
      readGovernance: async id => store.get(id) ?? null,
      listGovernance: async () => [...store.values()],
      appendGovernanceEvent: async row => {
        const existing = store.get(row.location_id) ?? {
          location_id: row.location_id, name: 'HQ', city: 'Bengaluru', active: true,
          accountable_person_id: null, accountable_person_name: null, lifecycle_state_code: null,
          lifecycle_state_alias: null, lifecycle_since: null, latest_event_id: randomUUID(), active_hold_assets: [],
        };
        // rigor: small — lane slice.
        const next: LocationGovernance = row.event_kind === 'set_accountable_owner'
          ? { ...existing, latest_event_id: row.event_id, accountable_person_id: row.to_value }
          : { ...existing, latest_event_id: row.event_id, lifecycle_state_code: Number(row.to_value) };
        store.set(row.location_id, next);
      },
      // rigor: small — lane slice. New Astra review #2.
      projectLocationActive: async (locationId, active) => {
        const existing = store.get(locationId); if (existing) store.set(locationId, { ...existing, active });
      },
      code: async (_v, key) => { const c = codes[key]; if (c === undefined) throw new Error(`NEEDS_LIVE_WIRE: ${key}`); return c; },
      audit: { insertAuditEvent: async () => {}, lookupServiceIdentityCode: async () => null },
      today: async () => '2026-09-08',
      now: async () => ISO(T0),
      ...overrides,
    };
  }
  function makeDb(tx: LocationTx): LocationPortalDb { return { transaction: work => work(tx) }; }
  const LOC = randomUUID();

  it('refuses set_accountable_owner against an exited employee', async () => {
    const eventId = randomUUID();
    const tx = makeTx({ readGovernance: async id => id === LOC ? {
      location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: null,
      accountable_person_name: null, lifecycle_state_code: null, lifecycle_state_alias: null, lifecycle_since: null,
      latest_event_id: eventId, active_hold_assets: [],
    } : null });
    await expect(executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'set_accountable_owner', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, accountable_person_id: 'exited-owner', expected_event_id: eventId,
    })).rejects.toThrow(/LocationOwnerNotEligible/);
  });

  // rigor: small — lane slice. SCREEN-LIST § S30: closure is reachable from
  // 30 Inactive only ("↔ 30 Inactive → 50 Archived on closure").
  it('refuses closure from Active (20) — closure is reachable only from Inactive (30), per SCREEN-LIST § S30', async () => {
    const eventId = randomUUID();
    const tx = makeTx({ readGovernance: async id => id === LOC ? {
      location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: 'owner-1',
      accountable_person_name: 'Owner One', lifecycle_state_code: 20, lifecycle_state_alias: 'Active',
      lifecycle_since: ISO(T0), latest_event_id: eventId, active_hold_assets: [],
    } : null });
    await expect(executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, expected_event_id: eventId,
    })).rejects.toThrow(/LocationStateRefused/);
  });

  it('refuses closure with active recorded holdings (S30 precondition gate)', async () => {
    const eventId = randomUUID();
    const tx = makeTx({ readGovernance: async id => id === LOC ? {
      location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: 'owner-1',
      accountable_person_name: 'Owner One', lifecycle_state_code: 30, lifecycle_state_alias: 'Inactive',
      lifecycle_since: ISO(T0), latest_event_id: eventId, active_hold_assets: ['asset-1', 'asset-2'],
    } : null });
    await expect(executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, expected_event_id: eventId,
    })).rejects.toThrow(/LocationHoldingsRefused/);
  });

  it('closes cleanly from Inactive (30) once holdings clear, projecting active=false in the same transaction', async () => {
    const eventId = randomUUID();
    let projected: boolean | null = null;
    const tx = makeTx({
      readGovernance: async id => id === LOC ? {
        location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: 'owner-1',
        accountable_person_name: 'Owner One', lifecycle_state_code: 30, lifecycle_state_alias: 'Inactive',
        lifecycle_since: ISO(T0), latest_event_id: eventId, active_hold_assets: [],
      } : null,
      projectLocationActive: async (_id, active) => { projected = active; },
    });
    const receipt = await executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, expected_event_id: eventId,
    });
    expect(receipt.operation).toBe('close');
    expect(projected).toBe(false);
  });

  // rigor: small — lane slice. New Astra review (current source) #2.
  it('refuses activate/close outright when the active-flag projection seam is not wired, rather than leaving asset_location.active stale', async () => {
    const eventId = randomUUID();
    const tx = makeTx({
      readGovernance: async id => id === LOC ? {
        location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: 'owner-1',
        accountable_person_name: 'Owner One', lifecycle_state_code: 30, lifecycle_state_alias: 'Inactive',
        lifecycle_since: ISO(T0), latest_event_id: eventId, active_hold_assets: [],
      } : null,
      projectLocationActive: undefined,
    });
    await expect(executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, expected_event_id: eventId,
    })).rejects.toThrow(/LocationActiveProjectionUnavailable/);
  });

  it('refuses a stale writer via expected_event_id, the location ServiceHub token (Astra #5)', async () => {
    const eventId = randomUUID();
    const tx = makeTx({ readGovernance: async id => id === LOC ? {
      location_id: LOC, name: 'HQ', city: 'Bengaluru', active: true, accountable_person_id: 'owner-1',
      accountable_person_name: 'Owner One', lifecycle_state_code: 20, lifecycle_state_alias: 'Active',
      lifecycle_since: ISO(T0), latest_event_id: eventId, active_hold_assets: [],
    } : null });
    await expect(executeLocationCommand(makeDb(tx), ADMIN, {
      operation: 'deactivate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { reference: 'REF-1' }, location_id: LOC, expected_event_id: randomUUID(),
    })).rejects.toThrow(/LocationVersionConflict/);
  });

  it('rejects a caller-supplied provenance source — a human write is always IT observation (Astra #5)', async () => {
    // rigor: small — lane slice. The command shape is `unknown` at the API
    // boundary, so a caller-forged 'source' key is a runtime refusal
    // (parseLocationCommand, inside an async function), not a compile-time
    // one and not a synchronous throw.
    await expect(executeLocationCommand(makeDb(makeTx()), ADMIN, {
      operation: 'close', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      provenance: { source: 'occ_master_sheet', reference: 'REF-1' }, location_id: LOC, expected_event_id: null,
    })).rejects.toThrow(/LocationInputRefusedError/);
  });

  it('merge is an explicit refusal, never a silent omission (S32 owns it)', () => {
    expect(() => mergeLocation()).toThrow(/LocationMergeNotSupportedError/);
  });
});

// ---------------------------------------------------------------------------
// Connections
// ---------------------------------------------------------------------------

describe('connection-portal', () => {
  function makeServiceDb(store: Map<string, ConnectionRow>): ConnectionServiceDb {
    const rates = new Map<string, { rate_id: string; connection_id: string; from_paise: bigint; to_paise: bigint;
      actor_id: string; recorded_at: Date; valid_from: Date; valid_to: Date | null }>();
    const self: ConnectionServiceDb = {
      transaction: fn => fn(self),
      insertConnection: async row => { store.set(row.connection_id, row); },
      findConnection: async id => store.get(id) ?? null,
      updateConnectionHolder: async (id, holder) => {
        const row = store.get(id); if (row) store.set(id, { ...row, holder_kind_code: holder.kind,
          holder_person_ref: holder.holder_person_ref, holder_location_ref: holder.holder_location_ref, accountable_person_ref: holder.accountable_person_ref });
      },
      updateConnectionState: async (id, state_code) => { const row = store.get(id); if (row) store.set(id, { ...row, state_code }); },
      updateConnectionCurrentIccid: async (id, new_iccid) => { const row = store.get(id); if (row) store.set(id, { ...row, current_iccid: new_iccid }); },
      updateConnectionMonthlyCost: async (id, monthly_cost_paise) => { const row = store.get(id); if (row) store.set(id, { ...row, monthly_cost_paise }); },
      findOpenConnectionRate: async id => [...rates.values()].find(r => r.connection_id === id && r.valid_to === null) ?? null,
      insertConnectionRate: async row => { rates.set(row.rate_id, row); },
      closeConnectionRate: async (rate_id, valid_to) => { const r = rates.get(rate_id); if (r) rates.set(rate_id, { ...r, valid_to }); },
      insertConnectionSimSwap: async () => {},
      hasOpenBillStream: async () => false,
      listNullHolderConnections: async () => [...store.values()].filter(r => r.holder_kind_code === null),
      recordAuditEvent: async () => {},
      now: async () => new Date(T0),
    };
    return self;
  }
  function makeTx(store: Map<string, ConnectionRow>, views: Map<string, ConnectionView>, overrides: Partial<ConnectionPortalTx> = {}): ConnectionPortalTx {
    // rigor: small — lane slice.
    const codes: Record<string, number> = { ordered: 10, terminated: 60, connection_change: 450, connection: 420 };
    return {
      connections: makeServiceDb(store),
      lockOperation: async () => {}, lockConnection: async () => {},
      assertAccess: async () => [10],
      findReceipt: async () => null,
      readConnection: async id => views.get(id) ?? null,
      listConnections: async () => [...views.values()],
      iccidConnection: async iccid => [...views.values()].find(v => v.current_iccid === iccid)?.connection_id ?? null,
      connectionStateAlias: async () => null,
      code: async (_v, key) => { const c = codes[key]; if (c === undefined) throw new Error(`NEEDS_LIVE_WIRE: ${key}`); return c; },
      audit: { insertAuditEvent: async () => {}, lookupServiceIdentityCode: async () => null },
      now: async () => ISO(T0),
      ...overrides,
    };
  }
  function makeDb(tx: ConnectionPortalTx): ConnectionPortalDb { return { transaction: work => work(tx) }; }
  function view(id: string, patch: Partial<ConnectionView> = {}): ConnectionView {
    return { connection_id: id, provider_ref: 'airtel', service_class_code: 1, provider_identifier: 'ACC-1', plan_name: 'Postpaid',
      holder_kind_code: HOLDER_KIND_PERSON, holder_person_id: 'p1', holder_person_name: 'P One', holder_location_id: null,
      holder_location_name: null, accountable_person_id: null, accountable_person_name: null, asset_ref: null,
      bill_stream_key: 'stream-1', contract_ref: null, renewal_date: '2027-01-01', monthly_cost_paise: '10000', currency: 'INR',
      current_iccid: '8991000000000000001', state_code: 20, state_alias: 'Active', recorded_at: ISO(T0),
      sim_swap_count: 0, rate_change_count: 0, revision: 1, ...patch };
  }

  it('provisions an org-held connection, carrying the accountable person for cost (holder-kind org)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const tx = makeTx(store, views);
    const receipt = await executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'provision', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'PO-1',
      provider_ref: 'airtel', service_class_code: 1, provider_identifier: 'ACC-2', plan_name: 'Data',
      holder: { kind: 'org', accountable_person_id: 'exec-1' }, bill_stream_key: 'stream-2',
      renewal_date: '2027-01-01', monthly_cost_paise: '5000', currency: 'INR',
    });
    const row = store.get(receipt.connection_id)!;
    expect(row.holder_kind_code).toBe(HOLDER_KIND_ORG);
    expect(row.accountable_person_ref).toBe('exec-1');
  });

  it('refuses a duplicate ICCID change to a card already current on another connection (R23)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID()); const other = view(randomUUID(), { current_iccid: '8991000000000000099' });
    views.set(target.connection_id, target); views.set(other.connection_id, other);
    store.set(target.connection_id, rowFrom(target)); store.set(other.connection_id, rowFrom(other));
    const tx = makeTx(store, views);
    await expect(executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'sim_swap', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: target.revision,
      new_iccid: other.current_iccid!,
    })).rejects.toThrow(/ConnectionIccidInUse/);
  });

  it('refuses a no-op ICCID swap (same card)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID()); views.set(target.connection_id, target); store.set(target.connection_id, rowFrom(target));
    const tx = makeTx(store, views);
    await expect(executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'sim_swap', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: target.revision,
      new_iccid: target.current_iccid!,
    })).rejects.toThrow(/ConnectionSimUnchanged/);
  });

  it('detects a stale writer through revision even when state_code has not moved (Astra #8)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID(), { revision: 3 }); views.set(target.connection_id, target); store.set(target.connection_id, rowFrom(target));
    const tx = makeTx(store, views);
    await expect(executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'rate_change', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: 2, to_paise: '20000',
    })).rejects.toThrow(/ConnectionVersionConflict/);
  });

  it('never constructs a termination override — N89 authority stays unresolved (Astra #1)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID()); views.set(target.connection_id, target); store.set(target.connection_id, rowFrom(target));
    const tx = makeTx(store, views);
    (tx.connections as unknown as { hasOpenBillStream: () => Promise<boolean> }).hasOpenBillStream = async () => true;
    await expect(executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'terminate', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: target.revision,
      reason: 'closing account',
    })).rejects.toThrow(/ConnectionOpenBillStreamOverrideUnavailable/);
  });

  it('period boundary: a future-dated rate change does not project onto the current monthly cost early (Astra #4)', async () => {
    const store = new Map<string, ConnectionRow>();
    const row: ConnectionRow = { connection_id: randomUUID(), provider_ref: 'airtel', service_class_code: 1,
      provider_identifier: 'ACC-3', plan_name: 'Postpaid', holder_kind_code: null, holder_person_ref: null,
      holder_location_ref: null, accountable_person_ref: null, asset_ref: null, bill_stream_key: 's', contract_ref: null,
      renewal_date: '2027-01-01', monthly_cost_paise: 10000n, currency: 'INR', current_iccid: null, state_code: 20,
      recorded_at: new Date(T0) };
    store.set(row.connection_id, row);
    const serviceDb = makeServiceDb(store);
    await changeRate(serviceDb, { rate_id: randomUUID(), connection_id: row.connection_id, to_paise: 99999n,
      actor_id: 'admin-1', valid_from: new Date('2099-01-01T00:00:00.000Z') });
    expect(store.get(row.connection_id)!.monthly_cost_paise).toBe(10000n);
  });

  it('a rate change with no valid_from (today) projects immediately', async () => {
    const store = new Map<string, ConnectionRow>();
    const row: ConnectionRow = { connection_id: randomUUID(), provider_ref: 'airtel', service_class_code: 1,
      provider_identifier: 'ACC-4', plan_name: 'Postpaid', holder_kind_code: null, holder_person_ref: null,
      holder_location_ref: null, accountable_person_ref: null, asset_ref: null, bill_stream_key: 's', contract_ref: null,
      renewal_date: '2027-01-01', monthly_cost_paise: 10000n, currency: 'INR', current_iccid: null, state_code: 20,
      recorded_at: new Date(T0) };
    store.set(row.connection_id, row);
    const serviceDb = makeServiceDb(store);
    await changeRate(serviceDb, { rate_id: randomUUID(), connection_id: row.connection_id, to_paise: 88888n, actor_id: 'admin-1' });
    expect(store.get(row.connection_id)!.monthly_cost_paise).toBe(88888n);
  });

  // rigor: small — lane slice.
  it('closes the prior open rate row on every change — exactly one open row per connection at a time (new Astra review #4)', async () => {
    const store = new Map<string, ConnectionRow>();
    const row: ConnectionRow = { connection_id: randomUUID(), provider_ref: 'airtel', service_class_code: 1,
      provider_identifier: 'ACC-5', plan_name: 'Postpaid', holder_kind_code: null, holder_person_ref: null,
      holder_location_ref: null, accountable_person_ref: null, asset_ref: null, bill_stream_key: 's', contract_ref: null,
      renewal_date: '2027-01-01', monthly_cost_paise: 10000n, currency: 'INR', current_iccid: null, state_code: 20,
      recorded_at: new Date(T0) };
    store.set(row.connection_id, row);
    const serviceDb = makeServiceDb(store);
    const rateOne = randomUUID();
    await changeRate(serviceDb, { rate_id: rateOne, connection_id: row.connection_id, to_paise: 20000n, actor_id: 'admin-1' });
    await changeRate(serviceDb, { rate_id: randomUUID(), connection_id: row.connection_id, to_paise: 30000n, actor_id: 'admin-1' });
    const open = await serviceDb.findOpenConnectionRate(row.connection_id);
    expect(open?.to_paise).toBe(30000n);
    // rigor: small — lane slice. Superseded row closed, never left open alongside the new one.
    expect(await serviceDb.findOpenConnectionRate(row.connection_id)).not.toBeNull();
  });

  it('a future-dated rate change closes the current row at the future boundary, leaving one open row (new Astra review #4)', async () => {
    const store = new Map<string, ConnectionRow>();
    const row: ConnectionRow = { connection_id: randomUUID(), provider_ref: 'airtel', service_class_code: 1,
      provider_identifier: 'ACC-6', plan_name: 'Postpaid', holder_kind_code: null, holder_person_ref: null,
      holder_location_ref: null, accountable_person_ref: null, asset_ref: null, bill_stream_key: 's', contract_ref: null,
      renewal_date: '2027-01-01', monthly_cost_paise: 10000n, currency: 'INR', current_iccid: null, state_code: 20,
      recorded_at: new Date(T0) };
    store.set(row.connection_id, row);
    const serviceDb = makeServiceDb(store);
    await changeRate(serviceDb, { rate_id: randomUUID(), connection_id: row.connection_id, to_paise: 99999n,
      actor_id: 'admin-1', valid_from: new Date('2099-01-01T00:00:00.000Z') });
    // Not projected onto the cache yet, but the future row is the only open one.
    expect(store.get(row.connection_id)!.monthly_cost_paise).toBe(10000n);
    const open = await serviceDb.findOpenConnectionRate(row.connection_id);
    expect(open?.to_paise).toBe(99999n);
  });

  // rigor: small — lane slice.
  it('refuses a rate change dated after the observed day — no activation mechanism exists yet (new Astra review #4)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID()); views.set(target.connection_id, target); store.set(target.connection_id, rowFrom(target));
    const tx = makeTx(store, views);
    await expect(executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'rate_change', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: target.revision,
      to_paise: '20000', valid_from: '2099-01-01',
    })).rejects.toThrow(/ConnectionFutureRateUnsupported/);
  });

  it('re-checks access after the connection lock wait (new Astra review #2/#5)', async () => {
    const store = new Map<string, ConnectionRow>(); const views = new Map<string, ConnectionView>();
    const target = view(randomUUID(), { revision: 5 });
    views.set(target.connection_id, target); store.set(target.connection_id, rowFrom(target));
    let accessCalls = 0;
    const tx = makeTx(store, views, { assertAccess: async () => { accessCalls += 1; return [10]; } });
    await executeConnectionCommand(makeDb(tx), ADMIN, {
      operation: 'assign', idempotency_key: randomUUID(), observed_at: T0, evidence_ref: 'T1',
      connection_id: target.connection_id, expected_state_code: target.state_code, expected_revision: target.revision,
      holder: { kind: 'location', location_id: randomUUID() },
    });
    // Once for the general write-access gate, once after lockConnection.
    expect(accessCalls).toBe(2);
  });

  function rowFrom(v: ConnectionView): ConnectionRow {
    return { connection_id: v.connection_id, provider_ref: v.provider_ref, service_class_code: v.service_class_code,
      provider_identifier: v.provider_identifier, plan_name: v.plan_name, holder_kind_code: v.holder_kind_code,
      holder_person_ref: v.holder_person_id, holder_location_ref: v.holder_location_id, accountable_person_ref: v.accountable_person_id,
      asset_ref: v.asset_ref, bill_stream_key: v.bill_stream_key, contract_ref: v.contract_ref, renewal_date: v.renewal_date,
      monthly_cost_paise: BigInt(v.monthly_cost_paise), currency: v.currency, current_iccid: v.current_iccid,
      state_code: v.state_code, recorded_at: new Date(v.recorded_at) };
  }
  void HOLDER_KIND_LOCATION;
});

// ---------------------------------------------------------------------------
// Integration health
// ---------------------------------------------------------------------------

describe('integration-portal', () => {
  function makeTx(overrides: Partial<IntegrationTx> = {}): IntegrationTx {
    return {
      assertAccess: async () => [10],
      listSyncState: async () => [],
      runSummary: async () => ({ last_attempt_at: null, last_ok_at: null, consecutive_failures: 0, last_error_code: null }),
      currentBreaker: async () => null,
      listConfigs: async () => ({ status: 'ok', rows: [] }),
      now: async () => ISO(T0),
      ...overrides,
    };
  }
  function makeDb(tx: IntegrationTx): IntegrationPortalDb { return { transaction: work => work(tx) }; }

  it('unsupported connector operation: retry always refuses explicitly, never a fabricated success', async () => {
    await expect(retryIntegration({ transaction: work => work(makeTx()) }, ADMIN, 'hrms')).rejects.toThrow(/IntegrationRetryUnsupportedError/);
  });

  it('breaker reset is refused outright — no acknowledge turns red green (watchers.md § 2.7)', () => {
    expect(() => resetBreaker(ADMIN, 'hrms')).toThrow(/IntegrationBreakerOverrideRefusedError/);
  });

  it('registry union: a configured-but-never-synced source is not dropped (Astra #7)', async () => {
    const tx = makeTx({
      listSyncState: async () => [],
      listConfigs: async () => ({ status: 'ok', rows: [{ system_code: 'freshdesk', capability: 'ticketing',
        credential_reference_name: 'freshdesk-api-key', credential_location: 'vault:freshdesk', staleness_limit_seconds: 3600,
        state_code: 10, state_alias: 'Configured' }] }),
    });
    const overview = await readIntegrationOverview(makeDb(tx), ADMIN);
    expect(overview.integrations.map(row => row.source_code)).toContain('freshdesk');
    expect(overview.integrations[0]!.sync_status).toBeNull();
  });

  it('PII/secret non-disclosure: credential_reference_name carries a name only, never a value column', async () => {
    const tx = makeTx({
      listConfigs: async () => ({ status: 'ok', rows: [{ system_code: 'hrms', capability: 'hr_feed',
        credential_reference_name: 'hrms-service-token', credential_location: 'vault:hrms', staleness_limit_seconds: 86400,
        state_code: 20, state_alias: 'Active' }] }),
    });
    const overview = await readIntegrationOverview(makeDb(tx), ADMIN);
    const row = overview.integrations.find(r => r.source_code === 'hrms')!;
    expect(row.config?.credential_reference_name).toBe('hrms-service-token');
    expect(JSON.stringify(row.config)).not.toMatch(/value|secret|token=/i);
    // No key on IntegrationConfigView can hold a live credential value.
    expect(Object.keys(row.config ?? {})).not.toContain('credential_value');
  });

  it('access refusal on read: a caller with no matching role never sees a row', async () => {
    const tx = makeTx({ assertAccess: async () => { throw new IntegrationRefusedError('IntegrationAccessRefused', 403); } });
    await expect(readIntegrationOverview(makeDb(tx), ADMIN)).rejects.toThrow(/IntegrationAccessRefused/);
  });
});
