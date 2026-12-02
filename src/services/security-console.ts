// C-swarm security-console — Security's own surface over security-gate's bar and
// loss families. Movement authority stays with movement-log/custody-portal; this
// service never calls applyMovement and never changes custody state or custodian.
// Sources:
//   specs/001-itam-phase1/design/services/gates-and-truth.md §§ 1.1, 1.3, 1.7
//     (bar/loss family ownership, "does not own custody or any movement", the
//     attester/verifier separation, "loss_closed_unrecovered closes the
//     investigation, not the record — missing is never closeable").
//   .session/itam-operational-launch/swarm/results/astra-judgments.md N55
//     ("preserve observed custody; record loss separately" — no movement is
//     created merely because a loss was reported).
//   src/services/security-gate.ts (recordGateEvent, isBarred — the only writer
//     and reader this service is allowed to call for these two families).

import { createHash } from 'node:crypto';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { recordGateEvent, type BarState, type GateActor, type SecurityGateDb, type SecurityGateVocabulary } from './security-gate.js';

// rigor: small — root fixed recordGateEvent's classifier (no more
// isLossClosedUnrecovered/wipeGateFor coupling; see security-gate.ts's comment
// in the loss branch), so loss_close_unrecovered is re-exposed as a live
// operation. Closing the investigation is a terminal state for THIS console —
// it never clears readUnresolvedLoss's block on custody issue paths (that
// predicate only clears on actual observed physical recovery in
// custody-adapters.ts). "Missing is never closeable" (gates-and-truth §1.1) —
// closure records a decision, it does not un-lose the asset.
export const SECURITY_OPERATIONS = ['bar_place', 'bar_lift', 'loss_report', 'loss_investigate', 'loss_close_unrecovered'] as const;
export type SecurityOperation = typeof SECURITY_OPERATIONS[number];
type Common = Readonly<{ operation: SecurityOperation; idempotency_key: string; asset_id: string; observed_at: string; evidence_ref: string }>;
export type SecurityCommand = Common & (
  | Readonly<{ operation: 'bar_place'; reason_code: number }>
  | Readonly<{ operation: 'bar_lift' }>
  | Readonly<{ operation: 'loss_report'; circumstances: string }>
  | Readonly<{ operation: 'loss_investigate'; findings: string; external_reference: string | null }>
  | Readonly<{ operation: 'loss_close_unrecovered'; findings: string; external_reference: string | null }>
);
export type SecurityReceipt = Readonly<{ idempotency_key: string; asset_id: string; operation: SecurityOperation;
  gate_event_id: string; audit_event_id: string; bar_state_alias: string }>;
// 'closed' is this console's terminal loss state: the investigation is closed
// unrecovered but custody's readUnresolvedLoss still blocks reissue until an
// actual physical recovery movement is observed (kept distinct from
// 'investigated' per root feedback so the UI never implies closure = cleared).
// rigor: small — root feedback #4: an unmapped/unrecognized loss_event_kind
// code must fail closed (block every issue path), never default to 'none'.
// 'unmapped' is distinct from 'none' so a real, unresolved-but-unreadable loss
// record is never mistaken for "no loss reported".
export type SecurityLossState = 'none' | 'reported' | 'investigated' | 'closed' | 'unmapped';
export type SecurityAsset = Readonly<{ asset_id: string; serial_number: string | null; model: string | null;
  state_code: number; state_alias: string; data_bearing: boolean; custodian_person_id: string | null; custodian_location_id: string | null;
  custodian_name: string | null; location_name: string | null }>;
export type SecurityContext = SecurityAsset & Readonly<{ bar: BarState; loss_state: SecurityLossState;
  wipe_pending: boolean; allowed_operations: readonly SecurityOperation[] }>;
