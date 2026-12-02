import { createHash } from 'node:crypto';
// Same first-receipt command and gates as one unit; bulk owns only the retained diff.
import type { DbHandle, Queryable } from '../db/pool.js';
import { assertRetainedBulkApproval } from './bulk-approval.js';
import { readBlastRadiusBar } from './bulk-portal.js';
import { BulkNaturalKeyRefusedError, BlastRadiusBarRefusedError, RefusedOperationError, type BulkOperation, type BulkOperationContext, type BulkInputRow } from './bulk-runner.js';
import { IntakeRefusedError } from './intake.js';
import { createProcurementPortal, parseProcurementCommand, ProcurementRefusedError } from './procurement-portal.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Portal = Pick<ReturnType<typeof createProcurementPortal>, 'execute'>;
function handle(tx: Queryable): DbHandle { return { query: (sql, values) => tx.query(sql, values), transaction: work => work(tx), end: async () => {} }; }
function declaration({ job }: BulkOperationContext): { order_id: string; location_id: string } {
  let scope: unknown;
  try { scope = JSON.parse(job.declared_scope); } catch { throw new BulkNaturalKeyRefusedError('Intake scope requires order_id and location_id'); }
  if (!scope || typeof scope !== 'object' || Array.isArray(scope)) throw new BulkNaturalKeyRefusedError('Intake scope requires order_id and location_id');
  const value = scope as Record<string, unknown>;
  if (job.natural_key_column !== 'serial_number' || Object.keys(value).sort().join(',') !== 'location_id,order_id'
    || typeof value.order_id !== 'string' || !uuid.test(value.order_id) || typeof value.location_id !== 'string' || !uuid.test(value.location_id)) {
    throw new BulkNaturalKeyRefusedError('Intake scope requires order_id and location_id; natural key is serial_number');
  }
  return { order_id: value.order_id.toLowerCase(), location_id: value.location_id.toLowerCase() };
}
function commandFor(context: BulkOperationContext, row: BulkInputRow) {
  const scope = declaration(context), command = parseProcurementCommand(row.data);
  if (command.operation !== 'receive' || command.order_id !== scope.order_id || command.location_id !== scope.location_id
    || row.natural_key_value !== command.serial_number) throw new BulkNaturalKeyRefusedError('Receipt row does not match declared order, site and normalized serial');
  return command;
}
// docs/APPROVED-ACTION-AUTHORITY-2026-09-10.md: changed assets divided by the server-derived eligible
// assets in the declared SITE scope. Eligible for first receipt = every unreceived provisional unit of an
// approved, uncancelled order at that site; narrowing it to the one declared order would be a different denominator.
const populationSql = `SELECT p.asset_id FROM itam.procurement_provisional p JOIN itam.procurement_order_line l USING(line_id)
  JOIN itam.procurement_order o USING(order_id) WHERE o.location_id=$1::uuid
  AND EXISTS(SELECT 1 FROM itam.procurement_approval a WHERE a.order_id=o.order_id)
  AND NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=o.order_id)
  AND NOT EXISTS(SELECT 1 FROM itam.procurement_receipt r WHERE r.asset_id=p.asset_id)`;
// One stage call shares one context: units and keys a file already claimed, so a file asking for
// more units than a line has left is refused per row at dry run instead of halting execute.
// At execute the receipts are real rows in this transaction and the single-item quantity gate is
// the authority: a claim counted there for a row the runner then skips would refuse a confirmed unit.
type Claims = { rows: number; executing: boolean; keys: Set<string>; lines: Map<string, { quantity: number; base: number; claimed: number }> };
// ponytail: each applied receipt holds three transaction-level advisory locks until the job commits. Measured on
// PostgreSQL 16 defaults (rehearse-r2-bulk-hardening-evidence.mjs): 500 rows hold 1620 shared lock-table slots of at
// least 6400 (max_locks_per_transaction x max_connections; auxiliary backends excluded) that every session shares. Raise this only together with an explicit max_locks_per_transaction.
export const BULK_INTAKE_MAX_ROWS = 500;
const claims = new WeakMap<BulkOperationContext, Claims>();

