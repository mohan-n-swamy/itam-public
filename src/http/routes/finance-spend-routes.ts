import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FinanceSpendRefusedError, type createFinanceSpendPublication } from '../../services/finance-spend-publication.js';

export function registerFinanceSpendRoutes(app: FastifyInstance, deps: {
  resolvePerson(request: FastifyRequest): Promise<string>;
  spend: ReturnType<typeof createFinanceSpendPublication>;
}): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store');
    let actor: string;
    try { actor = await deps.resolvePerson(request); }
    catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); }
    catch (error) {
      if (error instanceof FinanceSpendRefusedError) return reply.code(error.statusCode).send({ error: error.name, message: error.message });
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'FinanceSpendConflict', message: 'Finance spend records changed. Reload before starting another attempt.' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  // No response schema, as the sibling Finance routes: a partial one would silently drop receipt and rollup fields.
  app.get('/api/finance-portal/spend', (request, reply) => run(request, reply, actor => deps.spend.read(actor)));
  app.post('/api/finance-portal/spend-manifests', { bodyLimit: 1_000_000, schema: { body: { type: 'object', additionalProperties: true } } },
    (request, reply) => run(request, reply, actor => deps.spend.publish(request.body, actor)));
}
