// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  executeConnectionCommand, listConnections, readConnection, ConnectionRefusedError,
  type ConnectionListQuery, type ConnectionReceipt, type ConnectionView,
} from '../../services/connection-portal.js';

export type ConnectionRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  list(query: ConnectionListQuery, personId: string): Promise<Readonly<{ rows: readonly ConnectionView[]; next_after: string | null }>>;
  read(id: string, personId: string): Promise<ConnectionView>;
  execute(input: unknown, personId: string): Promise<ConnectionReceipt>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof ConnectionRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: ConnectionRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
const QUERY_KEYS = ['limit', 'after', 'q', 'holder_person_id', 'holder_location_id', 'org_held'];
/** Session middleware owns Origin/CSRF. The service rechecks roles after lock waits. */
export function registerConnectionRoutes(app: FastifyInstance, deps: ConnectionRouteDeps): void {
  app.get<{ Querystring: Record<string, unknown> }>('/api/connections', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !QUERY_KEYS.includes(key))
      || (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit)))
      || ['after', 'q', 'holder_person_id', 'holder_location_id'].some(key => q[key] !== undefined && typeof q[key] !== 'string')
      || (q.org_held !== undefined && !['true', 'false'].includes(String(q.org_held)))) {
      return reply.code(400).send({ error: 'ConnectionInputRefusedError' });
    }
    try {
      return await deps.list({
        limit: q.limit === undefined ? 25 : Number(q.limit),
        ...(q.after === undefined ? {} : { after: q.after as string }),
        ...(q.q === undefined ? {} : { q: q.q as string }),
        ...(q.holder_person_id === undefined ? {} : { holder_person_id: q.holder_person_id as string }),
        ...(q.holder_location_id === undefined ? {} : { holder_location_id: q.holder_location_id as string }),
        ...(q.org_held === undefined ? {} : { org_held: q.org_held === 'true' }),
      }, person);
    } catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { connectionId: string } }>('/api/connections/:connectionId', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.read(request.params.connectionId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Body: Record<string, unknown> }>('/api/connections/commands', {
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.execute(request.body, person); }
    catch (error) { return refusal(reply, error); }
  });
}
