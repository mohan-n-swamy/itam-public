// Focused behavioural tests for the kimi-reports lane: saved-slice ownership,
// bulk payload/confirm discipline, row error recovery, idempotent replay,
// CSV injection guards, money provenance and the zero-invented-fallback
// catalogue. In-memory fakes only; no database, no fabricated business values.

import { describe, expect, it, vi } from 'vitest';
import { indiaToday } from '../../shared/india-time.js';
import {
  listSavedSlices,
  SavedSliceNotFoundError,
  type SavedSliceRow,
} from '../report-engine.js';
import {
  confirmJob,
  dryRunJob,
  executeJob,
  parseJob,
  uploadJob,
  validateJob,
  BulkExecutionUnconfirmedError,
  type BulkJobConfirmRow,
  type BulkJobDryRunRow,
  type BulkJobRow,
  type BulkJobRowOutcomeRow,
  type BulkJobStageRow,
  type BulkRunnerDb,
  type BulkRunnerDeps,
  type BulkStage,
} from '../bulk-runner.js';
import { csvCell, createReportPortal, renderReportCsv, ReportRefusedError, REPORT_CATALOGUE } from '../report-portal.js';
import { ACCESS_ROLE } from '../access-policy.js';
import { readBlastRadiusBar } from '../bulk-portal.js';
import { renderArchiveCsv } from '../archive-portal.js';
import type { DbHandle, Queryable } from '../../db/pool.js';
import type { ReportResult } from '../report-engine.js';

// ---------------------------------------------------------------------------
// Saved slices
// ---------------------------------------------------------------------------

describe('report-engine listSavedSlices (S37 catalogue surface)', () => {
  const rows: SavedSliceRow[] = [
    { saved_slice_id: 's1', owner_person_id: 'owner-1', name: 'BLR laptops', created_at: new Date('2026-09-01T00:00:00Z') },
    { saved_slice_id: 's2', owner_person_id: 'owner-1', name: 'HYD estate', created_at: new Date('2026-09-02T00:00:00Z') },
  ];
  const db = { listSavedSlicesForOwner: async (owner: string) => rows.filter((row) => row.owner_person_id === owner) };

  it('lists only the requesting owner’s slices (N98 private-by-default)', async () => {
    const mine = await listSavedSlices(db, 'owner-1');
    expect(mine.map((row) => row.saved_slice_id)).toEqual(['s1', 's2']);
    expect(await listSavedSlices(db, 'someone-else')).toEqual([]);
  });

  it('refuses an empty owner rather than listing across owners', async () => {
    await expect(listSavedSlices(db, '')).rejects.toThrow(SavedSliceNotFoundError);
    await expect(listSavedSlices(db, '   ')).rejects.toThrow(SavedSliceNotFoundError);
  });
});

// ---------------------------------------------------------------------------
// Catalogue: zero invented fallback
// ---------------------------------------------------------------------------

