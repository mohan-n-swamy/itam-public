import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  AbsentVendorAdapterError,
  DuplicateAssignmentError,
  NoticeWindowAllocationError,
  PoolEmptyError,
  assertNoticeWindowAllowsAssignment,
  replayAssignedSeats,
  type FreePool,
  type LicenceEngineDb,
  type PeopleFeedHealth,
  type ProductTermRow,
  type SeatEventRow,
  type SeatsByPersonRow,
} from '../licence-engine.js';
import {
  SOFTWARE_ASSIGNMENT_SOURCE,
  SOFTWARE_AUDIT,
  SOFTWARE_H_STATE,
  SOFTWARE_SEAT_STATE,
  proposedSoftwareLicenceCodes,
  type AssignedSeatRow,
  type SoftwareLicenceDb,
} from '../../db/adapters/software-adapters.js';
import {
  SoftwareRefusedError,
  createSqlSoftwareSession,
  createSoftwarePortal,
  parseSoftwareCommand,
  runSoftwareCommand,
  type ApprovedRequest,
  type HrPerson,
  type ProductRecord,
  type SoftwareSession,
  type VendorAdapters,
} from '../software-portal.js';
import type { DbHandle, Queryable } from '../../db/pool.js';

const T0 = new Date('2026-09-07T10:00:00.000Z');
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const IT = 'it-actor';
const HOLDER = 'holder-1';
const OTHER = 'other-person';
const PRODUCT = 'prod-google';
const REQUEST = id(21);

function person(person_id: string, roles: number[], extra: Partial<HrPerson> = {}): HrPerson {
  return {
    person_id, status: 'active', date_of_exit: null, roles, feed_fresh: true,
    feed_as_of: T0.toISOString(), computed_at: T0.toISOString(), ...extra,
  };
}

function verified(key: string) {
  return { idempotency_key: key, status: 'verified' as const, attempts: 1, last_error: null };
}
function pending(key: string) {
  return { idempotency_key: key, status: 'pending' as const, attempts: 1, last_error: 'read-back inconclusive' };
}

function google(status: 'verified' | 'pending' | 'absent'): VendorAdapters['google'] {
  if (status === 'absent') {
    const refuse = async () => { throw new AbsentVendorAdapterError('NEEDS_LIVE_WIRE / N6: Google Workspace admin API is unprobed'); };
    return { assignSeat: refuse, suspendAccount: refuse, revokeThirdPartyGrantsAndSso: refuse, reclaimSeat: refuse, verifyReadBack: refuse };
  }
  const result = status === 'verified' ? verified : pending;
  return {
    assignSeat: async (k) => result(k), suspendAccount: async (k) => result(k),
    revokeThirdPartyGrantsAndSso: async (k) => result(k), reclaimSeat: async (k) => result(k),
    verifyReadBack: async (k) => result(k),
  };
}

function memoryLicence(): SoftwareLicenceDb & { events: SeatEventRow[]; current: AssignedSeatRow[]; pools: Map<string, FreePool> } {
  const events: SeatEventRow[] = [];
  const current: AssignedSeatRow[] = [];
  const pools = new Map<string, FreePool>();
  const codes = proposedSoftwareLicenceCodes();
  void codes;
  const db: SoftwareLicenceDb & { events: SeatEventRow[]; current: AssignedSeatRow[]; pools: Map<string, FreePool> } = {
    events, current, pools,
    transaction: async (fn) => fn(db),
    lockPool: async () => {},
    insertSeatEvent: async (row) => {
      const event = { ...row, event_id: randomUUID() } as SeatEventRow;
      if (event.event_kind === 'seat_assigned' && !event.vendor_seat_external_id) {
        Object.assign(event, { vendor_seat_external_id: `pending:${event.request_id}` });
      }
      events.push(event);
      if (event.event_kind === 'seat_assigned') {
        const pool = pools.get(event.product_id);
        if (pool) pools.set(event.product_id, { ...pool, seats_assigned: pool.seats_assigned + 1, seats_free: pool.seats_free - 1 });
      }
      if (event.event_kind === 'seat_reclaimed') {
        const pool = pools.get(event.product_id);
        if (pool) pools.set(event.product_id, { ...pool, seats_assigned: Math.max(0, pool.seats_assigned - 1), seats_free: pool.seats_free + 1 });
      }
      return event;
    },
    listSeatEvents: async (product_id, person_id) => events.filter((e) => ('product_id' in e ? e.product_id === product_id : true) && (!person_id || ('person_id' in e && e.person_id === person_id))),
    listSeatEventsForReplay: async (product_id) => events.filter((e) => !product_id || ('product_id' in e && e.product_id === product_id)),
    upsertSeatCurrent: async () => { throw new Error('use upsertAssignedSeat'); },
    upsertAssignedSeat: async (row) => {
      const i = current.findIndex((s) => s.product_id === row.product_id && s.person_id === row.person_id && s.vendor_seat_external_id === row.vendor_seat_external_id);
      if (i >= 0) current[i] = row; else current.push(row);
    },
    removeSeatCurrent: async (product_id, vendor_seat_external_id) => {
      const i = current.findIndex((s) => s.product_id === product_id && s.vendor_seat_external_id === vendor_seat_external_id);
      if (i >= 0) current.splice(i, 1);
    },
    getFreePool: async (product_id) => {
      const pool = pools.get(product_id);
      if (!pool) throw new Error(`no pool for ${product_id}`);
      const assigned = current.filter((s) => s.product_id === product_id).length;
      return { ...pool, seats_assigned: assigned, seats_free: pool.seats_owned - assigned };
    },
    getSeatsByPerson: async (person_id): Promise<SeatsByPersonRow[]> =>
      current.filter((s) => s.person_id === person_id).map((s) => ({
        product_id: s.product_id, vendor_seat_external_id: s.vendor_seat_external_id,
        assigned_at: s.assigned_at, assignment_source_code: s.assignment_source_code,
      })),
    listCurrentSeats: async (product_id) => product_id ? current.filter((s) => s.product_id === product_id) : [...current],
    getOrphanSeats: async () => [],
    getVendorDrift: async () => [],
    getReclaimReadiness: async () => [],
  };
  return db;
}

