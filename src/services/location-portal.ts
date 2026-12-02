// location-portal — accountable-owner changes and governance lifecycle for
// entity C (locations), with upstream provenance. Kimi's estate lane owns the
// broad read views (stock, detail); this portal owns the writes S30 names and
// the DTO seam is shared through integration.md.
//
// Sources:
//   specs/001-itam-phase1/SCREEN-LIST.md § Entity C row and § S30 row:
//     "the named accountable person for location-issued assets; Inactive entry
//     and exit; closure with its precondition gate"; states 10/20/30/50.
//   R7 (prd revisions, carried by identity-and-routing.md): locations come
//     from the ServiceHub master sheet + the facilities register, and "the sheet is
//     watched"; where the two disagree that is an exception queue item, never
//     a silent merge — provenance is therefore mandatory on every write here.
//   docs/FULL-PRODUCT-DELIVERY.md "Locations and cities" row ("Estate reads;
//     writes pending") — these are those writes.
//
// No destructive merge exists in this portal: S32 owns duplicate-site merges,
// and mergeLocation is an explicit refusal, not a missing feature.

import { createHash, randomUUID } from 'node:crypto';
import { recordAuditEvent, type ActorRef, type AuditDb } from './audit-log.js';
import { parseIndiaDate } from '../shared/india-time.js';

export const LOCATION_OPERATIONS = ['set_accountable_owner', 'activate', 'deactivate', 'close'] as const;
export type LocationOperation = typeof LOCATION_OPERATIONS[number];
export const PROVENANCE_SOURCES = ['occ_master_sheet', 'facilities_register', 'it_observation'] as const;
export type ProvenanceSource = typeof PROVENANCE_SOURCES[number];
type Common = Readonly<{ operation: LocationOperation; idempotency_key: string; observed_at: string;
  evidence_ref: string; provenance: Readonly<{ source: ProvenanceSource; reference: string }> }>;
// rigor: small — lane slice. expected_event_id is this portal's ServiceHub token
// (Astra root-feedback #5's "source predecessor validation") — every write
// names the governance event it read before writing, mirroring
// sponsored-portal's expected_event_id; null means "no event yet" (a fresh
// M24 row this lane's governance table has never written to).
export type LocationCommand = Common & (
  | Readonly<{ operation: 'set_accountable_owner'; location_id: string; accountable_person_id: string; expected_event_id: string | null }>
  | Readonly<{ operation: 'activate' | 'deactivate' | 'close'; location_id: string; expected_event_id: string | null; reason?: string }>
);
export type LocationReceipt = Readonly<{ idempotency_key: string; location_id: string; operation: LocationOperation;
  audit_event_id: string }>;
