import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { SoftwareRefusedError, type SoftwarePortal } from '../../services/software-portal.js';

export type SoftwareRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  software: SoftwarePortal;
}>;

export function registerSoftwareRoutes(app: FastifyInstance, deps: SoftwareRouteDeps): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store');
    let actor: string;
    try { actor = await deps.resolvePerson(request); }
    catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); }
    catch (error) {
      if (error instanceof SoftwareRefusedError) {
        return reply.code(error.statusCode).send({ error: error.name, ...(error.detail ? { message: error.detail } : {}) });
      }
      const pg = error as { code?: string };
      if (pg.code === '23505' || pg.code === '23P01') return reply.code(409).send({ error: 'SoftwareConflict' });
      if (error instanceof Error && /software_product_|licence_product_term|licence_seat_/.test(error.message)) {
        return reply.code(422).send({ error: 'SoftwareSchemaUnavailableError' });
      }
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  const params = (request: FastifyRequest) => request.params as Record<string, string>;
  app.get('/api/software/:kind', (request, reply) => run(request, reply, (actor) =>
    deps.software.list(params(request).kind, request.query, actor)));
  app.get('/api/software/products/:productId', (request, reply) => run(request, reply, (actor) =>
    deps.software.read(params(request).productId, actor)));
  app.get('/api/software/products/:productId/history', (request, reply) => run(request, reply, (actor) =>
    deps.software.history(params(request).productId, request.query, actor)));
  app.get('/api/software/products/:productId/replay', (request, reply) => run(request, reply, (actor) =>
    deps.software.replay(params(request).productId, actor)));
  app.get('/api/software/people/:personId/seats', (request, reply) => run(request, reply, (actor) =>
    deps.software.seatsForPerson(params(request).personId, request.query, actor)));
  app.post('/api/software/operations', { schema: { body: { type: 'object', additionalProperties: true } } }, (request, reply) =>
    run(request, reply, (actor) => {
      const body = request.body as Record<string, unknown>;
      if (Object.hasOwn(body, 'actor_person_id') || Object.hasOwn(body, 'actor_id')) {
        throw new SoftwareRefusedError('SoftwareInputRefusedError', 400);
      }
      return deps.software.execute(body, actor);
    }));
}