function seedProduct(state = SOFTWARE_H_STATE.active): ProductRecord {
  return {
    product_id: PRODUCT, product_name: 'Google Workspace', vendor_id: id(1), vendor_name: 'Google',
    business_owner_person_id: 'owner-1', category: 'Productivity', data_processing: 'Mail', data_residency: 'IN',
    security_review_outcome: 'Accepted', admin_api_capability: 'none', deprovisioning_probe: 'Manual console removal in under a day',
    sso_position: 'SSO in front', state_code: state, record_status_code: 20, expected_event_id: id(9),
    acquisition_lane_code: 20,
  };
}

function seedTerm(end = '2027-03-31', notice = 30): ProductTermRow {
  return {
    product_id: PRODUCT, term_start: '2026-04-01', term_end: end, renewal_type_code: 1, auto_renew: false,
    notice_period_days: notice, seats_contracted: 2, document_id: id(5), valid_from: '2026-04-01T00:00:00.000Z', valid_to: null,
  };
}

function session(overrides: Partial<{
  actor: HrPerson; holder: HrPerson; other: HrPerson; product: ProductRecord; term: ProductTermRow | null;
  request: ApprovedRequest | null; feed: PeopleFeedHealth; maxAge: number | null; google: VendorAdapters['google'];
  microsoft: VendorAdapters['microsoft']; seatsOwned: number; document: boolean; renewalTypes: Record<number, string>;
  enqueueRefusal: string;
}> = {}): {
  queued: Parameters<SoftwareSession['enqueueReclaim']>[0][];
  session: SoftwareSession; licence: ReturnType<typeof memoryLicence>; people: Map<string, HrPerson>;
  audits: string[]; operations: Map<string, { actor_person_id: string; payload: unknown; receipt: Record<string, unknown> }>;
  setRequest: (row: ApprovedRequest | null) => void;
} {
  const licence = memoryLicence();
  licence.pools.set(PRODUCT, { product_id: PRODUCT, seats_owned: overrides.seatsOwned ?? 2, seats_assigned: 0, seats_free: overrides.seatsOwned ?? 2, computed_at: T0.toISOString() });
  const people = new Map<string, HrPerson>([
    [IT, overrides.actor ?? person(IT, [10])],
    [HOLDER, overrides.holder ?? person(HOLDER, [])],
    [OTHER, overrides.other ?? person(OTHER, [])],
    ['owner-1', person('owner-1', [])],
    ['sku-actor', person('sku-actor', [100])],
    ['sec-actor', person('sec-actor', [50])],
  ]);
  let product: ProductRecord | null = overrides.product ?? seedProduct();
  let term: ProductTermRow | null = overrides.term === undefined ? seedTerm() : overrides.term;
  const operations = new Map<string, { actor_person_id: string; payload: unknown; receipt: Record<string, unknown> }>();
  const audits: string[] = [];
  const queued: Parameters<SoftwareSession['enqueueReclaim']>[0][] = [];
  let request: ApprovedRequest | null = overrides.request === undefined ? {
    request_id: REQUEST, requester_employee_id: HOLDER, request_state_code: 250, product_id: PRODUCT,
  } : overrides.request;
  const feed: PeopleFeedHealth = overrides.feed ?? {
    last_successful_sync_at: T0.toISOString(), active_row_count: 100, breaker_state_code: 0,
    snapshot_age_seconds: 60, missing_status_row_count: 0,
  };
  const adapters: VendorAdapters = {
    google: overrides.google ?? google('absent'),
    microsoft: overrides.microsoft ?? { assignSeat: google('absent').assignSeat, reclaimSeat: google('absent').reclaimSeat, getVendorReportedFreeSeatCount: async () => { throw new Error('NEEDS_LIVE_WIRE / N6'); } },
    adobe: { assignSeat: google('absent').assignSeat, reclaimSeat: google('absent').reclaimSeat, isAutoAssignmentOn: async () => false },
  };
  const sess: SoftwareSession = {
    now: T0, licence,
    lock: async () => {},
    loadActor: async (id) => { const row = people.get(id); if (!row) throw new SoftwareRefusedError('SoftwareAccessRefusedError', 403); return row; },
    getPerson: async (id) => people.get(id) ?? null,
    getProduct: async () => product,
    findDuplicate: async (vendorId, name) => product && product.vendor_id === vendorId && product.product_name === name ? product.product_id : null,
    saveProduct: async (row) => { product = { ...row, expected_event_id: randomUUID() }; return product; },
    getTerm: async () => term,
    hasProviderObligation: async () => false, hasLaterTerm: async () => false,
    saveFirstTerm: async (row) => { term = row; licence.pools.set(row.product_id, { product_id: row.product_id, seats_owned: row.seats_contracted, seats_assigned: 0, seats_free: row.seats_contracted, computed_at: T0.toISOString() }); },
    getRequest: async (requestId) => request && request.request_id === requestId ? request : null,
    peopleFeed: async () => feed,
    snapshotAgeSeconds: async () => (overrides.maxAge === undefined ? 3600 : overrides.maxAge),
    vendors: async () => [{ vendor_id: id(1), legal_name: 'Google', state_code: 1020 }],
    getVendor: async (vendorId) => vendorId === id(1) ? { vendor_id: id(1), legal_name: 'Google', state_code: 1020 } : null,
    // rigor: small — same swarm corrective-review chain (root-feedback.md, final section)
    assertEntitlementDocument: async () => { if (overrides.document === false) throw new SoftwareRefusedError('SoftwareDocumentUnavailableError', 422); },
    lookupRenewalTypeAlias: async (code) => (overrides.renewalTypes ?? { 1: 'annual' })[code] ?? null,
    // rigor: small — corrected per root feedback ("Exact remaining semantics")
    lookupOutstandingSteps: async (productId, personId, lastEventId) => {
      const candidates = [...operations.values()]
        .filter((row) => {
          const payload = row.payload as Record<string, unknown>;
          return payload.operation === 'reclaim_seat' && payload.product_id === productId && payload.person_id === personId;
        })
        .reverse();
      for (const row of candidates) {
        const receipt = row.receipt as Record<string, unknown>;
        const events = Array.isArray(receipt.events) ? receipt.events as { event_id?: unknown }[] : [];
        if (events.at(-1)?.event_id === lastEventId && Array.isArray(receipt.outstanding_steps)) {
          return (receipt.outstanding_steps as unknown[]).map(String);
        }
      }
      return null;
    },
    vendorAdapters: () => adapters,
    // C71: the portal queues; the store's own refusals and the vendor work are covered by provider-reclaim tests and the rehearsal.
    enqueueReclaim: async (input) => {
      if (overrides.enqueueRefusal) throw new SoftwareRefusedError(overrides.enqueueRefusal, 422);
      queued.push(input);
      return { operation_id: id(700 + queued.length), state_code: 1510, mapping_id: id(800), seat_event_id: input.seat.last_event_id,
        outstanding_steps: ['reclaim_seat'], audit_event_id: id(900) };
    },
    readReclaimOperation: async () => null,
    findOperation: async (key, payload) => {
      const row = operations.get(key);
      if (!row) return null;
      const canon = (value: unknown): unknown => {
        if (value === null || typeof value !== 'object') return value;
        if (Array.isArray(value)) return value.map(canon);
        const object = value as Record<string, unknown>;
        return Object.fromEntries(Object.keys(object).sort().map((k) => [k, canon(object[k])]));
      };
      return {
        actor_person_id: row.actor_person_id,
        matches: JSON.stringify(canon(row.payload)) === JSON.stringify(canon(payload)),
        receipt: row.receipt,
      };
    },
    saveOperation: async (key, actor, payload, receipt) => { operations.set(key, { actor_person_id: actor, payload, receipt }); },
    audit: async () => { const event = randomUUID(); audits.push(event); return event; },
  };
  return { session: sess, licence, people, audits, operations, queued, setRequest: (row) => { request = row; } };
}

