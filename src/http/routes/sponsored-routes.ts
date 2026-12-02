// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  executeSponsoredCommand, listSponsored, readSponsored, SponsoredRefusedError,
  type SponsoredListQuery, type SponsoredPerson, type SponsoredReceipt,
} from '../../services/sponsored-portal.js';

export type SponsoredRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  list(query: SponsoredListQuery, personId: string): Promise<Readonly<{ rows: readonly SponsoredPerson[]; today: string; next_after: string | null }>>;
  read(id: string, personId: string): Promise<SponsoredPerson>;
  execute(input: unknown, personId: string): Promise<SponsoredReceipt>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof SponsoredRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: SponsoredRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
const number = (value: string | undefined, fallback: number): number =>
  value === undefined ? fallback : Number(value);
/** Session middleware owns Origin/CSRF. The service rechecks roles after lock waits. */
export function registerSponsoredRoutes(app: FastifyInstance, deps: SponsoredRouteDeps): void {
  app.get<{ Querystring: Record<string, unknown> }>('/api/sponsored/people', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !['limit', 'after', 'q', 'expiry'].includes(key))
      || (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit)))
      || (q.after !== undefined && typeof q.after !== 'string')
      || (q.q !== undefined && typeof q.q !== 'string')
      || (q.expiry !== undefined && !['passed', 'future'].includes(String(q.expiry)))) {
      return reply.code(400).send({ error: 'SponsoredInputRefusedError' });
    }
    try {
      return await deps.list({
        limit: number(q.limit as string | undefined, 25),
        ...(q.after === undefined ? {} : { after: q.after as string }),
        ...(q.q === undefined ? {} : { q: q.q as string }),
        ...(q.expiry === undefined ? {} : { expiry: q.expiry as 'passed' | 'future' }),
      }, person);
    } catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { sponsoredId: string } }>('/api/sponsored/people/:sponsoredId', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.read(request.params.sponsoredId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Body: Record<string, unknown> }>('/api/sponsored/commands', {
    // Preserve unexpected keys for the exact service parser; AJV must not discard a forged actor or state.
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.execute(request.body, person); }
    catch (error) { return refusal(reply, error); }
  });
}