describe('report catalogue (zero invented fallback)', () => {
  it('computes only the reports whose grain is fully sourced; every other entry carries a stated reason', () => {
    const computable = REPORT_CATALOGUE.filter((entry) => entry.availability === 'computable').map((entry) => entry.report_code);
    expect(computable).toEqual(['R2', 'R3', 'R4', 'R10', 'R11', 'R12', 'R14', 'R15', 'R16', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R24', 'R25', 'R26', 'R27', 'R29', 'R31']);
    for (const entry of REPORT_CATALOGUE) {
      if (entry.availability === 'omitted') expect(entry.omission_reason).toBeTruthy();
      else expect(entry.omission_reason).toBeNull();
    }
    expect(REPORT_CATALOGUE).toHaveLength(31);
  });

  it('never fabricates vendor-performance or money figures', () => {
    const r23 = REPORT_CATALOGUE.find((entry) => entry.report_code === 'R23');
    expect(r23?.availability).toBe('omitted');
    expect(r23?.omission_reason).toMatch(/no applied vendor performance source/i);
    for (const code of ['R5', 'R6', 'R7', 'R8', 'R9', 'R28']) { // R14 counts the replacement wave and multiplies no money
      expect(REPORT_CATALOGUE.find((entry) => entry.report_code === code)?.availability).toBe('omitted');
    }
  });
});

// ---------------------------------------------------------------------------
// CSV guards: injection and scope preservation
// ---------------------------------------------------------------------------

describe('csvCell injection guard', () => {
  it.each(['=HYPERLINK("http://evil","x")', '+1+2', '-100', '@cmd', '	lead-tab'])('neutralises %j', (value) => {
    const cell = csvCell(value);
    expect(cell).not.toBe(value);
    const unwrapped = cell.startsWith('"') ? cell.slice(1) : cell;
    expect(unwrapped.startsWith("'")).toBe(true);
  });

  it('passes plain values through and quotes separators', () => {
    expect(csvCell('Bangalore')).toBe('Bangalore');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(null)).toBe('');
  });
});

describe('renderReportCsv (scope-preserving export, money provenance)', () => {
  const result: ReportResult = {
    report_code: 'R2',
    as_of: '2026-09-08',
    slice: {
      slice: { saved_slice_id: 's1', owner_person_id: 'o', name: 'BLR', created_at: new Date('2026-09-01T00:00:00Z') },
      dimensions: [
        { saved_slice_id: 's1', dimension: 'city', value: '=Bangalore' },
        { saved_slice_id: 's1', dimension: 'status', value: 'Available' },
      ],
    },
    figures: [
      { key: 'loc-1|110', count: 7, computed_at: new Date('2026-09-08T04:00:00Z'), evidence_refs: ['drilldown:R2:loc-1|110'] },
      { key: 'money-no-currency', amount_paise: 500n, computed_at: new Date('2026-09-08T04:00:00Z'), evidence_refs: [] },
    ],
    omissions: [{ marker: 'slice:cost_centre', reason: 'no applied source column' }],
  };

  it('carries the slice and as-at with the figures and guards every cell', () => {
    const csv = renderReportCsv(result);
    expect(csv).toContain('# report=R2');
    expect(csv).toContain('# slice=city==Bangalore; status=Available');
    expect(csv).toContain('# as_of=2026-09-08');
    expect(csv).toContain('loc-1|110,7,2026-09-08T04:00:00.000Z,drilldown:R2:loc-1|110');
    expect(csv).toContain('OMITTED slice:cost_centre');
  });

  it('drops a money figure that lacks a currency rather than exporting unprovenanced money', () => {
    expect(renderReportCsv(result)).not.toContain('money-no-currency');
  });
});

describe('renderArchiveCsv injection guard', () => {
  it('guards hostile stored values in the cohort export', () => {
    const csv = renderArchiveCsv([
      { kind: 'asset', id: 'a1', reference: '=TAG-1', disposition: 'merged', model_or_title: 'x', location_or_city: 'BLR', archived_signal_at: '2026-09-01T00:00:00Z' },
    ]);
    expect(csv).toContain("'=TAG-1");
    expect(csv.split('\n')[1]).toBe('kind,id,reference,disposition,model_or_title,location_or_city,archived_signal_at');
  });
});

// ---------------------------------------------------------------------------
// Bulk runner: in-memory db
// ---------------------------------------------------------------------------

type MemDb = BulkRunnerDb & { jobs: BulkJobRow[]; stages: BulkJobStageRow[]; dryRuns: BulkJobDryRunRow[]; confirms: BulkJobConfirmRow[]; outcomes: BulkJobRowOutcomeRow[] };

function makeBulkDb(): MemDb {
  const jobs: BulkJobRow[] = [];
  const stages: BulkJobStageRow[] = [];
  const dryRuns: BulkJobDryRunRow[] = [];
  const confirms: BulkJobConfirmRow[] = [];
  const outcomes: BulkJobRowOutcomeRow[] = [];
  const currentStage = (job_id: string): BulkStage | null => {
    const last = stages.filter((row) => row.job_id === job_id).at(-1);
    return last ? last.to_stage : null;
  };
  const db: MemDb = {
    jobs, stages, dryRuns, confirms, outcomes,
    transaction: async (fn) => fn(db),
    inner: { query: async () => ({ rows: [], rowCount: 0 }) },
    lockJob: async () => {},
    assertActorAuthorized: async () => {},
    findJob: async (job_id) => jobs.find((row) => row.job_id === job_id) ?? null,
    findJobByIdempotencyKey: async (key) => jobs.find((row) => row.idempotency_key === key) ?? null,
    insertJob: async (row) => { jobs.push(row); },
    findCurrentStage: async (job_id) => currentStage(job_id),
    insertStage: async (row) => {
      const legal: [BulkStage | null, BulkStage][] = [
        [null, 'upload'], ['upload', 'parse'], ['parse', 'validate'], ['validate', 'dry_run'],
        ['dry_run', 'confirm'], ['confirm', 'execute'], ['execute', 'result'], ['execute', 'halted'], ['halted', 'dry_run'],
      ];
      if (!legal.some(([from, to]) => from === row.from_stage && to === row.to_stage)) throw new Error('illegal stage advancement');
      if (currentStage(row.job_id) !== row.from_stage) throw new Error('stage does not start from current');
      stages.push(row);
    },
    insertParse: async () => {},
    insertDryRun: async (row) => { dryRuns.push(row); },
    findLatestDryRun: async (job_id) => dryRuns.filter((row) => row.job_id === job_id).at(-1) ?? null,
    insertConfirm: async (row) => { confirms.push(row); },
    findConfirmForDryRun: async (job_id, dry_run_id) =>
      confirms.find((row) => row.job_id === job_id && row.dry_run_id === dry_run_id) ?? null,
    insertRowOutcome: async (row) => { outcomes.push(row); },
    listRowOutcomes: async (job_id, stage) => outcomes.filter((row) => row.job_id === job_id && (!stage || row.produced_by_stage === stage)),
  };
  return db;
}

const OP = 'Asset transfer between sites' as const;
const rowsOf = (keys: string[]) => keys.map((key) => ({ natural_key_value: key, data: { asset_tag: key } }));

function makeDeps(db: MemDb, failing: string[] = []) {
  return {
    db,
    validators: {
      [OP]: async (row: { natural_key_value: string }) =>
        row.natural_key_value === 'bad-row' ? { ok: false as const, reason: 'synthetic invalid row' } : { ok: true as const },
    } as unknown as BulkRunnerDeps['validators'],
    dryRunComputers: {
      [OP]: async (row: { natural_key_value: string }) => ({
        natural_key_value: row.natural_key_value,
        outcome: 'updated' as const,
        reason: null,
        before: null,
        after: { asset_tag: row.natural_key_value },
      }),
    } as unknown as BulkRunnerDeps['dryRunComputers'],
    singleItemServices: {
      movement: {
        // rigor: small — additive actor param on an already-planned, already-tested seam.
        apply: async (_tx: unknown, row: { natural_key_value: string }, _actor: string) => {
          if (failing.includes(row.natural_key_value)) throw new Error('synthetic write failure');
          return { movement_row_id: `mov-${row.natural_key_value}`, audit_row_id: `aud-${row.natural_key_value}` };
        },
      },
    },
  };
}

async function confirmedJob(db: MemDb, keys: string[], failing: string[] = []) {
  const deps = makeDeps(db, failing);
  await uploadJob(deps, { job_id: 'BJ-2026-00001', file_digest: 'sha256:synthetic', operation_type: OP, declared_scope: 'synthetic site', natural_key_column: 'asset_tag', actor: 'human-1', idempotency_key: 'idem-1' });
  await parseJob(deps, { job_id: 'BJ-2026-00001', column_mapping: { asset_tag: 'asset_tag' }, natural_key_column: 'asset_tag', actor: 'human-1' });
  await validateJob(deps, { job_id: 'BJ-2026-00001', rows: rowsOf(keys), actor: 'human-1' });
  const dryRun = await dryRunJob(deps, { job_id: 'BJ-2026-00001', rows: rowsOf(keys), actor: 'human-1', addressed_scope_count: 10, scope_as_at: new Date('2026-09-08T00:00:00Z') });
  await confirmJob(deps, { job_id: 'BJ-2026-00001', dry_run_id: dryRun.dry_run_id, confirmer: 'human-2', written_reason: 'synthetic acceptance of the diff' });
  return deps;
}

describe('bulk-runner confirm/execute discipline', () => {
  it('rejects an execute payload whose natural keys differ from the confirmed dry run', async () => {
    const db = makeBulkDb();
    const deps = await confirmedJob(db, ['A-1', 'A-2']);
    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows: rowsOf(['A-1', 'A-3']), actor: 'human-1' }))
      .rejects.toThrow(BulkExecutionUnconfirmedError);
    // No stage stamp, no outcome row: the refusal happens before any write.
    expect(db.stages.map((row) => row.to_stage)).toEqual(['upload', 'parse', 'validate', 'dry_run', 'confirm']);
    expect(db.outcomes.filter((row) => row.produced_by_stage === 'execute')).toEqual([]);
  });

  it('recovers a row-level write failure as halted with applied rows retained, never rolled back', async () => {
    const db = makeBulkDb();
    const deps = await confirmedJob(db, ['A-1', 'A-2', 'A-3'], ['A-2']);
    const outcomes = await executeJob(deps, { job_id: 'BJ-2026-00001', rows: rowsOf(['A-1', 'A-2', 'A-3']), actor: 'human-1' });
    expect(outcomes.map((row) => row.outcome)).toEqual(['applied', 'failed to write']);
    expect(outcomes[0]?.movement_row_id).toBe('mov-A-1');
    expect(outcomes[1]?.reason).toBe('synthetic write failure');
    expect(db.stages.at(-1)?.to_stage).toBe('halted');
  });

  it('replays an upload idempotently: the same idempotency key returns the existing job, never a second', async () => {
    const db = makeBulkDb();
    const deps = makeDeps(db);
    const input = { job_id: 'BJ-2026-00009', file_digest: 'sha256:synthetic', operation_type: OP, declared_scope: 'synthetic', natural_key_column: 'asset_tag', actor: 'human-1', idempotency_key: 'idem-replay' };
    const first = await uploadJob(deps, input);
    const second = await uploadJob(deps, { ...input, job_id: 'BJ-2026-00099' });
    expect(second.job_id).toBe(first.job_id);
    expect(db.jobs).toHaveLength(1);
  });

  it('records skipped rows with reasons at execute when validation fails there (row error recovery)', async () => {
    const db = makeBulkDb();
    const deps = await confirmedJob(db, ['ok-1', 'bad-row']);
    const outcomes = await executeJob(deps, { job_id: 'BJ-2026-00001', rows: rowsOf(['ok-1', 'bad-row']), actor: 'human-1' });
    expect(outcomes.map((row) => [row.natural_key_value, row.outcome])).toEqual([
      ['ok-1', 'applied'],
      ['bad-row', 'skipped'],
    ]);
    expect(outcomes[1]?.reason).toBe('synthetic invalid row');
    expect(db.stages.at(-1)?.to_stage).toBe('result');
  });
});

