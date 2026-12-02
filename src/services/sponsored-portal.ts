// sponsored-portal — the sponsored population of entity A: identity, sponsor,
// mandatory end date, and the manual leaver event the hrms spine cannot
// fire. The fifth-master-list sibling of the HR population people-read owns;
// nothing here relabels the employee directory.
//
// Sources:
//   specs/001-itam-phase1/SCREEN-LIST.md § Entity A row ("S28 both populations …
//     A: 10 Provisional → 20 Active ↔ 30 Inactive; 20 → 50 Archived on the
//     manual leaver event (sponsored only)") and § S28 row (sponsored
//     attributes: named accountable sponsor, mandatory end date, reachability,
//     cost centre, manual leaver event).
//   docs/FULL-PRODUCT-DELIVERY.md "Sponsored people" row.
//   specs/001-itam-phase1/design/services/identity-and-routing.md § 1.1 —
//     people-read "explicitly does not own" the sponsored population; the
//     sponsor is read live from people_employee, never cached.
//
// State codes 10/20/30/50 come from SCREEN-LIST, resolved through code_alias at
// runtime (E1); this module never hardcodes them. Expiry is a read-time
// derivation from end_date (E5: current state derived, never stored), and the
// "due" window of the S8 queue item is NEEDS_LIVE_WIRE — only 'passed' is
// computed, no invented lead time.

import { createHash, randomUUID } from 'node:crypto';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { parseIndiaDate } from '../shared/india-time.js';

export const SPONSORED_OPERATIONS = ['register', 'activate', 'deactivate', 'manual_leaver'] as const;
export type SponsoredOperation = typeof SPONSORED_OPERATIONS[number];
type Common = Readonly<{ operation: SponsoredOperation; idempotency_key: string; observed_at: string; evidence_ref: string }>;
export type SponsoredCommand = Common & (
  | Readonly<{ operation: 'register'; full_name: string; sponsor_person_id: string; end_date: string; company_email?: string; cost_centre?: string }>
  | Readonly<{ operation: 'activate' | 'deactivate' | 'manual_leaver'; sponsored_person_id: string; expected_event_id: string; reason?: string }>
);
export type SponsoredReceipt = Readonly<{ idempotency_key: string; sponsored_person_id: string; operation: SponsoredOperation;
  state_code: number; audit_event_id: string }>;
export type SponsoredPerson = Readonly<{
  sponsored_person_id: string; full_name: string; company_email: string | null; cost_centre: string | null;
  sponsor_person_id: string; sponsor_name: string | null; sponsor_status: string | null; sponsor_date_of_exit: string | null;
  end_date: string; state_code: number; state_alias: string | null; latest_event_id: string;
  expiry_status: 'passed' | 'future'; days_to_end: number; recorded_at: string;
}>;
export type SponsoredListQuery = Readonly<{ limit: number; after?: string; expiry?: 'passed' | 'future'; q?: string }>;
// rigor: small — glm-places lane slice (see rigor-lane.md). Astra
// root-feedback (new review) #1: readSponsored was a plain SELECT with no
// row lock; two writes on distinct idempotency keys against the same
// sponsored_person_id could both pass expected_event_id before either
// commits. lockSponsored is taken before the read on every state-changing
// operation, and access is re-checked after the wait.
export type SponsoredTx = Readonly<{
  lockOperation(key: string): Promise<void>;
  lockSponsored(id: string): Promise<void>;
  assertAccess(personId: string, mode: 'read' | 'write'): Promise<readonly number[]>;
  findReceipt(key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: SponsoredReceipt }>>;
  readPerson(id: string): Promise<Readonly<{ person_id: string; status: string; date_of_exit: string | null }> | null>;
  readSponsored(id: string): Promise<SponsoredPerson | null>;
  listSponsored(query: SponsoredListQuery): Promise<readonly SponsoredPerson[]>;
  emailInLiveUse(email: string): Promise<string | null>;
  insertSponsoredPerson(row: Readonly<{ sponsored_person_id: string; full_name: string; company_email: string | null;
    sponsor_person_id: string; cost_centre: string | null; end_date: string; state_code: number;
    registered_by: string; registered_at: Date }>): Promise<void>;
  appendStateEvent(row: Readonly<{ event_id: string; sponsored_person_id: string; event_kind: SponsoredOperation;
    from_state_code: number; to_state_code: number; reason: string | null; evidence_ref: string;
    actor_person_id: string; event_at: Date; recorded_at: Date }>): Promise<void>;
  projectState(id: string, state_code: number): Promise<void>;
  code(vocabulary: 'person_sponsored_state' | 'action' | 'entity_type', key: string): Promise<number>;
  audit: AuditDb;
  today(): Promise<string>;
  now(): Promise<string>;
}>;
export type SponsoredPortalDb = Readonly<{ transaction<T>(work: (tx: SponsoredTx) => Promise<T>): Promise<T> }>;
export class SponsoredRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409) { super(code); this.name = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,24}$/;
function invalid(): never { throw new SponsoredRefusedError('SponsoredInputRefusedError', 400); }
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
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new SponsoredRefusedError('SponsoredHumanActorRequired', 403);
  }
  return actor.person_id;
}
/** Exact operation shape: caller-selected state, actor, audit ids and event ids
 * are refused, never discarded. */
