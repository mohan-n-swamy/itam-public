// people-routes: the HTTP surface over people-read, reminder-engine, sync-health and
// reconciliation. Thin per the house pattern (src/http/server.ts): validate via a
// declared Fastify schema, call the service, map the result or refusal to an honest
// status code. No adapter, no database import — every capability arrives in
// PeopleRouteDeps, imported by type from src/services/*, and tests fake those seams
// exactly like each service's own *.test.ts does (never a real db).
//
// Error taxonomy (applied uniformly by sendServiceError below):
//   - a thrown Error whose message starts with 'NEEDS_LIVE_WIRE' -> 501, marker text
//     verbatim (the src/http/server.ts /api/whoami pattern).
//   - a state/timing conflict a caller could retry past (stale feed right now, an
//     idempotent write already recorded, a cycle already closed) -> 409.
//   - a named refusal for missing/malformed contract-required input (snooze without a
//     reason, a cleared event without its reference, an unnormalised serial, an
//     invalid cycle window, coverage below the publishable floor) -> 422.
//   - a path resource that does not exist (no such cycle) -> 404.
//   - anything unrecognised -> 500, `{ error: 'internal' }`, no message leakage.
//
// Auth: every handler resolves the caller via deps.resolvePerson(request) first: a
// throw there means unauthenticated (401). Actor identity for every write is that
// resolved person_id — this module never accepts an actor id from the request body.

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { indiaToday } from '../../shared/india-time.js';
import {
  getPersonCurrent,
  StaleFeedRefusedError,
  type PeopleReadDb,
  type Purpose,
} from '../../services/people-read.js';
import {
  ACTOR_KIND_HUMAN,
  ClearedEventMissingReferenceError,
  SnoozeNotPermittedError,
  SnoozeReasonMissingError,
  buildDueEntries,
  buildOrphanSeatEntries,
  buildSyncEntries,
  computeDueQueue,
  recordCleared,
  recordSnooze,
  snoozeQueueRow,
  snoozedByActorRowIds,
  type CadenceDial,
  type DueFact,
  type OrphanSeatFact,
  type ReminderEngineDb,
  type ReminderEventRow,
  type S8QueueEntry,
  type S8QueueFactSource,
  type S8QueueKey,
} from '../../services/reminder-engine.js';
import { getFeedHealth, type GetFeedHealthDeps } from '../../services/sync-health.js';
import {
  confirmReconciliation,
  listReconciliationQueue,
  ProvisionalAccessError,
  ProvisionalConflictError,
  ProvisionalInputError,
  ProvisionalNotFoundError,
  type ProvisionalDb,
  type ProvisionalPersonRow,
} from '../../services/provisional-person.js';
import {
  CoverageFloorRefusedError,
  CycleAlreadyClosedError,
  AccuracyNotComputedError,
  accuracyPercent,
  CycleNotFoundError,
  getAccuracyReport,
  InvalidCycleWindowError,
  ObservationConflictError,
  SerialNotNormalisedError,
  closeCycle,
  computeAccuracy,
  openCycle,
  recordObservation,
  type ComputeAccuracyDeps,
  type CoveragePolicy,
  type DiscrepancyCodeTable,
  type ObservationKind,
  type ReconciliationDb,
  type RegisterRead,
} from '../../services/reconciliation.js';

// ---------------------------------------------------------------------------
// Deps — every capability a route in this module calls, at the service layer.
// No adapter and no db handle is carried directly except the narrow db seams
// the services themselves define (PeopleReadDb, ReminderEngineDb,
// ReconciliationDb) — those ARE the service-level contract per the house
// pattern, exactly as each service's own test file fakes them.
// ---------------------------------------------------------------------------

