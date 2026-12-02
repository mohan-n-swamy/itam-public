// report-routes — the thin HTTP surface over report-portal (S37). Every
// handler validates nothing the service does not re-validate; the portal
// re-checks HR freshness and roles against live rows on every call. Refusals
// map by error name/status; unknown errors are 500 with no message leakage.
//
// POST /api/reports/slices is deliberately NOT registered here: money-routes.ts
// (root-owned) already registers that exact path (Astra final review, root-
// feedback.md: "Existing /api/reports/slices POST already registered
// elsewhere, root will consolidate conflict when mounting"). Registering both
// on the same Fastify instance throws FST_ERR_DUPLICATED_ROUTE at boot, so
// this lane keeps only the GET (list) and the run/drilldown/export.csv POSTs,
// which money-routes.ts does not define. If root retires the money-routes
// version, saveSlice() on report-portal is still available to wire back in.
//
// Run/drilldown/export accept either a persisted saved_slice_id (ownership
// enforced by report-engine, N98) or an inline `dimensions` slice. The inline
// slice is the ad-hoc form of the report-engine.md § 1.2 rule-3 slice every
// figure carries visibly; it is assembled in memory and never persisted. This
// is what unblocks report readers who cannot save slices (POST slices is
// Finance-gated in access-policy): the read routes already admit
// it/finance/security/leadership.
// rigor: small

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ReportRefusedError, type ReportPortal } from '../../services/report-portal.js';
import { SavedSliceNotFoundError, FleetTotalRefusedError, SchemaPendingReportError, OmittedFigureError, SAVED_SLICE_DIMENSIONS } from '../../services/report-engine.js';

export type ReportRouteDeps = Readonly<{
  resolvePerson(request: FastifyRequest): Promise<string>;
  reports: ReportPortal;
}>;

async function actor(deps: ReportRouteDeps, request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  // Every report route passes here first; money figures (R10, R11, R16) must never sit in a shared or browser cache.
  reply.header('Cache-Control', 'no-store');
  try {
    return await deps.resolvePerson(request);
  } catch {
    await reply.code(401).send({ error: 'unauthenticated' });
    return null;
  }
}

async function mapError(reply: FastifyReply, error: unknown): Promise<void> {
  if (error instanceof ReportRefusedError) {
    await reply.code(error.statusCode).send({ error: error.name });
    return;
  }
  if (error instanceof SavedSliceNotFoundError) {
    await reply.code(404).send({ error: 'SavedSliceNotFoundError' });
    return;
  }
  if (error instanceof FleetTotalRefusedError || error instanceof SchemaPendingReportError || error instanceof OmittedFigureError) {
    await reply.code(422).send({ error: error.constructor.name });
    return;
  }
  await reply.code(500).send({ error: 'internal_server_error' });
}

export function registerReportRoutes(app: FastifyInstance, deps: ReportRouteDeps): void {
  app.get('/api/reports/catalogue', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.reports.catalogue(person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.get('/api/reports/slices', async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.reports.listSlices(person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  // rigor: small
  // POST /api/reports/slices is NOT registered here — see the file header:
  // money-routes.ts (root-owned) already owns that path. deps.reports still
  // exposes saveSlice() below only so callers with a direct portal reference
  // (tests, a future consolidation) can reach it without a duplicate route.

  const sliceDimensionsSchema = {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['dimension', 'value'],
      properties: {
        dimension: { type: 'string', enum: [...SAVED_SLICE_DIMENSIONS] },
        value: { type: 'string', minLength: 1, maxLength: 200 },
      },
    },
  } as const;

  const runBody = {
    type: 'object',
    required: ['report_code', 'as_of'],
    properties: {
      saved_slice_id: { type: 'string', minLength: 1, maxLength: 36 },
      dimensions: sliceDimensionsSchema,
      report_code: { type: 'string', minLength: 1, maxLength: 6 },
      as_of: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    },
  } as const;

  app.post('/api/reports/run', { schema: { body: runBody } }, async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      return await deps.reports.run(request.body, person);
    } catch (error) {
      return mapError(reply, error);
    }
  });

  app.post(
    '/api/reports/drilldown',
    {
      schema: {
        body: {
          type: 'object',
          required: ['report_code', 'figure_key', 'as_of'],
          properties: {
            saved_slice_id: { type: 'string', minLength: 1, maxLength: 36 },
            dimensions: sliceDimensionsSchema,
            report_code: { type: 'string', minLength: 1, maxLength: 6 },
            figure_key: { type: 'string', minLength: 1, maxLength: 500 },
            as_of: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const person = await actor(deps, request, reply);
      if (person === null) return;
      try {
        return await deps.reports.drilldown(request.body, person);
      } catch (error) {
        return mapError(reply, error);
      }
    },
  );

  app.post('/api/reports/export.csv', { schema: { body: runBody } }, async (request: FastifyRequest, reply: FastifyReply) => {
    const person = await actor(deps, request, reply);
    if (person === null) return;
    try {
      const csv = await deps.reports.exportCsv(request.body, person);
      return reply.header('content-type', 'text/csv; charset=utf-8').send(csv);
    } catch (error) {
      return mapError(reply, error);
    }
  });
}
