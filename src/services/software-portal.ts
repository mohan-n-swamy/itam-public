import { readApprovedSoftwareBinding } from './software-request-binding.js';
// Software portal: H product register / I first period / J seat orchestration.
// Assignment and reclaim reuse licence-engine. Root owns request routing.
// Vendor APIs, N53 seeds and N41 term values stay named gaps; N17 reads published policy.

import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { ACCESS_ROLE } from './access-policy.js';
import { readPublishedPolicy } from './policy-publication.js';
import { recordAuditEvent } from './audit-log.js';
import { createAuditDb } from '../db/adapters/spine-adapters.js';
import { enqueueProviderReclaim, readReclaimForSeat, reclaimForSeatSql, type QueuedReclaim, type ReclaimEnqueue } from '../db/adapters/provider-reclaim-sql.js';
import { ProviderAssignmentRefused } from './provider-assignment-execution.js';
import { indiaDateFromInstant } from '../shared/india-time.js';
import { readVendorReconcile } from './vendor-reconcile.js';
import {
  AbsentVendorAdapterError,
  ActiveHolderRefusedError,
  AdobeAutoAssignmentDetectedError,
  DuplicateAssignmentError,
  NoApprovedRequestError,
  NoticeWindowAllocationError,
  PoolEmptyError,
  ProductLifecycleRefusedError,
  StaleFeedRefusedError,
  UnverifiedReclaimError,
  VendorCallUnverifiedError,
  assertAdobeAssignable,
  assertNoticeWindowAllowsAssignment,
  assignSeat,
  replayAssignedSeats,
  replayLicenceProjection,
  type AdobeAdapter,
  type FreePool,
  type GoogleWorkspaceAdapter,
  type LicenceActorRef,
  type MicrosoftAdapter,
  type PeopleFeedHealth,
  type ProductTermRow,
  type SeatEventRow,
  type SeatsByPersonRow,
  type VendorCallResult,
} from './licence-engine.js';
import {
  SOFTWARE_ACQUISITION,
  SOFTWARE_ASSIGNMENT_SOURCE,
  SOFTWARE_AUDIT,
  SOFTWARE_EVENT_KIND,
  SOFTWARE_H_ALIAS,
  SOFTWARE_H_STATE,
  SOFTWARE_RECLAIM,
  SOFTWARE_SEAT_STATE,
  createSoftwareLicenceDb,
  proposedSoftwareLicenceCodes,
  type AssignedSeatRow,
  type SoftwareLicenceDb,
} from '../db/adapters/software-adapters.js';

export class SoftwareRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404 | 409 | 422 = 400, readonly detail?: string) {
    super(detail ?? name); this.name = name;
  }
}

export type SoftwareCommand = { operation: string; idempotency_key: string; [key: string]: unknown };
export type SoftwarePage = Readonly<{
  items: readonly Record<string, unknown>[]; total: number; next_cursor: string | null;
  computed_at: string; people_feed_as_of: string | null; notes: readonly string[];
}>;
export type SoftwarePortal = ReturnType<typeof createSoftwarePortal>;

const ROLE = ACCESS_ROLE;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CAPABILITIES = ['unprobed', 'none', 'google_workspace', 'microsoft_365', 'adobe'] as const;
type Capability = typeof CAPABILITIES[number];
const H_NEXT: Record<number, readonly number[]> = {
  [SOFTWARE_H_STATE.proposed]: [SOFTWARE_H_STATE.under_review],
  [SOFTWARE_H_STATE.under_review]: [SOFTWARE_H_STATE.approved],
  [SOFTWARE_H_STATE.approved]: [SOFTWARE_H_STATE.active],
  [SOFTWARE_H_STATE.active]: [SOFTWARE_H_STATE.deprecated],
  [SOFTWARE_H_STATE.deprecated]: [SOFTWARE_H_STATE.retired],
};
const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

function refuse(name = 'SoftwareInputRefusedError', status: 400 | 403 | 404 | 409 | 422 = 400, detail?: string): never {
  throw new SoftwareRefusedError(name, status, detail);
}
function wrapEngine(error: unknown): never {
  if (error instanceof SoftwareRefusedError) throw error;
  if (error instanceof NoApprovedRequestError) refuse('NoApprovedRequestError', 422, error.message);
  if (error instanceof PoolEmptyError) refuse('PoolEmptyError', 409, error.message);
  if (error instanceof DuplicateAssignmentError) refuse('DuplicateAssignmentError', 409, error.message);
  if (error instanceof NoticeWindowAllocationError) refuse('NoticeWindowAllocationError', 422, error.message);
  if (error instanceof ProductLifecycleRefusedError) refuse('ProductLifecycleRefusedError', 422, error.message);
  if (error instanceof AbsentVendorAdapterError) refuse('AbsentVendorAdapterError', 422, error.message);
  if (error instanceof UnverifiedReclaimError || error instanceof VendorCallUnverifiedError) refuse('UnverifiedReclaimError', 422, (error as Error).message);
  if (error instanceof StaleFeedRefusedError) refuse('StaleFeedRefusedError', 403, error.message);
  if (error instanceof ActiveHolderRefusedError) refuse('ActiveHolderRefusedError', 422, error.message);
  if (error instanceof AdobeAutoAssignmentDetectedError) refuse('AdobeAutoAssignmentDetectedError', 422, error.message);
  if (error instanceof Error && error.message.startsWith('NEEDS_LIVE_WIRE')) refuse('SoftwareSourceUnavailableError', 422, error.message);
  throw error;
}
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function uuid(value: unknown): string { const v = text(value, 36); if (!UUID.test(v)) refuse(); return v.toLowerCase(); }
function personId(value: unknown): string {
  const id = text(value, 128);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/.test(id)) refuse();
  return id;
}
function integer(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) refuse();
  return value;
}
function bool(value: unknown): boolean { if (typeof value !== 'boolean') refuse(); return value; }
function day(value: unknown): string {
  const v = text(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) refuse();
  return v;
}
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) refuse();
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== keys.length || keys.some((key) => !Object.hasOwn(row, key))) refuse();
  return row;
}
function queryObject(input: unknown, keys: readonly string[]): Record<string, string> {
  if (input === null || input === undefined) return {};
  if (typeof input !== 'object' || Array.isArray(input)) refuse();
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!keys.includes(key) || typeof value !== 'string') refuse();
    result[key] = value;
  }
  return result;
}
function pageQuery(input: Record<string, string>, scope: string): { limit: number; after: string | null } {
  if (input.limit !== undefined && !/^[1-9][0-9]?$|^100$/.test(input.limit)) refuse();
  let after: string | null = null;
  if (input.after !== undefined) {
    if (!/^[A-Za-z0-9_-]{1,2048}$/.test(input.after)) refuse();
    try {
      const decoded: unknown = JSON.parse(Buffer.from(input.after, 'base64url').toString('utf8'));
      if (!Array.isArray(decoded) || decoded.length !== 2 || decoded[0] !== scope || typeof decoded[1] !== 'string') refuse();
      after = decoded[1];
    } catch { refuse(); }
  }
  return { limit: input.limit === undefined ? 25 : Number(input.limit), after };
}

const PRODUCT_FIELDS = [
  'product_name', 'vendor_id', 'vendor_name', 'business_owner_person_id', 'category',
  'data_processing', 'data_residency', 'sso_position', 'reason',
] as const;

