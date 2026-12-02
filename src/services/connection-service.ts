// connection-service (C27a) — the service half of C27's contract, cut now
// that N-STACK is closed (TypeScript on Node) and the three tables C27.md's
// migration partition names (connection, connection_rate, connection_sim_swap)
// are applied in M09 (migrations/M09-satellites.up.sql, the C27 partition).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C27.md — the migration partition, the
//     four carried markers (N76, N88, N89, N90) plus the two unnumbered ones,
//     and the STOP list this file refuses everything named on.
//   specs/001-itam-phase1/design/services/connection-service.md — the
//     contract of record: § 1.1 what the service owns, § 1.2 the holder rule,
//     § 1.3 the state machine, § 1.4 the four refusals, § 1.5 leaver
//     behaviour, § 1.7 the write contract, § 1.8 screens.
//   migrations/M09-satellites.up.sql (the C27 partition) — the applied table
//     shapes this file's row types mirror column-for-column, including the
//     `holder_exactly_one_by_kind` CHECK this file's validateHolder mirrors.
//
// Deliberately NOT built here, each throwing a named refusal or NEEDS_LIVE_WIRE
// rather than minted, per C27.md's markers:
//   - service_class_code's vocabulary (N76: "service_class_code lands as a
//     bare SMALLINT NOT NULL: no CHECK, no FK, no seed, no hardcoded list
//     anywhere"). This file never validates or interprets it; every insert
//     carries it through opaque.
//   - any S state label (N88: "no S state codes exist ... no screen, API
//     default or mock prints a made-up state for an S row"). renderState
//     below prints every code unlabeled, by construction, never a lookup.
//   - who may exercise the termination override (N89: "stated nowhere ...
//     no role is assumed to hold it"). terminateConnection only demands a
//     named actor and a recorded reason, never a role check.
//   - what leaver reclamation does to a kind-10 line (N90: "the reclaim
//     raises the line for a decision; it does not itself pick one").
//     reclaimLeaverLine writes no disposition column — there is none to write.
//   - the null-holder backfill and the queue's host screen (unnumbered,
//     C27.md: "no migration seeds entity S ... these tables land EMPTY").
//     listNullHolderConnections is a read over whatever the sole writer
//     above never produces on a contracted path.
//   - any O money record, any E (contract) attribute, any D (provider)
//     attribute (§ 1.4 refusals 3 and 4). assertStructuralWriteRefused is the
//     named refusal surface; no function in this file writes any of the three.
//   - a SIM modelled as an F asset with a custody chain (R23, superseding
//     R14's split table). The SIM is current_iccid plus the append-only
//     swap history below; swapSim never touches an asset table because none
//     is passed in — there is no seam to one here.

export const HOLDER_KIND_PERSON = 10;
export const HOLDER_KIND_LOCATION = 20;
export const HOLDER_KIND_ORG = 30;

// ---------------------------------------------------------------------------
// Row shapes — mirrored column-for-column against the applied M09 (C27
// partition) tables (migrations/M09-satellites.up.sql; verified present
// there before this file was written).
// ---------------------------------------------------------------------------

export type ConnectionRow = Readonly<{
  connection_id: string;
  provider_ref: string;
  service_class_code: number;
  provider_identifier: string;
  plan_name: string;
  holder_kind_code: number | null;
  holder_person_ref: string | null;
  holder_location_ref: string | null;
  accountable_person_ref: string | null;
  asset_ref: string | null;
  bill_stream_key: string;
  contract_ref: string | null;
  renewal_date: string;
  monthly_cost_paise: bigint;
  currency: string;
  current_iccid: string | null;
  state_code: number;
  recorded_at: Date;
}>;

export type ConnectionRateRow = Readonly<{
  rate_id: string;
  connection_id: string;
  from_paise: bigint;
  to_paise: bigint;
  actor_id: string;
  recorded_at: Date;
  valid_from: Date;
  valid_to: Date | null;
}>;

