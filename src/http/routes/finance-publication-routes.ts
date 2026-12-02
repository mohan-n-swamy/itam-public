import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FinanceBudgetRefusedError, type createFinanceBudgetPublication } from '../../services/finance-budget-publication.js';

export function registerFinancePublicationRoutes(app: FastifyInstance, deps: {
  resolvePerson(request: FastifyRequest): Promise<string>;
  finance: ReturnType<typeof createFinanceBudgetPublication>;
}): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store');
    let actor: string;
    try { actor = await deps.resolvePerson(request); }
    catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); }
    catch (error) {
      if (error instanceof FinanceBudgetRefusedError) return reply.code(error.statusCode).send({ error: error.name, message: error.message });
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'FinanceConflict', message: 'Finance records changed. Reload before starting another attempt.' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get<{ Querystring: { after?: string; budget_line_id?: string } }>('/api/finance-portal/publication', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: {
      after: { type: 'string', format: 'uuid' }, budget_line_id: { type: 'string', format: 'uuid' },
    } } },
  }, (request, reply) => run(request, reply, actor => deps.finance.read(actor, request.query)));
  app.post('/api/finance-portal/operations', {
    schema: { body: { type: 'object', additionalProperties: true } },
  }, (request, reply) => run(request, reply, actor => deps.finance.execute(request.body, actor)));
}