export function parseSoftwareCommand(input: unknown): SoftwareCommand {
  const op = input && typeof input === 'object' ? (input as Record<string, unknown>).operation : null;
  const extra: Record<string, readonly string[]> = {
    product_propose: PRODUCT_FIELDS,
    product_review: ['product_id', 'expected_event_id', 'reason'],
    product_security_review: ['product_id', 'expected_event_id', 'security_review_outcome', 'reason'],
    product_approve: ['product_id', 'expected_event_id', 'reason'],
    product_activate: ['product_id', 'expected_event_id', 'reason'],
    product_deprecate: ['product_id', 'expected_event_id', 'reason'],
    product_retire: ['product_id', 'expected_event_id', 'reason'],
    record_probe: ['product_id', 'expected_event_id', 'admin_api_capability', 'deprovisioning_probe', 'reason'],
    first_entitlement: ['product_id', 'expected_event_id', 'acquisition_lane', 'term_start', 'term_end', 'auto_renew', 'notice_period_days', 'seats_contracted', 'document_id', 'renewal_type_code'],
    assign_seat: ['product_id', 'person_id', 'request_id'],
    reclaim_seat: ['product_id', 'person_id', 'evidence_ref'],
    manual_seat_entry: ['product_id', 'person_id', 'request_id', 'vendor_seat_external_id', 'evidence_ref'],
    reverse_event: ['product_id', 'corrects_event_id', 'reason'],
  };
  if (typeof op !== 'string' || !Object.hasOwn(extra, op)) refuse();
  const row = object(input, ['operation', 'idempotency_key', ...extra[op]!]);
  const command: SoftwareCommand = { operation: op, idempotency_key: uuid(row.idempotency_key) };
  if (op === 'product_propose') {
    for (const key of PRODUCT_FIELDS) command[key] = key === 'vendor_id' ? uuid(row[key]) : text(row[key], key === 'reason' || key === 'data_processing' ? 2000 : 500);
  } else if (op === 'record_probe') {
    command.product_id = text(row.product_id, 64);
    command.expected_event_id = uuid(row.expected_event_id);
    const capability = text(row.admin_api_capability, 40);
    if (!CAPABILITIES.includes(capability as Capability) || capability === 'unprobed') refuse();
    command.admin_api_capability = capability;
    command.deprovisioning_probe = text(row.deprovisioning_probe, 2000);
    command.reason = text(row.reason, 2000);
  } else if (op === 'first_entitlement') {
    command.product_id = text(row.product_id, 64);
    command.expected_event_id = uuid(row.expected_event_id);
    const lane = text(row.acquisition_lane, 40);
    if (lane !== 'bought_outright' && lane !== 'subscription') refuse();
    command.acquisition_lane = lane;
    command.term_start = day(row.term_start);
    command.term_end = day(row.term_end);
    if (String(command.term_end) < String(command.term_start)) refuse();
    command.auto_renew = bool(row.auto_renew);
    command.notice_period_days = integer(row.notice_period_days, 0, 3650);
    command.seats_contracted = integer(row.seats_contracted, 1, 1_000_000);
    command.document_id = uuid(row.document_id);
    command.renewal_type_code = integer(row.renewal_type_code, 1, 32767);
  } else if (op === 'assign_seat' || op === 'manual_seat_entry') {
    command.product_id = text(row.product_id, 64);
    command.person_id = personId(row.person_id);
    command.request_id = uuid(row.request_id);
    if (op === 'manual_seat_entry') {
      command.vendor_seat_external_id = text(row.vendor_seat_external_id, 200);
      command.evidence_ref = text(row.evidence_ref, 2000);
    }
  } else if (op === 'reclaim_seat') {
    command.product_id = text(row.product_id, 64);
    command.person_id = personId(row.person_id);
    command.evidence_ref = text(row.evidence_ref, 2000);
  } else if (op === 'reverse_event') {
    command.product_id = text(row.product_id, 64);
    command.corrects_event_id = uuid(row.corrects_event_id);
    command.reason = text(row.reason, 2000);
  } else if (op === 'product_security_review') {
    command.product_id = text(row.product_id, 64);
    command.expected_event_id = uuid(row.expected_event_id);
    command.security_review_outcome = text(row.security_review_outcome, 2000);
    command.reason = text(row.reason, 2000);
  } else {
    command.product_id = text(row.product_id, 64);
    command.expected_event_id = uuid(row.expected_event_id);
    command.reason = text(row.reason, 2000);
  }
  return command;
}

export type HrPerson = Readonly<{
  person_id: string; status: string; date_of_exit: string | null; roles: readonly number[];
  feed_fresh: boolean; feed_as_of: string | null; computed_at: string;
}>;
export type ProductRecord = Readonly<{
  product_id: string; product_name: string; vendor_id: string; vendor_name: string;
  business_owner_person_id: string; category: string; data_processing: string; data_residency: string;
  security_review_outcome: string | null; admin_api_capability: Capability; deprovisioning_probe: string | null;
  sso_position: string; state_code: number; record_status_code: number; expected_event_id: string;
  acquisition_lane_code: number | null;
}>;
export type ApprovedRequest = Readonly<{
  request_id: string; requester_employee_id: string; request_state_code: number; product_id: string | null; recipient_person_id?: string;
}>;
export type VendorAdapters = Readonly<{
  google: GoogleWorkspaceAdapter; microsoft: MicrosoftAdapter; adobe: AdobeAdapter;
}>;
export type SoftwareSession = Readonly<{
  now: Date;
  licence: SoftwareLicenceDb;
  lock(kind: string, id: string): Promise<void>;
  loadActor(personId: string): Promise<HrPerson>;
  getPerson(personId: string): Promise<HrPerson | null>;
  getProduct(productId: string): Promise<ProductRecord | null>;
  findDuplicate(vendorId: string, name: string): Promise<string | null>;
  saveProduct(row: ProductRecord, reason: string, actor: string): Promise<ProductRecord>;
  getTerm(productId: string): Promise<ProductTermRow | null>;
  hasLaterTerm(productId: string, validFrom: string): Promise<boolean>;
  hasProviderObligation(productId: string, personId: string, requestId: string): Promise<boolean>;
  saveFirstTerm(row: ProductTermRow, lane: number, seats: number, actor: string, now: string): Promise<void>;
  getRequest(requestId: string): Promise<ApprovedRequest | null>;
  peopleFeed(): Promise<PeopleFeedHealth>;
  snapshotAgeSeconds(): Promise<number | null>;
  vendors(): Promise<readonly { vendor_id: string; legal_name: string; state_code: number }[]>;
  getVendor(vendorId: string): Promise<{ vendor_id: string; legal_name: string; state_code: number } | null>;
  assertEntitlementDocument(documentId: string, vendorId: string): Promise<void>;
  // rigor: small — same swarm corrective-review chain (root-feedback.md, final section)
  /** Reads the real `code_alias` vocabulary row for vocabulary `renewal_type`
   * (M02's seeded table pattern). Returns null when no such row is
   * published — the caller refuses rather than accepting an arbitrary
   * integer, because renewal_type_code is N53-family and carries no seed
   * anywhere (M11's own comment: bare SMALLINT, no code_alias rows). */
  lookupRenewalTypeAlias(code: number): Promise<string | null>;
  // rigor: small — corrected per root feedback ("Exact remaining semantics"):
  /** Reads the latest committed `reclaim_seat` operation on this
   * product/person from the immutable `software_operation` table and, only
   * when that receipt's own recorded event binds to `lastEventId` (the
   * seat's current `last_event_id`), returns the exact `outstanding_steps`
   * array the command actually produced. A later assignment or reversal
   * moves `last_event_id` off that receipt's binding, so a stale receipt is
   * never reused — this returns null rather than guessing from event_kind. */
  lookupOutstandingSteps(productId: string, personId: string, lastEventId: string): Promise<readonly string[] | null>;
  /** C71: queues the durable provider reclaim on the recorded seat, or refuses by name and writes nothing. No vendor is called. */
  enqueueReclaim(input: ReclaimEnqueue): Promise<QueuedReclaim>;
  /** C71: the durable operation bound to this exact recorded seat, with its append-only attempts; null when none is. */
  readReclaimOperation(productId: string, personId: string, lastEventId: string): Promise<Record<string, unknown> | null>;
  vendorAdapters(): VendorAdapters;
  findOperation(key: string, payload: unknown): Promise<{ actor_person_id: string; matches: boolean; receipt: Record<string, unknown> } | null>;
  saveOperation(key: string, actor: string, payload: unknown, receipt: Record<string, unknown>): Promise<void>;
  audit(actor: string, action: number, entityType: number, entityId: string, after: Record<string, unknown>, now: string, requestId?: string): Promise<string>;
}>;

/** C71: the holder gate the durable worker re-runs at claim and at settle; the same rule as the command above it.
 * 'feed_unusable' proves nothing about the holder, so it never ends an operation. */
export async function reclaimHolderGate(session: Pick<SoftwareSession, 'snapshotAgeSeconds' | 'getPerson' | 'peopleFeed'>, person: string): Promise<'clear' | 'feed_unusable' | 'holder_active'> {
  const maxAge = await session.snapshotAgeSeconds(), holder = await session.getPerson(person);
  if (maxAge === null || !holder) return 'feed_unusable';
  try { assertFeedAndHolder(await session.peopleFeed(), maxAge, holder, person); return 'clear'; }
  catch (error) {
    if (error instanceof ActiveHolderRefusedError) return 'holder_active';
    if (error instanceof StaleFeedRefusedError) return 'feed_unusable';
    throw error;
  }
}

const live = (person: HrPerson): boolean =>
  person.status === 'active' && (person.date_of_exit === null || person.date_of_exit >= indiaDateFromInstant(new Date()));