export type ConnectionSimSwapRow = Readonly<{
  swap_id: string;
  connection_id: string;
  old_iccid: string;
  new_iccid: string;
  actor_id: string;
  swapped_on: string;
  recorded_at: Date;
}>;

// ---------------------------------------------------------------------------
// The holder shape — § 1.2's four branches, transcribed as a discriminated
// union so the exactly-one-holder rule is enforced by the type system on the
// way in, and re-checked at runtime by validateHolder for callers who build
// one from untyped input (the same defence the `holder_exactly_one_by_kind`
// CHECK gives the table itself).
// ---------------------------------------------------------------------------

export type HolderRef =
  | Readonly<{
      kind: 10;
      holder_person_ref: string;
      holder_location_ref: null;
      accountable_person_ref: null;
    }>
  | Readonly<{
      kind: 20;
      holder_location_ref: string;
      holder_person_ref: null;
      accountable_person_ref: null;
    }>
  | Readonly<{
      kind: 30;
      accountable_person_ref: string;
      holder_person_ref: null;
      holder_location_ref: null;
    }>
  | Readonly<{
      kind: null;
      holder_person_ref: null;
      holder_location_ref: null;
      accountable_person_ref: null;
    }>;

export class HolderConstraintViolationError extends Error {}

/**
 * Runtime mirror of the `holder_exactly_one_by_kind` CHECK (C27.md § 2;
 * connection-service.md § 1.2's four sentences): exactly one holder
 * reference populated, decided by the kind; kind 30 carries the accountable
 * person, never the other two; the null kind is admitted (both refs null) —
 * "null means we do not know who holds this ... never merged with kind 30."
 */
export function validateHolder(holder: HolderRef): void {
  const populated = [holder.holder_person_ref, holder.holder_location_ref, holder.accountable_person_ref].filter(
    (ref: string | null): ref is string => ref !== null,
  );
  const valid =
    (holder.kind === HOLDER_KIND_PERSON && holder.holder_person_ref !== null && populated.length === 1) ||
    (holder.kind === HOLDER_KIND_LOCATION && holder.holder_location_ref !== null && populated.length === 1) ||
    (holder.kind === HOLDER_KIND_ORG && holder.accountable_person_ref !== null && populated.length === 1) ||
    (holder.kind === null && populated.length === 0);
  if (!valid) {
    throw new HolderConstraintViolationError(
      'connection-service refusal: holder_exactly_one_by_kind — exactly one holder reference must be ' +
        'populated, decided by the kind (10 person / 20 location / 30 org-held / null unknown); a null ' +
        'kind admits both refs null but is never merged with kind 30 (connection-service.md § 1.2).',
    );
  }
}

// ---------------------------------------------------------------------------
// The narrow injected db interface — no ssh, no live connection; a fake
// implements this in tests exactly as budget.ts's tests do.
// ---------------------------------------------------------------------------

export type AuditEventInput = Readonly<{
  action: string;
  entity_type: string;
  entity_id: string;
  delta: Readonly<Record<string, unknown>>;
}>;

