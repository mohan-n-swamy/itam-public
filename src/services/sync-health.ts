// sync-health: the run-record and breaker half of C5 — append-only sync_run rows,
// append-only breaker_transition rows, and the read-only health projection with
// red-from-birth. A thermometer, not a thermostat (watchers.md § 2.1: it "does not
// own the syncs", "does not own the breakers either").
//
// Sources:
//   specs/001-itam-phase1/components/C5.md § CODE (recordSyncRun / getFeedHealth /
//     retrySource / snoozeAlert contracts, breaker_transition rules, the verbatim
//     OverrideRefusedError list)
//   specs/001-itam-phase1/design/services/watchers.md § 2 (2.1 ownership, 2.2 read
//     contract and the NEEDS_LIVE_WIRE source inventory / max-age thresholds,
//     2.3 write contract and projection, 2.6 failure modes, 2.7 the gate)
//   migrations/M04-spine.up.sql (sync_state, the C4a applied shape this cluster
//     grows from) and migrations/M02-code-table-seed.up.sql (code_alias(vocabulary,
//     code, alias, active) — the mutable-alias doctrine; note it seeds NO sync_outcome
//     or breaker_state vocabulary yet, so the integer values are a live-wire seam)
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE rather than minted:
//   - the registered-source / entity R inventory (C5.md: "the registered-source /
//     entity R table shape is still open"; watchers.md § 2.2: "The source inventory
//     is NEEDS_LIVE_WIRE")
//   - per-source maximum-age threshold values (C5.md: "Per-source maximum-age
//     threshold values are NEEDS_LIVE_WIRE")
//   - the alert-snooze store and breaker-open alert route (watchers.md § 2.6:
//     "Recipient and channel are NEEDS_LIVE_WIRE"; no source decides a snooze table)
//
// There is no editable is_healthy field and no manual green button anywhere in this
// module (watchers.md § 2.3); health is always recomputed from the append-only rows.

import { randomUUID } from 'node:crypto';

/** watchers.md § 2.7 / C5.md refusals, verbatim in effect. */
export class OverrideRefusedError extends Error {}

/** C5.md C5a: "uniqueness on idempotency keys" over an append-only sync_run. */
export class SyncRunConflictError extends Error {}

/** C5.md breaker_transition: "Published breaker state must not diverge from the
 * owning integration; stale mirrors publish red." */
export class BreakerMirrorDivergenceError extends Error {}

// ---------------------------------------------------------------------------
// Code tables — integer codes with mutable aliases (C5.md: "outcome code,
// breaker_state_code and breaker_reason_code are integer codes with mutable
// aliases"; M02's code_alias(vocabulary, code, alias, active) is that doctrine).
// M02 seeds no sync_outcome / breaker_state / breaker_reason vocabulary — the
// integers are decided by the C5a seed, not here. The mapping is therefore an
// injected seam with a live-wire default, exactly like
// needsLiveWirehrmsFeedFetcher in hrms-sync.ts.
// ---------------------------------------------------------------------------

export type SyncVocabulary = 'sync_outcome' | 'breaker_state' | 'breaker_reason';

export type SyncCodeTable = Readonly<{
  codeFor(vocabulary: SyncVocabulary, alias: string): number;
  aliasFor(vocabulary: SyncVocabulary, code: number): string;
}>;

/** The default code table: it names the NEEDS_LIVE_WIRE rather than guessing
 * integers no source has decided. C5a's code_alias seed replaces this seam. */
export function needsLiveWireSyncCodeTable(): SyncCodeTable {
  const refuse = (vocabulary: SyncVocabulary): never => {
    throw new Error(
      `NEEDS_LIVE_WIRE: code_alias integers for vocabulary '${vocabulary}' are not seeded by any ` +
        'applied migration — the C5a schema component owns that seed (M02 seeds no sync_outcome, ' +
        'breaker_state or breaker_reason rows). See C5.md § CODE, "integer codes with mutable aliases".',
    );
  };
  return {
    codeFor: (vocabulary: SyncVocabulary, _alias: string): number => refuse(vocabulary),
    aliasFor: (vocabulary: SyncVocabulary, _code: number): string => refuse(vocabulary),
  };
}

/** The alias spellings this module reasons over. The integers behind them are the
 * code table's business; the aliases are mutable per M02's doctrine, so the
 * projection compares against these contract words only via aliasFor. */
