// money-routes — the thin HTTP surface over budget.ts, finance-facts.ts and
// report-engine.ts (src/http/routes/request-routes.ts's own house pattern:
// deps carry curried SERVICE-level functions with their db already bound,
// never a raw db/adapter). Routes validate, call the injected service, and
// map the result/refusal to an honest HTTP status. No route queries a
// database or an adapter directly.
//
// Money: bigint does not survive JSON, so every *_paise field crosses this
// boundary as a decimal string (documented in each response schema). None of
// this module's routes accept a paise value in the request body/query, so
// the BigInt-parse-or-400 half of the rule has no call site here — request-
// routes.ts's parsePaiseStrings is the one place that half actually fires.
//
// Auth: every route resolves the caller through deps.resolvePerson(request)
// before doing anything else — an unauthenticated caller never reaches a
// service. The resolved person_id is the actor identity for every write
// below (saveSlice's owner_person_id, getDocument's serving actor), never a
// body field.

import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AggregateBudgetPosition, BudgetPosition, ForecastGroupBy, ForecastReportRow, ForecastSeries } from '../../services/budget.js';
import type { ActorRef, CoverageRow, DocumentRow, ServiceEventRow } from '../../services/finance-facts.js';
import {
  SAVED_SLICE_DIMENSIONS,
  type SaveSliceInput,
  type SavedSliceDefinition,
  type SavedSliceDimension,
} from '../../services/report-engine.js';
import { indiaToday } from '../../shared/india-time.js';
import type { BookValue, FleetRunRate, FleetRunRateInput, OrphanList } from '../../services/finance-rollup.js';

export type MoneyRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;

  getAggregateBudgetPosition(input: Readonly<{
    fy: number; quarter: number; category_code: number; locations: readonly string[];
  }>): Promise<AggregateBudgetPosition>;
  getBookValue(input: Readonly<{ asset_id?: string; as_of: string }>): Promise<BookValue>;
  getFleetRunRate(input: FleetRunRateInput): Promise<FleetRunRate>;
  getOrphanSpend(input: Readonly<{ as_of: string }>): Promise<OrphanList>;

  /** budget.ts getBudgetPosition, db bound. Key = (fy, quarter, category_code, location) — the migrations/M08 partition C23 key, no shorthand alias for it. */
  getBudgetPosition(
    input: Readonly<{ fy: number; quarter: number; category_code: number; location: string }>,
  ): Promise<BudgetPosition>;

  /** finance-facts.ts isInCoverageToday, db bound. */
  getCoverageToday(
    input: Readonly<{ asset_id: string; today: string; now: Date }>,
  ): Promise<Readonly<{ in_coverage_today: boolean; coverages: readonly CoverageRow[] }>>;

  /** finance-facts.ts FinanceFactsDb.listServiceEvents, db bound — append-only service_event history (C11.md). */
  getHistory(assetId: string): Promise<readonly ServiceEventRow[]>;

  /** finance-facts.ts getDocumentForAuthenticatedServe, db bound. Actor is always the resolved person, never a header or query value. */
  getDocument(input: Readonly<{ document_id: string; actor: ActorRef }>): Promise<DocumentRow>;

  /** report-engine.ts saveSlice, db bound. owner_person_id is always the resolved actor. */
  saveSlice(input: SaveSliceInput): Promise<SavedSliceDefinition>;

  /** budget.ts getForecast, db bound. Two labelled waves and no total (lld 23 § forecast, gate 3.7). */
  getForecast(input: Readonly<{ fy: number; group_by: ForecastGroupBy }>): Promise<ForecastSeries>;

}>;

// ---------------------------------------------------------------------------
// Serialisation — bigint paise -> decimal string, Date -> ISO string. Every
// field below is exactly what the service returned, reshaped for JSON; never
// a re-derived or stored aggregate.
// ---------------------------------------------------------------------------

function paiseString(value: bigint): string {
  return value.toString();
}

/** Preserve the finance service's provenance tree, converting only JSON-incompatible leaves. */
function serializeFinance(value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serializeFinance);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeFinance(item)]));
  }
  return value;
}