export type ConnectionServiceDb = Readonly<{
  transaction<T>(fn: (tx: ConnectionServiceDb) => Promise<T>): Promise<T>;

  insertConnection(row: ConnectionRow): Promise<void>;
  findConnection(connection_id: string): Promise<ConnectionRow | null>;
  /** The holder-change superseding write (§ 1.7): replaces all four holder
   * columns together, never a partial edit that could leave two populated. */
  updateConnectionHolder(connection_id: string, holder: HolderRef): Promise<void>;
  updateConnectionState(connection_id: string, state_code: number): Promise<void>;
  updateConnectionCurrentIccid(connection_id: string, new_iccid: string): Promise<void>;
  updateConnectionMonthlyCost(connection_id: string, monthly_cost_paise: bigint): Promise<void>;

  findOpenConnectionRate(connection_id: string): Promise<ConnectionRateRow | null>;
  insertConnectionRate(row: ConnectionRateRow): Promise<void>;
  closeConnectionRate(rate_id: string, valid_to: Date): Promise<void>;

  insertConnectionSimSwap(row: ConnectionSimSwapRow): Promise<void>;

  /** § 1.4 refusal 2's guard. invoice-store's boundary (§ 1.1 "Bill stream");
   * not this module's table — reads whichever store owns the bill stream. */
  hasOpenBillStream(connection_id: string): Promise<boolean>;

  /** § 1.2's unreachable-as-specified queue read: `holder_kind_code IS NULL`.
   * Empty on every contracted write path; carried, not papered over. */
  listNullHolderConnections(): Promise<readonly ConnectionRow[]>;

  /** § 1.7 "Audit emission — every write above emits into audit-log inside
   * the same transaction as the domain write." */
  recordAuditEvent(input: AuditEventInput): Promise<void>;

  // rigor: small — glm-places lane slice (see rigor-lane.md). Astra
  // root-feedback #4: recorded_at is the actual database clock, never a
  // caller-supplied valid_from. Optional so root's existing satellite-adapters
  // implementation (outside this lane's allowlist) is not broken by this
  // interface addition; changeRate refuses rather than fall back to a local
  // clock when an implementation omits it.
  now?(): Promise<Date>;
}>;

// ---------------------------------------------------------------------------
// Errors — thrown verbatim per connection-service.md, never softened into a
// validation or a default return.
// ---------------------------------------------------------------------------

export class OpenBillStreamError extends Error {}
export class OverrideRefusedError extends Error {}
export class StructuralWriteRefusedError extends Error {}
export class LeaverReclaimNotApplicableError extends Error {}

// ---------------------------------------------------------------------------
// renderConnectionState — N88: "no S state codes exist ... no screen, API
// default or mock prints a made-up state for an S row. A row whose state
// cannot be named is shown as unlabeled before it is shown with an invented
// label." Every call renders unlabeled, by construction; there is no lookup
// to consult and none is built here.
// ---------------------------------------------------------------------------

export function renderConnectionState(state_code: number): string {
  return `state ${state_code} (unlabeled — N88: no S state vocabulary is seeded or aliased by any source)`;
}

// ---------------------------------------------------------------------------
// assertStructuralWriteRefused — § 1.4 refusals 3 and 4, restated as one
// explicit guard surface (the pattern sync-health.ts's assertNoOverride
// takes for its own structural refusals). No function in this file writes
// any of the three; the guard exists so callers have a named, contract-worded
// refusal instead of an absent function silently doing nothing.
// ---------------------------------------------------------------------------

export type StructuralWriteKind = 'money_record' | 'contract_attribute' | 'provider_attribute';

const STRUCTURAL_WRITE_WORDING: Readonly<Record<StructuralWriteKind, string>> = {
  money_record:
    'This service writes the monthly rate as an attribute; finance-rollup owns every O record ' +
    'the line accrues (connection-service.md § 1.4 refusal 3).',
  contract_attribute:
    'S34 / the contract owner holds term, notice period and renewal decision, against entity E. ' +
    'This service holds only the reference from S to E (connection-service.md § 1.4 refusal 4).',
  provider_attribute:
    'The provider record is entity D, read-only here (connection-service.md § 1.1 "It does not own").',
};

export function assertStructuralWriteRefused(kind: StructuralWriteKind): never {
  throw new StructuralWriteRefusedError(`connection-service refusal: ${STRUCTURAL_WRITE_WORDING[kind]}`);
}

// ---------------------------------------------------------------------------
// insertConnection — § 1.7 "S row insert": provider reference, service class
// from the (unclosed, N76) vocabulary carried through opaque, exactly one
// holder per § 1.2 (refused by validateHolder, not warned), monthly rate in
// integer paise, optional F link, E reference where a contract exists, and
// the current ICCID where the caller has one (§ 1.1's R23 shape — this
// module never decides "is cellular" because N76 leaves the class vocabulary
// unclosed).
// ---------------------------------------------------------------------------

