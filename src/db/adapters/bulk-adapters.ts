// bulk-adapters — pg-backed READ queries for the S39 bulk portal over M09's
// itam.bulk_job* tables. The write boundary (BulkRunnerDb) already exists in
// satellite-adapters.ts and is not duplicated here; this file holds only the
// read shapes the job list, job detail, result and failures-file views need.
// Same convention as watcher-adapters.ts: parameterised SQL, row mapping, no
// error translation, unqualified table names under the pinned search_path.

import type { DbHandle, Queryable } from '../pool.js';
import type {
  BulkDriveClass,
  BulkJobConfirmRow,
  BulkJobParseRow,
  BulkJobRow,
  BulkJobStageRow,
  BulkOperationType,
  BulkOutcome,
  BulkRowStage,
  BulkStage,
  RowDiffEntry,
} from '../../services/bulk-runner.js';

export type BulkJobListEntry = Readonly<{
  job: BulkJobRow;
  current_stage: BulkStage | null;
  outcome_counts: Readonly<Record<string, number>>;
}>;

export type BulkJobOverrideRow = Readonly<{
  override_id: string;
  dry_run_id?: string | null;
  policy_version_id?: string | null;
  audit_event_id?: string | null;
  job_id: string;
  actor: string;
  reason: string;
  recorded_at: Date;
}>;

export type BulkPortalReader = Readonly<{
  listJobs(input: Readonly<{
    operation_type?: BulkOperationType;
    drive_class?: BulkDriveClass;
    stage?: BulkStage;
    limit: number;
    after?: Readonly<{ created_at: Date; job_id: string }> | null;
  }>): Promise<readonly BulkJobListEntry[]>;
  findJob(job_id: string): Promise<BulkJobRow | null>;
  listStages(job_id: string): Promise<readonly BulkJobStageRow[]>;
  findParse(job_id: string): Promise<BulkJobParseRow | null>;
  listDryRuns(job_id: string): Promise<readonly (BulkJobDryRunRowShaped)[]>;
  listConfirms(job_id: string): Promise<readonly BulkJobConfirmRow[]>;
  listOverrides(job_id: string): Promise<readonly BulkJobOverrideRow[]>;
  listOutcomes(job_id: string, stage?: BulkRowStage): Promise<readonly BulkJobOutcomeRowShaped[]>;
}>;

// Row shapes re-declared structurally so this adapter never invents a column:
// every field below is an M09 column, jsonb columns pre-parsed by pg.
export type BulkJobDryRunRowShaped = Readonly<{
  dry_run_id: string;
  job_id: string;
  n_created: number;
  n_updated: number;
  n_unchanged: number;
  n_skipped: number;
  n_rejected: number;
  blast_radius_count: number;
  addressed_scope_count: number;
  scope_as_at: Date;
  row_diff: readonly RowDiffEntry[];
  computed_at: Date;
  recorded_at: Date;
  approval_binding?: unknown;
}>;

export type BulkJobOutcomeRowShaped = Readonly<{
  outcome_id: string;
  job_id: string;
  produced_by_stage: BulkRowStage;
  natural_key_value: string;
  outcome: BulkOutcome;
  reason: string | null;
  movement_row_id: string | null;
  audit_row_id: string | null;
  recorded_at: Date;
}>;

function mapJobRow(r: Record<string, unknown>): BulkJobRow {
  return {
    job_id: r.job_id as string,
    file_digest: r.file_digest as string,
    operation_type: r.operation_type as BulkOperationType,
    declared_scope: r.declared_scope as string,
    natural_key_column: r.natural_key_column as string,
    drive_class: (r.drive_class as BulkDriveClass | null) ?? null,
    actor: r.actor as string,
    idempotency_key: r.idempotency_key as string,
    created_at: r.created_at as Date,
    recorded_at: r.recorded_at as Date,
  };
}

const JOB_COLUMNS =
  'job_id, file_digest, operation_type, declared_scope, natural_key_column, ' +
  'drive_class, actor, idempotency_key, created_at, recorded_at';