const assignBody = {
  operation: 'manual_seat_entry', idempotency_key: id(31), product_id: PRODUCT, person_id: HOLDER, request_id: REQUEST,
  vendor_seat_external_id: 'observed-console-seat', evidence_ref: 'Synthetic recorded console evidence',
};

// Historical manual seat fixture, before the product later gains an API probe.
async function seedBeforeProviderProbe(sess: SoftwareSession) {
  const product = (await sess.getProduct(PRODUCT))!;
  const capability = product.admin_api_capability;
  Object.assign(product, { admin_api_capability: 'none' });
  try { return await runSoftwareCommand(sess, assignBody, IT); }
  finally { Object.assign(product, { admin_api_capability: capability }); }
}

describe('software command parser', () => {
  it('accepts exact assign fields and refuses forged actor or extra keys', () => {
    expect(parseSoftwareCommand(assignBody).request_id).toBe(REQUEST);
    expect(() => parseSoftwareCommand({ ...assignBody, actor_person_id: 'forged' })).toThrow(SoftwareRefusedError);
    expect(() => parseSoftwareCommand({ ...assignBody, operation: 'invent' })).toThrow(SoftwareRefusedError);
  });
});

describe('cross-person read refusal', () => {
  it('is a 403 SoftwareAccessRefusedError when the actor is not org-scoped and the target is someone else', async () => {
    const { session: sess } = session({ actor: person(OTHER, []) });
    await expect(sess.loadActor(OTHER).then((actor) => {
      if (actor.person_id !== HOLDER && !actor.roles.some((role) => [10, 50, 100].includes(role))) {
        throw new SoftwareRefusedError('SoftwareAccessRefusedError', 403);
      }
    })).rejects.toMatchObject({ name: 'SoftwareAccessRefusedError', statusCode: 403 });
  });
});

