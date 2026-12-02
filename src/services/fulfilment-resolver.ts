// C19 fulfilment-resolver — the ten-rung ladder. Owns nothing: it evaluates and
// returns a verdict, which request-workflow records against the request in its
// own transaction (the-door.md § 2, "writes no entity attribute, reserves
// nothing"). Every read below is a sibling's — triage, warranty, catalog,
// asset-registry, work-profile, service-history, connection-service — through
// narrow injected interfaces, house pattern from src/shared/job-runner.ts.
//
// Sources:
//   specs/001-itam-phase1/components/C19.md (signatures, the ten-rung table,
//     the three-valued Outcome, the carried markers N37/N73/N74)
//   specs/001-itam-phase1/design/services/the-door.md § 2 (`fulfilment-resolver`)
//   specs/001-itam-phase1/lld-services.md § `fulfilment-resolver`
//     (`resolveFulfilment`, `assertRungNineReachable`, verbatim types)
//   specs/001-itam-phase1/FULFILMENT-LADDER.md (the ten rungs, in order)
//   migrations/M07-the-door.up.sql (catalog_sku_upgradeability — upgradeability
//     on G is applied schema, so rung 2 is evaluable, not a standing NEEDS_LIVE_WIRE)
//
// The three-valued outcome is load-bearing (C19.md, lld-services.md): `refused`
// is a fact about the world, `unevaluable` is a fact about missing data, and the
// contract names their collapse as the failure mode that costs a laptop instead
// of a RAM stick. This module never maps `unevaluable` onto `refused`.
//
// Two carried NEEDS_LIVE_WIREs throw when the ladder actually reaches them,
// cited by marker, rather than returning a soft `unevaluable`:
//   - N73 — rung 7's rental comparison window ("the expected period" is stated
//     nowhere; a rental option exists but nothing states the horizon to compare
//     it against purchase cost)
//   - N74 — rung 5's disruption test (a human judgement — a policy dial on S15
//     or an IT decision the screen asks for, never a hidden constant)
// Rung 3's replacement-SKU price (N37) is not this module's own throw: an
// unpriced SKU propagates the catalog dependency's own unresolved-price
// refusal unchanged (the-door.md / lld-services.md `getSkuDetail`: "the
// component stops rather than shipping a value"), never a guess.
//
// Rung 6 (loaner): the five closed trigger codes (10/20/30/40/50 — EOL, Died,
// New joiner, Role change, Outgrown) are every one of them a permanent need
// (FULFILMENT-LADDER.md: "The need is temporary: cover during repair, a short
// project, a trial" is what rung 6 requires to apply, and none of the five
// named triggers describes one — a loaner extension has no request type of
// its own, N102, README § 4). Rung 6 therefore refuses on trigger_code alone
// for every request this ladder ever sees. The loaner-pool gap (G1 —
// design/services/README.md § 3: "loaner-pool ... Fully open, unchanged. No
// contract exists in any file ... What remains unowned is the offer itself at
// S3") only bites if a future temporary trigger reaches this rung and the pool
// must be read to decide; that branch throws the named gap rather than
// guessing at an unowned pool, and is unreachable against today's closed
// trigger set.

import type { Money } from '../shared/money.js';

// ---------------------------------------------------------------------------
// Verbatim types — lld-services.md § `fulfilment-resolver`.
// ---------------------------------------------------------------------------

export type RungCode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type Outcome = 'passed' | 'refused' | 'unevaluable';

export type RungOutcome = Readonly<{
  rung: RungCode;
  outcome: Outcome;
  reason_code: string;
  reason_detail: string;
}>;

export type FulfilmentVerdict = Readonly<{
  selected_rung: RungCode | null;
  rungs: readonly RungOutcome[];
}>;

/** lld-services.md § `fulfilment-resolver` — `diagnosis?` is the only field on
 * the query itself (rung 0's read); everything else is a sibling's read
 * behind FulfilmentResolverDeps. */
export type FulfilmentQuery = Readonly<{
  request_id: string;
  requester_person_id: string | null;
  sku_code: number;
  office_city: string | null;
  /** R24 provisional subject: coverage/repair have no person truth until reconciliation. */
  beneficiary_unreconciled?: boolean;
  diagnosis?: Diagnosis;
  trigger_code: 10 | 20 | 30 | 40 | 50;
}>;

/** Rung 0's input, per FULFILMENT-LADDER.md row 0: "Diagnosis shows a genuine
 * hardware constraint" is the sole refusal predicate this rung reads. */
export type Diagnosis = Readonly<{
  hardware_constraint_shown: boolean;
}>;