export type PeopleRouteDeps = Readonly<{
  /** Resolves the authenticated caller's person_id from the request. Throws
   * (any Error) when unauthenticated — mapped to 401 by this module, never
   * implemented here. */
  resolvePerson(request: FastifyRequest): Promise<string>;

  // getPersonCurrent
  peopleDb: PeopleReadDb;
  /** N19 policy dial: getPersonCurrent refuses to default it, so this route
   * carries the bound rather than inventing one. */
  staleFeedBoundMs: number;

  // computeDueQueue: the pure projection over caller-supplied facts. The
  // upstream due-date facts (asset-registry, warranty, licence-engine,
  // movement-log, invoice-store, request-workflow) are C24a's fan-out and
  // out of scope here; this seam is exactly "computeDueQueue over injected
  // facts" per this module's mandate.
  loadDueQueueInputs(): Promise<
    Readonly<{ facts: readonly DueFact[]; events: readonly ReminderEventRow[] }>
  >;
  reminderDb: ReminderEngineDb;

  // getFeedHealth per registered source. The source inventory is
  // NEEDS_LIVE_WIRE (sync-health.ts) so it arrives injected, never guessed.
  feedHealth: GetFeedHealthDeps;
  feedSources: readonly string[];

  // reconciliation
  reconciliationDb: ReconciliationDb;
  register: RegisterRead;
  discrepancyCodeTable: DiscrepancyCodeTable;
  coveragePolicy: CoveragePolicy;

  // --- S8 queue surface (swarm lane kimi-queues, 2026-09-08). All optional so
  // the committed route tests and the current app.ts mount keep compiling; a
  // missing seam is refused loudly (501 NEEDS_LIVE_WIRE), never defaulted.

  /** Real due-fact readers over movement/asset_current_state/asset/
   * people_employee plus the bulk reminder_event log read. Absent: the S8
   * endpoints refuse rather than render a drained queue as healthy. */
  queueFacts?: S8QueueFactSource;
  /** Orphan-seat detection lives in licence-engine (watchers.md § 1.2); this is
   * that service's getOrphanSeats, bound. Absent: the seats queue is reported
   * unsourced, not empty-healthy. */
  orphanSeats?: () => Promise<readonly OrphanSeatFact[]>;
  /** The Sysadmin-owned admin-config cadence/snooze policy dial (N16, N20/N21).
   * Present: every snooze is policy-checked (unseeded policy refuses via the
   * dial's own NEEDS_LIVE_WIRE throw). Absent: legacy snooze path, kept for the
   * committed contract; root mounts needsLiveWireCadenceDial() or a real dial. */
  cadenceDial?: CadenceDial;
  /** The registered sync-health source code for the hrms people feed.
   * Absent: people_feed_trusted reads null (unknown), never guessed. */
  hrmsSourceCode?: string;

  // --- R24 provisional joiner confirmation (swarm lane kimi-r24, 2026-09-08).
  // Optional so the committed route tests and the current app.ts mount keep
  // compiling; absent, the two provisional endpoints refuse 501
  // NEEDS_LIVE_WIRE rather than answer from nothing. Root mounts
  // createProvisionalDb(pool) here.

  /** Provisional-person confirmation seam (provisional-person.ts over
   * createProvisionalDb). Serves GET /api/provisional-people/queue and
   * POST /api/provisional-people/:provisionalId/confirm. */
  provisionalDb?: ProvisionalDb;
}>;

// ---------------------------------------------------------------------------
// Shared error/auth helpers
// ---------------------------------------------------------------------------

function isNeedsLiveWire(err: unknown): err is Error {
  return err instanceof Error && err.message.startsWith('NEEDS_LIVE_WIRE');
}

/** One mapper, used by every handler — see the file header's taxonomy. */
function sendServiceError(reply: FastifyReply, err: unknown): void {
  if (isNeedsLiveWire(err)) {
    reply.status(501).send({ error: err.message });
    return;
  }
  if (
    err instanceof StaleFeedRefusedError ||
    err instanceof ObservationConflictError ||
    err instanceof CycleAlreadyClosedError ||
    err instanceof ProvisionalConflictError
  ) {
    reply.status(409).send({ error: err.constructor.name, message: err.message });
    return;
  }
  if (err instanceof ProvisionalAccessError) {
    reply.status(403).send({ error: err.constructor.name, message: err.message });
    return;
  }
  if (
    err instanceof SnoozeReasonMissingError ||
    err instanceof SnoozeNotPermittedError ||
    err instanceof ClearedEventMissingReferenceError ||
    err instanceof SerialNotNormalisedError ||
    err instanceof InvalidCycleWindowError ||
    err instanceof CoverageFloorRefusedError ||
    err instanceof ProvisionalInputError
  ) {
    reply.status(422).send({ error: err.constructor.name, message: err.message });
    return;
  }
  if (err instanceof CycleNotFoundError || err instanceof AccuracyNotComputedError
      || err instanceof ProvisionalNotFoundError) {
    reply.status(404).send({ error: err.constructor.name, message: err.message });
    return;
  }
  reply.status(500).send({ error: 'internal' });
}

/** Resolves the caller or writes 401 and returns null — callers check for
 * null and return immediately without touching any service. */
async function resolveActorOrReject(
  request: FastifyRequest,
  reply: FastifyReply,
  deps: PeopleRouteDeps,
): Promise<string | null> {
  try {
    return await deps.resolvePerson(request);
  } catch {
    reply.status(401).send({ error: 'unauthenticated' });
    return null;
  }
}

// ---------------------------------------------------------------------------
// Response schema fragments
// ---------------------------------------------------------------------------

const errorSchema = {
  type: 'object',
  properties: { error: { type: 'string' }, message: { type: 'string' } },
  required: ['error'],
} as const;

const personRecordSchema = {
  type: 'object',
  properties: {
    person_id: { type: 'string' },
    first_name: { type: 'string' },
    last_name: { type: ['string', 'null'] },
    company_email: { type: ['string', 'null'] },
    status: { type: 'string', enum: ['active', 'pending', 'missing', 'exited'] },
    date_of_joining: { type: ['string', 'null'] },
    date_of_exit: { type: ['string', 'null'] },
    departments_hierarchy: { type: ['string', 'null'] },
    sub_function: { type: ['string', 'null'] },
    designation: { type: ['string', 'null'] },
    office_city: { type: ['string', 'null'] },
    office_state: { type: ['string', 'null'] },
    feed_stale: { type: 'boolean' },
    feed_age_ms: { type: 'number' },
  },
} as const;

