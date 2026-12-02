// finance-rollup (money.md § 1 / lld-sections/23-svc-money.md § `finance-rollup`)
// — the authority on what an asset or the fleet has cost, computed from
// evidence rows other services own. This cut implements the three S7 reads
// named in HANDOFF-CODEX.md § 2.1: getBookValue, getFleetRunRate,
// getOrphanSpend. It writes nothing — money.md § 1.3's report tables and
// their scheduled compute job are out of this cut's scope, so every function
// here is a query-time derivation stamped `computed_at` (E5).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/design/services/money.md § 1 — the read contract
//     table, the NEEDS_LIVE_WIRE list (N38 partial-year attribution, GST in
//     TCO), failure modes § 1.6 (orphan detection must not fire on a bad
//     people-feed pull) and the four-point gate § 1.7.
//   specs/001-itam-phase1/lld-sections/23-svc-money.md § `finance-rollup` —
//     the verbatim signatures these functions implement, including
//     `throws UnsetDialError` for getBookValue.
//   HANDOFF-CODEX.md § 2.1 — which reads are in scope and the exact N40
//     statement at src/services/licence-engine.ts:585.
//   src/services/licence-engine.ts — SeatPricingReader and
//     needsLiveWireSeatPricingReader (N40), reused rather than redefined.
//   src/services/people-read.ts — the PersonStatus vocabulary (four values,
//     `missing` is ITAM's absence-debounce state), read through for holder
//     liveness; never redefined here.
//   src/shared/money.ts — integer-paise Money, divideHalfUp (rounding
//     happens once, at the total, half up, in the single money utility).
//   src/shared/india-time.ts — parseIndiaDate: every calendar meaning is a
//     validated YYYY-MM-DD date (E4).
//
// Deliberately NOT built here, each refused rather than minted:
//   - N38 partial-year attribution: no day-count convention, no month-count
//     default. The exact elapsed depreciable months between two calendar
//     dates come from the required DepreciationPolicyReader as an exact
//     rational plus a named convention; the refusing reader throws
//     UnsetDialError carrying NEEDS_LIVE_WIRE / N38 with owner: finance.
//   - GST in TCO (N38's second half) — getAssetTco is out of this cut
//     entirely, so no inclusion rule is chosen anywhere.
//   - N40 per-seat prices: reused from licence-engine's refusing reader;
//     no run-rate or orphan figure is ever zero-filled for an unpriced seat.
//   - holder state vocabulary: people-read's PersonStatus, verbatim.
//   - source joins beyond the ones money.md § 1.2 names: each read crosses
//     only its named sources, through read-only injected readers.
//   - `fleet_filter` for getBookValue: lld names `asset_id | fleet_filter`
//     but no locked source defines the filter's shape — asset_id only, and
//     the limitation is reported rather than papered over.
//   - getSpendByTeam / getSpendByLocation / getCostContextForRequest /
//     settleRecoveryRecord: outside S7's four reads; not guessed at.

import { paise, divideHalfUp, type Money } from '../shared/money.js';
import { parseIndiaDate } from '../shared/india-time.js';
import type { PersonStatus } from './people-read.js';
import type { SeatPricingReader, SeatUnitPrice } from './licence-engine.js';

// Re-exported so a caller wiring production readers does not need a second
// import path; the refusing factory itself is licence-engine's (N40), reused
// rather than redefined.
export type { SeatPricingReader } from './licence-engine.js';
import { needsLiveWireSeatPricingReader } from './licence-engine.js';

// ---------------------------------------------------------------------------
// Named refusals — never softened into a validation or a default return.
// ---------------------------------------------------------------------------

/**
 * lld-sections/23-svc-money.md § getBookValue: "throws UnsetDialError — a
 * dial the computation needs is unset in the published version. The engine
 * stops and names the dial and its owner; no plausible number, no default
 * (admin-config 1.6)." Carries the dial and owner as fields so a surface can
 * render them without parsing the message.
 */
export class UnsetDialError extends Error {
  readonly dial: string;
  readonly owner: string;
  constructor(dial: string, owner: string, detail: string) {
    super(`UnsetDialError: dial '${dial}' is unset or unpublished. Owner: ${owner}. ${detail}`);
    this.name = 'UnsetDialError';
    this.dial = dial;
    this.owner = owner;
  }
}

/** The purchase evidence row behind the asset does not exist or is not bound to a source — a figure with no evidence row is not rendered (gate 1.7). */
export class AssetAcquisitionUnavailableError extends Error {}
// rigor: small — continuation of the already-governed claude-finance swarm lane.
export class AssetClassUnresolvedError extends Error {}
/** Unlike currencies are never summed (money.md § 1 cluster rule / rigor must-not 5). */
export class MixedCurrencyError extends Error {}
/** A run-rate component's cost is unknown: it refuses rather than contributes zero (rigor must-not 8). */
export class RunRateComponentUnavailableError extends Error {}
/** The billed-seat source itself reports it cannot evidence its rows (empty-source uncertainty propagates). */
export class SeatAssignmentSourceUnavailableError extends Error {}
/** money.md § 1.6: "Orphan detection fires on a bad people-feed pull" is a named failure mode — an unhealthy feed refuses the whole read. */
export class PeopleFeedUnhealthyError extends Error {}
/** A person-held seat whose holder cannot be resolved against a healthy feed is uncertainty, never evidence of orphan (gate 1.7). */
export class HolderUncertaintyError extends Error {}
/** createFinanceRollup: an absent reader is named and refused, never substituted with a pretend adapter. */
export class FinanceRollupReadersUnavailableError extends Error {}
/** Invalid run-rate basis input (blank period/currency, or per-head/per-location without a positive evidenced denominator). */
export class InvalidRunRateBasisError extends Error {}
/** Overlapping depreciation dial versions would double-charge a period. */
export class OverlappingDialVersionsError extends Error {}