/** A seat holder may also be a joiner whose hrms row has landed but who has
 * not started: status 'pending' (identity-and-routing § 1.3 maps raw "Pending"
 * here). E1 pre-provisions and LIFECYCLES provisions seats on approval when the
 * joiner appears in the feed, not after day one; the custody trigger (M04),
 * door-adapters and finance-rollup all read pending as live. A recorded exit
 * date on a pending row is contradictory evidence and refuses. Actor and read
 * gates stay active-only — a pending joiner has no account (R24). */
const assignableHolder = (person: HrPerson): boolean =>
  live(person) || (person.status === 'pending' && person.date_of_exit === null);

function requireActor(person: HrPerson, allowed: readonly number[], afterLock = false): void {
  if (!person.feed_fresh) refuse('SoftwarePeopleFeedRefusedError', 403, 'The employee source is not fresh enough to authorize this action.');
  if (!live(person) || !allowed.some((role) => person.roles.includes(role))) {
    refuse(afterLock ? 'SoftwareStaleHrOrRoleError' : 'SoftwareAccessRefusedError', 403);
  }
}

function writeRoles(operation: string): readonly number[] {
  if (operation === 'product_security_review') return [ROLE.security];
  if (['product_approve', 'product_activate', 'product_retire'].includes(operation)) return [ROLE.skuOwner];
  if (operation === 'product_deprecate') return [ROLE.it, ROLE.skuOwner];
  return [ROLE.it];
}

function assertFeedAndHolder(health: PeopleFeedHealth, maxAge: number, holder: HrPerson, person: string): void {
  if (health.snapshot_age_seconds > maxAge || health.breaker_state_code !== 0 || health.missing_status_row_count > health.active_row_count) {
    throw new StaleFeedRefusedError('StaleFeedRefusedError: people-feed health refuses reclaim.');
  }
  if (live(holder) && holder.status === 'active') {
    throw new ActiveHolderRefusedError(`ActiveHolderRefusedError: people-read reports '${person}' active.`);
  }
}

async function rebuildSeatProjection(session: SoftwareSession, productId: string, person: string | null): Promise<void> {
  if (!person) return;
  const projection = replayLicenceProjection(await session.licence.listSeatEventsForReplay(productId));
  if (projection.unreconstructible) {
    refuse('SoftwareReversalUnreconstructibleError', 422, 'This reversal cannot restore the original vendor identity, assignment source and assigned time from the event log.');
  }
  const keep = projection.seats.find((seat) => seat.person_id === person);
  const existing = (await session.licence.listCurrentSeats(productId)).filter((seat) => seat.person_id === person);
  if (!keep) {
    for (const seat of existing) await session.licence.removeSeatCurrent(productId, seat.vendor_seat_external_id);
    return;
  }
  if (!keep.vendor_seat_external_id || keep.assignment_source_code === null) {
    refuse('SoftwareReversalUnreconstructibleError', 422, 'This reversal cannot restore the original vendor identity, assignment source and assigned time from the event log.');
  }
  await session.licence.upsertAssignedSeat({
    product_id: productId, person_id: person, vendor_seat_external_id: keep.vendor_seat_external_id,
    assigned_at: keep.assigned_at, assignment_source_code: keep.assignment_source_code,
    seat_state_code: SOFTWARE_SEAT_STATE.assigned, last_event_id: keep.source_event_id,
    reclaim_state_code: null, outstanding_steps: null,
  });
  for (const seat of existing) {
    if (seat.vendor_seat_external_id !== keep.vendor_seat_external_id) {
      await session.licence.removeSeatCurrent(productId, seat.vendor_seat_external_id);
    }
  }
}

function productItem(row: ProductRecord, pool: FreePool | null, term: ProductTermRow | null): Record<string, unknown> {
  return {
    kind: 'product',
    product_id: row.product_id,
    product_name: row.product_name,
    vendor_id: row.vendor_id,
    vendor_name: row.vendor_name,
    business_owner_person_id: row.business_owner_person_id,
    category: row.category,
    data_processing: row.data_processing,
    data_residency: row.data_residency,
    security_review_outcome: row.security_review_outcome,
    admin_api_capability: row.admin_api_capability,
    deprovisioning_probe: row.deprovisioning_probe,
    sso_position: row.sso_position,
    state_code: row.state_code,
    state_alias: SOFTWARE_H_ALIAS[row.state_code] ?? null,
    record_status_code: row.record_status_code,
    expected_event_id: row.expected_event_id,
    acquisition_lane_code: row.acquisition_lane_code,
    acquisition_lane_alias: row.acquisition_lane_code === SOFTWARE_ACQUISITION.bought_outright ? 'bought_outright'
      : row.acquisition_lane_code === SOFTWARE_ACQUISITION.subscription ? 'subscription' : null,
    pool: pool ? { seats_owned: pool.seats_owned, seats_assigned: pool.seats_assigned, seats_reserved: pool.seats_reserved, seats_free: pool.seats_free, computed_at: pool.computed_at } : null,
    term: term ? {
      product_term_id: null,
      product_id: term.product_id, term_start: term.term_start, term_end: term.term_end,
      auto_renew: term.auto_renew, notice_period_days: term.notice_period_days,
      seats_contracted: term.seats_contracted, document_id: term.document_id,
      valid_from: term.valid_from, valid_to: term.valid_to, renewal_type_code: term.renewal_type_code,
    } : null,
    notes: [
      ...(row.admin_api_capability === 'unprobed' ? ['NEEDS_LIVE_WIRE / N6: deprovisioning behaviour is unprobed; vendor assignment and reclaim stay blocked.'] : []),
      ...(term === null ? ['NEEDS_LIVE_WIRE / N41: no first entitlement period is recorded for this product.'] : []),
      ...(pool === null ? ['NEEDS_LIVE_WIRE / N39: seats_owned is absent until the first entitlement period is recorded.'] : []),
    ],
  };
}

async function authorizeRead(session: SoftwareSession, actorId: string, targetPerson: string | null): Promise<HrPerson> {
  const actor = await session.loadActor(actorId);
  if (!actor.feed_fresh) refuse('SoftwarePeopleFeedRefusedError', 403, 'The employee source is not fresh enough to authorize this read.');
  if (!live(actor)) refuse('SoftwareAccessRefusedError', 403);
  const org = [ROLE.it, ROLE.security, ROLE.skuOwner, ROLE.sysadmin].some((role) => actor.roles.includes(role));
  if (targetPerson && targetPerson !== actor.person_id && !org) refuse('SoftwareAccessRefusedError', 403);
  if (!targetPerson && !org) refuse('SoftwareAccessRefusedError', 403);
  return actor;
}

export async function runSoftwareCommand(session: SoftwareSession, input: unknown, actorId: string): Promise<Record<string, unknown>> {
  const command = parseSoftwareCommand(input);
  await session.lock('software-operation', command.idempotency_key);
  requireActor(await session.loadActor(actorId), writeRoles(command.operation), true);
  if (command.operation === 'assign_seat') {
    refuse('SoftwareAssignmentUnavailableError', 422, 'Automated seat assignment is unavailable until provider execution and read-back are connected. No seat was recorded.');
  }
  const prior = await session.findOperation(command.idempotency_key, command);
  if (prior) {
    if (prior.actor_person_id !== actorId || !prior.matches) refuse('SoftwareIdempotencyConflict', 409);
    return prior.receipt;
  }
  try {
    const receipt = await execute(session, command, actorId);
    await session.saveOperation(command.idempotency_key, actorId, command, receipt);
    return receipt;
  } catch (error) { wrapEngine(error); }
}

