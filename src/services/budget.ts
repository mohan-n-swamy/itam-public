// budget (C23a) — the service half of C23's `budget` and `forecast`
// interfaces, cut now that N-STACK is closed (TypeScript on Node) and the
// four tables C23.md's migration partition names (budget_line,
// budget_breach_evaluation, forecast_report, hiring_plan_snapshot) are
// applied in M08 (migrations/M08-readers-and-watchers.up.sql, partition
// C23).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C23.md — the migration partition, its
//     nine carried markers, and the STOP list this file refuses everything
//     named on.
//   specs/001-itam-phase1/lld-sections/23-svc-money.md § `budget`, § `forecast`
//     — the verbatim signatures, fixed definitions and throws this module
//     implements.
//   specs/001-itam-phase1/design/services/money.md §§ 2-3 — E9 (no spend
//     threshold), gate 2.7 (budget_loaded is a first-class state; refuse to
//     be asked before the pool check), gate 3.7 (no blended total, ever).
//   migrations/M08-readers-and-watchers.up.sql — the applied table shapes
//     this file's row types mirror column-for-column.
//   src/shared/money.ts — divideHalfUp: burn percent rounds once, half up,
//     at total, in the single money utility (never re-derived here).
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE or refused by
// construction rather than minted, per C23.md § STOP:
//   - wave_code as an integer. C23.md: "the wave_code integers ... column
//     lands bare — no CHECK, no seed, no alias row" (N53's family,
//     unnumbered). This file never writes or compares an integer wave code;
//     every read crosses the db seam on the word label `ForecastWaveLabel`
//     ('replacement_wave' | 'joiner_wave') and the still-open integer
//     mapping is the db adapter's problem, not invented here — the same
//     word-alias posture request-workflow.ts takes with `actor_role` against
//     `actor_role_code`.
//   - category_code's vocabulary (N43: "populated from finance's own chart
//     of accounts, never invented here"). Carried through as an opaque
//     SMALLINT; never validated against a range or an enum this file would
//     have to make up.
//   - a spend threshold of any kind (E9): no field, no comparison, anywhere
//     below. The breach flag never blocks — FinanceLead approves every purchase.
//   - a stored burn_percent / remaining_paise / projected_overrun_paise
//     column: these are computed at query time from budget_line, invoiced
//     spend and approved-uninvoiced POs on every call, never a stored
//     aggregate (E5) — a backdated invoice changes the answer on the next
//     call with no job to re-run.
//   - a blended forecast total (gate 3.7, "the single most important
//     refusal in this cluster"): ForecastSeries carries exactly two labelled
//     series and no third field a caller could read as a sum.
//   - getReplacementWaveDetail / getJoinerWaveDetail / getForecastVariance,
//     the scheduled compute job and its deadman registration, the S4/S7/S13
//     UI wiring: out of this cut's named scope (lld-services.md §§
//     budget/forecast name only getBudgetPosition and getForecast as the
//     read surfaces this pass implements alongside the two writes).

import { divideHalfUp } from '../shared/money.js';

// ---------------------------------------------------------------------------
// Row shapes — mirrored column-for-column against the applied M08 tables
// (migrations/M08-readers-and-watchers.up.sql, partition C23; verified
// present there before this file was written).
// ---------------------------------------------------------------------------

export type BudgetLineRow = Readonly<{
  budget_line_id: string;
  fy: number;
  quarter: number;
  category_code: number;
  location: string;
  budget_paise: bigint;
  currency: string;
  loaded_by_actor_id: string;
  valid_from: Date;
  valid_to: Date | null;
}>;

export type BudgetBreachEvaluationRow = Readonly<{
  evaluation_id: string;
  request_id: string;
  evaluated_at: Date;
  budget_line_id: string;
  sku_price_available: boolean;
  would_breach: boolean | null;
  budget_paise: bigint | null;
  actual_paise: bigint | null;
  committed_paise: bigint | null;
  remaining_before_paise: bigint | null;
  remaining_after_paise: bigint | null;
  currency: string;
}>;