export type SyncOutcomeAlias = 'success' | 'failure';
export type BreakerStateAlias = 'closed' | 'open';

// ---------------------------------------------------------------------------
// Rows and the narrow injected db surface — mirrors the sync_run / breaker_transition
// shapes C5.md enumerates field for field. Instants are UTC timestamptz.
// ---------------------------------------------------------------------------

export type SyncRunRow = Readonly<{
  sync_run_id: string;
  source_code: string;
  started_at: Date;
  finished_at: Date;
  outcome_code: number;
  rows_seen: number;
  breaker_verdict_code: number | null;
  error_code: number | null;
  idempotency_key: string;
}>;

export type BreakerTransitionRow = Readonly<{
  breaker_transition_id: string;
  source_code: string;
  /** C5.md: "Every publish carries the source run id." */
  sync_run_id: string;
  breaker_state_code: number;
  breaker_reason_code: number | null;
  transitioned_at: Date;
}>;

export type SyncHealthDb = Readonly<{
  /** Append-only. Production backs this with an INSERT plus the C5a unique index
   * on idempotency_key; the conflict refusal itself is decided here. */
  insertSyncRun(row: SyncRunRow): Promise<void>;
  insertBreakerTransition(row: BreakerTransitionRow): Promise<void>;
  /** All runs for one source, ascending by started_at. */
  listSyncRuns(source_code: string): Promise<readonly SyncRunRow[]>;
  /** All transitions for one source, ascending by transitioned_at. */
  listBreakerTransitions(source_code: string): Promise<readonly BreakerTransitionRow[]>;
  findSyncRun(sync_run_id: string): Promise<SyncRunRow | null>;
  findSyncRunByIdempotencyKey(idempotency_key: string): Promise<SyncRunRow | null>;
}>;

// ---------------------------------------------------------------------------
// The override refusals — C5.md's verbatim list, as one explicit guard surface.
// There is no code path in this module that could honour any of these; the guard
// exists so callers have a named, contract-worded refusal instead of silence.
// ---------------------------------------------------------------------------

export type OverrideKind =
  | 'acknowledge_red_green'
  | 'admin_write_last_ok_at'
  | 'editable_is_healthy'
  | 'manual_green_button'
  | 'healthy_from_absent_evidence'
  | 'mdm_sync_registration'
  | 'staleness_limit_on_s15'
  | 'in_product_deadman';

const OVERRIDE_WORDING: Readonly<Record<OverrideKind, string>> = {
  acknowledge_red_green: 'No acknowledge turns red green.',
  admin_write_last_ok_at: 'No admin write fabricates last_ok_at.',
  editable_is_healthy: 'No editable is_healthy field.',
  manual_green_button: 'No manual green button.',
  healthy_from_absent_evidence: 'No source with absent evidence reports healthy.',
  mdm_sync_registration:
    'No mdm-sync source is registered unless a later verified Bitdefender or Scrut reader exists.',
  staleness_limit_on_s15: 'No staleness limit is edited on S15; S15 mirrors R read-only.',
  in_product_deadman: 'No in-product deadman replaces the external deadman.',
};

/** C5.md refusals block: "throws OverrideRefusedError" for every listed override. */
export function assertNoOverride(kind: OverrideKind): never {
  throw new OverrideRefusedError(`sync-health override refused: ${OVERRIDE_WORDING[kind]}`);
}

// ---------------------------------------------------------------------------
// recordSyncRun — C5.md: "Insert one append-only sync_run row per attempt",
// carrying "source_code, started_at, finished_at, outcome code, rows seen, breaker
// verdict, error code, and idempotency key".
// ---------------------------------------------------------------------------

export type RecordSyncRunInput = Readonly<{
  source_code: string;
  outcome: SyncOutcomeAlias;
  /** The owning integration's verdict for this attempt, published here unchanged —
   * watchers.md § 2.1: the breakers "live in the existing voc-control-tower client
   * and are inherited unchanged. This service reads and publishes their state."
   * Null when the source's client publishes no breaker. */
  breaker_verdict: BreakerStateAlias | null;
  idempotency_key: string;
  started_at: Date;
  finished_at: Date;
  rows_seen: number;
  /** Integer code from the failing job; null on success. The alias vocabulary is
   * the C5a seed's, not invented here. */
  error_code: number | null;
}>;

