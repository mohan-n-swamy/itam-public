// reconciliation (C25a) — the service half of C25's `reconciliation`
// interface, cut now that N-STACK is closed (TypeScript on Node) and the
// five tables C25.md's migration partition names (reconciliation_cycle,
// _cycle_closure, _observation, _discrepancy_event, _accuracy_report) are
// applied in M08 (migrations/M08-readers-and-watchers.up.sql, partition
// C25).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C25.md — the migration partition, its
//     carried markers, and the STOP list this file refuses everything named
//     on (N26, N27, N47, the two NEEDS_LIVE_WIRE writer identities, and
//     R32c's bare discrepancy_type_code).
//   specs/001-itam-phase1/lld-sections/24-svc-watchers.md § `reconciliation`
//     — the four verbatim signatures this module implements:
//     openCycle(scope: {sites, window, asset_filter}, actor: ITLead): CycleRef
//     closeCycle(cycle_id, actor): void
//     recordObservation(cycle_id, serial_normalised, location_code,
//       custodian_person_id?, observed_at, idempotency_key): ObservationResult
//     computeAccuracy(cycle_id): AccuracyResult
//   specs/001-itam-phase1/design/services/gates-and-truth.md §§ 3.1-3.7 — the
//     read/write contracts, the six discrepancy_type_code kinds (§ 3.2), the
//     coverage-floor and fleet-count refusals (§ 3.2, § 3.6), the five
//     structural refusals (§ 3.7: never mutates custody, refuses to publish
//     below the coverage floor, refuses to quote an unverified fleet count,
//     never closes a Missing record, propose-not-execute).
//   design/services/README.md rows N26 (cycle cadence, unassigned), N27
//     (coverage floor, unassigned), N47 (verified fleet count — resolved as
//     a read of this file's own in_scope_count, never a stored field).
//   migrations/M08-readers-and-watchers.up.sql — the applied table shapes
//     this file's row types mirror column-for-column.
//   src/services/asset-registry.ts — normaliseSerial(): the shared capture
//     path gates-and-truth.md § 3.5 names ("Serial goes through
//     normalise_serial() at the API layer" — this file IS that API layer,
//     per C25.md's own note that C25a is "the layer above" the schema).
//   src/services/sync-health.ts — the needsLiveWireSyncCodeTable() /
//     codes.codeFor(vocabulary, alias) pattern this file's
//     DiscrepancyCodeTable and CoveragePolicy/CadencePolicy seams copy
//     verbatim in shape.
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE or refused by
// construction rather than minted, per C25.md § STOP:
//   - N26 (cycle cadence) and N27 (the coverage floor). Both are policy
//     dials with an unnamed owner (README.md rows N26, N27) — CadencePolicy
//     and CoveragePolicy are required, injected seams whose default
//     implementation (needsLiveWireCadencePolicy / needsLiveWireCoveragePolicy)
//     throws rather than guessing a number. "No number is better than a
//     flattering one" (gate 3.7 point 2) — computeAccuracy never publishes
//     below a floor it cannot evaluate.
//   - discrepancy_type_code's integer vocabulary (R32c: "the column exists,
//     values unseeded"). The six named kinds stay word aliases
//     (DiscrepancyKindAlias); DiscrepancyCodeTable.codeFor(alias) is the
//     injected seam that resolves a word to the SMALLINT the applied schema
//     stores, and its default (needsLiveWireDiscrepancyCodeTable) throws —
//     this file never picks a plausible integer.
//   - the two writer identities for `observation_recorded` and
//     `accuracy_computed` (gates-and-truth.md § 3.3, both NEEDS_LIVE_WIRE:
//     "coining an audit-log actor in a design contract changes who can
//     write"). Neither reconciliation_observation nor
//     reconciliation_accuracy_report carries an actor column in the applied
//     schema, and no actor parameter is invented here to compensate.
//   - resolving a discrepancy. § 3.3: "resolved by a human referencing the
//     movement that fixed it" — the owning screens (S8, S9) write a
//     'resolved' row through the workflow that produced the fixing
//     movement; this file only ever inserts 'raised' rows. Register truth
//     is never edited here either way (§ 3.7 point 1; task instruction:
//     "observations RAISE, the owning screens resolve").
//   - duplicate_asset_tag detection. The applied
//     reconciliation_observation shape carries no asset-tag column (only
//     serial_normalised), and no locked source states the mechanism by
//     which a scan surfaces a *tag* duplicate rather than a *serial*
//     duplicate — S9's own row names tag dedup as bulk-action work there,
//     not a derivation this file can perform from the fields it has.
//     DiscrepancyKindAlias still carries the word (the read contract names
//     it), but no code path in this file ever raises it — inventing the
//     mechanism would be the failure C25.md's whole rewrite exists to
//     prevent, not a shortcut past it.
//   - calling Google, Microsoft, Adobe, or any vendor console (§ 3.1: "The
//     seat pool reconciliation against vendor consoles" is `licence-engine`'s
//     job; § 3.7's propose-not-execute gate). No network call of any kind
//     exists in this file.
//   - mutating custody. No function here writes itam.movement or
//     itam.asset_current_state; RegisterRead is read-only by construction
//     (§ 3.1: "Any correction ... never an automatic fix"; § 3.7 point 1).

