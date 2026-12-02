// bulk-routes — the S39 read endpoints plus the two pipeline stages
// admin-routes does not mount (parse, validate). Upload, dry-run, confirm and
// execute stay in admin-routes.ts against the same BulkRunnerDeps; nothing
// here duplicates them. The portal re-checks HR freshness and roles against
// live rows on every read.

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { approveBulkOverride } from '../../services/bulk-approval.js';
import { BulkRefusedError, type BulkPortal } from '../../services/bulk-portal.js';
import {
  parseJob,
  validateJob,
  type BulkInputRow,
  type BulkRunnerDeps,
} from '../../services/bulk-runner.js';

export type BulkRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  bulk: BulkPortal;
  bulkRunner: BulkRunnerDeps;
}>;

const REFUSAL_409 = new Set<string>([
  'BulkStageRefusedError',
  'BulkExecutionUnconfirmedError',
  'BulkDirectWriteRefusedError',
  'BlastRadiusBarRefusedError',
]);
const REFUSAL_422 = new Set<string>(['BulkNaturalKeyRefusedError', 'RefusedOperationError']);

async function actor(deps: BulkRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  try {
    return await deps.resolvePerson(request);
  } catch {
    await reply.code(401).send({ error: 'unauthenticated' });
    return null;
  }
}

async function mapError(reply: FastifyReply, error: unknown): Promise<void> {
  if (error instanceof BulkRefusedError) {
    await reply.code(error.statusCode).send({ error: error.name });
    return;
  }
  if (error instanceof Error) {
    const name = error.constructor.name;
    if (REFUSAL_422.has(name)) {
      await reply.code(422).send({ error: name, message: error.message });
      return;
    }
    if (REFUSAL_409.has(name)) {
      await reply.code(409).send({ error: name, message: error.message });
      return;
    }
  }
  await reply.code(500).send({ error: 'internal_server_error' });
}

const iso = (value: Date | string): string => (value instanceof Date ? value.toISOString() : value);

export function registerBulkRoutes(app: FastifyInstance, deps: BulkRouteDeps): void {
  app.post<{ Params: { jobId: string }; Body: { dry_run_id: string; reason: string } }>('/api/bulk/jobs/:jobId/override', {
    schema: { params: { type:'object',required:['jobId'],properties:{jobId:{type:'string',minLength:1,maxLength:100}} },
      body: { type:'object',required:['dry_run_id','reason'],additionalProperties:false,
        properties:{dry_run_id:{type:'string',format:'uuid'},reason:{type:'string',minLength:1,maxLength:2000}} } },
  }, async (request, reply) => {
    const person = await actor(deps, request, reply); if (person === null) return;
    try { return await approveBulkOverride(deps.bulkRunner,{job_id:request.params.jobId,...request.body,actor:person}); }
    catch(error) { return mapError(reply,error); }
  });

  app.get('/api/bulk/jobs', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.bulk.listJobs(request.query, person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.get('/api/bulk/bar', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.bulk.bar(person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.get(
    '/api/bulk/jobs/:jobId',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string', minLength: 1, maxLength: 40 } } },
      },
    },
    async (request: FastifyRequest<{ Params: { jobId: string } }>, reply: FastifyReply) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        return await deps.bulk.jobDetail(request.params.jobId, person);
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );

  app.get(
    '/api/bulk/jobs/:jobId/results',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string', minLength: 1, maxLength: 40 } } },
      },
    },
    async (request: FastifyRequest<{ Params: { jobId: string } }>, reply: FastifyReply) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        return await deps.bulk.results(request.params.jobId, request.query, person);
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );

  app.get(
    '/api/bulk/jobs/:jobId/failures.csv',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string', minLength: 1, maxLength: 40 } } },
      },
    },
    async (request: FastifyRequest<{ Params: { jobId: string } }>, reply: FastifyReply) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        const csv = await deps.bulk.failuresCsv(request.params.jobId, person);
        return reply.header('content-type', 'text/csv; charset=utf-8').send(csv);
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );

  app.post(
    '/api/bulk/jobs/:jobId/parse',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string', minLength: 1, maxLength: 40 } } },
        body: {
          type: 'object',
          required: ['column_mapping', 'natural_key_column'],
          properties: {
            column_mapping: { type: 'object', additionalProperties: { type: 'string' } },
            natural_key_column: { type: 'string', minLength: 1, maxLength: 120 },
          },
        },
      },
    },
    async (
      request: FastifyRequest<{ Params: { jobId: string }; Body: { column_mapping: Record<string, string>; natural_key_column: string } }>,
      reply: FastifyReply,
    ) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        const row = await parseJob(deps.bulkRunner, {
          job_id: request.params.jobId,
          column_mapping: request.body.column_mapping,
          natural_key_column: request.body.natural_key_column,
          actor: person,
        });
        return reply.code(200).send({ ...row, recorded_at: iso(row.recorded_at) });
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );

  app.post(
    '/api/bulk/jobs/:jobId/validate',
    {
      schema: {
        params: { type: 'object', required: ['jobId'], properties: { jobId: { type: 'string', minLength: 1, maxLength: 40 } } },
        body: {
          type: 'object',
          required: ['rows'],
          properties: { rows: { type: 'array', maxItems: 10000, items: { type: 'object', additionalProperties: true } } },
        },
      },
    },
    async (
      request: FastifyRequest<{ Params: { jobId: string }; Body: { rows: readonly BulkInputRow[] } }>,
      reply: FastifyReply,
    ) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        const outcomes = await validateJob(deps.bulkRunner, {
          job_id: request.params.jobId,
          rows: request.body.rows,
          actor: person,
        });
        return reply.code(200).send(outcomes.map((row) => ({ ...row, recorded_at: iso(row.recorded_at) })));
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );
}
