// provisional-person — the R24/R26 joiner who does not exist in the HR feed
// yet. Quarantine shape per M05: verbatim capture of the six typed S1 fields,
// never register truth, reconciled to hrms on EXACT employee id with a
// human confirming (PRD R24, prd.md:38). Confirmation authority: IT managers
// (access role 10) and the provisional row's exact named hiring manager
// (docs/PROVISIONAL-JOINER-CONFIRMATION-DECISION-2026-09-08.md, Mohan
// 2026-09-08). No name matching, no email columns, no personal-email capture
// (R26). Contract: .session/itam-operational-launch/deploy-next/r24-contract.md.
//
// Receipt discipline (kimi-r24-core-feedback.md §1-2): the original
// audit_event_id, exact submitted hrms id, confirmer, instant and
// idempotency key are stored on the row (schema sextet, M35/C46). An identical
// replay returns the STORED receipt after re-proving the actor's CURRENT
// eligibility and authority — a revoked or stale actor is refused even on
// replay. A changed employee id or actor under a stored key conflicts, and a
// key stored on a different provisional row conflicts rather than echoing.

import type { AuditDb, ActorRef } from './audit-log.js';
import { recordAuditEvent } from './audit-log.js';
import { indiaToday, parseIndiaDate } from '../shared/india-time.js';

// Root-authorized audit vocabulary pair (kimi-r24-core-feedback.md §4; C46).
export const AUDIT_ACTION_CONFIRM_PROVISIONAL = 500;
export const AUDIT_ENTITY_PROVISIONAL_PERSON = 500;
// Existing approved role vocabulary: access role 10 is the IT authorization
// (access-policy.ts ACCESS_ROLE.it); no IT-manager distinction is invented.
export const ACCESS_ROLE_IT = 10;

export type ProvisionalPersonRow = Readonly<{
  provisional_id: string;
  full_name: string;
  start_date: string; // DATE as YYYY-MM-DD
  role_text: string | null;
  level_text: string | null;
  location_text: string | null;
  hiring_manager_person_id: string;
  created_by_person_id: string;
  reconciled_person_id: string | null;
  confirmed_by_person_id: string | null;
  confirmed_at: Date | null;
  confirmation_key: string | null;
  confirmed_hrms_employee_id: string | null;
  confirm_audit_event_id: string | null;
  created_at: Date;
}>;

export type ProvisionalPersonInput = Readonly<{
  full_name: string;
  start_date: string; // YYYY-MM-DD
  role_text: string | null;
  level_text: string | null;
  location_text: string | null;
  hiring_manager_person_id: string;
}>;

export type ConfirmReconciliationInput = Readonly<{
  provisional_id: string;
  hrms_employee_id: string;
  idempotency_key: string;
  actor_person_id: string;
  now?: Date;
}>;

export type ReconciliationReceipt = Readonly<{
  provisional_id: string;
  reconciled_person_id: string;
  confirmed_by_person_id: string;
  confirmed_at: Date;
  audit_event_id: string;
  confirmed_hrms_employee_id: string;
  replayed: boolean;
}>;

export class ProvisionalNotFoundError extends Error { constructor(m: string) { super(m); this.name = 'ProvisionalNotFoundError'; } }
export class ProvisionalAccessError extends Error { constructor(m: string) { super(m); this.name = 'ProvisionalAccessError'; } }
export class ProvisionalConflictError extends Error { constructor(m: string) { super(m); this.name = 'ProvisionalConflictError'; } }
export class ProvisionalInputError extends Error { constructor(m: string) { super(m); this.name = 'ProvisionalInputError'; } }

export type ActorEligibility = Readonly<{
  person_id: string;
  roles: readonly number[];
}>;

export type ProvisionalTx = Readonly<{
  lockConfirmation(key: string): Promise<void>;
  lockProvisionalRow(provisional_id: string): Promise<ProvisionalPersonRow | null>;
  findByConfirmationKey(key: string): Promise<ProvisionalPersonRow | null>;
  /** Locking read of every confirmation party (core-feedback §8). Exact
   * hrms_employee_id match only, never a name match. */
  lockConfirmationParties(parties: Readonly<{
    actor_person_id: string; hrms_employee_id: string;
  }>): Promise<LockedConfirmationParties>;
  /** Unlocked eligibility read for read-only paths (queue, detail). NULL
   * unless the actor is currently eligible: active, no past India exit, feed fresh. */
  readEligibleActor(person_id: string): Promise<ActorEligibility | null>;
  applyConfirmation(row: Readonly<{
    provisional_id: string; reconciled_person_id: string; confirmed_by_person_id: string;
    confirmed_at: Date; confirmation_key: string; confirmed_hrms_employee_id: string;
    confirm_audit_event_id: string;
  }>): Promise<void>;
  listPending(scope: Readonly<{ it: boolean; person_id: string }>): Promise<readonly ProvisionalPersonRow[]>;
  insertProvisional(row: Readonly<{
    provisional_id: string; input: ProvisionalPersonInput; created_by_person_id: string; created_at: Date;
  }>): Promise<void>;
  audit: AuditDb;
}>;

