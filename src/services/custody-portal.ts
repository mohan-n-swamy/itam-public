import { createHash } from 'node:crypto';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { applyMovement, type MovementDb } from './movement.js';
import { normaliseSerial } from './asset-registry.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';
import { recordGateEvent, type SecurityGateDb, type SecurityGateVocabulary } from './security-gate.js';

export const CUSTODY_OPERATIONS = ['transfer_dispatch', 'transfer_receive', 'loaner_pool_entry', 'loan_issue',
  'loan_return', 'asset_return', 'inspection_record', 'inspection_repair', 'repair_return', 'inspection_stock',
  'backup_confirm', 'wipe_attest', 'wipe_verify'] as const;
export type CustodyOperation = typeof CUSTODY_OPERATIONS[number];
type Common = Readonly<{ operation: CustodyOperation; idempotency_key: string; asset_id: string;
  expected_movement_id: string; observed_at: string; evidence_ref: string }>;
export type CustodyCommand = Common & (
  | Readonly<{ operation: 'transfer_dispatch'; source_location_id: string; destination_location_id: string; carrier: string; courier_reference: string }>
  | Readonly<{ operation: 'transfer_receive'; serial_number: string; physically_present: true }>
  | Readonly<{ operation: 'loaner_pool_entry'; ready_for_loan: true; recovered_machine: true }>
  | Readonly<{ operation: 'loan_issue'; borrower_person_id: string; loan_reason: string; basis_return_on: string;
      fault_report_id?: string; request_id?: string }>
  | Readonly<{ operation: 'loan_return' | 'asset_return' | 'repair_return'; location_id: string; serial_number?: string; physically_present?: true }>
  | Readonly<{ operation: 'inspection_repair'; inspection_grade: string; inspection_note: string; vendor_name: string; repair_reference: string }>
  | Readonly<{ operation: 'inspection_record'; inspection_grade: string; inspection_note: string }>
  | Readonly<{ operation: 'inspection_stock'; inspection_grade: string; inspection_note: string; ready_for_issue: true }>
  | Readonly<{ operation: 'backup_confirm'; backup_confirmed: true }>
  | Readonly<{ operation: 'wipe_attest'; method: string; wipe_completed: true }>
  | Readonly<{ operation: 'wipe_verify'; wipe_verified: true }>
);
export type CustodyReceipt = Readonly<{ idempotency_key: string; asset_id: string; operation: CustodyOperation;
  movement_id: string | null; audit_event_id: string; service_event_ids: readonly string[];
  gate_event_ids: readonly string[]; state_code: number; loaner_return_by: string | null }>;
export type CustodyTransfer = Readonly<{ dispatch_movement_id: string; source_location_id: string;
  destination_location_id: string; carrier: string; courier_reference: string; dispatched_at: string }>;
export type CustodyAsset = Readonly<{ asset_id: string; serial_number: string | null; model: string | null;
  state_code: number; state_alias: string; expected_movement_id: string; movement_at: string;
  movement_kind_code: number; custodian_person_id: string | null; custodian_location_id: string | null;
  custodian_name: string | null; location_name: string | null; person_issuable: boolean; data_bearing: boolean;
  loaner_return_by: string | null; returned_at: string | null; evidence_epoch_at: string;
  inspection_grade: string | null; transfer: CustodyTransfer | null }>;
export type CustodySafety = Readonly<{ blockers: readonly string[]; backup_confirmed: boolean;
  wipe_attested: boolean; wipe_verified: boolean }>;
/** Fault-loaner linkage: what a loan covers. A fault report (repair cover) or a hardware request (awaiting-new). The link lives in the
 * issue movement's custody_operation; basis_landed_at is derived on read and is never a deadline. */
