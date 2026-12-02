// bulk-runner (C30) — pure service wrapper over the applied M09 bulk_job
// tables. It owns job records, stage stamps, retained dry-run diffs, confirms
// and per-row outcomes only; execution routes rows through injected
// single-item services. "No row in it writes to an entity table."
//
// Sources:
//   specs/001-itam-phase1/components/C30.md — C30a split, carried markers
//     N33/N47/N58/N59/N60/N61, and the applied M09 table partition.
//   specs/001-itam-phase1/design/services/bulk-runner.md — the seven-stage
//     pipeline, same-door-wider rule, gate refusals, resume rule and write
//     contract.
//   migrations/M09-satellites.up.sql — applied bulk_job*, bulk stage
//     advancement trigger and bulk_execute_refuses_unconfirmed() gate. Row
//     shapes below mirror its columns, not invented columns.
//   src/services/movement.ts and src/services/request-workflow.ts — examples
//     of the single-item service seams widened by bulk execution.

import { createHash, randomUUID } from 'node:crypto';
import type { Queryable } from '../db/pool.js';

export type BulkStage = 'upload' | 'parse' | 'validate' | 'dry_run' | 'confirm' | 'execute' | 'result' | 'halted';
export type BulkRowStage = 'validate' | 'dry_run' | 'execute';
export type BulkOutcome =
  | 'created'
  | 'updated'
  | 'unchanged'
  | 'skipped'
  | 'rejected'
  | 'passed'
  | 'applied'
  | 'failed to write'
  | 'not attempted';

export type BulkOperationType =
  | 'Asset intake against a PO'
  | 'Invoice and document attachment'
  | 'Reconciliation scan results'
  | 'Seat assignment for a team'
  | 'Seat reclaim after a restructure'
  | 'Budget lines for a quarter'
  | 'Sponsored non-HR people'
  | 'Asset transfer between sites'
  | 'SKU and catalogue definitions'
  | 'Vendor and contract records';

export type BulkDriveClass = 'reconciliation drive' | 'legacy import' | 'standing job';

export type BulkJobRow = Readonly<{
  job_id: string;
  file_digest: string;
  operation_type: BulkOperationType;
  declared_scope: string;
  natural_key_column: string;
  drive_class: BulkDriveClass | null;
  actor: string;
  idempotency_key: string;
  created_at: Date;
  recorded_at: Date;
}>;

export type BulkJobStageRow = Readonly<{
  stage_id: string;
  job_id: string;
  from_stage: BulkStage | null;
  to_stage: BulkStage;
  actor: string;
  stamped_at: Date;
  recorded_at: Date;
}>;

export type BulkJobParseRow = Readonly<{
  job_id: string;
  column_mapping: Readonly<Record<string, string>>;
  natural_key_column: string;
  recorded_at: Date;
}>;

export type RowDiffEntry = Readonly<{
  natural_key_value: string;
  outcome: Extract<BulkOutcome, 'created' | 'updated' | 'unchanged' | 'skipped' | 'rejected'>;
  reason: string | null;
  before: unknown;
  after: unknown;
}>;

export type BulkJobDryRunRow = Readonly<{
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
  /** sha256 over the canonicalised input payload (natural keys + row data).
   * NULL only on rows retained before the digest column shipped; execute
   * refuses those outright — a pre-digest dry run needs a fresh dry run. */
  payload_digest: string | null;
  approval_binding?: Readonly<{ policy_version_id: string; scope_digest: string }> | null;
  computed_at: Date;
  recorded_at: Date;
}>;

export type BulkJobConfirmRow = Readonly<{
  confirm_id: string;
  job_id: string;
  dry_run_id: string;
  confirmer: string;
  written_reason: string;
  recorded_at: Date;
}>;