// ---------------------------------------------------------------------------
// getBookValue — method SETTLED (R20/R21): straight-line, 5% salvage,
// 3y end-user / 6y servers, pro-rata from the S11 intake movement. Method,
// life and salvage are effective-dated dials; a mid-life change spreads a
// residual to the new salvage over the new remaining life — recomputing from
// cost is the retrospective restatement E5 forbids. Booked periods keep
// their value: the residual basis is carried forward exactly (bigint
// rational), and rounding happens once, at the accumulated total, half up,
// through the shared money utility.
// ---------------------------------------------------------------------------

export type AssetClass = 'end_user' | 'server';

// rigor: small — continuation of the already-governed claude-finance swarm lane.
/** The purchase evidence row finance-rollup reads (money.md § 1.2: "purchase date and purchase paise"). The pro-rata start is the S11 intake movement's in-service date, not the purchase date. */
export type AssetAcquisition = Readonly<{
  asset_id: string;
  /** null when the asset's class (end_user | server) has no seeded vocabulary mapping. The acquisition fact (cost, dates, provenance) is real evidence either way; only depreciation-life-dependent reads (getBookValue) need to refuse on the null. */
  asset_class: AssetClass | null;
  acquisition_paise: bigint;
  currency: string;
  purchase_date: string;
  /** Pro-rata depreciation starts here (R20/R21: "pro-rata from the S11 intake movement"). */
  in_service_date: string;
  /** Citation of the evidence row(s) behind these figures — every figure drills to the invoice/event behind it (gate 1.7). */
  provenance: string;
}>;

export type AssetAcquisitionReader = Readonly<{
  /** null when no purchase evidence row exists for the asset — the caller refuses, never zeroes. */
  findAssetAcquisition(asset_id: string): Promise<AssetAcquisition | null>;
}>;

/**
 * One published dial version, in force over [effective_from, effective_to).
 * `null` on a dial the computation needs is UnsetDialError when reached —
 * never a default (admin-config: dial value state is `set | unset`, two
 * states, no third). Values are the version's, cited by version id.
 */
export type DepreciationDialVersion = Readonly<{
  policy_version_id: string;
  method_alias: 'SLM' | 'WDV' | null;
  /** Whole months of depreciable life for the requested asset class (36 end-user / 72 servers as settled by R20/R21 — supplied by the version, not hardcoded here). */
  life_months: number | null;
  /** Integer percent of acquisition (5n = 5%). bigint so no float ever enters the arithmetic (E3). */
  salvage_percent: bigint | null;
  effective_from: string;
  effective_to: string | null;
}>;

/**
 * N38 lives here. How partial periods are attributed (day-count versus
 * month-count, and every variant between) is a written finance methodology
 * note that does not exist; this reader therefore supplies the exact elapsed
 * depreciable months between two calendar dates as a rational
 * (numerator/denominator of months) plus the named convention that produced
 * it. Nothing in this module ever picks a convention.
 */
export type ElapsedMonths = Readonly<{
  months_numerator: bigint;
  months_denominator: bigint;
  convention: string;
}>;

export type DepreciationPolicyReader = Readonly<{
  /** Dial versions in force over the requested window, ordered by effective_from, non-overlapping, no gaps inside the window. */
  listDepreciationDialVersions(input: Readonly<{ asset_class: AssetClass; from_date: string; to_date: string }>): Promise<readonly DepreciationDialVersion[]>;
  attributeElapsedMonths(from_date: string, to_date: string): Promise<ElapsedMonths>;
}>;

/** The N38 refusal, stated exactly as licence-engine states N40: the input does not exist, so the dial-owning reader refuses. Owner is finance (money.md § 1.2: "a written methodology note signed off by finance"). */
export function needsLiveWireDepreciationPolicyReader(): DepreciationPolicyReader {
  const refuse = (dial: string): never => {
    throw new UnsetDialError(
      dial,
      'finance (money.md § 1.2: partial-year attribution is settled in a written methodology note signed off by finance, then encoded once)',
      'NEEDS_LIVE_WIRE / N38: how partial-year costs are attributed is not decided in any locked source — this module refuses to pick a day-count or month-count default.',
    );
  };
  return {
    listDepreciationDialVersions: async () => refuse('depreciation.dial_versions'),
    attributeElapsedMonths: async () => refuse('depreciation.partial_year_attribution'),
  };
}

export type BookValueDeps = Readonly<{
  acquisition: AssetAcquisitionReader;
  policy: DepreciationPolicyReader;
}>;