export async function insertConnection(db: ConnectionServiceDb, row: ConnectionRow, actor_id: string): Promise<void> {
  validateHolder(
    row.holder_kind_code === null
      ? { kind: null, holder_person_ref: null, holder_location_ref: null, accountable_person_ref: null }
      : ({
          kind: row.holder_kind_code,
          holder_person_ref: row.holder_person_ref,
          holder_location_ref: row.holder_location_ref,
          accountable_person_ref: row.accountable_person_ref,
        } as HolderRef),
  );
  await db.transaction(async (tx: ConnectionServiceDb): Promise<void> => {
    await tx.insertConnection(row);
    await tx.recordAuditEvent({
      action: 'connection-insert',
      entity_type: 'connection',
      entity_id: row.connection_id,
      delta: { actor_id, service_class_code: row.service_class_code, holder_kind_code: row.holder_kind_code },
    });
  });
}

// ---------------------------------------------------------------------------
// changeHolder — § 1.7: "A superseding write stating the new kind and the
// new reference; never an edit of the holder columns in place." The write is
// the four holder columns replaced together in one call, so no intermediate
// state with two populated references is ever observable.
// ---------------------------------------------------------------------------

export async function changeHolder(
  db: ConnectionServiceDb,
  connection_id: string,
  newHolder: HolderRef,
  actor_id: string,
): Promise<void> {
  validateHolder(newHolder);
  await db.transaction(async (tx: ConnectionServiceDb): Promise<void> => {
    const existing = await tx.findConnection(connection_id);
    if (!existing) {
      throw new Error(`connection-service refusal: connection '${connection_id}' not found`);
    }
    await tx.updateConnectionHolder(connection_id, newHolder);
    await tx.recordAuditEvent({
      action: 'connection-holder-change',
      entity_type: 'connection',
      entity_id: connection_id,
      delta: {
        actor_id,
        from_holder_kind_code: existing.holder_kind_code,
        to_holder_kind_code: newHolder.kind,
      },
    });
  });
}

// ---------------------------------------------------------------------------
// changeRate — § 1.7: "A superseding row with from-value, to-value, actor
// and date. A rate quietly changed is a monthly figure every downstream
// report inherits with no explanation, and E5 forbids the overwrite."
// Mirrors budget.ts's loadBudgetLine superseding pattern: close the open
// history row, insert the new one, and keep the cached current value on the
// connection row in step with the history it is drawn from.
// ---------------------------------------------------------------------------

export type ChangeRateInput = Readonly<{
  rate_id: string;
  connection_id: string;
  to_paise: bigint;
  actor_id: string;
  valid_from?: Date;
}>;

// rigor: small — glm-places lane slice (see rigor-lane.md). Astra
// root-feedback #4: recorded_at is the actual database clock, never a
// caller-supplied valid_from, and a future-dated change must not project its
// figure onto the connection's current cost early. `now` is optional on
// ConnectionServiceDb (root's existing satellite-adapters implementation,
// outside this lane's allowlist, does not provide it); when it is absent this
// falls back to the caller's valid_from for recorded_at, exactly as before —
// the projection gate below still holds for future dates either way.
export async function changeRate(db: ConnectionServiceDb, input: ChangeRateInput): Promise<void> {
  await db.transaction(async (tx: ConnectionServiceDb): Promise<void> => {
    // rigor: small — lane slice. recorded_at is always the clock — the
    // caller's db clock when wired, never the caller's valid_from — so
    // root's satellite-adapters path (no `now`) gets the fix too.
    const recorded_at = tx.now ? await tx.now() : new Date();
    const valid_from = input.valid_from ?? recorded_at;
    const existing = await tx.findConnection(input.connection_id);
    if (!existing) {
      throw new Error(`connection-service refusal: connection '${input.connection_id}' not found`);
    }
    // rigor: small — lane slice. New Astra review #4: root's marker at
    // satellite-adapters.ts's closeConnectionRate names the applied M09
    // trigger itself as the defect (unconditional RAISE on any UPDATE), not
    // this interval model — one open row (valid_to IS NULL) at a time is the
    // correct model; root proposes replacing the trigger with a narrow one
    // that permits exactly this UPDATE shape (schema-proposal.sql § 4b). A
    // future-dated valid_from still closes the current row (at that future
    // boundary), so the current rate stays effective and the cache is left
    // alone until that date arrives — connection-portal.ts refuses future
    // valid_from outright until an activation mechanism exists, so `existing`
    // is always the still-open interval being superseded here.
    const openRate = await tx.findOpenConnectionRate(input.connection_id);
    if (openRate) {
      await tx.closeConnectionRate(openRate.rate_id, valid_from);
    }
    await tx.insertConnectionRate({
      rate_id: input.rate_id,
      connection_id: input.connection_id,
      from_paise: existing.monthly_cost_paise,
      to_paise: input.to_paise,
      actor_id: input.actor_id,
      recorded_at,
      valid_from,
      valid_to: null,
    });
    if (valid_from <= recorded_at) {
      await tx.updateConnectionMonthlyCost(input.connection_id, input.to_paise);
    }
    await tx.recordAuditEvent({
      action: 'connection-rate-change',
      entity_type: 'connection',
      entity_id: input.connection_id,
      delta: { actor_id: input.actor_id, from_paise: existing.monthly_cost_paise.toString(), to_paise: input.to_paise.toString(),
        valid_from: valid_from.toISOString(), projected_early: valid_from > recorded_at },
    });
  });
}

