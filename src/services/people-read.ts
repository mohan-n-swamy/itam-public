import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';
// people-read: the read facade every service uses for "who a person is right now",
// plus the consumption side of the hrms movement-event pipeline.
//
// Sources:
//   specs/001-itam-phase1/components/C4.md § CODE (getPersonCurrent, consumeLeaverSignal,
//     assertExitProvable — the three function contracts and their refusals, transcribed)
//   specs/001-itam-phase1/components/C4a.md (the six applied tables this reads/writes)
//   specs/001-itam-phase1/design/services/identity-and-routing.md §§ 1.1-1.8 (the seam
//     contract: read/write contracts, failure modes, the four-point gate)
//   specs/001-itam-phase1/lld-services.md § people-read (the TS-shaped restatement)
//   specs/001-itam-phase1/ENGINEERING-GOTCHAS.md §§ 1.4, 2.3, 4.2, 6.4
//
// House pattern: a narrow db interface, no pg client. See src/shared/job-runner.ts and
// src/shared/__tests__/substrate.test.ts.

/** identity-and-routing.md § 1.3: the closed status enumeration. Four values, not
 * three — `missing` is ITAM's own absence-debounce state and never a raw hrms
 * value (see hrms-sync.ts `maphrmsEmployeeStatus`). */
export type PersonStatus = 'active' | 'pending' | 'missing' | 'exited';

/** C4.md CODE, getPersonCurrent: "Reads people_employee: person_id, first_name,
 * last_name, company_email, status, date_of_joining, date_of_exit,
 * departments_hierarchy, sub_function, designation, office_city, office_state."
 * `hrms_employee_id` is deliberately absent — the same CODE block states it
 * "is resolved through external_identity, never stored on an ITAM domain table",
 * so it is never part of the read-facade's return shape even though the applied
 * schema (C4a) also carries the column directly on people_employee. */
export type PeopleEmployeeRow = Readonly<{
  person_id: string;
  first_name: string;
  last_name: string | null;
  company_email: string | null;
  status: PersonStatus;
  date_of_joining: string | null;
  date_of_exit: string | null;
  departments_hierarchy: string | null;
  sub_function: string | null;
  designation: string | null;
  office_city: string | null;
  office_state: string | null;
}>;

/** identity-and-routing.md § 1.8 point 4 / C4.md CODE: "purpose in {display, authorise}". */
export type Purpose = 'display' | 'authorise';

/** C4.md CODE: "purpose = display past the bound returns the record with a visible
 * staleness stamp the caller must render." The stamp is carried on every return, not
 * only the stale case, so callers never have to special-case a missing field. */
export type PersonRecord = PeopleEmployeeRow &
  Readonly<{
    feed_stale: boolean;
    feed_age_ms: number;
  }>;

export type SyncStateRow = Readonly<{
  source: string;
  last_synced_at: Date | null;
  status: string | null;
  error: string | null;
  records_synced: number | null;
}>;

/** C4a.md people_movement_event, restricted to the columns people-read reads
 * (identity-and-routing.md § 1.3 Q3). `payload` is read as unknown-typed JSON;
 * callers narrow the two documented keys (`source`, `date_of_exit`, `rejoin`). */
export type MovementEventRow = Readonly<{
  event_id: string;
  person_id: string;
  event_type: 'joiner' | 'leaver' | 'manager_change' | 'dept_change' | 'designation_change' | 'location_change' | 'scope_change';
  payload: Readonly<Record<string, unknown>>;
  detected_at: Date;
}>;

/** people_event_outcome.outcome_code, C4.md CODE: "10 proposal raised, 20 cancelled,
 * 30 ignored." Gaps of 10 reserved per E1/gotcha 5.3 — no new codes minted here. */
export const OUTCOME_PROPOSAL_RAISED = 10;
export const OUTCOME_CANCELLED = 20;
export const OUTCOME_IGNORED = 30;
export type OutcomeCode = typeof OUTCOME_PROPOSAL_RAISED | typeof OUTCOME_CANCELLED | typeof OUTCOME_IGNORED;

export type ConsumptionResult = Readonly<{
  event_id: string;
  outcome_code: OutcomeCode;
  /** C4.md CODE: "Unique key on event_id makes re-consumption a no-op." */
  already_consumed: boolean;
}>;

export type ProvableExit = Readonly<{
  person_id: string;
  event_id: string;
  provable: true;
  date_of_exit: string;
}>;