// ---------------------------------------------------------------------------
// Refusals.
// ---------------------------------------------------------------------------

/** the-door.md § 2 "The gate" / lld-services.md `assertRungNineReachable`. */
export class RungNineGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RungNineGuardError';
  }
}

/** A fact nobody decides yet. Thrown with the marker cited, never defaulted —
 * AGENTS.md / the pack's own NEEDS_LIVE_WIRE doctrine. */
export class NeedsLiveWireError extends Error {
  constructor(readonly marker: string, detail: string) {
    super(`NEEDS_LIVE_WIRE: ${marker} — ${detail}`);
    this.name = 'NeedsLiveWireError';
  }
}

// ---------------------------------------------------------------------------
// The reads. Row shapes mirror applied migrations where the corresponding
// table exists (M06 coverage/service_event/known_issue, M07 catalog_sku_*,
// M09 work_profile_row/connection); each method is named for the fact it
// answers, not the query behind it — the join lives in the injected
// implementation, never here (house pattern, sync-health.ts/asset-registry.ts).
// ---------------------------------------------------------------------------

/** Rung 1 — `warranty` coverage clocks on the requester's currently held
 * asset (migrations/M06-facts-and-dials.up.sql itam.coverage /
 * itam.warranty_check: coverage_until, verdict_code). Null when the requester
 * holds no asset this rung can read against — rung 1 is then `unevaluable`,
 * never a quiet pass or a quiet refusal. */
export type CurrentAssetCoverage = Readonly<{
  asset_id: string;
  in_coverage_today: boolean;
  /** verdict_code's "unknown is a DISTINCT code from not-covered" (C12.md /
   * migrations/M06 comment) — an unknown verdict is data absence, not a fact
   * that the fault is uncovered. */
  fault_covered: boolean | 'unknown';
}>;

/** Rung 2 — migrations/M07-the-door.up.sql itam.catalog_sku_upgradeability,
 * the effective-dated row for this sku_code as of today. Null when no row is
 * effective (the honest empty state the migration's own header names:
 * "Sysadmin configuration ... Empty is the honest state") — rung 2 is then
 * `unevaluable`, exactly the failure mode the contract names by name. */
export type Upgradeability = Readonly<{
  memory_upgradeable: boolean | null;
  max_memory_gb: number | null;
  storage_upgradeable: boolean | null;
  max_storage_gb: number | null;
}>;

/** Rung 3 — `service-history` repair cost on the requester's currently held
 * asset (migrations/M06-facts-and-dials.up.sql itam.service_event.cost_paise —
 * "cost is well under the replacement SKU's price today", FULFILMENT-LADDER.md
 * row 3). `repair_cost_paise` null means a repair is on record with no cost
 * captured — rung 3 is then `unevaluable`, never compared to a guess. */
export type RepairHistory = Readonly<{
  asset_id: string;
  repair_cost_paise: bigint | null;
}>;

/** Rung 4 — `asset-registry`, city-scoped (the-door.md § 2: "nothing outside
 * it counts"). One row per candidate unit already wiped, inspected and
 * available in office_city. */
export type StockCandidate = Readonly<{
  asset_id: string;
}>;

/** Rung 5 — `asset-registry` holdings vs `work-profile` band
 * (migrations/M09-satellites.up.sql itam.work_profile_row.work_profile_code).
 * `holder_active` distinguishes an in-use holder (the disruption case) from a
 * leaver's recoverable device. */
export type ReallocationCandidate = Readonly<{
  asset_id: string;
  holder_person_id: string;
  holder_active: boolean;
}>;

/** Rung 7 — `connection-service` + `warranty` contract terms
 * (migrations/M09-satellites.up.sql itam.connection: monthly_cost_paise). */
export type RentalOption = Readonly<{
  connection_id: string;
  monthly_cost_paise: bigint;
}>;

/** Rung 8 — `catalog` refurbished/ex-lease availability and warranty terms. */
export type RefurbishedOption = Readonly<{
  asset_id: string;
  warranty_terms_acceptable: boolean;
}>;

