import { createHash } from 'node:crypto';
import { assertRetainedBulkApproval } from './bulk-approval.js';
// Same transfer command and gates as one asset; bulk owns only the retained diff.
import type { DbHandle, Queryable } from '../db/pool.js';
import { createCustodyPortalDb } from '../db/adapters/custody-adapters.js';
import { parseCustodyCommand, previewCustodyTransfer, executeCustodyCommand, CustodyRefusedError } from './custody-portal.js';
import { readBlastRadiusBar } from './bulk-portal.js';
import { BulkNaturalKeyRefusedError, BlastRadiusBarRefusedError, type BulkOperation, type BulkOperationContext, type BulkInputRow } from './bulk-runner.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function handle(tx: Queryable): DbHandle { return { query: (sql, values) => tx.query(sql, values), transaction: work => work(tx), end: async () => {} }; }
function declaration({ job }: BulkOperationContext): { operation: 'transfer_dispatch' | 'transfer_receive'; location_id: string } {
  let scope: any;
  try { scope = JSON.parse(job.declared_scope); } catch { throw new BulkNaturalKeyRefusedError('Scope must be JSON with operation and location_id'); }
  if (job.natural_key_column !== 'asset_id' || !scope || Object.keys(scope).sort().join(',') !== 'location_id,operation' ||
    !['transfer_dispatch', 'transfer_receive'].includes(scope.operation) || typeof scope.location_id !== 'string' || !uuid.test(scope.location_id)) {
    throw new BulkNaturalKeyRefusedError('Transfer scope requires operation and location_id; natural key is asset_id');
  }
  return { operation: scope.operation, location_id: scope.location_id.toLowerCase() };
}
async function commandFor(context: BulkOperationContext, row: BulkInputRow) {
  const scope = declaration(context), command = parseCustodyCommand(row.data);
  if (command.operation !== scope.operation || row.natural_key_value !== command.asset_id) throw new BulkNaturalKeyRefusedError('Row does not match its declared operation and asset natural key');
  if (command.operation === 'transfer_dispatch') {
    if (command.source_location_id !== scope.location_id) throw new BulkNaturalKeyRefusedError('Transfer source is outside declared scope');
  } else if (command.operation === 'transfer_receive') {
    // Retained dispatch evidence also proves scope on an idempotent receive replay.
    const found = await context.tx.query(`SELECT movement_id FROM itam.movement WHERE movement_id=$1 AND asset_id=$2
      AND attribute_delta->'custody_operation'->>'operation'='transfer_dispatch'
      AND attribute_delta->'custody_operation'->>'destination_location_id'=$3`,
    [command.expected_movement_id, command.asset_id, scope.location_id]);
    if (found.rows.length !== 1) throw new BulkNaturalKeyRefusedError('Transfer destination is outside declared scope');
  } else throw new BulkNaturalKeyRefusedError('Only dispatch and receive are supported');
  return command;
}
export function createBulkTransferOperation(): BulkOperation {
  return {
    async scope(context) {
      const scope = declaration(context);
      const result = await context.tx.query(`SELECT count(*)::int AS count, clock_timestamp() AS as_at,
        COALESCE(jsonb_agg(jsonb_build_array(a.asset_id,c.as_of_movement_id) ORDER BY a.asset_id),'[]'::jsonb) AS members
        FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id)
        JOIN itam.movement m ON m.movement_id=c.as_of_movement_id
        WHERE a.active AND a.merged_into_id IS NULL AND
          (($1='transfer_dispatch' AND c.state_code IN (110,140) AND c.custodian_location_id=$2::uuid)
          OR ($1='transfer_receive' AND c.state_code=170
            AND m.attribute_delta->'custody_operation'->>'operation'='transfer_dispatch'
            AND m.attribute_delta->'custody_operation'->>'destination_location_id'=$2::text))`, [scope.operation, scope.location_id]);
      const policy = await readBlastRadiusBar(context.tx);
      return { count: Number(result.rows[0].count), as_at: new Date(result.rows[0].as_at),
        binding: policy.status === 'published' ? { policy_version_id: policy.policy_version_id,
          scope_digest: createHash('sha256').update(JSON.stringify(result.rows[0].members)).digest('hex') } : null };

    },
    async assertBar(context, changed, scope, dryRun) {
      const policy = await readBlastRadiusBar(context.tx);
      if (policy.status !== 'published') throw new BlastRadiusBarRefusedError(policy.reason);
      if (!Number.isInteger(scope) || scope < 0 || (changed > 0 && scope === 0)) throw new BlastRadiusBarRefusedError('Transfer scope is unavailable');
      // Above-bar previews remain inspectable. The separate named approval gates writes.
      if (dryRun && changed * 100 > policy.bar_percent * scope) {
        await assertRetainedBulkApproval(context, dryRun, await this.scope(context));
      }
    },
    async preview(context, row) {
      try {
        const command = await commandFor(context, row);
        const diff = await previewCustodyTransfer(createCustodyPortalDb(handle(context.tx)), { kind: 'human', person_id: context.actor }, command);
        const policy = await readBlastRadiusBar(context.tx);
        return { natural_key_value: row.natural_key_value, outcome: diff.unchanged ? 'unchanged' : 'updated', reason: null,
          before: diff.before, after: { ...diff.after, bulk_policy: policy } };
      } catch (error) {
        if (!(error instanceof CustodyRefusedError || error instanceof BulkNaturalKeyRefusedError)) throw error;
        return { natural_key_value: row.natural_key_value, outcome: 'rejected', reason: error.message, before: null, after: null };
      }
    },
    async execute(context, row) {
      const command = await commandFor(context, row);
      const result = await executeCustodyCommand(createCustodyPortalDb(handle(context.tx)), { kind: 'human', person_id: context.actor }, command);
      return { movement_row_id: result.movement_id, audit_row_id: result.audit_event_id };
    },
  };
}
