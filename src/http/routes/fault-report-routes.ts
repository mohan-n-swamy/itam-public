import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FaultReportRefused, type createFaultReports } from '../../services/fault-report.js';

// Every field is declared: fast-json-stringify drops undeclared keys. No ticket status or classification exists to declare.
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, optional = { type: ['string', 'null'] } as const;
const unavailable = { external_submission_available: { type: 'boolean' }, classification_available: { type: 'boolean' } } as const;
const report = { report_id: id, asset_id: id, reporter_person_id: str, description: str, asset_snapshot: { type: 'object', additionalProperties: true },
  service_event_id: id, audit_event_id: id, recorded_at: str } as const;
const reference = { type: 'object', properties: { link_id: id, service_event_id: id, actor_person_id: str, recorded_at: str, evidence_sha256: str,
  source_system: str, source_base_url: str, ticket_no: str } } as const;
// Fault-loaner linkage: nullable where the service returns null; a bare integer would serialise null as 0.
const int = { type: 'integer' } as const, flag = { type: 'boolean' } as const;
const loan = { type: 'object', properties: { kind: str, id, basis_landed_at: optional, swap_back_due: flag, open: flag, movement_id: id, loaner_asset_id: id,
  loaner_serial_number: optional, borrower_person_id: str, issued_at: str, loaner_return_by: optional } } as const;
const loanerView = { loaner_view_available: flag, asset_custody: { type: ['object', 'null'], properties: { state_code: int, state_alias: str, movement_at: optional } },
  linked_loans: { type: 'array', items: loan }, swap_back_due: flag, loaner_pool_in_reporter_city: { type: ['integer', 'null'] } } as const;
const detail = { type: 'object', properties: { ...report, external_references: { type: 'array', items: reference }, ...unavailable, ...loanerView } } as const;
const page = { type: 'object', properties: { reports: { type: 'array', items: { type: 'object', properties: report } }, next_before: optional, ...unavailable } } as const;
const assets = { type: 'object', properties: { assets: { type: 'array', items: { type: 'object', properties: { asset_id: id, asset_tag: optional,
  serial_number: optional, asset_class_code: { type: 'integer' }, model: optional } } } } } as const;
const params = { type: 'object', required: ['reportId'], properties: { reportId: id } } as const;
const body = { type: 'object', additionalProperties: true } as const;

export function registerFaultReportRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; faults: ReturnType<typeof createFaultReports> }): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof FaultReportRefused) return reply.code(error.status).send({ error: error.message }); // the refusal code; the browser owns the wording
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'FaultIdempotencyConflict' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get('/api/faults/assets', { schema: { response: { 200: assets } } }, (r, p) => run(r, p, a => deps.faults.reportableAssets(a)));
  app.get<{ Querystring: { limit?: number; before?: string; own?: boolean } }>('/api/faults', { schema: { querystring: { type: 'object',
    properties: { limit: { type: 'integer', minimum: 1, maximum: 100 }, before: id, own: { type: 'boolean' } } }, response: { 200: page } } },
    // Unsupported query keys are refused, not dropped: a misspelt filter must never look like an unfiltered success.
    (r, p) => Object.keys(r.query).some(key => !['limit', 'before', 'own'].includes(key)) ? p.header('Cache-Control', 'no-store').code(400).send({ error: 'InvalidFaultInput' })
      : run(r, p, a => deps.faults.list(a, { ...(r.query.limit !== undefined ? { limit: r.query.limit } : {}), ...(r.query.before !== undefined ? { before: r.query.before } : {}),
      ...(r.query.own !== undefined ? { own: r.query.own } : {}) })));
  app.post('/api/faults', { schema: { body, response: { 200: detail } } }, (r, p) => run(r, p, a => deps.faults.capture(r.body, a)));
  app.get<{ Params: { reportId: string } }>('/api/faults/:reportId', { schema: { params, response: { 200: detail } } }, (r, p) => run(r, p, a => deps.faults.read(r.params.reportId, a)));
  app.post<{ Params: { reportId: string } }>('/api/faults/:reportId/external-ticket', { schema: { params, body, response: { 200: detail } } },
    (r, p) => run(r, p, a => deps.faults.linkExternal(r.params.reportId, r.body, a)));
}