/** One append-only sync_run row per attempt. Callers must run this inside the
 * run's own transaction (C5.md: "Called by every registered job inside its own run
 * transaction") and only after the run's own assertions passed for a success row —
 * "A success stamp is written only after the run's own assertions pass"; this
 * function cannot verify that, the caller's ordering is the contract. */
export async function recordSyncRun(
  db: SyncHealthDb,
  codes: SyncCodeTable,
  input: RecordSyncRunInput,
): Promise<SyncRunRow> {
  if (input.source_code === 'mdm-sync' || input.source_code.startsWith('mdm-sync.')) {
    // C5.md: "No mdm-sync source is registered" / watchers.md § 2.2: the mdm-sync
    // entry is contradicted by PRD open question 11; C2 records no MDM.
    assertNoOverride('mdm_sync_registration');
  }
  if (input.idempotency_key.length === 0) {
    throw new SyncRunConflictError(
      'sync_run refusal: idempotency_key is required — sync_run is append-only with ' +
        'uniqueness on idempotency keys (C5.md § C5a)',
    );
  }
  const existing = await db.findSyncRunByIdempotencyKey(input.idempotency_key);
  if (existing) {
    throw new SyncRunConflictError(
      `sync_run refusal: idempotency_key '${input.idempotency_key}' already recorded as ` +
        `${existing.sync_run_id} — sync_run is append-only, an attempt is never re-written ` +
        '(C5.md § C5a, "uniqueness on idempotency keys")',
    );
  }

  const row: SyncRunRow = {
    sync_run_id: randomUUID(),
    source_code: input.source_code,
    started_at: input.started_at,
    finished_at: input.finished_at,
    outcome_code: codes.codeFor('sync_outcome', input.outcome),
    rows_seen: input.rows_seen,
    breaker_verdict_code:
      input.breaker_verdict === null ? null : codes.codeFor('breaker_state', input.breaker_verdict),
    error_code: input.error_code,
    idempotency_key: input.idempotency_key,
  };
  await db.insertSyncRun(row);
  return row;
}

// ---------------------------------------------------------------------------
// recordBreakerTransition — C5.md: "Append-only rows record breaker state
// transitions", "Every publish carries the source run id", "Breaker state is
// mirrored from the owning integration; sync-health does not own breakers."
// ---------------------------------------------------------------------------

export type RecordBreakerTransitionInput = Readonly<{
  source_code: string;
  sync_run_id: string;
  breaker_state: BreakerStateAlias;
  breaker_reason_code: number | null;
}>;

/** Publishes one mirrored transition. The run id must resolve to a recorded
 * sync_run of the same source — a publish whose run id cannot be traced back is a
 * diverging mirror, and "Published breaker state must not diverge from the owning
 * integration" (C5.md), so it is refused at write time rather than silently
 * mirrored. */
export async function recordBreakerTransition(
  db: SyncHealthDb,
  codes: SyncCodeTable,
  input: RecordBreakerTransitionInput,
  now: Date = new Date(),
): Promise<BreakerTransitionRow> {
  if (input.sync_run_id.length === 0) {
    throw new BreakerMirrorDivergenceError(
      'breaker_transition refusal: every publish carries the source run id (C5.md)',
    );
  }
  const run = await db.findSyncRun(input.sync_run_id);
  if (!run || run.source_code !== input.source_code) {
    throw new BreakerMirrorDivergenceError(
      `breaker_transition refusal: sync_run_id '${input.sync_run_id}' does not resolve to a ` +
        `recorded run of '${input.source_code}' — published breaker state must not diverge ` +
        'from the owning integration (C5.md)',
    );
  }

  const row: BreakerTransitionRow = {
    breaker_transition_id: randomUUID(),
    source_code: input.source_code,
    sync_run_id: input.sync_run_id,
    breaker_state_code: codes.codeFor('breaker_state', input.breaker_state),
    breaker_reason_code: input.breaker_reason_code,
    transitioned_at: now,
  };
  await db.insertBreakerTransition(row);
  return row;
}

// ---------------------------------------------------------------------------
// getFeedHealth — watchers.md § 2.1: the answer to "is this feed current and is
// its breaker closed". C5.md: "Current health is a projection over sync_run plus
// breaker_transition." Nothing is stored; every call recomputes.
// ---------------------------------------------------------------------------

