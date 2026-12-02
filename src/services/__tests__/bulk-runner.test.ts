import { describe, expect, it } from 'vitest';
import {
  BlastRadiusBarRefusedError,
  BulkDirectWriteRefusedError,
  BulkExecutionUnconfirmedError,
  BulkNaturalKeyRefusedError,
  confirmJob,
  dryRunJob,
  executeJob,
  getResultRows,
  parseJob,
  uploadJob,
  validateJob,
  type BulkInputRow,
  type BulkJobConfirmRow,
  type BulkJobDryRunRow,
  type BulkJobParseRow,
  type BulkJobRow,
  type BulkJobRowOutcomeRow,
  type BulkJobStageRow,
  type BulkOperationType,
  type BulkRunnerDb,
  type BulkRunnerDeps,
  type BulkStage,
  type ValidationResult,
} from '../bulk-runner.js';

const NOW = new Date('2026-08-24T04:00:00.000Z');
const SCOPE_AT = new Date('2026-08-24T03:59:00.000Z');
const OPERATION: BulkOperationType = 'Asset transfer between sites';

type MemoryDb = BulkRunnerDb &
  Readonly<{
    jobs: BulkJobRow[];
    stages: BulkJobStageRow[];
    parses: BulkJobParseRow[];
    dryRuns: BulkJobDryRunRow[];
    confirms: BulkJobConfirmRow[];
    outcomes: BulkJobRowOutcomeRow[];
    current: Map<string, BulkStage>;
  }>;

function makeDb(): MemoryDb {
  const db: MemoryDb = {
    jobs: [],
    stages: [],
    parses: [],
    dryRuns: [],
    confirms: [],
    outcomes: [],
    current: new Map<string, BulkStage>(),
    transaction: async <T>(fn: (tx: BulkRunnerDb) => Promise<T>): Promise<T> => fn(db),
    inner: { query: async () => ({ rows: [], rowCount: 0 }) },
    lockJob: async () => {},
    assertActorAuthorized: async () => {},
    findJob: async (job_id: string): Promise<BulkJobRow | null> =>
      db.jobs.find((row: BulkJobRow): boolean => row.job_id === job_id) ?? null,
    findJobByIdempotencyKey: async (idempotency_key: string): Promise<BulkJobRow | null> =>
      db.jobs.find((row: BulkJobRow): boolean => row.idempotency_key === idempotency_key) ?? null,
    insertJob: async (row: BulkJobRow): Promise<void> => {
      db.jobs.push(row);
    },
    findCurrentStage: async (job_id: string): Promise<BulkStage | null> => db.current.get(job_id) ?? null,
    insertStage: async (row: BulkJobStageRow): Promise<void> => {
      db.stages.push(row);
      db.current.set(row.job_id, row.to_stage);
    },
    insertParse: async (row: BulkJobParseRow): Promise<void> => {
      db.parses.push(row);
    },
    insertDryRun: async (row: BulkJobDryRunRow): Promise<void> => {
      db.dryRuns.push(row);
    },
    findLatestDryRun: async (job_id: string): Promise<BulkJobDryRunRow | null> =>
      [...db.dryRuns]
        .reverse()
        .find((row: BulkJobDryRunRow): boolean => row.job_id === job_id) ?? null,
    insertConfirm: async (row: BulkJobConfirmRow): Promise<void> => {
      db.confirms.push(row);
    },
    findConfirmForDryRun: async (job_id: string, dry_run_id: string): Promise<BulkJobConfirmRow | null> =>
      db.confirms.find(
        (row: BulkJobConfirmRow): boolean => row.job_id === job_id && row.dry_run_id === dry_run_id,
      ) ?? null,
    insertRowOutcome: async (row: BulkJobRowOutcomeRow): Promise<void> => {
      db.outcomes.push(row);
    },
    listRowOutcomes: async (job_id: string, stage?: 'validate' | 'dry_run' | 'execute'): Promise<readonly BulkJobRowOutcomeRow[]> =>
      db.outcomes.filter(
        (row: BulkJobRowOutcomeRow): boolean =>
          row.job_id === job_id && (stage === undefined || row.produced_by_stage === stage),
      ),
  };
  return db;
}