const queueRowSchema = {
  type: 'object',
  properties: {
    exception_row_id: { type: 'string' },
    exception_type_code: { type: 'number' },
    first_due_at: { type: 'string' },
    is_overdue: { type: 'boolean' },
    ladder_rung: { type: 'number' },
    last_chase_at: { type: ['string', 'null'], format: 'date-time' },
    last_chased_actor: { type: ['string', 'null'] },
    snooze_until: { type: ['string', 'null'] },
    snooze_reason_code: { type: ['number', 'null'] },
    cleared: { type: 'boolean' },
  },
} as const;

const reminderEventRowSchema = {
  type: 'object',
  properties: {
    reminder_event_id: { type: 'string' },
    event_type_code: { type: 'number' },
    exception_row_id: { type: 'string' },
    rung: { type: ['number', 'null'] },
    channel: { type: ['string', 'null'] },
    recipient: { type: ['string', 'null'] },
    actor_kind_code: { type: ['number', 'null'] },
    actor_id: { type: ['string', 'null'] },
    reason_code: { type: ['number', 'null'] },
    snooze_until: { type: ['string', 'null'] },
    cleared_by_event_id: { type: ['string', 'null'] },
    idempotency_key: { type: ['string', 'null'] },
    event_at: { type: 'string', format: 'date-time' },
    recorded_at: { type: 'string', format: 'date-time' },
  },
} as const;

const discrepancyEventRowSchema = {
  type: 'object',
  properties: {
    discrepancy_event_id: { type: 'string' },
    cycle_id: { type: 'string' },
    event_kind: { type: 'string', enum: ['raised', 'resolved'] },
    observation_id: { type: ['string', 'null'] },
    asset_id: { type: ['string', 'null'] },
    discrepancy_type_code: { type: ['number', 'null'] },
    resolves_discrepancy_event_id: { type: ['string', 'null'] },
    resolved_by_movement_id: { type: ['string', 'null'] },
    event_at: { type: 'string', format: 'date-time' },
    recorded_at: { type: 'string', format: 'date-time' },
  },
} as const;

const observationResultSchema = {
  type: 'object',
  properties: {
    observation: {
      type: 'object',
      properties: {
        observation_id: { type: 'string' },
        cycle_id: { type: 'string' },
        observation_kind: { type: 'string', enum: ['scan', 'holder_dispute'] },
        serial_normalised: { type: 'string' },
        location_code: { type: 'string' },
        custodian_person_id: { type: ['string', 'null'] },
        observed_at: { type: 'string', format: 'date-time' },
        recorded_at: { type: 'string', format: 'date-time' },
        idempotency_key: { type: 'string' },
      },
    },
    discrepancies_raised: { type: 'array', items: discrepancyEventRowSchema },
  },
} as const;

const closeCycleResultSchema = {
  type: 'object',
  properties: {
    cycle_id: { type: 'string' },
    matched_count: { type: 'number' },
    in_scope_count: { type: 'number' },
    coverage_percent: { type: 'number' },
    accuracy_percent: { type: 'number' },
    computed_at: { type: 'string', format: 'date-time' },
  },
} as const;

const accuracyReportSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    report_id: { type: 'string' },
    cycle_id: { type: 'string' },
    matched_count: { type: 'number' },
    in_scope_count: { type: 'number' },
    accuracy_percent: { type: 'number' },
    computed_at: { type: 'string', format: 'date-time' },
  },
} as const;

const feedHealthSchema = {
  type: 'object',
  properties: {
    source_code: { type: 'string' },
    health: { type: 'string', enum: ['red', 'green'] },
    health_reason: { type: 'string' },
    last_ok_at: { type: ['string', 'null'], format: 'date-time' },
    last_attempt_at: { type: ['string', 'null'], format: 'date-time' },
    breaker_state_code: { type: ['number', 'null'] },
    breaker_opened_at: { type: ['string', 'null'], format: 'date-time' },
    breaker_reason_code: { type: ['number', 'null'] },
    consecutive_failures: { type: 'number' },
    staleness_seconds: { type: ['number', 'null'] },
    last_error_code: { type: ['number', 'null'] },
  },
} as const;

// ---------------------------------------------------------------------------
// S8 queue payload schemas (swarm lane kimi-queues). The entry DTO carries
// facts only; display wording lives in the web controller against the approved
// generated Row contract.
// ---------------------------------------------------------------------------