// ---------------------------------------------------------------------------
// Blast-radius bar: N58 unset stays an explicit refusal
// ---------------------------------------------------------------------------

describe('readBlastRadiusBar (partial failure threshold)', () => {
  const policyRow = {
    version_id: 'v1', publication_number: 1, previous_version_id: null,
    effective_on: '2026-09-08', effective_at: new Date('2026-09-08T00:00:00Z'), published_at: new Date('2026-09-08T00:00:00Z'),
    published_by: 'human-1', reason: 'synthetic', audit_event_id: 'a1', idempotency_key: 'k1',
  };
  const fakeTx = (rows: unknown[]): Queryable => ({
    query: async (sql: string) => {
      if (sql.includes('pg_advisory')) return { rows: [], rowCount: 0, command: 'SELECT', oid: 0, fields: [] };
      if (sql.includes('policy_publication')) return { rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] };
      throw new Error(`unexpected SQL in test fake: ${sql}`);
    },
  }) as unknown as Queryable;

  it('returns an explicit refused-unset when no policy publication exists', async () => {
    const bar = await readBlastRadiusBar(fakeTx([]));
    expect(bar.status).toBe('refused-unset');
    expect(bar.bar_percent).toBeNull();
    if (bar.status !== 'refused-unset') throw new Error('expected refused-unset');
    expect(bar.reason).toMatch(/N58/);
  });

  it('returns an explicit refused-unset when the dial is published as null', async () => {
    const bar = await readBlastRadiusBar(fakeTx([{ ...policyRow, values: { 'bulk.failure_threshold_percent': null } }]));
    expect(bar.status).toBe('refused-unset');
  });

  it('returns the published value with its version id, never a default', async () => {
    const bar = await readBlastRadiusBar(fakeTx([{ ...policyRow, values: { 'bulk.failure_threshold_percent': 25 } }]));
    expect(bar).toEqual({ bar_percent: 25, status: 'published', policy_version_id: 'v1' });
  });
});