import { randomUUID } from 'node:crypto';
import { normaliseSerial } from './asset-registry.js';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** gates-and-truth.md §3.1: `window_end > window_start` (reconciliation_cycle_window_order). */
export class InvalidCycleWindowError extends Error {}

export class CycleNotFoundError extends Error {}

/** cycle_id IS the closure primary key: "closes exactly once" (C25.md § CODE). */
export class CycleAlreadyClosedError extends Error {}

/** reconciliation_observation_idempotency_uq: "an offline scan queue draining
 * after a reconnect cannot double count" (§ 3.3). */
export class ObservationConflictError extends Error {}

/** reconciliation_observation_serial CHECK: `serial_normalised =
 * itam.normalise_serial(serial_normalised)` — mirrored at this layer rather
 * than discovered only at the database seam. */
export class SerialNotNormalisedError extends Error {}

/** gate 3.7 point 2 / § 3.6: "No number is better than a flattering one." */
export class CoverageFloorRefusedError extends Error {}

/** gate 3.7 point 3 / § 3.2, N47: "Nothing in this contract may quote it as fact." */
export class FleetCountUnavailableError extends Error {}

/** A cycle exists but computeAccuracy has not yet appended a report row for
 * it. Distinct from CycleNotFoundError so a reader can tell "no such cycle"
 * from "not computed yet"; neither is a number (gate 3.7 point 2). */
export class AccuracyNotComputedError extends Error {}

// ---------------------------------------------------------------------------
// Row shapes — mirrored column-for-column against the applied M08 tables
// (migrations/M08-readers-and-watchers.up.sql, partition C25; verified
// present there before this file was written).
// ---------------------------------------------------------------------------

/** `scope` is stored as one JSONB column (§ CODE: "sites and asset_filter
 * stay bundled in scope ... decides nothing about either member's internal
 * shape"), so this type is deliberately as open as the schema is. */
export type CycleScope = Readonly<{
  sites: readonly string[];
  asset_filter: unknown;
}>;

export type ReconciliationCycleRow = Readonly<{
  cycle_id: string;
  scope: CycleScope;
  window_start: Date;
  window_end: Date;
  opened_by_actor_id: string;
  opened_at: Date;
}>;

export type ReconciliationCycleClosureRow = Readonly<{
  cycle_id: string;
  closed_by_actor_id: string;
  closed_at: Date;
}>;

export type ObservationKind = 'scan' | 'holder_dispute';

export type ReconciliationObservationRow = Readonly<{
  observation_id: string;
  cycle_id: string;
  observation_kind: ObservationKind;
  serial_normalised: string;
  location_code: string;
  custodian_person_id: string | null;
  observed_at: Date;
  recorded_at: Date;
  idempotency_key: string;
}>;

export type DiscrepancyEventKind = 'raised' | 'resolved';

/** § 3.2's read contract, verbatim: "not found where the register says,
 * found where the register does not say, custodian mismatch, duplicate
 * serial, duplicate asset tag, unknown asset found in the field." Word
 * aliases only — R32c seeds none of them an integer. */
export type DiscrepancyKindAlias =
  | 'not_found_where_register_says'
  | 'found_where_register_does_not_say'
  | 'custodian_mismatch'
  | 'duplicate_serial'
  | 'duplicate_asset_tag'
  | 'unknown_asset_found_in_the_field';

export type DiscrepancyEventRow = Readonly<{
  discrepancy_event_id: string;
  cycle_id: string;
  event_kind: DiscrepancyEventKind;
  observation_id: string | null;
  asset_id: string | null;
  discrepancy_type_code: number | null;
  resolves_discrepancy_event_id: string | null;
  resolved_by_movement_id: string | null;
  event_at: Date;
  recorded_at: Date;
}>;