export type FeedHealth = Readonly<{
  source_code: string;
  health: 'red' | 'green';
  /** Why the verdict is what it is, in the contract's own words. */
  health_reason: string;
  /** "last_ok_at is measured from the last good run, never the last attempt."
   * Null when no run has ever succeeded. */
  last_ok_at: Date | null;
  last_attempt_at: Date | null;
  breaker_state_code: number | null;
  /** The instant the currently-open breaker opened; null while closed (the
   * closing transition supersedes it — current state is the newest row). */
  breaker_opened_at: Date | null;
  breaker_reason_code: number | null;
  consecutive_failures: number;
  /** Seconds since the last good run; null when there has never been one —
   * "No stamp means stale, never unknown treated as fine" (watchers.md § 2.7). */
  staleness_seconds: number | null;
  /** lld-ui.md § S23 adds last_error_code to the surfaced fields; it is the most
   * recent failed run's code, null when no run has failed. */
  last_error_code: number | null;
}>;

/** The per-source maximum-age policy table owned by sync-health / entity R and
 * written on S23 (watchers.md § 2.2, admin-config.md § 1). Injected, never
 * defaulted — the values are decided by the C5a-era policy seed, not here. */
export type StalenessPolicy = Readonly<{
  maxAgeSecondsFor(source_code: string): number | null;
}>;

/** The live-wire default: names the undecided policy rather than inventing the
 * S8 mock's sample "3 days", which watchers.md § 2.2 explicitly bars from
 * becoming policy ("proposals from a mock, not from any locked source"). */
export function needsLiveWireStalenessPolicy(): StalenessPolicy {
  return {
    maxAgeSecondsFor(_source_code: string): number {
      throw new Error(
        'NEEDS_LIVE_WIRE: per-source maximum-age threshold values — owned by sync-health / ' +
          'entity R, written on S23, seeded as a numbered migration. The S8 mock\'s "3 days" is ' +
          'sample data, not policy (watchers.md § 2.2).',
      );
    },
  };
}

export type GetFeedHealthDeps = Readonly<{
  db: SyncHealthDb;
  codes: SyncCodeTable;
  /** Optional only because the values are NEEDS_LIVE_WIRE; when absent no
   * staleness threshold is invented and staleness_seconds is still published. */
  policy?: StalenessPolicy;
}>;

/** The projection. Red, never unknown-green, on every condition the contract
 * decides: a source with no run rows ("A registered source with no run rows is red
 * from registration"), no successful run ever, an open breaker ("Current breaker
 * state is the newest breaker_transition per source"), a mirror whose run id no
 * longer traces to a recorded run ("stale mirrors publish red, never as
 * last-known-green"), and — when the policy table is injected — a feed older than
 * its maximum age. Green only "because a run succeeded and said so"
 * (watchers.md § 2.3). */
