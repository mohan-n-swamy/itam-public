// archive-routes — the thin HTTP surface over archive-portal (S31). Read-only;
// there is no POST here by construction. Refusals map by name/status; unknown
// errors are 500 with no message leakage.

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ArchiveRefusedError, type ArchivePortal } from '../../services/archive-portal.js';

export type ArchiveRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  archive: ArchivePortal;
}>;

async function actor(deps: ArchiveRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try {
    return await deps.resolvePerson(request);
  } catch {
    await reply.code(401).send({ error: 'unauthenticated' });
    return null;
  }
}

async function mapError(reply: FastifyReply, error: unknown): Promise<void> {
  if (error instanceof ArchiveRefusedError) {
    await reply.code(error.statusCode).send({ error: error.name });
    return;
  }
  await reply.code(500).send({ error: 'internal_server_error' });
}

export function registerArchiveRoutes(app: FastifyInstance, deps: ArchiveRouteDeps): void {
  app.get('/api/archive', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.archive.list(request.query, person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.get('/api/archive/export.csv', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      const csv = await deps.archive.exportCsv(request.query, person);
      return reply.header('content-type', 'text/csv; charset=utf-8').send(csv);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.get(
    '/api/archive/:kind/:id',
    {
      schema: {
        params: {
          type: 'object',
          required: ['kind', 'id'],
          properties: { kind: { type: 'string', enum: ['asset', 'person'] }, id: { type: 'string', minLength: 1, maxLength: 64 } },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { kind: string; id: string } }>, reply: FastifyReply) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        return await deps.archive.detail(request.params.kind, request.params.id, person);
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );
}