const s8EntrySchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    queue: { type: 'string', enum: ['syncs', 'overdue', 'retrieval', 'seats', 'wipe', 'security'] },
    exception_type_code: { type: 'number' },
    first_due_at: { type: ['string', 'null'] },
    is_overdue: { type: 'boolean' },
    days_overdue: { type: ['number', 'null'] },
    ladder_rung: { type: 'number' },
    last_chase_at: { type: ['string', 'null'] },
    last_chased_actor: { type: ['string', 'null'] },
    snooze_until: { type: ['string', 'null'] },
    snooze_reason_code: { type: ['number', 'null'] },
    cleared: { type: 'boolean' },
    holder: {
      type: ['object', 'null'],
      properties: {
        person_id: { type: 'string' },
        display_name: { type: ['string', 'null'] },
        person_status: { type: 'string' },
        date_of_exit: { type: ['string', 'null'] },
      },
    },
    asset: {
      type: ['object', 'null'],
      properties: {
        asset_id: { type: 'string' },
        serial_number: { type: ['string', 'null'] },
        asset_tag: { type: ['string', 'null'] },
        model: { type: ['string', 'null'] },
        purchase_date: { type: ['string', 'null'] },
        ram: { type: ['string', 'null'] },
        disk: { type: ['string', 'null'] },
      },
    },
    detail: { type: ['string', 'null'] },
  },
} as const;

const s8PayloadSchema = {
  type: 'object',
  properties: {
    queues: {
      type: 'object',
      properties: {
        syncs: { type: 'array', items: s8EntrySchema },
        overdue: { type: 'array', items: s8EntrySchema },
        retrieval: { type: 'array', items: s8EntrySchema },
        seats: { type: 'array', items: s8EntrySchema },
        wipe: { type: 'array', items: s8EntrySchema },
        security: { type: 'array', items: s8EntrySchema },
      },
    },
    unsourced: { type: 'array', items: { type: 'string' } },
    people_feed_trusted: { type: ['boolean', 'null'] },
    read_at: { type: 'string', format: 'date-time' },
  },
} as const;

const myWorkSchema = {
  type: 'object',
  properties: {
    snoozed_by_me: { type: 'array', items: s8EntrySchema },
    assigned_to_me: { type: 'null' },
    assignment_unwired: { type: 'boolean' },
    read_at: { type: 'string', format: 'date-time' },
  },
} as const;

// ---------------------------------------------------------------------------
// loadS8Snapshot — one assembly of the six queues, shared by GET
// /api/queues/s8, GET /api/queues/mine and the policy-checked snooze path.
// Refuses (NEEDS_LIVE_WIRE) when the due-fact readers are not wired; a queue
// with no lawful producer lands in `unsourced`, never as a silently drained
// list (lld-ui.md: "a drained queue is not automatically an honest queue").
// ---------------------------------------------------------------------------

type S8Snapshot = Readonly<{
  entries: readonly S8QueueEntry[];
  events: readonly ReminderEventRow[];
  unsourced: readonly S8QueueKey[];
  people_feed_trusted: boolean | null;
  read_at: Date;
}>;

async function loadS8Snapshot(deps: PeopleRouteDeps, now: Date = new Date()): Promise<S8Snapshot> {
  if (!deps.queueFacts) {
    throw new Error(
      'NEEDS_LIVE_WIRE: S8 queue fact readers are not wired (queueFacts dep absent); no queue ' +
        'is rendered from a stub and none is reported clear. See swarm kimi-queues integration.md.',
    );
  }

  const unsourced: S8QueueKey[] = [];
  const [overdueFacts, retrievalFacts, wipeFacts] = await Promise.all([
    deps.queueFacts.listOverdueLoanerFacts(indiaToday(now)),
    deps.queueFacts.listPendingRetrievalFacts(),
    deps.queueFacts.listWipePendingFacts(),
  ]);
  const dueFacts = [...overdueFacts, ...retrievalFacts, ...wipeFacts];

  let seatFacts: readonly OrphanSeatFact[] = [];
  if (deps.orphanSeats) {
    seatFacts = await deps.orphanSeats();
  } else {
    unsourced.push('seats');
  }

  // The security forced-replacement predicate is open (N29, PRD open question
  // 9): no locked source says which trigger puts an asset on this queue, so no
  // row is ever produced here.
  unsourced.push('security');

  const dueEntries = buildDueEntries(dueFacts, [], now);
  const seatEntries = buildOrphanSeatEntries(seatFacts, [], now);
  const rowIds = [...dueEntries, ...seatEntries].map((entry: S8QueueEntry): string => entry.id);
  const events = await deps.queueFacts.listReminderEventsForRows(rowIds);

  const entries: S8QueueEntry[] = [
    ...buildDueEntries(dueFacts, events, now),
    ...buildOrphanSeatEntries(seatFacts, events, now),
  ];

  // 807 failed syncs arrive from sync-health (watchers.md § 1.2). An unwired
  // code table / staleness policy throws NEEDS_LIVE_WIRE out of getFeedHealth;
  // that marks the syncs queue unsourced rather than failing the whole read.
  let syncEntries: readonly S8QueueEntry[] = [];
  try {
    const healths = await Promise.all(
      deps.feedSources.map((source_code) => getFeedHealth(deps.feedHealth, source_code, now)),
    );
    syncEntries = buildSyncEntries(healths);
  } catch (err) {
    if (isNeedsLiveWire(err)) {
      unsourced.push('syncs');
    } else {
      throw err;
    }
  }

  // The 1.7 gate state for person-driven queues, surfaced as fact. An unknown
  // source code (dep absent) reads null, never a guessed green.
  let people_feed_trusted: boolean | null = null;
  if (deps.hrmsSourceCode) {
    try {
      const health = await getFeedHealth(deps.feedHealth, deps.hrmsSourceCode, now);
      people_feed_trusted = health.health === 'green';
    } catch (err) {
      if (!isNeedsLiveWire(err)) throw err;
    }
  }

  return { entries: [...syncEntries, ...entries], events, unsourced, people_feed_trusted, read_at: now };
}