export type LoanBasis = Readonly<{ kind: 'fault_report' | 'request'; id: string }>;
export type LoanLink = LoanBasis & Readonly<{ basis_landed_at: string | null; swap_back_due: boolean }>;
export type CustodyContext = CustodyAsset & CustodySafety & Readonly<{ allowed_operations: readonly CustodyOperation[]; loan_link?: LoanLink | null }>;
export type CustodyListQuery = Readonly<{ view: 'all' | 'transfers' | 'loaners' | 'returns'; limit: number; after?: string }>;
export type CustodyTx = Readonly<{
  movement: MovementDb; audit: AuditDb;
  lockOperation(id: string): Promise<void>;
  lockAsset(id: string): Promise<void>;
  assertAccess(personId: string, role: 'it' | 'security' | 'read'): Promise<readonly number[]>;
  findReceipt(key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: CustodyReceipt }>>;
  readAsset(id: string): Promise<CustodyAsset | null>;
  listAssetIds(query: CustodyListQuery): Promise<readonly string[]>;
  assertLocation(id: string): Promise<void>;
  assertBorrower(id: string, locationId: string | null): Promise<void>;
  /** Fault-loaner linkage: the basis exists and the borrower is its person (the reporter; the requester or reconciled beneficiary). */
  assertLoanBasis?(basis: LoanBasis, borrowerId: string): Promise<void>;
  /** Fault-loaner linkage: the basis of the loan an asset is out on now, and whether the covered machine has landed. Read-only. */
  readLoanLink?(asset: CustodyAsset): Promise<LoanLink | null>;
  safety(asset: CustodyAsset): Promise<CustodySafety>;
  code(vocabulary: string, alias: string): Promise<number>;
  gate(asset: CustodyAsset): Promise<Readonly<{ db: SecurityGateDb; vocabulary: SecurityGateVocabulary }>>;
  appendService(input: Readonly<{ asset_id: string; actor_id: string; event_type: string; event_at: string;
    evidence_ref: string; description: string; vendor_name: string | null }>): Promise<string>;
  now(): Promise<string>;
  // rigor: small — root feedback #6: loaner.maximum_days is the general cap,
  // distinct from substandard_cap_days/purchase_trigger_days (astra-judgments.md,
  // root integration update). Reads the policy effective at `decisionAt` via
  // root's readPublishedPolicy(tx, decisionAt) — never a hardcoded 14. Retains
  // version_id so the loan decision is traceable to the exact policy version
  // that set its return-by date (root feedback #6: "retain its version_id with
  // the actual loan decision").
  readLoanerMaximumDays(decisionAt: Date): Promise<Readonly<{ version_id: string; maximum_days: number }>>;
}>;
export type CustodyPortalDb = Readonly<{ transaction<T>(work: (tx: CustodyTx) => Promise<T>): Promise<T> }>;
export class CustodyRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409, readonly blockers: readonly string[] = []) { super(code); this.name = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMMON_KEYS = ['operation', 'idempotency_key', 'asset_id', 'expected_movement_id', 'observed_at', 'evidence_ref'];
const EXTRA_KEYS: Record<CustodyOperation, readonly string[]> = {
  transfer_dispatch: ['source_location_id', 'destination_location_id', 'carrier', 'courier_reference'],
  transfer_receive: ['serial_number', 'physically_present'], loaner_pool_entry: ['ready_for_loan', 'recovered_machine'],
  loan_issue: ['borrower_person_id', 'loan_reason', 'basis_return_on'], loan_return: ['location_id'], asset_return: ['location_id'], repair_return: ['location_id'],
  inspection_record: ['inspection_grade', 'inspection_note'],
  inspection_repair: ['inspection_grade', 'inspection_note', 'vendor_name', 'repair_reference'],
  inspection_stock: ['inspection_grade', 'inspection_note', 'ready_for_issue'],
  backup_confirm: ['backup_confirmed'], wipe_attest: ['method', 'wipe_completed'], wipe_verify: ['wipe_verified'],
};
function invalid(): never { throw new CustodyRefusedError('CustodyInputRefusedError', 400); }
function uuid(value: unknown): string { if (typeof value !== 'string' || !UUID.test(value)) return invalid(); return value.toLowerCase(); }
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) return invalid();
  return value.trim();
}
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new CustodyRefusedError('CustodyHumanActorRequired', 403);
  }
  return actor.person_id;
}
/** Exact operation shape: no caller-selected state, action, event, actor or return-by date. */
export function parseCustodyCommand(value: unknown): CustodyCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, operation = row.operation as CustodyOperation;
  if (!CUSTODY_OPERATIONS.includes(operation)) return invalid();
  const receiptKeys = ['loan_return', 'asset_return', 'repair_return'].includes(operation)
    && (Object.hasOwn(row, 'serial_number') || Object.hasOwn(row, 'physically_present')) ? ['serial_number', 'physically_present'] : [];
  // Fault-loaner linkage: a loan names at most one basis; both together is refused, never silently reduced to one.
  const basisKeys = operation === 'loan_issue' ? ['fault_report_id', 'request_id'].filter(key => Object.hasOwn(row, key)) : [];
  if (basisKeys.length > 1) return invalid();
  const extraKeys = [...EXTRA_KEYS[operation], ...receiptKeys, ...basisKeys];
  const keys = [...COMMON_KEYS, ...extraKeys];
  if (Object.keys(row).length !== keys.length || keys.some(key => !Object.hasOwn(row, key))) return invalid();
  const result: Record<string, unknown> = { operation, idempotency_key: uuid(row.idempotency_key), asset_id: uuid(row.asset_id),
    expected_movement_id: uuid(row.expected_movement_id), evidence_ref: text(row.evidence_ref) };
  if (typeof row.observed_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(row.observed_at)) return invalid();
  const date = new Date(row.observed_at);
  try { parseIndiaDate(row.observed_at.slice(0, 10)); } catch { return invalid(); }
  if (!Number.isFinite(date.getTime())) return invalid();
  result.observed_at = date.toISOString();
  for (const key of extraKeys) {
    if (['source_location_id', 'destination_location_id', 'location_id', 'fault_report_id', 'request_id'].includes(key)) result[key] = uuid(row[key]);
    else if (['physically_present', 'ready_for_loan', 'recovered_machine', 'ready_for_issue', 'backup_confirmed', 'wipe_completed', 'wipe_verified'].includes(key)) {
      if (row[key] !== true) return invalid(); result[key] = true;
    } else if (key === 'serial_number') {
      const serial = normaliseSerial(text(row[key], 100)); if (!serial) return invalid(); result[key] = serial;
    } else if (key === 'inspection_grade') {
      if (!['A', 'B', 'C'].includes(String(row[key]))) return invalid(); result[key] = row[key];
    } else if (key === 'basis_return_on') {
      const day = text(row[key], 10); try { parseIndiaDate(day); } catch { return invalid(); } result[key] = day;
    } else result[key] = text(row[key], key === 'inspection_note' ? 2000 : 500);
  }
  return result as CustodyCommand;
}
function operations(asset: CustodyAsset, roles: readonly number[]): CustodyOperation[] {
  const allowed: CustodyOperation[] = [];
  if (roles.includes(10)) {
    if ([110, 140].includes(asset.state_code)) allowed.push('transfer_dispatch');
    if (asset.state_code === 170 && asset.transfer) allowed.push('transfer_receive');
    if (asset.state_code === 110 && asset.person_issuable) allowed.push('loaner_pool_entry');
    if (asset.state_code === 140 && asset.person_issuable) allowed.push('loan_issue');
    if ([120, 130, 180].includes(asset.state_code)) allowed.push(asset.state_code === 120 && asset.movement_kind_code === 20 ? 'loan_return' : 'asset_return');
    if ([110, 190].includes(asset.state_code)) allowed.push('inspection_record', 'backup_confirm', 'wipe_attest');
    if (asset.state_code === 190) allowed.push('inspection_repair', 'inspection_stock');
    if (asset.state_code === 150) allowed.push('repair_return');
  }
  if (roles.includes(50) && [110, 190].includes(asset.state_code)) allowed.push('wipe_verify');
  return allowed;
}
async function context(tx: CustodyTx, asset: CustodyAsset, roles: readonly number[]): Promise<CustodyContext> {
  return { ...asset, ...await tx.safety(asset), allowed_operations: operations(asset, roles),
    loan_link: asset.state_code === 120 && asset.movement_kind_code === 20 && tx.readLoanLink ? await tx.readLoanLink(asset) : null };
}
export async function readCustodyAsset(db: CustodyPortalDb, actor: ActorRef, assetId: unknown): Promise<CustodyContext> {
  const person = human(actor), id = uuid(assetId);
  return db.transaction(async tx => {
    const roles = await tx.assertAccess(person, 'read'), asset = await tx.readAsset(id);
    if (!asset) throw new CustodyRefusedError('CustodyAssetNotFound', 404);
    return context(tx, asset, roles);
  });
}
export async function listCustodyAssets(db: CustodyPortalDb, actor: ActorRef, query: CustodyListQuery): Promise<Readonly<{
  rows: readonly CustodyContext[]; next_cursor: string | null;
}>> {
  const person = human(actor);
  if (!['all', 'transfers', 'loaners', 'returns'].includes(query.view) || !Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100) return invalid();
  if (query.after !== undefined) uuid(query.after);
  return db.transaction(async tx => {
    const roles = await tx.assertAccess(person, 'read'), ids = await tx.listAssetIds(query);
    const rows: CustodyContext[] = [];
    for (const id of ids.slice(0, query.limit)) {
      const asset = await tx.readAsset(id); if (asset) rows.push(await context(tx, asset, roles));
    }
    return { rows, next_cursor: ids.length > query.limit ? ids[query.limit - 1]! : null };
  });
}
// rigor: small — PRD open question 2, root-published loaner.maximum_days
// (default 14 per PRD416; see root-feedback.md #6). No hardcoded cap here:
// the caller reads the effective policy value and passes it in.
export function loanReturnBy(issuedAt: string, maximumDays: number, basisReturnOn?: string): string {
  const day = new Date(`${indiaDateFromInstant(issuedAt)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + maximumDays);
  const cap = day.toISOString().slice(0, 10);
  return basisReturnOn !== undefined && basisReturnOn < cap ? basisReturnOn : cap;
}
export async function executeCustodyCommand(db: CustodyPortalDb, actor: ActorRef, input: unknown): Promise<CustodyReceipt> {
  const person = human(actor), command = parseCustodyCommand(input);
  const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return db.transaction(async tx => {
    await tx.lockOperation(command.idempotency_key);
    const role = command.operation === 'wipe_verify' ? 'security' : 'it';
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      await tx.assertAccess(person, role);
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new CustodyRefusedError('CustodyIdempotencyConflict');
      return replay.receipt;
    }
    await tx.lockAsset(command.asset_id);
    const { asset, now } = await custodyPreflight(tx, person, command);
    let target = asset.state_code, action = 0, kind = 10, location = asset.custodian_location_id;
    let borrower: string | null = null, returnBy: string | null = null, policyVersionId: string | null = null; // rigor: small
    const serviceIds: string[] = [], gateIds: string[] = [];
    const ready = async () => {
      const safety = await tx.safety(asset);
      if (safety.blockers.length) throw new CustodyRefusedError('CustodyReadinessRefused', 422, safety.blockers);
    };
    switch (command.operation) {
      case 'transfer_dispatch': case 'transfer_receive': {
        const plan = await transferPlan(tx, command, asset);
        target = plan.state_code; location = plan.custodian_location_id; action = 30; break;
      }
      case 'loaner_pool_entry':
        await ready();
        if (asset.inspection_grade !== 'A') throw new CustodyRefusedError('LoanerGradeARequired', 422);
        if (asset.data_bearing && !(await tx.safety(asset)).wipe_attested) throw new CustodyRefusedError('WipeAttestationRequired', 422);
        action = await tx.code('action', 'loaner_pool_entry'); target = 140; break;
      case 'loan_issue':
        await ready(); await tx.assertBorrower(command.borrower_person_id, location);
        if (asset.inspection_grade !== 'A') throw new CustodyRefusedError('LoanerGradeARequired', 422);
        if (command.basis_return_on < indiaDateFromInstant(command.observed_at)) throw new CustodyRefusedError('LoanBasisDateRefused', 400);
        if (command.fault_report_id !== undefined || command.request_id !== undefined) {
          if (!tx.assertLoanBasis) throw new CustodyRefusedError('CustodyLoanBasisUnavailable', 503);
          await tx.assertLoanBasis(command.fault_report_id !== undefined ? { kind: 'fault_report', id: command.fault_report_id }
            : { kind: 'request', id: command.request_id! }, command.borrower_person_id);
        }
        borrower = command.borrower_person_id; location = null; target = 120; action = 10; kind = 20; { // rigor: small
        const policy = await tx.readLoanerMaximumDays(new Date(command.observed_at));
        policyVersionId = policy.version_id;
        returnBy = loanReturnBy(command.observed_at, policy.maximum_days, command.basis_return_on); } break;
      case 'loan_return': case 'asset_return': case 'repair_return':
        if (command.serial_number !== undefined && command.serial_number !== normaliseSerial(asset.serial_number ?? ''))
          throw new CustodyRefusedError('CustodyReceiptSerialConflict', 422);
        location = command.location_id; await tx.assertLocation(location); target = 190;
        action = command.operation === 'repair_return' ? 50 : 20;
        kind = command.operation === 'loan_return' ? 20 : 10;
        if (command.operation === 'repair_return') serviceIds.push(await tx.appendService({ asset_id: asset.asset_id,
          actor_id: person, event_type: 'repair_received', event_at: command.observed_at, evidence_ref: command.evidence_ref,
          description: 'Device physically received from repair for inspection', vendor_name: null }));
        break;
      case 'inspection_record': case 'inspection_repair': case 'inspection_stock': {
        if (command.operation === 'inspection_stock') await ready();
        if (command.operation === 'inspection_stock' && command.inspection_grade !== 'A') throw new CustodyRefusedError('StockGradeARequired', 422);
        serviceIds.push(await tx.appendService({ asset_id: asset.asset_id, actor_id: person,
          event_type: 'inspection_completed', event_at: command.observed_at, evidence_ref: command.evidence_ref,
          description: JSON.stringify({ grade: command.inspection_grade, observation: command.inspection_note,
            outcome: command.operation === 'inspection_stock' ? 'stock' : command.operation === 'inspection_repair' ? 'repair' : 'inspection' }), vendor_name: null }));
        if (command.operation === 'inspection_repair') {
          serviceIds.push(await tx.appendService({ asset_id: asset.asset_id, actor_id: person, event_type: 'repair_sent',
            event_at: command.observed_at, evidence_ref: command.repair_reference,
            description: command.inspection_note, vendor_name: command.vendor_name }));
          target = 150; action = 40;
        } else { target = command.operation === 'inspection_stock' ? 110 : asset.state_code; action = await tx.code('action', 'inspection_to_stock'); }
        break;
      }
      case 'backup_confirm': case 'wipe_attest': case 'wipe_verify': {
        const gateAlias = command.operation === 'backup_confirm' ? 'backup_confirmed' : command.operation === 'wipe_attest' ? 'wipe_attested' : 'wipe_verified';
        const gate = await tx.gate(asset);
        const prior = await gate.db.transaction(read => read.listWipeDisposalEvents(asset.asset_id));
        if (prior.some(event => event.event_at.getTime() > Date.parse(command.observed_at))) {
          throw new CustodyRefusedError('CustodyEvidenceTimeConflict');
        }
        if (command.operation === 'wipe_verify' && !(await tx.safety(asset)).wipe_attested) {
          throw new CustodyRefusedError('WipeAttestationRequired', 422);
        }
        gateIds.push(await recordGateEvent(gate.db, gate.vocabulary, { family: 'wipe_disposal', asset_id: asset.asset_id,
          event_kind_code: await tx.code('wipe_event_kind', gateAlias), actor: { actor_kind_code: 10, actor_id: person },
          event_at: new Date(command.observed_at), recorded_at: new Date(now),
          method: command.operation === 'wipe_attest' ? command.method : null }));
        action = await tx.code('action', 'custody_evidence_recorded'); break;
      }
    }
    let movementId: string | null = null;
    if (target !== asset.state_code) {
      if (location !== null) await tx.assertLocation(location);
      const moved = await applyMovement(tx.movement, { asset_id: asset.asset_id, from_state_code: asset.state_code,
        to_state_code: target, action_code: action, custodian_kind_code: borrower ? 10 : 20,
        custodian_person_id: borrower, custodian_location_id: location, actor_kind_code: 10, actor_id: person,
        origin_system_code: 10, movement_kind_code: kind, event_at: command.observed_at, loaner_return_by: returnBy,
        // rigor: small — root feedback #6: retain the exact policy version that
        // set this loan's return-by date on the decision itself.
        attribute_delta: { custody_operation: command, ...(policyVersionId ? { policy_version_id: policyVersionId } : {}) },
        external_id: `custody-operation:${command.idempotency_key}`, record_hash: hash });
      movementId = moved.movement_id;
    }
    const after = { custody_operation_key: command.idempotency_key, input_hash: hash, operation: command.operation,
      asset_id: asset.asset_id, movement_id: movementId, service_event_ids: serviceIds, gate_event_ids: gateIds,
      state_code: target, loaner_return_by: returnBy, evidence_ref: command.evidence_ref,
      ...('serial_number' in command && command.serial_number !== undefined ? { serial_number: command.serial_number, physically_present: command.physically_present } : {}),
      ...(command.operation === 'loan_issue' && command.fault_report_id !== undefined ? { fault_report_id: command.fault_report_id } : {}),
      ...(command.operation === 'loan_issue' && command.request_id !== undefined ? { request_id: command.request_id } : {}),
      ...(policyVersionId ? { policy_version_id: policyVersionId } : {}) };
    const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: person }, action, 30, asset.asset_id,
      { after }, undefined, command.observed_at, new Date(now));
    return { idempotency_key: command.idempotency_key, asset_id: asset.asset_id, operation: command.operation,
      movement_id: movementId, audit_event_id: auditId, service_event_ids: serviceIds, gate_event_ids: gateIds,
      state_code: target, loaner_return_by: returnBy };
  });
}

async function custodyPreflight(tx: CustodyTx, person: string, command: CustodyCommand) {
  const role = command.operation === 'wipe_verify' ? 'security' : 'it';
    const roles = await tx.assertAccess(person, role), asset = await tx.readAsset(command.asset_id);
    if (!asset) throw new CustodyRefusedError('CustodyAssetNotFound', 404);
    if (asset.expected_movement_id !== command.expected_movement_id) throw new CustodyRefusedError('CustodyVersionConflict');
    if (!operations(asset, roles).includes(command.operation)) throw new CustodyRefusedError('CustodyOperationNotAllowed');
    const now = await tx.now();
    if (Date.parse(command.observed_at) > Date.parse(now) || Date.parse(command.observed_at) < Date.parse(asset.movement_at)) {
      throw new CustodyRefusedError('CustodyObservationTimeRefused', 400);
    }
  return { asset, now };
}

type TransferCommand = Extract<CustodyCommand, { operation: 'transfer_dispatch' | 'transfer_receive' }>;
async function transferPlan(tx: CustodyTx, command: TransferCommand, asset: CustodyAsset) {
  if (command.operation === 'transfer_dispatch') {
    await tx.assertLocation(command.source_location_id); await tx.assertLocation(command.destination_location_id);
    if (command.source_location_id !== asset.custodian_location_id || command.source_location_id === command.destination_location_id) {
      throw new CustodyRefusedError('CustodyTransferLocationConflict');
    }
    return { state_code: 170, custodian_location_id: command.source_location_id };
  }
  if (!asset.transfer || normaliseSerial(asset.serial_number) !== command.serial_number) throw new CustodyRefusedError('CustodyReceiptSerialConflict');
  await tx.assertLocation(asset.transfer.destination_location_id);
  const safety = await tx.safety(asset);
  if (safety.blockers.length) throw new CustodyRefusedError('CustodyReadinessRefused', 422, safety.blockers);
  return { state_code: 110, custodian_location_id: asset.transfer.destination_location_id };
}

/** Read-only counterpart of the exact transfer gates above; never writes then rolls back. */
export async function previewCustodyTransfer(db: CustodyPortalDb, actor: ActorRef, input: unknown) {
  const person = human(actor), command = parseCustodyCommand(input);
  if (command.operation !== 'transfer_dispatch' && command.operation !== 'transfer_receive') throw new CustodyRefusedError('CustodyOperationNotAllowed');
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'it');
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new CustodyRefusedError('CustodyIdempotencyConflict');
      return { unchanged: true, before: replay.receipt, after: replay.receipt };
    }
    const { asset } = await custodyPreflight(tx, person, command);
    const after = await transferPlan(tx, command, asset);
    return { unchanged: false, before: { state_code: asset.state_code, custodian_location_id: asset.custodian_location_id,
      expected_movement_id: asset.expected_movement_id }, after: { ...after, custody_operation: command } };
  });
}