function paiseStringOrNull(value: bigint | null): string | null {
  return value === null ? null : value.toString();
}

function serializeBudgetPosition(position: BudgetPosition): Readonly<Record<string, unknown>> {
  return {
    budget_loaded: position.budget_loaded,
    budget_paise: paiseString(position.budget_paise),
    actual_paise: paiseString(position.actual_paise),
    committed_paise: paiseString(position.committed_paise),
    burn_percent: position.burn_percent,
    remaining_paise: paiseString(position.remaining_paise),
    projected_overrun_paise: paiseStringOrNull(position.projected_overrun_paise),
    currency: position.currency,
    computed_at: position.computed_at.toISOString(),
  };
}

function serializeForecastRow(row: ForecastReportRow): Readonly<Record<string, unknown>> {
  return {
    fy: row.fy,
    quarter: row.quarter,
    sku_code: row.sku_code,
    location: row.location,
    wave: row.wave,
    figure_paise: paiseStringOrNull(row.figure_paise),
    currency: row.currency,
    computed_at: row.computed_at.toISOString(),
    plan_loaded_on: row.plan_loaded_on,
    plan_source: row.plan_source,
    sku_price_available: row.sku_price_available,
  };
}

/** Exactly the service's five fields. There is deliberately no total: "a
 *  consumer that wants a sum builds it, visibly" (lld 23 § forecast). */
function serializeForecast(series: ForecastSeries): Readonly<Record<string, unknown>> {
  return {
    replacement_wave: series.replacement_wave.map(serializeForecastRow),
    joiner_wave: series.joiner_wave.map(serializeForecastRow),
    plan_loaded_on: series.plan_loaded_on,
    plan_source: series.plan_source,
    computed_at: series.computed_at.toISOString(),
  };
}

function assertEvidenceActorPair(legacy: unknown, person: unknown): void {
  const legacyUuid = typeof legacy === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(legacy);
  if ((legacyUuid && person === null) || (legacy === null && typeof person === 'string' && person.trim())) return;
  throw new Error('Invalid evidence actor pair');
}

function serializeCoverageRow(row: CoverageRow): Readonly<Record<string, unknown>> {
  assertEvidenceActorPair(row.confirmed_by_actor_id, row.confirmed_by_person_id);
  return {
    coverage_id: row.coverage_id,
    asset_id: row.asset_id,
    coverage_type_code: row.coverage_type_code,
    provider_name: row.provider_name,
    policy_or_contract_number: row.policy_or_contract_number,
    starts_on: row.starts_on,
    coverage_until: row.coverage_until,
    scope_note: row.scope_note,
    cost_paise: paiseStringOrNull(row.cost_paise),
    currency: row.currency,
    fx_rate: row.fx_rate,
    fx_date: row.fx_date,
    document_id: row.document_id,
    source_code: row.source_code,
    confirmed_by_actor_id: row.confirmed_by_actor_id,
    confirmed_by_person_id: row.confirmed_by_person_id,
    recorded_at: row.recorded_at.toISOString(),
    valid_from: row.valid_from.toISOString(),
    valid_to: row.valid_to === null ? null : row.valid_to.toISOString(),
  };
}

function serializeServiceEvent(row: ServiceEventRow): Readonly<Record<string, unknown>> {
  return {
    event_id: row.event_id,
    asset_id: row.asset_id,
    event_type_code: row.event_type_code,
    event_at: row.event_at.toISOString(),
    recorded_at: row.recorded_at.toISOString(),
    actor_id: row.actor_id,
    vendor_name: row.vendor_name,
    cost_paise: paiseStringOrNull(row.cost_paise),
    currency: row.currency,
    description: row.description,
    ticket_id: row.ticket_id,
    document_id: row.document_id,
    corrects_event_id: row.corrects_event_id,
  };
}