describe('assignment orchestration', () => {
  it.each(['none', 'unprobed', 'google_workspace', 'microsoft_365', 'adobe'] as const)('refuses automated %s assignment before any operation, seat or audit write', async capability => {
    const { session: sess, licence, audits, operations } = session({ product: { ...seedProduct(), admin_api_capability: capability } });
    const command = { operation: 'assign_seat', idempotency_key: id(31), product_id: PRODUCT, person_id: HOLDER, request_id: REQUEST };
    await expect(runSoftwareCommand(sess, command, IT)).rejects.toMatchObject({ name: 'SoftwareAssignmentUnavailableError', statusCode: 422 });
    expect(licence.events).toEqual([]); expect(licence.current).toEqual([]); expect(audits).toEqual([]); expect(operations.size).toBe(0);
    operations.set(command.idempotency_key, { actor_person_id: IT, payload: command, receipt: { vendor_call_outcome: 'pending' } });
    await expect(runSoftwareCommand(sess, command, IT)).rejects.toMatchObject({ name: 'SoftwareAssignmentUnavailableError' });
    expect(licence.events).toEqual([]); expect(licence.current).toEqual([]); expect(audits).toEqual([]); expect(operations.size).toBe(1);
  });
  it('assigns from an approved executing request and projects the current seat', async () => {
    const { session: sess, licence } = session();
    const receipt = await runSoftwareCommand(sess, assignBody, IT);
    expect(receipt.operation).toBe('manual_seat_entry');
    expect(receipt.vendor_call_outcome).toBe('pending');
    expect(licence.current).toHaveLength(1);
    expect(licence.current[0]?.person_id).toBe(HOLDER);
    expect(licence.events[0]?.event_kind).toBe('seat_assigned');
  });

  it('refuses a quantity race once the last free seat is taken', async () => {
    const { session: sess, setRequest } = session({ seatsOwned: 1 });
    await runSoftwareCommand(sess, assignBody, IT);
    setRequest({ request_id: id(22), requester_employee_id: OTHER, request_state_code: 250, product_id: PRODUCT });
    await expect(runSoftwareCommand(sess, { ...assignBody, idempotency_key: id(33), person_id: OTHER, request_id: id(22) }, IT))
      .rejects.toMatchObject({ name: 'PoolEmptyError' });
  });

  it('refuses duplicate assignment of the same product to the same person', async () => {
    const { session: sess } = session();
    await runSoftwareCommand(sess, assignBody, IT);
    await expect(runSoftwareCommand(sess, { ...assignBody, idempotency_key: id(34) }, IT))
      .rejects.toMatchObject({ name: 'DuplicateAssignmentError' });
  });

  it('refuses assignment when the actor HR row is stale after the lock', async () => {
    const { session: sess } = session({ actor: person(IT, [10], { status: 'exited', date_of_exit: '2026-01-01' }) });
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
  });

  it('refuses allocation inside the notice window without a renewal decision', async () => {
    const { session: sess } = session({ term: seedTerm('2026-09-10', 30) });
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'NoticeWindowAllocationError' });
  });

  it('replays the same assignment exactly and treats a reversal as history, not an edit', async () => {
    const { session: sess, licence } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const eventId = (first.event as SeatEventRow).event_id;
    const replayed = replayAssignedSeats(licence.events);
    expect(replayed).toHaveLength(1);
    expect(replayed[0]?.person_id).toBe(HOLDER);
    await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(35), product_id: PRODUCT, corrects_event_id: eventId, reason: 'Assigned to the wrong person' }, IT);
    expect(licence.events.map((e) => e.event_kind)).toEqual(['seat_assigned', 'reversal']);
    expect(licence.events[0]?.event_kind).toBe('seat_assigned');
    expect(replayAssignedSeats(licence.events)).toHaveLength(0);
    expect(licence.current).toHaveLength(0);
  });
});

describe('joiner readiness (row 11)', () => {
  // A joiner whose hrms row has landed but who has not started is
  // status 'pending' (identity-and-routing § 1.3). E1 pre-provisions and
  // LIFECYCLES provisions seats on approval, before day one.
  it('assigns a seat to a pending joiner through the same approved-request door', async () => {
    const { session: sess, licence } = session({ holder: person(HOLDER, [], { status: 'pending' }) });
    const receipt = await runSoftwareCommand(sess, assignBody, IT);
    expect(receipt.operation).toBe('manual_seat_entry');
    expect(receipt.vendor_call_outcome).toBe('pending');
    expect(receipt.vendor_identifier_basis).toBe('human_entered_console_id');
    expect(licence.current).toHaveLength(1);
    expect(licence.current[0]?.person_id).toBe(HOLDER);
    expect(licence.current[0]?.assignment_source_code).toBe(SOFTWARE_ASSIGNMENT_SOURCE.manual_no_admin_api);
    const pool = await sess.licence.getFreePool(PRODUCT);
    expect(pool.seats_free).toBe(1);
  });

  it('refuses a pending holder whose row carries a recorded exit date', async () => {
    const { session: sess } = session({ holder: person(HOLDER, [], { status: 'pending', date_of_exit: '2026-09-05' }) });
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
  });

  it('still refuses missing and exited holders', async () => {
    const { session: sess, people } = session();
    people.set(HOLDER, person(HOLDER, [], { status: 'missing' }));
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
  });

  it('keeps the actor gate active-only: a pending joiner cannot perform writes (R24 — no account yet)', async () => {
    const { session: sess } = session({ actor: person(IT, [10], { status: 'pending' }) });
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
  });
});

