import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AssetTagReprintRefused, type createAssetTagReprints } from '../../services/asset-tag-reprint.js';

// Every field is declared: fast-json-stringify drops undeclared keys. asset_tag on the list is nullable: null is the untagged gap, never ''.
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const;
const gaps = { print_evidence_recorded: { type: 'boolean' }, tag_issuance_available: { type: 'boolean' } } as const;
const reprint = { type: 'object', properties: { reprint_id: id, asset_id: id, asset_tag: str, actor_person_id: str, audit_event_id: id, recorded_at: str, ...gaps } } as const;
const page = { type: 'object', properties: { asset_id: id, asset_tag: { type: ['string', 'null'] }, reprints: { type: 'array', items: reprint }, ...gaps } } as const;
const params = { type: 'object', required: ['assetId'], properties: { assetId: id } } as const;
const body = { type: 'object', additionalProperties: true } as const;

export function registerAssetTagReprintRoutes(app: FastifyInstance, deps: { resolvePerson(request: FastifyRequest): Promise<string>; reprints: ReturnType<typeof createAssetTagReprints> }): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof AssetTagReprintRefused) return reply.code(error.status).send({ error: error.message }); // the refusal code; the browser owns the wording
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'ReprintIdempotencyConflict' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get<{ Params: { assetId: string } }>('/api/assets/:assetId/tag-reprints', { schema: { params, response: { 200: page } } },
    (r, p) => run(r, p, a => deps.reprints.list(r.params.assetId, a)));
  app.post<{ Params: { assetId: string } }>('/api/assets/:assetId/tag-reprints', { schema: { params, body, response: { 200: reprint } } },
    (r, p) => run(r, p, a => deps.reprints.request(r.params.assetId, r.body, a)));
}