function groupS8Entries(entries: readonly S8QueueEntry[]): Record<S8QueueKey, S8QueueEntry[]> {
  const grouped: Record<S8QueueKey, S8QueueEntry[]> = {
    syncs: [], overdue: [], retrieval: [], seats: [], wipe: [], security: [],
  };
  for (const entry of entries) {
    grouped[entry.queue].push(entry);
  }
  return grouped;
}

// ---------------------------------------------------------------------------
// R24 provisional-person fragments (kimi-r24 lane; contract r24-contract.md)
// ---------------------------------------------------------------------------

const provisionalPersonRowSchema = {
  type: 'object',
  properties: {
    provisional_id: { type: 'string' },
    full_name: { type: 'string' },
    start_date: { type: 'string' },
    role_text: { type: ['string', 'null'] },
    level_text: { type: ['string', 'null'] },
    location_text: { type: ['string', 'null'] },
    hiring_manager_person_id: { type: 'string' },
    created_by_person_id: { type: 'string' },
    reconciled_person_id: { type: ['string', 'null'] },
    confirmed_by_person_id: { type: ['string', 'null'] },
    confirmed_at: { type: ['string', 'null'], format: 'date-time' },
    confirmation_key: { type: ['string', 'null'] },
    confirmed_hrms_employee_id: { type: ['string', 'null'] },
    confirm_audit_event_id: { type: ['string', 'null'] },
    created_at: { type: 'string', format: 'date-time' },
  },
} as const;

const reconciliationReceiptSchema = {
  type: 'object',
  properties: {
    provisional_id: { type: 'string' },
    reconciled_person_id: { type: 'string' },
    confirmed_by_person_id: { type: 'string' },
    confirmed_at: { type: 'string', format: 'date-time' },
    audit_event_id: { type: 'string' },
    confirmed_hrms_employee_id: { type: 'string' },
    replayed: { type: 'boolean' },
  },
} as const;