/**
 * The replacement/joiner integers are unnumbered and unminted (C23.md:
 * "Unnumbered (N53's family) — the wave_code integers ... The column lands
 * bare — no CHECK, no seed, no alias row"). This service never picks one;
 * every db seam crosses on the word label instead, the same posture
 * request-workflow.ts takes with actor_role against actor_role_code.
 */
export type ForecastWaveLabel = 'replacement_wave' | 'joiner_wave';

export type ForecastReportRow = Readonly<{
  fy: number;
  quarter: number;
  sku_code: number;
  location: string;
  wave: ForecastWaveLabel;
  figure_paise: bigint | null;
  currency: string;
  computed_at: Date;
  plan_loaded_on: string | null;
  plan_source: string | null;
  sku_price_available: boolean;
}>;

export type HiringPlanSnapshotRow = Readonly<{
  snapshot_id: string;
  plan_loaded_on: string;
  plan_source: string;
  recorded_at: Date;
}>;

export type ForecastGroupBy = 'quarter' | 'sku' | 'location';

// ---------------------------------------------------------------------------
// The narrow injected db interface — no ssh, no live connection; a fake
// implements this in tests exactly as request-workflow.ts's tests do.
// ---------------------------------------------------------------------------

export type BudgetDb = Readonly<{
  transaction<T>(fn: (tx: BudgetDb) => Promise<T>): Promise<T>;

  /** The one open row (valid_to IS NULL) for the key — money.md § 2.3's write contract, mirrored by budget_line_one_open_per_key_ix. */
  findOpenBudgetLine(
    fy: number,
    quarter: number,
    category_code: number,
    location: string,
  ): Promise<BudgetLineRow | null>;
  insertBudgetLine(row: BudgetLineRow): Promise<void>;
  /** The one lawful UPDATE on budget_line: valid_to from NULL to an instant, nothing else (money.md § 2.3; budget_line_supersede_only trigger). */
  closeBudgetLine(budget_line_id: string, valid_to: Date): Promise<void>;
  // rigor: small — continuation of the already-governed claude-finance swarm lane.
  /** "Budget lines listing: fy, filters -> effective dated budget rows with valid_from, valid_to, owner of the load" (money.md § "budget" read contract). Every row for the fy, superseded or open, newest first — the listing is a history, not just the one open line findOpenBudgetLine already serves. */
  listBudgetLines(fy: number, filters?: Readonly<{ quarter?: number; category_code?: number; location?: string }>): Promise<readonly BudgetLineRow[]>;

  /** Actual = invoiced spend dated by invoice date in the India FY calendar, IST; committed = approved POs with no matching invoice (money.md § "budget").
   *  One read of the current C59 Finance spend manifest for every location asked: all figures come from the named manifest, and settled orders are never
   *  attributed. A missing or stale manifest is NEEDS_LIVE_WIRE, never zero. by_location carries every location asked (Finance's sourced zero included). */
  readPublishedSpend(
    fy: number,
    quarter: number,
    category_code: number,
    locations: readonly string[],
  ): Promise<Readonly<{ manifest_id: string; by_location: ReadonlyMap<string, Readonly<{ actual_paise: bigint; committed_paise: bigint }>> }>>;

  /** budget "refuses to be asked before the pool check" (gate 2.7) — reads request-workflow's own pool-check record. */
  hasPoolCheckRecorded(request_id: string): Promise<boolean>;
  insertBreachEvaluation(row: BudgetBreachEvaluationRow): Promise<void>;

  /** forecast: no hiring-plan snapshot loaded => the joiner wave is unavailable (money.md § "forecast", gate 3.7). */
  findLatestHiringPlanSnapshot(): Promise<HiringPlanSnapshotRow | null>;
  /** Pass-through read of report rows a scheduled batch already computed and stamped — this service derives nothing here (money.md § "forecast": "No forecast figure is ever hand entered"). */
  listForecastReportRows(
    fy: number,
    group_by: ForecastGroupBy,
    wave: ForecastWaveLabel,
  ): Promise<readonly ForecastReportRow[]>;
}>;

