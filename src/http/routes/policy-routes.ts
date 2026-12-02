import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { PolicyRefusedError, type createPolicyPublication } from '../../services/policy-publication.js';

type Deps = ReturnType<typeof createPolicyPublication> & { resolvePerson(request: FastifyRequest): Promise<string> };
function refusal(reply: FastifyReply, error: unknown) {
  return error instanceof PolicyRefusedError ? reply.code(error.statusCode).send({ error: error.name })
    : reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: Deps, request: FastifyRequest, reply: FastifyReply) {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
export function registerPolicyRoutes(app: FastifyInstance, deps: Deps): void {
  app.get('/api/policy', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (Object.keys(request.query ?? {}).length) return reply.code(400).send({ error: 'invalid_query' });
    try { return await deps.read(person); } catch (error) { return refusal(reply, error); }
  });
  app.get<{ Querystring: Record<string, unknown> }>('/api/policy/history', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const query = request.query;
    if (Object.entries(query).some(([key, value]) => !['before', 'limit'].includes(key) || typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value))) {
      return reply.code(400).send({ error: 'invalid_query' });
    }
    try { return await deps.history({ ...(query.before === undefined ? {} : { before: Number(query.before) }),
      ...(query.limit === undefined ? {} : { limit: Number(query.limit) }) }, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post('/api/policy/publications', { bodyLimit: 64_000, schema: { body: { type: 'object', additionalProperties: true } } }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.execute(request.body, person); } catch (error) { return refusal(reply, error); }
  });
}