export type BookValueInput = Readonly<{
  asset_id: string;
  /** Calendar date (E4), validated through the shared Asia/Kolkata date module. */
  as_of: string;
}>;

export type BookValue = Readonly<{
  asset_id: string;
  as_of: string;
  acquisition_paise: bigint;
  accumulated_depreciation_paise: bigint;
  book_value_paise: bigint;
  method_alias: 'SLM';
  /** The version in force at as_of; null when no version is in force at as_of (nothing has been booked). */
  policy_version_id: string | null;
  /** Every version whose window charged depreciation, oldest first — an asset may span two versions (R20/R21). */
  policy_versions_applied: readonly string[];
  currency: string;
  computed_at: Date;
  provenance: Readonly<{
    acquisition: string;
    dial_versions: readonly DepreciationDialVersion[];
    period_attribution_convention: string | null;
  }>;
}>;

/** Exact rational (num/den), bigint end to end — no float ever enters depreciation arithmetic (E3). */
type Rat = Readonly<{ num: bigint; den: bigint }>;

const ratInt = (value: bigint): Rat => ({ num: value, den: 1n });
const ratMul = (a: Rat, b: Rat): Rat => ({ num: a.num * b.num, den: a.den * b.den });
const ratDiv = (a: Rat, b: Rat): Rat => ({ num: a.num * b.den, den: a.den * b.num });
const ratSub = (a: Rat, b: Rat): Rat => ({ num: a.num * b.den - b.num * a.den, den: a.den * b.den });
const ratCmp = (a: Rat, b: Rat): number => {
  const left = a.num * b.den;
  const right = b.num * a.den;
  return left < right ? -1 : left > right ? 1 : 0;
};
const ratMin = (a: Rat, b: Rat): Rat => (ratCmp(a, b) <= 0 ? a : b);