export type BulkJobRowOutcomeRow = Readonly<{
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

export type BulkRunnerDb = Readonly<{
  transaction<T>(fn: (tx: BulkRunnerDb) => Promise<T>): Promise<T>;
  /** The raw transactional connection, exposed so the injected single-item
   * handler writes in THIS transaction — a domain write and its outcome row
   * commit or roll back together, never separately. */
  inner: Queryable;
  /** Stable job lock (SELECT ... FOR UPDATE on bulk_job). Every stage
   * advancing write takes it first, then re-reads stage, confirmation and
   * role after the lock wait. */
  lockJob(job_id: string): Promise<void>;
  /** Live HR/feed/role check against current rows, inside the transaction.
   * Throws BulkActorRefusedError; no default or cached actor. */
  assertActorAuthorized(actor: string): Promise<void>;
  findJob(job_id: string): Promise<BulkJobRow | null>;
  findJobByIdempotencyKey(idempotency_key: string): Promise<BulkJobRow | null>;
  insertJob(row: BulkJobRow): Promise<void>;
  findCurrentStage(job_id: string): Promise<BulkStage | null>;
  insertStage(row: BulkJobStageRow): Promise<void>;
  insertParse(row: BulkJobParseRow): Promise<void>;
  insertDryRun(row: BulkJobDryRunRow): Promise<void>;
  findLatestDryRun(job_id: string): Promise<BulkJobDryRunRow | null>;
  insertConfirm(row: BulkJobConfirmRow): Promise<void>;
  findConfirmForDryRun(job_id: string, dry_run_id: string): Promise<BulkJobConfirmRow | null>;
  insertRowOutcome(row: BulkJobRowOutcomeRow): Promise<void>;
  listRowOutcomes(job_id: string, stage?: BulkRowStage): Promise<readonly BulkJobRowOutcomeRow[]>;
}>;

export type BulkInputRow = Readonly<{ natural_key_value: string; data: Readonly<Record<string, unknown>> }>;
export type ValidationResult = Readonly<{ ok: true } | { ok: false; reason: string }>;
export type DryRunDecision = RowDiffEntry;
export type SingleItemExecutionResult = Readonly<{ movement_row_id: string | null; audit_row_id: string | null }>;

export type BulkSingleItemServices = Readonly<{
  /** tx is the runner's own transaction: the handler's domain writes commit
   * only when the outcome rows do. Handlers must not open their own. actor is
   * executeJob's own input.actor — never defaulted or read from row data, so a
   * handler that needs a human actor for its own auth/audit (never a raw
   * applyMovement) has one without inventing or trusting a spoofable column. */
  movement?: Readonly<{ apply(tx: Queryable, row: BulkInputRow, actor: string): Promise<SingleItemExecutionResult> }>;
  request?: Readonly<{ apply(tx: Queryable, row: BulkInputRow, actor: string): Promise<SingleItemExecutionResult> }>;
}>;

export type BulkOperationContext = Readonly<{ tx: Queryable; actor: string; job: BulkJobRow }>;
export type BulkOperation = Readonly<{
  preview(context: BulkOperationContext, row: BulkInputRow): Promise<DryRunDecision>;
  /** `undecided` names a population no source defines; count 0 then means absent, never zero. */
  scope(context: BulkOperationContext): Promise<{ count: number; as_at: Date; binding?: BulkJobDryRunRow['approval_binding']; undecided?: string }>;
  assertBar(context: BulkOperationContext, changed: number, scope: number, dryRun?: BulkJobDryRunRow): Promise<void>;
  execute(context: BulkOperationContext, row: BulkInputRow): Promise<SingleItemExecutionResult>;
}>;

export type BulkRunnerDeps = Readonly<{
  db: BulkRunnerDb;
  validators: Readonly<Record<BulkOperationType, (row: BulkInputRow) => Promise<ValidationResult>>>;
  dryRunComputers: Readonly<
    Record<BulkOperationType, (row: BulkInputRow) => Promise<DryRunDecision>>
  >;
  singleItemServices: BulkSingleItemServices;
  operations?: Readonly<Partial<Record<BulkOperationType, BulkOperation>>>;
}>;

export class BulkStageRefusedError extends Error {}
export class BulkExecutionUnconfirmedError extends Error {}
export class BulkDirectWriteRefusedError extends Error {}
export class BulkNaturalKeyRefusedError extends Error {}
export class BlastRadiusBarRefusedError extends Error {}
export class RefusedOperationError extends Error {}
/** Live HR/feed/role refusal raised by the in-transaction actor guard. */
export class BulkActorRefusedError extends Error {}

const FIRST_STAGE: BulkStage = 'upload';

const NEXT_STAGE: ReadonlyMap<BulkStage | null, readonly BulkStage[]> = new Map([
  [null, ['upload']],
  ['upload', ['parse']],
  ['parse', ['validate']],
  ['validate', ['dry_run']],
  ['dry_run', ['confirm']],
  ['confirm', ['execute', 'dry_run']],
  ['execute', ['result', 'halted']],
  ['halted', ['dry_run']],
]);

/** The M09 trigger whitelist in TypeScript: seven forward moves, execute->halted,
 * halted->dry_run, and M56 confirm->dry_run (execute refused a confirmed job whose
 * policy or scope changed; the fresh dry run still needs its own confirm). No small-file fast path exists (bulk-runner.md gate 1). */
async function appendStage(db: BulkRunnerDb, input: Readonly<{
  job_id: string;
  from_stage: BulkStage | null;
  to_stage: BulkStage;
  actor: string;
  now: Date;
}>): Promise<BulkJobStageRow> {
  const allowed = NEXT_STAGE.get(input.from_stage) ?? [];
  if (!allowed.includes(input.to_stage)) {
    throw new BulkStageRefusedError(
      `bulk-runner stage refused: illegal bulk stage advancement ${input.from_stage} -> ${input.to_stage}; no stage is skippable, including for a two-row file (bulk-runner.md gate 1; migrations/M09 bulk_stage_applies_legal_advancement).`,
    );
  }
  const current = await db.findCurrentStage(input.job_id);
  if (current !== input.from_stage) {
    throw new BulkStageRefusedError(
      `bulk-runner stage refused: stage advancement does not start from the job's current stage: projected ${current}, stamp claims ${input.from_stage} (migrations/M09 bulk_stage_applies_legal_advancement).`,
    );
  }
  const row: BulkJobStageRow = {
    stage_id: randomUUID(),
    job_id: input.job_id,
    from_stage: input.from_stage,
    to_stage: input.to_stage,
    actor: input.actor,
    stamped_at: input.now,
    recorded_at: input.now,
  };
  await db.insertStage(row);
  return row;
}

export type UploadJobInput = Readonly<{
  job_id: string;
  file_digest: string;
  operation_type: BulkOperationType;
  declared_scope: string;
  natural_key_column: string;
  actor: string;
  idempotency_key: string;
  drive_class?: BulkDriveClass | null;
  now?: Date;
}>;

/** Stage 1: insert the immutable job record and upload stamp. Client
 * idempotency makes a double tap return the existing job, never a second job. */
export async function uploadJob(deps: Pick<BulkRunnerDeps, 'db'>, input: UploadJobInput): Promise<BulkJobRow> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<BulkJobRow> => {
    await tx.lockJob(`upload:${input.idempotency_key}`);
    await tx.assertActorAuthorized(input.actor);
    const existing = await tx.findJobByIdempotencyKey(input.idempotency_key);
    if (existing) {
      if (existing.actor !== input.actor || existing.file_digest !== input.file_digest || existing.operation_type !== input.operation_type ||
        existing.declared_scope !== input.declared_scope || existing.natural_key_column !== input.natural_key_column ||
        existing.drive_class !== (input.drive_class ?? null)) throw new BulkExecutionUnconfirmedError('Upload idempotency key belongs to a different actor or payload');
      return existing;
    }
    const now = input.now ?? new Date();
    const row: BulkJobRow = {
      job_id: input.job_id,
      file_digest: input.file_digest,
      operation_type: input.operation_type,
      declared_scope: input.declared_scope,
      natural_key_column: input.natural_key_column,
      drive_class: input.drive_class ?? null,
      actor: input.actor,
      idempotency_key: input.idempotency_key,
      created_at: now,
      recorded_at: now,
    };
    await tx.insertJob(row);
    await appendStage(tx, { job_id: row.job_id, from_stage: null, to_stage: FIRST_STAGE, actor: input.actor, now });
    return row;
  });
}