// ---------------------------------------------------------------------------
// Errors — thrown verbatim per lld-sections/23-svc-money.md, never softened
// into a validation or a default return.
// ---------------------------------------------------------------------------

export class BudgetNotLoadedError extends Error {}
export class InvalidBudgetAmountError extends Error {}
export class PoolCheckNotRecordedError extends Error {}
export class JoinerWaveUnavailableError extends Error {}
export class InvalidLocationsError extends Error {}
export class MixedCurrencyError extends Error {}

// ---------------------------------------------------------------------------
// getBudgetPosition — computed at query time from lines + actuals, never a
// stored aggregate (E5; C23.md § "Why each element is transcription": "Burn,
// remaining and overrun appear nowhere — never stored, derived at read
// time").
// ---------------------------------------------------------------------------

export type BudgetPosition = Readonly<{
  budget_loaded: true;
  budget_paise: bigint;
  actual_paise: bigint;
  committed_paise: bigint;
  burn_percent: number;
  remaining_paise: bigint;
  /** (actual + committed) − budget, when positive; null otherwise (money.md § "budget": "Projected overrun ... when positive"). */
  projected_overrun_paise: bigint | null;
  currency: string;
  computed_at: Date;
}>;

export async function getBudgetPosition(
  db: BudgetDb,
  fy: number,
  quarter: number,
  category_code: number,
  location: string,
  now: Date = new Date(),
): Promise<BudgetPosition> {
  const line = await openPositiveLine(db, fy, quarter, category_code, location);
  return derivePosition(line, await readSpend(db, fy, quarter, category_code, location), now);
}

async function openPositiveLine(db: BudgetDb, fy: number, quarter: number, category_code: number, location: string): Promise<BudgetLineRow> {
  const line = await db.findOpenBudgetLine(fy, quarter, category_code, location);
  if (!line) {
    throw new BudgetNotLoadedError(
      `budget refusal: no budget line loaded for fy=${fy} quarter=${quarter} category_code=${category_code} location=${location}. An unloaded quarter is a first-class output state, never a zero and never a percentage (money.md § "budget", gate 2.7) — render "no budget loaded for this quarter".`,
    );
  }
  if (line.budget_paise <= 0n) {
    throw new InvalidBudgetAmountError(
      `budget refusal: burn percentage requires a positive budget for location=${location}; budget_paise=${line.budget_paise}. No percentage is invented.`,
    );
  }
  return line;
}

/** Exported for the R16 report reader, so burn, remaining and overrun have one definition. */
export function derivePosition(line: Pick<BudgetLineRow, 'budget_paise' | 'currency'>, spend: Readonly<{ actual_paise: bigint; committed_paise: bigint }>, now: Date): BudgetPosition {
  const { actual_paise, committed_paise } = spend;
  const spent = actual_paise + committed_paise;
  const burn_percent = Number(divideHalfUp(spent * 100n, line.budget_paise));
  const remaining_paise = line.budget_paise - spent;
  const overrun = spent - line.budget_paise;
  return {
    budget_loaded: true,
    budget_paise: line.budget_paise,
    actual_paise,
    committed_paise,
    burn_percent,
    remaining_paise,
    projected_overrun_paise: overrun > 0n ? overrun : null,
    currency: line.currency,
    computed_at: now,
  };
}

async function readSpend(
  db: BudgetDb,
  fy: number,
  quarter: number,
  category_code: number,
  location: string,
): Promise<Readonly<{ actual_paise: bigint; committed_paise: bigint }>> {
  return spendAt(await db.readPublishedSpend(fy, quarter, category_code, [location]), location);
}

function spendAt(spend: Awaited<ReturnType<BudgetDb['readPublishedSpend']>>, location: string) {
  const figures = spend.by_location.get(location);
  // The reader answers every location it was asked; an absent one is a broken reader, never a zero.
  if (!figures) throw new Error(`NEEDS_LIVE_WIRE: published spend manifest ${spend.manifest_id} returned no figure for location=${location}`);
  return figures;
}