export function createBulkProcurementIntakeOperation(portal: (db: DbHandle) => Portal = createProcurementPortal): BulkOperation {
  return {
    async scope(context) {
      const scope = declaration(context);
      const order = await context.tx.query(`SELECT o.order_id FROM itam.procurement_order o WHERE o.order_id=$1 AND o.location_id=$2::uuid
        AND EXISTS(SELECT 1 FROM itam.procurement_approval a WHERE a.order_id=o.order_id)
        AND NOT EXISTS(SELECT 1 FROM itam.procurement_cancellation c WHERE c.order_id=o.order_id)`, [scope.order_id, scope.location_id]);
      if (order.rows.length !== 1) throw new BulkNaturalKeyRefusedError('Declared order is not an approved, uncancelled order at the declared site');
      const members = (await context.tx.query(`${populationSql} ORDER BY p.asset_id`, [scope.location_id])).rows.map(row => row.asset_id as string);
      const policy = await readBlastRadiusBar(context.tx);
      return { count: members.length, as_at: new Date((await context.tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now),
        binding: policy.status === 'published' ? { policy_version_id: policy.policy_version_id,
          scope_digest: createHash('sha256').update(JSON.stringify({ scope, members })).digest('hex') } : null };
    },
    async assertBar(context, changed, scope, dryRun) {
      const policy = await readBlastRadiusBar(context.tx);
      if (policy.status !== 'published') throw new BlastRadiusBarRefusedError(policy.reason);
      if (!Number.isInteger(scope) || scope < 0 || (changed > 0 && scope === 0)) throw new BlastRadiusBarRefusedError('Intake asset scope is unavailable');
      // Above-bar previews remain inspectable. The separate named approval gates writes.
      if (dryRun && changed * 100 > policy.bar_percent * scope) await assertRetainedBulkApproval(context, dryRun, await this.scope(context));
    },
    async preview(context, row) {
      const seen = claims.get(context) ?? { rows: 0, keys: new Set<string>(), lines: new Map(),
        executing: (await context.tx.query('SELECT stage FROM itam.bulk_job_stage_current WHERE job_id=$1', [context.job.job_id])).rows[0]?.stage === 'execute' };
      claims.set(context, seen);
      if (++seen.rows > BULK_INTAKE_MAX_ROWS) throw new BulkNaturalKeyRefusedError(`An intake file holds at most ${BULK_INTAKE_MAX_ROWS} rows; split it into smaller jobs`);
      const rejected = (reason: string) => ({ natural_key_value: row.natural_key_value, outcome: 'rejected' as const, reason, before: null, after: null });
      let command;
      try { command = commandFor(context, row); } catch (error) {
        if (!(error instanceof ProcurementRefusedError || error instanceof IntakeRefusedError || error instanceof BulkNaturalKeyRefusedError)) throw error;
        return rejected(error.message);
      }
      if (seen.keys.has(command.idempotency_key)) return rejected('Another row in this file already uses this idempotency key');
      seen.keys.add(command.idempotency_key);
      const replay = (await context.tx.query('SELECT 1 FROM itam.procurement_operation WHERE operation_id=$1', [command.idempotency_key])).rows.length === 1;
      const line = seen.lines.get(command.line_id) ?? await (async () => {
        const found = (await context.tx.query(`SELECT l.quantity,(SELECT count(*)::int FROM itam.procurement_receipt r WHERE r.line_id=l.line_id) AS received
          FROM itam.procurement_order_line l WHERE l.line_id=$1 AND l.order_id=$2`, [command.line_id, command.order_id])).rows[0];
        return { quantity: Number(found?.quantity ?? 0), base: Number(found?.received ?? 0), claimed: 0 };
      })();
      seen.lines.set(command.line_id, line);
      if (!replay && !seen.executing && line.claimed > 0 && line.base + line.claimed >= line.quantity) return rejected('ProcurementQuantityRefused: this file claims more units than the order line has left');
      // The preview IS the single-item command, run to its receipt and unwound: no second copy of its
      // access, separation, document, time, serial and quantity gates exists to drift from it.
      await context.tx.query('SAVEPOINT bulk_intake_preview');
      let receipt: Record<string, unknown>;
      try { receipt = await portal(handle(context.tx)).execute(command, context.actor); } catch (error) {
        await context.tx.query('ROLLBACK TO SAVEPOINT bulk_intake_preview');
        await context.tx.query('RELEASE SAVEPOINT bulk_intake_preview');
        if (!(error instanceof ProcurementRefusedError || error instanceof IntakeRefusedError)) throw error;
        return rejected(error.message);
      }
      await context.tx.query('ROLLBACK TO SAVEPOINT bulk_intake_preview');
      await context.tx.query('RELEASE SAVEPOINT bulk_intake_preview');
      if (replay) return { natural_key_value: row.natural_key_value, outcome: 'unchanged', reason: null,
        before: { procurement_receipt_id: receipt.procurement_receipt_id, asset_id: receipt.asset_id }, after: { procurement_receipt_id: receipt.procurement_receipt_id, asset_id: receipt.asset_id } };
      const before = { order_id: command.order_id, line_id: command.line_id, quantity: line.quantity, received_quantity: line.base + line.claimed };
      if (!seen.executing) line.claimed += 1;
      // The runner executes only a retained 'updated' row: first receipt fills an existing provisional asset; it never creates one.
      return { natural_key_value: row.natural_key_value, outcome: 'updated', reason: null, before,
        after: { ...before, received_quantity: before.received_quantity + 1, serial_number: command.serial_number, location_id: command.location_id,
          ownership_mode_code: receipt.ownership_mode_code, bulk_policy: await readBlastRadiusBar(context.tx) } };
    },
    async execute(context, row) {
      const receipt = await portal(handle(context.tx)).execute(commandFor(context, row), context.actor);
      return { movement_row_id: (receipt.movement_ids as string[] | undefined)?.[0] ?? null, audit_row_id: String(receipt.audit_event_id) };
    },
  };
}

// Non-asset templates. The approved bar is an asset/site share; no source decides what a batch of
// documents or budget lines is measured against, so the refusal names the decision instead of borrowing that denominator.
const UNDECIDED = 'The approved 20% maximum bulk share is changed assets divided by eligible assets in the declared site scope (docs/APPROVED-ACTION-AUTHORITY-2026-09-10.md); it is not reinterpreted for a non-asset template.';
export const BULK_DOCUMENT_REFUSAL = `'Invoice and document attachment' stays refused pending a decision (NEEDS_LIVE_WIRE). ${UNDECIDED} Missing decision: the population and bar a batch of documents is measured against (documents tag vendors, contracts, orders, requests and Finance sources, not a site's assets), and a transport for up to 5 MB of file bytes per row. Attach documents one at a time until it is decided.`;
export const BULK_BUDGET_REFUSAL = `'Budget lines for a quarter' stays refused pending a decision (NEEDS_LIVE_WIRE). ${UNDECIDED} Missing decisions: the population and bar a batch of budget lines is measured against, and who runs it — the budget loader admits only FinanceLead with Finance authority while bulk jobs admit only IT and Sysadmin actors. Load budget lines one at a time through the Finance publication until it is decided.`;
// NEEDS_LIVE_WIRE stays explicit but never leads: admin-routes answers a leading marker 501, and these are refusals of the request (422).
// RefusedOperationError is a mapped 4xx on every bulk route, so the named decision reaches the operator instead of a bare 500.
const refuse = (message: string) => async (): Promise<never> => { throw new RefusedOperationError(message); };
/** Additive overrides for the app's template maps; every other template keeps its own wiring. */
export const bulkProcurementRefusals = {
  validators: { 'Invoice and document attachment': refuse(BULK_DOCUMENT_REFUSAL), 'Budget lines for a quarter': refuse(BULK_BUDGET_REFUSAL) },
  dryRunComputers: { 'Invoice and document attachment': refuse(BULK_DOCUMENT_REFUSAL), 'Budget lines for a quarter': refuse(BULK_BUDGET_REFUSAL) },
} as const;