function makeDeps(
  db: MemoryDb,
  overrides?: Partial<Pick<BulkRunnerDeps, 'validators' | 'dryRunComputers' | 'singleItemServices'>>,
): BulkRunnerDeps {
  return {
    db,
    validators:
      overrides?.validators ??
      ({
        [OPERATION]: async (row: BulkInputRow): Promise<ValidationResult> =>
          row.natural_key_value === 'missing'
            ? { ok: false, reason: 'natural key resolves to no asset; rejected, never created' }
            : { ok: true },
      } as BulkRunnerDeps['validators']),
    dryRunComputers:
      overrides?.dryRunComputers ??
      ({
        [OPERATION]: async (row: BulkInputRow) => ({
          natural_key_value: row.natural_key_value,
          outcome: row.natural_key_value === 'missing' ? 'rejected' : 'updated',
          reason: row.natural_key_value === 'missing' ? 'natural key resolves to no asset' : null,
          before: { site: 'BLR' },
          after: { site: row.data['site'] },
        }),
      } as BulkRunnerDeps['dryRunComputers']),
    singleItemServices:
      overrides?.singleItemServices ??
      ({
        movement: {
          apply: async (_tx: unknown, row: BulkInputRow, _actor: string) => ({
            movement_row_id: `mov-${row.natural_key_value}`,
            audit_row_id: `audit-${row.natural_key_value}`,
          }),
        },
      } satisfies BulkRunnerDeps['singleItemServices']),
  };
}

async function raiseToDryRun(deps: BulkRunnerDeps, rows: readonly BulkInputRow[]): Promise<BulkJobDryRunRow> {
  await uploadJob(deps, {
    job_id: 'BJ-2026-00001',
    file_digest: 'digest-1',
    operation_type: OPERATION,
    declared_scope: 'Bengaluru assets',
    natural_key_column: 'asset_tag',
    actor: 'it-1',
    idempotency_key: 'idem-1',
    now: NOW,
  });
  await parseJob(deps, {
    job_id: 'BJ-2026-00001',
    column_mapping: { asset_tag: 'asset_tag', site: 'site' },
    natural_key_column: 'asset_tag',
    actor: 'it-1',
    now: NOW,
  });
  await validateJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'it-1', now: NOW });
  return dryRunJob(deps, {
    job_id: 'BJ-2026-00001',
    rows,
    actor: 'it-1',
    addressed_scope_count: 2,
    scope_as_at: SCOPE_AT,
    now: NOW,
  });
}

describe('bulk-runner: seven-stage pipeline over append-only records', () => {
  it('runs upload -> parse -> validate -> dry_run -> confirm -> execute -> result and records per-row outcomes', async () => {
    const db = makeDb();
    const movementCalls: string[] = [];
    const actorsSeen: string[] = [];
    const deps = makeDeps(db, {
      singleItemServices: {
        movement: {
          apply: async (_tx: unknown, row: BulkInputRow, actor: string) => {
            movementCalls.push(row.natural_key_value);
            actorsSeen.push(actor);
            return { movement_row_id: `mov-${row.natural_key_value}`, audit_row_id: `audit-${row.natural_key_value}` };
          },
        },
      },
    });
    const rows: BulkInputRow[] = [
      { natural_key_value: 'ORG-001', data: { site: 'Mumbai' } },
      { natural_key_value: 'ORG-002', data: { site: 'Delhi' } },
    ];

    const dryRun = await raiseToDryRun(deps, rows);
    await confirmJob(deps, {
      job_id: 'BJ-2026-00001',
      dry_run_id: dryRun.dry_run_id,
      confirmer: 'ops-lead',
      written_reason: 'site transfer diff reviewed',
      now: NOW,
    });
    const executeOutcomes = await executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW });

    expect(db.stages.map((row: BulkJobStageRow): BulkStage => row.to_stage)).toEqual([
      'upload',
      'parse',
      'validate',
      'dry_run',
      'confirm',
      'execute',
      'result',
    ]);
    expect(dryRun.n_updated).toBe(2);
    expect(dryRun.blast_radius_count).toBe(2);
    expect(dryRun.addressed_scope_count).toBe(2);
    expect(executeOutcomes).toHaveLength(2);
    expect(executeOutcomes.every((row: BulkJobRowOutcomeRow): boolean => row.outcome === 'applied')).toBe(true);
    expect(executeOutcomes[0].movement_row_id).toBe('mov-ORG-001');
    expect(executeOutcomes[0].audit_row_id).toBe('audit-ORG-001');
    expect(movementCalls).toEqual(['ORG-001', 'ORG-002']);
    expect(actorsSeen).toEqual(['ops-lead', 'ops-lead']);
    expect(await executeJob(deps, { job_id: dryRun.job_id, rows, actor: 'ops-lead', now: NOW })).toEqual(executeOutcomes);
    expect(movementCalls).toEqual(['ORG-001', 'ORG-002']);

    const results = await getResultRows(db, 'BJ-2026-00001');
    expect(results.filter((row: BulkJobRowOutcomeRow): boolean => row.produced_by_stage === 'execute')).toHaveLength(2);
  });

  it('upload is idempotent by client key: a double tap returns the existing job and adds no second stage', async () => {
    const db = makeDb();
    const deps = makeDeps(db);
    const input = {
      job_id: 'BJ-2026-00001',
      file_digest: 'digest-1',
      operation_type: OPERATION,
      declared_scope: 'Bengaluru assets',
      natural_key_column: 'asset_tag',
      actor: 'it-1',
      idempotency_key: 'idem-1',
      now: NOW,
    } as const;

    const first = await uploadJob(deps, input);
    const second = await uploadJob(deps, { ...input, job_id: 'BJ-2026-00002' });

    expect(second).toBe(first);
    expect(db.jobs).toHaveLength(1);
    expect(db.stages).toHaveLength(1);
    await expect(uploadJob(deps, { ...input, actor: 'other-it' })).rejects.toThrow('different actor or payload');
    await expect(uploadJob(deps, { ...input, declared_scope: 'Changed scope' })).rejects.toThrow('different actor or payload');
  });
});