// ---------------------------------------------------------------------------
// getAggregateBudgetPosition — S7's "budget across four cities" read
// (HANDOFF-CODEX.md § 2.1: "/api/budget/position is keyed to a single
// location; the design sums four"). Same fy/quarter/category_code across the
// caller's unique nonempty locations; each location is derived exactly as
// getBudgetPosition derives it so its semantics (refusal on an unloaded quarter, never
// a zero) propagate unchanged. The aggregate derives from the summed paise
// exactly once: burn rounds once at the total via divideHalfUp (never an
// average of per-city burns), and projected overrun is recomputed at the
// total so one city's overrun nets against another's headroom. Summing
// unlike currencies is refused outright (money.md § 1: never a blended
// total); so are duplicate or blank locations, which would double-count or
// key on nothing.
// ---------------------------------------------------------------------------

export type AggregateBudgetPosition = Readonly<{
  /** The distinct locations read, in caller order. */
  locations: readonly string[];
  /** One BudgetPosition per location, same order as `locations`. */
  per_location: readonly BudgetPosition[];
  /** The total derived once from the summed paise — never a sum of per-location derived fields. */
  aggregate: BudgetPosition;
  computed_at: Date;
}>;

export async function getAggregateBudgetPosition(
  db: BudgetDb,
  fy: number,
  quarter: number,
  category_code: number,
  locations: readonly string[],
  now: Date = new Date(),
): Promise<AggregateBudgetPosition> {
  if (locations.length === 0) {
    throw new InvalidLocationsError(
      `aggregate budget refusal: no locations supplied for fy=${fy} quarter=${quarter} category_code=${category_code} — an aggregate over nothing is a refusal, never a zero.`,
    );
  }
  const blank = locations.find((location: string): boolean => location.trim() === '');
  if (blank !== undefined) {
    throw new InvalidLocationsError(
      'aggregate budget refusal: a blank location names no budget line key — fix the caller, do not aggregate over an empty name.',
    );
  }
  if (new Set(locations).size !== locations.length) {
    throw new InvalidLocationsError(
      `aggregate budget refusal: duplicate location in [${locations.join(', ')}] — summing a city twice double-counts its budget and spend.`,
    );
  }

  // Lines first, so an unloaded city stays the named refusal; then ONE spend read, so every city's figures come from one manifest.
  const lines = await Promise.all(locations.map((location: string) => openPositiveLine(db, fy, quarter, category_code, location)));
  const spend = await db.readPublishedSpend(fy, quarter, category_code, locations);
  const per_location = lines.map((line, i): BudgetPosition => derivePosition(line, spendAt(spend, locations[i]!), now));

  const currency = per_location[0].currency;
  const foreign = per_location.find((position: BudgetPosition): boolean => position.currency !== currency);
  if (foreign) {
    throw new MixedCurrencyError(
      `aggregate budget refusal: locations mix currencies (${currency} and ${foreign.currency}) — unlike currencies are never summed (money.md § 1).`,
    );
  }

  let budget_paise = 0n;
  let actual_paise = 0n;
  let committed_paise = 0n;
  for (const position of per_location) {
    budget_paise += position.budget_paise;
    actual_paise += position.actual_paise;
    committed_paise += position.committed_paise;
  }
  const spent = actual_paise + committed_paise;
  const overrun = spent - budget_paise;

  return {
    locations,
    per_location,
    aggregate: {
      budget_loaded: true,
      budget_paise,
      actual_paise,
      committed_paise,
      burn_percent: Number(divideHalfUp(spent * 100n, budget_paise)),
      remaining_paise: budget_paise - spent,
      projected_overrun_paise: overrun > 0n ? overrun : null,
      currency,
      computed_at: now,
    },
    computed_at: now,
  };
}

// ---------------------------------------------------------------------------
// checkBreachForRequest — the flag never blocks (money.md § "budget": "FinanceLead
// approves every purchase regardless of size"). An unpriced SKU renders
// would_breach null, never a zero (would read as within budget) and never a
// breach (trains the approver to ignore the flag).
// ---------------------------------------------------------------------------