/** C4.md refusals catalogue. */
export class StaleFeedRefusedError extends Error {}
export class StatusDisagreementError extends Error {}
export class AbsenceLeaverNotExecutableError extends Error {}

// ---------------------------------------------------------------------------
// Read-only surface (getPersonCurrent, assertExitProvable)
// ---------------------------------------------------------------------------

export type PeopleReadDb = Readonly<{
  getPersonEmployee(person_id: string): Promise<PeopleEmployeeRow | null>;
  /** sync_state row keyed literal `hrms.employee_master`
   * (identity-and-routing.md § 1.3 Q4). */
  gethrmsSyncState(): Promise<SyncStateRow | null>;
  getMovementEvent(event_id: string): Promise<MovementEventRow | null>;
}>;

/**
 * getPersonCurrent(person_id, purpose): PersonRecord — C4.md CODE.
 *
 * `staleFeedBoundMs` is the N19 policy dial. Its value is `NEEDS_LIVE_WIRE` (owned
 * by the Sysadmin role, identity-and-routing.md § 3 NEEDS_LIVE_WIRE register) — this
 * function "carries the bound, not a number" (C4.md CODE, verbatim) by requiring the
 * caller to supply it on every call; there is no embedded default.
 *
 * Returns `null` when the person is unknown. No source names a refusal for an
 * unresolved `person_id`, and `PersonRecord`'s field list carries nothing that would
 * let this function invent one — a caller-visible "not found" is the honest answer,
 * not a manufactured error class.
 */
export async function getPersonCurrent(
  person_id: string,
  purpose: Purpose,
  staleFeedBoundMs: number,
  db: PeopleReadDb,
  now: Date = new Date(),
): Promise<PersonRecord | null> {
  if (!Number.isFinite(staleFeedBoundMs) || staleFeedBoundMs < 0) {
    throw new Error(
      'NEEDS_LIVE_WIRE / N19: people-feed staleness bound is a policy dial owned by the ' +
        'Sysadmin role (identity-and-routing.md § 3); getPersonCurrent refuses to default it.',
    );
  }
  if (purpose !== 'display' && purpose !== 'authorise') {
    throw new Error(`getPersonCurrent refusal: purpose must be 'display' or 'authorise', got '${String(purpose)}'`);
  }

  const person = await db.getPersonEmployee(person_id);
  if (!person) {
    return null;
  }

  const syncState = await db.gethrmsSyncState();
  const feed_age_ms = syncState?.last_synced_at ? now.getTime() - syncState.last_synced_at.getTime() : Number.POSITIVE_INFINITY;
  const feed_stale = feed_age_ms > staleFeedBoundMs;

  // identity-and-routing.md § 1.8 point 4: reads that authorise spend or movement
  // refuse past the bound; display reads carry a visible stamp instead.
  if (purpose === 'authorise' && feed_stale) {
    throw new StaleFeedRefusedError(
      `getPersonCurrent refusal: feed is ${feed_age_ms}ms old, past the ${staleFeedBoundMs}ms staleness bound, for purpose=authorise`,
    );
  }

  return { ...person, feed_stale, feed_age_ms };
}

/**
 * assertExitProvable(person_id, event_id): ProvableExit — C4.md CODE, the three-clause
 * execute-time gate (identity-and-routing.md § 1.8 point 3). Side-effect-free and
 * idempotent per attempt; reads only.
 */
export async function assertExitProvable(person_id: string, event_id: string, db: PeopleReadDb, now: Date = new Date()): Promise<ProvableExit> {
  // a. Re-read people_employee.status.
  const person = await db.getPersonEmployee(person_id);
  if (!person || person.status !== 'exited') {
    throw new StatusDisagreementError(
      `assertExitProvable refusal: person ${person_id} status is '${person?.status ?? 'unknown'}', not 'exited'`,
    );
  }

  const event = await db.getMovementEvent(event_id);
  if (!event) {
    throw new Error(`assertExitProvable refusal: movement event ${event_id} not found`);
  }

  // b. Read payload->>'source'.
  const source = typeof event.payload.source === 'string' ? event.payload.source : null;
  if (event.person_id !== person_id || event.event_type !== 'leaver' || source !== 'hrms' || !Number.isFinite(event.detected_at.getTime()) || event.detected_at > now) {
    throw new AbsenceLeaverNotExecutableError(
      `assertExitProvable refusal: event ${event_id} is an absence-sourced leaver (payload.source = 'absence'); ` +
        'never executable by an automated path (identity-and-routing.md § 1.8 point 3b)',
    );
  }

  // c. Require payload.date_of_exit present.
  const date_of_exit = typeof event.payload.date_of_exit === 'string' ? event.payload.date_of_exit : null;
  if (!date_of_exit) {
    throw new AbsenceLeaverNotExecutableError(
      `assertExitProvable refusal: event ${event_id} carries no payload.date_of_exit (identity-and-routing.md § 1.8 point 3c)`,
    );
  }

  try { parseIndiaDate(date_of_exit); } catch { throw new AbsenceLeaverNotExecutableError('Exit date is invalid'); }
  if (date_of_exit > indiaDateFromInstant(now.toISOString()) || person.date_of_exit !== date_of_exit) {
    throw new StatusDisagreementError('Exit date is future or no longer matches current HR');
  }
  return { person_id, event_id, provable: true, date_of_exit };
}

