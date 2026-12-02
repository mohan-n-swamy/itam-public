// C40: one immutable full snapshot is both the published policy and its dial history.
import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { recordAuditEvent } from './audit-log.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

export class PolicyRefusedError extends Error {
  constructor(name: string, readonly statusCode = 409) { super(name); this.name = name; }
}
type Value = number | string | boolean | readonly string[] | null;
type Dial = Readonly<{ key: string; label: string; owner_role: number; kind: 'integer' | 'percent' | 'boolean' | 'method' | 'unresolved' | 'string_list'; gates: string; max?: number }>;
// C71: the adapter's own INVALID_TOKEN_TARGETS ceiling. M67's guard carries the same literals. No identifier format is assumed.
export const POLICY_LIST_MAX = 100, POLICY_LIST_ITEM_MAX = 500;
export const GOOGLE_REVOCATION_CLIENT_IDS = 'software.google_revocation_client_ids';
// C68: a day count added to a date. The ceiling (100 years) is an arithmetic guard, not policy: past it JavaScript Date and PostgreSQL date/timestamptz
// addition overflow and every reader of the value fails. M60's guard carries the same literal.
export const POLICY_DAY_COUNT_MAX = 36_500;
export const POLICY_DIALS: readonly Dial[] = [
  { key: 'reminder.escalation_hours', label: 'Escalation cadence in hours', owner_role: 70, kind: 'integer', gates: 'Reminder escalation timing' },
  { key: 'people_feed.maximum_snapshot_age_seconds', label: 'hrms maximum snapshot age in seconds', owner_role: 70, kind: 'integer', gates: 'Software reclaim requires a published people-feed freshness limit' },
  { key: 'queue.width_threshold', label: 'Queue width threshold', owner_role: 70, kind: 'integer', gates: 'Queue width alert' },
  ...(['critical', 'high', 'medium'] as const).map(severity => ({ key: `queue.${severity}_hours`, label: `${severity} dwell hours`, owner_role: 70, kind: 'integer' as const, gates: 'Exception dwell alert' })),
  { key: 'loaner.maximum_days', label: 'General loan period in days', owner_role: 70, kind: 'integer', gates: 'Automatic loaner return date; extensions require approval' },
  { key: 'loaner.extension_minimum_days', label: 'Minimum additional loan extension days', owner_role: 70, kind: 'integer', gates: 'Requested and approved extension date must add at least this many days' },
  { key: 'loaner.substandard_cap_days', label: 'Substandard loaner cap in days', owner_role: 70, kind: 'integer', gates: 'Substandard loaner return date' },
  { key: 'loaner.purchase_trigger_days', label: 'Loaner purchase trigger in days', owner_role: 70, kind: 'integer', gates: 'Replacement purchase escalation' },
  { key: 'reconciliation.minimum_coverage_percent', label: 'Minimum reconciliation coverage percent', owner_role: 70, kind: 'percent', gates: 'Reconciliation accuracy publication and cycle closure' },
  { key: 'depreciation.method', label: 'Depreciation method', owner_role: 70, kind: 'method', gates: 'Prospective book value calculation' },
  { key: 'depreciation.end_user_life_years', label: 'End-user useful life in years', owner_role: 70, kind: 'integer', gates: 'Prospective end-user depreciation schedule' },
  { key: 'depreciation.infrastructure_life_years', label: 'Server and network useful life in years', owner_role: 70, kind: 'integer', gates: 'Prospective infrastructure depreciation schedule' },
  { key: 'depreciation.salvage_percent', label: 'Residual salvage percent', owner_role: 70, kind: 'percent', gates: 'Prospective depreciation floor' },
  { key: 'depreciation.partial_year_attribution', label: 'Partial-year attribution', owner_role: 70, kind: 'unresolved', gates: 'Finance methodology N38 must be stated and encoded before partial periods can be valued' },
  { key: 'tco.include_gst', label: 'Include GST in TCO', owner_role: 70, kind: 'unresolved', gates: 'Finance GST methodology N38 must be approved before TCO attribution' },
  { key: 'bulk.failure_threshold_percent', label: 'Maximum bulk share percent', owner_role: 70, kind: 'percent', gates: 'Maximum share of eligible assets changed per batch; larger batches require approval' },
  { key: 'exit_recovery.deadline_days', label: 'Exit recovery deadline in days after the HR exit date', owner_role: 70, kind: 'integer', max: POLICY_DAY_COUNT_MAX, gates: 'Exit recovery deadline and the pending-retrieval reminder; unset, no deadline is shown or chased' },
  { key: 'seat_reclaim.proposal_expiry_days', label: 'Seat reclaim proposal expiry in days', owner_role: 70, kind: 'integer', max: POLICY_DAY_COUNT_MAX, gates: 'Seat reclaim proposals on a verified exit; unset, no seat proposal is written' },
  { key: GOOGLE_REVOCATION_CLIENT_IDS, label: 'Google OAuth client IDs revoked on reclaim', owner_role: 70, kind: 'string_list', gates: 'Google seat reclaim revokes exactly these third-party OAuth grants; unset, no Google reclaim is queued or claimed' },
];
export type PolicyValues = Readonly<Record<string, Value>>;
export type PolicyVersion = Readonly<{ version_id: string; publication_number: number; previous_version_id: string | null;
  effective_on: string; effective_at: string; published_at: string; published_by: string; reason: string;
  values: PolicyValues; audit_event_id: string; idempotency_key: string }>;
