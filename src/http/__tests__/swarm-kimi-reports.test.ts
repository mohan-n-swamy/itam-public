// HTTP boundary tests for the kimi-reports lane routes: actor binding, refusal
// mapping, CSV content type, and no error-message leakage on unknown failures.
// rigor: small

import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerReportRoutes } from '../routes/report-routes.js';
import { registerArchiveRoutes } from '../routes/archive-routes.js';
import { registerBulkRoutes } from '../routes/bulk-routes.js';
import { ReportRefusedError } from '../../services/report-portal.js';
import { ArchiveRefusedError } from '../../services/archive-portal.js';
import { BulkRefusedError } from '../../services/bulk-portal.js';
import { SavedSliceNotFoundError } from '../../services/report-engine.js';
import { BulkExecutionUnconfirmedError } from '../../services/bulk-runner.js';

const page = { items: [], total: 0, next_cursor: null, computed_at: '2026-09-08T00:00:00.000000Z', people_feed_as_of: '2026-09-08T00:00:00.000000Z', coverage: { basis: 'b', omitted_entity_kinds: [] } };

function reportStub() {
  return {
    catalogue: vi.fn(async () => ({ reports: [], slice_dimensions: [], computed_at: 't', people_feed_as_of: 't' })),
    listSlices: vi.fn(async () => ({ slices: [], computed_at: 't', people_feed_as_of: 't' })),
    saveSlice: vi.fn(async (body: unknown, actor: string) => ({ slice: { saved_slice_id: 's1', owner_person_id: actor }, dimensions: [] })),
    run: vi.fn(async () => ({ figures: [], omissions: [] })),
    drilldown: vi.fn(async () => ({ total: 0, members: [], truncated: false })),
    exportCsv: vi.fn(async () => '# report=R2\nfigure_key,count,computed_at,evidence_refs\n'),
  };
}

