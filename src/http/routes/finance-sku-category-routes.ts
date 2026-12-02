import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FinanceSkuCategoryRefusedError, type createFinanceSkuCategory } from '../../services/finance-sku-category.js';

// Every field is declared: fast-json-stringify drops undeclared keys, and a bare type would turn a null into 0 or "".
const id = { type: 'string', format: 'uuid' } as const, str = { type: 'string' } as const, int = { type: 'integer' } as const, optionalId = { type: ['string', 'null'], format: 'uuid' } as const;
const rows = { type: 'array', items: { type: 'object', properties: { sku_code: int, category_code: int } } } as const;
const proof = { mapping_id: id, previous_mapping_id: optionalId, publication_id: id, source_id: id, document_id: id, source_sha256: str, mappings: rows, audit_event_id: id, recorded_at: str } as const;
const page = { type: 'object', properties: {
  mapping: { type: ['object', 'null'], properties: { ...proof, mapping_number: str, actor_person_id: str } }, refusal: { type: ['string', 'null'] },
  publication: { type: ['object', 'null'], properties: { publication_id: id, categories: { type: 'array', items: { type: 'object', properties: { category_code: int, source_account_code: str, label: str } } } } },
  skus: { type: 'array', items: { type: 'object', properties: { sku_code: int, active: { type: 'boolean' }, spec_text: str } } }, unmapped_sku_codes: { type: 'array', items: int },
  actor_person_id: str, allowed_operations: { type: 'array', items: str }, max_rows: int } } as const;
const receipt = { type: 'object', properties: { operation: str, ...proof, mapping_count: int } } as const;

export function registerFinanceSkuCategoryRoutes(app: FastifyInstance, deps: {
  resolvePerson(request: FastifyRequest): Promise<string>;
  mapping: ReturnType<typeof createFinanceSkuCategory>;
}): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store');
    let actor: string;
    try { actor = await deps.resolvePerson(request); }
    catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); }
    catch (error) {
      if (error instanceof FinanceSkuCategoryRefusedError) return reply.code(error.statusCode).send({ error: error.name, message: error.message });
      if ((error as { code?: string })?.code === '23505') return reply.code(409).send({ error: 'FinanceSkuCategoryConflict', message: 'The Finance mapping changed. Reload before starting another attempt.' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get('/api/finance-portal/sku-categories', { schema: { response: { 200: page } } }, (request, reply) => run(request, reply, actor => deps.mapping.read(actor)));
  app.post('/api/finance-portal/sku-category-mappings', { bodyLimit: 200_000, schema: { body: { type: 'object', additionalProperties: true }, response: { 200: receipt } } },
    (request, reply) => run(request, reply, actor => deps.mapping.publish(request.body, actor)));
}