export async function parseJob(
  deps: Pick<BulkRunnerDeps, 'db'>,
  input: Readonly<{ job_id: string; column_mapping: Readonly<Record<string, string>>; natural_key_column: string; actor: string; now?: Date }>,
): Promise<BulkJobParseRow> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<BulkJobParseRow> => {
    const now = input.now ?? new Date();
    await tx.lockJob(input.job_id);
    await tx.assertActorAuthorized(input.actor);
    await appendStage(tx, { job_id: input.job_id, from_stage: 'upload', to_stage: 'parse', actor: input.actor, now });
    const row: BulkJobParseRow = {
      job_id: input.job_id,
      column_mapping: input.column_mapping,
      natural_key_column: input.natural_key_column,
      recorded_at: now,
    };
    await tx.insertParse(row);
    return row;
  });
}

export async function validateJob(
  deps: Pick<BulkRunnerDeps, 'db' | 'validators' | 'operations'>,
  input: Readonly<{ job_id: string; rows: readonly BulkInputRow[]; actor: string; now?: Date }>,
): Promise<readonly BulkJobRowOutcomeRow[]> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<readonly BulkJobRowOutcomeRow[]> => {
    await tx.lockJob(input.job_id);
    await tx.assertActorAuthorized(input.actor);
    const job = await requireJob(tx, input.job_id);
    const operation = deps.operations?.[job.operation_type];
    if (operation) assertOperationRows(input.rows);
    const context = { tx: tx.inner, actor: input.actor, job };
    const validator = deps.validators[job.operation_type];
    const now = input.now ?? new Date();
    await appendStage(tx, { job_id: input.job_id, from_stage: 'parse', to_stage: 'validate', actor: input.actor, now });
    const outcomes: BulkJobRowOutcomeRow[] = [];
    for (const fileRow of input.rows) {
      assertNaturalKey(fileRow);
      const preview = operation ? await operation.preview(context, fileRow) : null;
      const result = preview ? { ok: preview.outcome !== 'rejected', reason: preview.reason ?? 'Row refused' } : await validator(fileRow);
      const outcome = await recordOutcome(tx, {
        job_id: input.job_id,
        produced_by_stage: 'validate',
        natural_key_value: fileRow.natural_key_value,
        outcome: result.ok ? 'passed' : 'rejected',
        reason: result.ok ? null : result.reason,
        movement_row_id: null,
        audit_row_id: null,
        recorded_at: now,
      });
      outcomes.push(outcome);
    }
    return outcomes;
  });
}

