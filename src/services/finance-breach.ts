// C60 — approval-time Finance budget breach evaluation. The record informs the
// Finance approver; no outcome approves, rejects or blocks (money.md E9).
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { requestPortalTx, createCatalogDb } from '../db/adapters/door-adapters.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { spendForKey } from './finance-spend-reader.js';
import { resolveSkuCategory, SKU_CATEGORY_MAPPING_GAP } from './finance-sku-category.js';
import { readPortalRequest, isRequestOperator, getRequestStamp, RequestAccessError } from './request-workflow.js';
import { resolveCurrentSkuVersion, CatalogVersionNotFoundError, type SkuCode } from './catalog.js';
import { recordAuditEvent } from './audit-log.js';
import { indiaDateFromInstant, indiaFyQuarterForDate } from '../shared/india-time.js';

export const BREACH_OUTCOME = { within: 5110, breach: 5120, unavailable: 5130 } as const;
export class FinanceBreachRefusedError extends Error {
  constructor(message: string, readonly statusCode = 422) { super(message); this.name = 'FinanceBreachRefusedError'; }
}
const refuse = (message: string, code = 422): never => { throw new FinanceBreachRefusedError(message, code); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) return refuse('A recorded UUID is required', 400); return value.toLowerCase();
}
export type BreachCommand = Readonly<{ idempotency_key: string; expected_leg_event_id: string }>;
export function parseBreachCommand(input: unknown): BreachCommand {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return refuse('Invalid breach evaluation', 400);
  const r = input as Record<string, unknown>;
  if (Object.keys(r).sort().join(',') !== 'expected_leg_event_id,idempotency_key' || typeof r.expected_leg_event_id !== 'string' || !/^[1-9][0-9]{0,17}$/.test(r.expected_leg_event_id))
    return refuse('Evaluation takes only an attempt key and the Finance leg it was read against', 400);
  return { idempotency_key: uuid(r.idempotency_key), expected_leg_event_id: r.expected_leg_event_id };
}

export type BreachFigures = Readonly<{ budget_paise: bigint | null; actual_paise: bigint | null; committed_paise: bigint | null; unit_price_paise: bigint | null }>;
/** Integer-paise arithmetic only. Any absent figure or named missing input yields 5130, never a zero. */
export function breachOutcome(figures: BreachFigures, missing: readonly string[]) {
  const { budget_paise: budget, actual_paise: actual, committed_paise: committed, unit_price_paise: price } = figures;
  if (missing.length || budget === null || actual === null || committed === null || price === null) {
    if (!missing.length) throw new Error('An unavailable breach outcome must name its missing input');
    return { outcome_code: BREACH_OUTCOME.unavailable, remaining_before_paise: null, remaining_after_paise: null };
  }
  const before = budget - actual - committed, after = before - price;
  return { outcome_code: after < 0n ? BREACH_OUTCOME.breach : BREACH_OUTCOME.within, remaining_before_paise: before, remaining_after_paise: after };
}

type BudgetKey = Readonly<{ fy: number; quarter: number; category_code: number; location: string }>;
export type FinanceBreachDeps = Readonly<{
  /** Default: the head C72 mapping Finance published, while it is bound to the category publication this evaluation read (C23 N43). An injected resolver is a test seam only. */
  resolveCategory?(q: Queryable, sku_code: number): Promise<number | null>;
  /** Null means Finance spend attribution is not available for the key. Default: the published C59 manifest reader, which names the manifest and its publication. */
  readSpend?(q: Queryable, key: BudgetKey): Promise<Readonly<{ actual_paise: bigint; committed_paise: bigint; manifest_id?: string; publication_id?: string }> | null>;
}>;
/** One read of the published spend for the row stored immutably: a missing or stale manifest is null (5130), never zero. */
async function budgetReaderSpend(q: Queryable, key: BudgetKey): ReturnType<NonNullable<FinanceBreachDeps['readSpend']>> {
  const spend = await spendForKey(q, key);
  return spend.refusal === null ? spend : null;
}
const text = (value: bigint | null): string | null => value === null ? null : value.toString();
const financeReader = (roles: readonly number[]): boolean => roles.some(role => [40, 70].includes(role));