export type LocationGovernance = Readonly<{
  location_id: string; name: string; city: string; active: boolean;
  accountable_person_id: string | null; accountable_person_name: string | null;
  lifecycle_state_code: number | null; lifecycle_state_alias: string | null;
  lifecycle_since: string | null; latest_event_id: string | null;
  active_hold_assets: readonly string[];
}>;
export type LocationGovernanceListQuery = Readonly<{ limit: number; after?: string; q?: string }>;
// rigor: small — glm-places lane slice (see rigor-lane.md).
export type LocationTx = Readonly<{
  lockOperation(key: string): Promise<void>;
  /** Astra root-feedback #6: closure must serialize against a concurrent
   * custody arrival at the same location, and access must be re-checked
   * after this lock wait (a revoke during the wait must still be caught). */
  lockLocation(locationId: string): Promise<void>;
  assertAccess(personId: string, mode: 'read' | 'write'): Promise<readonly number[]>;
  findReceipt(key: string): Promise<null | Readonly<{ actor_id: string; input_hash: string; receipt: LocationReceipt }>>;
  readPerson(id: string): Promise<Readonly<{ person_id: string; status: string; date_of_exit: string | null }> | null>;
  readGovernance(locationId: string): Promise<LocationGovernance | null>;
  listGovernance(query: LocationGovernanceListQuery): Promise<readonly LocationGovernance[]>;
  // rigor: small — lane slice.
  appendGovernanceEvent(row: Readonly<{ event_id: string; location_id: string; event_kind: LocationOperation;
    from_value: string | null; to_value: string; provenance_source: ProvenanceSource; provenance_ref: string;
    evidence_ref: string; actor_person_id: string; event_at: Date; recorded_at: Date }>): Promise<void>;
  /** New Astra review (current source) #2: asset_location.active never
   * moved with the governance state. Optional so an adapter without
   * schema-proposal.sql § 2's set_location_active function applied (this
   * lane's own adapter, before root assembles it) can report the exact
   * gap rather than fail the whole write; once wired, this is called in
   * the same transaction as the governance event, never a separate write. */
  projectLocationActive?(locationId: string, active: boolean, actorPersonId: string): Promise<void>;
  code(vocabulary: 'location_state' | 'action' | 'entity_type', key: string): Promise<number>;
  audit: AuditDb;
  today(): Promise<string>;
  now(): Promise<string>;
}>;
export type LocationPortalDb = Readonly<{ transaction<T>(work: (tx: LocationTx) => Promise<T>): Promise<T> }>;
export class LocationRefusedError extends Error {
  constructor(code: string, readonly statusCode = 409, readonly blockers: readonly string[] = []) { super(code); this.name = code; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function invalid(): never { throw new LocationRefusedError('LocationInputRefusedError', 400); }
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
function human(actor: ActorRef): string {
  if (actor?.kind !== 'human' || typeof actor.person_id !== 'string' || !actor.person_id.trim()) {
    throw new LocationRefusedError('LocationHumanActorRequired', 403);
  }
  return actor.person_id;
}
// rigor: small — glm-places lane slice (see rigor-lane.md). Astra
// root-feedback #5: provenance.source is not a caller-selectable enum. A
// human writing through this HTTP portal is, by construction, an IT
// observation — 'occ_master_sheet' and 'facilities_register' are the two
// watched-import sources (R7), which write through their own ingestion path,
// never through a person's POST body claiming that authority.
const HUMAN_PROVENANCE_SOURCE: ProvenanceSource = 'it_observation';
export function parseLocationCommand(value: unknown): LocationCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, operation = row.operation as LocationOperation;
  if (!LOCATION_OPERATIONS.includes(operation)) return invalid();
  const provenanceRaw = row.provenance;
  if (!provenanceRaw || typeof provenanceRaw !== 'object' || Array.isArray(provenanceRaw)) return invalid();
  const p = provenanceRaw as Record<string, unknown>;
  // The source is never read from the caller; only the reference (a ticket,
  // request or observation note) travels from the request body.
  if (Object.hasOwn(p, 'source')) return invalid();
  const provenance = { source: HUMAN_PROVENANCE_SOURCE, reference: text(p.reference, 200) };
  // rigor: small — lane slice. expected_event_id is required on every
  // operation (the ServiceHub token), and unlike required text fields it is
  // explicitly nullable (a fresh location with no prior governance event).
  const required = ['operation', 'idempotency_key', 'observed_at', 'evidence_ref', 'provenance', 'location_id', 'expected_event_id',
    ...(operation === 'set_accountable_owner' ? ['accountable_person_id'] : [])];
  const optional = operation === 'set_accountable_owner' ? [] : ['reason'];
  if (Object.keys(row).some(key => !required.includes(key) && !optional.includes(key))
    || required.some(key => !Object.hasOwn(row, key))
    || optional.some(key => Object.hasOwn(row, key) && row[key] === null)) return invalid();
  const result: Record<string, unknown> = { operation, idempotency_key: uuid(row.idempotency_key),
    observed_at: instant(row.observed_at), evidence_ref: text(row.evidence_ref, 200), provenance,
    location_id: uuid(row.location_id), expected_event_id: row.expected_event_id === null ? null : uuid(row.expected_event_id) };
  if (operation === 'set_accountable_owner') result.accountable_person_id = personId(row.accountable_person_id);
  else if (row.reason !== undefined) result.reason = text(row.reason, 2000);
  return result as LocationCommand;
}
export async function listLocationGovernance(db: LocationPortalDb, actor: ActorRef, query: LocationGovernanceListQuery): Promise<Readonly<{
  rows: readonly LocationGovernance[]; next_after: string | null;
}>> {
  const person = human(actor);
  if (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 100) return invalid();
  if (query.q !== undefined) text(query.q, 100);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const rows = await tx.listGovernance(query);
    return { rows, next_after: rows.length > query.limit ? rows[query.limit - 1]!.location_id : null };
  });
}
export async function readLocationGovernance(db: LocationPortalDb, actor: ActorRef, id: unknown): Promise<LocationGovernance> {
  const person = human(actor), locationId = uuid(id);
  return db.transaction(async tx => {
    await tx.assertAccess(person, 'read');
    const found = await tx.readGovernance(locationId);
    if (!found) throw new LocationRefusedError('LocationNotFound', 404);
    return found;
  });
}
/** SCREEN-LIST § C assigns duplicate-site merges to S32 corrections; this
 * portal refuses one explicitly rather than omitting the concept silently. */