type Publication = Readonly<{ operation: 'publish'; idempotency_key: string; expected_version_id: string | null;
  effective_on: string; changes: PolicyValues; reason: string }>;
type Revert = Readonly<{ operation: 'revert'; idempotency_key: string; expected_version_id: string;
  effective_on: string; source_version_id: string; keys: readonly string[]; reason: string }>;
export type PolicyCommand = Publication | Revert;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function refuse(name = 'PolicyInputRefused', status = 400): never { throw new PolicyRefusedError(name, status); }
function text(value: unknown, max = 2000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return refuse();
  return value.trim();
}
function uuid(value: unknown): string { const id = text(value, 36); if (!UUID.test(id)) return refuse(); return id.toLowerCase(); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return refuse(); return value as Record<string, unknown>;
}
function dial(key: string): Dial { const found = POLICY_DIALS.find(d => d.key === key); if (!found) return refuse('UnknownPolicyDial'); return found; }
function valueFor(key: string, value: unknown): Value {
  const definition = dial(key);
  if (value === null) return null;
  if (definition.kind === 'unresolved') return refuse('PolicyMethodologyUnavailable', 422);
  if (definition.kind === 'boolean' && typeof value === 'boolean') return value;
  if (definition.kind === 'method' && (value === 'SLM' || value === 'WDV')) return value;
  if (definition.kind === 'string_list') {
    if (!Array.isArray(value) || !value.length || value.length > POLICY_LIST_MAX || new Set(value).size !== value.length ||
      value.some(item => typeof item !== 'string' || !item || item !== item.trim() || item.length > POLICY_LIST_ITEM_MAX || /[\u0000-\u001f\u007f]/.test(item))) return refuse('PolicyDialValueRefused');
    return value as readonly string[];
  }
  if (typeof value === 'number' && Number.isSafeInteger(value) &&
    ((definition.kind === 'integer' && value > 0 && value <= (definition.max ?? 2147483647)) || (definition.kind === 'percent' && value >= 0 && value <= 100))) return value;
  return refuse('PolicyDialValueRefused');
}
export function parsePolicyCommand(input: unknown): PolicyCommand {
  const row = object(input), operation = row.operation;
  if (operation !== 'publish' && operation !== 'revert') return refuse();
  const fields = ['operation', 'idempotency_key', 'expected_version_id', 'effective_on', 'reason',
    ...(operation === 'publish' ? ['changes'] : ['source_version_id', 'keys'])];
  if (Object.keys(row).length !== fields.length || fields.some(key => !Object.hasOwn(row, key))) return refuse();
  const effective_on = text(row.effective_on, 10); try { parseIndiaDate(effective_on); } catch { return refuse(); }
  const common = { idempotency_key: uuid(row.idempotency_key), effective_on, reason: text(row.reason),
    expected_version_id: row.expected_version_id === null ? null : uuid(row.expected_version_id) };
  if (operation === 'revert') {
    if (!common.expected_version_id || !Array.isArray(row.keys) || !row.keys.length || row.keys.length > POLICY_DIALS.length) return refuse();
    const keys = row.keys.map(key => dial(text(key, 100)).key).sort();
    if (new Set(keys).size !== keys.length) return refuse();
    return { ...common, expected_version_id: common.expected_version_id, operation, source_version_id: uuid(row.source_version_id), keys };
  }
  const changed = object(row.changes), keys = Object.keys(changed).sort();
  if (!keys.length || keys.length > POLICY_DIALS.length) return refuse();
  const changes = Object.fromEntries(keys.map(key => [key, valueFor(key, changed[key])]));
  return { ...common, operation, changes };
}
async function roles(tx: Queryable, actor: string): Promise<number[]> {
  text(actor, 128);
  const result = await tx.query(`SELECT ARRAY(SELECT role_code FROM itam.auth_role_member r WHERE r.person_id=p.person_id AND r.revoked_at IS NULL) AS roles
    FROM itam.people_employee p WHERE p.person_id=$1 AND p.status='active'
    AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS(SELECT 1 FROM itam.sync_state s WHERE s.source='hrms.employee_master' AND s.status='ok'
      AND s.last_synced_at<=clock_timestamp() AND s.last_synced_at>=clock_timestamp()-interval '24 hours')`, [actor]);
  if (result.rows.length !== 1) return refuse('PolicyAccessRefused', 403);
  return result.rows[0]!.roles;
}
const columns = `version_id,publication_number::integer,previous_version_id,effective_on::text,effective_at,published_at,
  published_by,reason,dial_values AS values,audit_event_id,idempotency_key`;