function serializeProvisionalRow(row: ProvisionalPersonRow) {
  return {
    ...row,
    confirmed_at: row.confirmed_at === null ? null : row.confirmed_at.toISOString(),
    created_at: row.created_at.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// register
// ---------------------------------------------------------------------------

export function registerPeopleRoutes(app: FastifyInstance, deps: PeopleRouteDeps): void {
  // -------------------------------------------------------------------------
  // GET /api/people/:personId — people-read.getPersonCurrent, staleness-gated
  // by the service itself (purpose=authorise refuses past the bound; display
  // carries a visible stamp instead). ?purpose defaults to 'display'.
  // -------------------------------------------------------------------------
  app.get<{ Params: { personId: string }; Querystring: { purpose?: string } }>(
    '/api/people/:personId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['personId'],
          properties: { personId: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: { purpose: { type: 'string', enum: ['display', 'authorise'] } },
        },
        response: { 200: personRecordSchema, 404: errorSchema, 409: errorSchema, 501: errorSchema },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      const purpose: Purpose = request.query.purpose === 'authorise' ? 'authorise' : 'display';
      try {
        const person = await getPersonCurrent(
          request.params.personId,
          purpose,
          deps.staleFeedBoundMs,
          deps.peopleDb,
        );
        if (!person) {
          reply.status(404).send({ error: 'not_found', message: `person ${request.params.personId} not found` });
          return;
        }
        reply.status(200).send(person);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/queues/due — computeDueQueue, the pure projection, over the
  // facts+events deps.loadDueQueueInputs() supplies.
  // -------------------------------------------------------------------------
  app.get(
    '/api/queues/due',
    { schema: { response: { 200: { type: 'array', items: queueRowSchema }, 501: errorSchema } } },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const { facts, events } = await deps.loadDueQueueInputs();
        const rows = computeDueQueue(facts, events);
        reply.status(200).send(rows);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/queues/:rowId/snooze — reason_code + snooze_until required by
  // reminder-engine.recordSnooze, not by this schema: the properties are
  // declared but NOT required here, so a missing value reaches the service
  // and its SnoozeReasonMissingError drives the mandated 422, rather than a
  // generic 400 firing before the service ever runs.
  // -------------------------------------------------------------------------
  app.post<{ Params: { rowId: string }; Body: { reason_code?: number; snooze_until?: string } }>(
    '/api/queues/:rowId/snooze',
    {
      schema: {
        params: { type: 'object', required: ['rowId'], properties: { rowId: { type: 'string' } } },
        body: {
          type: 'object',
          properties: {
            reason_code: { type: 'number' },
            snooze_until: { type: 'string' },
          },
        },
        response: { 200: reminderEventRowSchema, 404: errorSchema, 422: errorSchema, 501: errorSchema },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        // Policy-checked path (swarm lane kimi-queues): when the cadence/snooze
        // dial is mounted, the row must exist in a live queue, its exception
        // type must be snooze-permitted, and the return date must be an actual
        // future date. Sync-queue rows refuse: a sync alert's snooze is
        // sync-health's snoozeAlert write (watchers.md § 2.7), never a
        // reminder_event. Without a dial the legacy recordSnooze path stands —
        // reason, return date and actor stay mandatory either way.
        if (deps.cadenceDial) {
          const snapshot = await loadS8Snapshot(deps);
          const entry = snapshot.entries.find(
            (candidate: S8QueueEntry): boolean => candidate.id === request.params.rowId,
          );
          if (!entry) {
            reply.status(404).send({
              error: 'queue_row_not_found',
              message: `no live exception row '${request.params.rowId}' — a snooze hangs off a real queue row, never an invented one`,
            });
            return;
          }
          if (entry.queue === 'syncs') {
            throw new Error(
              "NEEDS_LIVE_WIRE: sync-alert snooze is sync-health's snoozeAlert(source_code, actor, " +
                'reason_code, until) write (watchers.md § 2.7), not a reminder_event row; that endpoint ' +
                'is not mounted. The failed sync stays red until the source recovers — a snooze never ' +
                'turns it green.',
            );
          }
          const row = await snoozeQueueRow(deps.reminderDb, deps.cadenceDial, {
            exception_row_id: entry.id,
            exception_type_code: entry.exception_type_code,
            actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: actor },
            reason_code: request.body.reason_code ?? Number.NaN,
            snooze_until: request.body.snooze_until ?? '',
          });
          reply.status(200).send(row);
          return;
        }

        const row = await recordSnooze(deps.reminderDb, {
          exception_row_id: request.params.rowId,
          actor: { actor_kind_code: ACTOR_KIND_HUMAN, actor_id: actor },
          reason_code: request.body.reason_code ?? Number.NaN,
          snooze_until: request.body.snooze_until ?? '',
        });
        reply.status(200).send(row);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/queues/:rowId/clear — same missing-input posture as snooze:
  // cleared_by_event_id declared but not required, so
  // ClearedEventMissingReferenceError drives the 422.
  // -------------------------------------------------------------------------
  app.post<{ Params: { rowId: string }; Body: { cleared_by_event_id?: string } }>(
    '/api/queues/:rowId/clear',
    {
      schema: {
        params: { type: 'object', required: ['rowId'], properties: { rowId: { type: 'string' } } },
        body: {
          type: 'object',
          properties: { cleared_by_event_id: { type: 'string' } },
        },
        response: { 200: reminderEventRowSchema, 422: errorSchema, 501: errorSchema },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const row = await recordCleared(deps.reminderDb, {
          exception_row_id: request.params.rowId,
          cleared_by_event_id: request.body.cleared_by_event_id ?? '',
        });
        reply.status(200).send(row);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/queues/s8 — the six designed queues with real source facts
  // (swarm lane kimi-queues). Movement-backed queues (808/809/811) come from
  // the queueFacts readers; failed syncs (807) from sync-health; orphan seats
  // (810) from licence-engine's orphan detection. Queues with no lawful
  // producer are named in `unsourced`, never rendered as all-clear.
  // -------------------------------------------------------------------------
  app.get(
    '/api/queues/s8',
    { schema: { response: { 200: s8PayloadSchema, 501: errorSchema } } },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const snapshot = await loadS8Snapshot(deps);
        reply.status(200).send({
          queues: groupS8Entries(snapshot.entries),
          unsourced: snapshot.unsourced,
          people_feed_trusted: snapshot.people_feed_trusted,
          read_at: snapshot.read_at.toISOString(),
        });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/queues/mine — My work (NAVIGATION.md: "assigned to me, snoozed by
  // me"). The snoozed half is a projection over reminder_event: rows whose
  // active snooze carries the caller as actor with a return date not yet past.
  // The assignment half has no source anywhere — assigned_to_me stays null with
  // assignment_unwired true rather than inventing an assignment read.
  // -------------------------------------------------------------------------
  app.get(
    '/api/queues/mine',
    { schema: { response: { 200: myWorkSchema, 501: errorSchema } } },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const snapshot = await loadS8Snapshot(deps);
        const ids = snoozedByActorRowIds(snapshot.events, actor);
        reply.status(200).send({
          snoozed_by_me: snapshot.entries.filter((entry: S8QueueEntry): boolean => ids.has(entry.id)),
          assigned_to_me: null,
          assignment_unwired: true,
          read_at: snapshot.read_at.toISOString(),
        });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/feeds/health — sync-health.getFeedHealth, called once per
  // deps.feedSources entry (the registered-source inventory arrives injected;
  // sync-health.ts names it NEEDS_LIVE_WIRE at the service layer).
  // -------------------------------------------------------------------------
  app.get(
    '/api/feeds/health',
    { schema: { response: { 200: { type: 'array', items: feedHealthSchema }, 501: errorSchema } } },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const results = await Promise.all(
          deps.feedSources.map((source_code) => getFeedHealth(deps.feedHealth, source_code)),
        );
        reply.status(200).send(results);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/reconciliation/cycles — reconciliation.openCycle. Actor is
  // always the resolved person_id, never a body field.
  // -------------------------------------------------------------------------
  app.post<{
    Body: { sites: readonly string[]; asset_filter?: unknown; window_start: string; window_end: string };
  }>(
    '/api/reconciliation/cycles',
    {
      schema: {
        body: {
          type: 'object',
          required: ['sites', 'window_start', 'window_end'],
          properties: {
            sites: { type: 'array', items: { type: 'string' } },
            asset_filter: {},
            window_start: { type: 'string' },
            window_end: { type: 'string' },
          },
        },
        response: {
          201: { type: 'object', properties: { cycle_id: { type: 'string' } } },
          400: errorSchema,
          422: errorSchema,
          501: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      const window_start = new Date(request.body.window_start);
      const window_end = new Date(request.body.window_end);
      if (Number.isNaN(window_start.getTime()) || Number.isNaN(window_end.getTime())) {
        reply.status(400).send({ error: 'invalid_date', message: 'window_start and window_end must be parseable dates' });
        return;
      }

      try {
        const ref = await openCycle(deps.reconciliationDb, {
          scope: { sites: request.body.sites, asset_filter: request.body.asset_filter ?? null },
          window_start,
          window_end,
          actor,
        });
        reply.status(201).send(ref);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/reconciliation/cycles/:cycleId/observations —
  // reconciliation.recordObservation.
  // -------------------------------------------------------------------------
  app.post<{
    Params: { cycleId: string };
    Body: {
      observation_kind: ObservationKind;
      serial_normalised: string;
      location_code: string;
      custodian_person_id?: string | null;
      observed_at: string;
      idempotency_key: string;
    };
  }>(
    '/api/reconciliation/cycles/:cycleId/observations',
    {
      schema: {
        params: { type: 'object', required: ['cycleId'], properties: { cycleId: { type: 'string' } } },
        body: {
          type: 'object',
          required: ['observation_kind', 'serial_normalised', 'location_code', 'observed_at', 'idempotency_key'],
          properties: {
            observation_kind: { type: 'string', enum: ['scan', 'holder_dispute'] },
            serial_normalised: { type: 'string' },
            location_code: { type: 'string' },
            custodian_person_id: { type: ['string', 'null'] },
            observed_at: { type: 'string' },
            idempotency_key: { type: 'string' },
          },
        },
        response: {
          201: observationResultSchema,
          400: errorSchema,
          404: errorSchema,
          409: errorSchema,
          422: errorSchema,
          501: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      const observed_at = new Date(request.body.observed_at);
      if (Number.isNaN(observed_at.getTime())) {
        reply.status(400).send({ error: 'invalid_date', message: 'observed_at must be a parseable date' });
        return;
      }

      try {
        const result = await recordObservation(
          {
            db: deps.reconciliationDb,
            register: deps.register,
            discrepancyCodeTable: deps.discrepancyCodeTable,
          },
          {
            cycle_id: request.params.cycleId,
            observation_kind: request.body.observation_kind,
            serial_normalised: request.body.serial_normalised,
            location_code: request.body.location_code,
            custodian_person_id: request.body.custodian_person_id ?? null,
            observed_at,
            idempotency_key: request.body.idempotency_key,
          },
        );
        reply.status(201).send(result);
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/reconciliation/cycles/:cycleId/close — closeCycle then
  // computeAccuracy over the same cycle, returning the accuracy number.
  // Non-atomic by construction: closeCycle's own write already committed by
  // the time computeAccuracy runs, so a CoverageFloorRefusedError here still
  // leaves the cycle closed and is reported honestly as a 422 rather than
  // rolled back — recomputation is always available afterward (§ 3.3).
  // -------------------------------------------------------------------------
  app.post<{ Params: { cycleId: string } }>(
    '/api/reconciliation/cycles/:cycleId/close',
    {
      schema: {
        params: { type: 'object', required: ['cycleId'], properties: { cycleId: { type: 'string' } } },
        response: { 200: closeCycleResultSchema, 404: errorSchema, 409: errorSchema, 422: errorSchema, 501: errorSchema },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        await closeCycle(deps.reconciliationDb, request.params.cycleId, actor);
      } catch (err) {
        sendServiceError(reply, err);
        return;
      }

      try {
        const accuracy = await computeAccuracy(
          {
            db: deps.reconciliationDb,
            register: deps.register,
            discrepancyCodeTable: deps.discrepancyCodeTable,
            coveragePolicy: deps.coveragePolicy,
          },
          request.params.cycleId,
        );
        const accuracy_percent = accuracyPercent(accuracy.report.matched_count, accuracy.report.in_scope_count);
        reply.status(200).send({
          cycle_id: accuracy.report.cycle_id,
          matched_count: accuracy.report.matched_count,
          in_scope_count: accuracy.report.in_scope_count,
          coverage_percent: accuracy.coverage_percent,
          accuracy_percent,
          computed_at: accuracy.report.computed_at,
        });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/reconciliation/cycles/:cycleId/accuracy — the latest stored
  // accuracy report for one cycle, open or closed (S7's accuracy tile, S21).
  // A READ: computeAccuracy is the writer and is reached only through the
  // close POST above; this handler touches reconciliationDb alone — not the
  // register (NEEDS_LIVE_WIRE) and no insert. The ratio is formed at read
  // time by reconciliation.ts accuracyPercent() and never stored (C25.md).
  // 404 for an unknown cycle and 404 for "not computed yet" — never 0.
  // -------------------------------------------------------------------------
  app.get<{ Params: { cycleId: string } }>(
    '/api/reconciliation/cycles/:cycleId/accuracy',
    {
      schema: {
        params: { type: 'object', required: ['cycleId'], properties: { cycleId: { type: 'string' } } },
        response: { 200: accuracyReportSchema, 404: errorSchema, 500: errorSchema },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        const { report, accuracy_percent } = await getAccuracyReport(deps.reconciliationDb, request.params.cycleId);
        reply.status(200).send({
          report_id: report.report_id,
          cycle_id: report.cycle_id,
          matched_count: report.matched_count,
          in_scope_count: report.in_scope_count,
          accuracy_percent,
          computed_at: report.computed_at,
        });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // GET /api/provisional-people/queue — the S28 reconciliation queue
  // (kimi-r24 lane, contract r24-contract.md §3). Scope lives in the service:
  // IT (access role 10) sees every pending row; a named hiring manager sees
  // only rows naming them. A queue read grants no write authority.
  // -------------------------------------------------------------------------
  app.get(
    '/api/provisional-people/queue',
    {
      schema: {
        response: {
          200: { type: 'object', properties: { queue: { type: 'array', items: provisionalPersonRowSchema } } },
          401: errorSchema, 403: errorSchema, 501: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        if (!deps.provisionalDb) {
          throw new Error(
            'NEEDS_LIVE_WIRE: provisional-people confirmation is not mounted; root binds ' +
              'createProvisionalDb(pool) as PeopleRouteDeps.provisionalDb (M35 provisional-joiners).',
          );
        }
        const queue = await listReconciliationQueue(deps.provisionalDb, actor);
        reply.status(200).send({ queue: queue.map(serializeProvisionalRow) });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );

  // -------------------------------------------------------------------------
  // POST /api/provisional-people/:provisionalId/confirm — the human HR-match
  // confirmation (kimi-r24 lane). Body fields are declared but NOT required
  // here (house posture): a missing/blank value reaches the service and its
  // ProvisionalInputError drives the mandated 422. The coarse role-10/exact
  // named-manager gate lives in access-policy.ts (Sol's lane, core-feedback
  // §13) — no duplicate preview transaction here; confirmReconciliation owns
  // the locked post-lock authority re-proof and the idempotent receipt.
  // -------------------------------------------------------------------------
  app.post<{
    Params: { provisionalId: string };
    Body: { hrms_employee_id?: string; idempotency_key?: string };
  }>(
    '/api/provisional-people/:provisionalId/confirm',
    {
      schema: {
        params: {
          type: 'object',
          required: ['provisionalId'],
          properties: { provisionalId: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          properties: {
            hrms_employee_id: { type: 'string' },
            idempotency_key: { type: 'string' },
          },
        },
        response: {
          200: reconciliationReceiptSchema,
          401: errorSchema, 403: errorSchema, 404: errorSchema,
          409: errorSchema, 422: errorSchema, 501: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const actor = await resolveActorOrReject(request, reply, deps);
      if (actor === null) return;

      try {
        if (!deps.provisionalDb) {
          throw new Error(
            'NEEDS_LIVE_WIRE: provisional-people confirmation is not mounted; root binds ' +
              'createProvisionalDb(pool) as PeopleRouteDeps.provisionalDb (M35 provisional-joiners).',
          );
        }
        const body = request.body ?? {};
        const receipt = await confirmReconciliation(deps.provisionalDb, {
          provisional_id: request.params.provisionalId,
          hrms_employee_id: body.hrms_employee_id as string,
          idempotency_key: body.idempotency_key as string,
          actor_person_id: actor,
        });
        reply.status(200).send({ ...receipt, confirmed_at: receipt.confirmed_at.toISOString() });
      } catch (err) {
        sendServiceError(reply, err);
      }
    },
  );
}