export function mergeLocation(): never {
  throw new LocationRefusedError('LocationMergeNotSupportedError', 501,
    ['Duplicate-site merge is a correction owned by S32 (SCREEN-LIST § Entity C); this portal performs no destructive merge.']);
}
export async function executeLocationCommand(db: LocationPortalDb, actor: ActorRef, input: unknown): Promise<LocationReceipt> {
  const person = human(actor), command = parseLocationCommand(input);
  const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
  return db.transaction(async tx => {
    await tx.lockOperation(command.idempotency_key);
    const replay = await tx.findReceipt(command.idempotency_key);
    if (replay) {
      await tx.assertAccess(person, 'write');
      if (replay.actor_id !== person || replay.input_hash !== hash) throw new LocationRefusedError('LocationIdempotencyConflict');
      return replay.receipt;
    }
    // rigor: small — lane slice. Astra root-feedback #6: serialize this
    // write against a concurrent custody arrival at the same location, and
    // re-check access after the lock wait (a revoke during the wait must
    // still be caught, same discipline as the idempotency-key lock above).
    await tx.lockLocation(command.location_id);
    await tx.assertAccess(person, 'write');
    const now = await tx.now(), today = await tx.today();
    const location = await tx.readGovernance(command.location_id);
    if (!location) throw new LocationRefusedError('LocationNotFound', 404);
    // rigor: small — lane slice. Astra root-feedback #5's ServiceHub token: a
    // stale reader (one who last saw a different governance event) is
    // refused, exactly like sponsored-portal's expected_event_id check.
    if (location.latest_event_id !== command.expected_event_id) throw new LocationRefusedError('LocationVersionConflict');
    let fromValue: string | null = null, toValue: string;
    if (command.operation === 'set_accountable_owner') {
      // The accountable owner is re-read live: an exited owner cannot answer
      // for location-issued kit (the B2/S30 rule).
      const owner = await tx.readPerson(command.accountable_person_id);
      if (!owner || owner.status !== 'active' || (owner.date_of_exit !== null && owner.date_of_exit < today)) {
        throw new LocationRefusedError('LocationOwnerNotEligible', 422);
      }
      if (location.accountable_person_id === command.accountable_person_id) {
        throw new LocationRefusedError('LocationOwnerUnchanged', 422);
      }
      fromValue = location.accountable_person_id; toValue = command.accountable_person_id;
    } else {
      const active = await tx.code('location_state', 'active');
      const inactive = await tx.code('location_state', 'inactive');
      const archived = await tx.code('location_state', 'archived');
      const current = location.lifecycle_state_code;
      if (command.operation === 'activate') {
        if (current !== null && current !== inactive) throw new LocationRefusedError('LocationStateRefused', 422);
        toValue = String(active);
      } else if (command.operation === 'deactivate') {
        if (current !== active) throw new LocationRefusedError('LocationStateRefused', 422);
        toValue = String(inactive);
      } else {
        // SCREEN-LIST § S30, verbatim: "10 Provisional → 20 Active ↔ 30
        // Inactive → 50 Archived on closure" — the →50 arrow starts at 30,
        // not 20 or null. Closure's precondition gate (S30): active
        // holdings also block closure, checked after the state gate so a
        // wrong-state attempt never leaks holding details.
        if (current !== inactive) throw new LocationRefusedError('LocationStateRefused', 422);
        if (location.active_hold_assets.length > 0) {
          throw new LocationRefusedError('LocationHoldingsRefused', 422, location.active_hold_assets);
        }
        toValue = String(archived);
      }
      fromValue = current === null ? null : String(current);
    }
    const eventId = randomUUID();
    await tx.appendGovernanceEvent({ event_id: eventId, location_id: command.location_id, event_kind: command.operation,
      from_value: fromValue, to_value: toValue, provenance_source: command.provenance.source,
      provenance_ref: command.provenance.reference, evidence_ref: command.evidence_ref,
      actor_person_id: person, event_at: new Date(command.observed_at), recorded_at: new Date(now) });
    // New Astra review (current source) #2: asset_location.active must move
    // with the governance state, in the same transaction as the event above
    // — activate sets it true, close sets it false (deactivate and
    // set_accountable_owner never touch it; schema-proposal.sql § 2's
    // set_location_active refuses any other combination). Refuses loudly
    // when the seam is not wired, rather than silently leaving active stale.
    if (command.operation === 'activate' || command.operation === 'close') {
      if (!tx.projectLocationActive) {
        throw new LocationRefusedError('LocationActiveProjectionUnavailable', 501);
      }
      await tx.projectLocationActive(command.location_id, command.operation === 'activate', person);
    }
    const after = { location_operation_key: command.idempotency_key, input_hash: hash, operation: command.operation,
      location_id: command.location_id, from_value: fromValue, to_value: toValue,
      provenance_source: command.provenance.source, provenance_ref: command.provenance.reference,
      evidence_ref: command.evidence_ref };
    const auditId = await recordAuditEvent(tx.audit, { kind: 'human', person_id: person },
      await tx.code('action', 'location_governance'), await tx.code('entity_type', 'asset_location'),
      command.location_id, { after }, undefined, command.observed_at, new Date(now));
    return { idempotency_key: command.idempotency_key, location_id: command.location_id,
      operation: command.operation, audit_event_id: auditId };
  });
}