describe('bulk-runner: contract refusals', () => {
  it('refuses execute without a recorded confirm for the latest retained dry run', async () => {
    const db = makeDb();
    const deps = makeDeps(db);
    const rows = [{ natural_key_value: 'ORG-001', data: { site: 'Mumbai' } }];
    await raiseToDryRun(deps, rows);

    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW })).rejects.toThrow(
      BulkExecutionUnconfirmedError,
    );
    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW })).rejects.toThrow(
      'stage 6 does not open',
    );
    expect(db.current.get('BJ-2026-00001')).toBe('dry_run');
  });

  it('refuses a confirm against a superseded dry run because stage 6 opens only for the latest diff', async () => {
    const db = makeDb();
    const deps = makeDeps(db);
    const rows = [{ natural_key_value: 'ORG-001', data: { site: 'Mumbai' } }];
    const first = await raiseToDryRun(deps, rows);
    await confirmJob(deps, {
      job_id: 'BJ-2026-00001',
      dry_run_id: first.dry_run_id,
      confirmer: 'ops-lead',
      written_reason: 'first diff reviewed',
      now: NOW,
    });
    db.current.set('BJ-2026-00001', 'validate');
    const second = await dryRunJob(deps, {
      job_id: 'BJ-2026-00001',
      rows,
      actor: 'ops-lead',
      addressed_scope_count: 1,
      scope_as_at: SCOPE_AT,
      now: new Date('2026-08-24T05:00:00.000Z'),
    });

    expect(second.dry_run_id).not.toBe(first.dry_run_id);
    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW })).rejects.toThrow(
      BulkExecutionUnconfirmedError,
    );
  });

  it('refuses a direct bulk-only write when no injected single-item service path exists', async () => {
    const db = makeDb();
    const deps = makeDeps(db, { singleItemServices: {} });
    const rows = [{ natural_key_value: 'ORG-001', data: { site: 'Mumbai' } }];
    const dryRun = await raiseToDryRun(deps, rows);
    await confirmJob(deps, {
      job_id: 'BJ-2026-00001',
      dry_run_id: dryRun.dry_run_id,
      confirmer: 'ops-lead',
      written_reason: 'site transfer diff reviewed',
      now: NOW,
    });

    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW })).rejects.toThrow(
      BulkDirectWriteRefusedError,
    );
    await expect(executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW })).rejects.toThrow(
      'same door, wider',
    );
  });

  it('refuses an empty natural key loudly: unresolved addressed records are rejected, never created', async () => {
    const db = makeDb();
    const deps = makeDeps(db);
    await uploadJob(deps, {
      job_id: 'BJ-2026-00001',
      file_digest: 'digest-1',
      operation_type: OPERATION,
      declared_scope: 'Bengaluru assets',
      natural_key_column: 'asset_tag',
      actor: 'it-1',
      idempotency_key: 'idem-1',
      now: NOW,
    });
    await parseJob(deps, {
      job_id: 'BJ-2026-00001',
      column_mapping: { asset_tag: 'asset_tag' },
      natural_key_column: 'asset_tag',
      actor: 'it-1',
      now: NOW,
    });

    await expect(
      validateJob(deps, { job_id: 'BJ-2026-00001', rows: [{ natural_key_value: '', data: {} }], actor: 'it-1', now: NOW }),
    ).rejects.toThrow(BulkNaturalKeyRefusedError);
    expect(db.outcomes).toHaveLength(0);
  });
});