function serializeDocument(row: DocumentRow): Readonly<Record<string, unknown>> {
  assertEvidenceActorPair(row.uploaded_by_actor_id, row.uploaded_by_person_id);
  return {
    document_id: row.document_id,
    document_type_code: row.document_type_code,
    is_financial: row.is_financial ?? true,
    invoice_number: row.invoice_number,
    invoice_date: row.invoice_date,
    vendor_name: row.vendor_name,
    vendor_gstin: row.vendor_gstin,
    taxable_value_paise: paiseStringOrNull(row.taxable_value_paise),
    cgst_paise: paiseStringOrNull(row.cgst_paise),
    sgst_paise: paiseStringOrNull(row.sgst_paise),
    igst_paise: paiseStringOrNull(row.igst_paise),
    other_tax_paise: paiseStringOrNull(row.other_tax_paise),
    total_paise: paiseStringOrNull(row.total_paise),
    currency: row.currency,
    fx_rate: row.fx_rate,
    fx_date: row.fx_date,
    uploaded_by_actor_id: row.uploaded_by_actor_id,
    uploaded_by_person_id: row.uploaded_by_person_id,
    recorded_at: row.recorded_at.toISOString(),
  };
}

function serializeSavedSlice(definition: SavedSliceDefinition): Readonly<Record<string, unknown>> {
  return {
    saved_slice_id: definition.slice.saved_slice_id,
    owner_person_id: definition.slice.owner_person_id,
    name: definition.slice.name,
    created_at: definition.slice.created_at.toISOString(),
    dimensions: definition.dimensions.map((dimension) => ({ dimension: dimension.dimension, value: dimension.value })),
  };
}

// ---------------------------------------------------------------------------
// Error mapping — the same shape as request-routes.ts's sendMappedError: a
// NEEDS_LIVE_WIRE-marked message (this also catches report-engine.ts's
// SCHEMA-PENDING / NEEDS_LIVE_WIRE refusals) is 501 with the marker text; a
// named refusal class is 409 or 422 with { error: <class name>, message };
// anything else is a 500 with no leakage. The one deliberate exception: the
// fleet-total refusal (report-engine.md § Claimed nowhere / S7 — no verified
// fleet count exists to print) is 403 with the contract's wording, checked
// before the generic named-refusal path.
// ---------------------------------------------------------------------------

function sendMappedError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof Error && err.constructor.name === 'FleetTotalRefusedError') {
    return reply.status(403).send({ error: 'FleetTotalRefusedError', message: err.message });
  }
  if (err instanceof Error && err.message.includes('NEEDS_LIVE_WIRE')) {
    return reply.status(501).send({ error: err.message });
  }
  if (err instanceof Error && isNamedRefusal(err)) {
    const className = err.constructor.name;
    const status = className.includes('Invalid') || className.includes('Missing') || className.includes('NotFound') ? 422 : 409;
    return reply.status(status).send({ error: className, message: err.message });
  }
  return reply.status(500).send({ error: 'internal_server_error' });
}

function isNamedRefusal(err: Error): boolean {
  return err.constructor.name !== 'Error' && err.constructor.name.endsWith('Error');
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const errorResponseSchema = {
  type: 'object',
  required: ['error'],
  properties: { error: { type: 'string' }, message: { type: 'string' } },
} as const;

const forecastRowSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['fy', 'quarter', 'sku_code', 'location', 'wave', 'figure_paise', 'currency', 'computed_at', 'plan_loaded_on', 'plan_source', 'sku_price_available'],
  properties: {
    fy: { type: 'integer' },
    quarter: { type: 'integer' },
    sku_code: { type: 'integer' },
    location: { type: 'string' },
    wave: { type: 'string', enum: ['replacement_wave', 'joiner_wave'] },
    figure_paise: { type: ['string', 'null'], description: 'Integer paise as a decimal string; null when the SKU is unpriced (reported as an unpriced count, never absorbed as zero).' },
    currency: { type: 'string' },
    computed_at: { type: 'string', format: 'date-time' },
    plan_loaded_on: { type: ['string', 'null'] },
    plan_source: { type: ['string', 'null'] },
    sku_price_available: { type: 'boolean' },
  },
} as const;

