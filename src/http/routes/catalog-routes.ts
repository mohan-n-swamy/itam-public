import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { CatalogRefusedError, type CatalogPortal } from '../../services/catalog-portal.js';

export type CatalogRouteDeps = {
  resolvePerson(request: FastifyRequest): Promise<string>;
  catalog: Pick<CatalogPortal, 'execute' | 'list' | 'readSku'>;
};

export function registerCatalogRoutes(app: FastifyInstance, deps: CatalogRouteDeps): void {
  const run = async (request: FastifyRequest, reply: FastifyReply, work: (actor: string) => Promise<unknown>) => {
    reply.header('Cache-Control', 'no-store'); let actor: string;
    try { actor = await deps.resolvePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
    try { return await work(actor); } catch (error) {
      if (error instanceof CatalogRefusedError) return reply.code(error.statusCode).send({ error: error.name });
      const pg = error as { code?: string };
      if (pg.code === '23505' || pg.code === '23P01') return reply.code(409).send({ error: 'CatalogConflict' });
      if (pg.code === '42501') return reply.code(503).send({ error: 'CatalogGrantUnavailable' });
      return reply.code(500).send({ error: 'internal_server_error' });
    }
  };
  app.get('/api/catalog/skus', (request, reply) => run(request, reply, actor => deps.catalog.list(request.query, actor)));
  app.get('/api/catalog/skus/:skuCode', (request, reply) =>
    run(request, reply, actor => deps.catalog.readSku((request.params as Record<string, string>).skuCode, actor)));
  for (const [path, operation] of [
    ['/api/catalog/skus/:skuCode/retire', 'sku_retire'],
    ['/api/catalog/skus/:skuCode/versions', 'sku_version'],
    ['/api/catalog/skus/:skuCode/upgradeability', 'sku_upgradeability'],
    ['/api/catalog/grade-rules', 'grade_rule'],
  ] as const) app.post(path, { schema: { body: { type: 'object', additionalProperties: true } } }, (request, reply) =>
    run(request, reply, actor => {
      const body = request.body as Record<string, unknown>;
      const params = request.params as Record<string, string>;
      if (Object.hasOwn(body, 'operation') || (params.skuCode && Object.hasOwn(body, 'sku_code'))) {
        throw new CatalogRefusedError('CatalogInputRefused', 400);
      }
      const sku = params.skuCode ? (/^[1-4]$/.test(params.skuCode) ? Number(params.skuCode) : (() => { throw new CatalogRefusedError('CatalogInputRefused', 400); })()) : undefined;
      return deps.catalog.execute({ ...body, operation, ...(sku !== undefined ? { sku_code: sku } : {}) }, actor);
    }));
}