export type EligibleEmployeeRow = Readonly<{
  person_id: string;
  status: string;
  date_of_exit: string | null; // YYYY-MM-DD
}>;

/** Result of the confirming transaction's single locked read of every
 * people_employee party (core-feedback §8): the actor row and every candidate
 * target row are locked FOR UPDATE in ascending person_id order, and the
 * actor's unrevoked role-grant rows are locked FOR UPDATE, so a concurrent
 * status change or IT grant revocation serializes with the confirmation
 * instead of racing a SELECT snapshot. Lock order is fixed (provisional row
 * first, then people rows sorted, then role rows) so actor==target and
 * cross-confirm pairs cannot deadlock. */
export type LockedConfirmationParties = Readonly<{
  actor: EligibleEmployeeRow | null;        // null when no such person row
  targets: readonly EligibleEmployeeRow[];  // every row with the exact hrms id
  actor_roles: readonly number[];           // unrevoked grants, read under row locks
  feed_fresh: boolean;                      // hrms.employee_master ok within 24h
}>;

export type ProvisionalDb = Readonly<{
  transaction<T>(fn: (tx: ProvisionalTx) => Promise<T>): Promise<T>;
}>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when the exit date is absent or not before the India calendar day. */
function exitNotPast(date_of_exit: string | null, indiaDay: string): boolean {
  return date_of_exit === null || date_of_exit >= indiaDay;
}

export function assertProvisionalInput(input: ProvisionalPersonInput): void {
  const text = (v: string | null, max: number) => v === null || (typeof v === 'string' && v.length <= max);
  if (typeof input.full_name !== 'string' || !input.full_name.trim() || input.full_name.length > 200) {
    throw new ProvisionalInputError('A provisional beneficiary needs a name of at most 200 characters');
  }
  try {
    // House calendar validation (core-feedback §11): parseIndiaDate owns the
    // YYYY-MM-DD shape AND the real-calendar round-trip (2026-02-31 refuses,
    // never a Date.parse rollover); its E4 refusal maps to our 422 input error.
    parseIndiaDate(input.start_date);
  } catch {
    throw new ProvisionalInputError('A provisional beneficiary needs a start date as YYYY-MM-DD');
  }
  if (!text(input.role_text, 200) || !text(input.level_text, 100) || !text(input.location_text, 200)) {
    throw new ProvisionalInputError('Beneficiary role, level and location stay within their text bounds');
  }
  if (typeof input.hiring_manager_person_id !== 'string' || !input.hiring_manager_person_id.trim()) {
    throw new ProvisionalInputError('A provisional beneficiary names its hiring manager');
  }
  const forbidden = Object.keys(input as Record<string, unknown>).filter(k =>
    !['full_name', 'start_date', 'role_text', 'level_text', 'location_text', 'hiring_manager_person_id'].includes(k));
  if (forbidden.length) {
    throw new ProvisionalInputError(`No personal email is captured (R26); unknown beneficiary fields: ${forbidden.join(', ')}`);
  }
}

/** True when the actor currently holds confirmation authority over this row:
 * IT role 10, or the exact named hiring manager (Mohan 2026-09-08). */
export function hasConfirmationAuthority(actor: ActorEligibility, row: ProvisionalPersonRow): boolean {
  return actor.roles.includes(ACCESS_ROLE_IT) || actor.person_id === row.hiring_manager_person_id;
}

/** Target linkability on the house India-day predicate (core-feedback §8/§11):
 * status active/pending and no exit before the India calendar day from
 * shared/india-time — identical day semantics to the actor posture, never a
 * UTC-midnight comparison. */
function employeeCurrentlyLinkable(employee: EligibleEmployeeRow, indiaDay: string): boolean {
  return ['active', 'pending'].includes(employee.status)
    && exitNotPast(employee.date_of_exit, indiaDay);
}