// ---------------------------------------------------------------------------
// Department as at a date (prd.md R4: cost follows the person from the move date)
// ---------------------------------------------------------------------------

/** One dept_change movement event. `india_date` is the India calendar date of
 * detected_at, bucketed in SQL (never through a JS Date). */
export type DepartmentChangeRow = Readonly<{
  event_id: string;
  india_date: string;
  payload: Readonly<Record<string, unknown>>;
}>;

/** The latest hrms sync audit image of a person at or before an India date.
 * `has_department` is false when the image's `after` carries no departments_hierarchy key. */
export type DepartmentSyncImageRow = Readonly<{ audit_event_id: string; has_department: boolean; department: string | null }>;

export type DepartmentHistoryDb = Pick<PeopleReadDb, 'getPersonEmployee' | 'gethrmsSyncState'> & Readonly<{
  /** India date of the earliest hrms sync audit image of this person (service
   * actor 20/10, action 100, entity_type 10). A baseline load emits no joiner event,
   * so the audit image is the only recorded first sight. Null when none exists. */
  getFirstSyncSnapshotIndiaDate(person_id: string): Promise<string | null>;
  /** The latest such image whose India date is <= india_date. Every sync writes one per
   * person it sees, so these images hold the stored department from the baseline on,
   * including every sync that ran before dept_change events were emitted. */
  getLatestSyncImageAtOrBefore(person_id: string, india_date: string): Promise<DepartmentSyncImageRow | null>;
  /** Every dept_change event of the person, ordered detected_at, event_id ascending. */
  getDepartmentChanges(person_id: string): Promise<readonly DepartmentChangeRow[]>;
}>;

export type DepartmentAsAt = Readonly<{ person_id: string; india_date: string }> & (
  | Readonly<{
      kind: 'recorded';
      department: string | null;
      /** hrms supplies no effective date; every boundary is a detection date. */
      date_basis: 'detected_at';
      basis: 'dept_change_to' | 'sync_image';
      /** The dept_change event (basis dept_change_to) or the audit_event image (basis sync_image). */
      source_event_id: string;
    }>
  | Readonly<{
      kind: 'omitted';
      reason: 'no_recorded_snapshot' | 'before_first_recorded_snapshot' | 'after_last_recorded_snapshot' | 'sync_image_without_department';
    }>
);

function departmentPayload(row: DepartmentChangeRow): Readonly<{ from: string | null; to: string | null }> {
  const { from, to } = row.payload;
  if ((from !== null && typeof from !== 'string') || (to !== null && typeof to !== 'string')) {
    throw new Error(`departmentAsAt refusal: dept_change event ${row.event_id} payload is not {from, to}`);
  }
  return { from, to };
}

/**
 * departmentAsAt(person_id, india_date): the department ITAM recorded for the person
 * on that India calendar date, derived from append-only history only (E5).
 *
 * A change detected on day D counts from D inclusive (prd.md R4 "from the move date
 * onward"). Outside the recorded window the answer is an explicit omission: before the
 * person's first sync image, after the last successful sync, or when no sync image
 * exists at all. With no dept_change at or before the date, the answer is the latest
 * sync audit image at or before it. It is never the current row and never a later
 * event's `from`: dept_change emission began after the baseline, so neither proves what
 * was stored on an earlier date. Returns null for an unknown person, as getPersonCurrent does.
 */
