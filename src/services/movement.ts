// C8's service half — the movement wrapper. THIN: it calls db.applyMovement (the
// injected interface mirroring applyMovement()'s SQL parameters and result row,
// specs/001-itam-phase1/components/C8.md § CODE) and translates the SQL function's
// named refusals into typed TS errors. It re-implements none of that function's
// validation — asset existence, transition legality, custodian liveness, actor
// shape, event_at/external-id requirements, and the correction-vs-replay branch
// are all decided inside applyMovement() itself (migrations/M04-spine.up.sql,
// re-issued with the birth branch by migrations/M10-custody-transition-seed.up.sql
// partition C8a). The database is the single custody writer; re-deciding any of
// its checks here would create a second machine that drifts.
//
// Sources:
//   specs/001-itam-phase1/components/C8.md § CODE (applyMovement's 18 SQL
//     parameters, its RETURNS TABLE row, and the seven refusal exceptions this
//     module names)
//   migrations/M10-custody-transition-seed.up.sql partition C8a (the applied
//     function: birth is legal only from_state_code IS NULL -> to_state_code = 110;
//     actor_kind_code 10 Human / 20 Service identity resolves to actor_role 'IT' /
//     'system')
//   migrations/M04-spine.up.sql (itam.movement / itam.asset_current_state column
//     shapes this module's types mirror; the custodian_exactly_one, to_state_flow01,
//     from_state_flow01, event_at_origin CHECK constraints the DB — not this file —
//     enforces)
//   migrations/M02-code-table-seed.up.sql (applied code_alias seed: custodian_kind
//     10 Person / 20 Location; movement_kind 10 Permanent issue / 20 Loan / 30
//     Intake confirmation / 40 Admin correction / 90 Supersede; action 10 Issue /
//     20 Return / 30 Transfer / 40 Send to repair / 50 Receive from repair / 60
//     Reserve / 70 Release reservation / 80 Retire / 90 Correct)
//   specs/001-itam-phase1/design/services/registry-and-movement.md § 0.1a (the
//     loaner facts: movement_kind_code on the movement that moved the asset into
//     0120 is what distinguishes a loan from a permanent issue — "load-bearing for
//     the overdue-loaner query") and § 2.7 (the five refusal gates)
//   src/services/asset-registry.ts (this module's sibling — same narrow-injected-db
//     house pattern, same NeedsLiveWireError-style naming)

// ---------------------------------------------------------------------------
// The injected db seam — mirrors applyMovement()'s SQL signature field for field
// (C8.md § CODE). Nothing here reads current state or resolves aliases; the SQL
// function's RETURNING row already carries the resolved state_alias.
// ---------------------------------------------------------------------------

/** code_alias('custodian_kind', ...): 10 Person, 20 Location (M02, applied). */
export type CustodianKindCode = 10 | 20;

/** C8a amendment comment (migrations/M10-custody-transition-seed.up.sql): the
 * function receives an actor KIND, 10 Human or 20 Service identity, and resolves
 * it to the actor ROLE ('IT' / 'system') the state_transition table stores. */
export type ActorKindCode = 10 | 20;

export type ApplyMovementInput = Readonly<{
  asset_id: string;
  /** NULL only for birth (C8a). Non-null values must fall in the flow-01 band
   * 101-199 — enforced by the DB's from_state_flow01 CHECK and by the
   * IllegalTransitionRefusedError branch, not by this wrapper. */
  from_state_code: number | null;
  to_state_code: number;
  /** code_alias('action', ...), M02: 10 Issue .. 90 Correct. */
  action_code: number;
  custodian_kind_code: CustodianKindCode;
  custodian_person_id: string | null;
  custodian_location_id: string | null;
  actor_kind_code: ActorKindCode;
  actor_id: string;
  origin_system_code: number;
  /** code_alias('movement_kind', ...), M02: 10 Permanent issue .. 90 Supersede. */
  movement_kind_code: number;
  /** Required unless origin_system_code = 40 (C8.md CODE: EventAtMissingRefusedError). */
  event_at: Date | string | null;
  attribute_delta: unknown;
  corrects_movement_id?: string | null;
  trigger_code?: number | null;
  /** DATE, 'YYYY-MM-DD'. Only ever meaningful on a movement_kind_code = 20 (Loan)
   * row into 0120 — registry-and-movement.md § 0.1a. */
  loaner_return_by?: string | null;
  external_id?: string | null;
  record_hash?: string | null;
}>;