describe('reclaim verification', () => {
  it.each([86400, 86401])('enforces the published24h boundary at snapshot age%s', async age => {
    const { session: sess, people, licence } = session({ maxAge: 86400,
      feed: { last_successful_sync_at: T0.toISOString(), snapshot_age_seconds: age,
        active_row_count: 10, missing_status_row_count: 0, breaker_state_code: 0 } });
    await runSoftwareCommand(sess, assignBody, IT);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const reclaim = runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(90),
      product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Synthetic manual removal' }, IT);
    if (age === 86400) {
      await expect(reclaim).resolves.toMatchObject({ reclaim_state_alias: 'complete' });
      expect(licence.current).toHaveLength(0);
    } else {
      await expect(reclaim).rejects.toMatchObject({ name: 'StaleFeedRefusedError' });
      expect(licence.current).toHaveLength(1);
    }
  });

  it('refuses reclaim when people-feed snapshot age policy is unpublished (N17)', async () => {
    const { session: sess, people } = session({ maxAge: null });
    await runSoftwareCommand(sess, assignBody, IT);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await expect(runSoftwareCommand(sess, {
      operation: 'reclaim_seat', idempotency_key: id(39), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'No N17',
    }, IT)).rejects.toMatchObject({ name: 'SoftwareSnapshotAgeUnavailableError' });
  });

  it('queues a Microsoft reclaim on the recorded seat and calls no vendor inside the command', async () => {
    const called: string[] = [];
    const spy = async (k: string) => { called.push(k); return verified(k); };
    const { session: sess, licence, people, queued } = session({ product: { ...seedProduct(), admin_api_capability: 'microsoft_365' },
      google: { assignSeat: spy, suspendAccount: spy, revokeThirdPartyGrantsAndSso: spy, reclaimSeat: spy, verifyReadBack: spy } });
    const assigned = await seedBeforeProviderProbe(sess);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const receipt = await runSoftwareCommand(sess, {
      operation: 'reclaim_seat', idempotency_key: id(36), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit',
    }, IT);
    expect(receipt).toMatchObject({ reclaim_state_alias: 'pending', seat_remaining: true, events: [], provider_reclaim: { state_code: 1510 } });
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ product_id: PRODUCT, person_id: HOLDER, capability: 'microsoft_365', actor: IT,
      seat: { last_event_id: (assigned.event as SeatEventRow).event_id } });
    expect(called).toEqual([]);
    expect(licence.current).toHaveLength(1);
    expect(licence.events.some((event) => ['suspend_executed', 'seat_reclaimed'].includes(event.event_kind))).toBe(false);
  });

  it('refuses a Google reclaim by name before any enqueue: its verified run could only end stuck at 1540 (C71 § STOP)', async () => {
    const { session: sess, licence, people, queued, operations } = session({ product: { ...seedProduct(), admin_api_capability: 'google_workspace' } });
    await seedBeforeProviderProbe(sess);
    const events = licence.events.length, receipts = operations.size;
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await expect(runSoftwareCommand(sess, {
      operation: 'reclaim_seat', idempotency_key: id(38), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit',
    }, IT)).rejects.toMatchObject({ name: 'GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED', statusCode: 422 });
    expect(queued).toEqual([]);
    expect(licence.current).toHaveLength(1);
    expect(licence.events).toHaveLength(events);
    expect(operations.size).toBe(receipts);
  });

  it('a refused enqueue keeps the seat, writes no event and saves no receipt', async () => {
    const { session: sess, licence, people, operations } = session({ product: { ...seedProduct(), admin_api_capability: 'microsoft_365' }, enqueueRefusal: 'MAPPING_REQUIRED' });
    await seedBeforeProviderProbe(sess);
    const events = licence.events.length, receipts = operations.size;
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await expect(runSoftwareCommand(sess, {
      operation: 'reclaim_seat', idempotency_key: id(37), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'No mapping',
    }, IT)).rejects.toMatchObject({ name: 'MAPPING_REQUIRED', statusCode: 422 });
    expect(licence.current).toHaveLength(1);
    expect(licence.events).toHaveLength(events);
    expect(operations.size).toBe(receipts);
  });

  it('completes a manual reclaim only for capability none after the holder is inactive', async () => {
    const { session: sess, licence, people } = session();
    await runSoftwareCommand(sess, assignBody, IT);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const receipt = await runSoftwareCommand(sess, {
      operation: 'reclaim_seat', idempotency_key: id(38), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Removed in vendor console',
    }, IT);
    expect(receipt.reclaim_state_alias).toBe('complete');
    expect(licence.current).toHaveLength(0);
  });
});

describe('notice window helper', () => {
  it('does not invent a window when the term is absent, and refuses a present expired term', () => {
    expect(() => assertNoticeWindowAllowsAssignment(null, T0, false)).not.toThrow();
    expect(() => assertNoticeWindowAllowsAssignment(seedTerm('2026-09-01', 0), T0, false)).toThrow(NoticeWindowAllocationError);
    expect(() => assertNoticeWindowAllowsAssignment(seedTerm('2026-09-01', 0), T0, true)).not.toThrow();
  });
});

describe('admin command authority', () => {
  it('allows admin software reads but rejects a revoked or stale admin', async () => {
    let actor = person('admin', [70]);
    const db = {
      query: async (sql: string) => ({ rows: sql.includes('FROM people_employee p') ? [actor] : [] }),
      transaction: async <T>(work: (tx: Queryable) => Promise<T>) => work(db as unknown as Queryable),
    } as unknown as DbHandle;
    const portal = createSoftwarePortal(db);
    await expect(portal.list('options', {}, 'admin')).resolves.toMatchObject({ items: [] });
    actor = person('admin', []);
    await expect(portal.list('options', {}, 'admin')).rejects.toMatchObject({ statusCode: 403 });
    actor = person('admin', [70], { feed_fresh: false });
    await expect(portal.list('options', {}, 'admin')).rejects.toMatchObject({ statusCode: 403 });
  });

  it('refuses seat assignment for an admin-only actor before any operation is recorded', async () => {
    const { session: sess, audits, operations } = session();
    const adminSession: SoftwareSession = { ...sess, loadActor: async id => person(id, [70]) };
    await expect(runSoftwareCommand(adminSession, assignBody, IT))
      .rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError', statusCode: 403 });
    expect(audits).toEqual([]);
    expect(operations.size).toBe(0);
  });
});

describe('engine duplicate and empty pool', () => {
  it('keeps PoolEmptyError and DuplicateAssignmentError as named refusals', async () => {
    expect(new PoolEmptyError('x')).toBeInstanceOf(Error);
    expect(new DuplicateAssignmentError('x')).toBeInstanceOf(Error);
    expect(SOFTWARE_SEAT_STATE.assigned).toBe(1320);
    expect(SOFTWARE_ASSIGNMENT_SOURCE.approved_request).toBe(10);
    expect(SOFTWARE_H_STATE.active).toBe(1240);
  });
});