export async function departmentAsAt(person_id: string, india_date: string, db: DepartmentHistoryDb): Promise<DepartmentAsAt | null> {
  parseIndiaDate(india_date);
  const person = await db.getPersonEmployee(person_id);
  if (!person) return null;

  const first = await db.getFirstSyncSnapshotIndiaDate(person_id);
  const lastSyncedAt = (await db.gethrmsSyncState())?.last_synced_at ?? null;
  if (first === null || lastSyncedAt === null) return { person_id, india_date, kind: 'omitted', reason: 'no_recorded_snapshot' };
  if (india_date < first) return { person_id, india_date, kind: 'omitted', reason: 'before_first_recorded_snapshot' };
  if (india_date > indiaDateFromInstant(lastSyncedAt)) return { person_id, india_date, kind: 'omitted', reason: 'after_last_recorded_snapshot' };

  const recorded = { person_id, india_date, kind: 'recorded', date_basis: 'detected_at' } as const;
  const latest = (await db.getDepartmentChanges(person_id)).filter((row) => row.india_date <= india_date).at(-1);
  if (latest) return { ...recorded, department: departmentPayload(latest).to, basis: 'dept_change_to', source_event_id: latest.event_id };
  const image = await db.getLatestSyncImageAtOrBefore(person_id, india_date);
  if (!image) return { person_id, india_date, kind: 'omitted', reason: 'no_recorded_snapshot' };
  if (!image.has_department) return { person_id, india_date, kind: 'omitted', reason: 'sync_image_without_department' };
  return { ...recorded, department: image.department, basis: 'sync_image', source_event_id: image.audit_event_id };
}

// ---------------------------------------------------------------------------
// Write surface (consumeLeaverSignal)
// ---------------------------------------------------------------------------

export type ConsumedEventRow = Readonly<{
  event_id: string;
  current_outcome_code: OutcomeCode;
}>;

export type ConsumptionLedgerInsert = Readonly<{
  event_id: string;
  person_id: string;
  event_type: MovementEventRow['event_type'];
  /** No vocabulary anywhere seeds a `leaver_source_code` mapping (checked against
   * C2.md's full code_alias seed list and every lld-sections file: none exists).
   * The column is nullable by C4a's own DDL; this write is honestly `null` until a
   * source decides the numbering, never a guessed integer. */
  leaver_source_code: null;
  detected_at: Date;
  consumed_at: Date;
}>;

export type ConsumptionOutcomeInsert = Readonly<{
  event_id: string;
  outcome_code: OutcomeCode;
  recorded_at: Date;
}>;

export type LeaverProposalInput = Readonly<{
  event_id: string;
  person_id: string;
  source: string | null;
  date_of_exit: string | null;
}>;

export type AuditEventInput = Readonly<{
  action: string;
  entity_type: string;
  entity_id: string;
  delta: Readonly<Record<string, unknown>>;
}>;

/**
 * The transaction-scoped write surface consumeLeaverSignal needs. The concrete
 * `system_code` used to scope `external_identity` rows to the hrms system is
 * NEEDS_LIVE_WIRE (no `code_alias` seed or any other source assigns it a number —
 * checked against C2.md's full seed list) — that number is deliberately pushed to
 * whichever adapter implements this interface, never guessed inside this module.
 * Same for the exception-queue sink behind `raiseLeaverProposal` (C6/C6b: audit-log
 * and the exception queue are both split components that have not landed yet) — this
 * module names the seam and the payload it must carry, not the sink's schema.
 */
export type PeopleWriteTx = Readonly<{
  getMovementEvent(event_id: string): Promise<MovementEventRow | null>;
  /** Idempotency per C4.md CODE ("Unique key on event_id makes re-consumption a
   * no-op") — null when this event_id has never been consumed. */
  getConsumedEvent(event_id: string): Promise<ConsumedEventRow | null>;
  getOpenhrmsExternalIdentity(person_id: string): Promise<Readonly<{ external_id: string }> | null>;
  getPersonhrmsEmployeeId(person_id: string): Promise<string | null>;
  closehrmsExternalIdentity(person_id: string, at: Date): Promise<void>;
  inserthrmsExternalIdentity(person_id: string, external_id: string, valid_from: Date): Promise<void>;
  insertConsumptionLedgerRow(row: ConsumptionLedgerInsert): Promise<void>;
  insertConsumptionOutcomeRow(row: ConsumptionOutcomeInsert): Promise<void>;
  /** event_ids of this person's still-open leaver proposals (current outcome =
   * OUTCOME_PROPOSAL_RAISED) — used by the rejoin-void path
   * (identity-and-routing.md § 1.7 "Rejoin void invisible to ITAM"). */
  getOpenProposalEventIds(person_id: string): Promise<readonly string[]>;
  raiseLeaverProposal(input: LeaverProposalInput): Promise<void>;
  recordAuditEvent(input: AuditEventInput): Promise<void>;
}>;

