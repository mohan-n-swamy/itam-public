import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { DigestRefused, type createDigests } from '../../services/digest.js';

// C76: read-only send history. Every field is declared (fast-json-stringify drops undeclared keys) and nullable where
// the service returns null. No send, retry or approve route exists: no digest sender exists.
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, optional = { type: ['string', 'null'] } as const, int = { type: 'integer' } as const;
const run = { run_id: id, digest_kind_code: int, digest_kind_alias: str, period_key: str, as_at: str, slice: str, outcome_code: int, outcome_alias: str,
  failure_reason: optional, audit_event_id: id, recorded_at: str } as const;
const page = { type: 'object', properties: { runs: { type: 'array', items: { type: 'object', properties: run } }, next_before: optional, delivery_available: { type: 'boolean' } } } as const;
const detail = { type: 'object', properties: { ...run, content: { type: ['object', 'null'], additionalProperties: true }, content_withheld_reason: optional,
  delivery_available: { type: 'boolean' } } } as const;
const params = { type: 'object', required: ['runId'], properties: { runId: id } } as const;

export function registerDigestRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; digests: Pick<ReturnType<typeof createDigests>, 'list' | 'read'> }): void {
  const guard = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof DigestRefused) return reply.code(error.status).send({ error: error.message });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get<{ Querystring: { limit?: number; before?: string } }>('/api/digests', { schema: { querystring: { type: 'object',
    properties: { limit: { type: 'integer', minimum: 1, maximum: 100 }, before: id } }, response: { 200: page } } },
    // Unsupported query keys are refused, not dropped: a misspelt filter must never look like an unfiltered success.
    (r, p) => Object.keys(r.query).some(key => !['limit', 'before'].includes(key)) ? p.header('Cache-Control', 'no-store').code(400).send({ error: 'InvalidDigestInput' })
      : guard(r, p, a => deps.digests.list(a, { ...(r.query.limit !== undefined ? { limit: r.query.limit } : {}), ...(r.query.before !== undefined ? { before: r.query.before } : {}) })));
  app.get<{ Params: { runId: string } }>('/api/digests/:runId', { schema: { params, response: { 200: detail } } }, (r, p) => guard(r, p, a => deps.digests.read(r.params.runId, a)));
}
