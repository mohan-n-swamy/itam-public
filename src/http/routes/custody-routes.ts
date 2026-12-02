import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { CustodyRefusedError, type CustodyContext, type CustodyListQuery, type CustodyReceipt } from '../../services/custody-portal.js';
import { AttesterVerifierMatchError, BackupRequiredBeforeWipeError } from '../../services/security-gate.js';

export type CustodyRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  readAsset(assetId: string, personId: string): Promise<CustodyContext>;
  listAssets(query: CustodyListQuery, personId: string): Promise<Readonly<{ rows: readonly CustodyContext[]; next_cursor: string | null }>>;
  execute(input: unknown, personId: string): Promise<CustodyReceipt>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof CustodyRefusedError) return reply.code(error.statusCode).send({ error: error.name, blockers: error.blockers });
  if (error instanceof AttesterVerifierMatchError || error instanceof BackupRequiredBeforeWipeError) {
    return reply.code(422).send({ error: error.constructor.name });
  }
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: CustodyRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Session middleware owns Origin/CSRF. The service rechecks the operation's role after lock waits. */
export function registerCustodyRoutes(app: FastifyInstance, deps: CustodyRouteDeps): void {
  app.get<{ Querystring: Record<string, unknown> }>('/api/custody/assets', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !['view', 'limit', 'after'].includes(key)) ||
      (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit))) ||
      (q.after !== undefined && typeof q.after !== 'string')) return reply.code(400).send({ error: 'invalid_query' });
    try { return await deps.listAssets({ view: (q.view ?? 'all') as CustodyListQuery['view'], limit: q.limit === undefined ? 50 : Number(q.limit),
      ...(q.after === undefined ? {} : { after: q.after }) }, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/custody-context', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.readAsset(request.params.assetId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Params: { assetId: string }; Body: Record<string, unknown> }>('/api/assets/:assetId/custody', {
    // Preserve unexpected keys for the exact service parser; AJV must not discard a forged actor or state.
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (Object.hasOwn(request.body, 'asset_id')) return reply.code(400).send({ error: 'CustodyInputRefusedError' });
    try { return await deps.execute({ ...request.body, asset_id: request.params.assetId }, person); }
    catch (error) { return refusal(reply, error); }
  });
}
