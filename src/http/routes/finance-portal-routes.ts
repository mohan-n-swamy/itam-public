// rigor: small — corrected-scope slice inside the already-governed
// claude-finance swarm lane (recovery-case routes removed per
// root-feedback.md, 2026-09-07: recovery-case is an explicit Phase1 cut).
//
// finance-portal-routes — the HTTP surface for finance-portal.ts, in the
// money-routes.ts house pattern: deps carry curried service-level functions
// with their db already bound, routes validate/call/map, and no route
// touches a db or adapter directly. Every route resolves the caller through
// deps.resolvePerson(request) first; an unauthenticated caller never
// reaches a service. *_paise fields cross as decimal strings (bigint does
// not survive JSON).

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
// rigor: small — continuation of the already-governed claude-finance swarm lane.
import type { AssetAcquisition } from '../../services/finance-rollup.js';
import type { HistoricalPolicyBoundaryResult } from '../../services/finance-portal.js';
import type { BreachCheck, BudgetLineRow } from '../../services/budget.js';
// rigor: small — root-feedback.md (2026-09-08, third pass): breach-check no longer accepts a caller-supplied price; the route body now names a SKU instead.
import type { SkuCode } from '../../services/catalog.js';

export type FinancePortalRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;

  // rigor: small — continuation of the already-governed claude-finance swarm lane.
  getAcquisitionFact(input: Readonly<{ asset_id: string; expected_source_reference?: string }>): Promise<AssetAcquisition>;
  getHistoricalPolicyBoundary(input: Readonly<{ as_of: string }>): Promise<HistoricalPolicyBoundaryResult>;

  /** budget.ts listBudgetLines, db bound. money.md's "Budget lines listing" read contract. */
  listFinanceBudgetLines(fy: number, filters?: Readonly<{ quarter?: number; category_code?: number; location?: string }>): Promise<readonly BudgetLineRow[]>;

  /** finance-portal.ts loadFinanceBudgetLine, db bound. The legacy body cannot carry publication evidence, so the service refuses by design (422) and names POST /api/finance-portal/operations. */
  loadFinanceBudgetLine(input: Readonly<{
    fy: number; quarter: number; category_code: number; location: string;
    budget_paise: bigint; currency?: string; loaded_by_actor_id: string; idempotency_key: string;
  }>): Promise<Readonly<{ budget_line_id: string }>>;

  /** finance-portal.ts evaluateAndRecordBreach, db + catalog bound. Refuses caller-supplied scope by design (422); C60 evaluates at POST /api/requests/:requestId/finance-breach. */
  evaluateAndRecordBreach(input: Readonly<{
    request_id: string; sku_code: SkuCode;
    fy: number; quarter: number; category_code: number; location: string;
  }>): Promise<BreachCheck>;
}>;

function paiseString(value: bigint): string {
  return value.toString();
}

function paiseStringOrNull(value: bigint | null): string | null {
  return value === null ? null : value.toString();
}

function serializeAcquisition(fact: AssetAcquisition): Readonly<Record<string, unknown>> {
  return {
    asset_id: fact.asset_id,
    asset_class: fact.asset_class,
    acquisition_paise: paiseString(fact.acquisition_paise),
    currency: fact.currency,
    purchase_date: fact.purchase_date,
    in_service_date: fact.in_service_date,
    provenance: fact.provenance,
  };
}

// rigor: small — continuation of the already-governed claude-finance swarm lane.
function serializeBudgetLine(row: BudgetLineRow): Readonly<Record<string, unknown>> {
  return {
    budget_line_id: row.budget_line_id,
    fy: row.fy,
    quarter: row.quarter,
    category_code: row.category_code,
    location: row.location,
    budget_paise: paiseString(row.budget_paise),
    currency: row.currency,
    loaded_by_actor_id: row.loaded_by_actor_id,
    valid_from: row.valid_from.toISOString(),
    valid_to: row.valid_to === null ? null : row.valid_to.toISOString(),
  };
}

function serializePolicyBoundary(result: HistoricalPolicyBoundaryResult): Readonly<Record<string, unknown>> {
  if (!result.available) return { available: false, as_of: result.as_of, reason: result.reason };
  return {
    available: true,
    policy: {
      version_id: result.policy.version_id,
      publication_number: result.policy.publication_number,
      effective_on: result.policy.effective_on,
      effective_at: result.policy.effective_at,
      published_at: result.policy.published_at,
      published_by: result.policy.published_by,
      reason: result.policy.reason,
      values: result.policy.values,
    },
  };
}

function serializeBreachCheck(check: BreachCheck): Readonly<Record<string, unknown>> {
  return {
    sku_price_available: check.sku_price_available,
    would_breach: check.would_breach,
    budget_line_id: check.budget_line_id,
    budget_paise: paiseString(check.budget_paise),
    actual_paise: paiseString(check.actual_paise),
    committed_paise: paiseString(check.committed_paise),
    remaining_before_paise: paiseString(check.remaining_before_paise),
    remaining_after_paise: paiseStringOrNull(check.remaining_after_paise),
    currency: check.currency,
    computed_at: check.computed_at.toISOString(),
  };
}

function sendMappedError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof Error && err.message.includes('NEEDS_LIVE_WIRE')) {
    return reply.status(501).send({ error: err.message });
  }
  if (err instanceof Error && err.constructor.name.endsWith('Error') && err.constructor.name !== 'Error') {
    const status = 'statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 409;
    return reply.status(status).send({ error: err.constructor.name, message: err.message });
  }
  return reply.status(500).send({ error: 'internal_server_error' });
}

const errorResponseSchema = {
  type: 'object', required: ['error'], properties: { error: { type: 'string' }, message: { type: 'string' } },
} as const;