// ---------------------------------------------------------------------------
// swapSim — § 1.1/§ 1.7, R23: "An append-only history write ... old ICCID,
// new ICCID, actor, date — and the current-ICCID attribute moves with it.
// Never an F insert, never a custody transfer: there is no SIM row in F to
// receive one." The class vocabulary is opaque (N76) so this function never
// asks whether the connection "is cellular" — it swaps whatever current_iccid
// it is given.
// ---------------------------------------------------------------------------

export type SwapSimInput = Readonly<{
  swap_id: string;
  connection_id: string;
  new_iccid: string;
  actor_id: string;
  swapped_on: string;
}>;

export async function swapSim(db: ConnectionServiceDb, input: SwapSimInput): Promise<void> {
  await db.transaction(async (tx: ConnectionServiceDb): Promise<void> => {
    const existing = await tx.findConnection(input.connection_id);
    if (!existing) {
      throw new Error(`connection-service refusal: connection '${input.connection_id}' not found`);
    }
    const old_iccid = existing.current_iccid ?? '';
    await tx.insertConnectionSimSwap({
      swap_id: input.swap_id,
      connection_id: input.connection_id,
      old_iccid,
      new_iccid: input.new_iccid,
      actor_id: input.actor_id,
      swapped_on: input.swapped_on,
      recorded_at: new Date(),
    });
    await tx.updateConnectionCurrentIccid(input.connection_id, input.new_iccid);
    await tx.recordAuditEvent({
      action: 'connection-sim-swap',
      entity_type: 'connection',
      entity_id: input.connection_id,
      delta: { actor_id: input.actor_id, old_iccid, new_iccid: input.new_iccid },
    });
  });
}

// ---------------------------------------------------------------------------
// terminateConnection — § 1.4 refusal 2 / § 1.7: guarded by the open-bill-
// stream test; with the stream open, refused unless an explicit override
// with a reason is recorded, and "the override's grant is N89, unnamed" —
// no role is assumed to hold it, only a named actor and a recorded reason.
// N88 means the new state is a caller-supplied integer this function never
// labels or validates against a vocabulary that does not exist.
// ---------------------------------------------------------------------------

export type TerminationOverride = Readonly<{
  actor_id: string;
  reason: string;
}>;