const forecastResponseSchema = {
  type: 'object',
  description:
    'Two labelled waves and no total field — "a contract test asserts no single blended figure is emitted" (lld-sections/23-svc-money.md § forecast, gate 3.7). additionalProperties:false makes a sum inexpressible here.',
  additionalProperties: false,
  required: ['replacement_wave', 'joiner_wave', 'plan_loaded_on', 'plan_source', 'computed_at'],
  properties: {
    replacement_wave: { type: 'array', items: forecastRowSchema },
    joiner_wave: { type: 'array', items: forecastRowSchema },
    plan_loaded_on: { type: 'string' },
    plan_source: { type: 'string' },
    computed_at: { type: 'string', format: 'date-time' },
  },
} as const;

const budgetPositionResponseSchema = {
  type: 'object',
  description:
    'Every figure is an integer-paise decimal STRING (bigint does not survive JSON), computed at query time from budget_line plus invoiced and committed spend — never a stored aggregate (E5).',
  required: [
    'budget_loaded',
    'budget_paise',
    'actual_paise',
    'committed_paise',
    'burn_percent',
    'remaining_paise',
    'projected_overrun_paise',
    'currency',
    'computed_at',
  ],
  properties: {
    budget_loaded: { type: 'boolean' },
    budget_paise: { type: 'string', pattern: '^-?\\d+$' },
    actual_paise: { type: 'string', pattern: '^-?\\d+$' },
    committed_paise: { type: 'string', pattern: '^-?\\d+$' },
    burn_percent: { type: 'number' },
    remaining_paise: { type: 'string', pattern: '^-?\\d+$' },
    projected_overrun_paise: { type: ['string', 'null'], pattern: '^-?\\d+$' },
    currency: { type: 'string' },
    computed_at: { type: 'string', format: 'date-time' },
  },
} as const;

const coverageRowSchema = {
  type: 'object',
  required: [
    'coverage_id',
    'asset_id',
    'coverage_type_code',
    'provider_name',
    'policy_or_contract_number',
    'starts_on',
    'coverage_until',
    'scope_note',
    'cost_paise',
    'currency',
    'fx_rate',
    'fx_date',
    'document_id',
    'source_code',
    'confirmed_by_actor_id',
    'confirmed_by_person_id',
    'recorded_at',
    'valid_from',
    'valid_to',
  ],
  properties: {
    coverage_id: { type: 'string' },
    asset_id: { type: 'string' },
    coverage_type_code: { type: 'integer' },
    provider_name: { type: ['string', 'null'] },
    policy_or_contract_number: { type: ['string', 'null'] },
    starts_on: { type: ['string', 'null'] },
    coverage_until: { type: 'string' },
    scope_note: { type: ['string', 'null'] },
    cost_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string — bigint does not survive JSON.' },
    currency: { type: 'string' },
    fx_rate: { type: ['string', 'null'] },
    fx_date: { type: ['string', 'null'] },
    document_id: { type: ['string', 'null'] },
    source_code: { type: 'integer' },
    confirmed_by_actor_id: { type: ['string', 'null'], format: 'uuid' },
    confirmed_by_person_id: { type: ['string', 'null'], pattern: '\\S' },
    recorded_at: { type: 'string', format: 'date-time' },
    valid_from: { type: 'string', format: 'date-time' },
    valid_to: { type: ['string', 'null'], format: 'date-time' },
  },
  oneOf: [
    { properties: { confirmed_by_actor_id: { type: 'string' }, confirmed_by_person_id: { type: 'null' } } },
    { properties: { confirmed_by_actor_id: { type: 'null' }, confirmed_by_person_id: { type: 'string' } } },
  ],
} as const;

const coverageResponseSchema = {
  type: 'object',
  required: ['in_coverage_today', 'coverages'],
  properties: {
    in_coverage_today: { type: 'boolean' },
    coverages: { type: 'array', items: coverageRowSchema },
  },
} as const;