export async function dryRunJob(
  deps: Pick<BulkRunnerDeps, 'db' | 'dryRunComputers' | 'operations'>,
  input: Readonly<{ job_id: string; rows: readonly BulkInputRow[]; actor: string; addressed_scope_count: number; scope_as_at: Date; now?: Date }>,
): Promise<BulkJobDryRunRow> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<BulkJobDryRunRow> => {
    await tx.lockJob(input.job_id);
    await tx.assertActorAuthorized(input.actor);
    const job = await requireJob(tx, input.job_id);
    const operation = deps.operations?.[job.operation_type];
    if (operation) assertOperationRows(input.rows);
    const context = { tx: tx.inner, actor: input.actor, job };
    const scope = operation ? await operation.scope(context) : { count: input.addressed_scope_count, as_at: input.scope_as_at };
    const dryRunComputer = deps.dryRunComputers[job.operation_type];
    const now = input.now ?? new Date();
    const previousStage = await tx.findCurrentStage(input.job_id);
    if (operation && previousStage === 'halted') {
      const applied = new Set((await tx.listRowOutcomes(input.job_id, 'execute')).filter(row => row.outcome === 'applied').map(row => row.natural_key_value));
      if (input.rows.some(row => applied.has(row.natural_key_value))) throw new BulkExecutionUnconfirmedError('Resume contains previously applied rows; submit only the remainder');
    }
    if (!(operation && previousStage === 'dry_run')) await appendStage(tx, { job_id: input.job_id, from_stage: operation && (previousStage === 'halted' || previousStage === 'confirm') ? previousStage : 'validate', to_stage: 'dry_run', actor: input.actor, now });
    const rowDiff: RowDiffEntry[] = [];
    for (const fileRow of input.rows) {
      assertNaturalKey(fileRow);
      const diff = operation ? await operation.preview(context, fileRow) : await dryRunComputer(fileRow);
      rowDiff.push(diff);
      await recordOutcome(tx, {
        job_id: input.job_id,
        produced_by_stage: 'dry_run',
        natural_key_value: diff.natural_key_value,
        outcome: diff.outcome,
        reason: diff.reason,
        movement_row_id: null,
        audit_row_id: null,
        recorded_at: now,
      });
    }
    if (operation) await operation.assertBar(context, rowDiff.filter(diff => diff.outcome === 'created' || diff.outcome === 'updated').length, scope.count);
    const row: BulkJobDryRunRow = {
      dry_run_id: randomUUID(),
      job_id: input.job_id,
      n_created: count(rowDiff, 'created'),
      n_updated: count(rowDiff, 'updated'),
      n_unchanged: count(rowDiff, 'unchanged'),
      n_skipped: count(rowDiff, 'skipped'),
      n_rejected: count(rowDiff, 'rejected'),
      blast_radius_count: rowDiff.filter((diff: RowDiffEntry): boolean => diff.outcome === 'created' || diff.outcome === 'updated').length,
      addressed_scope_count: scope.count,
      scope_as_at: scope.as_at,
      row_diff: rowDiff,
      payload_digest: bulkPayloadDigest(input.rows),
      approval_binding: 'binding' in scope ? scope.binding : null,
      computed_at: now,
      recorded_at: now,
    };
    await tx.insertDryRun(row);
    return row;
  });
}