describe('bulk-runner: execution revalidates through the same gate', () => {
  it('skips a row that passed dry run but fails live validation at execute, and does not call the single-item writer for it', async () => {
    const db = makeDb();
    const phase: { value: 'dry' | 'execute' } = { value: 'dry' };
    const movementCalls: string[] = [];
    const deps = makeDeps(db, {
      validators: {
        [OPERATION]: async (row: BulkInputRow): Promise<ValidationResult> =>
          phase.value === 'execute' && row.natural_key_value === 'ORG-002'
            ? { ok: false, reason: 'asset archived after dry run; skipped, never forced' }
            : { ok: true },
      } as BulkRunnerDeps['validators'],
      singleItemServices: {
        movement: {
          apply: async (_tx: unknown, row: BulkInputRow, _actor: string) => {
            movementCalls.push(row.natural_key_value);
            return { movement_row_id: `mov-${row.natural_key_value}`, audit_row_id: null };
          },
        },
      },
    });
    const rows: BulkInputRow[] = [
      { natural_key_value: 'ORG-001', data: { site: 'Mumbai' } },
      { natural_key_value: 'ORG-002', data: { site: 'Delhi' } },
    ];
    const dryRun = await raiseToDryRun(deps, rows);
    await confirmJob(deps, {
      job_id: 'BJ-2026-00001',
      dry_run_id: dryRun.dry_run_id,
      confirmer: 'ops-lead',
      written_reason: 'diff reviewed before live revalidation',
      now: NOW,
    });

    phase.value = 'execute';
    const outcomes = await executeJob(deps, { job_id: 'BJ-2026-00001', rows, actor: 'ops-lead', now: NOW });

    expect(movementCalls).toEqual(['ORG-001']);
    expect(outcomes.map((row: BulkJobRowOutcomeRow): BulkJobRowOutcomeRow['outcome'] => row.outcome)).toEqual([
      'applied',
      'skipped',
    ]);
    expect(outcomes[1].reason).toContain('asset archived after dry run');
  });
});