export type SecurityListQuery = Readonly<{ view: 'barred' | 'loss_open' | 'wipe_pending'; limit: number; after?: string }>;
export type SecurityTx = Readonly<{
  audit: AuditDb;
  // rigor: small — root feedback #2: operation-key lock BEFORE asset lock, same
  // order as custody-portal.ts (lockOperation then lockAsset), so a concurrent
  // request carrying the same idempotency key against a DIFFERENT asset cannot
  // race past findReceipt() and append twice.
  lockOperation(key: string): Promise<void>;
  lockAsset(id: string): Promise<void>;
  assertSecurityAccess(personId: string, readOnly?: boolean): Promise<boolean>;
  readAsset(id: string): Promise<SecurityAsset | null>;
  listAssetIds(query: SecurityListQuery): Promise<readonly string[]>;
  gate(): Promise<Readonly<{ db: SecurityGateDb; vocabulary: SecurityGateVocabulary }>>;
  barState(asset: SecurityAsset): Promise<BarState>;
  lossState(assetId: string): Promise<SecurityLossState>;
  /** gates-and-truth.md §1.2: return/retire state AND an incomplete wipe chain — not state alone. */
  wipePending(asset: SecurityAsset): Promise<boolean>;
  /** code_alias('bar_reason', ...): options for bar_place. Empty until root ratifies schema-proposal.sql's rows (S14 design). */
  listBarReasons(): Promise<readonly Readonly<{ code: number; alias: string }>[]>;
  now(): Promise<string>;
  findReceipt(key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: SecurityReceipt }>>;
  code(vocabulary: string, alias: string): Promise<number>;
}>;
export type SecurityConsoleDb = Readonly<{ transaction<T>(work: (tx: SecurityTx) => Promise<T>): Promise<T> }>;
export class SecurityRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409) { super(code); this.name = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMMON_KEYS = ['operation', 'idempotency_key', 'asset_id', 'observed_at', 'evidence_ref'];
// rigor: small
// rigor: small
const EXTRA_KEYS: Record<SecurityOperation, readonly string[]> = {
  bar_place: ['reason_code'], bar_lift: [], loss_report: ['circumstances'],
  loss_investigate: ['findings', 'external_reference'], loss_close_unrecovered: ['findings', 'external_reference'],
};
function invalid(): never { throw new SecurityRefusedError('SecurityInputRefusedError', 400); }
function uuid(value: unknown): string { if (typeof value !== 'string' || !UUID.test(value)) return invalid(); return value.toLowerCase(); }
function text(value: unknown, max = 2000): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) return invalid();
  return value.trim();
}
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new SecurityRefusedError('SecurityHumanActorRequired', 403);
  }
  return actor.person_id;
}
/** Exact operation shape: no caller-selected bar/loss state, event kind or actor. */
export function parseSecurityCommand(value: unknown): SecurityCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, operation = row.operation as SecurityOperation;
  if (!SECURITY_OPERATIONS.includes(operation)) return invalid();
  const keys = [...COMMON_KEYS, ...EXTRA_KEYS[operation]];
  if (Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))) return invalid();
  const result: Record<string, unknown> = { operation, idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id),
    evidence_ref: text(row.evidence_ref, 500) };
  if (typeof row.observed_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(row.observed_at)) return invalid();
  const date = new Date(row.observed_at);
  if (!Number.isFinite(date.getTime())) return invalid();
  result.observed_at = date.toISOString();
  for (const key of EXTRA_KEYS[operation]) {
    if (key === 'reason_code') { if (!Number.isSafeInteger(row[key]) || (row[key] as number) <= 0) return invalid(); result[key] = row[key]; }
    else if (key === 'external_reference') { result[key] = row[key] === null ? null : text(row[key], 200); }
    else result[key] = text(row[key]);
  }
  return result as SecurityCommand;
}
function operations(bar: BarState, loss: SecurityLossState): SecurityOperation[] {
  const allowed: SecurityOperation[] = [];
  allowed.push(bar.bar_state_alias === 'barred' ? 'bar_lift' : 'bar_place');
  // rigor: small — 'closed' and 'unmapped' have no further loss operation:
  // closure is terminal for this console; unmapped needs a vocabulary fix, not
  // a console action.
  if (loss === 'none') allowed.push('loss_report');
  else if (loss === 'reported') allowed.push('loss_investigate');
  else if (loss === 'investigated') allowed.push('loss_close_unrecovered');
  return allowed;
}
async function context(tx: SecurityTx, asset: SecurityAsset, canWrite: boolean): Promise<SecurityContext> {
  const [bar, loss, wipe_pending] = await Promise.all([tx.barState(asset), tx.lossState(asset.asset_id), tx.wipePending(asset)]);
  return { ...asset, bar, loss_state: loss, wipe_pending, allowed_operations: canWrite ? operations(bar, loss) : [] };
}
export async function readSecurityAsset(db: SecurityConsoleDb, actor: ActorRef, assetId: unknown): Promise<SecurityContext> {
  const person = human(actor), id = uuid(assetId);
  return db.transaction(async tx => {
    const canWrite = await tx.assertSecurityAccess(person, true);
    const asset = await tx.readAsset(id);
    if (!asset) throw new SecurityRefusedError('SecurityAssetNotFound', 404);
    return context(tx, asset, canWrite);
  });
}
// rigor: small
export async function listBarReasons(db: SecurityConsoleDb, actor: ActorRef): Promise<readonly Readonly<{ code: number; alias: string }>[]> {
  const person = human(actor);
  return db.transaction(async tx => { await tx.assertSecurityAccess(person, true); return tx.listBarReasons(); });
}
export async function listSecurityAssets(db: SecurityConsoleDb, actor: ActorRef, query: SecurityListQuery): Promise<Readonly<{
  rows: readonly SecurityContext[]; next_cursor: string | null;
}>> {
  const person = human(actor);
  if (!['barred', 'loss_open', 'wipe_pending'].includes(query.view) || !Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100) return invalid();
  if (query.after !== undefined) uuid(query.after);
  return db.transaction(async tx => {
    const canWrite = await tx.assertSecurityAccess(person, true);
    const ids = await tx.listAssetIds(query);
    const rows: SecurityContext[] = [];
    for (const id of ids.slice(0, query.limit)) {
      const asset = await tx.readAsset(id); if (asset) rows.push(await context(tx, asset, canWrite));
    }
    return { rows, next_cursor: ids.length > query.limit ? ids[query.limit - 1]! : null };
  });
}
export async function executeSecurityCommand(db: SecurityConsoleDb, actor: ActorRef, input: unknown): Promise<SecurityReceipt> {
  const person = human(actor), command = parseSecurityCommand(input);
  const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return db.transaction(async tx => {
    // rigor: small — root feedback #2: operation-key lock before asset lock.
    await tx.lockOperation(command.idempotency_key);
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      await tx.assertSecurityAccess(person);
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new SecurityRefusedError('SecurityIdempotencyConflict');
      return replay.receipt;
    }
    // Same portal-custody lock key custody-portal.ts uses (custody-adapters.ts
    // lockAsset), so a bar write and a concurrent custody safety() read/write
    // for the same asset serialize against each other. Different key = race.
    await tx.lockAsset(command.asset_id);
    await tx.assertSecurityAccess(person);
    const asset = await tx.readAsset(command.asset_id);
    if (!asset) throw new SecurityRefusedError('SecurityAssetNotFound', 404);
    const bar = await tx.barState(asset), loss = await tx.lossState(asset.asset_id);
    if (!operations(bar, loss).includes(command.operation)) throw new SecurityRefusedError('SecurityOperationNotAllowed');
    if (command.operation === 'bar_place') {
      const reasons = await tx.listBarReasons();
      if (!reasons.some(reason => reason.code === command.reason_code)) throw new SecurityRefusedError('SecurityBarReasonUnavailable', 422);
    }
    const gateActor: GateActor = { actor_kind_code: 10, actor_id: person };
    const { db: gateDb, vocabulary } = await tx.gate();
    const now = new Date(await tx.now());
    let gateEventId: string;
    switch (command.operation) {
      case 'bar_place':
        gateEventId = await recordGateEvent(gateDb, vocabulary, { family: 'bar', asset_id: asset.asset_id,
          event_kind_code: await tx.code('bar_event_kind', 'Bar placed'),
          reason_code: command.reason_code, actor: gateActor, event_at: new Date(command.observed_at), recorded_at: now });
        break;
      case 'bar_lift':
        gateEventId = await recordGateEvent(gateDb, vocabulary, { family: 'bar', asset_id: asset.asset_id,
          event_kind_code: await tx.code('bar_event_kind', 'Bar lifted'), reason_code: null, actor: gateActor,
          event_at: new Date(command.observed_at), recorded_at: now });
        break;
      case 'loss_report':
        gateEventId = await recordGateEvent(gateDb, vocabulary, { family: 'loss', asset_id: asset.asset_id,
          event_kind_code: await tx.code('loss_event_kind', 'Loss reported'), circumstances: command.circumstances,
          actor: gateActor, event_at: new Date(command.observed_at), recorded_at: now });
        break;
      case 'loss_investigate':
        gateEventId = await recordGateEvent(gateDb, vocabulary, { family: 'loss', asset_id: asset.asset_id,
          event_kind_code: await tx.code('loss_event_kind', 'Loss investigated'), findings: command.findings,
          external_reference: command.external_reference, actor: gateActor,
          event_at: new Date(command.observed_at), recorded_at: now });
        break;
      // rigor: small
      case 'loss_close_unrecovered':
        gateEventId = await recordGateEvent(gateDb, vocabulary, { family: 'loss', asset_id: asset.asset_id,
          event_kind_code: await tx.code('loss_event_kind', 'Loss closed unrecovered'), findings: command.findings,
          external_reference: command.external_reference, actor: gateActor,
          event_at: new Date(command.observed_at), recorded_at: now });
        break;
    }
    const finalBar = command.operation === 'bar_place' || command.operation === 'bar_lift' ? await tx.barState(asset) : bar;
    const after = { security_operation_key: command.idempotency_key, input_hash: hash, operation: command.operation,
      asset_id: asset.asset_id, gate_event_id: gateEventId, bar_state_alias: finalBar.bar_state_alias, evidence_ref: command.evidence_ref };
    const actionAlias = command.operation === 'bar_place' ? 'Bar placed' : command.operation === 'bar_lift' ? 'Bar lifted'
      : command.operation === 'loss_report' ? 'Loss reported' : command.operation === 'loss_investigate' ? 'Loss investigated'
      : 'Loss closed unrecovered'; // rigor: small
    const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: person }, await tx.code('action', actionAlias),
      30, asset.asset_id, { after }, undefined, command.observed_at, now);
    return { idempotency_key: command.idempotency_key, asset_id: asset.asset_id, operation: command.operation,
      gate_event_id: gateEventId, audit_event_id: auditId, bar_state_alias: finalBar.bar_state_alias };
  });
}