export function createFinanceBreach(db: DbHandle, deps: FinanceBreachDeps = {}) {
  const open = async (q: Queryable, requestId: string, actor: string) => {
    const tx = requestPortalTx(q), viewer = await tx.getPerson(actor, true);
    if (!await tx.workflow.findRequest(requestId)) return refuse('Request not found', 404);
    let read: Awaited<ReturnType<typeof readPortalRequest>> = null;
    try { read = await readPortalRequest({ transaction: work => work(tx) }, requestId, actor); }
    catch (error) {
      // Finance and an evaluation's own author keep reading the record after the request leaves their portal scope; they never evaluate from here.
      if (!(error instanceof RequestAccessError)) throw error;
      const authored = (await q.query('SELECT 1 FROM itam.finance_breach_evaluation WHERE request_id=$1 AND actor_person_id=$2 LIMIT 1', [requestId, actor])).rows.length > 0;
      if (!financeReader(viewer.roles) && !authored) throw error;
    }
    const stamp = read?.stamp ?? await getRequestStamp(tx.workflow, requestId), events = read?.events ?? await tx.workflow.listRequestEvents(requestId);
    const leg = [...events].reverse().find(e => e.event_kind === 'transition' && e.to_state_code === 240);
    const atFinance = stamp.request_state_code === 240 && !!leg;
    const evaluator = !!read && (isRequestOperator(viewer) || read.allowed_actions.includes('approve'));
    return { read, request_state_code: stamp.request_state_code, leg_event_id: atFinance ? String(leg!.event_id) : null, evaluator,
      reader: !read || evaluator || financeReader(viewer.roles) || read.approvers.some(a => a.person_id === actor) };
  };
  return {
    read: async (requestId: string, actor: string) => db.transaction(async q => {
      const id = uuid(requestId), state = await open(q, id, actor);
      if (!state.reader) return refuse('Budget evaluation is limited to Finance, IT and the deciding approver', 403);
      const rows = (await q.query('SELECT receipt FROM itam.finance_breach_evaluation WHERE request_id=$1 ORDER BY evaluated_at DESC,evaluation_id LIMIT 20', [id])).rows;
      return { request_id: id, request_state_code: state.request_state_code, leg_event_id: state.leg_event_id,
        can_evaluate: state.evaluator && state.leg_event_id !== null, evaluations: rows.map(row => row.receipt) };
    }),
    evaluate: async (requestId: string, input: unknown, actor: string) => {
      const id = uuid(requestId), command = parseBreachCommand(input), payload = JSON.stringify({ ...command, request_id: id });
      return db.transaction(async q => {
        await q.query("SELECT pg_advisory_xact_lock(hashtextextended('finance-breach:' || $1,0))", [command.idempotency_key]);
        await requestPortalTx(q).workflow.lockRequest(id);
        // Replay first: a recorded attempt returns its receipt even after its author has left the request's scope.
        const prior = (await q.query('SELECT actor_person_id,request_payload=$2::jsonb AS same,receipt FROM itam.finance_breach_evaluation WHERE idempotency_key=$1', [command.idempotency_key, payload])).rows[0];
        if (prior) { if (prior.actor_person_id !== actor || prior.same !== true) return refuse('Evaluation key belongs to a different attempt', 409); return prior.receipt; }
        const state = await open(q, id, actor), read = state.read;
        if (!state.evaluator || !read) return refuse('Evaluation requires the current Finance approver or active IT authority', 403);
        if (state.leg_event_id === null) return refuse('The request is not at the Finance approval leg', 409);
        if (state.leg_event_id !== command.expected_leg_event_id) return refuse('The Finance leg changed; reload before evaluating', 409);

        const now = new Date((await q.query('SELECT clock_timestamp() AS now')).rows[0].now), missing: string[] = [];
        const { fy, quarter } = indiaFyQuarterForDate(indiaDateFromInstant(now));
        const head = (await q.query('SELECT publication_id,categories,locations FROM itam.finance_source_publication ORDER BY publication_number DESC LIMIT 1')).rows[0] as
          { publication_id: string; categories: { category_code: number }[]; locations: { location: string; location_ids: string[] }[] } | undefined;
        if (!head) missing.push('Published Finance categories and locations');

        const sku = read.request.sku_code;
        let unit_price_paise: bigint | null = null, category_code: number | null = null, sku_mapping_id: string | null = null;
        if (sku === null) missing.push('Catalogue SKU on the request');
        else {
          try { unit_price_paise = (await resolveCurrentSkuVersion(createCatalogDb(q), sku as SkuCode, now)).unit_price_paise; }
          catch (error) { if (!(error instanceof CatalogVersionNotFoundError)) throw error; }
          if (unit_price_paise === null) missing.push(`Current catalogue unit price for SKU ${sku}`);
          if (deps.resolveCategory) { category_code = await deps.resolveCategory(q, sku) ?? null; if (category_code === null) missing.push(SKU_CATEGORY_MAPPING_GAP); }
          else {
            // Resolved against `head`, the publication read above: a mapping bound to any other publication is the named gap, never a category.
            const mapped = await resolveSkuCategory(q, sku, head ? String(head.publication_id) : null);
            if (mapped.missing !== null) missing.push(mapped.missing); else ({ category_code, mapping_id: sku_mapping_id } = mapped);
          }
          if (category_code !== null && head && !head.categories.some(c => c.category_code === category_code)) { missing.push(`Category ${category_code} in the published Finance categories`); category_code = null; sku_mapping_id = null; }
        }

        const pool = [...read.events].reverse().find(e => e.delta.pool_check)?.delta.pool_check as Record<string, unknown> | undefined;
        const city = typeof pool?.office_city === 'string' && pool.office_city.trim() ? pool.office_city.trim() : null;
        let location: string | null = null;
        if (!city) missing.push('Beneficiary office city on the recorded fulfilment check');
        else if (head) {
          const sites = (await q.query('SELECT location_id FROM itam.asset_location WHERE active AND lower(btrim(city))=lower(btrim($1))', [city])).rows.map(r => String(r.location_id));
          const keys = head.locations.filter(l => sites.some(site => l.location_ids.includes(site)));
          if (sites.length && keys.length === 1 && sites.every(site => keys[0]!.location_ids.includes(site))) location = keys[0]!.location;
          else missing.push(`One published Finance location covering every active site in ${city}`);
        }

        let line: { budget_line_id: string; budget_paise: bigint } | null = null, spend: Awaited<ReturnType<typeof budgetReaderSpend>> = null;
        if (category_code !== null && location !== null) {
          const key = { fy, quarter, category_code, location };
          const row = (await q.query('SELECT budget_line_id,budget_paise,currency FROM itam.budget_line WHERE fy=$1 AND quarter=$2 AND category_code=$3 AND location=$4 AND valid_to IS NULL', [fy, quarter, category_code, location])).rows[0];
          if (!row || String(row.currency).trim() !== 'INR') missing.push(`Loaded INR budget line for FY${fy} Q${quarter}, category ${category_code}, ${location}`);
          else {
            line = { budget_line_id: String(row.budget_line_id), budget_paise: BigInt(row.budget_paise) };
            spend = await (deps.readSpend ?? budgetReaderSpend)(q, key);
            if (!spend || spend.actual_paise < 0n || spend.committed_paise < 0n) { spend = null; missing.push('Finance-attributed invoice actuals and purchase-order commitments (C59)'); }
            // The category and location above were resolved against `head`; figures from a manifest bound to a publication committed since then are not this row's figures.
            else if (spend.publication_id !== undefined && spend.publication_id !== String(head!.publication_id)) { spend = null; missing.push('Finance spend manifest (C59) bound to the publication this evaluation read'); }
          }
        }

        const figures = { budget_paise: line?.budget_paise ?? null, actual_paise: spend?.actual_paise ?? null, committed_paise: spend?.committed_paise ?? null, unit_price_paise };
        const outcome = breachOutcome(figures, missing), evaluation_id = randomUUID();
        const facts = { evaluation_id, request_id: id, leg_event_id: state.leg_event_id, outcome_code: outcome.outcome_code, missing_inputs: missing,
          publication_id: head?.publication_id ?? null, spend_manifest_id: spend?.manifest_id ?? null, sku_mapping_id, fy, quarter, category_code, location, budget_line_id: line?.budget_line_id ?? null, sku_code: sku,
          unit_price_paise: text(unit_price_paise), budget_paise: text(figures.budget_paise), actual_paise: text(figures.actual_paise), committed_paise: text(figures.committed_paise),
          remaining_before_paise: text(outcome.remaining_before_paise), remaining_after_paise: text(outcome.remaining_after_paise), currency: 'INR',
          actor_person_id: actor, evaluated_at: now.toISOString() };
        const audit_event_id = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: actor }, 630, 630, evaluation_id, { after: { ...facts, command } }, id, now, now);
        const receipt = { ...facts, audit_event_id };
        await q.query(`INSERT INTO itam.finance_breach_evaluation(evaluation_id,idempotency_key,request_id,leg_event_id,outcome_code,missing_inputs,publication_id,fy,quarter,category_code,location,
          budget_line_id,sku_code,unit_price_paise,budget_paise,actual_paise,committed_paise,remaining_before_paise,remaining_after_paise,currency,actor_person_id,request_payload,receipt,audit_event_id,evaluated_at)
          VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'INR',$20,$21::jsonb,$22::jsonb,$23,$24)`,
        [evaluation_id, command.idempotency_key, id, state.leg_event_id, outcome.outcome_code, JSON.stringify(missing), facts.publication_id, fy, quarter, category_code, location,
          facts.budget_line_id, sku, facts.unit_price_paise, facts.budget_paise, facts.actual_paise, facts.committed_paise, facts.remaining_before_paise, facts.remaining_after_paise,
          actor, payload, JSON.stringify(receipt), audit_event_id, now]);
        return receipt;
      });
    },
  };
}