describe('wired bulk operation safety', () => {
  it('uses server scope, same transaction and actor; skips unchanged/rejected rows and retains actual audit IDs', async () => {
    const db = makeDb(), seen: string[] = [], bars: number[][] = [];
    const deps: BulkRunnerDeps = { ...makeDeps(db), operations: { [OPERATION]: {
      scope: async () => ({ count: 10, as_at: NOW }),
      assertBar: async (_context, changed, scope) => { bars.push([changed, scope]); },
      preview: async (context, row) => {
        expect(context.tx).toBe(db.inner); expect(context.actor).toBe('it-1');
        return { natural_key_value: row.natural_key_value,
          outcome: row.natural_key_value === 'done' ? 'unchanged' : row.natural_key_value === 'bad' ? 'rejected' : 'updated',
          before: { state: 110 }, after: { state: 170 }, reason: row.natural_key_value === 'bad' ? 'Outside scope' : null };
      },
      execute: async (context, row) => { expect(context.tx).toBe(db.inner); seen.push(row.natural_key_value);
        return { movement_row_id: 'actual-movement', audit_row_id: 'actual-audit' }; },
    } } };
    const rows = ['todo', 'done', 'bad'].map(natural_key_value => ({ natural_key_value, data: {} }));
    const dry = await raiseToDryRun(deps, rows);
    expect(dry.addressed_scope_count).toBe(10); expect(dry.scope_as_at).toEqual(NOW);
    await confirmJob(deps, { job_id: dry.job_id, dry_run_id: dry.dry_run_id, confirmer: 'it-1', written_reason: 'Reviewed exact transfers' });
    const outcomes = await executeJob(deps, { job_id: dry.job_id, actor: 'it-1', rows });
    expect(seen).toEqual(['todo']); expect(outcomes.map(row => row.outcome)).toEqual(['applied', 'skipped', 'skipped']);
    expect(outcomes[0]?.audit_row_id).toBe('actual-audit'); expect(bars).toEqual([[1, 10], [1, 10], [1, 10]]);
  });
  it('lets a confirmed job whose execute was refused take a fresh dry run, which needs its own confirm (M56)', async () => {
    const db = makeDb(); let refuse = false; const seen: string[] = [];
    const deps: BulkRunnerDeps = { ...makeDeps(db), operations: { [OPERATION]: {
      scope: async () => ({ count: 10, as_at: NOW }),
      assertBar: async (_context, _changed, _scope, dryRun) => { if (dryRun && refuse) throw new BlastRadiusBarRefusedError('Bulk policy or scope changed; create a fresh dry run and obtain approval again'); },
      preview: async (_context, row) => ({ natural_key_value: row.natural_key_value, outcome: 'updated', before: null, after: null, reason: null }),
      execute: async (_context, row) => { seen.push(row.natural_key_value); return { movement_row_id: 'm', audit_row_id: 'a' }; },
    } } };
    const rows = [{ natural_key_value: 'todo', data: {} }];
    const dry = await raiseToDryRun(deps, rows);
    await confirmJob(deps, { job_id: dry.job_id, dry_run_id: dry.dry_run_id, confirmer: 'it-1', written_reason: 'Reviewed' });
    refuse = true; // the site population changed after confirm
    await expect(executeJob(deps, { job_id: dry.job_id, actor: 'it-1', rows })).rejects.toThrow(/create a fresh dry run/);
    expect(db.current.get(dry.job_id)).toBe('confirm');
    const fresh = await dryRunJob(deps, { job_id: dry.job_id, rows, actor: 'it-1', addressed_scope_count: 0, scope_as_at: NOW });
    expect(db.current.get(dry.job_id)).toBe('dry_run'); refuse = false;
    await expect(executeJob(deps, { job_id: dry.job_id, actor: 'it-1', rows })).rejects.toThrow(/no confirm row accepts/);
    await confirmJob(deps, { job_id: dry.job_id, dry_run_id: fresh.dry_run_id, confirmer: 'it-1', written_reason: 'Reviewed again' });
    expect((await executeJob(deps, { job_id: dry.job_id, actor: 'it-1', rows })).map(row => row.outcome)).toEqual(['applied']); expect(seen).toEqual(['todo']);
  });
  it('rejects duplicate natural keys before invoking a domain preflight', async () => {
    const db = makeDb();
    const deps: BulkRunnerDeps = { ...makeDeps(db), operations: { [OPERATION]: {
      scope: async () => ({ count: 1, as_at: NOW }), assertBar: async () => {},
      preview: async () => { throw new Error('Must not reach domain'); }, execute: async () => { throw new Error('Must not write'); },
    } } };
    await expect(raiseToDryRun(deps, [{ natural_key_value: 'duplicate', data: {} }, { natural_key_value: 'duplicate', data: {} }])).rejects.toBeInstanceOf(BulkNaturalKeyRefusedError);
  });
});

it('keeps each savepoint until its domain write and outcome both succeed', async () => {
  const memory = makeDb(), statements: string[] = [];
  const db: BulkRunnerDb = { ...memory, transaction: work => work(db),
    inner: { query: async sql => { statements.push(sql); return { rows: [], rowCount: 0 }; } },
    insertRowOutcome: async row => {
      if (row.produced_by_stage === 'execute' && row.natural_key_value === 'second' && row.outcome === 'applied') throw new Error('Outcome write failed');
      await memory.insertRowOutcome(row);
    },
  };
  const deps: BulkRunnerDeps = { ...makeDeps(memory), db, singleItemServices: { movement: { apply: async () => ({ movement_row_id: 'movement', audit_row_id: 'audit' }) } } };
  const rows = ['first', 'second'].map(natural_key_value => ({ natural_key_value, data: {} }));
  const dry = await raiseToDryRun(deps, rows);
  await confirmJob(deps, { job_id: dry.job_id, dry_run_id: dry.dry_run_id, confirmer: 'it-1', written_reason: 'Reviewed rows' });
  const outcomes = await executeJob(deps, { job_id: dry.job_id, rows, actor: 'it-1' });
  expect(statements).toEqual(['SAVEPOINT bulk_row', 'RELEASE SAVEPOINT bulk_row', 'SAVEPOINT bulk_row', 'ROLLBACK TO SAVEPOINT bulk_row']);
  expect(outcomes.map(row => row.outcome)).toEqual(['applied', 'failed to write']);
  expect(memory.current.get(dry.job_id)).toBe('halted');
});