export async function getFeedHealth(
  deps: GetFeedHealthDeps,
  source_code: string,
  now: Date = new Date(),
): Promise<FeedHealth> {
  const runs = await deps.db.listSyncRuns(source_code);
  const transitions = await deps.db.listBreakerTransitions(source_code);

  // Newest transition per source is the current state (C5.md breaker_transition).
  const newestTransition = transitions.length > 0 ? transitions[transitions.length - 1] : undefined;
  const breakerOpen =
    newestTransition !== undefined &&
    deps.codes.aliasFor('breaker_state', newestTransition.breaker_state_code) === 'open';

  // A mirror whose run id does not trace back to this source's recorded runs is a
  // diverged mirror and publishes red (C5.md; watchers.md § 2.6's "a mirror stuck
  // on a last-known green ... is worse than no gate").
  let mirrorDiverged = false;
  if (newestTransition !== undefined) {
    const mirrorsRun = await deps.db.findSyncRun(newestTransition.sync_run_id);
    mirrorDiverged = mirrorsRun === null || mirrorsRun.source_code !== source_code;
  }

  // last_ok_at from the last good run, never the last attempt (C5.md).
  const lastOkRun = [...runs]
    .reverse()
    .find((run: SyncRunRow): boolean => deps.codes.aliasFor('sync_outcome', run.outcome_code) === 'success');
  const lastOkAt = lastOkRun?.finished_at ?? null;

  // Consecutive failures: failures counted back from the newest attempt until the
  // last success (watchers.md § 2.2 read contract).
  let consecutiveFailures = 0;
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    if (deps.codes.aliasFor('sync_outcome', runs[i].outcome_code) !== 'failure') {
      break;
    }
    consecutiveFailures += 1;
  }

  const lastAttemptAt = runs.length > 0 ? runs[runs.length - 1].finished_at : null;
  const lastFailureRun = [...runs]
    .reverse()
    .find((run: SyncRunRow): boolean => deps.codes.aliasFor('sync_outcome', run.outcome_code) === 'failure');

  const stalenessSeconds =
    lastOkAt === null ? null : Math.floor((now.getTime() - lastOkAt.getTime()) / 1000);

  const base = {
    source_code,
    last_ok_at: lastOkAt,
    last_attempt_at: lastAttemptAt,
    breaker_state_code: newestTransition?.breaker_state_code ?? null,
    breaker_opened_at: breakerOpen ? newestTransition.transitioned_at : null,
    breaker_reason_code: breakerOpen ? newestTransition.breaker_reason_code : null,
    consecutive_failures: consecutiveFailures,
    staleness_seconds: stalenessSeconds,
    last_error_code: lastFailureRun?.error_code ?? null,
  };

  // The gate, in the contract's order: absence first ("It refuses to report
  // healthy on the absence of evidence"), then breaker, then staleness.
  if (runs.length === 0) {
    return {
      ...base,
      health: 'red',
      health_reason: 'red from registration: a registered source with no run rows is red',
    };
  }
  if (lastOkAt === null) {
    return {
      ...base,
      health: 'red',
      health_reason: 'no stamp means stale, never unknown treated as fine — no run has succeeded',
    };
  }
  if (mirrorDiverged) {
    return {
      ...base,
      health: 'red',
      health_reason:
        'mirror older than or diverged from the owning integration publishes red, never last-known-green',
    };
  }
  if (breakerOpen) {
    return { ...base, health: 'red', health_reason: 'breaker open — the owning integration tripped it' };
  }
  const maxAgeSeconds = deps.policy?.maxAgeSecondsFor(source_code) ?? null;
  if (maxAgeSeconds !== null && stalenessSeconds !== null && stalenessSeconds > maxAgeSeconds) {
    return {
      ...base,
      health: 'red',
      health_reason: 'mirror older than the owning integration maximum age publishes red, never as last-known-green',
    };
  }
  return {
    ...base,
    health: 'green',
    health_reason: 'a run succeeded and said so — last good run within maximum age, breaker closed',
  };
}

// ---------------------------------------------------------------------------
// retrySource — watchers.md § 2.3: "A human can trigger a retry, which is a new
// run and therefore a new row, and can never mark a red source green." The sync
// itself belongs to each job ("It does not own the syncs"), so the trigger is
// injected; this function writes no health state of any kind.
// ---------------------------------------------------------------------------

export type RetrySourceDeps = Readonly<{
  /** The owning job's run. It must call recordSyncRun itself — the new sync_run
   * row is the retry's only trace. */
  triggerRun(source_code: string, actor: string): Promise<void>;
}>;

export async function retrySource(
  deps: RetrySourceDeps,
  input: Readonly<{ source_code: string; actor: string }>,
): Promise<void> {
  if (input.actor.length === 0) {
    throw new OverrideRefusedError(
      'sync-health retry refused: a retry is triggered by a named human actor — retrySource(source_code, actor)',
    );
  }
  await deps.triggerRun(input.source_code, input.actor);
}

// ---------------------------------------------------------------------------
// snoozeAlert — watchers.md § 2.7: "A human can retry, snooze the alerting with a
// reason and a return date ... Snoozing the alert does not turn the source green,
// and it does not lift the reminder engine's suppression gate in 1.7." No source
// decides the snooze store or the alert route, so after validating the decided
// args this refuses on live wire rather than minting a table.
// ---------------------------------------------------------------------------

export type SnoozeAlertInput = Readonly<{
  source_code: string;
  actor: string;
  reason_code: string;
  until: Date;
}>;

export function snoozeAlert(input: SnoozeAlertInput): void {
  if (input.actor.length === 0 || input.reason_code.length === 0 || !input.until) {
    throw new OverrideRefusedError(
      'sync-health snooze refused: a snooze requires actor, reason_code and until date',
    );
  }
  throw new Error(
    'NEEDS_LIVE_WIRE: the alert-snooze store and the breaker-open alert route — no source ' +
      'decides the snooze table shape or the Slack recipient/channel (watchers.md § 2.6: ' +
      '"Recipient and channel are NEEDS_LIVE_WIRE"). Snoozing the alert would not turn the ' +
      'source green and would not lift reminder-engine suppression in any case (§ 2.7).',
  );
}