function bindBulkPortalReader(q: Queryable): BulkPortalReader {
  return {
    async listJobs(input): Promise<readonly BulkJobListEntry[]> {
      const res = await q.query(
        `SELECT ${JOB_COLUMNS.split(', ').map((c) => `j.${c}`).join(', ')},
           c.stage AS current_stage,
           (SELECT COALESCE(jsonb_object_agg(outcome, n), '{}'::jsonb)
              FROM (SELECT outcome, count(*)::int AS n FROM bulk_job_row_outcome o
                    WHERE o.job_id = j.job_id GROUP BY outcome) counts) AS outcome_counts
         FROM bulk_job j LEFT JOIN bulk_job_stage_current c ON c.job_id = j.job_id
         WHERE ($1::text IS NULL OR j.operation_type = $1)
           AND ($2::text IS NULL OR j.drive_class = $2)
           AND ($3::text IS NULL OR c.stage = $3)
           AND ($4::timestamptz IS NULL OR (j.created_at, j.job_id) < ($4, $5))
         ORDER BY j.created_at DESC, j.job_id DESC
         LIMIT $6`,
        [
          input.operation_type ?? null,
          input.drive_class ?? null,
          input.stage ?? null,
          input.after?.created_at ?? null,
          input.after?.job_id ?? null,
          input.limit,
        ],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobListEntry => ({
        job: mapJobRow(r),
        current_stage: (r.current_stage as BulkStage | null) ?? null,
        outcome_counts: (r.outcome_counts as Record<string, number>) ?? {},
      }));
    },

    async findJob(job_id: string): Promise<BulkJobRow | null> {
      const res = await q.query(`SELECT ${JOB_COLUMNS} FROM bulk_job WHERE job_id = $1`, [job_id]);
      return res.rows.length === 0 ? null : mapJobRow(res.rows[0]);
    },

    async listStages(job_id: string): Promise<readonly BulkJobStageRow[]> {
      const res = await q.query(
        'SELECT stage_id, job_id, from_stage, to_stage, actor, stamped_at, recorded_at ' +
          'FROM bulk_job_stage WHERE job_id = $1 ORDER BY stamped_at ASC, recorded_at ASC',
        [job_id],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobStageRow => ({
        stage_id: r.stage_id as string,
        job_id: r.job_id as string,
        from_stage: (r.from_stage as BulkStage | null) ?? null,
        to_stage: r.to_stage as BulkStage,
        actor: r.actor as string,
        stamped_at: r.stamped_at as Date,
        recorded_at: r.recorded_at as Date,
      }));
    },

    async findParse(job_id: string): Promise<BulkJobParseRow | null> {
      const res = await q.query(
        'SELECT job_id, column_mapping, natural_key_column, recorded_at FROM bulk_job_parse WHERE job_id = $1',
        [job_id],
      );
      return res.rows.length === 0
        ? null
        : {
            job_id: res.rows[0].job_id as string,
            column_mapping: res.rows[0].column_mapping as Record<string, string>,
            natural_key_column: res.rows[0].natural_key_column as string,
            recorded_at: res.rows[0].recorded_at as Date,
          };
    },

    async listDryRuns(job_id: string): Promise<readonly BulkJobDryRunRowShaped[]> {
      const res = await q.query(
        'SELECT dry_run_id, job_id, n_created, n_updated, n_unchanged, n_skipped, n_rejected, ' +
          'blast_radius_count, addressed_scope_count, scope_as_at, row_diff, computed_at, recorded_at ' +
          'FROM bulk_job_dry_run WHERE job_id = $1 ORDER BY (revision IS NOT NULL) ASC, revision ASC, recorded_at ASC, dry_run_id ASC',
        [job_id],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobDryRunRowShaped => ({
        dry_run_id: r.dry_run_id as string,
        job_id: r.job_id as string,
        n_created: Number(r.n_created),
        n_updated: Number(r.n_updated),
        n_unchanged: Number(r.n_unchanged),
        n_skipped: Number(r.n_skipped),
        n_rejected: Number(r.n_rejected),
        blast_radius_count: Number(r.blast_radius_count),
        addressed_scope_count: Number(r.addressed_scope_count),
        scope_as_at: r.scope_as_at as Date,
        row_diff: r.row_diff as readonly RowDiffEntry[],
        computed_at: r.computed_at as Date,
        recorded_at: r.recorded_at as Date,
      }));
    },

    async listConfirms(job_id: string): Promise<readonly BulkJobConfirmRow[]> {
      const res = await q.query(
        'SELECT confirm_id, job_id, dry_run_id, confirmer, written_reason, recorded_at ' +
          'FROM bulk_job_confirm WHERE job_id = $1 ORDER BY recorded_at ASC',
        [job_id],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobConfirmRow => ({
        confirm_id: r.confirm_id as string,
        job_id: r.job_id as string,
        dry_run_id: r.dry_run_id as string,
        confirmer: r.confirmer as string,
        written_reason: r.written_reason as string,
        recorded_at: r.recorded_at as Date,
      }));
    },

    async listOverrides(job_id: string): Promise<readonly BulkJobOverrideRow[]> {
      const res = await q.query(
        'SELECT override_id, job_id, actor, reason, recorded_at, dry_run_id, policy_version_id, audit_event_id ' +
          'FROM bulk_job_override WHERE job_id = $1 ORDER BY recorded_at ASC',
        [job_id],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobOverrideRow => ({
        override_id: r.override_id as string,
        dry_run_id: r.dry_run_id as string | null, policy_version_id: r.policy_version_id as string | null, audit_event_id: r.audit_event_id as string | null,
        job_id: r.job_id as string,
        actor: r.actor as string,
        reason: r.reason as string,
        recorded_at: r.recorded_at as Date,
      }));
    },

    async listOutcomes(job_id: string, stage?: BulkRowStage): Promise<readonly BulkJobOutcomeRowShaped[]> {
      const res = await q.query(
        'SELECT outcome_id, job_id, produced_by_stage, natural_key_value, outcome, reason, ' +
          'movement_row_id, audit_row_id, recorded_at FROM bulk_job_row_outcome ' +
          'WHERE job_id = $1 AND ($2::text IS NULL OR produced_by_stage = $2) ' +
          'ORDER BY recorded_at ASC, natural_key_value ASC',
        [job_id, stage ?? null],
      );
      return res.rows.map((r: Record<string, unknown>): BulkJobOutcomeRowShaped => ({
        outcome_id: r.outcome_id as string,
        job_id: r.job_id as string,
        produced_by_stage: r.produced_by_stage as BulkRowStage,
        natural_key_value: r.natural_key_value as string,
        outcome: r.outcome as BulkOutcome,
        reason: (r.reason as string | null) ?? null,
        movement_row_id: (r.movement_row_id as string | null) ?? null,
        audit_row_id: (r.audit_row_id as string | null) ?? null,
        recorded_at: r.recorded_at as Date,
      }));
    },
  };
}

export function createBulkPortalTx(tx: Queryable): BulkPortalReader {
  return bindBulkPortalReader(tx);
}

export function createBulkPortalReader(db: DbHandle): BulkPortalReader {
  return bindBulkPortalReader(db);
}