export type FulfilmentResolverDeps = Readonly<{
  getDiagnosis?(request_id: string): Promise<Diagnosis | null>;
  getCurrentAssetCoverage(requester_person_id: string): Promise<CurrentAssetCoverage | null>;
  getUpgradeability(sku_code: number): Promise<Upgradeability | null>;
  getRepairHistory(requester_person_id: string): Promise<RepairHistory | null>;
  /** Rung 3's 50%-of-replacement-value test (R19, CLOSED). Reads the
   * replacement SKU's price today — never book value. Implementations must
   * throw the catalog dependency's own unresolved-price refusal (N37) for an
   * unpriced SKU; this module never substitutes a guessed number. */
  getReplacementSkuPriceToday(sku_code: number): Promise<Money>;
  findReadyToDeployStock(sku_code: number, office_city: string): Promise<readonly StockCandidate[]>;
  findReallocationCandidates(sku_code: number): Promise<readonly ReallocationCandidate[]>;
  findRentalOption(sku_code: number, office_city: string): Promise<RentalOption | null>;
  findRefurbishedOption(sku_code: number): Promise<RefurbishedOption | null>;
}>;

// ---------------------------------------------------------------------------
// One rung evaluator per row of FULFILMENT-LADDER.md, cheapest first.
// ---------------------------------------------------------------------------

function outcome(rung: RungCode, outcome: Outcome, reason_code: string, reason_detail: string): RungOutcome {
  return { rung, outcome, reason_code, reason_detail };
}

async function evalRung0(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  const diagnosis = input.diagnosis ?? (deps.getDiagnosis ? await deps.getDiagnosis(input.request_id) : null);
  if (diagnosis === null) {
    return outcome(0, 'unevaluable', 'no_diagnosis', 'no triage diagnosis is recorded for this request');
  }
  if (diagnosis.hardware_constraint_shown) {
    return outcome(0, 'refused', 'hardware_constraint_shown', 'diagnosis shows a genuine hardware constraint');
  }
  return outcome(0, 'passed', 'nothing_needs_buying', 'diagnosis shows no genuine hardware constraint');
}

async function evalRung1(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  if (input.beneficiary_unreconciled) return outcome(1, 'unevaluable', 'beneficiary_unreconciled', 'coverage cannot be read until the provisional beneficiary is reconciled');
  if (input.requester_person_id === null) return outcome(1, 'unevaluable', 'subject_missing', 'no subject person is available for coverage');
  const coverage = await deps.getCurrentAssetCoverage(input.requester_person_id);
  if (coverage === null) {
    return outcome(1, 'unevaluable', 'no_current_asset', 'the requester holds no asset this rung can read coverage against');
  }
  if (!coverage.in_coverage_today) {
    return outcome(1, 'refused', 'out_of_coverage', 'the asset is out of warranty/AppleCare coverage today');
  }
  if (coverage.fault_covered === 'unknown') {
    return outcome(1, 'unevaluable', 'coverage_verdict_unknown', 'the coverage verdict for this fault is unknown, a distinct code from not-covered');
  }
  if (!coverage.fault_covered) {
    return outcome(1, 'refused', 'fault_not_covered', 'the fault is not a covered fault under the live coverage');
  }
  return outcome(1, 'passed', 'warranty_repair', 'in coverage today and the fault is covered');
}

async function evalRung2(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  const up = await deps.getUpgradeability(input.sku_code);
  if (up === null) {
    return outcome(
      2,
      'unevaluable',
      'no_upgradeability_attribute',
      'catalog carries no upgradeability row for this SKU — rung 2 never returns a quiet pass without it',
    );
  }
  if (up.memory_upgradeable === null && up.storage_upgradeable === null) {
    return outcome(2, 'unevaluable', 'upgradeability_unset', 'the upgradeability row carries neither memory nor storage as set');
  }
  const soldered = up.memory_upgradeable === false && up.storage_upgradeable === false;
  if (soldered) {
    return outcome(2, 'refused', 'soldered_sealed', 'soldered memory and a sealed chassis — no component upgrade is possible');
  }
  return outcome(2, 'passed', 'component_upgrade', 'memory or storage on this SKU accepts an upgrade');
}

async function evalRung3(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  if (input.beneficiary_unreconciled) return outcome(3, 'unevaluable', 'beneficiary_unreconciled', 'repair history cannot be read until the provisional beneficiary is reconciled');
  if (input.requester_person_id === null) return outcome(3, 'unevaluable', 'subject_missing', 'no subject person is available for repair history');
  const history = await deps.getRepairHistory(input.requester_person_id);
  if (history === null) {
    return outcome(3, 'unevaluable', 'no_repair_history', 'the requester holds no asset this rung can read repair history against');
  }
  if (history.repair_cost_paise === null) {
    return outcome(
      3,
      'unevaluable',
      'no_repair_cost_recorded',
      'a repair is on record with no cost captured — never compared to a guess',
    );
  }
  // R19, CLOSED: 50% of the replacement SKU's price today, never book value.
  // An unpriced SKU throws here — the catalog dependency's own refusal (N37),
  // propagated unchanged, never a guess.
  const replacementPrice = await deps.getReplacementSkuPriceToday(input.sku_code);
  const thresholdPaise = replacementPrice.amount_paise / 2n;
  if (history.repair_cost_paise >= thresholdPaise) {
    return outcome(3, 'refused', 'repair_at_or_above_replacement_threshold', 'repair is at or above 50% of the replacement SKU price today (R19)');
  }
  return outcome(3, 'passed', 'paid_repair', 'repair cost is well under 50% of the replacement SKU price today');
}

