import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { createExitRecovery } from '../../services/exit-recovery.js';

export function registerExitProposalRoutes(app: FastifyInstance, deps: {
  resolvePerson(request: FastifyRequest): Promise<string>;
  recovery: ReturnType<typeof createExitRecovery>;
}): void {
  app.get<{ Querystring: { limit?: number; after_detected_at?: string; after_event_id?: string } }>('/api/people/exit-proposals', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: {
      limit: { type: 'integer', minimum: 1, maximum: 100 }, after_detected_at: { type: 'string', minLength: 1, maxLength: 64 }, after_event_id: { type: 'string', format: 'uuid' },
    } } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    const query = request.query;
    if ((query.after_detected_at === undefined) !== (query.after_event_id === undefined)) return reply.code(400).send({ error: 'IncompleteCursor' });
    try {
      return await deps.recovery.listProposals({ requested_by_person_id: actor, limit: query.limit,
        ...(query.after_detected_at !== undefined ? { cursor: { detected_at: query.after_detected_at, event_id: query.after_event_id! } } : {}) });
    } catch (error) {
      const status = (error as { statusCode?: number })?.statusCode;
      return reply.code(status && [400,403,409].includes(status) ? status : 500).send({ error: status === 403 ? 'ExitProposalAccessRefused' : status === 400 ? 'ExitProposalInputRefused' : status === 409 ? 'ExitProposalSourceUnavailable' : 'internal_server_error' });
    }
  });
}