export async function getBookValue(
  deps: BookValueDeps,
  input: BookValueInput,
  now: Date = new Date(),
): Promise<BookValue> {
  if (!input.asset_id) {
    throw new Error('getBookValue refusal: asset_id is required');
  }
  parseIndiaDate(input.as_of);

  const facts = await deps.acquisition.findAssetAcquisition(input.asset_id);
  if (!facts) {
    throw new AssetAcquisitionUnavailableError(
      `getBookValue refusal: no purchase evidence row for asset '${input.asset_id}' — a figure with no evidence row is not rendered (money.md § 1.7).`,
    );
  }
  // rigor: small — continuation of the already-governed claude-finance swarm lane.
  parseIndiaDate(facts.purchase_date);
  parseIndiaDate(facts.in_service_date);

  if (facts.asset_class === null) {
    throw new AssetClassUnresolvedError(
      `getBookValue refusal: asset '${input.asset_id}' has no resolved asset_class (end_user | server) — the depreciation life it selects (3y vs 6y) cannot be guessed. The acquisition fact itself is available; only this depreciation-dependent read refuses.`,
    );
  }

  const versions = await deps.policy.listDepreciationDialVersions({
    asset_class: facts.asset_class,
    from_date: facts.in_service_date,
    to_date: input.as_of,
  });

  // Build the chargeable windows: each version's [effective_from, effective_to)
  // intersected with [in_service_date, as_of]. Versions must tile that span
  // with no gap (a period with no dials in force cannot be attributed — that
  // is N38's refusal, not a silent skip) and no overlap (double charge).
  const windows: { version: DepreciationDialVersion; start: string; end: string }[] = [];
  let coverageEnd: string | null = null;
  for (const version of versions) {
    parseIndiaDate(version.effective_from);
    if (version.effective_to !== null) parseIndiaDate(version.effective_to);
    const start = version.effective_from < facts.in_service_date ? facts.in_service_date : version.effective_from;
    const end = version.effective_to !== null && version.effective_to < input.as_of ? version.effective_to : input.as_of;
    if (start >= end) continue;
    if (coverageEnd !== null) {
      if (start < coverageEnd) {
        throw new OverlappingDialVersionsError(
          `getBookValue refusal: dial versions overlap before as_of (${coverageEnd} vs ${start}) — a period would be charged twice.`,
        );
      }
      if (start > coverageEnd) {
        throw new UnsetDialError(
          'depreciation.dial_version_gap',
          'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
          `NEEDS_LIVE_WIRE: no depreciation dial version is in force over [${coverageEnd}, ${start}] — months with no dials cannot be attributed, and this engine does not silently skip or default them.`,
        );
      }
    } else if (start > facts.in_service_date) {
      throw new UnsetDialError(
        'depreciation.dial_version_gap',
        'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
        `NEEDS_LIVE_WIRE: no depreciation dial version is in force from the in-service date ${facts.in_service_date} to ${start} — months with no dials cannot be attributed, and this engine does not silently skip or default them.`,
      );
    }
    windows.push({ version, start, end });
    coverageEnd = end;
  }
  if (input.as_of > facts.in_service_date && windows.length === 0) {
    throw new UnsetDialError('depreciation.dial_versions', 'finance',
      'NEEDS_LIVE_WIRE / N38: no published depreciation schedule covers the requested period.');
  }
  if (windows.length > 0 && coverageEnd !== null && coverageEnd < input.as_of) {
    throw new UnsetDialError(
      'depreciation.dial_version_gap',
      'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
      `NEEDS_LIVE_WIRE: no depreciation dial version is in force over [${coverageEnd}, ${input.as_of}] — months with no dials cannot be attributed, and this engine does not silently skip or default them.`,
    );
  }

  // Straight-line over the residual, window by window. `basis` is the exact
  // un-depreciated carrying value; a mid-life dial change spreads
  // (basis − new salvage) over the new remaining life — booked periods keep
  // their value because the basis already carries their charge (R20/R21).
  let basis = ratInt(facts.acquisition_paise);
  let elapsedTotal = ratInt(0n);
  let totalDepreciation = ratInt(0n);
  const appliedVersionIds: string[] = [];
  const appliedVersions: DepreciationDialVersion[] = [];
  let convention: string | null = null;

  for (const window of windows) {
    const version = window.version;
    if (version.method_alias !== 'SLM') {
      throw new UnsetDialError(
        'depreciation.method_alias',
        'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
        version.method_alias === null
          ? 'the method dial is unset in this published version; no plausible number and no default (admin-config 1.6).'
          : 'WDV dials are not published in any locked source — R20/R21 settle straight-line (SLM) only, and this engine does not guess a WDV schedule.',
      );
    }
    if (version.life_months === null || !Number.isInteger(version.life_months) || version.life_months <= 0) {
      throw new UnsetDialError(
        'depreciation.life_months',
        'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
        'the life dial is unset or invalid in this published version; no plausible number and no default (admin-config 1.6).',
      );
    }
    if (version.salvage_percent === null || version.salvage_percent < 0n || version.salvage_percent > 100n) {
      throw new UnsetDialError(
        'depreciation.salvage_percent',
        'the published policy version (admin-config; the dial owner is unnamed pending PATH-TO-PRODUCTION 1.9)',
        'the salvage dial is unset or outside 0..100 in this published version; no plausible number and no default (admin-config 1.6).',
      );
    }

    const elapsed = await deps.policy.attributeElapsedMonths(window.start, window.end);
    if (elapsed.months_denominator <= 0n || elapsed.months_numerator < 0n) {
      throw new Error(
        `getBookValue refusal: period attribution returned a non-positive rational (${elapsed.months_numerator}/${elapsed.months_denominator} months) for [${window.start}, ${window.end}]`,
      );
    }
    convention = elapsed.convention;

    const remainingLife: Rat = ratSub(ratInt(BigInt(version.life_months)), elapsedTotal);
    if (ratCmp(remainingLife, ratInt(0n)) <= 0) continue; // fully depreciated under the earlier schedule

    const windowElapsed = ratMin({ num: elapsed.months_numerator, den: elapsed.months_denominator }, remainingLife);
    const salvageValue = ratMul(ratInt(facts.acquisition_paise), { num: version.salvage_percent, den: 100n });
    // A higher salvage never appreciates previously depreciated carrying value.
    const depreciable = ratCmp(basis, salvageValue) > 0 ? ratSub(basis, salvageValue) : ratInt(0n);
    const charge = ratDiv(ratMul(depreciable, windowElapsed), remainingLife);

    basis = ratSub(basis, charge);
    elapsedTotal = ratAdd(elapsedTotal, windowElapsed);
    totalDepreciation = ratAdd(totalDepreciation, charge);
    appliedVersionIds.push(version.policy_version_id);
    appliedVersions.push(version);
  }

  // Rounding happens exactly once, at the accumulated total, half up, in the
  // shared money utility — never per window (that compounds).
  const accumulated_paise = divideHalfUp(totalDepreciation.num, totalDepreciation.den);
  const book_value_paise = facts.acquisition_paise - accumulated_paise;
  const inForce = windows.length > 0 ? windows[windows.length - 1].version.policy_version_id : null;

  return {
    asset_id: input.asset_id,
    as_of: input.as_of,
    acquisition_paise: facts.acquisition_paise,
    accumulated_depreciation_paise: accumulated_paise,
    book_value_paise,
    method_alias: 'SLM',
    policy_version_id: inForce,
    policy_versions_applied: appliedVersionIds,
    currency: facts.currency,
    computed_at: now,
    provenance: {
      acquisition: facts.provenance,
      dial_versions: appliedVersions,
      period_attribution_convention: convention,
    },
  };
}

function ratAdd(a: Rat, b: Rat): Rat {
  return { num: a.num * b.den + b.num * a.den, den: a.den * b.den };
}

// ---------------------------------------------------------------------------
// getFleetRunRate — recurring paise per period from evidenced components
// only (money.md § 1.2: licence-engine seat costs + service-history repair
// costs + warranty coverage costs). The seat-cost half is N40: it refuses,
// it is never zero. An unknown component cost refuses the whole read rather
// than understating spend (rigor must-not 8).
// ---------------------------------------------------------------------------

export type RecurringCostKind = 'repairs' | 'coverage' | 'insurance';