/** applyMovement()'s RETURNS TABLE row (C8.md § CODE). */
export type MovementResultRow = Readonly<{
  movement_id: string;
  state_code: number;
  state_alias: string | null;
  as_of_movement_id: string;
}>;

/** The narrow injected seam. A production adapter runs the SQL function and
 * either resolves with the returned row or rejects with an Error whose `message`
 * is exactly one of the SQL function's `RAISE EXCEPTION '<Name>'` literals — a
 * bare `RAISE EXCEPTION 'IllegalTransitionRefusedError'` carries no format
 * arguments, so the driver's error message is that literal string unchanged. */
export type MovementDb = Readonly<{
  applyMovement(input: ApplyMovementInput): Promise<MovementResultRow>;
}>;

// ---------------------------------------------------------------------------
// Typed refusals — the exact error vocabulary named for this unit, one class per
// named SQL exception (C8.md § CODE `RAISE EXCEPTION` sites; registry-and-
// movement.md § 2.7's five gates for the wording). Each carries the SQL error as
// `cause` so nothing about the original refusal is lost in translation.
// ---------------------------------------------------------------------------

export class IllegalTransitionRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'IllegalTransitionRefusedError: no matching state_transition row for this ' +
        'from_state_code / to_state_code / actor_role edge (or, for a first movement, ' +
        'a to_state_code other than 110) — applyMovement() refuses, it does not coerce ' +
        '(C8.md STOP: "Any transition with no matching state_transition row").',
      { cause },
    );
    this.name = 'IllegalTransitionRefusedError';
  }
}

export class DeadCustodianRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'DeadCustodianRefusedError: the custodian is not a live person or a live ' +
        'location — registry-and-movement.md § 2.7 gate 2, "Nothing is assigned to a ' +
        'person who is not live or a location that is not live." No movement is written.',
      { cause },
    );
    this.name = 'DeadCustodianRefusedError';
  }
}

export class ActorMissingError extends Error {
  constructor(cause?: unknown) {
    super(
      'ActorMissingError: actor_kind_code must be 10 (Human) or 20 (Service identity) ' +
        'and actor_id must be present (C8.md § CODE).',
      { cause },
    );
    this.name = 'ActorMissingError';
  }
}

export class ServiceActorOnWipeRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'ServiceActorOnWipeRefusedError: a service identity (actor_kind_code 20) may not ' +
        'be the actor on a wipe row (action_code 80, "Retire") — C8.md § CODE.',
      { cause },
    );
    this.name = 'ServiceActorOnWipeRefusedError';
  }
}

export class EventAtMissingRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'EventAtMissingRefusedError: event_at is required unless origin_system_code = 40 ' +
        '(C8.md § CODE).',
      { cause },
    );
    this.name = 'EventAtMissingRefusedError';
  }
}

export class ExternalIdMissingRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'ExternalIdMissingRefusedError: origin_system_code 20, 30 or 50 requires both ' +
        'external_id and record_hash (C8.md § CODE).',
      { cause },
    );
    this.name = 'ExternalIdMissingRefusedError';
  }
}

export class ExternalCorrectionRequiredRefusedError extends Error {
  constructor(cause?: unknown) {
    super(
      'ExternalCorrectionRequiredRefusedError: a movement already exists for this ' +
        '(origin_system_code, external_id) with a different record_hash — a correction ' +
        'must carry corrects_movement_id, it is never silently overwritten (C8.md § CODE).',
      { cause },
    );
    this.name = 'ExternalCorrectionRequiredRefusedError';
  }
}

/** The exact SQL exception literals this module translates — every other message
 * (including AssetMissingRefusedError, which C8.md § CODE also raises but this
 * unit's task brief does not name) passes through unchanged rather than being
 * mapped to an invented type. */
