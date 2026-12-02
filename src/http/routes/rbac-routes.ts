import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { RbacRefusedError, type createRbacPortal } from '../../services/rbac-portal.js';

type Deps = ReturnType<typeof createRbacPortal> & { resolvePerson(request: FastifyRequest): Promise<string> };
function refusal(reply: FastifyReply, error: unknown) {
  return error instanceof RbacRefusedError ? reply.code(error.statusCode).send({ error: error.name })
    : reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: Deps, request: FastifyRequest, reply: FastifyReply) {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Session middleware owns Origin/CSRF. The service rechecks the Sysadmin role
 * after the publication lock, so a revoked actor never completes a write. */
export function registerRbacRoutes(app: FastifyInstance, deps: Deps): void {
  app.get('/api/rbac/grants', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (Object.keys(request.query ?? {}).length) return reply.code(400).send({ error: 'invalid_query' });
    try { return await deps.read(person); } catch (error) { return refusal(reply, error); }
  });
  app.post('/api/rbac/grants', { bodyLimit: 64_000, schema: { body: { type: 'object', additionalProperties: true } } }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try {
      const body = request.body as Record<string, unknown>;
      // The endpoint names the operation; a body-supplied one is a forgery attempt.
      if (Object.hasOwn(body, 'operation')) return reply.code(400).send({ error: 'RbacInputRefused' });
      return reply.code(201).send(await deps.execute({ ...body, operation: 'grant' }, person));
    } catch (error) { return refusal(reply, error); }
  });
// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
  app.post('/api/rbac/revocations', { bodyLimit: 64_000, schema: { body: { type: 'object', additionalProperties: true } } }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try {
      const body = request.body as Record<string, unknown>;
      // The endpoint names the operation; a body-supplied one is a forgery attempt.
      if (Object.hasOwn(body, 'operation')) return reply.code(400).send({ error: 'RbacInputRefused' });
      return reply.code(201).send(await deps.execute({ ...body, operation: 'revoke' }, person));
    } catch (error) { return refusal(reply, error); }
  });
}