const serviceEventSchema = {
  type: 'object',
  required: [
    'event_id',
    'asset_id',
    'event_type_code',
    'event_at',
    'recorded_at',
    'actor_id',
    'vendor_name',
    'cost_paise',
    'currency',
    'description',
    'ticket_id',
    'document_id',
    'corrects_event_id',
  ],
  properties: {
    event_id: { type: 'string' },
    asset_id: { type: 'string' },
    event_type_code: { type: 'integer' },
    event_at: { type: 'string', format: 'date-time' },
    recorded_at: { type: 'string', format: 'date-time' },
    actor_id: { type: 'string' },
    vendor_name: { type: ['string', 'null'] },
    cost_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string — bigint does not survive JSON.' },
    currency: { type: 'string' },
    description: { type: ['string', 'null'] },
    ticket_id: { type: ['string', 'null'] },
    document_id: { type: ['string', 'null'] },
    corrects_event_id: { type: ['string', 'null'] },
  },
} as const;

const documentResponseSchema = {
  type: 'object',
  required: [
    'document_id',
    'document_type_code',
    'invoice_number',
    'invoice_date',
    'vendor_name',
    'vendor_gstin',
    'taxable_value_paise',
    'cgst_paise',
    'sgst_paise',
    'igst_paise',
    'other_tax_paise',
    'total_paise',
    'currency',
    'fx_rate',
    'fx_date',
    'uploaded_by_actor_id',
    'uploaded_by_person_id',
    'recorded_at',
  ],
  properties: {
    document_id: { type: 'string' },
    document_type_code: { type: 'integer' },
    is_financial: { type: 'boolean' },
    invoice_number: { type: ['string', 'null'] },
    invoice_date: { type: ['string', 'null'] },
    vendor_name: { type: 'string' },
    vendor_gstin: { type: ['string', 'null'] },
    taxable_value_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string.' },
    cgst_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string.' },
    sgst_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string.' },
    igst_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string.' },
    other_tax_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string.' },
    total_paise: { type: ['string', 'null'], pattern: '^-?\\d+$', description: 'Integer paise as a decimal string; null for nonfinancial evidence.' },
    currency: { type: ['string', 'null'] },
    fx_rate: { type: ['string', 'null'] },
    fx_date: { type: ['string', 'null'] },
    uploaded_by_actor_id: { type: ['string', 'null'], format: 'uuid' },
    uploaded_by_person_id: { type: ['string', 'null'], pattern: '\\S' },
    recorded_at: { type: 'string', format: 'date-time' },
  },
  oneOf: [
    { properties: { uploaded_by_actor_id: { type: 'string' }, uploaded_by_person_id: { type: 'null' } } },
    { properties: { uploaded_by_actor_id: { type: 'null' }, uploaded_by_person_id: { type: 'string' } } },
  ],
} as const;

