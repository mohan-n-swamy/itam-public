import type { DbHandle } from '../db/pool.js';
import { createFinanceBudgetPublication, FinanceBudgetRefusedError } from './finance-budget-publication.js';
// rigor: small — continuation of the already-governed claude-finance swarm
// lane. root-feedback.md (2026-09-07): recovery-case is an explicit Phase1
// cut; this file carries no recovery dependency. root-feedback.md
// (2026-09-08): supply real source-backed readers and use
// readPublishedPolicy's new decisionAt parameter for genuine historical
// reads instead of refusing every earlier publication outright.
//
// finance-portal — S13 Finance's thin read/write surface over facts other
// services already own. This service writes no domain facts of its own and
// duplicates no rollup: TCO, book value, budget position and forecast are
// read through finance-rollup.ts and budget.ts exactly as they already are,
// unmodified (money-routes.ts already wires those GETs). What this file
// adds, on the CURRENT actual schema, no cut component and no new table:
//
//   1. getAcquisitionFact — one asset's acquisition fact, bound to its
//      source (invoice-store's document row via finance-rollup's own
//      AssetAcquisitionReader, now backed by a real adapter in
//      money-adapters.ts), refusing on a source mismatch rather than
//      returning a figure whose provenance does not match what the caller
//      asked for (money.md gate 1.7: "a figure with no evidence row is not
//      rendered").
//   2. getHistoricalPolicyBoundary — the effective-dated policy read for a
//      given as-of date, via root-owned readPublishedPolicy(tx, decisionAt?),
//      which now takes a real historical instant (root-feedback.md,
//      2026-09-08: "readPublishedPolicy(tx, decisionAt?:Date) now supports
//      historical instant: use it instead of refusing any earlier
//      publication when real historical versions exist"). Returns the
//      version actually in force at as_of when the publication chain
//      reaches that far back; unavailable, with a stated reason, only when
//      no version was yet published by that date.
//   3. loadFinanceBudgetLine — delegates source-backed writes through C53;
//      the legacy BudgetDb-only path cannot supply publication evidence.
//   4. evaluateAndRecordBreach — a designed refusal: the caller-scoped check
//      is replaced by finance-breach.ts (C60), which resolves scope itself.
//
// NOTE: recovery-case (design/services/recovery-case.md, C29) is an
// explicit Phase1 cut (specs/001-itam-phase1/C29-CUT-PHASE1.md, R31,
// 2026-08-24) — "This component is not built in Phase 1, and neither is
// S43 Damage Recovery." This file carries no recovery dependency.

import type { Queryable } from '../db/pool.js';
import type { PolicyVersion } from './policy-publication.js';
import { readPublishedPolicy } from './policy-publication.js';
import type { AssetAcquisition, AssetAcquisitionReader } from './finance-rollup.js';
import { parseIndiaDate, INDIA_TIME_ZONE } from '../shared/india-time.js';
import type { BudgetDb, BreachCheck } from './budget.js';
import type { CatalogDb, SkuCode } from './catalog.js';

export class FinancePortalRefusedError extends Error {
  constructor(name: string, readonly statusCode = 409) { super(name); this.name = name; }
}

// -----------------------------------------------------------------------
// 1. Acquisition fact, source-bound
// -----------------------------------------------------------------------

export type AcquisitionFactInput = Readonly<{
  asset_id: string;
  /** The caller's expected evidence source, e.g. an invoice/document id the caller already has in hand from a different read. When supplied, it must match the acquisition's own provenance string or the read refuses. */
  expected_source_reference?: string;
}>;

export async function getAcquisitionFact(
  reader: AssetAcquisitionReader,
  input: AcquisitionFactInput,
): Promise<AssetAcquisition> {
  if (!input.asset_id.trim()) {
    throw new FinancePortalRefusedError('MissingAssetIdError: getAcquisitionFact requires a nonblank asset_id.', 422);
  }
  const fact = await reader.findAssetAcquisition(input.asset_id);
  if (!fact) {
    throw new FinancePortalRefusedError(
      `AcquisitionFactUnavailableError: no acquisition evidence for asset '${input.asset_id}'. A figure with no evidence row is not rendered (money.md § 1.7).`,
      422,
    );
  }
  if (input.expected_source_reference !== undefined && fact.provenance !== input.expected_source_reference) {
    throw new FinancePortalRefusedError(
      `AcquisitionSourceMismatchError: caller expected evidence '${input.expected_source_reference}' but the acquisition fact for asset '${input.asset_id}' is provenanced to '${fact.provenance}'. A figure is never served against a different source than the one the caller verified.`,
    );
  }
  return fact;
}

// -----------------------------------------------------------------------
// 2. Historical policy boundary — genuine as-of read via
// readPublishedPolicy's decisionAt parameter.
// -----------------------------------------------------------------------

export type HistoricalPolicyBoundaryInput = Readonly<{ as_of: string }>;
export type HistoricalPolicyBoundaryResult =
  | Readonly<{ available: true; policy: PolicyVersion }>
  | Readonly<{ available: false; as_of: string; reason: string }>;

