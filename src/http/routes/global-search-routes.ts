import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { GlobalSearchResult } from '../../services/global-search.js';

export type GlobalSearchRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  search(input: Readonly<{ person_id: string; query: string }>): Promise<readonly GlobalSearchResult[]>;
}>;

export function registerGlobalSearchRoutes(app: FastifyInstance, deps: GlobalSearchRouteDeps): void {
  app.get<{ Querystring: { q?: unknown } }>('/api/search', async (request, reply) => {
    const raw = request.query.q;
    if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > 200 || /[\u0000-\u001f]/.test(raw)) {
      return reply.code(400).send({ error: 'invalid_query' });
    }
    try {
      const person_id = await deps.resolvePerson(request);
      const results = await deps.search({ person_id, query: raw.trim() });
      return { results };
    } catch (error) {
      if (error instanceof Error && error.name === 'RequestAccessError') return reply.code(403).send({ error: error.name });
      throw error;
    }
  });
}
