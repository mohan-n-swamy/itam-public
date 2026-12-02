import { createHash } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { assertRetainedBulkApproval } from './bulk-approval.js';
import { readBlastRadiusBar } from './bulk-portal.js';
import { BulkNaturalKeyRefusedError, BlastRadiusBarRefusedError, type BulkOperation, type BulkOperationContext, type BulkInputRow } from './bulk-runner.js';
import { createReconciliationPortal, parseReconciliationCommand, previewReconciliationScan, ReconciliationRefusedError, type ReadCoveragePolicy } from './reconciliation-portal.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function handle(tx: Queryable): DbHandle { return { query: (sql, values) => tx.query(sql, values), transaction: work => work(tx), end: async () => {} }; }
function declaration({ job }: BulkOperationContext): { cycle_id: string; location_id: string } {
  let scope: unknown;
  try { scope = JSON.parse(job.declared_scope); } catch { throw new BulkNaturalKeyRefusedError('Scan scope requires cycle_id and location_id'); }
  if (!scope || typeof scope !== 'object' || Array.isArray(scope)) throw new BulkNaturalKeyRefusedError('Scan scope requires cycle_id and location_id');
  const value = scope as Record<string, unknown>;
  if (job.natural_key_column !== 'serial_number' || Object.keys(value).sort().join(',') !== 'cycle_id,location_id'
    || typeof value.cycle_id !== 'string' || !uuid.test(value.cycle_id) || typeof value.location_id !== 'string' || !uuid.test(value.location_id)) {
    throw new BulkNaturalKeyRefusedError('Scan scope requires cycle_id and location_id; natural key is serial_number');
  }
  return { cycle_id: value.cycle_id.toLowerCase(), location_id: value.location_id.toLowerCase() };
}
// Frozen, eligible assets expected at this site. City-only holdings follow the single-item register's site matching.
const populationSql = `SELECT p.* FROM itam.reconciliation_population p JOIN itam.reconciliation_cycle c USING(cycle_id)
  WHERE p.cycle_id=$1 AND p.eligible_for_accuracy AND
  (p.location_id=$2::uuid OR (p.location_id IS NULL AND NULLIF(lower(trim(p.expected_city)),'')=
    NULLIF(lower(trim(c.scope->'asset_filter'->'site_cities'->>$2::text)),'')))`;
async function commandFor(context: BulkOperationContext, row: BulkInputRow) {
  const scope = declaration(context), command = parseReconciliationCommand(row.data);
  if (command.operation !== 'scan' || command.cycle_id !== scope.cycle_id || command.location_id !== scope.location_id
    || row.natural_key_value !== command.serial_number) throw new BulkNaturalKeyRefusedError('Scan row does not match declared cycle, site and normalized serial');
  const members = await context.tx.query(`${populationSql} AND p.serial_normalised=$3`, [scope.cycle_id, scope.location_id, command.serial_number]);
  if (members.rows.length !== 1) throw new BulkNaturalKeyRefusedError('Scan serial must identify one eligible asset in the declared site population');
  return command;
}
export function createBulkReconciliationScanOperation(readCoveragePolicy: ReadCoveragePolicy = async () => null): BulkOperation {
  return {
    async scope(context) {
      const scope = declaration(context);
      const header = (await context.tx.query(`SELECT c.scope,x.closed_at FROM itam.reconciliation_cycle c
        LEFT JOIN itam.reconciliation_cycle_closure x USING(cycle_id) WHERE c.cycle_id=$1`, [scope.cycle_id])).rows[0];
      if (!header || header.scope?.asset_filter?.schema_version !== 1 || !header.scope.sites.includes(scope.location_id)) {
        throw new BulkNaturalKeyRefusedError('Declared reconciliation cycle or site is unavailable');
      }
      const members = (await context.tx.query(`${populationSql} ORDER BY p.asset_id`, [scope.cycle_id, scope.location_id])).rows;
      const walks = (await context.tx.query(`SELECT event_id,event_kind FROM itam.reconciliation_walk_event
        WHERE cycle_id=$1 AND location_id=$2 ORDER BY recorded_at,event_id`, [scope.cycle_id, scope.location_id])).rows;
      const policy = await readBlastRadiusBar(context.tx);
      return { count: members.length, as_at: new Date((await context.tx.query('SELECT clock_timestamp() AS now')).rows[0].now),
        binding: policy.status === 'published' ? { policy_version_id: policy.policy_version_id,
          scope_digest: createHash('sha256').update(JSON.stringify({ scope, header, members, walks })).digest('hex') } : null };
    },
    async assertBar(context, changed, scope, dryRun) {
      const policy = await readBlastRadiusBar(context.tx);
      if (policy.status !== 'published') throw new BlastRadiusBarRefusedError(policy.reason);
      if (!Number.isInteger(scope) || scope < 0 || (changed > 0 && scope === 0)) throw new BlastRadiusBarRefusedError('Scan asset scope is unavailable');
      if (dryRun && changed * 100 > policy.bar_percent * scope) await assertRetainedBulkApproval(context, dryRun, await this.scope(context));
    },
    async preview(context, row) {
      try {
        const command = await commandFor(context, row);
        const diff = await previewReconciliationScan(handle(context.tx), command, context.actor);
        return { natural_key_value: row.natural_key_value, outcome: diff.unchanged ? 'unchanged' : 'updated', reason: null,
          before: diff.before, after: { ...diff.after, bulk_policy: await readBlastRadiusBar(context.tx) } };
      } catch (error) {
        if (!(error instanceof ReconciliationRefusedError || error instanceof BulkNaturalKeyRefusedError)) throw error;
        return { natural_key_value: row.natural_key_value, outcome: 'rejected', reason: error.message, before: null, after: null };
      }
    },
    async execute(context, row) {
      const command = await commandFor(context, row);
      const receipt = await createReconciliationPortal(handle(context.tx), readCoveragePolicy).execute(command, context.actor);
      return { movement_row_id: null, audit_row_id: receipt.audit_event_id };
    },
  };
}