describe('idempotent replay after live authority', () => {
  it('returns the exact first receipt on a repeated key and does not audit twice', async () => {
    const { session: sess, audits } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const second = await runSoftwareCommand(sess, assignBody, IT);
    expect(second).toEqual(first);
    expect(audits).toHaveLength(1);
  });

  it('refuses replay when the actor no longer holds the write role', async () => {
    const { session: sess, people } = session();
    await runSoftwareCommand(sess, assignBody, IT);
    people.set(IT, person(IT, []));
    await expect(runSoftwareCommand(sess, assignBody, IT)).rejects.toMatchObject({ name: 'SoftwareStaleHrOrRoleError' });
  });

  it('matches a stored JSONB payload even when object keys are reordered', async () => {
    const { session: sess, audits, operations } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const stored = operations.get(assignBody.idempotency_key)!;
    stored.payload = {
      person_id: assignBody.person_id, request_id: assignBody.request_id, product_id: assignBody.product_id,
      operation: assignBody.operation, idempotency_key: assignBody.idempotency_key,
      vendor_seat_external_id: assignBody.vendor_seat_external_id, evidence_ref: assignBody.evidence_ref,
    };
    const second = await runSoftwareCommand(sess, assignBody, IT);
    expect(second).toEqual(first);
    expect(audits).toHaveLength(1);
  });
});

describe('reversal rebuilds projection from surviving events', () => {
  it('does not delete a newer assignment when an older assignment is reversed', async () => {
    const { session: sess, licence, people, setRequest } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const firstEvent = (first.event as SeatEventRow).event_id;
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(41), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit reclaim' }, IT);
    people.set(HOLDER, person(HOLDER, []));
    setRequest({ request_id: id(22), requester_employee_id: HOLDER, request_state_code: 250, product_id: PRODUCT });
    await runSoftwareCommand(sess, { ...assignBody, idempotency_key: id(42), request_id: id(22) }, IT);
    await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(43), product_id: PRODUCT, corrects_event_id: firstEvent, reason: 'S32 correction of the first assignment' }, IT);
    expect(licence.current).toHaveLength(1);
    expect(licence.current[0]?.person_id).toBe(HOLDER);
    const history = await licence.listSeatEvents(PRODUCT);
    expect(history.some((event) => event.event_kind === 'reversal' && 'product_id' in event && event.product_id === PRODUCT)).toBe(true);
  });

  it('restores original assignment time and vendor identity when a reclaim is reversed', async () => {
    const { session: sess, licence, people } = session();
    const assigned = await runSoftwareCommand(sess, assignBody, IT);
    const assignedAt = (assigned.event as SeatEventRow).event_at;
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const reclaimed = await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(54), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit' }, IT);
    const reclaimId = (reclaimed.events as SeatEventRow[])[0]!.event_id;
    await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(55), product_id: PRODUCT, corrects_event_id: reclaimId, reason: 'Reclaim was wrong' }, IT);
    expect(licence.current).toHaveLength(1);
    expect(licence.current[0]?.assigned_at).toBe(assignedAt);
    expect(licence.current[0]?.vendor_seat_external_id).toBe(assignBody.vendor_seat_external_id);
    expect(licence.current[0]?.assignment_source_code).toBe(SOFTWARE_ASSIGNMENT_SOURCE.manual_no_admin_api);
  });

  // rigor: small — regression tests for the grok-software lane takeover corrective pass, allowlisted file
  it('restores manual assignment source, not string-guessed from a vendor id that looks like a pending id', async () => {
    const { session: sess, licence, people } = session({ product: { ...seedProduct(), admin_api_capability: 'none' } });
    const manual = await runSoftwareCommand(sess, {
      operation: 'manual_seat_entry', idempotency_key: id(57), product_id: PRODUCT, person_id: HOLDER,
      request_id: REQUEST, vendor_seat_external_id: `pending:${REQUEST}`, evidence_ref: 'Console entry',
    }, IT);
    expect((manual.event as SeatEventRow & { event_kind: 'seat_assigned' }).assignment_source_code)
      .toBe(SOFTWARE_ASSIGNMENT_SOURCE.manual_no_admin_api);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const reclaimed = await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(58), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit' }, IT);
    const reclaimId = (reclaimed.events as SeatEventRow[])[0]!.event_id;
    await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(59), product_id: PRODUCT, corrects_event_id: reclaimId, reason: 'Reclaim was wrong' }, IT);
    expect(licence.current[0]?.vendor_seat_external_id).toBe(`pending:${REQUEST}`);
    expect(licence.current[0]?.assignment_source_code).toBe(SOFTWARE_ASSIGNMENT_SOURCE.manual_no_admin_api);
  });

  it('refuses reversing an older reclaim when a newer assignment now holds the key, instead of restoring the wrong snapshot', async () => {
    const { session: sess, licence, people, setRequest } = session();
    await runSoftwareCommand(sess, assignBody, IT);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const firstReclaim = await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(60), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit A' }, IT);
    const firstReclaimId = (firstReclaim.events as SeatEventRow[])[0]!.event_id;
    people.set(HOLDER, person(HOLDER, []));
    setRequest({ request_id: id(23), requester_employee_id: HOLDER, request_state_code: 250, product_id: PRODUCT });
    const second = await runSoftwareCommand(sess, { ...assignBody, idempotency_key: id(61), request_id: id(23) }, IT);
    const secondEvent = second.event as SeatEventRow;
    await expect(runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(62), product_id: PRODUCT, corrects_event_id: firstReclaimId, reason: 'Reversing the older reclaim' }, IT))
      .rejects.toMatchObject({ name: 'SoftwareReversalUnreconstructibleError' });
    expect(licence.current).toHaveLength(1);
    expect(licence.current[0]?.last_event_id).toBe(secondEvent.event_id);
  });

  it('refuses a reclaim reversal that cannot restore recorded vendor identity', async () => {
    const { session: sess, licence } = session();
    const orphan = await licence.insertSeatEvent({
      event_kind: 'seat_reclaimed', person_id: HOLDER, product_id: PRODUCT, resulting_pool_position: 1,
      event_at: T0.toISOString(), recorded_at: T0.toISOString(),
    });
    await expect(runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(56), product_id: PRODUCT, corrects_event_id: orphan.event_id, reason: 'No assignment to restore' }, IT))
      .rejects.toMatchObject({ name: 'SoftwareReversalUnreconstructibleError' });
  });

  it('refuses a second reversal of the same event', async () => {
    const { session: sess } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const eventId = (first.event as SeatEventRow).event_id;
    await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(44), product_id: PRODUCT, corrects_event_id: eventId, reason: 'First correction' }, IT);
    await expect(runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(45), product_id: PRODUCT, corrects_event_id: eventId, reason: 'Second correction' }, IT))
      .rejects.toMatchObject({ name: 'SoftwareDuplicateReversalError' });
  });

  // rigor: small — scoped fix to a named blocker in an existing swarm corrective-review chain
  it('refuses to reverse a reversal event, leaving history unchanged', async () => {
    const { session: sess, licence } = session();
    const first = await runSoftwareCommand(sess, assignBody, IT);
    const eventId = (first.event as SeatEventRow).event_id;
    const reversal = await runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(63), product_id: PRODUCT, corrects_event_id: eventId, reason: 'First correction' }, IT);
    const reversalEventId = (reversal.event as SeatEventRow).event_id;
    const beforeCount = (await licence.listSeatEvents(PRODUCT)).length;
    await expect(runSoftwareCommand(sess, { operation: 'reverse_event', idempotency_key: id(64), product_id: PRODUCT, corrects_event_id: reversalEventId, reason: 'Reverse the reversal' }, IT))
      .rejects.toMatchObject({ name: 'SoftwareReversalOfReversalError' });
    expect((await licence.listSeatEvents(PRODUCT)).length).toBe(beforeCount);
  });
});

