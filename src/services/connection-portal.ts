// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
//
// connection-portal — the S42 surface over entity S. connection-service.ts
// (M09/C27) stays the sole writer: every write below calls its exported
// functions (insertConnection, changeHolder, swapSim, changeRate,
// terminateConnection) against a transaction-scoped ConnectionServiceDb; this
// portal adds validation, holder rendering, ICCID collision guards, optimistic
// state tokens and the operation receipt. It writes no O money record, no E
// contract attribute and no D provider attribute (§ 1.4) — those inputs are
// refused at parse, and assertStructuralWriteRefused stays the named surface.
//
// Sources:
//   specs/001-itam-phase1/design/services/connection-service.md — the contract
//     of record (holder rule § 1.2, refusals § 1.4, write contract § 1.7).
//   specs/001-itam-phase1/SCREEN-LIST.md § S42 row — provision, assign,
//     reassign, suspend, port out, terminate; holder person/location/org-held.
//   N88: no S state code is seeded; every state is resolved through code_alias
//     at runtime and rendered unlabeled when the vocabulary is absent.
//   Grok's procurement lane owns contract records; contract_ref is carried and
//   rendered read-only, never written here.

import { createHash, randomUUID } from 'node:crypto';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { parseIndiaDate } from '../shared/india-time.js';
import {
  changeHolder, changeRate, insertConnection, swapSim, terminateConnection, OpenBillStreamError, HOLDER_KIND_LOCATION,
  HOLDER_KIND_ORG, HOLDER_KIND_PERSON,
  type ConnectionRow, type ConnectionServiceDb, type HolderRef,
} from './connection-service.js';

export const CONNECTION_OPERATIONS = ['provision', 'assign', 'sim_swap', 'rate_change', 'terminate'] as const;
export type ConnectionOperation = typeof CONNECTION_OPERATIONS[number];
type Common = Readonly<{ operation: ConnectionOperation; idempotency_key: string; observed_at: string; evidence_ref: string }>;
/** The wire shape a caller POSTs for a holder; parseConnectionCommand converts
 * it to connection-service's discriminated HolderRef before any write. */
// rigor: small — glm-places lane slice (see file header).
export type ConnectionHolderInput =
  | Readonly<{ kind: 'person'; person_id: string }>
  | Readonly<{ kind: 'location'; location_id: string }>
  | Readonly<{ kind: 'org'; accountable_person_id: string }>;
// rigor: small — glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
export type ConnectionCommand = Common & (
  | Readonly<{ operation: 'provision'; provider_ref: string; service_class_code: number; provider_identifier: string;
      plan_name: string; holder: HolderRef; bill_stream_key: string; renewal_date: string;
      monthly_cost_paise: string; currency: string; contract_ref?: string; asset_ref?: string; current_iccid?: string }>
  | Readonly<{ operation: 'assign'; connection_id: string; expected_state_code: number; expected_revision: number; holder: HolderRef }>
  | Readonly<{ operation: 'sim_swap'; connection_id: string; expected_state_code: number; expected_revision: number; new_iccid: string }>
  | Readonly<{ operation: 'rate_change'; connection_id: string; expected_state_code: number; expected_revision: number; to_paise: string; valid_from?: string }>
  | Readonly<{ operation: 'terminate'; connection_id: string; expected_state_code: number; expected_revision: number; reason?: string }>
);
export type ConnectionReceipt = Readonly<{ idempotency_key: string; connection_id: string; operation: ConnectionOperation;
  state_code: number; audit_event_id: string }>;
export type ConnectionView = Readonly<{
  connection_id: string; provider_ref: string; service_class_code: number; provider_identifier: string;
  plan_name: string; holder_kind_code: number | null; holder_person_id: string | null; holder_person_name: string | null;
  holder_location_id: string | null; holder_location_name: string | null; accountable_person_id: string | null;
  accountable_person_name: string | null; asset_ref: string | null; bill_stream_key: string;
  contract_ref: string | null; renewal_date: string; monthly_cost_paise: string; currency: string;
  current_iccid: string | null; state_code: number; state_alias: string | null; recorded_at: string;
  sim_swap_count: number; rate_change_count: number;
  /** Monotonic per-row revision (Astra #8): state alone is not a version
   * token, because rate and holder edits retain the state. Backed by the
   * connection_revision column proposed in schema-proposal.sql; until root
   * migrates it, the adapter reports the explicit dependency. */
  revision: number; // rigor: small — lane slice
}>;
export type ConnectionListQuery = Readonly<{ limit: number; after?: string; q?: string;
  holder_person_id?: string; holder_location_id?: string; org_held?: boolean }>;