// ---------------------------------------------------------------------------
// Report portal: direct (ad-hoc slice) run — the report-reader journey that
// does not pass through the Finance-gated slice save. In-memory fakes only.
// ---------------------------------------------------------------------------

describe('report portal direct run (ad-hoc slice, no persisted slice)', () => {
  const today = indiaToday();

  function makePortal(opts: {
    roles?: number[];
    aggregateRows?: Record<string, unknown>[];
    memberRows?: Record<string, unknown>[];
    savedSlice?: SavedSliceRow | null;
  } = {}) {
    const engineCalls: string[] = [];
    const queries: { sql: string; params: readonly unknown[] }[] = [];
    const tx: Queryable = {
      query: async (sql: string, params?: readonly unknown[]) => {
        queries.push({ sql, params: params ?? [] });
        if (sql.startsWith('SET TRANSACTION')) return { rows: [], rowCount: 0 };
        if (sql.includes('GROUP BY')) return { rows: opts.aggregateRows ?? [], rowCount: (opts.aggregateRows ?? []).length };
        if (sql.includes('LIMIT 501')) return { rows: opts.memberRows ?? [], rowCount: (opts.memberRows ?? []).length };
        if (sql.includes('people_employee')) {
          return {
            rows: [{
              status: 'active', not_exited: true, feed_fresh: true,
              computed_at: '2026-09-08T00:00:00.000Z', people_feed_as_of: '2026-09-08T00:00:00.000Z',
              roles: opts.roles ?? [ACCESS_ROLE.it],
            }],
            rowCount: 1,
          };
        }
        throw new Error(`unexpected SQL in test fake: ${sql}`);
      },
    };
    const db: DbHandle = { query: tx.query, transaction: async (fn) => fn(tx), end: async () => {} };
    const engine = {
      transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(engine),
      insertSavedSlice: async () => { engineCalls.push('insertSavedSlice'); },
      insertSavedSliceDimension: async () => { engineCalls.push('insertSavedSliceDimension'); },
      findSavedSlice: async (id: string) => { engineCalls.push(`findSavedSlice:${id}`); return opts.savedSlice ?? null; },
      listSavedSliceDimensions: async () => [],
      listSavedSlicesForOwner: async () => [],
    };
    const portal = createReportPortal({ db, bindEngine: () => engine as never });
    return { portal, engineCalls, queries };
  }

  it('uses the India business day for current reports, drill, export and age boundaries before UTC midnight', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-09T20:00:00Z'));
    try {
      const { portal, queries } = makePortal({
        aggregateRows: [{ g0: 10, g1: 'Boundary model', g2: '1-3', n: 1 }],
        memberRows: [{ asset_id: 'boundary-asset', asset_tag: 'BOUNDARY', serial_number: 'BOUNDARY', model: 'Boundary model', state_code: 110 }],
      });
      const input = { report_code: 'R12', as_of: '2026-09-10', dimensions: [] };
      const result = await portal.run(input, 'it-person');
      expect(result.figures).toHaveLength(1);
      expect(result.omissions).toEqual([]);
      expect((await portal.drilldown({ ...input, figure_key: result.figures[0]!.key }, 'it-person')).total).toBe(1);
      expect(await portal.exportCsv(input, 'it-person')).toContain('# as_of=2026-09-10');
      const ageQueries = queries.filter(({ sql }) => sql.includes('a.purchase_date'));
      expect(ageQueries).toHaveLength(3);
      for (const { sql } of ageQueries) {
        expect(sql).toContain("CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata'");
        expect(sql).not.toContain('CURRENT_DATE');
      }
      const previous = await portal.run({ ...input, as_of: '2026-09-09' }, 'it-person');
      expect(previous.figures).toEqual([]);
      expect(previous.omissions.length).toBeGreaterThan(0);
      expect(queries.filter(({ sql }) => sql.includes('a.purchase_date'))).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows sysadmin to run, drill and export another owner saved slice without impersonation', async () => {
    const savedSlice = { saved_slice_id: '00000000-0000-4000-8000-000000000070', owner_person_id: 'other-person', name: 'Other owner', created_at: new Date() };
    const { portal } = makePortal({ roles: [ACCESS_ROLE.sysadmin], savedSlice });
    const input = { report_code: 'R2', saved_slice_id: savedSlice.saved_slice_id, as_of: today };
    expect((await portal.run(input, 'admin')).slice.slice.owner_person_id).toBe('other-person');
    await expect(portal.exportCsv(input, 'admin')).resolves.toContain('# report=R2');
    await expect(portal.drilldown({ ...input, figure_key: '["loc-1","Bengaluru ServiceHub","110"]' }, 'admin')).resolves.toMatchObject({ total: 0 });
  });

  it('allows sysadmin report reads while refusing saved-slice writes', async () => {
    const { portal, engineCalls } = makePortal({ roles: [ACCESS_ROLE.sysadmin] });
    expect((await portal.catalogue('admin')).reports.length).toBeGreaterThan(0);
    await expect(portal.run({ report_code: 'R2', as_of: today, dimensions: [] }, 'admin')).resolves.toBeDefined();
    await expect(portal.saveSlice({ name: 'Admin slice', dimensions: [] }, 'admin')).rejects.toThrow('ReportAccessRefusedError');
    expect(engineCalls).not.toContain('insertSavedSlice');
  });

  it('computes figures for an IT report reader from inline dimensions and never touches the slice store', async () => {
    const { portal, engineCalls } = makePortal({ aggregateRows: [{ g0: 'loc-1', g1: 'Bengaluru ServiceHub', g2: 110, n: 3 }] });
    const result = await portal.run({ report_code: 'R2', as_of: today, dimensions: [{ dimension: 'city', value: 'Bengaluru' }] }, 'it-person');
    expect(result.figures).toHaveLength(1);
    expect(result.figures[0]?.count).toBe(3);
    expect(result.omissions).toEqual([]);
    expect(result.slice.slice.saved_slice_id).toBe('ad-hoc');
    expect(result.slice.slice.owner_person_id).toBe('it-person');
    expect(result.slice.dimensions).toEqual([{ saved_slice_id: 'ad-hoc', dimension: 'city', value: 'Bengaluru' }]);
    expect(engineCalls).toEqual([]);
  });

  it('runs with an explicit empty dimensions array — the stated no-dimension slice the run form sends', async () => {
    const { portal } = makePortal({ aggregateRows: [{ g0: 'loc-1', g1: 'Bengaluru ServiceHub', g2: 110, n: 1 }] });
    const result = await portal.run({ report_code: 'R2', as_of: today, dimensions: [] }, 'it-person');
    expect(result.figures).toHaveLength(1);
    expect(result.slice.dimensions).toEqual([]);
  });

  it('ORs values within one dimension and ANDs across dimensions (M09 one-row-per-value; § 1.3 slices compose)', async () => {
    const { portal, queries } = makePortal({ aggregateRows: [] });
    await portal.run(
      {
        report_code: 'R3',
        as_of: today,
        dimensions: [
          { dimension: 'city', value: 'Bengaluru' },
          { dimension: 'city', value: 'Hyderabad' },
          { dimension: 'department', value: 'Infrastructure' },
        ],
      },
      'it-person',
    );
    const aggregate = queries.find((query) => query.sql.includes('GROUP BY'));
    if (!aggregate) throw new Error('aggregate query was not issued');
    // Old logic ANDed every entry: city = $1 AND city = $2 can never match a
    // row. The contract semantics: OR within a dimension, AND across them.
    expect(aggregate.sql).toContain('( p.office_city = $1 OR p.office_city = $2 )');
    expect(aggregate.sql).toContain('p.departments_hierarchy = $3');
    expect(aggregate.sql).not.toContain('p.office_city = $1 AND p.office_city = $2');
    expect(aggregate.params).toEqual(['Bengaluru', 'Hyderabad', 'Infrastructure']);
  });

  it('turns a dimension the report cannot honour into a stated omission, never a silently ignored filter', async () => {
    const { portal } = makePortal();
    const result = await portal.run({ report_code: 'R2', as_of: today, dimensions: [{ dimension: 'cost_centre', value: 'CC-9' }] }, 'it-person');
    expect(result.figures).toEqual([]);
    expect(result.omissions.map((omission) => omission.marker)).toEqual(['slice:cost_centre']);
  });

  it('keeps a non-computable report a stated catalogue omission on the direct path', async () => {
    const { portal } = makePortal();
    const result = await portal.run({ report_code: 'R5', as_of: today }, 'it-person');
    expect(result.figures).toEqual([]);
    expect(result.omissions[0]?.marker).toBe('catalogue:R5');
  });

  it('refuses an unknown dimension rather than dropping it', async () => {
    const { portal } = makePortal();
    await expect(portal.run({ report_code: 'R2', as_of: today, dimensions: [{ dimension: 'moon', value: 'x' }] }, 'it-person'))
      .rejects.toThrow(ReportRefusedError);
  });

  it('refuses saved_slice_id and dimensions together as an ambiguous scope', async () => {
    const { portal } = makePortal();
    await expect(portal.run({ report_code: 'R2', as_of: today, saved_slice_id: 's1', dimensions: [] }, 'it-person'))
      .rejects.toThrow(ReportRefusedError);
  });

  it('drills a directly-run figure to its member rows', async () => {
    const { portal } = makePortal({ memberRows: [{ asset_id: 'a1', asset_tag: 'TAG-1', serial_number: null, model: 'M1', state_code: 110 }] });
    const drilled = await portal.drilldown({ report_code: 'R2', figure_key: '["loc-1","Bengaluru ServiceHub","110"]', as_of: today, dimensions: [] }, 'it-person');
    expect(drilled.total).toBe(1);
    expect(drilled.members[0]?.asset_id).toBe('a1');
    expect(drilled.truncated).toBe(false);
  });

  it('round-trips delimiter characters in figure values and explicitly refuses legacy raw keys', async () => {
    const { portal } = makePortal({ aggregateRows: [{ g0: 10, g1: 'MacBook Pro | 14-inch', g2: '0-1', n: 1 }],
      memberRows: [{ asset_id: 'a1', asset_tag: 'TAG-1', serial_number: null, model: 'MacBook Pro | 14-inch', state_code: null }] });
    const run = await portal.run({ report_code: 'R12', as_of: today, dimensions: [] }, 'it-person');
    expect(run.figures[0]?.key).toBe('["10","MacBook Pro | 14-inch","0-1"]');
    const drilled = await portal.drilldown({ report_code: 'R12', figure_key: run.figures[0]!.key, as_of: today, dimensions: [] }, 'it-person');
    expect(drilled.members[0]?.model).toBe('MacBook Pro | 14-inch');
    await expect(portal.drilldown({ report_code: 'R12', figure_key: '10|MacBook Pro | 14-inch|0-1', as_of: today, dimensions: [] }, 'it-person'))
      .rejects.toMatchObject({ name: 'ReportInputRefusedError', statusCode: 400 });
  });

  it('exports a directly-run report as scope-preserving CSV', async () => {
    const { portal } = makePortal({ aggregateRows: [{ g0: 'loc-1', g1: 'Bengaluru ServiceHub', g2: 110, n: 2 }] });
    const csv = await portal.exportCsv({ report_code: 'R2', as_of: today, dimensions: [{ dimension: 'city', value: 'Bengaluru' }] }, 'it-person');
    expect(csv).toContain('# report=R2');
    expect(csv).toContain('# slice=city=Bengaluru');
    expect(csv).toContain(`# as_of=${today}`);
  });

  it('still enforces saved-slice ownership on the persisted path (N98)', async () => {
    const { portal, engineCalls } = makePortal({
      savedSlice: { saved_slice_id: 's9', owner_person_id: 'someone-else', name: 'theirs', created_at: new Date('2026-09-01T00:00:00Z') },
    });
    await expect(portal.run({ report_code: 'R2', as_of: today, saved_slice_id: 's9' }, 'it-person'))
      .rejects.toThrow(SavedSliceNotFoundError);
    expect(engineCalls).toEqual(['findSavedSlice:s9']);
  });
});