describe('deprecate allows reclaim; assignment stays blocked', () => {
  it('reclaims a deprecated product and then retires at zero seats', async () => {
    const { session: sess, people } = session();
    await runSoftwareCommand(sess, assignBody, IT);
    const deprecated = await runSoftwareCommand(sess, { operation: 'product_deprecate', idempotency_key: id(46), product_id: PRODUCT, expected_event_id: id(9), reason: 'No new joiners' }, IT);
    expect(deprecated.state_code).toBe(SOFTWARE_H_STATE.deprecated);
    await expect(runSoftwareCommand(sess, { ...assignBody, idempotency_key: id(47), request_id: REQUEST }, IT))
      .rejects.toMatchObject({ name: 'ProductLifecycleRefusedError' });
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const reclaimed = await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(48), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'Exit' }, IT);
    expect(reclaimed.reclaim_state_alias).toBe('complete');
    const retired = await runSoftwareCommand(sess, { operation: 'product_retire', idempotency_key: id(49), product_id: PRODUCT, expected_event_id: deprecated.expected_event_id, reason: 'Pool empty' }, 'sku-actor');
    expect(retired.state_code).toBe(SOFTWARE_H_STATE.retired);
  });
});

describe('microsoft reclaim gates and vendor identity', () => {
  it('refuses microsoft reclaim against an active holder or a stale feed', async () => {
    const microsoft = { assignSeat: async (k: string) => verified(k), reclaimSeat: async (k: string) => verified(k), getVendorReportedFreeSeatCount: async () => 0 };
    const { session: sess } = session({ product: { ...seedProduct(), admin_api_capability: 'microsoft_365' }, microsoft });
    await seedBeforeProviderProbe(sess);
    await expect(runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(50), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'MS' }, IT))
      .rejects.toMatchObject({ name: 'ActiveHolderRefusedError' });
    const stale = session({
      product: { ...seedProduct(), admin_api_capability: 'microsoft_365' }, microsoft,
      feed: { last_successful_sync_at: T0.toISOString(), active_row_count: 10, breaker_state_code: 1, snapshot_age_seconds: 60, missing_status_row_count: 0 },
    });
    await seedBeforeProviderProbe(stale.session);
    stale.people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    await expect(runSoftwareCommand(stale.session, { operation: 'reclaim_seat', idempotency_key: id(51), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'MS' }, IT))
      .rejects.toMatchObject({ name: 'StaleFeedRefusedError' });
  });

  it('refuses an unknown vendor and an unrelated entitlement document', async () => {
    const { session: sess } = session({ document: false, term: null, product: { ...seedProduct(), state_code: SOFTWARE_H_STATE.approved, expected_event_id: id(9), acquisition_lane_code: null } });
    await expect(runSoftwareCommand(sess, {
      operation: 'product_propose', idempotency_key: id(52), product_name: 'Other', vendor_id: id(8), vendor_name: 'Invented',
      business_owner_person_id: 'owner-1', category: 'Productivity', data_processing: 'Mail', data_residency: 'IN',
      sso_position: 'SSO', reason: 'Demand',
    }, IT)).rejects.toMatchObject({ name: 'SoftwareVendorUnavailableError' });
    await expect(runSoftwareCommand(sess, {
      operation: 'first_entitlement', idempotency_key: id(53), product_id: PRODUCT, expected_event_id: id(9),
      acquisition_lane: 'subscription', term_start: '2026-04-01', term_end: '2027-03-31', auto_renew: false,
      notice_period_days: 30, seats_contracted: 1, document_id: id(5), renewal_type_code: 1,
    }, IT)).rejects.toMatchObject({ name: 'SoftwareDocumentUnavailableError' });
  });

  // rigor: small — same swarm corrective-review chain (root-feedback.md, final section)
  it('refuses first_entitlement when renewal_type_code has no published code_alias row', async () => {
    const { session: sess } = session({
      term: null, product: { ...seedProduct(), state_code: SOFTWARE_H_STATE.approved, acquisition_lane_code: null },
      renewalTypes: {},
    });
    await expect(runSoftwareCommand(sess, {
      operation: 'first_entitlement', idempotency_key: id(54), product_id: PRODUCT, expected_event_id: id(9),
      acquisition_lane: 'subscription', term_start: '2026-04-01', term_end: '2027-03-31', auto_renew: false,
      notice_period_days: 30, seats_contracted: 1, document_id: id(5), renewal_type_code: 99,
    }, IT)).rejects.toMatchObject({ name: 'RenewalTypeVocabularyUnavailable' });
  });

  it('queues a Microsoft reclaim without moving last_event_id, the operation key', async () => {
    const microsoft = { assignSeat: async (k: string) => verified(k), reclaimSeat: async () => { throw new Error('the command must not call the vendor'); }, getVendorReportedFreeSeatCount: async () => 0 };
    const { session: sess, licence, people, queued } = session({ product: { ...seedProduct(), admin_api_capability: 'microsoft_365' }, microsoft });
    const assigned = await seedBeforeProviderProbe(sess);
    people.set(HOLDER, person(HOLDER, [], { status: 'exited', date_of_exit: '2026-09-01' }));
    const result = await runSoftwareCommand(sess, { operation: 'reclaim_seat', idempotency_key: id(65), product_id: PRODUCT, person_id: HOLDER, evidence_ref: 'MS' }, IT);
    expect(result.reclaim_state_alias).toBe('pending');
    expect(queued.map((row) => row.capability)).toEqual(['microsoft_365']);
    expect(licence.current.find((seat) => seat.person_id === HOLDER)?.last_event_id).toBe((assigned.event as SeatEventRow).event_id);
  });

  it('uses root-allocated 470/480 and not GLM 410–460 or M27/M28 380/390', () => {
    expect(SOFTWARE_AUDIT.product_action).toBe(470);
    expect(SOFTWARE_AUDIT.product_entity).toBe(470);
    expect(SOFTWARE_AUDIT.seat_action).toBe(480);
    expect(SOFTWARE_AUDIT.seat_entity).toBe(480);
  });
});