export type ReconciliationAccuracyReportRow = Readonly<{
  report_id: string;
  cycle_id: string;
  matched_count: number;
  in_scope_count: number;
  computed_at: Date;
}>;

// ---------------------------------------------------------------------------
// The narrow injected db interface — no ssh, no live connection; a fake
// implements this in tests exactly as budget.ts / sync-health.ts's tests do.
// ---------------------------------------------------------------------------

export type ReconciliationDb = Readonly<{
  transaction<T>(fn: (tx: ReconciliationDb) => Promise<T>): Promise<T>;

  insertCycle(row: ReconciliationCycleRow): Promise<void>;
  findCycle(cycle_id: string): Promise<ReconciliationCycleRow | null>;

  findCycleClosure(cycle_id: string): Promise<ReconciliationCycleClosureRow | null>;
  insertCycleClosure(row: ReconciliationCycleClosureRow): Promise<void>;

  findObservationByIdempotencyKey(idempotency_key: string): Promise<ReconciliationObservationRow | null>;
  insertObservation(row: ReconciliationObservationRow): Promise<void>;
  /** All 'scan'/'holder_dispute' rows for one cycle — used by computeAccuracy's
   * coverage/match pass and by nothing else (observations are never re-read
   * to overwrite; append-only, § 3.3). */
  listObservationsForCycle(cycle_id: string): Promise<readonly ReconciliationObservationRow[]>;

  insertDiscrepancyEvent(row: DiscrepancyEventRow): Promise<void>;
  /** Every 'raised'/'resolved' row for one cycle — computeAccuracy's own
   * idempotency read, so recomputation never raises a second Missing row for
   * an asset still missing (§ 3.3: "recomputation appends a new
   * [accuracy_computed] row", never re-raises what is already open). */
  listDiscrepancyEventsForCycle(cycle_id: string): Promise<readonly DiscrepancyEventRow[]>;

  insertAccuracyReport(row: ReconciliationAccuracyReportRow): Promise<void>;
  /** N47: "the count produced by the most recent completed cycle" (§ 3.2) —
   * a completed cycle is one with both a closure row and at least one
   * accuracy_computed row; the latest computed_at among those wins on a
   * recomputed cycle. Returns null before the first cycle completes. */
  findLatestCompletedCycleReport(): Promise<
    Readonly<{ cycle_id: string; in_scope_count: number; computed_at: Date }> | null
  >;
  /** The most recent accuracy_computed row for ONE cycle, open or closed —
   * "recomputation appends a new row so the KPI's own history is auditable"
   * (C25.md § CODE), so the latest computed_at is the current figure and the
   * earlier rows are its history. Returns null before the first compute. */
  findLatestAccuracyReportForCycle(cycle_id: string): Promise<ReconciliationAccuracyReportRow | null>;
}>;

// ---------------------------------------------------------------------------
// The register read — reconciliation observes and compares; it never writes
// through this seam (§ 3.7 point 1, § 3.1 "Any correction ... never an
// automatic fix"). Backing this with asset-registry + movement-log's
// projection, filtered to exclude legacy-import `unverified` rows, is the
// caller's job — "Backfilled rows from the legacy sheet never participate
// in accuracy computation and never enter the denominator" (§ 3.3) binds the
// implementation of findInScopeAssets, not this file.
// ---------------------------------------------------------------------------

export type RegisterAssetProjection = Readonly<{
  asset_id: string;
  serial_normalised: string;
  location_code: string;
  custodian_person_id: string | null;
}>;

export type RegisterRead = Readonly<{
  /** The in-scope population for a cycle's window/scope — the accuracy
   * denominator, "stated explicitly" and "never the fleet" (§ 3.2, § 3.6). */
  findInScopeAssets(scope: CycleScope): Promise<readonly RegisterAssetProjection[]>;
  /** Every register row carrying this normalised serial. Empty means
   * "unknown asset found in the field"; more than one means the register
   * itself holds a duplicate serial — a genuine data-integrity fact a scan
   * surfaces, not something this function invents. */
  findBySerial(serial_normalised: string): Promise<readonly RegisterAssetProjection[]>;
  /** A portal can compare an observed real site to an explicitly city-scoped HR expectation. */
  matchesLocation?(asset: RegisterAssetProjection, observed_location: string): boolean;
}>;

