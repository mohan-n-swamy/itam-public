import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { WarrantyRepairRefused, type createWarrantyRepairs } from '../../services/warranty-repair.js';

// C67. Every field is declared with its nullable type: fast-json-stringify drops undeclared keys and turns a null bare integer into 0.
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, int = { type: 'integer' } as const;
const optional = { type: ['string', 'null'] } as const, optionalId = { type: ['string', 'null'], format: 'uuid' } as const;
const repair = { repair_event_id: id, asset_id: id, event_at: str, vendor_name: optional, description: optional, sent_by_person_id: str,
  asset_tag: optional, serial_number: optional, model: optional } as const;
const check = { type: 'object', properties: { check_id: id, asset_id: id, repair_event_id: optionalId, checked_at: str, verdict_code: int,
  coverage_in_force_codes: { type: 'array', items: int }, actor_person_id: str, override_reason: optional, override_actor_person_id: optional, audit_event_id: id } } as const;
const cost = { type: 'object', properties: { record_id: id, asset_id: id, repair_event_id: id, check_id: id, vendor_name: str, cost_paise: int, currency: str,
  evidence_document_id: id, evidence_sha256: str, actor_person_id: str, service_event_id: id, audit_event_id: id, recorded_at: str } } as const;
const coverage = { type: 'object', properties: { coverage_id: id, coverage_type_code: int, provider_name: optional, starts_on: optional, coverage_until: str, in_force: { type: 'boolean' } } } as const;
const detail = { type: 'object', properties: { ...repair, derived_verdict_code: int, coverage_today: { type: 'array', items: coverage },
  checks: { type: 'array', items: check }, costs: { type: 'array', items: cost } } } as const;
const page = { type: 'object', properties: { repairs: { type: 'array', items: { type: 'object', properties: { ...repair,
  latest_verdict_code: { type: ['integer', 'null'] }, latest_overridden: { type: ['boolean', 'null'] }, cost_count: int, cost_total_paise: int } } }, next_before: optional } } as const;
const params = { type: 'object', required: ['repairEventId'], properties: { repairEventId: id } } as const;
const body = { type: 'object', additionalProperties: true } as const;

export function registerWarrantyRepairRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; repairs: ReturnType<typeof createWarrantyRepairs> }): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof WarrantyRepairRefused) return reply.code(error.status).send({ error: error.message }); // the refusal code; the browser owns the wording
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'RepairIdempotencyConflict' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get<{ Querystring: { limit?: number; before?: string } }>('/api/repairs', { schema: { querystring: { type: 'object',
    properties: { limit: { type: 'integer', minimum: 1, maximum: 100 }, before: id } }, response: { 200: page } } },
    // Unsupported query keys are refused, not dropped: a misspelt filter must never look like an unfiltered success.
    (r, p) => Object.keys(r.query).some(key => !['limit', 'before'].includes(key)) ? p.header('Cache-Control', 'no-store').code(400).send({ error: 'InvalidRepairInput' })
      : run(r, p, a => deps.repairs.list(a, { ...(r.query.limit !== undefined ? { limit: r.query.limit } : {}), ...(r.query.before !== undefined ? { before: r.query.before } : {}) })));
  app.get<{ Params: { repairEventId: string } }>('/api/repairs/:repairEventId', { schema: { params, response: { 200: detail } } }, (r, p) => run(r, p, a => deps.repairs.read(r.params.repairEventId, a)));
  app.post('/api/warranty-checks', { schema: { body, response: { 200: check } } }, (r, p) => run(r, p, a => deps.repairs.recordCheck(r.body, a)));
  app.post<{ Params: { repairEventId: string } }>('/api/repairs/:repairEventId/costs', { schema: { params, body, response: { 200: detail } } },
    (r, p) => run(r, p, a => deps.repairs.recordCost(r.params.repairEventId, r.body, a)));
}