const TRANSLATIONS: ReadonlyMap<string, (cause: unknown) => Error> = new Map([
  ['IllegalTransitionRefusedError', (cause: unknown) => new IllegalTransitionRefusedError(cause)],
  ['DeadCustodianRefusedError', (cause: unknown) => new DeadCustodianRefusedError(cause)],
  ['ActorMissingError', (cause: unknown) => new ActorMissingError(cause)],
  ['ServiceActorOnWipeRefusedError', (cause: unknown) => new ServiceActorOnWipeRefusedError(cause)],
  ['EventAtMissingRefusedError', (cause: unknown) => new EventAtMissingRefusedError(cause)],
  ['ExternalIdMissingRefusedError', (cause: unknown) => new ExternalIdMissingRefusedError(cause)],
  [
    'ExternalCorrectionRequiredRefusedError',
    (cause: unknown) => new ExternalCorrectionRequiredRefusedError(cause),
  ],
]);

// ---------------------------------------------------------------------------
// applyMovement — the thin passthrough every convenience entry point below
// delegates to. It decides nothing about legality; it only names the refusal.
// ---------------------------------------------------------------------------

export async function applyMovement(
  db: MovementDb,
  input: ApplyMovementInput,
): Promise<MovementResultRow> {
  try {
    return await db.applyMovement(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const translate = TRANSLATIONS.get(message);
    if (translate !== undefined) {
      throw translate(error);
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Convenience entry points. Each fixes only the fields the operation's identity
// already determines (the target state, and — for loan — the movement_kind_code
// that the overdue-loaner query depends on) and forwards everything else
// unexamined to applyMovement(). None of them re-checks from_state_code / actor
// legality, custodian liveness, or any other C8 gate; the DB still does.
// ---------------------------------------------------------------------------

export type BirthInput = Omit<ApplyMovementInput, 'from_state_code' | 'to_state_code'>;

/** Birth: NULL -> 110 only. Mirrors C8a's rule by delegation — this wrapper does
 * not itself decide that 110 is the only legal birth target, it passes
 * from_state_code = null (the signal applyMovement()'s birth branch keys on) and
 * to_state_code = 110, and lets the DB enforce IllegalTransitionRefusedError on
 * anything else (M10 partition C8a: "birth is legal into 0110 alone"). */
export async function birth(db: MovementDb, input: BirthInput): Promise<MovementResultRow> {
  return applyMovement(db, { ...input, from_state_code: null, to_state_code: 110 });
}

export type IssueInput = Omit<ApplyMovementInput, 'to_state_code'>;

/** Issue: lands custody in 0120 (Issued to person) or 0130 (Issued to location),
 * whichever custodian_kind_code names — the two "issue to ..." edges migrations/
 * M10-custody-transition-seed.up.sql seeds out of 0110. Only the target state is
 * fixed; whether the caller's from_state_code / actor_role pair is itself a legal
 * edge into that state is still the state_transition table's decision. */
export async function issue(db: MovementDb, input: IssueInput): Promise<MovementResultRow> {
  const to_state_code = input.custodian_kind_code === 10 ? 120 : 130;
  return applyMovement(db, { ...input, to_state_code });
}

export type ReturnInput = Omit<ApplyMovementInput, 'to_state_code'>;

/** Return: every return edge M10 seeds lands in 0190 Pending Inspection, never
 * directly back in stock ("return lands in inspection, never directly in stock",
 * both 0120 -> 0190 and 0130 -> 0190). Only the target state is fixed. */
export async function returnAsset(db: MovementDb, input: ReturnInput): Promise<MovementResultRow> {
  return applyMovement(db, { ...input, to_state_code: 190 });
}

export type LoanInput = Omit<
  ApplyMovementInput,
  'to_state_code' | 'movement_kind_code' | 'custodian_kind_code'
>;

/** Loan: a loaner issued to a person lands in 0120 exactly like a permanent issue
 * — "state alone cannot distinguish them and no query may try"
 * (registry-and-movement.md § 0.1a) — so what makes it a loan is
 * movement_kind_code = 20 ("Loan", M02) on the row that moved the asset into
 * 0120, which is "load-bearing for the overdue-loaner query" and this wrapper
 * exists to set correctly. custodian_kind_code is fixed to 10 (Person) because
 * every loan edge M10 seeds (0140 -> 0120) targets a person. It adds no check on
 * loaner_return_by: the DB carries no CHECK requiring it for movement_kind_code
 * 20 (only a partial index over it), so this wrapper invents none either. */
export async function loan(db: MovementDb, input: LoanInput): Promise<MovementResultRow> {
  return applyMovement(db, {
    ...input,
    to_state_code: 120,
    movement_kind_code: 20,
    custodian_kind_code: 10,
  });
}