export type CheckBreachInput = Readonly<{
  request_id: string;
  /** Caller-resolved unit price; null when the SKU has not reached a priced Current row (CAPABILITY-CATALOGUE-FINANCE.md D4/N37 — never resolved by inventing a price here). */
  sku_unit_price_paise: bigint | null;
  /**
   * fy is not named in lld-services.md's checkBreachForRequest signature,
   * but budget_line's key is (fy, quarter, category_code, location)
   * (migrations/M08 partition C23) — the lookup is impossible without it, so
   * it is carried as a required parameter here rather than guessed at.
   */
  fy: number;
  quarter: number;
  category_code: number;
  location: string;
}>;

export type BreachCheck = Readonly<{
  sku_price_available: boolean;
  would_breach: boolean | null;
  budget_line_id: string;
  /** The figures at this instant (money.md § "budget": "the figures at that instant"), carried through so recordBreachEvaluation persists them exactly, never re-derived later. */
  budget_paise: bigint;
  actual_paise: bigint;
  committed_paise: bigint;
  remaining_before_paise: bigint;
  remaining_after_paise: bigint | null;
  currency: string;
  computed_at: Date;
}>;

export async function checkBreachForRequest(
  db: BudgetDb,
  input: CheckBreachInput,
  now: Date = new Date(),
): Promise<BreachCheck> {
  if (!(await db.hasPoolCheckRecorded(input.request_id))) {
    throw new PoolCheckNotRecordedError(
      `budget refusal: request '${input.request_id}' has no recorded pool-check result. budget refuses to be asked before the pool check (money.md § "budget", gate 2.7) — if pool-read is unavailable the request waits, it does not escalate to finance.`,
    );
  }
  const line = await db.findOpenBudgetLine(input.fy, input.quarter, input.category_code, input.location);
  if (!line) {
    throw new BudgetNotLoadedError(
      `budget refusal: no budget line loaded for fy=${input.fy} quarter=${input.quarter} category_code=${input.category_code} location=${input.location} — there is nothing for request '${input.request_id}' to breach against (money.md § "budget", gate 2.7).`,
    );
  }
  const { actual_paise, committed_paise } = await readSpend(db, input.fy, input.quarter, input.category_code, input.location);
  const remaining_before_paise = line.budget_paise - (actual_paise + committed_paise);
  const sku_price_available = input.sku_unit_price_paise !== null;

  if (!sku_price_available) {
    return {
      sku_price_available: false,
      would_breach: null,
      budget_line_id: line.budget_line_id,
      budget_paise: line.budget_paise,
      actual_paise,
      committed_paise,
      remaining_before_paise,
      remaining_after_paise: null,
      currency: line.currency,
      computed_at: now,
    };
  }

  const remaining_after_paise = remaining_before_paise - input.sku_unit_price_paise!;
  return {
    sku_price_available: true,
    would_breach: remaining_after_paise < 0n,
    budget_line_id: line.budget_line_id,
    budget_paise: line.budget_paise,
    actual_paise,
    committed_paise,
    remaining_before_paise,
    remaining_after_paise,
    currency: line.currency,
    computed_at: now,
  };
}

// ---------------------------------------------------------------------------
// loadBudgetLine — a load is an insert; superseding closes the old row's
// valid_to and inserts a new one, nothing edited in place (money.md § 2.3).
// ---------------------------------------------------------------------------

export type LoadBudgetLineInput = Readonly<{
  budget_line_id: string;
  fy: number;
  quarter: number;
  category_code: number;
  location: string;
  budget_paise: bigint;
  currency?: string;
  loaded_by_actor_id: string;
  valid_from?: Date;
}>;

// rigor: small — continuation of the already-governed claude-finance swarm lane.
/** Pass-through of BudgetDb.listBudgetLines — this service derives nothing here, matching listForecastReportRows' own posture (money.md: "no forecast figure is ever hand entered"). */
export async function listBudgetLines(
  db: BudgetDb,
  fy: number,
  filters?: Readonly<{ quarter?: number; category_code?: number; location?: string }>,
): Promise<readonly BudgetLineRow[]> {
  return db.listBudgetLines(fy, filters);
}

