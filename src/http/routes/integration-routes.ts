// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  readIntegrationOverview, retryIntegration, resetBreaker, IntegrationRefusedError, type IntegrationOverview,
} from '../../services/integration-portal.js';

export type IntegrationRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  overview(personId: string): Promise<IntegrationOverview>;
  retry(source: string, personId: string): Promise<never>;
  reset(source: string, personId: string): Promise<never>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof IntegrationRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: IntegrationRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Session middleware owns Origin/CSRF. Retry/reset stay explicit refusals
 * until root wires the owning connector runners (S23; watchers.md § 2.7). */
export function registerIntegrationRoutes(app: FastifyInstance, deps: IntegrationRouteDeps): void {
  app.get('/api/integrations', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.overview(person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Params: { source: string } }>('/api/integrations/:source/retry', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.retry(request.params.source, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Params: { source: string } }>('/api/integrations/:source/breaker-reset', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.reset(request.params.source, person); }
    catch (error) { return refusal(reply, error); }
  });
}
export { retryIntegration, resetBreaker };