export function parseSponsoredCommand(value: unknown): SponsoredCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, operation = row.operation as SponsoredOperation;
  if (!SPONSORED_OPERATIONS.includes(operation)) return invalid();
  const required = ['operation', 'idempotency_key', 'observed_at', 'evidence_ref',
    ...(operation === 'register' ? ['full_name', 'sponsor_person_id', 'end_date'] : ['sponsored_person_id', 'expected_event_id'])];
  const optional = operation === 'register' ? ['company_email', 'cost_centre'] : ['reason'];
  // No unknown key survives and no required key is missing; optional keys may
  // be absent but never null.
  if (Object.keys(row).some(key => !required.includes(key) && !optional.includes(key))
    || required.some(key => !Object.hasOwn(row, key))
    || optional.some(key => Object.hasOwn(row, key) && row[key] === null)) return invalid();
  const result: Record<string, unknown> = { operation, idempotency_key: uuid(row.idempotency_key),
    observed_at: instant(row.observed_at), evidence_ref: text(row.evidence_ref, 200) };
  if (operation === 'register') {
    result.full_name = text(row.full_name, 200); result.sponsor_person_id = personId(row.sponsor_person_id);
    result.end_date = calendarDay(row.end_date);
    if (row.company_email !== undefined) {
      const email = text(row.company_email, 320).toLowerCase();
      if (!EMAIL.test(email)) return invalid();
      result.company_email = email;
    }
    if (row.cost_centre !== undefined) result.cost_centre = text(row.cost_centre, 64);
  } else {
    result.sponsored_person_id = uuid(row.sponsored_person_id); result.expected_event_id = uuid(row.expected_event_id);
    if (row.reason !== undefined) result.reason = text(row.reason, 2000);
  }
  return result as SponsoredCommand;
}
/** Read-time expiry derivation (E5): only 'passed' is computed — the S8
 * "end date due" lead time is NEEDS_LIVE_WIRE and is not invented here. */