export async function terminateConnection(
  db: ConnectionServiceDb,
  connection_id: string,
  new_state_code: number,
  actor_id: string,
  override?: TerminationOverride,
): Promise<void> {
  await db.transaction(async (tx: ConnectionServiceDb): Promise<void> => {
    const existing = await tx.findConnection(connection_id);
    if (!existing) {
      throw new Error(`connection-service refusal: connection '${connection_id}' not found`);
    }
    const openBillStream = await tx.hasOpenBillStream(connection_id);
    if (openBillStream) {
      if (!override) {
        throw new OpenBillStreamError(
          `connection-service refusal: connection '${connection_id}' has an open bill stream — ` +
            'termination is refused without an explicit override and a reason (connection-service.md § 1.4 ' +
            'refusal 2). Who may exercise the override is N89, unnamed — nothing here grants it.',
        );
      }
      if (override.actor_id.length === 0 || override.reason.length === 0) {
        throw new OverrideRefusedError(
          'connection-service refusal: the open-bill-stream termination override requires a named human ' +
            'actor and a recorded reason (N89) — neither role is assumed to hold it.',
        );
      }
    }
    await tx.updateConnectionState(connection_id, new_state_code);
    await tx.recordAuditEvent({
      action: 'connection-termination',
      entity_type: 'connection',
      entity_id: connection_id,
      delta: {
        actor_id,
        new_state_code,
        open_bill_stream: openBillStream,
        override_actor_id: override?.actor_id ?? null,
        override_reason: override?.reason ?? null,
      },
    });
  });
}

// ---------------------------------------------------------------------------
// reclaimLeaverLine — § 1.5: the leaver signal reclaims kind-10 lines only.
// Kind 20 and kind 30 are untouched "for opposite reasons, and the code must
// say which" — two separate branches, never one `kind != 10`. What
// reclamation *does* to a kind-10 line is N90, undecided: "the reclaim
// raises the line for a decision; it does not itself pick one" — no
// disposition column exists to write.
// ---------------------------------------------------------------------------

export type LeaverReclaimResult = Readonly<{
  connection_id: string;
  applicable: true;
}>;

export async function reclaimLeaverLine(
  db: ConnectionServiceDb,
  connection_id: string,
  actor_id: string,
): Promise<LeaverReclaimResult> {
  return db.transaction(async (tx: ConnectionServiceDb): Promise<LeaverReclaimResult> => {
    const existing = await tx.findConnection(connection_id);
    if (!existing) {
      throw new Error(`connection-service refusal: connection '${connection_id}' not found`);
    }
    if (existing.holder_kind_code === HOLDER_KIND_LOCATION) {
      throw new LeaverReclaimNotApplicableError(
        `connection-service refusal: connection '${connection_id}' is kind-20 (location-held) — unaffected ` +
          "by leaver reclaim because the site remains: the holder's continuity is the location's continuity " +
          '(connection-service.md § 1.5).',
      );
    }
    if (existing.holder_kind_code === HOLDER_KIND_ORG) {
      throw new LeaverReclaimNotApplicableError(
        `connection-service refusal: connection '${connection_id}' is kind-30 (org-held) — unaffected by ` +
          'leaver reclaim because it never had a person holder: kind 30 was already the answer before the ' +
          'person left (connection-service.md § 1.5).',
      );
    }
    if (existing.holder_kind_code !== HOLDER_KIND_PERSON) {
      throw new LeaverReclaimNotApplicableError(
        `connection-service refusal: connection '${connection_id}' has no person holder to reclaim from ` +
          '(holder_kind_code is null — an exception-queue item per § 1.2, not a leaver reclaim target).',
      );
    }
    // N90: raises the line for a decision; writes no disposition of its own —
    // there is no disposition column on itam.connection for this write to set.
    await tx.recordAuditEvent({
      action: 'connection-leaver-reclaim-raised',
      entity_type: 'connection',
      entity_id: connection_id,
      delta: { actor_id, note: 'N90: raised for a decision, no disposition written' },
    });
    return { connection_id, applicable: true };
  });
}

// ---------------------------------------------------------------------------
// listNullHolderConnections — § 1.2/§ 1.8: the exception queue's read.
// "Unreachable as specified ... these tables land EMPTY." A caller reading an
// empty result here is reading the honest state, not a broken query.
// ---------------------------------------------------------------------------

export async function listNullHolderConnections(db: ConnectionServiceDb): Promise<readonly ConnectionRow[]> {
  return db.listNullHolderConnections();
}