export async function confirmJob(
  deps: Pick<BulkRunnerDeps, 'db' | 'operations'>,
  input: Readonly<{ job_id: string; dry_run_id: string; confirmer: string; written_reason: string; now?: Date }>,
): Promise<BulkJobConfirmRow> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<BulkJobConfirmRow> => {
    await tx.lockJob(input.job_id);
    await tx.assertActorAuthorized(input.confirmer);
    const latest = await tx.findLatestDryRun(input.job_id);
    if (!latest || latest.dry_run_id !== input.dry_run_id) {
      throw new BulkExecutionUnconfirmedError(
        'stage 6 does not open: confirm must accept this job\'s latest retained dry run (bulk-runner.md write contract, stage 5; migrations/M09 bulk_execute_refuses_unconfirmed).',
      );
    }
    const job = await requireJob(tx, input.job_id), operation = deps.operations?.[job.operation_type];
    if (!input.written_reason.trim()) throw new BulkExecutionUnconfirmedError('A written confirmation reason is required');
    if (operation) {
      const context = { tx: tx.inner, actor: input.confirmer, job };
      const scope = await operation.scope(context);
      await operation.assertBar(context, latest.blast_radius_count, scope.count, latest);
    }
    const now = input.now ?? new Date();
    await appendStage(tx, { job_id: input.job_id, from_stage: 'dry_run', to_stage: 'confirm', actor: input.confirmer, now });
    const row: BulkJobConfirmRow = {
      confirm_id: randomUUID(),
      job_id: input.job_id,
      dry_run_id: input.dry_run_id,
      confirmer: input.confirmer,
      written_reason: input.written_reason,
      recorded_at: now,
    };
    await tx.insertConfirm(row);
    return row;
  });
}