export async function confirmReconciliation(
  db: ProvisionalDb,
  input: ConfirmReconciliationInput,
): Promise<ReconciliationReceipt> {
  if (!UUID_RE.test(input.provisional_id)) throw new ProvisionalInputError('A valid provisional id is required');
  if (typeof input.hrms_employee_id !== 'string' || !input.hrms_employee_id.trim()
      || input.hrms_employee_id.length > 100) {
    throw new ProvisionalInputError('An exact hrms employee id is required; a name is never matched');
  }
  if (typeof input.idempotency_key !== 'string' || !input.idempotency_key.trim()
      || input.idempotency_key.length > 200) {
    throw new ProvisionalInputError('An idempotency key of at most 200 characters is required');
  }
  const hrms_employee_id = input.hrms_employee_id.trim();
  const idempotency_key = input.idempotency_key.trim();
  const now = input.now ?? new Date();

  return db.transaction(async (tx): Promise<ReconciliationReceipt> => {
    await tx.lockConfirmation(idempotency_key);
    const row = await tx.lockProvisionalRow(input.provisional_id);
    if (!row) throw new ProvisionalNotFoundError('The provisional person was not found');

    // Current authorization BEFORE any replay return (core-feedback §2/§8):
    // the actor's person row, every candidate target row and the actor's
    // role-grant rows are locked FOR UPDATE in one ordered read, so a revoked,
    // inactive or stale actor is refused even for an identical replay and a
    // concurrent revocation serializes with this transaction.
    const parties = await tx.lockConfirmationParties({
      actor_person_id: input.actor_person_id,
      hrms_employee_id,
    });
    const indiaDay = indiaToday(now);
    const actorRow = parties.actor;
    if (!actorRow || actorRow.status !== 'active'
        || !exitNotPast(actorRow.date_of_exit, indiaDay) || !parties.feed_fresh) {
      throw new ProvisionalAccessError('The confirming actor is not a current, active employee');
    }
    const actor: ActorEligibility = { person_id: actorRow.person_id, roles: parties.actor_roles };
    if (!hasConfirmationAuthority(actor, row)) {
      throw new ProvisionalAccessError('Only IT or this joiner\'s named hiring manager may confirm the HR match');
    }

    if (row.confirmation_key === idempotency_key) {
      // Identical-key replay returns the STORED receipt, never a fresh one.
      if (hrms_employee_id !== row.confirmed_hrms_employee_id
          || actor.person_id !== row.confirmed_by_person_id) {
        throw new ProvisionalConflictError('This confirmation key belongs to a different confirmation');
      }
      return {
        provisional_id: row.provisional_id,
        reconciled_person_id: row.reconciled_person_id!,
        confirmed_by_person_id: row.confirmed_by_person_id!,
        confirmed_at: row.confirmed_at!,
        audit_event_id: row.confirm_audit_event_id!,
        confirmed_hrms_employee_id: row.confirmed_hrms_employee_id!,
        replayed: true,
      };
    }
    if (row.reconciled_person_id !== null) {
      throw new ProvisionalConflictError('This provisional person is already reconciled');
    }
    const keyOwner = await tx.findByConfirmationKey(idempotency_key);
    if (keyOwner && keyOwner.provisional_id !== row.provisional_id) {
      throw new ProvisionalConflictError('This confirmation key belongs to a different provisional person');
    }

    const employees = parties.targets;
    if (employees.length === 0) {
      throw new ProvisionalNotFoundError('No HR record carries this exact hrms employee id');
    }
    if (employees.length > 1) {
      throw new ProvisionalConflictError('This hrms employee id matches more than one HR record; refusing an ambiguous link');
    }
    const employee = employees[0]!;
    if (!employeeCurrentlyLinkable(employee, indiaDay)) {
      throw new ProvisionalConflictError('The HR record is not a current or pending employee');
    }

    const auditActor: ActorRef = { kind: 'human', person_id: actor.person_id };
    const audit_event_id = await recordAuditEvent(
      tx.audit, auditActor, AUDIT_ACTION_CONFIRM_PROVISIONAL, AUDIT_ENTITY_PROVISIONAL_PERSON,
      row.provisional_id,
      { after: {
        provisional_id: row.provisional_id,
        reconciled_person_id: employee.person_id,
        confirmed_hrms_employee_id: hrms_employee_id,
        idempotency_key,
      } },
      undefined, now, now,
    );
    await tx.applyConfirmation({
      provisional_id: row.provisional_id,
      reconciled_person_id: employee.person_id,
      confirmed_by_person_id: actor.person_id,
      confirmed_at: now,
      confirmation_key: idempotency_key,
      confirmed_hrms_employee_id: hrms_employee_id,
      confirm_audit_event_id: audit_event_id,
    });
    return {
      provisional_id: row.provisional_id,
      reconciled_person_id: employee.person_id,
      confirmed_by_person_id: actor.person_id,
      confirmed_at: now,
      audit_event_id,
      confirmed_hrms_employee_id: hrms_employee_id,
      replayed: false,
    };
  });
}

/** S28 reconciliation queue. IT (role 10) sees every pending row; a named
 * hiring manager sees only rows naming them. A read grants no write authority
 * (r24-review §9). */
export async function listReconciliationQueue(
  db: ProvisionalDb,
  actor_person_id: string,
): Promise<readonly ProvisionalPersonRow[]> {
  return db.transaction(async (tx) => {
    const actor = await tx.readEligibleActor(actor_person_id);
    if (!actor) throw new ProvisionalAccessError('The reader is not a current, active employee');
    const it = actor.roles.includes(ACCESS_ROLE_IT) || actor.roles.includes(70);
    return tx.listPending({ it, person_id: actor.person_id });
  });
}

/** Coarse route-level authority gating lives in access-policy.ts (Sol's lane,
 * core-feedback §13) — this module deliberately exports no preview helper;
 * confirmReconciliation's post-lock re-proof is the only authorization check
 * the service owns. */

export async function getProvisionalPerson(
  db: ProvisionalDb,
  provisional_id: string,
): Promise<ProvisionalPersonRow | null> {
  if (!UUID_RE.test(provisional_id)) throw new ProvisionalInputError('A valid provisional id is required');
  return db.transaction(async (tx) => {
    const row = await tx.lockProvisionalRow(provisional_id);
    return row;
  });
}