async function evalRung4(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  if (input.office_city === null) return outcome(4, 'unevaluable', 'beneficiary_city_unresolved', 'the provisional location does not resolve to one active office city');
  const candidates = await deps.findReadyToDeployStock(input.sku_code, input.office_city);
  if (candidates.length === 0) {
    return outcome(4, 'refused', 'no_stock_in_city', `nothing suitable in ${input.office_city} — nothing outside it counts`);
  }
  return outcome(4, 'passed', 'ready_to_deploy_stock', `a ready-to-deploy unit exists in ${input.office_city}`);
}

async function evalRung5(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  const candidates = await deps.findReallocationCandidates(input.sku_code);
  if (candidates.length === 0) {
    return outcome(5, 'refused', 'no_reallocation_candidate', 'nobody above band, and no recoverable leaver device is suitable');
  }
  // A candidate exists: deciding it requires the disruption test, and its
  // predicate is NEEDS_LIVE_WIRE (N74) — a human judgement, never a hidden
  // constant. Reached, so it throws, cited, rather than a soft `unevaluable`.
  throw new NeedsLiveWireError(
    'N74',
    'rung 5\'s disruption test predicate is not stated anywhere — a policy dial on S15 or an IT decision the ' +
      'screen asks for, never a hidden constant (FULFILMENT-LADDER.md row 5; C19.md)',
  );
}

async function evalRung6(input: FulfilmentQuery): Promise<RungOutcome> {
  // Every closed trigger code is a permanent need (see module header). No
  // branch reads a loaner pool today because none of {10,20,30,40,50} ever
  // reaches one; the gap G1 (design/services/README.md § 3) would bite a
  // future temporary trigger, not this one.
  const PERMANENT_NEED_TRIGGERS: readonly number[] = [10, 20, 30, 40, 50];
  if (PERMANENT_NEED_TRIGGERS.includes(input.trigger_code)) {
    return outcome(6, 'refused', 'need_is_permanent', 'trigger_code names a permanent need — the loaner rung never applies to the closed trigger set');
  }
  // Unreachable against today's closed trigger set (E1/N29: no sixth trigger
  // code is ever minted) — carried so the gap is named rather than guessed at
  // if that ever changes.
  throw new NeedsLiveWireError(
    'G1',
    'the loaner-pool contract is fully open — no contract exists in any file, and what remains unowned is the ' +
      'offer itself at S3 (design/services/README.md § 3, G1)',
  );
}

async function evalRung7(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  if (input.office_city === null) return outcome(7, 'unevaluable', 'beneficiary_city_unresolved', 'the provisional location does not resolve to one active office city');
  const option = await deps.findRentalOption(input.sku_code, input.office_city);
  if (option === null) {
    return outcome(7, 'refused', 'no_rental_option', 'no rental option exists on these contract terms');
  }
  // A rental option exists: comparing its total against purchase requires the
  // expected-period comparison window, which is NEEDS_LIVE_WIRE (N73).
  // Reached, so it throws, cited, rather than a soft `unevaluable`.
  throw new NeedsLiveWireError(
    'N73',
    'rung 7\'s comparison window — "the expected period" — is not defined anywhere; the horizon a rental total is ' +
      'compared against purchase over is not stated (FULFILMENT-LADDER.md row 7; C19.md)',
  );
}

async function evalRung8(deps: FulfilmentResolverDeps, input: FulfilmentQuery): Promise<RungOutcome> {
  const option = await deps.findRefurbishedOption(input.sku_code);
  if (option === null) {
    return outcome(8, 'refused', 'refurbished_unavailable', 'no refurbished or ex-lease unit is available for this SKU');
  }
  if (!option.warranty_terms_acceptable) {
    return outcome(8, 'refused', 'refurbished_warranty_unacceptable', 'a refurbished unit exists but its warranty terms are unacceptable');
  }
  return outcome(8, 'passed', 'refurbished_purchase', 'a refurbished or ex-lease unit is available on acceptable warranty terms');
}

