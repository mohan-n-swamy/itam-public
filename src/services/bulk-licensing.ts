// Bulk seats, sponsored people, catalogue and vendor/contract records: the
// owning single-item command is the only write and the only validator. A
// preview runs that same command inside a savepoint and rolls it back, so a
// dry run writes nothing and refuses what that row alone would be refused.
// Each row is previewed alone: a free pool shared by several rows is enforced
// at execution, which skips the excess (PREVIEW_BASIS states this per row).
// No vendor adapter is bound here: a provider-backed seat refuses per row.
import { createHash } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createSponsoredPortalDb } from '../db/adapters/people-place-adapters.js';
import { assertRetainedBulkApproval } from './bulk-approval.js';
import { readBlastRadiusBar } from './bulk-portal.js';
import { BulkNaturalKeyRefusedError, BlastRadiusBarRefusedError, type BulkJobRow, type BulkOperation,
  type BulkOperationContext, type BulkInputRow, type BulkOperationType } from './bulk-runner.js';
import { createCatalogPortal, parseCatalogCommand, CatalogRefusedError } from './catalog-portal.js';
import { createProcurementPortal, parseProcurementCommand, ProcurementRefusedError } from './procurement-portal.js';
import { createSqlSoftwareSession, parseSoftwareCommand, runSoftwareCommand, SoftwareRefusedError } from './software-portal.js';
import { executeSponsoredCommand, parseSponsoredCommand, SponsoredRefusedError } from './sponsored-portal.js';

type Command = Readonly<{ operation: string; idempotency_key: string; [key: string]: unknown }>;
type Scope = Readonly<Record<string, string>>;
/** Server-derived eligible population for the maximum bulk share. `members`
 * is digested into the approval binding so a changed population voids it. */
export type BulkPopulation = Readonly<{ count: number; members: unknown }>;
export type BulkPopulationReader = (tx: Queryable, scope: Scope) => Promise<BulkPopulation>;
type Spec = Readonly<{
  type: BulkOperationType;
  /** declared_scope is exactly {[scopeKey]: value}. */
  scopeKey: 'product_id' | 'operation';
  /** Commands this bulk type may carry, with the natural-key field and whether the row creates a record. */
  commands: Readonly<Record<string, Readonly<{ key: string; creates?: true;
    /** Fields outside the natural key that the owning command keeps unique; the rolled-back preview cannot see an earlier row claim one. */
    unique?: readonly string[];
    /** Matches a record that already carries this row's business key: $1 the key value, $2 the row's contract_id or null. */
    existing?: string }>>>;
  parse(data: unknown): Command;
  run(tx: Queryable, data: unknown, actor: string): Promise<Readonly<Record<string, unknown>>>;
  refusal: new (...args: never[]) => Error;
}>;

function handle(tx: Queryable): DbHandle { return { query: (sql, values) => tx.query(sql, values), transaction: work => work(tx), end: async () => {} }; }
const seat = (operations: readonly string[]): Spec['commands'] => Object.fromEntries(operations.map(operation => [operation, { key: 'person_id' }]));
const software: Pick<Spec, 'scopeKey' | 'parse' | 'run' | 'refusal'> = { scopeKey: 'product_id', parse: parseSoftwareCommand, refusal: SoftwareRefusedError,
  // No adapters argument: the session binds the refusing NEEDS_LIVE_WIRE vendor fallback, never a provider. An API reclaim is queued (C71), never executed here.
  run: (tx, data, actor) => runSoftwareCommand(createSqlSoftwareSession(tx), data, actor) };
const SPECS: readonly Spec[] = [
  { ...software, type: 'Seat assignment for a team', commands: seat(['assign_seat', 'manual_seat_entry']) },
  { ...software, type: 'Seat reclaim after a restructure', commands: seat(['reclaim_seat']) },
  { type: 'Sponsored non-HR people', scopeKey: 'operation', parse: parseSponsoredCommand as (data: unknown) => Command, refusal: SponsoredRefusedError,
    commands: { register: { key: 'idempotency_key', creates: true, unique: ['company_email'] }, activate: { key: 'sponsored_person_id' },
      deactivate: { key: 'sponsored_person_id' }, manual_leaver: { key: 'sponsored_person_id' } },
    run: (tx, data, actor) => executeSponsoredCommand(createSponsoredPortalDb(handle(tx)), { kind: 'human', person_id: actor }, data) },
  { type: 'SKU and catalogue definitions', scopeKey: 'operation', parse: parseCatalogCommand, refusal: CatalogRefusedError,
    commands: { sku_retire: { key: 'sku_code' }, sku_version: { key: 'sku_code' }, sku_upgradeability: { key: 'sku_code' }, grade_rule: { key: 'grade_code' } },
    run: (tx, data, actor) => createCatalogPortal(handle(tx)).execute(data, actor) },
  // Orders and receipts belong to the PO intake bulk type; only D and E records enter here.
  { type: 'Vendor and contract records', scopeKey: 'operation', parse: parseProcurementCommand, refusal: ProcurementRefusedError,
    commands: { vendor_create: { key: 'legal_name', creates: true, existing: `SELECT 1 FROM itam.procurement_vendor_event e
        WHERE lower(btrim(e.legal_name))=lower(btrim($1)) AND $2::uuid IS NULL
        AND NOT EXISTS(SELECT 1 FROM itam.procurement_vendor_event n WHERE n.previous_event_id=e.event_id)` },
      vendor_amend: { key: 'vendor_id' }, vendor_transition: { key: 'vendor_id' },
      // A renewal period may keep its own contract's reference; any other contract holding it is a duplicate.
      contract_create: { key: 'reference', creates: true, unique: ['previous_period_id'], existing: `SELECT 1 FROM itam.procurement_contract_period
        WHERE lower(btrim(reference))=lower(btrim($1)) AND contract_id IS DISTINCT FROM $2::uuid` },
      contract_cancel_inside: { key: 'period_id' }, contract_cancel_outside: { key: 'period_id' } },
    run: (tx, data, actor) => createProcurementPortal(handle(tx)).execute(data, actor) },
];
export const BULK_LICENSING_TYPES: readonly BulkOperationType[] = SPECS.map(spec => spec.type);

