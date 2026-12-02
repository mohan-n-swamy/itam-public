// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  executeLocationCommand, listLocationGovernance, mergeLocation, readLocationGovernance,
  LocationRefusedError, type LocationGovernance, type LocationGovernanceListQuery, type LocationReceipt,
} from '../../services/location-portal.js';

export type LocationRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  list(query: LocationGovernanceListQuery, personId: string): Promise<Readonly<{ rows: readonly LocationGovernance[]; next_after: string | null }>>;
  read(id: string, personId: string): Promise<LocationGovernance>;
  execute(input: unknown, personId: string): Promise<LocationReceipt>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof LocationRefusedError) {
    return reply.code(error.statusCode).send({ error: error.name, ...(error.blockers.length ? { blockers: error.blockers } : {}) });
  }
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: LocationRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Session middleware owns Origin/CSRF. The service rechecks roles after lock waits. */
export function registerLocationRoutes(app: FastifyInstance, deps: LocationRouteDeps): void {
  app.get<{ Querystring: Record<string, unknown> }>('/api/locations/governance', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !['limit', 'after', 'q'].includes(key))
      || (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit)))
      || (q.after !== undefined && typeof q.after !== 'string')
      || (q.q !== undefined && typeof q.q !== 'string')) {
      return reply.code(400).send({ error: 'LocationInputRefusedError' });
    }
    try {
      return await deps.list({
        limit: q.limit === undefined ? 25 : Number(q.limit),
        ...(q.after === undefined ? {} : { after: q.after as string }),
        ...(q.q === undefined ? {} : { q: q.q as string }),
      }, person);
    } catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { locationId: string } }>('/api/locations/:locationId/governance', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.read(request.params.locationId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Body: Record<string, unknown> }>('/api/locations/commands', {
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (String((request.body as Record<string, unknown>).operation ?? '') === 'merge') {
      try { mergeLocation(); } catch (error) { return refusal(reply, error); }
    }
    try { return await deps.execute(request.body, person); }
    catch (error) { return refusal(reply, error); }
  });
}