async function execute(session: SoftwareSession, command: SoftwareCommand, actorId: string): Promise<Record<string, unknown>> {
  const now = session.now;
  const nowIso = now.toISOString();
  await session.lock('software-actor', actorId);
  const actor = await session.loadActor(actorId);
  const writeRole = writeRoles(command.operation);
  requireActor(actor, writeRole, true);
  const licenceActor: LicenceActorRef = { actor_employee_id: actorId, actor_role_code: writeRole[0]!, origin_system_code: 10 };

  if (command.operation === 'product_propose') {
    await session.lock('software-vendor', String(command.vendor_id));
    const vendor = await session.getVendor(String(command.vendor_id));
    if (!vendor) refuse('SoftwareVendorUnavailableError', 422, 'Vendor identity must resolve to a current procurement vendor record.');
    if (vendor.state_code !== 1020) refuse('SoftwareVendorNotActiveError', 422, 'Only an active procurement vendor can own a software product.');
    if (vendor.legal_name !== String(command.vendor_name)) {
      refuse('SoftwareVendorIdentityMismatchError', 422, 'vendor_name must match the procurement legal name for this vendor_id.');
    }
    const duplicate = await session.findDuplicate(vendor.vendor_id, String(command.product_name));
    if (duplicate) refuse('SoftwareDuplicateProductError', 409, `A product named '${command.product_name}' already exists for this vendor as ${duplicate}.`);
    const owner = await session.getPerson(String(command.business_owner_person_id));
    if (!owner || !live(owner)) refuse('SoftwareOwnerUnavailableError', 422);
    const product_id = randomUUID();
    const saved = await session.saveProduct({
      product_id, product_name: String(command.product_name), vendor_id: vendor.vendor_id,
      vendor_name: vendor.legal_name, business_owner_person_id: String(command.business_owner_person_id),
      category: String(command.category), data_processing: String(command.data_processing),
      data_residency: String(command.data_residency), security_review_outcome: null,
      admin_api_capability: 'unprobed', deprovisioning_probe: null, sso_position: String(command.sso_position),
      state_code: SOFTWARE_H_STATE.proposed, record_status_code: 10, expected_event_id: '', acquisition_lane_code: null,
    }, String(command.reason), actorId);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.product_action, SOFTWARE_AUDIT.product_entity, product_id, { after: saved }, nowIso);
    return { ...productItem(saved, null, null), audit_event_id, operation: command.operation, idempotency_key: command.idempotency_key };
  }

  const productId = String(command.product_id);
  if(command.operation==='assign_seat'||command.operation==='manual_seat_entry')await session.lock('request',String(command.request_id));
  await session.lock('software-product', productId);
  requireActor(await session.loadActor(actorId), writeRole, true);
  const product = await session.getProduct(productId);
  if (!product) refuse('SoftwareNotFoundError', 404);
  if (command.expected_event_id && product.expected_event_id !== command.expected_event_id) {
    refuse('SoftwareVersionConflict', 409, 'Reload the product. The expected event no longer matches.');
  }

  if (command.operation === 'record_probe') {
    const saved = await session.saveProduct({
      ...product,
      admin_api_capability: command.admin_api_capability as Capability,
      deprovisioning_probe: String(command.deprovisioning_probe),
    }, String(command.reason), actorId);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.product_action, SOFTWARE_AUDIT.product_entity, productId, { after: saved }, nowIso);
    return { ...productItem(saved, null, await session.getTerm(productId)), audit_event_id, operation: command.operation, idempotency_key: command.idempotency_key };
  }

  if (command.operation === 'product_security_review') {
    const saved = await session.saveProduct({ ...product, security_review_outcome: String(command.security_review_outcome) }, String(command.reason), actorId);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.product_action, SOFTWARE_AUDIT.product_entity, productId, { after: saved }, nowIso);
    return { ...productItem(saved, null, await session.getTerm(productId)), audit_event_id, operation: command.operation, idempotency_key: command.idempotency_key };
  }

  if (command.operation === 'first_entitlement') {
    if (await session.getTerm(productId)) refuse('SoftwareFirstPeriodExistsError', 409, 'S26 writes only the first I period; later periods belong to S34.');
    await session.assertEntitlementDocument(String(command.document_id), product.vendor_id);
    // rigor: small — renewal_type_code is N53-family with no seed anywhere
    // (root feedback, final section); an unpublished code refuses rather
    // than being accepted as an arbitrary positive integer.
    if (!(await session.lookupRenewalTypeAlias(Number(command.renewal_type_code)))) {
      refuse('RenewalTypeVocabularyUnavailable', 422, 'NEEDS_LIVE_WIRE / N53: renewal_type_code has no published code_alias row; first entitlement is not recorded with an unvetted vocabulary value.');
    }
    const lane = SOFTWARE_ACQUISITION[command.acquisition_lane as 'bought_outright' | 'subscription'];
    const term: ProductTermRow = {
      product_id: productId, term_start: String(command.term_start), term_end: String(command.term_end),
      renewal_type_code: Number(command.renewal_type_code), auto_renew: Boolean(command.auto_renew),
      notice_period_days: Number(command.notice_period_days), seats_contracted: Number(command.seats_contracted),
      document_id: String(command.document_id), valid_from: nowIso, valid_to: null,
    };
    await session.saveFirstTerm(term, lane, Number(command.seats_contracted), actorId, nowIso);
    const saved = await session.saveProduct({ ...product, acquisition_lane_code: lane }, 'First entitlement period recorded', actorId);
    const pool = await session.licence.getFreePool(productId);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.product_action, SOFTWARE_AUDIT.product_entity, productId, { after: { term, pool } }, nowIso);
    return { ...productItem(saved, pool, term), audit_event_id, operation: command.operation, idempotency_key: command.idempotency_key };
  }

  if (['product_review', 'product_approve', 'product_activate', 'product_deprecate', 'product_retire'].includes(command.operation)) {
    const target = command.operation === 'product_review' ? SOFTWARE_H_STATE.under_review
      : command.operation === 'product_approve' ? SOFTWARE_H_STATE.approved
      : command.operation === 'product_activate' ? SOFTWARE_H_STATE.active
      : command.operation === 'product_deprecate' ? SOFTWARE_H_STATE.deprecated
      : SOFTWARE_H_STATE.retired;
    if (!(H_NEXT[product.state_code] ?? []).includes(target)) {
      refuse('SoftwareTransitionRefusedError', 422, `H state ${product.state_code} cannot move to ${target}.`);
    }
    if (command.operation === 'product_activate') {
      if (!product.security_review_outcome) refuse('SoftwareReviewIncompleteError', 422, 'Security and compliance review outcome is required before activation.');
      if (product.admin_api_capability === 'unprobed' || !product.deprovisioning_probe) {
        refuse('SoftwareProbeRequiredError', 422, 'NEEDS_LIVE_WIRE / N6: probed deprovisioning behaviour is required before the product becomes active.');
      }
      if (!await session.getTerm(productId) || product.acquisition_lane_code === null) {
        refuse('SoftwareFirstPeriodRequiredError', 422, 'The first entitlement period, including the permanently fixed acquisition lane, is required before activation.');
      }
    }
    if (command.operation === 'product_retire') {
      await session.licence.lockPool(productId);
      const pool = await session.licence.getFreePool(productId).catch(() => null);
      if (pool && pool.seats_assigned > 0) refuse('SoftwareRetirementGatedError', 422, `Retirement is gated on a zero assigned-seat count; ${pool.seats_assigned} seats remain.`);
    }
    const saved = await session.saveProduct({
      ...product, state_code: target, record_status_code: target === SOFTWARE_H_STATE.retired ? 50 : 20,
    }, String(command.reason), actorId);
    const pool = await session.licence.getFreePool(productId).catch(() => null);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.product_action, SOFTWARE_AUDIT.product_entity, productId, { after: saved }, nowIso);
    return { ...productItem(saved, pool, await session.getTerm(productId)), audit_event_id, operation: command.operation, idempotency_key: command.idempotency_key };
  }

  const assignmentOp = command.operation === 'assign_seat' || command.operation === 'manual_seat_entry';
  if (assignmentOp && product.state_code !== SOFTWARE_H_STATE.active) {
    throw new ProductLifecycleRefusedError(
      `ProductLifecycleRefusedError: product '${productId}' is ${SOFTWARE_H_ALIAS[product.state_code] ?? product.state_code}; S12 blocks assignment on deprecated or retired products.`,
    );
  }
  if (!assignmentOp && product.state_code === SOFTWARE_H_STATE.retired) {
    throw new ProductLifecycleRefusedError(
      `ProductLifecycleRefusedError: product '${productId}' is retired; seats are no longer in the live pool.`,
    );
  }

  if (command.operation === 'reverse_event') {
    const events = await session.licence.listSeatEvents(productId);
    const prior = events.find((event) => event.event_id === command.corrects_event_id);
    if (!prior) refuse('SoftwareNotFoundError', 404);
    if (prior.event_kind === 'reversal') {
      refuse('SoftwareReversalOfReversalError', 422, 'A reversal event cannot itself be reversed. S32 corrections apply to substantive events only.');
    }
    if (events.some((event) => event.event_kind === 'reversal' && event.corrects_event_id === prior.event_id)) {
      refuse('SoftwareDuplicateReversalError', 409, 'That event already has a reversal. S32 corrections are single successor rows.');
    }
    const holderId = 'person_id' in prior ? prior.person_id : null;
    const event = await session.licence.insertSeatEvent({
      event_kind: 'reversal', corrects_event_id: String(command.corrects_event_id),
      product_id: productId, person_id: holderId ?? null, event_at: nowIso, recorded_at: nowIso,
    });
    await rebuildSeatProjection(session, productId, holderId ?? null);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.seat_action, SOFTWARE_AUDIT.seat_entity, event.event_id, { after: { event, reason: command.reason } }, nowIso);
    return { operation: command.operation, event, audit_event_id, idempotency_key: command.idempotency_key, history_immutable: true };
  }

  const person = personId(command.person_id);
  await session.lock('software-person', person);
  requireActor(await session.loadActor(actorId), writeRole, true);
  const holder = await session.getPerson(person);
  if (!holder) refuse('SoftwarePersonUnavailableError', 422);
  const request = await session.getRequest(String(command.request_id ?? ''));

  if (command.operation === 'assign_seat' || command.operation === 'manual_seat_entry') {
    if (!request) refuse('NoApprovedRequestError', 422, 'licence-engine rejects any assignment instruction carrying no approved request_id.');
    if (request.request_state_code !== 250) refuse('SoftwareRequestNotExecutingError', 422, `Request ${request.request_id} is in state ${request.request_state_code}, not 0250 executing.`);
    if (request.product_id !== productId) refuse('SoftwareRequestProductUnboundError', 422, 'The approved request does not name this product_id. Root must bind licence requests before fulfilment.');
    if ((request.recipient_person_id ?? request.requester_employee_id) !== person) refuse('SoftwareRequestPersonMismatchError', 422, 'A seat can be assigned only to the source-bound request recipient.');
    if (!assignableHolder(holder)) refuse('SoftwareStaleHrOrRoleError', 403, 'The holder is not a live employee or a pending joiner at assignment time.');
    await session.licence.lockPool(productId);
    // A reserved or running provider operation already owns this seat; a local entry beside it would double-issue.
    if (await session.hasProviderObligation(productId, person, request.request_id)) refuse('SoftwareProviderObligationError', 409, 'A provider assignment is outstanding for this request or recipient. Resolve it before recording a seat.');
    const term = await session.getTerm(productId);
    assertNoticeWindowAllowsAssignment(term, now, term ? await session.hasLaterTerm(productId, term.valid_from) : false);
    if (command.operation === 'manual_seat_entry') {
      if (product.admin_api_capability !== 'none') {
        refuse('SoftwareManualEntryRefusedError', 422, 'Manual seat entry is lawful only where the probed admin API capability is none (SCREEN-LIST J / N6).');
      }
    } else if (product.admin_api_capability === 'unprobed') {
      throw new AbsentVendorAdapterError('NEEDS_LIVE_WIRE / N6: admin API capability is unprobed; vendor assignment is not executed and is not marked healthy.');
    } else if (product.admin_api_capability === 'adobe') {
      await assertAdobeAssignable(session.vendorAdapters().adobe);
    }
    const vendorSeat = command.operation === 'manual_seat_entry'
      ? String(command.vendor_seat_external_id)
      : `pending:${request.request_id}`;
    const assignmentSource = command.operation === 'manual_seat_entry'
      ? SOFTWARE_ASSIGNMENT_SOURCE.manual_no_admin_api : SOFTWARE_ASSIGNMENT_SOURCE.approved_request;
    const assigned = await assignSeat({ db: session.licence }, {
      request_id: request.request_id, product_id: productId, person_id: person, actor: licenceActor, now,
      vendor_seat_external_id: vendorSeat, assignment_source_code: assignmentSource,
    });
    await session.licence.upsertAssignedSeat({
      product_id: productId, person_id: person, vendor_seat_external_id: vendorSeat,
      assigned_at: assigned.event.event_at, assignment_source_code: assignmentSource,
      seat_state_code: SOFTWARE_SEAT_STATE.assigned, last_event_id: assigned.event.event_id,
      reclaim_state_code: null, outstanding_steps: null,
    });
    const pool = await session.licence.getFreePool(productId);
    const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.seat_action, SOFTWARE_AUDIT.seat_entity, assigned.event.event_id, {
      after: { event: assigned.event, pool, vendor_seat_external_id: vendorSeat, vendor_call_outcome: 'pending' },
    }, nowIso, request.request_id);
    return {
      operation: command.operation, product_id: productId, person_id: person, request_id: request.request_id,
      event: assigned.event, pool, vendor_seat_external_id: vendorSeat, vendor_call_outcome: 'pending',
      vendor_identifier_basis: command.operation === 'manual_seat_entry' ? 'human_entered_console_id' : 'local_pending_not_vendor_verified',
      audit_event_id, idempotency_key: command.idempotency_key,
    };
  }

  if (command.operation === 'reclaim_seat') {
    const current = (await session.licence.listCurrentSeats(productId)).find((seat) => seat.person_id === person);
    if (!current) refuse('SoftwareNotFoundError', 404, 'No current seat is recorded for this person and product.');
    const maxAge = await session.snapshotAgeSeconds();
    if (maxAge === null) {
      refuse('SoftwareSnapshotAgeUnavailableError', 422, 'NEEDS_LIVE_WIRE / N17: people-feed maximum snapshot age is unpublished; reclaim is not executed.');
    }
    const health = await session.peopleFeed();
    assertFeedAndHolder(health, maxAge, holder, person);
    const capability = product.admin_api_capability;
    if (capability === 'unprobed') {
      throw new AbsentVendorAdapterError('NEEDS_LIVE_WIRE / N6: deprovisioning is unprobed; the seat is not marked reclaimed.');
    }
    if (capability === 'none') {
      const poolBefore = await session.licence.getFreePool(productId);
      const event = await session.licence.insertSeatEvent({
        event_kind: 'seat_reclaimed', person_id: person, product_id: productId,
        resulting_pool_position: poolBefore.seats_free + 1, event_at: nowIso, recorded_at: nowIso,
      });
      await session.licence.removeSeatCurrent(productId, current.vendor_seat_external_id);
      const pool = await session.licence.getFreePool(productId);
      const audit_event_id = await session.audit(actorId, SOFTWARE_AUDIT.seat_action, SOFTWARE_AUDIT.seat_entity, event.event_id, {
        after: { event, evidence_ref: command.evidence_ref, reclaim_state_alias: 'complete', capability: 'none' },
      }, nowIso);
      return {
        operation: command.operation, reclaim_state_alias: 'complete', outstanding_steps: [],
        events: [event], pool, audit_event_id, idempotency_key: command.idempotency_key,
      };
    }
    // C71: a probed API capability never calls its vendor inside this transaction. After the refusals above it
    // queues one durable operation on the recorded seat; the gated worker does the vendor work under a lease.
    // C71 § STOP: a fully verified Google run could only end at terminal 1540 with the seat held, because C21 counts downstream
    // SSO sessions in "complete" and no adapter reads them back. Until the owner decides that rule, no Google operation is born.
    if (capability === 'google_workspace') refuse('GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED', 422, 'A Google reclaim cannot be recorded complete yet: downstream SSO sessions cannot be verified and the completion rule awaits an owner decision. No reclaim was queued and the seat is unchanged.');
    const queued = await session.enqueueReclaim({ product_id: productId, person_id: person, capability, seat: current, actor: actorId });
    return {
      operation: command.operation, reclaim_state_alias: 'pending', outstanding_steps: queued.outstanding_steps,
      provider_reclaim: queued, events: [], seat_remaining: true, audit_event_id: queued.audit_event_id, idempotency_key: command.idempotency_key,
    };
  }

  refuse();
}

