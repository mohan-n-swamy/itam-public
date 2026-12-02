import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { VendorReconcileRefused, type createVendorReconcile } from '../../services/vendor-reconcile.js';

// C75. Every field is declared: fast-json-stringify drops undeclared keys, and a bare type would turn a null drift id into "".
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, int = { type: 'integer' } as const;
const count = { type: 'object', properties: { count_id: id, product_id: str, observed_assigned_count: int, local_assigned_count: int, evidence_document_id: id,
  evidence_sha256: str, drift_event_id: { type: ['string', 'null'] }, actor_person_id: str, audit_event_id: id, recorded_at: str, differs: { type: 'boolean' }, basis: str } } as const;
const params = { type: 'object', required: ['productId'], properties: { productId: { type: 'string', minLength: 1, maxLength: 64 } } } as const;
const body = { type: 'object', additionalProperties: true } as const;

export function registerVendorReconcileRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; reconcile: ReturnType<typeof createVendorReconcile> }): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof VendorReconcileRefused) return reply.code(error.status).send({ error: error.message }); // the refusal code; the browser owns the wording
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'ConsoleCountIdempotencyConflict' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.post<{ Params: { productId: string } }>('/api/software/products/:productId/console-count', { schema: { params, body, response: { 200: count } } },
    (r, p) => run(r, p, a => deps.reconcile.recordConsoleCount(r.params.productId, r.body, a)));
}