// ---------------------------------------------------------------------------
// DiscrepancyCodeTable — R32c's seam. The six kinds stay word aliases in
// this file's own logic; codeFor is the only place an integer is asked for,
// and the default implementation refuses rather than mint one.
// ---------------------------------------------------------------------------

export type DiscrepancyCodeTable = Readonly<{
  codeFor(kind: DiscrepancyKindAlias): number;
}>;

export function needsLiveWireDiscrepancyCodeTable(): DiscrepancyCodeTable {
  return {
    codeFor(kind: DiscrepancyKindAlias): number {
      throw new Error(
        `NEEDS_LIVE_WIRE: discrepancy_type_code for kind '${kind}' is not seeded by any applied ` +
          'migration — R32c (13-code-tables.md § "Reserved and open") reserves discrepancy_type_code ' +
          'with a marker, not rows: bare SMALLINT NULL, no FK, no CHECK on a value range, no seed. A ' +
          'later numbered seed migration must land the six named kinds before this service can write ' +
          'a raised discrepancy row (C25.md § CODE).',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// CoveragePolicy / CadencePolicy — N27 and N26, both "Owner to be named by
// Mohan" (README.md). needsLiveWire* is the default; a real policy is
// injected once the dial has an owner and a value.
// ---------------------------------------------------------------------------

export type CoveragePolicy = Readonly<{ minimumCoveragePercent(): number }>;

export function needsLiveWireCoveragePolicy(): CoveragePolicy {
  return {
    minimumCoveragePercent(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE / N27: the minimum coverage percentage a cycle must reach before an accuracy ' +
          'figure may be published has no number in any source (gates-and-truth.md § 3.2: "The PRD ' +
          'gives the target, not the coverage rule ... Owner to be named by Mohan"). Publishing a ' +
          'flattering figure measured on a fraction of the fleet is worse than publishing nothing.',
      );
    },
  };
}

export type CadencePolicy = Readonly<{ minimumIntervalDays(): number }>;

export function needsLiveWireCadencePolicy(): CadencePolicy {
  return {
    minimumIntervalDays(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE / N26: reconciliation cycle cadence — "the detection latency for physical ' +
          'drift, so it is not a minor dial" (README.md row N26) — is unassigned in the PRD. Owner to ' +
          'be named by Mohan.',
      );
    },
  };
}

/** A read-only accessor for N26, for a caller (a scheduler, an admin
 * surface) that wants the cadence figure. Nothing in openCycle enforces it:
 * no locked source states that opening a cycle is refused for running
 * early, only that the dial itself is undecided — enforcing an unstated
 * rule would be inventing policy, not reading it. */
export function getReconciliationCadenceDays(policy: CadencePolicy): number {
  return policy.minimumIntervalDays();
}

// ---------------------------------------------------------------------------
// openCycle — "openCycle(scope: {sites, window, asset_filter}, actor:
// ITLead): CycleRef" (24-svc-watchers.md). Appends `cycle_opened` (§ 3.3).
// ---------------------------------------------------------------------------

export type OpenCycleInput = Readonly<{
  scope: CycleScope;
  window_start: Date;
  window_end: Date;
  actor: string;
  opened_at?: Date;
}>;

export type CycleRef = Readonly<{ cycle_id: string }>;

export async function openCycle(db: ReconciliationDb, input: OpenCycleInput): Promise<CycleRef> {
  if (!(input.window_end.getTime() > input.window_start.getTime())) {
    throw new InvalidCycleWindowError(
      `reconciliation_cycle refusal: window_end (${input.window_end.toISOString()}) must be after ` +
        `window_start (${input.window_start.toISOString()}) — reconciliation_cycle_window_order ` +
        '(migrations/M08 partition C25).',
    );
  }
  const row: ReconciliationCycleRow = {
    cycle_id: randomUUID(),
    scope: input.scope,
    window_start: input.window_start,
    window_end: input.window_end,
    opened_by_actor_id: input.actor,
    opened_at: input.opened_at ?? new Date(),
  };
  await db.insertCycle(row);
  return { cycle_id: row.cycle_id };
}

// ---------------------------------------------------------------------------
// closeCycle — "closeCycle(cycle_id, actor): void". Whether a cycle is open
// is DERIVED (E5): NOT EXISTS a closure row, never a mutable status column
// (C25.md § CODE) — mirrored here as an explicit read-then-refuse rather
// than relying on the primary-key violation a live database would raise.
// ---------------------------------------------------------------------------

export async function closeCycle(
  db: ReconciliationDb,
  cycle_id: string,
  actor: string,
  closed_at: Date = new Date(),
): Promise<void> {
  const cycle = await db.findCycle(cycle_id);
  if (!cycle) {
    throw new CycleNotFoundError(`reconciliation refusal: no cycle '${cycle_id}' has been opened.`);
  }
  const existing = await db.findCycleClosure(cycle_id);
  if (existing) {
    throw new CycleAlreadyClosedError(
      `reconciliation refusal: cycle '${cycle_id}' already closed at ` +
        `${existing.closed_at.toISOString()} by '${existing.closed_by_actor_id}' — cycle_id IS the ` +
        'closure primary key, a cycle closes exactly once (migrations/M08 partition C25).',
    );
  }
  await db.insertCycleClosure({ cycle_id, closed_by_actor_id: actor, closed_at });
}

// ---------------------------------------------------------------------------
// recordObservation — "recordObservation(cycle_id, serial_normalised,
// location_code, custodian_person_id?, observed_at, idempotency_key):
// ObservationResult" (24-svc-watchers.md), transcribed parameter for
// parameter. `discrepancy_raised` is "derived on scan" (§ 3.3) — this
// function is where that derivation lives, comparing the observation
// against the injected register read; raised events reference this
// observation's id, never edit the observation itself (append-only, § 3.3).
// ---------------------------------------------------------------------------

export type RecordObservationInput = Readonly<{
  cycle_id: string;
  observation_kind: ObservationKind;
  serial_normalised: string;
  location_code: string;
  custodian_person_id?: string | null;
  observed_at: Date;
  idempotency_key: string;
  recorded_at?: Date;
  /** Explicit physical check distinguishes an observed empty holder from an omitted holder fact. */
  custodian_checked?: boolean;
}>;

export type ObservationResult = Readonly<{
  observation: ReconciliationObservationRow;
  discrepancies_raised: readonly DiscrepancyEventRow[];
}>;

export type RecordObservationDeps = Readonly<{
  db: ReconciliationDb;
  register: RegisterRead;
  discrepancyCodeTable: DiscrepancyCodeTable;
}>;

export async function recordObservation(
  deps: RecordObservationDeps,
  input: RecordObservationInput,
): Promise<ObservationResult> {
  const { db, register, discrepancyCodeTable } = deps;

  // reconciliation_observation_serial CHECK, mirrored at this layer: the
  // shared capture path (§ 3.5) normalises before this call; this function
  // asserts the value handed to it is already normalised rather than
  // silently re-normalising a different string into the row.
  if (normaliseSerial(input.serial_normalised) !== input.serial_normalised) {
    throw new SerialNotNormalisedError(
      `reconciliation_observation refusal: '${input.serial_normalised}' is not the output of ` +
        'normalise_serial() — serial goes through the shared capture path at the API layer before ' +
        'this call (gates-and-truth.md § 3.5, § 3.3; reconciliation_observation_serial CHECK).',
    );
  }

  const cycle = await db.findCycle(input.cycle_id);
  if (!cycle) {
    throw new CycleNotFoundError(`reconciliation refusal: no cycle '${input.cycle_id}' has been opened.`);
  }

  const existing = await db.findObservationByIdempotencyKey(input.idempotency_key);
  if (existing) {
    throw new ObservationConflictError(
      `reconciliation_observation refusal: idempotency_key '${input.idempotency_key}' already ` +
        `recorded as ${existing.observation_id} — an offline scan queue draining after a reconnect ` +
        'cannot double count (§ 3.3; reconciliation_observation_idempotency_uq).',
    );
  }

  const observation: ReconciliationObservationRow = {
    observation_id: randomUUID(),
    cycle_id: input.cycle_id,
    observation_kind: input.observation_kind,
    serial_normalised: input.serial_normalised,
    location_code: input.location_code,
    custodian_person_id: input.custodian_person_id ?? null,
    observed_at: input.observed_at,
    recorded_at: input.recorded_at ?? new Date(),
    idempotency_key: input.idempotency_key,
  };
  await db.insertObservation(observation);

  const discrepancies_raised = await deriveDiscrepanciesForObservation(
    db,
    register,
    discrepancyCodeTable,
    observation,
    input.custodian_checked ?? false,
  );

  return { observation, discrepancies_raised };
}

async function raiseDiscrepancy(
  db: ReconciliationDb,
  discrepancyCodeTable: DiscrepancyCodeTable,
  cycle_id: string,
  kind: DiscrepancyKindAlias,
  observation_id: string | null,
  asset_id: string | null,
  event_at: Date,
  recorded_at: Date = event_at,
): Promise<DiscrepancyEventRow> {
  const row: DiscrepancyEventRow = {
    discrepancy_event_id: randomUUID(),
    cycle_id,
    event_kind: 'raised',
    observation_id,
    asset_id,
    discrepancy_type_code: discrepancyCodeTable.codeFor(kind),
    resolves_discrepancy_event_id: null,
    resolved_by_movement_id: null,
    event_at,
    recorded_at,
  };
  await db.insertDiscrepancyEvent(row);
  return row;
}

/** § 3.2's four scan-derivable kinds. `not_found_where_register_says`
 * (Missing) cannot be derived from a single observation — a positive
 * sighting cannot itself report an absence — so it is computed at
 * computeAccuracy, over the whole cycle's coverage (§ CODE below; matches
 * the lld's own placement of the Missing rule beside computeAccuracy, not
 * beside recordObservation). `duplicate_asset_tag` is never raised here —
 * see the file header's "Deliberately NOT built here". */
async function deriveDiscrepanciesForObservation(
  db: ReconciliationDb,
  register: RegisterRead,
  discrepancyCodeTable: DiscrepancyCodeTable,
  observation: ReconciliationObservationRow,
  custodianChecked: boolean,
): Promise<readonly DiscrepancyEventRow[]> {
  const matches = await register.findBySerial(observation.serial_normalised);
  const raised: DiscrepancyEventRow[] = [];

  if (matches.length === 0) {
    raised.push(
      await raiseDiscrepancy(
        db,
        discrepancyCodeTable,
        observation.cycle_id,
        'unknown_asset_found_in_the_field',
        observation.observation_id,
        null,
        observation.observed_at,
        observation.recorded_at,
      ),
    );
    return raised;
  }

  if (matches.length > 1) {
    for (const match of matches) {
      raised.push(
        await raiseDiscrepancy(
          db,
          discrepancyCodeTable,
          observation.cycle_id,
          'duplicate_serial',
          observation.observation_id,
          match.asset_id,
          observation.observed_at,
          observation.recorded_at,
        ),
      );
    }
    return raised;
  }

  const [registerAsset] = matches;

  const locationMatches = register.matchesLocation?.(registerAsset, observation.location_code)
    ?? registerAsset.location_code === observation.location_code;
  if (observation.observation_kind === 'scan' && !locationMatches) {
    raised.push(
      await raiseDiscrepancy(
        db,
        discrepancyCodeTable,
        observation.cycle_id,
        'found_where_register_does_not_say',
        observation.observation_id,
        registerAsset.asset_id,
        observation.observed_at,
        observation.recorded_at,
      ),
    );
  }

  // A 'scan' observation's custodian_person_id, when present, is who the
  // scan found physically holding the asset — a mismatch is that value
  // disagreeing with the register's. A 'holder_dispute' observation asserts
  // the opposite: custodian_person_id names the person claiming "I do not
  // hold this" (H1) — the mismatch there is the register still naming
  // exactly that person, which is what the dispute contradicts. The two
  // kinds compare the same two facts in opposite directions.
  const custodianMismatch =
    (observation.custodian_person_id !== null || custodianChecked) &&
    (observation.observation_kind === 'scan'
      ? registerAsset.custodian_person_id !== observation.custodian_person_id
      : registerAsset.custodian_person_id === observation.custodian_person_id);

  if (custodianMismatch) {
    raised.push(
      await raiseDiscrepancy(
        db,
        discrepancyCodeTable,
        observation.cycle_id,
        'custodian_mismatch',
        observation.observation_id,
        registerAsset.asset_id,
        observation.observed_at,
        observation.recorded_at,
      ),
    );
  }

  return raised;
}

// ---------------------------------------------------------------------------
// computeAccuracy — "computeAccuracy(cycle_id): AccuracyResult ... matched
// over in-scope with the denominator stated explicitly and computed_at
// shown, recomputation appending a new accuracy_computed row" (§ 3.2-3.3).
// `throws CoverageFloorRefusedError` below the floor (gate 3.7 point 2).
// Raises `not_found_where_register_says` for every in-scope asset with no
// covering scan this cycle and no already-open Missing row for it (gate
// 3.7 point 4: "Missing is never closeable"; idempotent across
// recomputation via listDiscrepancyEventsForCycle).
// ---------------------------------------------------------------------------

export type ComputeAccuracyDeps = Readonly<{
  db: ReconciliationDb;
  register: RegisterRead;
  discrepancyCodeTable: DiscrepancyCodeTable;
  coveragePolicy: CoveragePolicy;
  raiseMissing?: boolean;
}>;

export type AccuracyResult = Readonly<{
  report: ReconciliationAccuracyReportRow;
  /** Never stored (§ CODE: "the ratio itself is never stored, computed at
   * read time from the two counts"); returned for the caller's immediate
   * use only. */
  coverage_percent: number;
  missing_discrepancies_raised: readonly DiscrepancyEventRow[];
}>;

export async function computeAccuracy(
  deps: ComputeAccuracyDeps,
  cycle_id: string,
  computed_at: Date = new Date(),
): Promise<AccuracyResult> {
  const { db, coveragePolicy } = deps;
  const counts = await summariseCycle(deps, cycle_id, computed_at, deps.raiseMissing ?? true);
  const { matched_count, in_scope_count, covered_count, missing_discrepancies_raised } = counts;
  const coverage_percent = in_scope_count === 0 ? 0 : covered_count / in_scope_count * 100;
  const minimum = coveragePolicy.minimumCoveragePercent();
  if (!Number.isFinite(minimum) || minimum < 0 || minimum > 100 || coverage_percent < minimum) {
    throw new CoverageFloorRefusedError(`reconciliation refusal: cycle '${cycle_id}' coverage ${coverage_percent.toFixed(2)}% is below a valid published floor (${minimum}).`);
  }
  const report: ReconciliationAccuracyReportRow = { report_id: randomUUID(), cycle_id, matched_count, in_scope_count, computed_at };
  await db.insertAccuracyReport(report);
  return { report, coverage_percent, missing_discrepancies_raised };
}

/** Raw observations/counts remain readable without a publication policy. Missing is raised only by an explicit completed walk. */
export async function summariseCycle(
  deps: Omit<ComputeAccuracyDeps, 'coveragePolicy'>,
  cycle_id: string,
  computed_at: Date = new Date(),
  raiseMissing = false,
): Promise<Readonly<{ matched_count: number; in_scope_count: number; covered_count: number;
  missing_discrepancies_raised: readonly DiscrepancyEventRow[] }>> {
  const { db, register, discrepancyCodeTable } = deps;

  const cycle = await db.findCycle(cycle_id);
  if (!cycle) {
    throw new CycleNotFoundError(`reconciliation refusal: no cycle '${cycle_id}' has been opened.`);
  }

  const inScopeAssets = await register.findInScopeAssets(cycle.scope);
  const observations = await db.listObservationsForCycle(cycle_id);
  const existingDiscrepancies = await db.listDiscrepancyEventsForCycle(cycle_id);
  const inScopeIds = new Set(inScopeAssets.map(asset => asset.asset_id));

  // asset_id -> observation ids resolved to it via a 'scan' observation this
  // cycle. A holder_dispute is a claim, not a sighting (H1), so it never
  // counts toward coverage or a match.
  const coveredAssetIds = new Set<string>();
  for (const observation of observations) {
    if (observation.observation_kind !== 'scan') {
      continue;
    }
    const matches = await register.findBySerial(observation.serial_normalised);
    if (matches.length === 1 && inScopeIds.has(matches[0]!.asset_id)) coveredAssetIds.add(matches[0]!.asset_id);
  }

  // asset_id -> whether an unresolved 'raised' discrepancy names it, this
  // cycle. A resolved row's asset_id no longer counts (§ 3.3: resolution
  // clears the exception, register truth unaffected either way).
  const resolvedEventIds = new Set(
    existingDiscrepancies
      .filter((event): boolean => event.event_kind === 'resolved' && event.resolves_discrepancy_event_id !== null)
      .map((event): string => event.resolves_discrepancy_event_id as string),
  );
  const openDiscrepancyAssetIds = new Set<string>();
  for (const event of existingDiscrepancies) {
    if (event.event_kind !== 'raised' || resolvedEventIds.has(event.discrepancy_event_id)) {
      continue;
    }
    if (event.asset_id !== null) {
      openDiscrepancyAssetIds.add(event.asset_id);
    }
  }

  const missing_discrepancies_raised: DiscrepancyEventRow[] = [];
  let matched_count = 0;
  const in_scope_count = inScopeAssets.length;

  for (const asset of inScopeAssets) {
    const covered = coveredAssetIds.has(asset.asset_id);
    const hasOpenDiscrepancy = openDiscrepancyAssetIds.has(asset.asset_id);
    if (covered && !hasOpenDiscrepancy) {
      matched_count += 1;
    }
    if (raiseMissing && !covered && !openDiscrepancyAssetIds.has(asset.asset_id)) {
      missing_discrepancies_raised.push(
        await raiseDiscrepancy(
          db,
          discrepancyCodeTable,
          cycle_id,
          'not_found_where_register_says',
          null,
          asset.asset_id,
          computed_at,
        ),
      );
    }
  }

  // Coverage: the share of the in-scope population actually looked at this
  // cycle, matched or not — never stored, gates publication only (§ 3.6:
  // "the coverage floor gates publication"). in_scope_count of 0 renders as
  // 0% covered, never 100% — "no number is better than a flattering one"
  // (gate 3.7 point 2) extends to the vacuous case.
  return { matched_count, in_scope_count, covered_count: coveredAssetIds.size, missing_discrepancies_raised };
}

// ---------------------------------------------------------------------------
// accuracyPercent — the one place the ratio is formed. C25.md § CODE: "the
// ratio itself is never stored, computed at read time from the two counts,
// so no rounding convention is minted here" — so this returns the raw
// quotient, unrounded. in_scope_count of 0 is 0, never 100: gate 3.7 point 2
// ("no number is better than a flattering one") extends to the vacuous case,
// exactly as computeAccuracy already treats coverage.
// ---------------------------------------------------------------------------

export function accuracyPercent(matched_count: number, in_scope_count: number): number {
  return in_scope_count === 0 ? 0 : (matched_count / in_scope_count) * 100;
}

// ---------------------------------------------------------------------------
// getAccuracyReport — a READ of the latest stored report for a cycle. It
// writes nothing: computeAccuracy is the writer (it appends the report row
// and raises Missing discrepancies), and it is reached only through the
// close-cycle POST. S7 and S21 read this. `throws CycleNotFoundError` for an
// unknown cycle, `throws AccuracyNotComputedError` for a known cycle with no
// report row yet — never 0 for "not computed".
// ---------------------------------------------------------------------------

export type AccuracyReport = Readonly<{
  report: ReconciliationAccuracyReportRow;
  /** Formed at read time by accuracyPercent(); never stored. */
  accuracy_percent: number;
}>;

export async function getAccuracyReport(db: ReconciliationDb, cycle_id: string): Promise<AccuracyReport> {
  const cycle = await db.findCycle(cycle_id);
  if (!cycle) {
    throw new CycleNotFoundError(`reconciliation refusal: no cycle '${cycle_id}' has been opened.`);
  }
  const report = await db.findLatestAccuracyReportForCycle(cycle_id);
  if (!report) {
    throw new AccuracyNotComputedError(
      `reconciliation refusal: cycle '${cycle_id}' has no accuracy report yet — nothing has been computed, ` +
        'and "not computed" is not 0 (gates-and-truth.md § 3.7 point 2).',
    );
  }
  return { report, accuracy_percent: accuracyPercent(report.matched_count, report.in_scope_count) };
}

// ---------------------------------------------------------------------------
// getVerifiedFleetCount — N47: "the count produced by the most recent
// completed cycle" (§ 3.2). Resolved as a read, not a policy dial: this
// table's own in_scope_count on the most recently computed report of a
// closed cycle, "no separate field" (C25.md § CODE). `throws
// FleetCountUnavailableError` before the first cycle completes — there is
// no interim number to publish (gate 3.7 point 3).
// ---------------------------------------------------------------------------

export type VerifiedFleetCount = Readonly<{
  cycle_id: string;
  fleet_count: number;
  computed_at: Date;
}>;

export async function getVerifiedFleetCount(db: ReconciliationDb): Promise<VerifiedFleetCount> {
  const latest = await db.findLatestCompletedCycleReport();
  if (!latest) {
    throw new FleetCountUnavailableError(
      'NEEDS_LIVE_WIRE: verified fleet count (N47) is unavailable — no reconciliation cycle has ' +
        'completed yet. The "527 laptops" figure is unproven; nothing in this contract may quote it ' +
        'or any other number as fact until a cycle closes and computes (gates-and-truth.md § 3.1, ' +
        '§ 3.2, gate 3.7 point 3).',
    );
  }
  return {
    cycle_id: latest.cycle_id,
    fleet_count: latest.in_scope_count,
    computed_at: latest.computed_at,
  };
}