export function sponsoredExpiry(end_date: string, today: string): Pick<SponsoredPerson, 'expiry_status' | 'days_to_end'> {
  const days = Math.floor((Date.parse(`${end_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return { expiry_status: days < 0 ? 'passed' : 'future', days_to_end: days };
}
export async function listSponsored(db: SponsoredPortalDb, actor: ActorRef, query: SponsoredListQuery): Promise<Readonly<{
  rows: readonly SponsoredPerson[]; today: string; next_after: string | null;
}>> {
  const person = human(actor);
  if (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100) return invalid();
  if (query.q !== undefined) text(query.q, 100);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const today = await tx.today();
    const rows = await tx.listSponsored(query);
    return { rows, today, next_after: rows.length > query.limit ? rows[query.limit - 1]!.sponsored_person_id : null };
  });
}
export async function readSponsored(db: SponsoredPortalDb, actor: ActorRef, id: unknown): Promise<SponsoredPerson> {
  const person = human(actor), sponsoredId = uuid(id);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const found = await tx.readSponsored(sponsoredId);
    if (!found) throw new SponsoredRefusedError('SponsoredNotFound', 404);
    return found;
  });
}
export async function executeSponsoredCommand(db: SponsoredPortalDb, actor: ActorRef, input: unknown): Promise<SponsoredReceipt> {
  const person = human(actor), command = parseSponsoredCommand(input);
  const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return db.transaction(async tx => {
    await tx.lockOperation(command.idempotency_key);
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      await tx.assertAccess(person, 'write');
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new SponsoredRefusedError('SponsoredIdempotencyConflict');
      return replay.receipt;
    }
    const roles = await tx.assertAccess(person, 'write');
    if (!roles.length) throw new SponsoredRefusedError('SponsoredAccessRefused', 403);
    const now = await tx.now(), today = await tx.today();
    const provisional = await tx.code('person_sponsored_state', 'provisional');
    const active = await tx.code('person_sponsored_state', 'active');
    const inactive = await tx.code('person_sponsored_state', 'inactive');
    const archived = await tx.code('person_sponsored_state', 'archived');
    let sponsoredId: string, fromState: number, toState: number, actionKey: string;
    if (command.operation === 'register') {
      // The sponsor is re-read live: an exited or missing sponsor cannot answer
      // for a new sponsored person (S28's "named accountable sponsor").
      const sponsor = await tx.readPerson(command.sponsor_person_id);
      if (!sponsor || sponsor.status !== 'active' || (sponsor.date_of_exit !== null && sponsor.date_of_exit < today)) {
        throw new SponsoredRefusedError('SponsorNotEligible', 422);
      }
      if (command.company_email !== undefined) {
        const holder = await tx.emailInLiveUse(command.company_email);
        if (holder !== null) throw new SponsoredRefusedError('SponsoredEmailInUse', 409);
      }
      sponsoredId = randomUUID(); fromState = 0; toState = provisional; actionKey = 'register';
      await tx.insertSponsoredPerson({ sponsored_person_id: sponsoredId, full_name: command.full_name,
        company_email: command.company_email ?? null, sponsor_person_id: command.sponsor_person_id,
        cost_centre: command.cost_centre ?? null, end_date: command.end_date, state_code: toState,
        registered_by: person, registered_at: new Date(now) });
    } else {
      sponsoredId = command.sponsored_person_id;
      // rigor: small — lane slice. Row lock before the read: two concurrent
      // writers under distinct idempotency keys must not both observe the
      // same latest_event_id and both pass the check below. Access is
      // re-checked after the lock wait — a revoke during the wait must
      // still be caught, same discipline as location-portal's lockLocation.
      await tx.lockSponsored(sponsoredId);
      const freshRoles = await tx.assertAccess(person, 'write');
      if (!freshRoles.length) throw new SponsoredRefusedError('SponsoredAccessRefused', 403);
      const found = await tx.readSponsored(sponsoredId);
      if (!found) throw new SponsoredRefusedError('SponsoredNotFound', 404);
      if (found.latest_event_id !== command.expected_event_id) throw new SponsoredRefusedError('SponsoredVersionConflict');
      fromState = found.state_code;
      // SCREEN-LIST § Entity A row, verbatim: "10 Provisional → 20 Active ↔
      // 30 Inactive; 20 → 50 Archived on the manual leaver event". Only 20 is
      // named as the leaver's source state — 30 → 50 is not a stated edge and
      // is refused rather than assumed (Astra root-feedback #2).
      if (command.operation === 'activate') {
        if (fromState !== provisional && fromState !== inactive) throw new SponsoredRefusedError('SponsoredStateRefused', 422);
        toState = active; actionKey = 'state';
      } else if (command.operation === 'deactivate') {
        if (fromState !== active) throw new SponsoredRefusedError('SponsoredStateRefused', 422);
        toState = inactive; actionKey = 'state';
      } else {
        if (fromState !== active) throw new SponsoredRefusedError('SponsoredStateRefused', 422);
        toState = archived; actionKey = 'leaver';
      }
      await tx.projectState(sponsoredId, toState);
    }
    const eventId = randomUUID();
    // register carries no reason; the other three may (manual_leaver's is the
    // recorded exit reason the S8 queue item asks for).
    const reason = command.operation === 'register' ? null : command.reason ?? null;
    await tx.appendStateEvent({ event_id: eventId, sponsored_person_id: sponsoredId, event_kind: command.operation,
      from_state_code: fromState, to_state_code: toState, reason, // rigor: small — lane slice
      evidence_ref: command.evidence_ref, actor_person_id: person, event_at: new Date(command.observed_at),
      recorded_at: new Date(now) });
    const after = { sponsored_operation_key: command.idempotency_key, input_hash: hash, operation: command.operation,
      sponsored_person_id: sponsoredId, state_code: toState, evidence_ref: command.evidence_ref };
    const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: person },
      await tx.code('action', actionKey === 'register' ? 'register_sponsored' : actionKey === 'state' ? 'sponsored_state' : 'sponsored_leaver'),
      await tx.code('entity_type', 'sponsored_person'), sponsoredId, { after }, undefined, command.observed_at, new Date(now));
    return { idempotency_key: command.idempotency_key, sponsored_person_id: sponsoredId,
      operation: command.operation, state_code: toState, audit_event_id: auditId };
  });
}