function needsLiveWireVendor(marker: string): GoogleWorkspaceAdapter & MicrosoftAdapter & AdobeAdapter {
  const refuseCall = async (): Promise<VendorCallResult> => {
    throw new AbsentVendorAdapterError(marker);
  };
  return {
    assignSeat: refuseCall, suspendAccount: refuseCall, revokeThirdPartyGrantsAndSso: refuseCall,
    reclaimSeat: refuseCall, verifyReadBack: refuseCall,
    getVendorReportedFreeSeatCount: async () => { throw new AbsentVendorAdapterError(marker); },
    isAutoAssignmentOn: async () => { throw new AbsentVendorAdapterError(marker); },
  };
}

async function page(tx: Queryable, sql: string, values: readonly unknown[], paging: { limit: number; after: string | null }, scope: string, computed_at: string, people_feed_as_of: string | null, notes: readonly string[] = []): Promise<SoftwarePage> {
  const cursor = values.length + 1, limit = cursor + 1;
  const { rows } = await tx.query(
    `WITH entries AS (${sql}), page AS (
        SELECT page_key, item FROM entries WHERE ($${cursor}::text IS NULL OR page_key > $${cursor})
        ORDER BY page_key ASC LIMIT $${limit})
      SELECT (SELECT count(*)::int FROM entries) AS total,
        COALESCE(jsonb_agg(jsonb_build_object('key', page_key, 'item', item) ORDER BY page_key), '[]'::jsonb) AS results FROM page`,
    [...values, paging.after, paging.limit + 1],
  );
  const result = rows[0] as { total: number; results: { key: string; item: Record<string, unknown> }[] };
  const visible = result.results.slice(0, paging.limit);
  return {
    items: visible.map((row) => row.item), total: result.total,
    next_cursor: result.results.length > paging.limit ? Buffer.from(JSON.stringify([scope, visible.at(-1)!.key])).toString('base64url') : null,
    computed_at, people_feed_as_of, notes,
  };
}

