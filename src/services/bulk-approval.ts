import { randomUUID } from 'node:crypto';
import type { Queryable } from '../db/pool.js';
import { activeEmployee } from '../http/google-auth.js';
import { recordAuditEvent } from './audit-log.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { readPublishedPolicy } from './policy-publication.js';
import { BlastRadiusBarRefusedError, BulkExecutionUnconfirmedError, type BulkOperationContext, type BulkJobDryRunRow, type BulkRunnerDeps } from './bulk-runner.js';
export const BULK_APPROVER_EMAIL = 'staff1@ops.example.org';
export async function isBulkApprover(tx: Queryable, actor: string): Promise<boolean> {
  try { const person = await activeEmployee(tx, BULK_APPROVER_EMAIL, actor); return person.roles.includes(40); }
  catch { return false; }
}
async function approver(tx: Queryable, actor: string) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('itam.rbac.authority',0))");
  if (!await isBulkApprover(tx, actor)) throw new BulkExecutionUnconfirmedError('Only active FinanceLead with current Finance authority may approve an above-limit bulk batch');
}
type Scope = { count: number; as_at: Date; binding?: BulkJobDryRunRow['approval_binding'] };
function exactBinding(dry: BulkJobDryRunRow, scope: Scope) {
  return dry.payload_digest !== null && dry.approval_binding != null && scope.binding != null &&
    dry.addressed_scope_count === scope.count && dry.approval_binding.policy_version_id === scope.binding.policy_version_id &&
    dry.approval_binding.scope_digest === scope.binding.scope_digest;
}
export async function assertRetainedBulkApproval(context: BulkOperationContext, dry: BulkJobDryRunRow, scope: Scope): Promise<void> {
  if (!exactBinding(dry, scope)) throw new BlastRadiusBarRefusedError('Bulk policy or scope changed; create a fresh dry run and obtain approval again');
  const result = await context.tx.query(`SELECT actor FROM itam.bulk_job_override WHERE job_id=$1 AND dry_run_id=$2
    AND payload_digest=$3 AND policy_version_id=$4 AND scope_digest=$5 AND addressed_scope_count=$6 AND blast_radius_count=$7`,
  [context.job.job_id,dry.dry_run_id,dry.payload_digest,scope.binding!.policy_version_id,scope.binding!.scope_digest,scope.count,dry.blast_radius_count]);
  if (result.rows.length !== 1) throw new BlastRadiusBarRefusedError('This batch exceeds the published bulk limit and requires FinanceLead approval of this exact dry run');
  await approver(context.tx, result.rows[0].actor);
}
export async function approveBulkOverride(deps: Pick<BulkRunnerDeps,'db'|'operations'>, input: { job_id: string; dry_run_id: string; actor: string; reason: string }) {
  if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 2000 || /[\u0000-\u001f]/.test(input.reason)) throw new BulkExecutionUnconfirmedError('An explicit approval reason is required');
  return deps.db.transaction(async tx => {
    await tx.lockJob(input.job_id);
    // All decision paths acquire policy before authority; queued publishers cannot create an inversion.
    const policy = await readPublishedPolicy(tx.inner);
    await approver(tx.inner,input.actor);
    const job = await tx.findJob(input.job_id), dry = await tx.findLatestDryRun(input.job_id);
    if (!job || !dry || dry.dry_run_id !== input.dry_run_id || !['dry_run','confirm'].includes(await tx.findCurrentStage(input.job_id) ?? '')) throw new BulkExecutionUnconfirmedError('Approve the latest pending dry run');
    const operation = deps.operations?.[job.operation_type]; if (!operation) throw new BulkExecutionUnconfirmedError('Bulk operation is unavailable');
    const context = { tx:tx.inner,actor:input.actor,job }, scope = await operation.scope(context);
    if (scope.undecided) throw new BulkExecutionUnconfirmedError(scope.undecided);
    if (!exactBinding(dry,scope)) throw new BulkExecutionUnconfirmedError('Bulk policy or scope changed; run a fresh dry run');
    const bar = policy?.values['bulk.failure_threshold_percent'];
    if (typeof bar !== 'number' || scope.count <= 0 || dry.blast_radius_count * 100 <= bar * scope.count) throw new BulkExecutionUnconfirmedError('An override applies only to a batch above the current published limit');
    const prior = (await tx.inner.query('SELECT * FROM itam.bulk_job_override WHERE dry_run_id=$1',[dry.dry_run_id])).rows[0];
    if (prior) {
      if (prior.actor !== input.actor || prior.reason !== input.reason.trim()) throw new BulkExecutionUnconfirmedError('This dry run already has a different approval receipt');
      return prior;
    }
    const id = randomUUID(), now = new Date((await tx.inner.query('SELECT clock_timestamp() AS now')).rows[0].now);
    const after = { job_id:job.job_id,dry_run_id:dry.dry_run_id,payload_digest:dry.payload_digest,
      policy_version_id:scope.binding!.policy_version_id,scope_digest:scope.binding!.scope_digest,
      addressed_scope_count:scope.count,blast_radius_count:dry.blast_radius_count,reason:input.reason.trim() };
    const audit = await recordAuditEvent(createAuditDb(tx.inner),{kind:'human',person_id:input.actor},520,520,id,{after},undefined,now.toISOString(),now);
    return (await tx.inner.query(`INSERT INTO itam.bulk_job_override(override_id,job_id,actor,reason,recorded_at,dry_run_id,
      payload_digest,policy_version_id,scope_digest,addressed_scope_count,blast_radius_count,audit_event_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [id,job.job_id,input.actor,input.reason.trim(),now,dry.dry_run_id,dry.payload_digest,scope.binding!.policy_version_id,scope.binding!.scope_digest,scope.count,dry.blast_radius_count,audit])).rows[0];
  });
}