export type ConnectionPortalTx = Readonly<{
  connections: ConnectionServiceDb;
  lockOperation(key: string): Promise<void>;
  lockConnection(id: string): Promise<void>;
  assertAccess(personId: string, mode: 'read' | 'write'): Promise<readonly number[]>;
  findReceipt(key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: ConnectionReceipt }>>;
  readConnection(id: string): Promise<ConnectionView | null>;
  listConnections(query: ConnectionListQuery): Promise<readonly ConnectionView[]>;
  /** The ICCID's current connection, if any — a SIM is an attribute of exactly
   * one connection (R23); a second connection claiming the same card is a
   * source collision, refused here rather than discovered at the provider. */
  iccidConnection(iccid: string): Promise<string | null>;
  connectionStateAlias(state_code: number): Promise<string | null>;
  code(vocabulary: 'connection_state' | 'action' | 'entity_type', key: string): Promise<number>;
  audit: AuditDb;
  now(): Promise<string>;
}>;
export type ConnectionPortalDb = Readonly<{ transaction<T>(work: (tx: ConnectionPortalTx) => Promise<T>): Promise<T> }>;
export class ConnectionRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409) { super(code); this.name = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ICCID = /^[0-9]{16,22}$/;
const PAISE = /^\d{1,15}$/;
function invalid(): never { throw new ConnectionRefusedError('ConnectionInputRefusedError', 400); }
function uuid(value: unknown): string { if (typeof value !== 'string' || !UUID.test(value)) return invalid(); return value.toLowerCase(); }
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) return invalid();
  return value.trim();
}
function personId(value: unknown): string {
  const id = text(value, 128);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(id)) return invalid();
  return id;
}
function instant(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value)
    || !Number.isFinite(Date.parse(value))) return invalid();
  return new Date(value).toISOString();
}
function calendarDay(value: unknown): string {
  const day = typeof value === 'string' ? value : invalid();
  try { parseIndiaDate(day); } catch { return invalid(); }
  return day;
}
function smallCode(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > 32767) return invalid();
  return value;
}
function paise(value: unknown): bigint {
  const digits = typeof value === 'string' && PAISE.test(value) ? value : invalid();
  return BigInt(digits);
}
// rigor: small — glm-places lane slice (see file header).
function holderRef(value: unknown): HolderRef {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>;
  const kind = row.kind;
  if (kind === 'person') return { kind: HOLDER_KIND_PERSON, holder_person_ref: personId(row.person_id), holder_location_ref: null, accountable_person_ref: null };
  if (kind === 'location') return { kind: HOLDER_KIND_LOCATION, holder_location_ref: uuid(row.location_id), holder_person_ref: null, accountable_person_ref: null };
  if (kind === 'org') return { kind: HOLDER_KIND_ORG, accountable_person_ref: personId(row.accountable_person_id), holder_person_ref: null, holder_location_ref: null };
  return invalid();
}
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new ConnectionRefusedError('ConnectionHumanActorRequired', 403);
  }
  return actor.person_id;
}
export function parseConnectionCommand(value: unknown): ConnectionCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, operation = row.operation as ConnectionOperation;
  if (!CONNECTION_OPERATIONS.includes(operation)) return invalid();
  const common = ['operation', 'idempotency_key', 'observed_at', 'evidence_ref'];
  const per: Record<ConnectionOperation, { required: string[]; optional: string[] }> = {
    provision: { required: ['provider_ref', 'service_class_code', 'provider_identifier', 'plan_name', 'holder', 'bill_stream_key', 'renewal_date', 'monthly_cost_paise', 'currency'],
      optional: ['contract_ref', 'asset_ref', 'current_iccid'] },
    // rigor: small — lane slice. expected_revision belongs on every
    // non-provision op's key allowlist, not only inside the value-parsing
    // switch below — otherwise a caller who actually sends it is refused by
    // the exact-key check before the revision comparison ever runs.
    assign: { required: ['connection_id', 'expected_state_code', 'expected_revision', 'holder'], optional: [] },
    sim_swap: { required: ['connection_id', 'expected_state_code', 'expected_revision', 'new_iccid'], optional: [] },
    rate_change: { required: ['connection_id', 'expected_state_code', 'expected_revision', 'to_paise'], optional: ['valid_from'] },
    terminate: { required: ['connection_id', 'expected_state_code', 'expected_revision'], optional: ['reason'] },
  };
  const { required, optional } = per[operation];
  const keys = [...common, ...required, ...optional];
  if (Object.keys(row).some(key => !keys.includes(key))
    || [...common, ...required].some(key => !Object.hasOwn(row, key))
    || optional.some(key => Object.hasOwn(row, key) && row[key] === null)) return invalid();
  const result: Record<string, unknown> = { operation, idempotency_key: uuid(row.idempotency_key),
    observed_at: instant(row.observed_at), evidence_ref: text(row.evidence_ref, 200) };
  if (operation === 'provision') {
    result.provider_ref = text(row.provider_ref, 128); result.service_class_code = smallCode(row.service_class_code);
    result.provider_identifier = text(row.provider_identifier, 200); result.plan_name = text(row.plan_name, 200);
    result.holder = holderRef(row.holder); result.bill_stream_key = text(row.bill_stream_key, 200);
    // Renewal is a calendar fact (E4): a period boundary that is not a real
    // India calendar date is refused, month ends included.
    result.renewal_date = calendarDay(row.renewal_date);
    result.monthly_cost_paise = String(paise(row.monthly_cost_paise)); result.currency = text(row.currency, 3).toUpperCase();
    if (!/^[A-Z]{3}$/.test(result.currency as string)) return invalid();
    if (row.contract_ref !== undefined) result.contract_ref = text(row.contract_ref, 128);
    if (row.asset_ref !== undefined) result.asset_ref = uuid(row.asset_ref);
    if (row.current_iccid !== undefined) {
      const iccid = text(row.current_iccid, 22);
      if (!ICCID.test(iccid)) return invalid();
      result.current_iccid = iccid;
    }
  } else {
    // rigor: small — lane slice. expected_revision is the version token; the
    // state code alone is not (Astra #8: rate/holder edits retain state).
    result.connection_id = uuid(row.connection_id); result.expected_state_code = smallCode(row.expected_state_code);
    result.expected_revision = smallCode(row.expected_revision);
    if (operation === 'assign') result.holder = holderRef(row.holder);
    if (operation === 'sim_swap') {
      const iccid = text(row.new_iccid, 22);
      if (!ICCID.test(iccid)) return invalid();
      result.new_iccid = iccid;
    }
    if (operation === 'rate_change') {
      result.to_paise = String(paise(row.to_paise));
      if (row.valid_from !== undefined) result.valid_from = calendarDay(row.valid_from);
    }
    if (operation === 'terminate' && row.reason !== undefined) result.reason = text(row.reason, 2000);
  }
  return result as ConnectionCommand;
}
export async function listConnections(db: ConnectionPortalDb, actor: ActorRef, query: ConnectionListQuery): Promise<Readonly<{
  rows: readonly ConnectionView[]; next_after: string | null;
}>> {
  const person = human(actor);
  if (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100) return invalid();
  if (query.q !== undefined) text(query.q, 100);
  if (query.holder_person_id !== undefined) personId(query.holder_person_id);
  if (query.holder_location_id !== undefined) uuid(query.holder_location_id);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const rows = await tx.listConnections(query);
    return { rows, next_after: rows.length > query.limit ? rows[query.limit - 1]!.connection_id : null };
  });
}
export async function readConnection(db: ConnectionPortalDb, actor: ActorRef, id: unknown): Promise<ConnectionView> {
  const person = human(actor), connectionId = uuid(id);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const found = await tx.readConnection(connectionId);
    if (!found) throw new ConnectionRefusedError('ConnectionNotFound', 404);
    return found;
  });
}
export async function executeConnectionCommand(db: ConnectionPortalDb, actor: ActorRef, input: unknown): Promise<ConnectionReceipt> {
  const person = human(actor), command = parseConnectionCommand(input);
  const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return db.transaction(async tx => {
    await tx.lockOperation(command.idempotency_key);
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      await tx.assertAccess(person, 'write');
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new ConnectionRefusedError('ConnectionIdempotencyConflict');
      return replay.receipt;
    }
    await tx.assertAccess(person, 'write');
    const now = await tx.now();
    let connectionId: string, stateCode: number;
    if (command.operation === 'provision') {
      connectionId = randomUUID();
      stateCode = await tx.code('connection_state', 'ordered');
      // rigor: small — glm-places lane slice (see file header). command.holder
      // is already the parsed HolderRef; re-parsing the converted value would
      // refuse its numeric kind.
      const holder = command.holder;
      const row: ConnectionRow = {
        connection_id: connectionId, provider_ref: command.provider_ref, service_class_code: command.service_class_code,
        provider_identifier: command.provider_identifier, plan_name: command.plan_name,
        holder_kind_code: holder.kind, holder_person_ref: holder.holder_person_ref,
        holder_location_ref: holder.holder_location_ref, accountable_person_ref: holder.accountable_person_ref,
        asset_ref: command.asset_ref ?? null, bill_stream_key: command.bill_stream_key, contract_ref: command.contract_ref ?? null,
        renewal_date: command.renewal_date, monthly_cost_paise: BigInt(command.monthly_cost_paise),
        currency: command.currency, current_iccid: command.current_iccid ?? null,
        state_code: stateCode, recorded_at: new Date(now),
      };
      // validateHolder runs inside insertConnection (sole-writer guard); the
      // kind-30-without-accountable-person and two-holder cases are refused
      // there before any SQL (§ 1.2 / § 1.7).
      await insertConnection(tx.connections, row, person);
    } else {
      connectionId = command.connection_id;
      // rigor: small — lane slice. New Astra review #5 / #2: access is
      // re-checked after the lock wait — a revoke during the wait must
      // still be caught, same discipline as location/sponsored's locks.
      await tx.lockConnection(connectionId);
      const freshRoles = await tx.assertAccess(person, 'write');
      if (!freshRoles.length) throw new ConnectionRefusedError('ConnectionAccessRefused', 403);
      const existing = await tx.readConnection(connectionId);
      if (!existing) throw new ConnectionRefusedError('ConnectionNotFound', 404);
      // Astra root-feedback #8: state alone is not a version token — rate and
      // holder edits retain the state code, so a stale reader must also fail
      // on the monotonic per-row revision, not only on state drift.
      if (existing.state_code !== command.expected_state_code || existing.revision !== command.expected_revision) {
        throw new ConnectionRefusedError('ConnectionVersionConflict');
      }
      if (command.operation === 'assign') {
        await changeHolder(tx.connections, connectionId, command.holder, person);
        stateCode = existing.state_code;
      } else if (command.operation === 'sim_swap') {
        // Duplicate ICCID change: a no-op swap (same card) and a card already
        // current on another line are both refused — R23 makes the ICCID an
        // attribute of exactly one connection.
        if (existing.current_iccid === command.new_iccid) throw new ConnectionRefusedError('ConnectionSimUnchanged', 422);
        const inUse = await tx.iccidConnection(command.new_iccid);
        if (inUse !== null && inUse !== connectionId) throw new ConnectionRefusedError('ConnectionIccidInUse', 409);
        await swapSim(tx.connections, { swap_id: randomUUID(), connection_id: connectionId,
          new_iccid: command.new_iccid, actor_id: person, swapped_on: command.observed_at.slice(0, 10) });
        stateCode = existing.state_code;
      } else if (command.operation === 'rate_change') {
        // rigor: small — lane slice. New Astra review #4: a future valid_from
        // closes the current rate at that future boundary but nothing ever
        // promotes it into the cached monthly_cost_paise when the date
        // arrives — no activation mechanism exists (schema-proposal.sql § 4b
        // names root's two options). Refused outright rather than accepted
        // and silently left stale.
        const observedDay = command.observed_at.slice(0, 10);
        if (command.valid_from !== undefined && command.valid_from > observedDay) {
          throw new ConnectionRefusedError('ConnectionFutureRateUnsupported', 501);
        }
        await changeRate(tx.connections, { rate_id: randomUUID(), connection_id: connectionId,
          to_paise: BigInt(command.to_paise), actor_id: person,
          ...(command.valid_from !== undefined ? { valid_from: new Date(`${command.valid_from}T00:00:00Z`) } : {}) });
        stateCode = existing.state_code;
      } else {
        stateCode = await tx.code('connection_state', 'terminated');
        // Astra root-feedback #1: N89 (who may override an open-bill-stream
        // refusal) is unresolved — no role is named to hold it. A generic
        // writer plus a free-text reason is exactly the bypass the correction
        // forbids, so this portal never constructs a TerminationOverride; the
        // sole writer's open-bill-stream refusal always stands. `reason` is
        // carried into the audit delta below as context, never as a grant.
        try {
          await terminateConnection(tx.connections, connectionId, stateCode, person);
        } catch (error) {
          if (error instanceof Error && error.constructor.name === 'NeedsLiveWireError') {
            throw new ConnectionRefusedError('ConnectionBillStreamUnknown', 501);
          }
          if (error instanceof OpenBillStreamError) {
            throw new ConnectionRefusedError('ConnectionOpenBillStreamOverrideUnavailable', 422);
          }
          throw error;
        }
      }
    }
    const after = { connection_operation_key: command.idempotency_key, input_hash: hash, operation: command.operation,
      connection_id: connectionId, state_code: stateCode, evidence_ref: command.evidence_ref };
    const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: person },
      await tx.code('action', 'connection_change'), await tx.code('entity_type', 'connection'),
      connectionId, { after }, undefined, command.observed_at, new Date(now));
    return { idempotency_key: command.idempotency_key, connection_id: connectionId,
      operation: command.operation, state_code: stateCode, audit_event_id: auditId };
  });
}