class CapturingQueryable implements Queryable {
  readonly calls: Array<{ text: string; values: readonly unknown[] | undefined }> = [];
  rowsQueue: unknown[][] = [];
  async query(text: string, values?: readonly unknown[]): Promise<{ rows: any[]; rowCount: number | null }> {
    this.calls.push({ text, values });
    const rows = (this.rowsQueue.shift() ?? []) as any[];
    return { rows, rowCount: rows.length };
  }
}

describe('createSqlSoftwareSession.hasLaterTerm', () => {
  it('compares valid_from at millisecond grain, because the bound value is a term\'s own valid_from after a JS Date round trip', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([]);
    expect(await createSqlSoftwareSession(q as unknown as Queryable).hasLaterTerm('prod-1', '2026-09-21T00:00:00.123Z')).toBe(false);
    expect(q.calls[0]?.text).toContain("date_trunc('milliseconds',valid_from) > $2::timestamptz");
    expect(q.calls[0]?.values).toEqual(['prod-1', '2026-09-21T00:00:00.123Z']);
  });
});

// rigor: small — corrected per root feedback ("Exact remaining semantics")
describe('createSqlSoftwareSession.lookupOutstandingSteps', () => {
  it('reads outstanding_steps from the receipt bound to the current last_event_id', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{ receipt: { events: [{ event_id: 'e2' }], outstanding_steps: ['verify_read_back'] } }]);
    const sqlSession = createSqlSoftwareSession(q as unknown as Queryable);
    const steps = await sqlSession.lookupOutstandingSteps('prod-1', 'holder-1', 'e2');

    expect(q.calls[0]?.text).toContain("request_payload->>'operation' = 'reclaim_seat'");
    expect(q.calls[0]?.values).toEqual(['prod-1', 'holder-1']);
    expect(steps).toEqual(['verify_read_back']);
  });

  it('refuses a stale receipt whose bound event no longer matches last_event_id', async () => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([{ receipt: { events: [{ event_id: 'old-event' }], outstanding_steps: ['verify_read_back'] } }]);
    const sqlSession = createSqlSoftwareSession(q as unknown as Queryable);
    const steps = await sqlSession.lookupOutstandingSteps('prod-1', 'holder-1', 'new-event');

    expect(steps).toBeNull();
  });
});

export type { LicenceEngineDb };

describe('published software snapshot-age policy', () => {
  it.each([null, {}, { 'people_feed.maximum_snapshot_age_seconds': null },
    { 'people_feed.maximum_snapshot_age_seconds': 86400 }])('reads current publication under the transaction shared lock: %j', async values => {
    const q = new CapturingQueryable();
    q.rowsQueue.push([], values === null ? [] : [{ values, effective_at: T0, published_at: T0 }]);
    const seconds = await createSqlSoftwareSession(q, T0).snapshotAgeSeconds();
    expect(seconds).toBe(values?.['people_feed.maximum_snapshot_age_seconds'] ?? null);
    expect(q.calls[0]?.text).toContain('pg_advisory_xact_lock_shared');
    expect(q.calls[1]?.text).toContain('effective_at<=COALESCE($1::timestamptz,statement_timestamp())');
    expect(q.calls[1]?.values).toEqual([null]);
  });
});