export async function loadBudgetLine(db: BudgetDb, input: LoadBudgetLineInput): Promise<void> {
  const valid_from = input.valid_from ?? new Date();
  await db.transaction(async (tx: BudgetDb): Promise<void> => {
    const existing = await tx.findOpenBudgetLine(input.fy, input.quarter, input.category_code, input.location);
    if (existing) {
      await tx.closeBudgetLine(existing.budget_line_id, valid_from);
    }
    await tx.insertBudgetLine({
      budget_line_id: input.budget_line_id,
      fy: input.fy,
      quarter: input.quarter,
      category_code: input.category_code,
      location: input.location,
      budget_paise: input.budget_paise,
      currency: input.currency ?? 'INR',
      loaded_by_actor_id: input.loaded_by_actor_id,
      valid_from,
      valid_to: null,
    });
  });
}

// ---------------------------------------------------------------------------
// recordBreachEvaluation — append-only (budget_breach_evaluation_append_only
// trigger); "if the append fails, the approval card is not sent" (gate 2.7)
// is the caller's transaction, this function just makes the one write.
// ---------------------------------------------------------------------------

export type RecordBreachEvaluationInput = Readonly<{
  evaluation_id: string;
  request_id: string;
  budget_line_id: string;
  check: BreachCheck;
  evaluated_at?: Date;
}>;

export async function recordBreachEvaluation(db: BudgetDb, input: RecordBreachEvaluationInput): Promise<void> {
  const { check } = input;
  if (!check.sku_price_available && check.would_breach !== null) {
    throw new Error(
      'budget refusal: an unpriced evaluation must carry would_breach = null (breach_unpriced_is_null, migrations/M08 partition C23) — never a zero and never a breach.',
    );
  }
  await db.insertBreachEvaluation({
    evaluation_id: input.evaluation_id,
    request_id: input.request_id,
    evaluated_at: input.evaluated_at ?? new Date(),
    budget_line_id: input.budget_line_id,
    sku_price_available: check.sku_price_available,
    would_breach: check.would_breach,
    budget_paise: check.budget_paise,
    actual_paise: check.actual_paise,
    committed_paise: check.committed_paise,
    remaining_before_paise: check.remaining_before_paise,
    remaining_after_paise: check.remaining_after_paise,
    currency: check.currency,
  });
}

// ---------------------------------------------------------------------------
// getForecast — two labelled series, never blended (gate 3.7, "the single
// most important refusal in this cluster"). A read-only pass-through of the
// scheduled batch's own report rows; this function derives nothing.
// ---------------------------------------------------------------------------

export type ForecastSeries = Readonly<{
  replacement_wave: readonly ForecastReportRow[];
  joiner_wave: readonly ForecastReportRow[];
  plan_loaded_on: string;
  plan_source: string;
  computed_at: Date;
}>;

export async function getForecast(
  db: BudgetDb,
  fy: number,
  group_by: ForecastGroupBy,
  now: Date = new Date(),
): Promise<ForecastSeries> {
  const snapshot = await db.findLatestHiringPlanSnapshot();
  if (!snapshot) {
    throw new JoinerWaveUnavailableError(
      `forecast refusal: no hiring-plan snapshot loaded for fy=${fy}. The joiner wave renders "unavailable", never 0 (money.md § "forecast", gate 3.7) — hiring-plan format and cadence are NEEDS_LIVE_WIRE (owner: PeopleLead; artifact does not exist).`,
    );
  }
  const [replacement_wave, joiner_wave] = await Promise.all([
    db.listForecastReportRows(fy, group_by, 'replacement_wave'),
    db.listForecastReportRows(fy, group_by, 'joiner_wave'),
  ]);
  return {
    replacement_wave,
    joiner_wave,
    plan_loaded_on: snapshot.plan_loaded_on,
    plan_source: snapshot.plan_source,
    computed_at: now,
  };
}