export function bulkPopulationUndecided(type: BulkOperationType): string {
  return `NEEDS_DECISION: the eligible population for the maximum bulk share of '${type}' is undecided. `
    + 'docs/APPROVED-ACTION-AUTHORITY-2026-09-10.md defines the share only as changed assets over eligible assets in a declared site scope; '
    + 'no denominator is invented for seats, people, catalogue or vendor records. The batch can be previewed; it cannot be confirmed or executed.';
}

function declaration(spec: Spec, job: BulkJobRow): { scope: Scope; value: string } {
  let parsed: unknown;
  const shape = `${spec.type} scope is {"${spec.scopeKey}": ...}`;
  try { parsed = JSON.parse(job.declared_scope); } catch { throw new BulkNaturalKeyRefusedError(shape); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.keys(parsed).join(',') !== spec.scopeKey) throw new BulkNaturalKeyRefusedError(shape);
  const value = (parsed as Record<string, unknown>)[spec.scopeKey];
  if (typeof value !== 'string' || !value.trim() || value.length > 64 || /[\u0000-\u001f\u007f]/.test(value)) throw new BulkNaturalKeyRefusedError(shape);
  if (spec.scopeKey === 'operation' && !Object.hasOwn(spec.commands, value)) throw new BulkNaturalKeyRefusedError(`${spec.type} does not carry operation '${value}'`);
  const keys = [...new Set(Object.values(spec.scopeKey === 'operation' ? { only: spec.commands[value]! } : spec.commands).map(command => command.key))];
  if (keys.length !== 1 || job.natural_key_column !== keys[0]) throw new BulkNaturalKeyRefusedError(`${spec.type} natural key is ${keys.join(' or ')}`);
  return { scope: { [spec.scopeKey]: value }, value };
}
function commandFor(spec: Spec, context: BulkOperationContext, row: BulkInputRow): Command {
  const { value } = declaration(spec, context.job), command = spec.parse(row.data), shape = spec.commands[command.operation];
  if (!shape || (spec.scopeKey === 'operation' ? command.operation !== value : command.product_id !== value)
    || row.natural_key_value !== String(command[shape.key])) throw new BulkNaturalKeyRefusedError('Row does not match its declared scope and natural key');
  return command;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** The audit row the owning command cites, or null: an absent id is never turned into text. */
const auditId = (receipt: Readonly<Record<string, unknown>>): string | null =>
  typeof receipt.audit_event_id === 'string' && UUID.test(receipt.audit_event_id) ? receipt.audit_event_id : null;
const NO_AUDIT = 'The owning command returned no audit reference; bulk records no row it cannot cite';
export const PREVIEW_BASIS = 'Previewed alone against current records. A pool or limit shared with other rows is enforced at execution, which skips the excess.';
const SHOWN = ['state_code', 'reclaim_state_alias', 'outstanding_steps', 'seat_remaining', 'vendor_call_outcome', 'vendor_identifier_basis', 'pool', 'notice_action_code'];

function operation(spec: Spec, population?: BulkPopulationReader): BulkOperation {
  // One context object serves one stage loop, so values claimed by earlier rows of the same file key on it.
  const claimed = new WeakMap<BulkOperationContext, Set<string>>();
  return {
    async scope(context) {
      const { scope } = declaration(spec, context.job), policy = await readBlastRadiusBar(context.tx);
      const as_at = new Date((await context.tx.query('SELECT clock_timestamp() AS now')).rows[0].now);
      if (!population) return { count: 0, as_at, binding: null, undecided: bulkPopulationUndecided(spec.type) };
      const found = await population(context.tx, scope);
      return { count: found.count, as_at, binding: policy.status === 'published' ? { policy_version_id: policy.policy_version_id,
        scope_digest: createHash('sha256').update(JSON.stringify({ scope, members: found.members })).digest('hex') } : null };
    },
    async assertBar(context, changed, scope, dryRun) {
      const policy = await readBlastRadiusBar(context.tx);
      if (policy.status !== 'published') throw new BlastRadiusBarRefusedError(policy.reason);
      // Previews stay inspectable; confirm and execute pass the retained dry run and stop here.
      if (!population) { if (dryRun) throw new BlastRadiusBarRefusedError(bulkPopulationUndecided(spec.type)); return; }
      if (!Number.isInteger(scope) || scope < 0 || (changed > 0 && scope === 0)) throw new BlastRadiusBarRefusedError(`${spec.type} scope is unavailable`);
      if (dryRun && changed * 100 > policy.bar_percent * scope) await assertRetainedBulkApproval(context, dryRun, await this.scope(context));
    },
    async preview(context, row) {
      const rejected = (reason: string) => ({ natural_key_value: row.natural_key_value, outcome: 'rejected' as const, reason, before: null, after: null });
      let command: Command;
      try { command = commandFor(spec, context, row); } catch (error) {
        if (!(error instanceof spec.refusal || error instanceof BulkNaturalKeyRefusedError)) throw error;
        return rejected(error.message);
      }
      const shape = spec.commands[command.operation]!;
      const seen = claimed.get(context) ?? new Set<string>(); claimed.set(context, seen);
      if (shape.existing && !seen.has(`lock:${command.operation}`)) {
        // Serialises files minting the same kind of record, held to the end of the stage transaction.
        // ponytail: one lock per operation, because a lock per key would exhaust the shared lock table on a 10000-row file; shard by key hash if concurrent vendor files ever queue.
        await context.tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`bulk-natural-key:${command.operation}`]);
        seen.add(`lock:${command.operation}`);
      }
      const claims = (shape.unique ?? []).filter(name => command[name] != null).map(name => `${name}:${String(command[name])}`);
      if (claims.some(claim => seen.has(claim))) return rejected('Conflicts with an earlier row in this file');
      let receipt: Readonly<Record<string, unknown>> | null = null, refused: string | null = null;
      await context.tx.query('SAVEPOINT bulk_preview');
      try { receipt = await spec.run(context.tx, row.data, context.actor); } catch (error) {
        if (!(error instanceof spec.refusal)) throw error;
        refused = error.message;
      } finally { await context.tx.query('ROLLBACK TO SAVEPOINT bulk_preview; RELEASE SAVEPOINT bulk_preview'); }
      if (!receipt) return rejected(refused!);
      const audit = auditId(receipt);
      if (!audit) return rejected(NO_AUDIT);
      // The owning command replays a stored receipt; its audit row then survives the rollback.
      const replayed = (await context.tx.query('SELECT 1 FROM itam.audit_event WHERE event_id=$1::uuid', [audit])).rows.length === 1;
      // A replayed key is this file's own earlier write; any other holder of the business key is a duplicate.
      if (!replayed && shape.existing && (await context.tx.query(shape.existing, [row.natural_key_value, command.contract_id ?? null])).rows.length) return rejected(
        `A record with ${shape.key} '${row.natural_key_value}' already exists. Bulk never mints a second one under a new idempotency key; record a genuinely distinct one on the single-item screen.`);
      // Only a row that ends created, updated or unchanged holds its claim: a rejected row must not block a valid later one.
      claims.forEach(claim => seen.add(claim));
      const { idempotency_key: _key, ...requested } = command;
      return { natural_key_value: row.natural_key_value, outcome: replayed ? 'unchanged' : shape.creates ? 'created' : 'updated',
        reason: null, before: null, after: { requested, result: Object.fromEntries(SHOWN.filter(key => key in receipt!).map(key => [key, receipt![key]])),
          bulk_policy: await readBlastRadiusBar(context.tx), preview_basis: PREVIEW_BASIS, bulk_population: population ? 'server-derived' : bulkPopulationUndecided(spec.type) } };
    },
    async execute(context, row) {
      commandFor(spec, context, row);
      const audit = auditId(await spec.run(context.tx, row.data, context.actor));
      // Thrown inside the runner's row savepoint: the write unwinds and the job halts.
      if (!audit) throw new BulkNaturalKeyRefusedError(NO_AUDIT);
      return { movement_row_id: null, audit_row_id: audit };
    },
  };
}

/** The five command-backed bulk types. Production binds no population reader,
 * so confirm and execute refuse until that decision is recorded. */
export function createBulkLicensingOperations(population?: BulkPopulationReader): Readonly<Partial<Record<BulkOperationType, BulkOperation>>> {
  return Object.fromEntries(SPECS.map(spec => [spec.type, operation(spec, population)]));
}