export function registerFinancePortalRoutes(app: FastifyInstance, deps: FinancePortalRouteDeps): void {
  const responses = { 409: errorResponseSchema, 422: errorResponseSchema, 501: errorResponseSchema, 500: errorResponseSchema } as const;

  app.get<{ Querystring: { asset_id: string; expected_source_reference?: string } }>(
    '/api/finance-portal/acquisition',
    {
      schema: {
        querystring: {
          type: 'object', additionalProperties: false, required: ['asset_id'],
          properties: { asset_id: { type: 'string', minLength: 1 }, expected_source_reference: { type: 'string', minLength: 1 } },
        },
        response: { 200: { type: 'object', additionalProperties: true }, ...responses },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const fact = await deps.getAcquisitionFact(request.query);
        return reply.status(200).send(serializeAcquisition(fact));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );

  app.get<{ Querystring: { as_of: string } }>(
    '/api/finance-portal/policy-boundary',
    {
      schema: {
        querystring: { type: 'object', additionalProperties: false, required: ['as_of'], properties: { as_of: { type: 'string', format: 'date' } } },
        response: { 200: { type: 'object', additionalProperties: true }, ...responses },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        return reply.status(200).send(serializePolicyBoundary(await deps.getHistoricalPolicyBoundary(request.query)));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );

  // rigor: small — continuation of the already-governed claude-finance
  // swarm lane. GET /api/finance-portal/budget-lines — money.md's "Budget
  // lines listing" read contract: fy + optional filters -> every effective-
  // dated row (open and superseded), newest first.
  app.get<{ Querystring: { fy: string; quarter?: string; category_code?: string; location?: string } }>(
    '/api/finance-portal/budget-lines',
    {
      schema: {
        querystring: {
          type: 'object', additionalProperties: false, required: ['fy'],
          properties: {
            fy: { type: 'string', pattern: '^\\d+$' },
            quarter: { type: 'string', pattern: '^[1-4]$' },
            category_code: { type: 'string', pattern: '^\\d+$' },
            location: { type: 'string', minLength: 1 },
          },
        },
        response: { 200: { type: 'array' }, ...responses },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const q = request.query;
        const rows = await deps.listFinanceBudgetLines(Number(q.fy), {
          quarter: q.quarter === undefined ? undefined : Number(q.quarter),
          category_code: q.category_code === undefined ? undefined : Number(q.category_code),
          location: q.location,
        });
        return reply.status(200).send(rows.map(serializeBudgetLine));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );

  // POST /api/finance-portal/budget-lines — mounted so clients receive the
  // designed 422 refusal naming POST /api/finance-portal/operations, the
  // only route that carries publication evidence. No write occurs here.
  app.post<{ Body: { fy: number; quarter: number; category_code: number; location: string; budget_paise: string; currency?: string; idempotency_key: string } }>(
    '/api/finance-portal/budget-lines',
    {
      schema: {
        body: {
          type: 'object', additionalProperties: false,
          required: ['fy', 'quarter', 'category_code', 'location', 'budget_paise', 'idempotency_key'],
          properties: {
            fy: { type: 'integer' }, quarter: { type: 'integer', minimum: 1, maximum: 4 },
            category_code: { type: 'integer' }, location: { type: 'string', minLength: 1 },
            budget_paise: { type: 'string', pattern: '^\\d+$' }, currency: { type: 'string', pattern: '^[A-Z]{3}$' },
            // rigor: small — root-feedback.md (2026-09-08, third pass): "Require an idempotency_key on the command."
            idempotency_key: { type: 'string', minLength: 1 },
          },
        },
        response: {
          201: { type: 'object', additionalProperties: false, required: ['budget_line_id'], properties: { budget_line_id: { type: 'string' } } },
          ...responses,
        },
      },
    },
    async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const b = request.body;
        const result = await deps.loadFinanceBudgetLine({
          fy: b.fy, quarter: b.quarter, category_code: b.category_code, location: b.location,
          budget_paise: BigInt(b.budget_paise), currency: b.currency, loaded_by_actor_id: personId,
          idempotency_key: b.idempotency_key,
        });
        return reply.status(201).send(result);
      } catch (err) { return sendMappedError(reply, err); }
    },
  );

  // POST /api/finance-portal/breach-check — mounted so clients receive the
  // designed 422 refusal: caller-supplied scope is never evaluated. C60
  // evaluates at POST /api/requests/:requestId/finance-breach.
  // rigor: small — root-feedback.md (2026-09-08, third pass): "refuse a
  // caller-supplied sku_unit_price_paise (remove it from the route schema
  // or reject when present)." Removed from the schema entirely; the caller
  // names the SKU, the price is always derived server-side.
  app.post<{ Body: { request_id: string; sku_code: SkuCode; fy: number; quarter: number; category_code: number; location: string } }>(
    '/api/finance-portal/breach-check',
    {
      schema: {
        body: {
          type: 'object', additionalProperties: false,
          required: ['request_id', 'sku_code', 'fy', 'quarter', 'category_code', 'location'],
          properties: {
            request_id: { type: 'string', minLength: 1 },
            sku_code: { type: 'integer', enum: [1, 2, 3, 4] },
            fy: { type: 'integer' }, quarter: { type: 'integer', minimum: 1, maximum: 4 },
            category_code: { type: 'integer' }, location: { type: 'string', minLength: 1 },
          },
        },
        response: { 201: { type: 'object', additionalProperties: true }, ...responses },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const b = request.body;
        const check = await deps.evaluateAndRecordBreach({
          request_id: b.request_id, sku_code: b.sku_code,
          fy: b.fy, quarter: b.quarter, category_code: b.category_code, location: b.location,
        });
        return reply.status(201).send(serializeBreachCheck(check));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );
}
