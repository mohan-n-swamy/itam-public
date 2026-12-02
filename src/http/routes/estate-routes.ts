import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { EstateRefusedError, type EstatePortal } from '../../services/estate-portal.js';
import { SourceReconciliationRefusedError, type SourceReconciliationInput } from '../../services/source-reconciliation.js';

export type EstateRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  estate: EstatePortal;
  confirmReconciliation(input: SourceReconciliationInput, actor: string): Promise<unknown>;
}>;

/** Authorization is repeated by the service against live HR and role rows. */
export function registerEstateRoutes(app: FastifyInstance, deps: EstateRouteDeps): void {
  const route = (path: string, read: (request: FastifyRequest, person: string) => Promise<unknown>) => {
    app.get(path, async (request: FastifyRequest, reply: FastifyReply) => {
      let actor: string;
      try { actor = await deps.resolvePerson(request); }
      catch { return reply.code(401).send({ error: 'unauthenticated' }); }
      try { return await read(request, actor); }
      catch (error) {
        return error instanceof EstateRefusedError || error instanceof SourceReconciliationRefusedError
          ? reply.code(error.statusCode).send({ error: error.name })
          : reply.code(500).send({ error: 'internal_server_error' });
      }
    });
  };
  const parameter = (request: FastifyRequest, name: string): unknown => (request.params as Record<string, unknown>)[name];
  route('/api/people', (request, actor) => deps.estate.people(request.query, actor));
  route('/api/people/:personId/holdings', (request, actor) => deps.estate.holdings(parameter(request, 'personId'), request.query, actor));
  route('/api/people/:personId/history', (request, actor) => deps.estate.history(parameter(request, 'personId'), request.query, actor));
  route('/api/locations', (request, actor) => deps.estate.locations(request.query, actor));
  route('/api/locations/:locationId', (request, actor) => deps.estate.location(parameter(request, 'locationId'), request.query, actor));
  route('/api/locations/:locationId/stock', (request, actor) => deps.estate.stock(parameter(request, 'locationId'), request.query, actor));
  route('/api/estate/summary', (request, actor) => deps.estate.summary(request.query, actor));
  route('/api/audit/events', (request, actor) => deps.estate.audit(request.query, actor));
  route('/api/sync/status', (request, actor) => deps.estate.sync(request.query, actor));
  route('/api/estate/reconciliation', (request, actor) => deps.estate.reconciliation(request.query, actor));
  app.post('/api/estate/reconciliation/:stagingRowId/confirm', async (request, reply) => {
    let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try {
      const { parseSourceReconciliationInput } = await import('../../services/source-reconciliation.js');
      return await deps.confirmReconciliation(parseSourceReconciliationInput((request.params as Record<string, unknown>).stagingRowId, request.body), actor);
    } catch (error) {
      return error instanceof SourceReconciliationRefusedError
        ? reply.code(error.statusCode).send({ error: error.name }) : reply.code(500).send({ error: 'internal_server_error' });
    }
  });
}