export type RecurringCostLine = Readonly<{
  line_id: string;
  kind: RecurringCostKind;
  description: string | null;
  recurring_paise: bigint;
  currency: string;
  provenance: string;
}>;

/** Evidenced versus unavailable: an empty evidenced list is an honest zero; `unavailable` is uncertainty and propagates as a refusal. */
export type RecurringCostRead =
  | Readonly<{ status: 'evidenced'; lines: readonly RecurringCostLine[]; source: string }>
  | Readonly<{ status: 'unavailable'; reason: string }>;

export type RecurringCostReader = Readonly<{
  /** Repairs, coverage and insurance costs evidenced for the requested period and currency. */
  listRecurringCostLines(input: Readonly<{ period: string; currency: string }>): Promise<RecurringCostRead>;
}>;

/** A billed seat line, whatever holds it (R3: holder is person · location · org-held, exactly one populated). */
export type SeatAssignmentRow = Readonly<{
  seat_id: string;
  product_id: string;
  holder_kind: 'person' | 'location' | 'org';
  holder_person_id: string | null;
  /** Calendar date the line began billing — days orphaned never precede it. */
  billing_starts_on: string;
}>;

export type SeatAssignmentRead =
  | Readonly<{ status: 'evidenced'; seats: readonly SeatAssignmentRow[]; source: string }>
  | Readonly<{ status: 'unavailable'; reason: string }>;

export type SeatAssignmentReader = Readonly<{
  /** Source must select billed rows for this period/date, never silently use today's assignments. */
  listBilledSeatAssignments(scope: Readonly<{ period?: string; as_of?: string }>): Promise<SeatAssignmentRead>;
}>;

export type FinanceSeatPricingReader = SeatPricingReader & Readonly<{
  /** Contract/invoice cost normalized to the requested period; no implicit monthly/annual multiplier. */
  getSeatUnitPriceForPeriod?(product_id: string, period: string): Promise<SeatUnitPrice>;
  getSeatUnitPriceAsOf?(product_id: string, as_of: string): Promise<SeatUnitPrice>;
}>;

export type RunRateBasis = 'fleet' | 'per_head' | 'per_location';

export type FleetRunRateInput = Readonly<{
  /** Opaque period label passed through to the cost readers verbatim — no period vocabulary is minted here. */
  period: string;
  currency: string;
  basis?: RunRateBasis;
  /** Required and a positive integer when basis is per_head or per_location — the evidenced denominator, supplied by the caller, never invented. */
  basis_denominator?: number;
}>;

export type FleetRunRate = Readonly<{
  period: string;
  basis: RunRateBasis;
  currency: string;
  licences_paise: bigint;
  repairs_paise: bigint;
  coverage_paise: bigint;
  insurance_paise: bigint;
  total_paise: bigint;
  rounding_adjustment_paise: bigint;
  basis_denominator: number | null;
  computed_at: Date;
  provenance: Readonly<{
    seat_source: string;
    products: readonly Readonly<{ product_id: string; seats: number; unit_price_paise: bigint; currency: string; fx_rate: string | null; fx_date: string | null }>[];
    recurring_source: string | null;
    recurring_line_ids: readonly string[];
  }>;
}>;

export type FleetRunRateDeps = Readonly<{
  seatAssignments: SeatAssignmentReader;
  seatPricing: FinanceSeatPricingReader;
  recurringCosts: RecurringCostReader;
}>;