describe('report HTTP boundary', () => {
  // rigor: small
  it('binds routes to the authenticated actor and never the client-supplied owner', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      expect((await app.inject('/api/reports/catalogue')).statusCode).toBe(200);
      expect(reports.catalogue).toHaveBeenCalledWith('person-9');
      const run = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { saved_slice_id: 's1', report_code: 'R2', as_of: '2026-09-08' } });
      expect(run.statusCode).toBe(200);
      expect(run.headers['cache-control']).toBe('no-store');
    } finally {
      await app.close();
    }
  });

  // Astra final review: money-routes.ts (root-owned) already registers
  // POST /api/reports/slices; two handlers for one path on the same Fastify
  // instance throw FST_ERR_DUPLICATED_ROUTE at boot. report-routes.ts must
  // not register it — asserted as non-registration (404, handler never
  // called), not a refusal from inside a handler that doesn't exist.
  it('does not register a second POST /api/reports/slices (money-routes.ts owns it)', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      const saved = await app.inject({ method: 'POST', url: '/api/reports/slices', payload: { name: 'mine', dimensions: [] } });
      expect(saved.statusCode).toBe(404);
      expect(reports.saveSlice).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('accepts an inline dimensions slice on run/drilldown/export and stays actor-bound', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      const body = { report_code: 'R2', as_of: '2026-09-08', dimensions: [{ dimension: 'city', value: 'Bengaluru' }] };
      const run = await app.inject({ method: 'POST', url: '/api/reports/run', payload: body });
      expect(run.statusCode).toBe(200);
      expect(reports.run).toHaveBeenCalledWith(body, 'person-9');
      const drill = await app.inject({ method: 'POST', url: '/api/reports/drilldown', payload: { ...body, figure_key: 'a|b|c' } });
      expect(drill.statusCode).toBe(200);
      const csv = await app.inject({ method: 'POST', url: '/api/reports/export.csv', payload: body });
      expect(csv.statusCode).toBe(200);
      expect(csv.headers['cache-control']).toBe('no-store');
      expect(csv.headers['content-type']).toContain('text/csv');
    } finally {
      await app.close();
    }
  });

  it('runs with neither saved_slice_id nor dimensions — the stated no-dimension slice', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      const run = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { report_code: 'R2', as_of: '2026-09-08' } });
      expect(run.statusCode).toBe(200);
      expect(reports.run).toHaveBeenCalledWith({ report_code: 'R2', as_of: '2026-09-08' }, 'person-9');
    } finally {
      await app.close();
    }
  });

  it('refuses an unknown slice dimension at the boundary without calling the service', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      const run = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { report_code: 'R2', as_of: '2026-09-08', dimensions: [{ dimension: 'moon', value: 'x' }] } });
      expect(run.statusCode).toBe(400);
      expect(reports.run).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('maps refusals and hides unknown errors', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      reports.run.mockRejectedValueOnce(new ReportRefusedError('ReportAccessRefusedError', 403));
      expect((await app.inject({ method: 'POST', url: '/api/reports/run', payload: { saved_slice_id: 's1', report_code: 'R2', as_of: '2026-09-08' } })).statusCode).toBe(403);
      reports.run.mockRejectedValueOnce(new SavedSliceNotFoundError('private slice detail'));
      const missing = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { saved_slice_id: 's1', report_code: 'R2', as_of: '2026-09-08' } });
      expect(missing.statusCode).toBe(404);
      expect(missing.json()).toEqual({ error: 'SavedSliceNotFoundError' });
      reports.run.mockRejectedValueOnce(new Error('password=private'));
      const failed = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { saved_slice_id: 's1', report_code: 'R2', as_of: '2026-09-08' } });
      expect(failed.statusCode).toBe(500);
      expect(failed.json()).toEqual({ error: 'internal_server_error' });
    } finally {
      await app.close();
    }
  });

  it('serves the export as text/csv', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => 'person-9', reports: reports as never });
    try {
      const res = await app.inject({ method: 'POST', url: '/api/reports/export.csv', payload: { saved_slice_id: 's1', report_code: 'R2', as_of: '2026-09-08' } });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.body).toContain('# report=R2');
    } finally {
      await app.close();
    }
  });

  it('returns 401 without calling the service when unauthenticated', async () => {
    const app = Fastify();
    const reports = reportStub();
    registerReportRoutes(app, { resolvePerson: async () => { throw new Error('no session'); }, reports: reports as never });
    try {
      expect((await app.inject('/api/reports/catalogue')).statusCode).toBe(401);
      expect(reports.catalogue).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});

describe('archive HTTP boundary', () => {
  it('binds list/detail/export to the actor and maps refusals', async () => {
    const app = Fastify();
    const archive = {
      list: vi.fn(async () => page),
      detail: vi.fn(async () => ({ entry: {}, history: [], source_links: [], history_basis: 'b', coverage: page.coverage })),
      exportCsv: vi.fn(async () => 'kind,id\n'),
    };
    registerArchiveRoutes(app, { resolvePerson: async () => 'auditor-1', archive: archive as never });
    try {
      expect((await app.inject('/api/archive?kind=asset&disposition=merged')).statusCode).toBe(200);
      expect(archive.list).toHaveBeenCalledWith({ kind: 'asset', disposition: 'merged' }, 'auditor-1');
      expect((await app.inject('/api/archive/asset/abc-1')).statusCode).toBe(200);
      expect(archive.detail).toHaveBeenCalledWith('asset', 'abc-1', 'auditor-1');
      const csv = await app.inject('/api/archive/export.csv?kind=person');
      expect(csv.headers['content-type']).toContain('text/csv');
      archive.detail.mockRejectedValueOnce(new ArchiveRefusedError('ArchiveNotFoundError', 404));
      expect((await app.inject('/api/archive/asset/none')).statusCode).toBe(404);
      archive.list.mockRejectedValueOnce(new Error('private'));
      const failed = await app.inject('/api/archive');
      expect(failed.statusCode).toBe(500);
      expect(failed.json()).toEqual({ error: 'internal_server_error' });
    } finally {
      await app.close();
    }
  });
});

describe('bulk HTTP boundary', () => {
  function bulkStub() {
    return {
      listJobs: vi.fn(async () => ({ jobs: [], next_cursor: null, computed_at: 't', people_feed_as_of: 't' })),
      jobDetail: vi.fn(async () => ({ job: {}, stages: [], parse: null, dry_runs: [], confirms: [], overrides: [], outcome_counts: {}, bar: { bar_percent: null, status: 'refused-unset', reason: 'N58' } })),
      results: vi.fn(async () => ({ outcomes: [], computed_at: 't', people_feed_as_of: 't' })),
      failuresCsv: vi.fn(async () => 'natural_key_value,produced_by_stage,outcome,reason\n'),
      bar: vi.fn(async () => ({ bar: { bar_percent: null, status: 'refused-unset', reason: 'N58' }, computed_at: 't', people_feed_as_of: 't' })),
    };
  }
  const runner = {} as never;

  it('binds job reads to the actor; failures file is CSV', async () => {
    const app = Fastify();
    const bulk = bulkStub();
    registerBulkRoutes(app, { resolvePerson: async () => 'it-1', bulk: bulk as never, bulkRunner: runner });
    try {
      expect((await app.inject('/api/bulk/jobs?stage=halted')).statusCode).toBe(200);
      expect(bulk.listJobs).toHaveBeenCalledWith({ stage: 'halted' }, 'it-1');
      expect((await app.inject('/api/bulk/jobs/BJ-2026-00001')).statusCode).toBe(200);
      expect(bulk.jobDetail).toHaveBeenCalledWith('BJ-2026-00001', 'it-1');
      expect((await app.inject('/api/bulk/jobs/BJ-2026-00001/results?stage=execute')).statusCode).toBe(200);
      const csv = await app.inject('/api/bulk/jobs/BJ-2026-00001/failures.csv');
      expect(csv.headers['content-type']).toContain('text/csv');
      expect((await app.inject('/api/bulk/bar')).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('maps portal and runner refusals; 404 for unknown job, 409 for unconfirmed execute-path errors', async () => {
    const app = Fastify();
    const bulk = bulkStub();
    registerBulkRoutes(app, { resolvePerson: async () => 'it-1', bulk: bulk as never, bulkRunner: runner });
    try {
      bulk.jobDetail.mockRejectedValueOnce(new BulkRefusedError('BulkNotFoundError', 404));
      expect((await app.inject('/api/bulk/jobs/BJ-none')).statusCode).toBe(404);
      bulk.results.mockRejectedValueOnce(new BulkExecutionUnconfirmedError('private detail'));
      const res = await app.inject('/api/bulk/jobs/BJ-1/results');
      expect(res.statusCode).toBe(409);
      expect(res.json().error).toBe('BulkExecutionUnconfirmedError');
      bulk.listJobs.mockRejectedValueOnce(new Error('connection string private'));
      const failed = await app.inject('/api/bulk/jobs');
      expect(failed.statusCode).toBe(500);
      expect(failed.json()).toEqual({ error: 'internal_server_error' });
    } finally {
      await app.close();
    }
  });
});
