// rigor: small — swarm-governed slice; six-question equivalent is
// .session/itam-operational-launch/swarm/common.md + tasks/claude-custody.md
// (goal, allowlist, invariants, evidence, sequence already written and approved
// by root/Astra before dispatch). .rigor.md is in this lane's global exclusion
// list — root owns it, not this worker.
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { SecurityRefusedError, type SecurityContext, type SecurityListQuery, type SecurityReceipt } from '../../services/security-console.js';

// rigor: small
export type SecurityRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  readAsset(assetId: string, personId: string): Promise<SecurityContext>;
  listAssets(query: SecurityListQuery, personId: string): Promise<Readonly<{ rows: readonly SecurityContext[]; next_cursor: string | null }>>;
  listBarReasons(personId: string): Promise<readonly Readonly<{ code: number; alias: string }>[]>;
  execute(input: unknown, personId: string): Promise<SecurityReceipt>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof SecurityRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: SecurityRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Session middleware owns Origin/CSRF. Security-role check happens inside the
 * service after the same portal-custody lock custody-routes.ts's writes take. */
export function registerSecurityConsoleRoutes(app: FastifyInstance, deps: SecurityRouteDeps): void {
  app.get<{ Querystring: Record<string, unknown> }>('/api/security/assets', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const q = request.query;
    if (Object.keys(q).some(key => !['view', 'limit', 'after'].includes(key)) ||
      typeof q.view !== 'string' ||
      (q.limit !== undefined && (typeof q.limit !== 'string' || !/^\d+$/.test(q.limit))) ||
      (q.after !== undefined && typeof q.after !== 'string')) return reply.code(400).send({ error: 'invalid_query' });
    try { return await deps.listAssets({ view: q.view as SecurityListQuery['view'], limit: q.limit === undefined ? 50 : Number(q.limit),
      ...(q.after === undefined ? {} : { after: q.after }) }, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.get('/api/security/bar-reasons', async (request, reply) => { // rigor: small
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return { reasons: await deps.listBarReasons(person) }; }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/security-context', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.readAsset(request.params.assetId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.post<{ Params: { assetId: string }; Body: Record<string, unknown> }>('/api/assets/:assetId/security', {
    // Preserve unexpected keys for the exact service parser, per custody-routes.ts.
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (Object.hasOwn(request.body, 'asset_id')) return reply.code(400).send({ error: 'SecurityInputRefusedError' });
    try { return await deps.execute({ ...request.body, asset_id: request.params.assetId }, person); }
    catch (error) { return refusal(reply, error); }
  });
}