export async function getFleetRunRate(
  deps: FleetRunRateDeps,
  input: FleetRunRateInput,
  now: Date = new Date(),
): Promise<FleetRunRate> {
  const basis: RunRateBasis = input.basis ?? 'fleet';
  if (!input.period || input.period.trim() === '') {
    throw new InvalidRunRateBasisError('getFleetRunRate refusal: a blank period names no reporting period.');
  }
  if (!input.currency || input.currency.trim() === '') {
    throw new InvalidRunRateBasisError('getFleetRunRate refusal: a blank currency cannot be aggregated (money.md § 1: unlike currencies are never summed).');
  }
  if (basis !== 'fleet') {
    if (!Number.isInteger(input.basis_denominator) || (input.basis_denominator ?? 0) <= 0) {
      throw new InvalidRunRateBasisError(
        `getFleetRunRate refusal: basis '${basis}' requires a positive evidenced basis_denominator (per head or per location is a division the caller must supply the count for; none is invented here).`,
      );
    }
  }

  // Licences: every billed seat, grouped by product, priced per product.
  // N40 refuses here — the licence component is never zero-filled.
  const seatRead = await deps.seatAssignments.listBilledSeatAssignments({ period: input.period });
  if (seatRead.status === 'unavailable') {
    throw new SeatAssignmentSourceUnavailableError(
      `getFleetRunRate refusal: the billed-seat source cannot evidence its rows (${seatRead.reason}) — an unknown seat count is not zero seats.`,
    );
  }
  const seatsByProduct = new Map<string, number>();
  for (const seat of seatRead.seats) {
    seatsByProduct.set(seat.product_id, (seatsByProduct.get(seat.product_id) ?? 0) + 1);
  }
  let licences_fleet = 0n;
  const products: { product_id: string; seats: number; unit_price_paise: bigint; currency: string; fx_rate: string | null; fx_date: string | null }[] = [];
  for (const [product_id, seats] of seatsByProduct) {
    if (!deps.seatPricing.getSeatUnitPriceForPeriod) {
      throw new Error('NEEDS_LIVE_WIRE / N40: contract/invoice seat cost normalized to the requested period is not wired.');
    }
    const price = await deps.seatPricing.getSeatUnitPriceForPeriod(product_id, input.period);
    if (price.unit_price.currency !== input.currency) {
      throw new MixedCurrencyError(
        `getFleetRunRate refusal: product '${product_id}' prices in ${price.unit_price.currency} against the requested ${input.currency} — unlike currencies are never summed (money.md § 1).`,
      );
    }
    licences_fleet += BigInt(seats) * price.unit_price.amount_paise;
    products.push({ product_id, seats, unit_price_paise: price.unit_price.amount_paise, currency: price.unit_price.currency, fx_rate: price.fx_rate, fx_date: price.fx_date });
  }

  // Repairs, coverage, insurance: evidenced lines only; `unavailable`
  // refuses the whole read (unknown component costs rather than zero).
  const recurringRead = await deps.recurringCosts.listRecurringCostLines({ period: input.period, currency: input.currency });
  if (recurringRead.status === 'unavailable') {
    throw new RunRateComponentUnavailableError(
      `getFleetRunRate refusal: recurring repair/coverage/insurance costs are unavailable for period '${input.period}' (${recurringRead.reason}) — the run rate includes only evidenced components; an unknown component refuses rather than contributes zero.`,
    );
  }
  const fleetTotals: Record<RecurringCostKind, bigint> = { repairs: 0n, coverage: 0n, insurance: 0n };
  const recurring_line_ids: string[] = [];
  for (const line of recurringRead.lines) {
    if (line.currency !== input.currency) {
      throw new MixedCurrencyError(
        `getFleetRunRate refusal: recurring line '${line.line_id}' carries ${line.currency} against the requested ${input.currency} — unlike currencies are never summed (money.md § 1).`,
      );
    }
    fleetTotals[line.kind] += line.recurring_paise;
    recurring_line_ids.push(line.line_id);
  }

  // Round the overall amount once; expose any component-rounding difference.
  const denominator = basis === 'fleet' ? null : BigInt(input.basis_denominator!);
  const scale = (value: bigint): bigint => (denominator === null ? value : divideHalfUp(value, denominator));

  const licences_paise = scale(licences_fleet);
  const repairs_paise = scale(fleetTotals.repairs);
  const coverage_paise = scale(fleetTotals.coverage);
  const insurance_paise = scale(fleetTotals.insurance);
  const total_paise = scale(licences_fleet + fleetTotals.repairs + fleetTotals.coverage + fleetTotals.insurance);

  return {
    period: input.period,
    basis,
    currency: input.currency,
    licences_paise,
    repairs_paise,
    coverage_paise,
    insurance_paise,
    total_paise,
    rounding_adjustment_paise: total_paise - licences_paise - repairs_paise - coverage_paise - insurance_paise,
    basis_denominator: denominator === null ? null : Number(denominator),
    computed_at: now,
    provenance: {
      seat_source: seatRead.source,
      products,
      recurring_source: recurringRead.source,
      recurring_line_ids,
    },
  };
}

// ---------------------------------------------------------------------------
// getOrphanSpend — seats and recurring lines billing with no live holder.
// The join requires a healthy people feed and positive not-live evidence;
// location- and org-held lines are never orphan (R3). The output is a
// proposal list, never an action (gate 1.7). Paise each come from the seat
// pricing reader — N40 refuses, never zero.
// ---------------------------------------------------------------------------

export type PeopleFeedHealth =
  | Readonly<{ healthy: true; checked_at: Date; detail: string }>
  | Readonly<{ healthy: false; checked_at: Date; reason: string }>;

export type PeopleFeedHealthReader = Readonly<{
  getPeopleFeedHealth(): Promise<PeopleFeedHealth>;
}>;

export type PersonHolderStatus = Readonly<{
  person_id: string;
  /** people-read's closed four-value vocabulary, read through verbatim (identity-and-routing.md § 1.3). */
  employee_status: PersonStatus;
  date_of_exit: string | null;
  provenance: string;
}>;

export type PersonLiveStatusReader = Readonly<{
  /** null when the person is unknown even against a healthy feed — absence is uncertainty, never evidence of orphan. */
  getPersonHolderStatus(person_id: string, as_of: string): Promise<PersonHolderStatus | null>;
}>;

export type OrphanSpendDeps = Readonly<{
  peopleFeedHealth: PeopleFeedHealthReader;
  seatAssignments: SeatAssignmentReader;
  seatPricing: FinanceSeatPricingReader;
  personLiveStatus: PersonLiveStatusReader;
}>;

export type OrphanSpendInput = Readonly<{
  as_of: string;
}>;

export type OrphanLine = Readonly<{
  seat_id: string;
  product_id: string;
  holder_person_id: string;
  date_of_exit: string;
  /** Paise per billing period for this seat — the N40 contract/invoice price, never a list price. */
  unit_price: Money;
  days_orphaned: number;
  provenance: Readonly<{ seat_source: string; holder_source: string }>;
}>;