export async function executeJob(
  deps: Pick<BulkRunnerDeps, 'db' | 'singleItemServices' | 'validators' | 'operations'>,
  input: Readonly<{ job_id: string; rows: readonly BulkInputRow[]; actor: string; now?: Date }>,
): Promise<readonly BulkJobRowOutcomeRow[]> {
  return deps.db.transaction(async (tx: BulkRunnerDb): Promise<readonly BulkJobRowOutcomeRow[]> => {
    await tx.lockJob(input.job_id);
    await tx.assertActorAuthorized(input.actor);
    const job = await requireJob(tx, input.job_id);
    const latest = await tx.findLatestDryRun(input.job_id);
    if (!latest || !(await tx.findConfirmForDryRun(input.job_id, latest.dry_run_id))) {
      throw new BulkExecutionUnconfirmedError(
        'stage 6 does not open: no confirm row accepts this job\'s latest retained dry run (bulk-runner.md write contract, stage 5; migrations/M09 bulk_execute_refuses_unconfirmed).',
      );
    }
    assertConfirmedPayload(latest, input.rows);
    if (await tx.findCurrentStage(input.job_id) === 'result') return tx.listRowOutcomes(input.job_id, 'execute');
    const operation = deps.operations?.[job.operation_type];
    if (operation) assertOperationRows(input.rows);
    const context = { tx: tx.inner, actor: input.actor, job };
    const handler = operation ? (_tx: Queryable, row: BulkInputRow) => operation.execute(context, row) : handlerFor(job.operation_type, deps.singleItemServices);
    if (operation) {
      const scope = await operation.scope(context);
      await operation.assertBar(context, latest.blast_radius_count, scope.count, latest);
    }
    const validator = deps.validators[job.operation_type];
    const now = input.now ?? new Date();
    await appendStage(tx, { job_id: input.job_id, from_stage: 'confirm', to_stage: 'execute', actor: input.actor, now });
    const outcomes: BulkJobRowOutcomeRow[] = [];
    for (const fileRow of input.rows) {
      assertNaturalKey(fileRow);
      const retained = latest.row_diff.find(row => row.natural_key_value === fileRow.natural_key_value);
      const preview = operation ? await operation.preview(context, fileRow) : null;
      const validation = preview ? {
        ok: (preview.outcome === 'updated' || preview.outcome === 'created') && retained?.outcome === preview.outcome,
        reason: preview.reason ?? (preview.outcome === 'unchanged' ? 'Already applied' : 'Confirmed row is not a pending update'),
      } : await validator(fileRow);
      if (!validation.ok) {
        outcomes.push(
          await recordOutcome(tx, {
            job_id: input.job_id,
            produced_by_stage: 'execute',
            natural_key_value: fileRow.natural_key_value,
            outcome: 'skipped',
            reason: validation.reason,
            movement_row_id: null,
            audit_row_id: null,
            recorded_at: now,
          }),
        );
        continue;
      }
      // One savepoint per row: a failed domain write is unwound to the row
      // boundary so the outcome row and the halt stamp still commit with the
      // rows applied before it (bulk-runner.md: partial execution is a real
      // state), while a domain write and its own outcome row never commit apart.
      await tx.inner.query('SAVEPOINT bulk_row');
      try {
        const result = await handler(tx.inner, fileRow, input.actor);
        outcomes.push(
          await recordOutcome(tx, {
            job_id: input.job_id,
            produced_by_stage: 'execute',
            natural_key_value: fileRow.natural_key_value,
            outcome: 'applied',
            reason: null,
            movement_row_id: result.movement_row_id,
            audit_row_id: result.audit_row_id,
            recorded_at: now,
          }),
        );
        await tx.inner.query('RELEASE SAVEPOINT bulk_row');
      } catch (error) {
        await tx.inner.query('ROLLBACK TO SAVEPOINT bulk_row');
        outcomes.push(
          await recordOutcome(tx, {
            job_id: input.job_id,
            produced_by_stage: 'execute',
            natural_key_value: fileRow.natural_key_value,
            outcome: 'failed to write',
            reason: error instanceof Error ? error.message : String(error),
            movement_row_id: null,
            audit_row_id: null,
            recorded_at: now,
          }),
        );
        await appendStage(tx, { job_id: input.job_id, from_stage: 'execute', to_stage: 'halted', actor: input.actor, now });
        return outcomes;
      }
    }
    await appendStage(tx, { job_id: input.job_id, from_stage: 'execute', to_stage: 'result', actor: input.actor, now });
    return outcomes;
  });
}

export async function getResultRows(
  db: BulkRunnerDb,
  job_id: string,
): Promise<readonly BulkJobRowOutcomeRow[]> {
  return db.listRowOutcomes(job_id);
}

function handlerFor(
  operation: BulkOperationType,
  services: BulkSingleItemServices,
): (tx: Queryable, row: BulkInputRow, actor: string) => Promise<SingleItemExecutionResult> {
  if (operation === 'Asset transfer between sites') {
    if (!services.movement) refuseDirectWrite(operation);
    return (tx: Queryable, row: BulkInputRow, actor: string): Promise<SingleItemExecutionResult> =>
      services.movement!.apply(tx, row, actor);
  }
  if (operation === 'Seat assignment for a team' || operation === 'Seat reclaim after a restructure') {
    if (!services.request) refuseDirectWrite(operation);
    return (tx: Queryable, row: BulkInputRow, actor: string): Promise<SingleItemExecutionResult> =>
      services.request!.apply(tx, row, actor);
  }
  refuseDirectWrite(operation);
}

function refuseDirectWrite(operation: BulkOperationType): never {
  throw new BulkDirectWriteRefusedError(
    `bulk-runner direct write refused: operation '${operation}' has no injected single-item service path here. A bulk upload is the same door, wider; if the bulk path needs its own write, the gap is in the single-item path (bulk-runner.md "The rule the whole design rests on").`,
  );
}

function assertNaturalKey(row: BulkInputRow): void {
  if (row.natural_key_value.length === 0) {
    throw new BulkNaturalKeyRefusedError(
      'bulk-runner natural-key refusal: a natural key that resolves to nothing is a rejection, never a creation (bulk-runner.md gate 5).',
    );
  }
}