// ---------------------------------------------------------------------------
// resolveFulfilment — lld-services.md § `fulfilment-resolver`.
// ---------------------------------------------------------------------------

/** Runs the ten-rung ladder, cheapest first, per FULFILMENT-LADDER.md, and
 * stops at the first rung that passes. Every rung tried before the stop
 * (passed, refused, or unevaluable) appears in `rungs` with a reason — the
 * verdict that reaches S1 and S4 is the selected rung plus everything ruled
 * out. Rungs 5 and 7 throw (N74, N73) rather than return `unevaluable` when
 * actually reached, per this component's task directive; rung 3 propagates
 * the catalog dependency's own unpriced-SKU refusal (N37) unchanged. */
export async function resolveFulfilment(
  deps: FulfilmentResolverDeps,
  input: FulfilmentQuery,
): Promise<FulfilmentVerdict> {
  const rungs: RungOutcome[] = [];

  const r0 = await evalRung0(deps, input);
  rungs.push(r0);
  if (r0.outcome === 'passed') return { selected_rung: 0, rungs };

  const r1 = await evalRung1(deps, input);
  rungs.push(r1);
  if (r1.outcome === 'passed') return { selected_rung: 1, rungs };

  const r2 = await evalRung2(deps, input);
  rungs.push(r2);
  if (r2.outcome === 'passed') return { selected_rung: 2, rungs };

  const r3 = await evalRung3(deps, input);
  rungs.push(r3);
  if (r3.outcome === 'passed') return { selected_rung: 3, rungs };

  const r4 = await evalRung4(deps, input);
  rungs.push(r4);
  if (r4.outcome === 'passed') return { selected_rung: 4, rungs };

  const r5 = await evalRung5(deps, input);
  rungs.push(r5);
  if (r5.outcome === 'passed') return { selected_rung: 5, rungs };

  const r6 = await evalRung6(input);
  rungs.push(r6);
  if (r6.outcome === 'passed') return { selected_rung: 6, rungs };

  const r7 = await evalRung7(deps, input);
  rungs.push(r7);
  if (r7.outcome === 'passed') return { selected_rung: 7, rungs };

  const r8 = await evalRung8(deps, input);
  rungs.push(r8);
  if (r8.outcome === 'passed') return { selected_rung: 8, rungs };

  // Rung 9 — terminal, nothing refuses it (FULFILMENT-LADDER.md row 9).
  rungs.push(outcome(9, 'passed', 'new_purchase', 'every rung above failed — new purchase is the terminal rung'));
  return { selected_rung: 9, rungs };
}

// ---------------------------------------------------------------------------
// assertRungNineReachable — the gate. the-door.md § 2 "The gate" /
// lld-services.md § `assertRungNineReachable`.
// ---------------------------------------------------------------------------

/** A request may not reach rung 9 without every rung above it recorded as
 * tried and failed, with a reason — the hardware equivalent of the
 * no-committed-spend-without-finance refusal, and the single most important
 * thing this service does. Throws on any rung 0–8 missing from `verdict.rungs`
 * and equally on any of them carrying `outcome = 'unevaluable'`: an
 * unevaluated rung is not a ruled-out rung. */
export function assertRungNineReachable(verdict: FulfilmentVerdict, request_id: string): void {
  if (verdict.selected_rung !== 9) {
    return;
  }
  const REQUIRED_RUNGS: readonly RungCode[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (const rung of REQUIRED_RUNGS) {
    const recorded = verdict.rungs.find((r: RungOutcome): boolean => r.rung === rung);
    if (recorded === undefined) {
      throw new RungNineGuardError(
        `RungNineGuardError: request ${request_id} reached rung 9 without rung ${rung} recorded — ` +
          'a request may not reach rung 9 without every rung above it recorded as tried and failed, with a reason ' +
          "(the-door.md § 2, \"the gate\")",
      );
    }
    if (recorded.outcome === 'unevaluable') {
      throw new RungNineGuardError(
        `RungNineGuardError: request ${request_id} reached rung 9 with rung ${rung} recorded as unevaluable — ` +
          'an unevaluated rung is not a ruled-out rung, and treating it as one is new-purchase spend the ladder ' +
          'exists to prevent, with no trace of what was not checked (lld-services.md § assertRungNineReachable)',
      );
    }
    if (recorded.outcome !== 'refused') {
      throw new RungNineGuardError(
        `RungNineGuardError: request ${request_id} reached rung 9 with rung ${rung} recorded as '${recorded.outcome}', ` +
          "not 'refused' — every rung above rung 9 must be tried and failed (the-door.md § 2, \"the gate\")",
      );
    }
  }
}