export type OrphanList = Readonly<{
  as_of: string;
  lines: readonly OrphanLine[];
  people_feed: Readonly<{ healthy: true; checked_at: Date; detail: string }>;
  computed_at: Date;
}>;

function calendarDaysBetween(from: string, to: string): number {
  const a = parseIndiaDate(from);
  const b = parseIndiaDate(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

export async function getOrphanSpend(
  deps: OrphanSpendDeps,
  input: OrphanSpendInput,
  now: Date = new Date(),
): Promise<OrphanList> {
  parseIndiaDate(input.as_of);

  // money.md § 1.6: "Orphan detection fires on a bad people-feed pull" is
  // the named failure mode — an unhealthy feed refuses the whole read before
  // any seat is examined.
  const health = await deps.peopleFeedHealth.getPeopleFeedHealth();
  if (!health.healthy) {
    throw new PeopleFeedUnhealthyError(
      `getOrphanSpend refusal: the people feed is unhealthy (${health.reason}, checked ${health.checked_at.toISOString()}) — the system must not declare live employees' seats orphaned on a bad pull (money.md § 1.6).`,
    );
  }

  const seatRead = await deps.seatAssignments.listBilledSeatAssignments({ as_of: input.as_of });
  if (seatRead.status === 'unavailable') {
    throw new SeatAssignmentSourceUnavailableError(
      `getOrphanSpend refusal: the billed-seat source cannot evidence its rows (${seatRead.reason}) — an empty-source uncertainty propagates, it is never read as "no seats".`,
    );
  }

  const lines: OrphanLine[] = [];
  for (const seat of seatRead.seats) {
    parseIndiaDate(seat.billing_starts_on);
    if (seat.billing_starts_on > input.as_of) continue;
    // R3: holder is person · location · org-held — only a person-held line
    // can be orphan; location- and org-held lines bill to a live holder by
    // construction and are never counted.
    if (seat.holder_kind !== 'person') continue;
    if (!seat.holder_person_id) {
      throw new HolderUncertaintyError(
        `getOrphanSpend refusal: seat '${seat.seat_id}' is person-held with no holder_person_id — unresolvable against a healthy feed is uncertainty, never evidence of orphan.`,
      );
    }

    const holder = await deps.personLiveStatus.getPersonHolderStatus(seat.holder_person_id, input.as_of);
    if (!holder) {
      throw new HolderUncertaintyError(
        `getOrphanSpend refusal: holder '${seat.holder_person_id}' of seat '${seat.seat_id}' is unknown against a healthy feed — absence is uncertainty, never evidence of orphan.`,
      );
    }
    if (holder.date_of_exit !== null) parseIndiaDate(holder.date_of_exit);
    if (holder.employee_status === 'missing' || holder.employee_status === 'pending' ||
        (holder.employee_status === 'exited' && holder.date_of_exit === null)) {
      throw new HolderUncertaintyError(`getOrphanSpend refusal: holder '${seat.holder_person_id}' has no conclusive live/exit evidence as of ${input.as_of}.`);
    }

    // Positive not-live evidence only: status 'exited' with a recorded exit
    // date on or before as_of. 'missing' is ITAM's own absence-debounce
    // state, not an exit; 'pending' and 'active' are live; a future exit
    // date means the holder is live as of as_of.
    const exited = holder.employee_status === 'exited' && holder.date_of_exit !== null && holder.date_of_exit <= input.as_of;
    if (!exited) continue;

    // N40 refuses here — an unpriced seat is never a zero-paise orphan.
    if (!deps.seatPricing.getSeatUnitPriceAsOf) {
      throw new Error('NEEDS_LIVE_WIRE / N40: effective-dated contract/invoice seat pricing is not wired.');
    }
    const price = await deps.seatPricing.getSeatUnitPriceAsOf(seat.product_id, input.as_of);
    const orphanSince = holder.date_of_exit! > seat.billing_starts_on ? holder.date_of_exit! : seat.billing_starts_on;
    const days = calendarDaysBetween(orphanSince, input.as_of);

    lines.push({
      seat_id: seat.seat_id,
      product_id: seat.product_id,
      holder_person_id: seat.holder_person_id,
      date_of_exit: holder.date_of_exit!,
      unit_price: paise(price.unit_price.amount_paise, price.unit_price.currency),
      days_orphaned: days > 0 ? days : 0,
      provenance: { seat_source: seatRead.source, holder_source: holder.provenance },
    });
  }

  return {
    as_of: input.as_of,
    lines,
    people_feed: { healthy: true, checked_at: health.checked_at, detail: health.detail },
    computed_at: now,
  };
}

// ---------------------------------------------------------------------------
// Production wiring — needsLiveWireFinanceRollupReaders supplies a refusing
// reader for every seam (nothing is bound to a live source today);
// createFinanceRollup refuses an absent reader by name rather than
// pretending an adapter exists.
// ---------------------------------------------------------------------------

export type FinanceRollupReaders = Readonly<{
  acquisition: AssetAcquisitionReader;
  policy: DepreciationPolicyReader;
  seatAssignments: SeatAssignmentReader;
  seatPricing: FinanceSeatPricingReader;
  recurringCosts: RecurringCostReader;
  peopleFeedHealth: PeopleFeedHealthReader;
  personLiveStatus: PersonLiveStatusReader;
}>;

const READER_WIRES: readonly Readonly<{ key: keyof FinanceRollupReaders; wire: string }>[] = [
  { key: 'policy', wire: 'N38 (partial-year attribution and depreciation dials — a finance methodology note that does not exist)' },
  { key: 'seatPricing', wire: 'N40 (per-seat unit price from the contract or invoice — not populated by any source today)' },
  { key: 'peopleFeedHealth', wire: 'people-read over hrms (PATH-TO-PRODUCTION § 3.1 — unwired)' },
  { key: 'personLiveStatus', wire: 'people-read over hrms (PATH-TO-PRODUCTION § 3.1 — unwired)' },
  { key: 'acquisition', wire: 'invoice-store purchase evidence (no adapter binds this read to a source yet)' },
  { key: 'seatAssignments', wire: 'licence-engine billed assignments have no finance period/as-of reader bound' },
  { key: 'recurringCosts', wire: 'service-history repair costs and warranty coverage costs (no adapter binds this read to a source yet)' },
];

function refuseReader(key: keyof FinanceRollupReaders, wire: string): never {
  throw new Error(`NEEDS_LIVE_WIRE: finance-rollup reader '${key}' has no live source — ${wire}.`);
}

/**
 * Every reader refuses with its own NEEDS_LIVE_WIRE reason (N38, N40, the
 * unwired hrms people feed, the unbound evidence sources). The shape is
 * complete so routes and tests can wire it today; every call refuses at
 * exactly the dial it needs, which is the pattern the rest of src/services
 * follows.
 */
export function needsLiveWireFinanceRollupReaders(): FinanceRollupReaders {
  return {
    policy: needsLiveWireDepreciationPolicyReader(),
    seatPricing: needsLiveWireSeatPricingReader(),
    acquisition: {
      findAssetAcquisition: async () => refuseReader('acquisition', 'invoice-store purchase evidence (no adapter binds this read to a source yet)'),
    },
    seatAssignments: {
      listBilledSeatAssignments: async () => refuseReader('seatAssignments', 'licence-engine billed assignments have no finance period/as-of reader bound'),
    },
    recurringCosts: {
      listRecurringCostLines: async () => refuseReader('recurringCosts', 'service-history repair costs and warranty coverage costs (no adapter binds this read to a source yet)'),
    },
    peopleFeedHealth: {
      getPeopleFeedHealth: async () => refuseReader('peopleFeedHealth', 'people-read over hrms (PATH-TO-PRODUCTION § 3.1 — unwired)'),
    },
    personLiveStatus: {
      getPersonHolderStatus: async () => refuseReader('personLiveStatus', 'people-read over hrms (PATH-TO-PRODUCTION § 3.1 — unwired)'),
    },
  };
}

export type FinanceRollup = Readonly<{
  getBookValue(input: BookValueInput, now?: Date): Promise<BookValue>;
  getFleetRunRate(input: FleetRunRateInput, now?: Date): Promise<FleetRunRate>;
  getOrphanSpend(input: OrphanSpendInput, now?: Date): Promise<OrphanList>;
}>;

/**
 * Binds the three S7 reads to their readers. An absent reader is named and
 * refused — this factory never substitutes a pretend adapter for a missing
 * input (N38, N40 and the people feed are all still live wires).
 */
export function createFinanceRollup(readers: Partial<FinanceRollupReaders> | null | undefined): FinanceRollup {
  if (!readers) {
    throw new FinanceRollupReadersUnavailableError(
      `createFinanceRollup refusal: no readers supplied. Every reader is still a live wire — ${READER_WIRES.map((w) => `${w.key}: ${w.wire}`).join('; ')}.`,
    );
  }
  const missing = READER_WIRES.filter((wire) => readers[wire.key] === undefined || readers[wire.key] === null);
  if (missing.length > 0) {
    throw new FinanceRollupReadersUnavailableError(
      `createFinanceRollup refusal: absent readers — ${missing.map((w) => `${w.key} (${w.wire})`).join('; ')}. Supply needsLiveWireFinanceRollupReaders()'s refusing readers, or the real adapters; a missing input is never pretended into existence.`,
    );
  }
  const bound = readers as FinanceRollupReaders;
  return {
    getBookValue: (input, now) => getBookValue({ acquisition: bound.acquisition, policy: bound.policy }, input, now),
    getFleetRunRate: (input, now) =>
      getFleetRunRate({ seatAssignments: bound.seatAssignments, seatPricing: bound.seatPricing, recurringCosts: bound.recurringCosts }, input, now),
    getOrphanSpend: (input, now) =>
      getOrphanSpend(
        {
          peopleFeedHealth: bound.peopleFeedHealth,
          seatAssignments: bound.seatAssignments,
          seatPricing: bound.seatPricing,
          personLiveStatus: bound.personLiveStatus,
        },
        input,
        now,
      ),
  };
}