function version(row: Record<string, any>): PolicyVersion {
  return { ...row, effective_at: new Date(row.effective_at).toISOString(), published_at: new Date(row.published_at).toISOString() } as PolicyVersion;
}
async function lock(tx: Queryable, shared: boolean): Promise<void> {
  // ponytail: one low-volume policy publication chain; split only if independent policy domains are introduced.
  await tx.query(`SELECT ${shared ? 'pg_advisory_xact_lock_shared' : 'pg_advisory_xact_lock'}(hashtextextended('itam-policy-publication',0))`);
}
/** Caller retains the shared lock through its decision/audit transaction. No fallback on an unset value. */
export async function readPublishedPolicy(tx: Queryable, decisionAt?: Date): Promise<PolicyVersion | null> {
  await lock(tx, true);
  const found = await tx.query(`SELECT ${columns} FROM itam.policy_publication WHERE effective_at<=COALESCE($1::timestamptz,statement_timestamp()) ORDER BY publication_number DESC LIMIT 1`, [decisionAt ?? null]);
  return found.rows.length ? version(found.rows[0]!) : null;
}
export async function readReconciliationCoveragePolicy(tx: Queryable, decisionAt?: Date): Promise<{ version_id: string; minimum_coverage_percent: number } | null> {
  const policy = await readPublishedPolicy(tx, decisionAt), floor = policy?.values['reconciliation.minimum_coverage_percent'];
  return policy && typeof floor === 'number' ? { version_id: policy.version_id, minimum_coverage_percent: floor } : null;
}
/** C71: null when the list is unpublished. The reader never invents, defaults or widens a client id. */
export async function readGoogleRevocationClientIds(tx: Queryable): Promise<{ version_id: string; client_ids: readonly string[] } | null> {
  const policy = await readPublishedPolicy(tx), list = policy?.values[GOOGLE_REVOCATION_CLIENT_IDS];
  return policy && Array.isArray(list) && list.length > 0 && list.every(item => typeof item === 'string') ? { version_id: policy.version_id, client_ids: list } : null;
}
export function policyDiff(before: PolicyValues, after: PolicyValues): Record<string, { before: Value; after: Value }> {
  // A list is compared by content and order; every other value is a scalar.
  return Object.fromEntries(POLICY_DIALS.filter(d => JSON.stringify(before[d.key] ?? null) !== JSON.stringify(after[d.key] ?? null))
    .map(d => [d.key, { before: before[d.key] ?? null, after: after[d.key] ?? null }]));
}
export function createPolicyPublication(db: DbHandle) {
  return {
    async read(actor: string) {
      return db.transaction(async tx => {
        const actorRoles = await roles(tx, actor), current = await readPublishedPolicy(tx);
        const headRow = (await tx.query(`SELECT ${columns} FROM itam.policy_publication ORDER BY publication_number DESC LIMIT 1`)).rows[0];
        return { current, head: headRow ? version(headRow) : null, dials: POLICY_DIALS.map(d => ({ ...d, can_edit: d.kind !== 'unresolved' && actorRoles.includes(d.owner_role) })) };
      });
    },
    async history(input: { before?: number; limit?: number }, actor: string) {
      if ((input.before !== undefined && (!Number.isSafeInteger(input.before) || input.before < 1)) ||
        (input.limit !== undefined && (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100))) return refuse();
      return db.transaction(async tx => {
        await roles(tx, actor);
        const limit = input.limit ?? 25;
        const found = (await tx.query(`SELECT ${columns} FROM itam.policy_publication WHERE ($1::bigint IS NULL OR publication_number<$1)
          ORDER BY publication_number DESC LIMIT $2`, [input.before ?? null, limit + 1])).rows;
        const rows = found.slice(0, limit), items = [];
        for (const row of rows) {
          const previous = row.previous_version_id ? (await tx.query('SELECT dial_values FROM itam.policy_publication WHERE version_id=$1', [row.previous_version_id])).rows[0]?.dial_values : {};
          items.push({ ...version(row), changes: policyDiff(previous ?? {}, row.values) });
        }
        return { items, next_cursor: found.length > limit ? rows.at(-1)!.publication_number : null };
      });
    },
    async execute(input: unknown, actor: string): Promise<PolicyVersion> {
      const command = parsePolicyCommand(input);
      return db.transaction(async tx => {
        await roles(tx, actor); await lock(tx, false);
        const actorRoles = await roles(tx, actor); // Recheck after a real concurrent publication wait.
        const replay = (await tx.query(`SELECT ${columns},request_payload=$2::jsonb AS exact FROM itam.policy_publication WHERE idempotency_key=$1`, [command.idempotency_key, JSON.stringify(command)])).rows[0];
        if (replay) {
          if (replay.published_by !== actor || replay.exact !== true) return refuse('PolicyIdempotencyConflict', 409);
          const previousValues = replay.previous_version_id ? (await tx.query('SELECT dial_values FROM itam.policy_publication WHERE version_id=$1', [replay.previous_version_id])).rows[0]?.dial_values : {};
          if (Object.keys(policyDiff(previousValues ?? {}, replay.values)).some(key => !actorRoles.includes(dial(key).owner_role))) return refuse('PolicyAccessRefused', 403);
          return version(Object.fromEntries(Object.entries(replay).filter(([key]) => key !== 'exact')));
        }
        const previous = (await tx.query(`SELECT ${columns} FROM itam.policy_publication ORDER BY publication_number DESC LIMIT 1`)).rows[0];
        if ((previous?.version_id ?? null) !== command.expected_version_id) return refuse('PolicyVersionConflict', 409);
        const before: PolicyValues = { ...Object.fromEntries(POLICY_DIALS.map(d => [d.key, null])), ...previous?.values };
        let changes: PolicyValues;
        if (command.operation === 'revert') {
          const source = (await tx.query('SELECT dial_values FROM itam.policy_publication WHERE version_id=$1', [command.source_version_id])).rows[0];
          if (!source) return refuse('PolicyVersionNotFound', 404);
          changes = Object.fromEntries(command.keys.map(key => [key, valueFor(key, source.dial_values[key])]));
        } else changes = command.changes;
        const after = { ...before, ...changes }, diff = policyDiff(before, after), keys = Object.keys(diff);
        if (!keys.length) return refuse('PolicyNoChange', 422);
        if (keys.some(key => !actorRoles.includes(dial(key).owner_role))) return refuse('PolicyAccessRefused', 403);
        const now = new Date((await tx.query('SELECT clock_timestamp() AS now')).rows[0]!.now).toISOString();
        const today = indiaDateFromInstant(now);
        if (command.effective_on < today) return refuse('PolicyBackdatingRefused', 422);
        const effectiveAt = command.effective_on === today ? now : new Date(`${command.effective_on}T00:00:00+05:30`).toISOString();
        if (previous && effectiveAt <= new Date(previous.effective_at).toISOString()) return refuse('PolicyEffectiveOrderRefused', 422);
        const id = randomUUID();
        const auditId = await recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, 400, 400, id,
          { before, after: { values: after, changes: diff, effective_on: command.effective_on, effective_at: effectiveAt,
            previous_version_id: previous?.version_id ?? null, reason: command.reason } }, undefined, now, new Date(now));
        const inserted = await tx.query(`INSERT INTO itam.policy_publication(version_id,previous_version_id,effective_on,effective_at,published_at,
          published_by,reason,dial_values,audit_event_id,idempotency_key,request_payload)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11::jsonb) RETURNING ${columns}`,
          [id, previous?.version_id ?? null, command.effective_on, effectiveAt, now, actor, command.reason,
            JSON.stringify(after), auditId, command.idempotency_key, JSON.stringify(command)]);
        return version(inserted.rows[0]!);
      });
    },
  };
}