function mapProductRow(row: Record<string, unknown>): ProductRecord {
  return {
    product_id: String(row.product_id), product_name: String(row.product_name), vendor_id: String(row.vendor_id),
    vendor_name: String(row.vendor_name), business_owner_person_id: String(row.business_owner_person_id),
    category: String(row.category), data_processing: String(row.data_processing), data_residency: String(row.data_residency),
    security_review_outcome: (row.security_review_outcome as string | null) ?? null,
    admin_api_capability: row.admin_api_capability as Capability,
    deprovisioning_probe: (row.deprovisioning_probe as string | null) ?? null,
    sso_position: String(row.sso_position), state_code: Number(row.state_code),
    record_status_code: Number(row.record_status_code), expected_event_id: String(row.event_id ?? row.expected_event_id),
    acquisition_lane_code: row.acquisition_lane_code === null || row.acquisition_lane_code === undefined ? null : Number(row.acquisition_lane_code),
  };
}

/** The reserve rule: while the provider gate is not 'true' nothing is queued for a worker that will never run. */
const dispatchGate = (): boolean => process.env.ITAM_PROVIDER_ASSIGNMENT_ENABLED === 'true';
export function createSqlSoftwareSession(tx: Queryable, now = new Date(), adapters?: VendorAdapters, dispatchEnabled = dispatchGate()): SoftwareSession {
  const licence = createSoftwareLicenceDb(tx, proposedSoftwareLicenceCodes());
  const fallback = needsLiveWireVendor('NEEDS_LIVE_WIRE / N6, N7: vendor admin APIs are unprobed; this adapter does not simulate a provider call.');
  const wired: VendorAdapters = adapters ?? { google: fallback, microsoft: fallback, adobe: fallback };
  return {
    now, licence,
    lock: async (kind, id) => { await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${kind}:${id}`]); },
    async loadActor(id) {
      const { rows } = await tx.query(
        `SELECT p.person_id, p.status, p.date_of_exit::text,
                ${utc('clock_timestamp()')} AS computed_at, ${utc('s.last_synced_at')} AS feed_as_of,
                (s.status='ok' AND s.last_synced_at <= clock_timestamp()
                  AND s.last_synced_at >= clock_timestamp()-interval '24 hours') AS feed_fresh,
                COALESCE((SELECT array_agg(r.role_code) FROM auth_role_member r
                  WHERE r.person_id=p.person_id AND r.revoked_at IS NULL),'{}'::smallint[]) AS roles
           FROM people_employee p
           LEFT JOIN sync_state s ON s.source='hrms.employee_master'
          WHERE p.person_id=$1`,
        [id],
      );
      const row = rows[0];
      if (!row) refuse('SoftwareAccessRefusedError', 403);
      return {
        person_id: row.person_id, status: row.status, date_of_exit: row.date_of_exit,
        roles: (row.roles as number[]).map(Number), feed_fresh: Boolean(row.feed_fresh),
        feed_as_of: row.feed_as_of, computed_at: row.computed_at,
      };
    },
    async getPerson(id) {
      try { return await this.loadActor(id); }
      catch (error) { if (error instanceof SoftwareRefusedError && error.name === 'SoftwareAccessRefusedError') return null; throw error; }
    },
    async getProduct(productId) {
      const { rows } = await tx.query(
        `SELECT c.*, c.last_event_id AS expected_event_id FROM software_product_current c WHERE c.product_id=$1`,
        [productId],
      );
      return rows[0] ? mapProductRow(rows[0] as Record<string, unknown>) : null;
    },
    async findDuplicate(vendorId, name) {
      const { rows } = await tx.query(
        `SELECT product_id FROM software_product_current
          WHERE vendor_id=$1 AND lower(product_name)=lower($2) AND record_status_code <> 50`,
        [vendorId, name],
      );
      return rows[0] ? String(rows[0].product_id) : null;
    },
    async saveProduct(row, reason, actor) {
      const event_id = randomUUID();
      await tx.query(
        `INSERT INTO software_product_event (
            event_id, product_id, previous_event_id, product_name, vendor_id, vendor_name,
            business_owner_person_id, category, data_processing, data_residency, security_review_outcome,
            admin_api_capability, deprovisioning_probe, sso_position, state_code, record_status_code,
            acquisition_lane_code, reason, actor_person_id, event_at, recorded_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,clock_timestamp(),clock_timestamp())`,
        [
          event_id, row.product_id, row.expected_event_id || null, row.product_name, row.vendor_id, row.vendor_name,
          row.business_owner_person_id, row.category, row.data_processing, row.data_residency, row.security_review_outcome,
          row.admin_api_capability, row.deprovisioning_probe, row.sso_position, row.state_code, row.record_status_code,
          row.acquisition_lane_code, reason, actor,
        ],
      );
      await tx.query(
        `INSERT INTO software_product_current (
            product_id, last_event_id, product_name, vendor_id, vendor_name, business_owner_person_id,
            category, data_processing, data_residency, security_review_outcome, admin_api_capability,
            deprovisioning_probe, sso_position, state_code, record_status_code, acquisition_lane_code
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
          ON CONFLICT (product_id) DO UPDATE SET
            last_event_id=EXCLUDED.last_event_id, product_name=EXCLUDED.product_name, vendor_id=EXCLUDED.vendor_id,
            vendor_name=EXCLUDED.vendor_name, business_owner_person_id=EXCLUDED.business_owner_person_id,
            category=EXCLUDED.category, data_processing=EXCLUDED.data_processing, data_residency=EXCLUDED.data_residency,
            security_review_outcome=EXCLUDED.security_review_outcome, admin_api_capability=EXCLUDED.admin_api_capability,
            deprovisioning_probe=EXCLUDED.deprovisioning_probe, sso_position=EXCLUDED.sso_position,
            state_code=EXCLUDED.state_code, record_status_code=EXCLUDED.record_status_code,
            acquisition_lane_code=EXCLUDED.acquisition_lane_code`,
        [
          row.product_id, event_id, row.product_name, row.vendor_id, row.vendor_name, row.business_owner_person_id,
          row.category, row.data_processing, row.data_residency, row.security_review_outcome, row.admin_api_capability,
          row.deprovisioning_probe, row.sso_position, row.state_code, row.record_status_code, row.acquisition_lane_code,
        ],
      );
      return { ...row, expected_event_id: event_id };
    },
    async getTerm(productId) {
      const { rows } = await tx.query(
        `SELECT * FROM licence_product_term WHERE product_id=$1 AND valid_to IS NULL
         ORDER BY valid_from DESC LIMIT 1`,
        [productId],
      );
      const row = rows[0];
      if (!row) return null;
      // rigor: small — pg decodes a DATE column as a local-midnight Date
      // object, not a string; String(dateObj).slice(0,10) produced garbage
      // like "Wed Mar 31" instead of "2027-03-31", tripping parseIndiaDate's
      // E4 refusal. Same fix as spine-adapters.ts's asDateString.
      const dateOnly = (value: unknown): string =>
        value instanceof Date
          ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
          : String(value).slice(0, 10);
      return {
        product_id: String(row.product_id), term_start: dateOnly(row.term_start),
        term_end: dateOnly(row.term_end), renewal_type_code: Number(row.renewal_type_code),
        auto_renew: Boolean(row.auto_renew), notice_period_days: Number(row.notice_period_days),
        seats_contracted: Number(row.seats_contracted), document_id: String(row.document_id),
        valid_from: new Date(row.valid_from as Date | string).toISOString(),
        valid_to: row.valid_to ? new Date(row.valid_to as Date | string).toISOString() : null,
      };
    },
    async hasProviderObligation(productId, personId, requestId) {
      return (await tx.query('SELECT 1 FROM provider_assignment WHERE state_code<1550 AND (request_id=$3 OR (product_id=$1 AND person_id=$2)) LIMIT 1',
        [productId, personId, requestId])).rows.length > 0;
    },
    async hasLaterTerm(productId, validFrom) {
      const { rows } = await tx.query(
        // $2 is this term's own valid_from after a JS Date round trip (millisecond grain); at full grain the term outranks itself.
        "SELECT 1 FROM licence_product_term WHERE product_id=$1 AND date_trunc('milliseconds',valid_from) > $2::timestamptz LIMIT 1",
        [productId, validFrom],
      );
      return rows.length > 0;
    },
    async saveFirstTerm(row, lane, seats, _actor, nowIso) {
      await tx.query(
        `INSERT INTO licence_product_term (
            product_term_id, product_id, term_start, term_end, renewal_type_code, auto_renew,
            notice_period_days, seats_contracted, document_id, valid_from, valid_to, event_at, recorded_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL,$10,$10)`,
        [randomUUID(), row.product_id, row.term_start, row.term_end, row.renewal_type_code, row.auto_renew,
          row.notice_period_days, row.seats_contracted, row.document_id, nowIso],
      );
      await tx.query(
        `INSERT INTO licence_product_pool (product_id, acquisition_lane_code, seats_owned, computed_at)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (product_id) DO UPDATE SET acquisition_lane_code=EXCLUDED.acquisition_lane_code,
           seats_owned=EXCLUDED.seats_owned, computed_at=EXCLUDED.computed_at`,
        [row.product_id, lane, seats, nowIso],
      );
    },
    async getRequest(requestId) {
      if (!UUID.test(requestId)) return null;
      try { return await readApprovedSoftwareBinding(tx,requestId); }
      catch { return null; }
    },
    async peopleFeed() {
      const { rows } = await tx.query(
        `SELECT ${utc('last_synced_at')} AS last_successful_sync_at,
                EXTRACT(EPOCH FROM (clock_timestamp()-last_synced_at))::int AS snapshot_age_seconds,
                status, COALESCE(records_synced,0) AS active_row_count
           FROM sync_state WHERE source='hrms.employee_master'`,
      );
      const row = rows[0];
      const { rows: missing } = await tx.query(`SELECT count(*)::int AS n FROM people_employee WHERE status='missing'`);
      return {
        last_successful_sync_at: row?.last_successful_sync_at ?? null,
        active_row_count: Number(row?.active_row_count ?? 0),
        breaker_state_code: row?.status === 'ok' ? 0 : 1,
        snapshot_age_seconds: Number(row?.snapshot_age_seconds ?? 10 ** 9),
        missing_status_row_count: Number(missing[0]?.n ?? 0),
      };
    },
    async snapshotAgeSeconds() {
      const policy = await readPublishedPolicy(tx);
      const seconds = policy?.values['people_feed.maximum_snapshot_age_seconds'];
      return typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null;
    },
    async vendors() {
      try {
        const { rows } = await tx.query(
          `SELECT v.vendor_id, v.legal_name, v.state_code FROM procurement_vendor_event v
            WHERE NOT EXISTS (SELECT 1 FROM procurement_vendor_event n WHERE n.previous_event_id=v.event_id)
            ORDER BY v.legal_name`,
        );
        return rows.map((row: Record<string, unknown>) => ({
          vendor_id: String(row.vendor_id), legal_name: String(row.legal_name), state_code: Number(row.state_code),
        }));
      } catch {
        return [];
      }
    },
    async getVendor(vendorId) {
      const rows = await this.vendors();
      return rows.find((row) => row.vendor_id === vendorId) ?? null;
    },
    async assertEntitlementDocument(documentId, vendorId) {
      const { rows } = await tx.query(
        `SELECT d.document_id FROM document d
           JOIN document_blob b USING (document_id)
          WHERE d.document_id=$1 AND d.document_type_code=50
            AND EXISTS (
              SELECT 1 FROM document_tag t
               WHERE t.document_id=d.document_id AND t.entity_type_code=40 AND t.entity_id=$2
            )`,
        [documentId, vendorId],
      );
      if (rows.length !== 1) refuse('SoftwareDocumentUnavailableError', 422, 'First entitlement requires a contract document with a stored blob, tagged to this vendor.');
    },
    // rigor: small — same swarm corrective-review chain (root-feedback.md, final section)
    async lookupRenewalTypeAlias(code) {
      const { rows } = await tx.query(
        `SELECT alias FROM code_alias WHERE vocabulary='renewal_type' AND code=$1 AND active`,
        [code],
      );
      const row = rows[0] as { alias: string } | undefined;
      return row === undefined ? null : String(row.alias);
    },
    // rigor: small — corrected per root feedback ("Exact remaining semantics")
    async lookupOutstandingSteps(productId, personId, lastEventId) {
      const { rows } = await tx.query(
        `SELECT receipt FROM software_operation
          WHERE request_payload->>'operation' = 'reclaim_seat'
            AND request_payload->>'product_id' = $1
            AND request_payload->>'person_id' = $2
          ORDER BY recorded_at DESC`,
        [productId, personId],
      );
      for (const row of rows as { receipt: Record<string, unknown> }[]) {
        const events = Array.isArray(row.receipt.events) ? row.receipt.events as { event_id?: unknown }[] : [];
        const boundEventId = events.at(-1)?.event_id;
        if (boundEventId === lastEventId && Array.isArray(row.receipt.outstanding_steps)) {
          return (row.receipt.outstanding_steps as unknown[]).map(String);
        }
      }
      return null;
    },
    vendorAdapters: () => wired,
    async enqueueReclaim(input) {
      if (!dispatchEnabled) refuse('PROVIDER_DISPATCH_DISABLED', 422, 'Provider dispatch is disabled. No reclaim was queued and the seat is unchanged.');
      try { return await enqueueProviderReclaim(tx, input); }
      catch (error) {
        if (!(error instanceof ProviderAssignmentRefused)) throw error;
        refuse(error.code, error.statusCode === 409 ? 409 : 422, error.code === 'MAPPING_REQUIRED'
          ? 'No provider mapping is published for this person and product, so the API cannot address the seat. Publish the provider mapping for this person and product, then retry. No reclaim was queued.' : undefined);
      }
    },
    readReclaimOperation: (productId, personId, lastEventId) => readReclaimForSeat(tx, productId, personId, lastEventId),
    async findOperation(key, payload) {
      const { rows } = await tx.query(
        'SELECT actor_person_id, request_payload=$2::jsonb AS matches, receipt FROM software_operation WHERE operation_id=$1',
        [key, JSON.stringify(payload)],
      );
      const row = rows[0];
      return row ? { actor_person_id: String(row.actor_person_id), matches: Boolean(row.matches), receipt: row.receipt as Record<string, unknown> } : null;
    },
    async saveOperation(key, actor, payload, receipt) {
      await tx.query(
        `INSERT INTO software_operation (operation_id, actor_person_id, request_payload, receipt, recorded_at)
         VALUES ($1,$2,$3::jsonb,$4::jsonb,clock_timestamp())`,
        [key, actor, JSON.stringify(payload), JSON.stringify(receipt)],
      );
    },
    async audit(actor, action, entityType, entityId, after, nowIso, requestId) {
      return recordAuditEvent(createAuditDb(tx), { kind: 'human', person_id: actor }, action, entityType, entityId, {
        after: JSON.parse(JSON.stringify(after)) as { readonly [key: string]: string | number | boolean | null },
      }, requestId, nowIso, new Date(nowIso));
    },
  };
}

export function createSoftwarePortal(db: DbHandle, adapters?: VendorAdapters) {
  const read = async <T>(actor: string, target: string | null, work: (tx: Queryable, session: SoftwareSession, actorRow: HrPerson) => Promise<T>): Promise<T> =>
    db.transaction(async (tx) => {
      await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      const session = createSqlSoftwareSession(tx, new Date(), adapters);
      const actorRow = await authorizeRead(session, actor, target);
      return work(tx, session, actorRow);
    });

  return {
    async list(kind: unknown, input: unknown, actor: string): Promise<SoftwarePage> {
      const listKind = text(kind, 20);
      if (!['products', 'pools', 'seats', 'orphans', 'options'].includes(listKind)) refuse();
      const q = queryObject(input, ['limit', 'after', 'q', 'state_code', 'capability', 'kind']);
      return read(actor, null, async (tx, session, actorRow) => {
        const paging = pageQuery(q, listKind);
        if (listKind === 'options') {
          const vendors = await session.vendors();
          return {
            items: vendors.map((vendor) => ({
              kind: 'vendor_option', vendor_id: vendor.vendor_id, legal_name: vendor.legal_name,
              state_code: vendor.state_code, source: 'procurement_vendor_event_read_only',
            })),
            total: vendors.length, next_cursor: null, computed_at: actorRow.computed_at,
            people_feed_as_of: actorRow.feed_as_of,
            notes: vendors.length ? ['Vendor options are a read of procurement current vendor events. This lane does not mutate D or E.']
              : ['Procurement vendor rows were not readable. Catalogue/vendor coordination remains a documented read contract.'],
          };
        }
        if (listKind === 'products') {
          return page(tx,
            `SELECT product_id AS page_key, to_jsonb(c) || jsonb_build_object(
                'kind','product','expected_event_id', c.last_event_id) AS item
               FROM software_product_current c
              WHERE ($1::text IS NULL OR c.product_name ILIKE $1 OR c.vendor_name ILIKE $1)
                AND ($2::smallint IS NULL OR c.state_code=$2)
                AND ($3::text IS NULL OR c.admin_api_capability=$3)`,
            [q.q ? `%${q.q.replace(/[\\%_]/g, '\\$&')}%` : null, q.state_code ? Number(q.state_code) : null, q.capability ?? null],
            paging, 'products', actorRow.computed_at, actorRow.feed_as_of);
        }
        if (listKind === 'pools') {
          return page(tx,
            `SELECT p.product_id AS page_key, jsonb_build_object(
                'kind','pool','product_id',p.product_id,'product_name',c.product_name,
                'state_code',c.state_code,'seats_owned',p.seats_owned,
                'seats_assigned',(SELECT count(*) FROM licence_seat_current s WHERE s.product_id=p.product_id),
                'seats_reserved',(SELECT count(*) FROM provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550),
                'seats_free', p.seats_owned - (SELECT count(*) FROM licence_seat_current s WHERE s.product_id=p.product_id)
                  - (SELECT count(*) FROM provider_assignment o WHERE o.product_id=p.product_id AND o.state_code<1550),
                'computed_at', ${utc('p.computed_at')},
                'acquisition_lane_code', p.acquisition_lane_code,
                'admin_api_capability', c.admin_api_capability) AS item
               FROM licence_product_pool p
               JOIN software_product_current c ON c.product_id=p.product_id`,
            [], paging, 'pools', actorRow.computed_at, actorRow.feed_as_of,
            ['Free seats exclude current assignments and outstanding provider reservations, including reconciliation obligations.']);
        }
        if (listKind === 'orphans') {
          const items = await session.licence.getOrphanSeats();
          return { items: items.map((row) => ({ kind: 'orphan', ...row })), total: items.length, next_cursor: null,
            computed_at: actorRow.computed_at, people_feed_as_of: actorRow.feed_as_of, notes: [] };
        }
        return page(tx,
          `SELECT c.product_id||'|'||c.person_id||'|'||c.vendor_seat_external_id AS page_key,
                  jsonb_build_object('kind','seat','product_id',c.product_id,'person_id',c.person_id,
                    'vendor_seat_external_id',c.vendor_seat_external_id,'assigned_at',${utc('c.assigned_at')},
                    'assignment_source_code',c.assignment_source_code,'seat_state_code',c.seat_state_code,
                    'last_event_id',c.last_event_id,'product_name',p.product_name,
                    'reclaim_state_code',c.reclaim_state_code,'provider_reclaim',${reclaimForSeatSql('c.product_id', 'c.person_id', 'c.last_event_id')},
                    'basis','licence_seat_ledger') AS item
             FROM licence_seat_current c
             LEFT JOIN software_product_current p ON p.product_id=c.product_id`,
          [], paging, 'seats', actorRow.computed_at, actorRow.feed_as_of,
          ['Holdings-by-person software rows are this ledger only; estate reads the same projection.']);
      });
    },

    async read(productId: unknown, actor: string): Promise<Record<string, unknown>> {
      const id = text(productId, 64);
      return read(actor, null, async (tx, session, actorRow) => {
        const product = await session.getProduct(id);
        if (!product) refuse('SoftwareNotFoundError', 404);
        const pool = await session.licence.getFreePool(id).catch(() => null);
        const term = await session.getTerm(id);
        const rawSeats = await session.licence.listCurrentSeats(id);
        // rigor: small — corrected per root feedback ("Exact remaining
        // semantics"): outstanding_steps is not derivable from event_kind;
        // read it from the seat's own bound reclaim receipt or leave it null.
        const seats = await Promise.all(rawSeats.map(async (seat) => (
          seat.reclaim_state_code === null ? seat : {
            ...seat,
            outstanding_steps: await session.lookupOutstandingSteps(seat.product_id, seat.person_id, seat.last_event_id),
          }
        ))).then(rows => Promise.all(rows.map(async (seat) => {
          // C71: the durable operation names its own outstanding steps; a receipt predates it and is kept only without one.
          const provider_reclaim = await session.readReclaimOperation(seat.product_id, seat.person_id, seat.last_event_id);
          return provider_reclaim ? { ...seat, outstanding_steps: provider_reclaim.outstanding_steps as readonly string[], provider_reclaim } : seat;
        })));
        const orphans = (await session.licence.getOrphanSeats()).filter((row) => row.product_id === id);
        return {
          ...productItem(product, pool, term),
          seats, orphans, computed_at: actorRow.computed_at, people_feed_as_of: actorRow.feed_as_of,
          vendor_reconcile: await readVendorReconcile(tx, id), // C75: vendor-reported drift, never pool truth
        };
      });
    },

    async seatsForPerson(id: unknown, input: unknown, actor: string): Promise<SoftwarePage> {
      const person = personId(id);
      const q = queryObject(input, ['limit', 'after']);
      return read(actor, person, async (_tx, session, actorRow) => {
        const seats = await session.licence.getSeatsByPerson(person);
        const paging = pageQuery(q, `seats:${person}`);
        const items = seats.map((seat: SeatsByPersonRow) => ({ kind: 'seat', person_id: person, ...seat, basis: 'licence_seat_ledger' }));
        return {
          items: items.slice(0, paging.limit), total: items.length, next_cursor: null,
          computed_at: actorRow.computed_at, people_feed_as_of: actorRow.feed_as_of,
          notes: ['Software holdings are recorded seats only. Vendor consoles are not queried on this path.'],
        };
      });
    },

    async history(productId: unknown, input: unknown, actor: string): Promise<SoftwarePage> {
      const id = text(productId, 64);
      queryObject(input, ['limit', 'after']);
      return read(actor, null, async (_tx, session, actorRow) => {
        const events = await session.licence.listSeatEvents(id);
        return {
          items: events.map((event: SeatEventRow) => ({ kind: 'seat_event', ...event })),
          total: events.length, next_cursor: null, computed_at: actorRow.computed_at,
          people_feed_as_of: actorRow.feed_as_of, notes: ['licence_seat_event is append-only. Corrections are reversal rows.'],
        };
      });
    },

    async replay(productId: unknown, actor: string): Promise<Record<string, unknown>> {
      const id = text(productId, 64);
      return read(actor, null, async (_tx, session, actorRow) => {
        const events = await session.licence.listSeatEventsForReplay(id);
        const projection = replayLicenceProjection(events);
        const current = await session.licence.listCurrentSeats(id);
        const currentKeys = new Set(current.map((seat: AssignedSeatRow) => `${seat.product_id}|${seat.person_id}`));
        const replayKeys = new Set(projection.seats.map((seat) => `${seat.product_id}|${seat.person_id}`));
        const missing = [...replayKeys].filter((key) => !currentKeys.has(key));
        const extra = [...currentKeys].filter((key) => !replayKeys.has(key));
        return {
          product_id: id, replayed: projection.seats, current_count: current.length, replayed_count: projection.seats.length,
          alarm: projection.unreconstructible || missing.length + extra.length > 0, missing, extra,
          unreconstructible: projection.unreconstructible,
          computed_at: actorRow.computed_at, people_feed_as_of: actorRow.feed_as_of,
          notes: alarmNotes(missing.length + extra.length > 0),
        };
      });
    },

    async execute(input: unknown, actor: string): Promise<Record<string, unknown>> {
      personId(actor);
      return db.transaction(async (tx) => {
        await tx.query("SET LOCAL statement_timeout='30s'");
        const session = createSqlSoftwareSession(tx, new Date(), adapters);
        return runSoftwareCommand(session, input, actor);
      });
    },
  };
}

function alarmNotes(alarm: boolean): string[] {
  return alarm
    ? ['Replay produced a non-zero diff against licence_seat_current. This is an alarm, not a rewrite.']
    : ['Replay matches the current projection.'];
}

export const SOFTWARE_OPERATIONS = [
  'product_propose', 'product_review', 'product_security_review', 'product_approve', 'product_activate',
  'product_deprecate', 'product_retire', 'record_probe', 'first_entitlement', 'assign_seat', 'reclaim_seat',
  'manual_seat_entry', 'reverse_event',
] as const;

export { SOFTWARE_H_STATE, SOFTWARE_EVENT_KIND, replayAssignedSeats };