const INDIA_OFFSET_MINUTES = 330; // Asia/Kolkata is a fixed +05:30 offset, never DST — same fact india-time.ts's own INDIA_OFFSET_MINUTES encodes.

/** The last UTC instant of the given IST calendar day (23:59:59.999 IST). */
function endOfIndiaDayUtc(as_of: string): Date {
  const { year, month, day } = parseIndiaDate(as_of);
  const startOfNextIndiaDayUtcMillis = Date.UTC(year, month - 1, day + 1) - INDIA_OFFSET_MINUTES * 60_000;
  return new Date(startOfNextIndiaDayUtcMillis - 1);
}

/**
 * Returns the policy version in force at `as_of` (end of that IST calendar
 * day), read through readPublishedPolicy's decisionAt parameter — a genuine
 * historical read, not a same-day-only confirmation. `available: false`
 * only when no version had been published by that instant at all.
 */
export async function getHistoricalPolicyBoundary(
  tx: Queryable,
  input: HistoricalPolicyBoundaryInput,
): Promise<HistoricalPolicyBoundaryResult> {
  const decisionAt = endOfIndiaDayUtc(input.as_of);
  const version = await readPublishedPolicy(tx, decisionAt);
  if (!version) {
    return {
      available: false,
      as_of: input.as_of,
      reason: `No policy version was published by ${input.as_of} (${INDIA_TIME_ZONE}); the publication chain does not reach back that far.`,
    };
  }
  return { available: true, policy: version };
}

// -----------------------------------------------------------------------
// 3. Budget line load — the write half money-routes.ts never exposed.
// -----------------------------------------------------------------------

// rigor: small
export type LoadFinanceBudgetLineInput = Readonly<{
  fy: number;
  quarter: number;
  category_code: number;
  location: string;
  budget_paise: bigint;
  currency?: string;
  loaded_by_actor_id: string;
  /**
   * Required (root-feedback.md, 2026-09-08, third pass): "a retry must not
   * supersede twice. Require an idempotency_key on the command; on replay
   * with the identical command return the original receipt (same line id)
   * and on a differing command with the same key refuse with a conflict
   * error."
   */
  idempotency_key: string;
  source_id?: string; document_id?: string; publication_id?: string; expected_budget_line_id?: string | null; reason?: string;
}>;

export async function loadFinanceBudgetLine(
  _db: BudgetDb | DbHandle,
  _input: LoadFinanceBudgetLineInput,
): Promise<Readonly<{ budget_line_id: string }>> {
  if ('query' in _db) {
    try {
      const receipt = await createFinanceBudgetPublication(_db).execute({ operation:'load_budget_line', idempotency_key:_input.idempotency_key,
        reason:_input.reason, source_id:_input.source_id, document_id:_input.document_id, publication_id:_input.publication_id,
        expected_budget_line_id:_input.expected_budget_line_id, fy:_input.fy, quarter:_input.quarter, category_code:_input.category_code,
        location:_input.location, budget_paise:_input.budget_paise.toString(), currency:_input.currency ?? 'INR' }, _input.loaded_by_actor_id);
      return { budget_line_id: String(receipt.budget_line_id) };
    } catch (error) { if (error instanceof FinanceBudgetRefusedError) throw new FinancePortalRefusedError(error.message,error.statusCode); throw error; }
  }
  throw new FinancePortalRefusedError(
    'LegacyBudgetLoadRefused: this route cannot carry the source document, publication and expected-head evidence a budget load requires. Load the line with the load_budget_line operation on POST /api/finance-portal/operations; budget line was not written.',
    422,
  );
}

// -----------------------------------------------------------------------
// 4. Caller-scoped breach check is refused by design. finance-breach.ts (C60)
// evaluates at the Finance approval leg from the request and published
// sources, with the named human's audit in the same transaction.
// -----------------------------------------------------------------------

// rigor: small
export type EvaluateAndRecordBreachInput = Readonly<{
  request_id: string;
  /**
   * The unit price is always derived server-side from the published
   * catalogue (below), never accepted from the caller (root-feedback.md,
   * 2026-09-08, third pass: "refuse a caller-supplied
   * sku_unit_price_paise (remove it from the route schema or reject when
   * present)").
   */
  sku_code: SkuCode;
  fy: number;
  quarter: number;
  category_code: number;
  location: string;
}>;

export async function evaluateAndRecordBreach(
  _db: BudgetDb,
  _catalog: CatalogDb,
  _input: EvaluateAndRecordBreachInput,
  _now: Date = new Date(),
): Promise<BreachCheck> {
  throw new FinancePortalRefusedError(
    'CallerScopedBreachCheckRefused: budget period, category, location and price are resolved from the request and published Finance sources, never from the caller. Evaluate at the Finance approval leg with POST /api/requests/:requestId/finance-breach (C60); evaluation was not written.',
    422,
  );
}