async function requireJob(db: BulkRunnerDb, job_id: string): Promise<BulkJobRow> {
  const job = await db.findJob(job_id);
  if (!job) throw new Error(`bulk-runner refusal: job '${job_id}' was not found`);
  return job;
}

async function recordOutcome(
  db: BulkRunnerDb,
  input: Omit<BulkJobRowOutcomeRow, 'outcome_id'>,
): Promise<BulkJobRowOutcomeRow> {
  if (['skipped', 'rejected', 'failed to write'].includes(input.outcome) && input.reason === null) {
    throw new RefusedOperationError(
      'bulk-runner outcome refused: skipped, rejected and failed to write require a reason (migrations/M09 bulk_outcome_reason_mandatory).',
    );
  }
  const row: BulkJobRowOutcomeRow = { outcome_id: randomUUID(), ...input };
  await db.insertRowOutcome(row);
  return row;
}

function count(entries: readonly RowDiffEntry[], outcome: RowDiffEntry['outcome']): number {
  return entries.filter((entry: RowDiffEntry): boolean => entry.outcome === outcome).length;
}

/** sha256 over the canonicalised input payload: rows ordered by natural key,
 * each row's data with its keys sorted, so the same content always digests
 * the same whatever order the file or the JSON carried it in. */
export function bulkPayloadDigest(rows: readonly BulkInputRow[]): string {
  const canonical = [...rows]
    .map((row: BulkInputRow) => ({
      natural_key_value: row.natural_key_value,
      data: Object.fromEntries(Object.keys(row.data).sort().map((key: string): [string, unknown] => [key, row.data[key]])),
    }))
    .sort((a, b) => (a.natural_key_value < b.natural_key_value ? -1 : a.natural_key_value > b.natural_key_value ? 1 : 0));
  return `sha256:${createHash('sha256').update(JSON.stringify(canonical)).digest('hex')}`;
}

/** Stage 6 replays the confirmed input, never a substituted one: the natural
 * keys executed must be exactly the multiset the confirmed dry run diffed, and
 * the row CONTENT must digest to what that dry run recorded. A dry run retained
 * before the digest column shipped carries NULL and cannot vouch for content:
 * it needs a fresh dry run, never a key-only pass. */
function assertConfirmedPayload(latest: BulkJobDryRunRow, rows: readonly BulkInputRow[]): void {
  const confirmed = latest.row_diff.map((entry: RowDiffEntry): string => entry.natural_key_value).sort();
  const presented = rows.map((row: BulkInputRow): string => row.natural_key_value).sort();
  if (confirmed.length !== presented.length || confirmed.some((key: string, index: number): boolean => key !== presented[index])) {
    throw new BulkExecutionUnconfirmedError(
      'stage 6 does not open: the execute payload\'s natural keys do not match the confirmed dry run\'s diff. The confirm authorises this exact input; a changed payload is a new dry run, never a quiet substitution (bulk-runner.md write contract, stage 5).',
    );
  }
  if (latest.payload_digest === null) {
    throw new BulkExecutionUnconfirmedError(
      'stage 6 does not open: the confirmed dry run predates the payload digest and cannot vouch for row content. Run a fresh dry run and confirm it (bulk-runner.md write contract, stage 5).',
    );
  }
  if (latest.payload_digest !== bulkPayloadDigest(rows)) {
    throw new BulkExecutionUnconfirmedError(
      'stage 6 does not open: the execute payload\'s content digest differs from the confirmed dry run\'s. The confirm authorises this exact content; a changed payload is a new dry run, never a quiet substitution (bulk-runner.md write contract, stage 5).',
    );
  }
}

function assertOperationRows(rows: readonly BulkInputRow[]): void {
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 10000) throw new BulkNaturalKeyRefusedError('Provide 1 to 10000 rows');
  const keys = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Object.keys(row).sort().join(',') !== 'data,natural_key_value' ||
      typeof row.natural_key_value !== 'string' || !row.natural_key_value.trim() || !row.data || typeof row.data !== 'object' || Array.isArray(row.data) || keys.has(row.natural_key_value.toLowerCase())) {
      throw new BulkNaturalKeyRefusedError('Each row requires an exact data object and a unique natural key');
    }
    keys.add(row.natural_key_value.toLowerCase());
  }
}
