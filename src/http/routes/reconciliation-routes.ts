import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ReconciliationRefusedError, type createReconciliationPortal } from '../../services/reconciliation-portal.js';
import { CoverageFloorRefusedError, CycleNotFoundError, CycleAlreadyClosedError,
  InvalidCycleWindowError, ObservationConflictError, SerialNotNormalisedError } from '../../services/reconciliation.js';

export type ReconciliationRouteDeps = ReturnType<typeof createReconciliationPortal> & Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
}>;
function refusal(reply: FastifyReply, error: unknown) {
  if (error instanceof ReconciliationRefusedError) return reply.code(error.statusCode).send({ error: error.name });
  if (error instanceof CoverageFloorRefusedError) return reply.code(422).send({ error: 'CoverageFloorRefusedError' });
  if (error instanceof CycleNotFoundError) return reply.code(404).send({ error: 'CycleNotFoundError' });
  if (error instanceof CycleAlreadyClosedError || error instanceof ObservationConflictError) {
    return reply.code(409).send({ error: error.constructor.name });
  }
  if (error instanceof InvalidCycleWindowError || error instanceof SerialNotNormalisedError) {
    return reply.code(400).send({ error: error.constructor.name });
  }
  return reply.code(500).send({ error: 'internal_server_error' });
}
async function actor(deps: ReconciliationRouteDeps, request: FastifyRequest, reply: FastifyReply) {
  try { return await deps.resolvePerson(request); }
  catch { reply.code(401).send({ error: 'unauthenticated' }); return null; }
}
/** Existing session middleware owns Origin/CSRF; every service operation also checks current HR and roles. */
export function registerReconciliationRoutes(app: FastifyInstance, deps: ReconciliationRouteDeps): void {
  app.get('/api/reconciliation/options', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    if (Object.keys(request.query as Record<string,unknown>).length) return reply.code(400).send({error:'invalid_query'});
    try { return await deps.options(person); }
    catch (error) { return refusal(reply,error); }
  });
  app.get<{ Querystring: Record<string, unknown> }>('/api/reconciliation/cycles', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    const query = request.query;
    if (Object.keys(query).some(key => !['after', 'limit'].includes(key)) ||
      (query.after !== undefined && typeof query.after !== 'string') ||
      (query.limit !== undefined && (typeof query.limit !== 'string' || !/^\d+$/.test(query.limit)))) {
      return reply.code(400).send({ error: 'invalid_query' });
    }
    try { return await deps.list({ ...(query.after === undefined ? {} : { after: query.after }),
      ...(query.limit === undefined ? {} : { limit: Number(query.limit) }) }, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: { cycleId: string } }>('/api/reconciliation/cycles/:cycleId', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.detail(request.params.cycleId, person); }
    catch (error) { return refusal(reply, error); }
  });
  app.get<{ Params: {cycleId:string}; Querystring:Record<string,unknown> }>('/api/reconciliation/cycles/:cycleId/observations',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const person=await actor(deps,request,reply);if(person===null)return;
    const query=request.query;
    if(Object.keys(query).some(key=>!['limit','after'].includes(key))||(query.after!==undefined&&typeof query.after!=='string')||
      (query.limit!==undefined&&(typeof query.limit!=='string'||!/^\d+$/.test(query.limit))))return reply.code(400).send({error:'invalid_query'});
    try{return await deps.observations(request.params.cycleId,{...(query.after===undefined?{}:{after:query.after}),
      ...(query.limit===undefined?{}:{limit:Number(query.limit)})},person);}
    catch(error){return refusal(reply,error);}
  });
  app.post('/api/reconciliation/operations', {
    bodyLimit: 600_000,
    // Do not strip forged actor or state fields before the service's exact parser sees them.
    schema: { body: { type: 'object', additionalProperties: true } },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await deps.execute(request.body, person); }
    catch (error) { return refusal(reply, error); }
  });
}