const savedSliceResponseSchema = {
  type: 'object',
  required: ['saved_slice_id', 'owner_person_id', 'name', 'created_at', 'dimensions'],
  properties: {
    saved_slice_id: { type: 'string' },
    owner_person_id: { type: 'string' },
    name: { type: 'string' },
    created_at: { type: 'string', format: 'date-time' },
    dimensions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['dimension', 'value'],
        properties: { dimension: { type: 'string', enum: [...SAVED_SLICE_DIMENSIONS] }, value: { type: 'string' } },
      },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// Route registration
// ---------------------------------------------------------------------------

export function registerMoneyRoutes(app: FastifyInstance, deps: MoneyRouteDeps): void {
  const financeResponse = {
    200: { type: 'object', additionalProperties: true },
    409: errorResponseSchema, 422: errorResponseSchema,
    501: errorResponseSchema, 500: errorResponseSchema,
  } as const;
  app.get<{ Querystring: { asset_id?: string; as_of: string } }>(
    '/api/finance/book-value',
    { schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['as_of'],
        properties: { asset_id: { type: 'string', minLength: 1 }, as_of: { type: 'string', format: 'date' } },
      }, response: financeResponse,
    } },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        return reply.status(200).send(serializeFinance(await deps.getBookValue(request.query)));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );
  app.get<{ Querystring: FleetRunRateInput }>(
    '/api/finance/run-rate',
    { schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['period', 'currency'],
        properties: {
          period: { type: 'string', minLength: 1, pattern: '\\S' },
          currency: { type: 'string', pattern: '^[A-Z]{3}$' },
          basis: { type: 'string', enum: ['fleet'] },
        },
      }, response: financeResponse,
    } },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        return reply.status(200).send(serializeFinance(await deps.getFleetRunRate(request.query)));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );
  app.get<{ Querystring: { as_of: string } }>(
    '/api/finance/orphan-spend',
    { schema: {
      querystring: {
        type: 'object', additionalProperties: false, required: ['as_of'],
        properties: { as_of: { type: 'string', format: 'date' } },
      }, response: financeResponse,
    } },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        return reply.status(200).send(serializeFinance(await deps.getOrphanSpend(request.query)));
      } catch (err) { return sendMappedError(reply, err); }
    },
  );

  app.get<{ Querystring: { fy: number; quarter: number; category_code: number; locations: string[] } }>(
    '/api/budget/aggregate',
    {
      schema: {
        querystring: {
          type: 'object', additionalProperties: false,
          required: ['fy', 'quarter', 'category_code', 'locations'],
          properties: {
            fy: { type: 'integer' },
            quarter: { type: 'integer', minimum: 1, maximum: 4 },
            category_code: { type: 'integer' },
            locations: { type: 'array', minItems: 1, uniqueItems: true, items: { type: 'string', minLength: 1, pattern: '\\S' } },
          },
        },
        response: {
          200: {
            type: 'object', additionalProperties: false,
            required: ['locations', 'per_location', 'aggregate', 'computed_at'],
            properties: {
              locations: { type: 'array', items: { type: 'string' } },
              per_location: { type: 'array', items: budgetPositionResponseSchema },
              aggregate: budgetPositionResponseSchema,
              computed_at: { type: 'string', format: 'date-time' },
            },
          },
          409: errorResponseSchema, 422: errorResponseSchema,
          501: errorResponseSchema, 500: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store'); // live Finance figures and their refusals are never cached
      try {
        await deps.resolvePerson(request);
        const result = await deps.getAggregateBudgetPosition(request.query);
        return reply.status(200).send({
          locations: result.locations,
          per_location: result.per_location.map(serializeBudgetPosition),
          aggregate: serializeBudgetPosition(result.aggregate),
          computed_at: result.computed_at.toISOString(),
        });
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // GET /api/budget/position — the key that resolves a budget_line row is
  // (fy, quarter, category_code, location) (migrations/M08 partition C23);
  // there is no lawful shorthand for it, so the querystring carries the key
  // in full rather than inventing a "scope" alias this service never named.
  app.get<{
    Querystring: { fy: number; quarter: number; category_code: number; location: string };
  }>(
    '/api/budget/position',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          required: ['fy', 'quarter', 'category_code', 'location'],
          properties: {
            fy: { type: 'integer' },
            quarter: { type: 'integer', minimum: 1, maximum: 4 },
            category_code: { type: 'integer' },
            location: { type: 'string', minLength: 1 },
          },
        },
        response: { 200: budgetPositionResponseSchema, 409: errorResponseSchema, 501: errorResponseSchema, 500: errorResponseSchema },
      },
    },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store'); // live Finance figures and their refusals are never cached
      try {
        await deps.resolvePerson(request);
        const { fy, quarter, category_code, location } = request.query;
        const position = await deps.getBudgetPosition({ fy, quarter, category_code, location });
        return reply.status(200).send(serializeBudgetPosition(position));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // GET /api/forecast — budget.ts getForecast: two labelled series, never a
  // total (lld 23 § forecast). JoinerWaveUnavailableError (no hiring-plan
  // snapshot) is a named 409 — the joiner wave "renders unavailable, never
  // 0" (gate 3.7); the adapter's NEEDS_LIVE_WIRE refusal (wave_code unminted,
  // C23/M08) is a 501 with the marker text. No mapping is guessed here to
  // make either path answer 200.
  app.get<{ Querystring: { fy: number; group_by: ForecastGroupBy } }>(
    '/api/forecast',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          required: ['fy', 'group_by'],
          properties: {
            fy: { type: 'integer' },
            group_by: { type: 'string', enum: ['quarter', 'sku', 'location'] },
          },
        },
        response: { 200: forecastResponseSchema, 409: errorResponseSchema, 501: errorResponseSchema, 500: errorResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const { fy, group_by } = request.query;
        const series = await deps.getForecast({ fy, group_by });
        return reply.status(200).send(serializeForecast(series));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // GET /api/assets/:assetId/coverage — in-coverage-today read, derived at
  // request time from the effective-dated coverage rows (provenance-and-
  // service-history.md § 4); never a stored flag.
  app.get<{ Params: { assetId: string } }>(
    '/api/assets/:assetId/coverage',
    {
      schema: {
        params: { type: 'object', required: ['assetId'], properties: { assetId: { type: 'string', minLength: 1 } } },
        response: { 200: coverageResponseSchema, 501: errorResponseSchema, 500: errorResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const now = new Date();
        const result = await deps.getCoverageToday({ asset_id: request.params.assetId, today: indiaToday(now), now });
        return reply
          .status(200)
          .send({ in_coverage_today: result.in_coverage_today, coverages: result.coverages.map(serializeCoverageRow) });
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // GET /api/assets/:assetId/history — service events, append-only (C11.md).
  app.get<{ Params: { assetId: string } }>(
    '/api/assets/:assetId/history',
    {
      schema: {
        params: { type: 'object', required: ['assetId'], properties: { assetId: { type: 'string', minLength: 1 } } },
        response: { 200: { type: 'array', items: serviceEventSchema }, 501: errorResponseSchema, 500: errorResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        await deps.resolvePerson(request);
        const events = await deps.getHistory(request.params.assetId);
        return reply.status(200).send(events.map(serializeServiceEvent));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // GET /api/documents/:documentId — the authenticated-serving rule:
  // attachments are fetched authenticated and scope-checked, never a public
  // static path (provenance-and-service-history.md § 2). The resolved
  // person is the auth context passed to the service.
  app.get<{ Params: { documentId: string } }>(
    '/api/documents/:documentId',
    {
      schema: {
        params: { type: 'object', required: ['documentId'], properties: { documentId: { type: 'string', minLength: 1 } } },
        response: {
          200: documentResponseSchema,
          409: errorResponseSchema,
          501: errorResponseSchema,
          500: errorResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const document = await deps.getDocument({
          document_id: request.params.documentId,
          actor: { actor_id: personId, actor_kind: 'human' },
        });
        return reply.status(200).send(serializeDocument(document));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // POST /api/reports/slices — save a slice. A saved slice stores a
  // question, never a cached report result (report-engine.md §§ 1.1-1.9);
  // owner_person_id is always the resolved actor, never a body field.
  app.post<{
    Body: Readonly<{
      saved_slice_id?: string;
      name: string;
      dimensions: readonly Readonly<{ dimension: SavedSliceDimension; value: string }>[];
      created_at?: string;
    }>;
  }>(
    '/api/reports/slices',
    {
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'dimensions'],
          properties: {
            saved_slice_id: { type: 'string', minLength: 1 },
            name: { type: 'string', minLength: 1 },
            dimensions: {
              type: 'array',
              items: {
                type: 'object',
                required: ['dimension', 'value'],
                properties: {
                  dimension: { type: 'string', enum: [...SAVED_SLICE_DIMENSIONS] },
                  value: { type: 'string', minLength: 1 },
                },
              },
            },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        response: { 201: savedSliceResponseSchema, 501: errorResponseSchema, 500: errorResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        const personId = await deps.resolvePerson(request);
        const definition = await deps.saveSlice({
          saved_slice_id: request.body.saved_slice_id ?? randomUUID(),
          owner_person_id: personId,
          name: request.body.name,
          dimensions: request.body.dimensions,
          created_at: request.body.created_at === undefined ? undefined : new Date(request.body.created_at),
        });
        return reply.status(201).send(serializeSavedSlice(definition));
      } catch (err) {
        return sendMappedError(reply, err);
      }
    },
  );

  // Report runs have one path: POST /api/reports/run on the report portal (report-routes.ts). The saved-slice GET that
  // once stood here was bound to a reader that always refused, and was removed rather than kept as a second door.
}