export type PeopleWriteDb = Readonly<{
  transaction<T>(fn: (tx: PeopleWriteTx) => Promise<T>): Promise<T>;
}>;

/**
 * consumeLeaverSignal(event_id): ConsumptionResult — C4.md CODE.
 *
 * One transaction covers: the immutable consumption ledger row, the append-only
 * outcome row, the external_identity close-and-insert when hrms_employee_id
 * changed since the last consumption for this person, the leaver proposal into the
 * exception queue, and the audit row.
 *
 * Rules transcribed:
 *  - Consume `joiner` and `leaver` only; `scope_change` / `manager_change` /
 *    `dept_change` / `designation_change` / `location_change` are recorded (so the
 *    ledger's uniqueness/idempotency still holds) but outcome-stamped `ignored`.
 *  - A `leaver` always raises a proposal (`10`) — including an absence-sourced one:
 *    identity-and-routing.md § 1.7 is explicit that an absence leaver "raises an
 *    exception-queue row on S8 for human confirmation and stops there", it is not
 *    silently dropped. The execute-time block on absence leavers is
 *    `assertExitProvable`'s job, not this function's.
 *  - A `joiner` cancels (`20`) every still-open leaver proposal for the same person
 *    (the rejoin-void path) and is itself outcome-stamped `ignored` (`30`) — a
 *    joiner is never itself a proposal.
 *  - Output is a proposal, never an execution (gate 1.8 point 2): this function
 *    never moves custody and never calls anything vendor-side.
 */
export async function consumeLeaverSignal(event_id: string, db: PeopleWriteDb, now: Date = new Date()): Promise<ConsumptionResult> {
  return db.transaction(async (tx) => {
    const existing = await tx.getConsumedEvent(event_id);
    if (existing) {
      return { event_id, outcome_code: existing.current_outcome_code, already_consumed: true };
    }

    const event = await tx.getMovementEvent(event_id);
    if (!event) {
      throw new Error(`consumeLeaverSignal refusal: movement event ${event_id} not found`);
    }

    // identity-and-routing.md § 1.4: "a changed hrms id closes the current row
    // by stamping valid_to = now() and inserts a new row ... both in one transaction."
    const currenthrmsId = await tx.getPersonhrmsEmployeeId(event.person_id);
    if (currenthrmsId) {
      const open = await tx.getOpenhrmsExternalIdentity(event.person_id);
      if (!open || open.external_id !== currenthrmsId) {
        if (open) {
          await tx.closehrmsExternalIdentity(event.person_id, now);
        }
        await tx.inserthrmsExternalIdentity(event.person_id, currenthrmsId, now);
      }
    }

    let outcome_code: OutcomeCode;

    if (event.event_type === 'leaver') {
      outcome_code = OUTCOME_PROPOSAL_RAISED;
      const source = typeof event.payload.source === 'string' ? event.payload.source : null;
      const date_of_exit = typeof event.payload.date_of_exit === 'string' ? event.payload.date_of_exit : null;
      await tx.raiseLeaverProposal({ event_id, person_id: event.person_id, source, date_of_exit });
    } else if (event.event_type === 'joiner') {
      outcome_code = OUTCOME_IGNORED;
      const openProposalEventIds = await tx.getOpenProposalEventIds(event.person_id);
      for (const openEventId of openProposalEventIds) {
        await tx.insertConsumptionOutcomeRow({ event_id: openEventId, outcome_code: OUTCOME_CANCELLED, recorded_at: now });
      }
    } else {
      // identity-and-routing.md § 1.3 Q3: "ITAM consumes 'joiner' and 'leaver' only";
      // C4.md CODE: "Ignore scope_change ... A scope_out is not a leaver."
      outcome_code = OUTCOME_IGNORED;
    }

    await tx.insertConsumptionLedgerRow({
      event_id,
      person_id: event.person_id,
      event_type: event.event_type,
      leaver_source_code: null,
      detected_at: event.detected_at,
      consumed_at: now,
    });
    await tx.insertConsumptionOutcomeRow({ event_id, outcome_code, recorded_at: now });
    await tx.recordAuditEvent({
      action: 'consume-movement-event',
      entity_type: 'people_movement_event',
      entity_id: event_id,
      delta: { event_type: event.event_type, outcome_code },
    });

    return { event_id, outcome_code, already_consumed: false };
  });
}
