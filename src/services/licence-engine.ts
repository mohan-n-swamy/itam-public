// licence-engine (C21a) — the licence half of C21, cut now that N-STACK has
// closed (M02-code-table-seed.up.sql line 121 seeds service_identity 20 =
// 'license-engine'; ten sibling services already live in src/services/,
// TypeScript strict nodenext on Vitest — the same close request-workflow.ts
// and notification.ts (C20a) were built against). C21.md's own text names
// this exact escape hatch for its blocker 1: "Split: C21a — write it when
// N-STACK closes, transcribing § 2's corpus with zero decisions."
//
// C21.md's other two blockers stay open and are honoured here, not worked
// around:
//   - Blocker 2 — no LLD table shape exists anywhere for `licence_seat_event`,
//     `licence_seat_current` or `product_term` (verified: none of those
//     strings, nor `seats_owned`, appear in migrations/*.up.sql; M07's own
//     header says the licence-engine partition "are NOT here"). No DDL is
//     written. The row shapes below transcribe only the field lists the
//     corpus itself states (§ 1.2 read contract, § 1.3 write contract,
//     § 1.1a's verbatim `product_term` tuple) — never an invented column —
//     and every persistence method defaults to NEEDS_LIVE_WIRE, exactly
//     notification.ts's needsLiveWireDeliveryDb pattern for its own
//     SCHEMA-PENDING table.
//   - Blocker 3 — the vendor seam is gated on Phase 1 probes (N6, N7): "the
//     field list is proved against the live admin APIs before the
//     integration is written, not assumed from documentation" (§ 1.2). Every
//     vendor adapter method below defaults to NEEDS_LIVE_WIRE; no vendor
//     response field is assumed anywhere in this module.
//
// Sources (every non-obvious value cites one of these):
//   specs/001-itam-phase1/components/C21.md — the read-first blockers, the
//     PLACEMENT split (C21a/C21c), the verbatim corpus C21a transcribes.
//   specs/001-itam-phase1/design/services/licences-and-notification.md § 1 —
//     the licence-engine contract: § 1.1 ownership + the no-side-channel
//     rule, § 1.1a product_term + renewal clock, § 1.2 read contract, § 1.3
//     write contract, § 1.4 the three vendor design-arounds, § 1.7 failure
//     modes, § 1.8 the five-point gate.
//   specs/001-itam-phase1/lld-services.md § `licence-engine` — the verbatim
//     assignSeat/reclaimSeat contract C21.md's corpus quotes from.
//   specs/001-itam-phase1/ENGINEERING-GOTCHAS.md § 6.1 (idempotency: the
//     integration-call table shape, the mocked-500-then-200 enforcement
//     case) and § 7.4 (the deadman pattern for a stopped job).
//   specs/001-itam-phase1/risks.md § G-6b — "Trusting vendor state as
//     physical reality"; activity-reclaim pulling seats from live employees
//     is named as the exact failure the propose-not-execute gate exists to
//     stop.
//   src/services/audit-log.ts — ACTOR_KIND_SERVICE, the seeded
//     service_identity lookup (M02:118-123) and its ActorRef/AuditDb shape.
//   src/services/notification.ts (C20a) — the house pattern this module
//     follows: needsLiveWire* factories for every not-yet-buildable seam,
//     named refusal error classes, an optional injected AuditSink rather
//     than calling audit-log.ts directly with invented codes.
//   src/services/people-read.ts (C4) — StaleFeedRefusedError, reused rather
//     than redefined, and the PersonStatus vocabulary this module reads
//     through for orphan detection.
//   src/shared/india-time.ts — the Asia/Kolkata date module the renewal
//     notice-deadline calculation runs through (§ 1.1a: "computed in the
//     Asia/Kolkata module").
//   src/shared/money.ts — integer-paise Money, per E3/N40 (per-seat unit
//     price, currency, FX).
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE rather than
// minted, per C21.md § STOP:
//   - `licence_seat_event`, `licence_seat_current`, `product_term` DDL —
//     C21c, gated on an LLD amendment (blocker 2).
//   - Every vendor API field name, endpoint, auth mode, rate limit and
//     per-product reclaim latency — N6 (Google/Microsoft/Adobe), N7
//     (Google's third-party OAuth revocation endpoints specifically).
//   - `seats_owned` per product (N39), per-seat price/currency/FX (N40),
//     every `product_term` value (N41 — "the contract is the authority, not
//     the vendor console").
//   - acquisition-lane, seat-state, reclaim-state and event-kind numeric
//     code values (N53's family) — this module reasons over string aliases,
//     exactly notification.ts's DeliveryStateAlias pattern, and leaves the
//     integer behind each alias to an injected code table.
//   - whether reclaim confirmation is the next full snapshot or a human
//     acknowledgement (N54).
//   - the maximum acceptable people-feed snapshot age (N17's family).
//   - licence-engine's own audit-log action_code/entity_type_code: no code
//     table seeds a licence-engine row (checked the same way notification.ts
//     checked its own), so the audit obligation is an injected, optional
//     AuditSink, never a call into audit-log.ts with guessed codes.

import { paise, type Money } from '../shared/money.js';
import { parseIndiaDate, indiaDateFromInstant } from '../shared/india-time.js';
import { StaleFeedRefusedError } from './people-read.js';

// Re-exported so a caller reaching for the shared refusal does not need a
// second import path; the class itself is people-read.ts's (C4), reused
// rather than redefined — C21.md's corpus names this exact class by name for
// the identical concept ("a fact nobody decides throws NEEDS_LIVE_WIRE, never
// a default" applies equally to not minting a second class for one idea).
export { StaleFeedRefusedError };

// ---------------------------------------------------------------------------
// The naming rule (licences-and-notification.md § `licence-engine`'s closing
// paragraph via lld-services.md, quoted verbatim in C21.md § CODE): "the
// service is `licence-engine` in prose and in the requestable-item-type enum;
// the audit-log actor string is `license-engine`" — matching M02:121's seeded
// service_identity row exactly. Both spellings are exported so neither a
// prose caller nor an audit-log caller can drift onto the wrong one.
// ---------------------------------------------------------------------------

/** The prose / requestable-item-type spelling. */
export const LICENCE_ENGINE_PROSE_NAME = 'licence-engine' as const;
/** The seeded service_identity alias (M02-code-table-seed.up.sql:121) — the
 * audit-log actor string, deliberately spelled differently from the prose
 * name so an audit query filtered on one spelling does not silently miss
 * rows written under the other. */
export const LICENCE_ENGINE_AUDIT_ACTOR_NAME = 'license-engine' as const;

// ---------------------------------------------------------------------------
// Named refusals (§ 1.1, § 1.3, § 1.8 verbatim topics).
// ---------------------------------------------------------------------------

/** "rejects any assignment instruction carrying no approved request_id" —
 * "holds for an administrator and for a joiner with an obviously free seat
 * waiting" (lld-services.md § licence-engine; gate 1.8 point 2). */
export class NoApprovedRequestError extends Error {}

/** "throws PoolEmptyError when seats_free = 0 — a loud refusal, never a
 * quiet over-assignment" (lld-services.md § licence-engine; gate 1.8 point
 * 2a). */
export class PoolEmptyError extends Error {}

/** "throws ActiveHolderRefusedError when the feed reports the holder active
 * (the Microsoft inactivity trap — the hard stop)" (C21.md § CODE; gate 1.8
 * point 4). */
export class ActiveHolderRefusedError extends Error {}

/** Gate 1.8 point 3: "A vendor call cannot be verified... Pending is an
 * honest state and it is used" — thrown when a caller asks this module to
 * treat an unverified vendor outcome as complete. */
export class VendorCallUnverifiedError extends Error {}

/** Gate 1.8 point 5: "Adobe auto-assignment is detected as on... Assignment
 * execution against Adobe halts and raises, because the pool arithmetic
 * underneath it is no longer trustworthy" (§ 1.4, § 1.8 point 5). */
export class AdobeAutoAssignmentDetectedError extends Error {}

/** G-6b (risks.md): "activity-reclaim pulls seats from live employees —
 * propose, never execute." `proposeActivityReclaim` is the only lawful entry
 * point for an activity-sourced signal; any caller reaching for an execute
 * path on that signal is refused here, not silently allowed. */
export class ActivityReclaimProposeOnlyError extends Error {}

/** One person holds at most one current seat of a product. A second assignment
 * is a loud conflict, never a second projection row that silently doubles billing. */
export class DuplicateAssignmentError extends Error {}

/** S12: no new seats inside the entitlement notice window, or after term_end,
 * without a renewal decision recorded as a later I period (S34). */
export class NoticeWindowAllocationError extends Error {}

/** S12 reads H: assignment is blocked on deprecated or retired (and on any
 * H state that is not active). */
export class ProductLifecycleRefusedError extends Error {}

/** N6/N7: a reclaim that needs a vendor adapter which is unprobed, unsupported
 * or still NEEDS_LIVE_WIRE is refused. The seat is not marked reclaimed. */
export class AbsentVendorAdapterError extends Error {}

/** Gate 1.8 point 3 applied to reclaim completion: incomplete or pending vendor
 * evidence is never upgraded to seat_reclaimed. */
export class UnverifiedReclaimError extends Error {}

// ---------------------------------------------------------------------------
// Vocabulary — acquisition lane, seat state, reclaim state, event kind are
// all N53-family numeric codes with no seed anywhere (checked against
// M02-code-table-seed.up.sql's full list: none of the licence vocabularies
// appear). This module reasons over the string aliases the corpus itself
// names and defers the integer behind each alias to an injected code table,
// exactly notification.ts's NotificationCodeTable seam.
// ---------------------------------------------------------------------------

export type LicenceVocabulary = 'acquisition_lane' | 'seat_event_kind' | 'reclaim_state';

export type LicenceCodeTable = Readonly<{
  codeFor(vocabulary: LicenceVocabulary, alias: string): number;
  aliasFor(vocabulary: LicenceVocabulary, code: number): string;
}>;

export function needsLiveWireLicenceCodeTable(): LicenceCodeTable {
  const refuse = (vocabulary: LicenceVocabulary): never => {
    throw new Error(
      `NEEDS_LIVE_WIRE / N53: code_alias integers for vocabulary '${vocabulary}' are not seeded by ` +
        'any applied migration (M02-code-table-seed.up.sql carries no acquisition_lane, ' +
        'seat_event_kind or reclaim_state rows). C21c\'s LLD-amended seed migration replaces this ' +
        'seam once the table-shape wire (C21.md blocker 2) closes.',
    );
  };
  return {
    codeFor: (vocabulary: LicenceVocabulary, _alias: string): number => refuse(vocabulary),
    aliasFor: (vocabulary: LicenceVocabulary, _code: number): string => refuse(vocabulary),
  };
}

/** "Three acquisition lanes exist, per the PRD" (§ 1.1a): OEM/bundled
 * (out of scope for pooling — asset-registry's), bought outright, and
 * subscription. Only the last two are seats in this service. */
export type AcquisitionLaneAlias = 'bought_outright' | 'subscription';

/** § 1.3's eight write-contract rows, by alias. */
export type SeatEventKindAlias =
  | 'seat_assigned'
  | 'assignment_blocked'
  | 'reclaim_proposed'
  | 'reclaim_confirmed'
  | 'suspend_executed'
  | 'token_revocation_executed'
  | 'seat_reclaimed'
  | 'reversal';

/** § 1.4: "a `reclaim_state_code` (code, never the word, per E1) whose alias
 * is `incomplete`" — the closed set of reclaim outcomes this module reasons
 * about. */
export type ReclaimStateAlias = 'pending' | 'incomplete' | 'complete';

// ---------------------------------------------------------------------------
// Actor / origin — mirrors request-workflow.ts's ActorRef shape exactly (same
// house pattern: actor_role_code and origin_system_code are bare integers
// with no FK, per M07-the-door.up.sql's own comment on the sibling C18
// partition — "their vocabularies are enumerated nowhere this component may
// mint them", N53's family, same as here).
// ---------------------------------------------------------------------------

export type LicenceActorRef = Readonly<{
  actor_employee_id: string | null;
  actor_role_code: number;
  origin_system_code: number;
}>;

// ---------------------------------------------------------------------------
// § 1.3 write contract — the seat event log. Row shapes transcribe only the
// "Carries" column's own field list per event kind, verbatim; no column is
// invented beyond what the corpus states. `licence_seat_event` itself is
// SCHEMA-PENDING (blocker 2) — these are TypeScript row shapes for an
// injected interface, never DDL.
// ---------------------------------------------------------------------------

export type SeatAssignedCarries = Readonly<{
  request_id: string;
  actor: LicenceActorRef;
  origin_system_code: number;
  product_id: string;
  person_id: string;
  vendor_call_outcome: 'verified' | 'pending';
  vendor_seat_external_id?: string;
  /** The source that decided this assignment (SOFTWARE_ASSIGNMENT_SOURCE),
   * recorded verbatim from the caller's own decision at write time. Replay
   * reads this field back; it never re-derives the source by guessing at
   * vendor_seat_external_id's string shape (a manually typed id can start
   * with the same prefix a pending vendor id uses). */
  assignment_source_code?: number;
}>;

export type AssignmentBlockedCarries = Readonly<{
  request_id: string;
  product_id: string;
  pool_position_at_refusal: number;
}>;

export type ReclaimProposedCarries = Readonly<{
  person_id: string;
  leaver_signal_id: string;
  snapshot_id: string;
  proposal_expires_at: string; // timestamptz UTC instant
}>;

export type ReclaimConfirmedCarries = Readonly<{
  person_id: string;
  confirmed_by: 'next_snapshot' | 'human_acknowledgement';
}>;

export type SuspendExecutedCarries = Readonly<{
  person_id: string;
  vendor_response: VendorCallResult;
}>;

export type TokenRevocationExecutedCarries = Readonly<{
  person_id: string;
  revoked: 'third_party_oauth_grants_and_sso_sessions';
  vendor_response: VendorCallResult;
}>;

export type SeatReclaimedCarries = Readonly<{
  person_id: string;
  product_id: string;
  resulting_pool_position: number;
}>;

export type ReversalCarries = Readonly<{
  corrects_event_id: string;
  product_id?: string;
  person_id?: string | null;
}>;

export type SeatEventCarries =
  | Readonly<{ event_kind: 'seat_assigned' } & SeatAssignedCarries>
  | Readonly<{ event_kind: 'assignment_blocked' } & AssignmentBlockedCarries>
  | Readonly<{ event_kind: 'reclaim_proposed' } & ReclaimProposedCarries>
  | Readonly<{ event_kind: 'reclaim_confirmed' } & ReclaimConfirmedCarries>
  | Readonly<{ event_kind: 'suspend_executed' } & SuspendExecutedCarries>
  | Readonly<{ event_kind: 'token_revocation_executed' } & TokenRevocationExecutedCarries>
  | Readonly<{ event_kind: 'seat_reclaimed' } & SeatReclaimedCarries>
  | Readonly<{ event_kind: 'reversal' } & ReversalCarries>;

export type SeatEventRow = SeatEventCarries &
  Readonly<{
    event_id: string;
    event_at: string; // timestamptz UTC instant
    recorded_at: string; // timestamptz UTC instant
  }>;

/** § 1.3: "A `licence_seat_current` projection is written inside the same
 * transaction as the event insert, is rebuildable by replay, and a replay
 * that produces a non-zero diff is an alarm rather than a chore." Field
 * shape is the S2/S12 data-contract four-tuple C21.md's blocker 2 quotes
 * verbatim: `(product_id, vendor_seat_external_id, assigned_at,
 * assignment_source_code)`. C21.md records this as an open tension against
 * `external_identity`'s own rule that vendor identifiers are never domain
 * columns — this module only reads/writes the projection through an
 * injected interface, and never emits DDL, so the tension is C21c's to
 * resolve, not this module's. */
export type LicenceSeatCurrentRow = Readonly<{
  product_id: string;
  vendor_seat_external_id: string;
  assigned_at: string; // timestamptz UTC instant
  assignment_source_code: number;
}>;

// ---------------------------------------------------------------------------
// § 1.2 read contract — six reads, "no request path calls a vendor API."
// ---------------------------------------------------------------------------

export type FreePool = Readonly<{
  product_id: string;
  seats_owned: number;
  seats_assigned: number;
  /** M48 provider obligations remain reserved until verified finalization. */
  seats_reserved?: number;
  seats_free: number;
  computed_at: string; // timestamptz UTC instant
}>;

export type SeatsByPersonRow = Readonly<{
  product_id: string;
  vendor_seat_external_id: string;
  assigned_at: string;
  assignment_source_code: number;
}>;

export type OrphanSeat = Readonly<{
  product_id: string;
  person_id: string;
  vendor_seat_external_id: string;
  /** "holder is inactive, date_of_exit has passed, or no live person record
   * at all" (§ 1.2). */
  orphan_reason: 'holder_inactive' | 'date_of_exit_passed' | 'no_live_person_record';
}>;

export type VendorDrift = Readonly<{
  vendor_code: 'google_workspace' | 'microsoft_365' | 'adobe';
  product_id: string;
  /** Written by the reconcile job (§ 1.2): a diff between vendor-reported
   * assignment and our own event-log truth, never a pool adjustment. */
  diff_description: string;
  detected_at: string;
}>;

export type ReclaimReadiness = Readonly<{
  person_id: string;
  product_id: string;
  reclaim_state_code: number;
  reclaim_state_alias: ReclaimStateAlias;
  outstanding_steps: readonly ('suspend' | 'revoke_third_party_grants_and_sso' | 'reclaim_seat' | 'verify_read_back')[];
}>;

/** § 1.2's mandatory input, gate 1.8 point 1: "last_successful_sync_at,
 * active_row_count, breaker_state_code, snapshot_age_seconds, and the count
 * of rows currently at status = 'missing'" — the field list is verbatim, no
 * field added or renamed. "This is a mandatory input, not an optional one:
 * gate 1.8 point 1 refuses reclamation against a stale feed, and until this
 * read exists that gate is an assertion with nothing behind it." */
export type PeopleFeedHealth = Readonly<{
  last_successful_sync_at: string | null;
  active_row_count: number;
  breaker_state_code: number;
  snapshot_age_seconds: number;
  missing_status_row_count: number;
}>;

/** `Omit` over a discriminated union collapses to the shared-keys-only branch
 * (TS's `keyof` of a union is the intersection of member keys), which would
 * silently drop each event kind's own carried fields. This distributes the
 * omission per union member instead, so `insertSeatEvent` still requires
 * exactly the § 1.3 fields for whichever `event_kind` the caller passes. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type LicenceEngineDb = Readonly<{
  transaction<T>(fn: (tx: LicenceEngineDb) => Promise<T>): Promise<T>;
  insertSeatEvent(row: DistributiveOmit<SeatEventRow, 'event_id'>): Promise<SeatEventRow>;
  listSeatEvents(product_id: string, person_id?: string): Promise<readonly SeatEventRow[]>;
  upsertSeatCurrent(row: LicenceSeatCurrentRow): Promise<void>;
  removeSeatCurrent(product_id: string, vendor_seat_external_id: string): Promise<void>;
  getFreePool(product_id: string): Promise<FreePool>;
  getSeatsByPerson(person_id: string): Promise<readonly SeatsByPersonRow[]>;
  getOrphanSeats(): Promise<readonly OrphanSeat[]>;
  getVendorDrift(vendor_code: VendorDrift['vendor_code']): Promise<readonly VendorDrift[]>;
  getReclaimReadiness(person_id: string): Promise<readonly ReclaimReadiness[]>;
}>;

/** The honest-empty default (blocker 2 — verified against
 * migrations/*.up.sql: no `licence_seat_event`, `licence_seat_current` or
 * `product_term` table exists in any applied wave; M07's own header names
 * the licence-engine partition a sibling that "are NOT here"). Every
 * persistence method throws at the db boundary; this module's pure logic
 * (the gate refusals, the renewal-deadline calculation) runs regardless,
 * exactly notification.ts's needsLiveWireDeliveryDb pattern. */
export function needsLiveWireLicenceEngineDb(): LicenceEngineDb {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE: licence-engine tables unapplied — no migration wave carries ' +
        '`licence_seat_event`, `licence_seat_current` or `product_term` (verified against ' +
        'migrations/*.up.sql; M07-the-door.up.sql\'s own header: "licence-engine and notification ' +
        'partitions are siblings and are NOT here"). C21c lands them once the LLD amendment ' +
        '(C21.md blocker 2) states the shapes.',
    );
  };
  return {
    transaction: async <T>(fn: (tx: LicenceEngineDb) => Promise<T>): Promise<T> => fn(needsLiveWireLicenceEngineDb()),
    insertSeatEvent: async (): Promise<SeatEventRow> => refuse(),
    listSeatEvents: async (): Promise<readonly SeatEventRow[]> => refuse(),
    upsertSeatCurrent: async (): Promise<void> => refuse(),
    removeSeatCurrent: async (): Promise<void> => refuse(),
    getFreePool: async (): Promise<FreePool> => refuse(),
    getSeatsByPerson: async (): Promise<readonly SeatsByPersonRow[]> => refuse(),
    getOrphanSeats: async (): Promise<readonly OrphanSeat[]> => refuse(),
    getVendorDrift: async (): Promise<readonly VendorDrift[]> => refuse(),
    getReclaimReadiness: async (): Promise<readonly ReclaimReadiness[]> => refuse(),
  };
}

// ---------------------------------------------------------------------------
// The people-feed health read (§ 1.2's mandatory input) and the people
// reader orphan detection joins through. Both injected — this module never
// calls hrms or people-read's storage directly, matching § 1.6's
// dependency line: people-read is REUSE, "a second client is not built".
// ---------------------------------------------------------------------------

export type PeopleFeedHealthReader = Readonly<{
  getPeopleFeedHealth(): Promise<PeopleFeedHealth>;
}>;

export function needsLiveWirePeopleFeedHealthReader(): PeopleFeedHealthReader {
  return {
    getPeopleFeedHealth: async (): Promise<PeopleFeedHealth> => {
      throw new Error(
        'NEEDS_LIVE_WIRE: the people-feed health read is sync-health "extended to cover the upstream ' +
          'hrms sync and not only this service\'s own licence jobs" (licences-and-notification.md ' +
          '§ 1.2) — that extension is unbuilt (sync-health.ts\'s getFeedHealth answers per-source, not ' +
          'this five-field shape). Gate 1.8 point 1 is an assertion with nothing behind it until this ' +
          'read exists.',
      );
    },
  };
}

/** Per-vendor reclaim latency and verification method (§ 1.4: "Slack SCIM in
 * minutes, Salesforce manual, Zoom in weeks... configuration, so a slow
 * vendor produces a pending row rather than a false completion"). Values are
 * N6 — Phase 1 empirical probing, never assumed. */
export type ReclaimLatencyPolicy = Readonly<{
  maxLatencySecondsFor(vendor_code: VendorDrift['vendor_code'], product_id: string): number | null;
}>;

export function needsLiveWireReclaimLatencyPolicy(): ReclaimLatencyPolicy {
  return {
    maxLatencySecondsFor(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE / N6: per-product reclaim latency and verification method are configuration ' +
          '(§ 1.4) — Slack SCIM in minutes, Salesforce manual, Zoom in weeks — resolved by Phase 1 ' +
          'empirical probing against the live admin APIs, never assumed from documentation.',
      );
    },
  };
}

/** The maximum acceptable people-feed snapshot age (N17's family): "a policy
 * dial owned alongside the other staleness thresholds in sync-health. Do not
 * invent a value; gate 1.8 point 1 has no number until it exists" (§ Open
 * items). */
export type SnapshotAgePolicy = Readonly<{ maxSnapshotAgeSeconds(): number }>;

export function needsLiveWireSnapshotAgePolicy(): SnapshotAgePolicy {
  return {
    maxSnapshotAgeSeconds(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE / N17: the maximum acceptable people-feed snapshot age has no number in any ' +
          'source (licences-and-notification.md § Open items: "Do not invent a value; gate 1.8 point 1 ' +
          'has no number until it exists").',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// The vendor seam — gotcha 6.1's own bookkeeping shape is OUR integration-
// call table, not a vendor field name: "(idempotency_key UNIQUE, system,
// payload, status, attempts, last_error)". Every adapter method below is
// domain-verb named (assign/suspend/revoke/reclaim/read-back), never a
// vendor payload shape, and every default implementation throws
// NEEDS_LIVE_WIRE — "the field list is proved against the live admin APIs
// before the integration is written, not assumed from documentation" (§ 1.2).
// ---------------------------------------------------------------------------

/** gotcha § 6.1, transcribed verbatim: "integration-call table
 * (idempotency_key UNIQUE, system, payload, status, attempts, last_error)".
 * `payload` is opaque — its shape is whatever the eventual vendor call sent,
 * never assumed here. */
export type VendorCallResult = Readonly<{
  idempotency_key: string;
  status: 'pending' | 'verified' | 'failed';
  attempts: number;
  last_error: string | null;
}>;

export type GoogleWorkspaceAdapter = Readonly<{
  assignSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  suspendAccount(idempotency_key: string, person_id: string): Promise<VendorCallResult>;
  /** § 1.4 step 2: "Explicitly revoke third-party OAuth grants and downstream
   * SSO sessions." N7: "Google's specific third-party OAuth revocation
   * endpoints and whether the grant list is enumerable." */
  revokeThirdPartyGrantsAndSso(idempotency_key: string, person_id: string): Promise<VendorCallResult>;
  reclaimSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  /** § 1.4 step 4: "Read back and verify each of the above." */
  verifyReadBack(idempotency_key: string): Promise<VendorCallResult>;
}>;

export function needsLiveWireGoogleWorkspaceAdapter(): GoogleWorkspaceAdapter {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE / N6, N7: Google Workspace admin API field names, auth modes, rate limits, the ' +
        'specific third-party OAuth revocation endpoints, and whether the grant list is enumerable — ' +
        '"proved against the live admin APIs before the integration is written, not assumed from ' +
        'documentation" (§ 1.2). No adapter ships a live call before N6/N7 close (C21.md § PLACEMENT).',
    );
  };
  return {
    assignSeat: async (): Promise<VendorCallResult> => refuse(),
    suspendAccount: async (): Promise<VendorCallResult> => refuse(),
    revokeThirdPartyGrantsAndSso: async (): Promise<VendorCallResult> => refuse(),
    reclaimSeat: async (): Promise<VendorCallResult> => refuse(),
    verifyReadBack: async (): Promise<VendorCallResult> => refuse(),
  };
}

export type MicrosoftAdapter = Readonly<{
  assignSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  reclaimSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  /** § 1.4: "our pool math is computed from our own event log and never from
   * a vendor-reported free count" — this read exists ONLY for the reconcile
   * job's diff against our own truth, never for pool arithmetic. */
  getVendorReportedFreeSeatCount(product_id: string): Promise<number>;
}>;

export function needsLiveWireMicrosoftAdapter(): MicrosoftAdapter {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE / N6: Microsoft 365 admin API field names, auth modes, rate limits and the ' +
        'activity-reclaim detection read are proved against the live admin API before the ' +
        'integration is written, not assumed from documentation (§ 1.2, § 1.6).',
    );
  };
  return {
    assignSeat: async (): Promise<VendorCallResult> => refuse(),
    reclaimSeat: async (): Promise<VendorCallResult> => refuse(),
    getVendorReportedFreeSeatCount: async (): Promise<number> => refuse(),
  };
}

export type AdobeAdapter = Readonly<{
  assignSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  reclaimSeat(idempotency_key: string, product_id: string, person_id: string): Promise<VendorCallResult>;
  /** Gate 1.8 point 5's own predicate: "Vendor auto-assignment stays OFF... a
   * reconcile job treats any Adobe assignment with no matching approval in
   * our request log as an exception" (§ 1.4). */
  isAutoAssignmentOn(): Promise<boolean>;
}>;

export function needsLiveWireAdobeAdapter(): AdobeAdapter {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE / N6: Adobe admin API field names, auth modes and rate limits are proved ' +
        'against the live admin API before the integration is written, not assumed from ' +
        'documentation (§ 1.2, § 1.6).',
    );
  };
  return {
    assignSeat: async (): Promise<VendorCallResult> => refuse(),
    reclaimSeat: async (): Promise<VendorCallResult> => refuse(),
    isAutoAssignmentOn: async (): Promise<boolean> => refuse(),
  };
}

// ---------------------------------------------------------------------------
// Per-seat unit price (N40) — integer paise, currency, FX where the invoice
// was not INR. Values are NEEDS_LIVE_WIRE; the shape follows shared/money.ts.
// ---------------------------------------------------------------------------

export type SeatUnitPrice = Readonly<{
  unit_price: Money;
  fx_rate: string | null;
  fx_date: string | null;
}>;

export type SeatPricingReader = Readonly<{ getSeatUnitPrice(product_id: string): Promise<SeatUnitPrice> }>;

export function needsLiveWireSeatPricingReader(): SeatPricingReader {
  return {
    getSeatUnitPrice: async (): Promise<SeatUnitPrice> => {
      throw new Error(
        'NEEDS_LIVE_WIRE / N40: per-seat unit price, currency and FX come from the contract or ' +
          'invoice, never a hand-typed list price (§ 1.2). Not populated by any source today.',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// The audit-log obligation (§ 1.6: "Every write carries the license-engine ` +
// service identity, distinct from a human actor"). No code table seeds a
// licence-engine action_code/entity_type_code, so — exactly notification.ts's
// needsLiveWireAuditSink — this module never calls audit-log.ts's
// recordAuditEvent directly with invented codes; it exposes an injected,
// optional sink the caller wires once those codes exist.
// ---------------------------------------------------------------------------

export type AuditSink = Readonly<{
  recordSeatEvent(input: Readonly<{ event: SeatEventRow; event_at: Date }>): Promise<void>;
}>;

export function needsLiveWireAuditSink(): AuditSink {
  return {
    recordSeatEvent: async (): Promise<void> => {
      throw new Error(
        'NEEDS_LIVE_WIRE: licence-engine -> audit-log action_code/entity_type_code are not enumerated ' +
          "by any applied code-table seed — audit-log.ts's recordAuditEvent needs both to record this " +
          `service's ${LICENCE_ENGINE_AUDIT_ACTOR_NAME} actor write (service_identity_code 20, ` +
          'M02-code-table-seed.up.sql:121; lld-services.md § licence-engine naming rule).',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// assignSeat — lld-services.md § licence-engine, verbatim contract.
// ---------------------------------------------------------------------------

export type AssignSeatInput = Readonly<{
  request_id: string;
  product_id: string;
  person_id: string;
  actor: LicenceActorRef;
  now?: Date;
  vendor_seat_external_id?: string;
  assignment_source_code?: number;
}>;

export type AssignmentResult = Readonly<{
  event: SeatEventRow;
  pool: FreePool;
}>;

export type AssignSeatDeps = Readonly<{
  db: LicenceEngineDb;
  auditSink?: AuditSink;
}>;

/** `assignSeat(request_id, product_code, person_id): AssignmentResult`
 * (lld-services.md § licence-engine). `request_id` NOT NULL on the
 * assignment event — throws NoApprovedRequestError on any assignment
 * instruction carrying no approved request id; the refusal "holds for an
 * administrator and for a joiner with an obviously free seat waiting."
 * Idempotency root is the request id, supplied by request-workflow. Throws
 * PoolEmptyError when `seats_free = 0` — writes the assignment-blocked
 * event with the pool position at refusal and hands a purchase-required
 * signal back to the caller (request-workflow owns raising the PO), never a
 * quiet over-assignment. */
export async function assignSeat(deps: AssignSeatDeps, input: AssignSeatInput): Promise<AssignmentResult> {
  if (!input.request_id) {
    throw new NoApprovedRequestError(
      "NoApprovedRequestError: licence-engine rejects any assignment instruction carrying no approved " +
        "request_id — this holds for an administrator and for a joiner with an obviously free seat " +
        "waiting; there is no side-channel issuance path (§ 1.1, gate 1.8 point 2).",
    );
  }

  return deps.db.transaction(async (tx: LicenceEngineDb): Promise<AssignmentResult> => {
    const now = input.now ?? new Date();
    const held = await tx.getSeatsByPerson(input.person_id);
    if (held.some((seat) => seat.product_id === input.product_id)) {
      throw new DuplicateAssignmentError(
        `DuplicateAssignmentError: person '${input.person_id}' already holds a current seat for product '${input.product_id}'.`,
      );
    }
    const pool = await tx.getFreePool(input.product_id);

    if (pool.seats_free <= 0) {
      const blockedEvent = await tx.insertSeatEvent({
        event_kind: 'assignment_blocked',
        request_id: input.request_id,
        product_id: input.product_id,
        pool_position_at_refusal: pool.seats_free,
        event_at: now.toISOString(),
        recorded_at: now.toISOString(),
      });
      if (deps.auditSink) {
        await deps.auditSink.recordSeatEvent({ event: blockedEvent, event_at: now });
      }
      throw new PoolEmptyError(
        `PoolEmptyError: seats_free = 0 for product '${input.product_id}' — a loud refusal, never a ` +
          'quiet over-assignment. The assignment-blocked event is written with the pool position at ' +
          'refusal; the purchase-required signal is this thrown error, handed back to request-workflow, ' +
          'which owns raising the PO (§ 1.3, gate 1.8 point 2a).',
      );
    }

    const event = await tx.insertSeatEvent({
      event_kind: 'seat_assigned',
      request_id: input.request_id,
      actor: input.actor,
      origin_system_code: input.actor.origin_system_code,
      product_id: input.product_id,
      person_id: input.person_id,
      vendor_call_outcome: 'pending',
      ...(input.vendor_seat_external_id ? { vendor_seat_external_id: input.vendor_seat_external_id } : {}),
      ...(input.assignment_source_code !== undefined ? { assignment_source_code: input.assignment_source_code } : {}),
      event_at: now.toISOString(),
      recorded_at: now.toISOString(),
    });

    if (deps.auditSink) {
      await deps.auditSink.recordSeatEvent({ event, event_at: now });
    }

    // "The free-seat count is computed from that projection, never an
    // incrementing counter and never a vendor-reported free count" (§ 1.3) —
    // re-read after the append so the caller sees the post-assignment truth.
    const poolAfter = await tx.getFreePool(input.product_id);
    return { event, pool: poolAfter };
  });
}

// ---------------------------------------------------------------------------
// reclaimSeat — "a checklist, not a call; suspension is not revocation"
// (§ 1.4). Four steps, all must verify before the seat is marked reclaimed.
// ---------------------------------------------------------------------------

export type ReclaimSeatInput = Readonly<{
  person_id: string;
  product_id: string;
  actor: LicenceActorRef;
  now?: Date;
}>;

export type ReclaimSeatDeps = Readonly<{
  db: LicenceEngineDb;
  peopleFeedHealth: PeopleFeedHealthReader;
  snapshotAgePolicy: SnapshotAgePolicy;
  isHolderActive: (person_id: string) => Promise<boolean>;
  google: GoogleWorkspaceAdapter;
  auditSink?: AuditSink;
}>;

export type ReclaimResult = Readonly<{
  reclaim_state_alias: ReclaimStateAlias;
  outstanding_steps: readonly ('suspend' | 'revoke_third_party_grants_and_sso' | 'reclaim_seat' | 'verify_read_back')[];
  events: readonly SeatEventRow[];
}>;

/** `reclaimSeat(person_id): ReclaimResult` (C21.md § CODE). Google
 * reclamation completes only when all four steps verify: (1) suspend the
 * account; (2) explicitly revoke third-party OAuth grants and downstream SSO
 * sessions; (3) reclaim the seat; (4) read back and verify each of the
 * above. A run that stops partway is recorded with a `reclaim_state_code`
 * whose alias is `incomplete`, lands in S8 with the outstanding step named,
 * and is retried; it is never rendered as finished.
 *
 * `throws StaleFeedRefusedError` when the mandatory people-feed health read
 * fails any of its three independent predicates (§ 1.2, gate 1.8 point 1):
 * snapshot age past the maximum, breaker open, or an implausible
 * `active_row_count` move. `throws ActiveHolderRefusedError` when the feed
 * reports the holder active (the Microsoft inactivity trap — the hard
 * stop, gate 1.8 point 4). */
export async function reclaimSeat(deps: ReclaimSeatDeps, input: ReclaimSeatInput): Promise<ReclaimResult> {
  const now = input.now ?? new Date();

  // Gate 1.8 point 1 — the mandatory people-feed health read, three
  // independent predicates, each alone suppresses reclamation (§ 1.2, § 1.8).
  const health = await deps.peopleFeedHealth.getPeopleFeedHealth();
  const maxAgeSeconds = deps.snapshotAgePolicy.maxSnapshotAgeSeconds();
  const BREAKER_STATE_OPEN_PLACEHOLDER_MEANS_NEEDS_A_CODE_TABLE = health.breaker_state_code;
  if (health.snapshot_age_seconds > maxAgeSeconds) {
    throw new StaleFeedRefusedError(
      `StaleFeedRefusedError: people-feed snapshot is ${health.snapshot_age_seconds}s old, past the ` +
        `${maxAgeSeconds}s maximum — no reclamation of any kind runs against an unverified snapshot; ` +
        'it queues and is reported on S8 (§ 1.2, gate 1.8 point 1).',
    );
  }
  if (BREAKER_STATE_OPEN_PLACEHOLDER_MEANS_NEEDS_A_CODE_TABLE !== 0) {
    // breaker_state_code's integer-to-alias mapping is N53 (needsLiveWireLicenceCodeTable);
    // this module treats any non-zero code as "not verified closed" rather
    // than guess which integer means open, per gate 1.8 point 1.
    throw new StaleFeedRefusedError(
      'StaleFeedRefusedError: people-feed breaker_state_code is non-zero (not verified closed); no ' +
        'reclamation runs against a tripped or unresolved breaker (§ 1.2, gate 1.8 point 1). The ' +
        'breaker_state_code -> alias mapping is N53 and is not guessed here.',
    );
  }
  if (health.missing_status_row_count > health.active_row_count) {
    throw new StaleFeedRefusedError(
      'StaleFeedRefusedError: people-feed reports more rows at status=missing than active rows — an ' +
        'implausible active_row_count move that independently suppresses reclamation (§ 1.2, gate 1.8 ' +
        'point 1).',
    );
  }

  // Gate 1.8 point 4 — the Microsoft trap, the hard stop.
  const active = await deps.isHolderActive(input.person_id);
  if (active) {
    throw new ActiveHolderRefusedError(
      `ActiveHolderRefusedError: the people feed reports '${input.person_id}' active — a reclaim would ` +
        'take the seat of a person the feed reports active, the Microsoft inactivity trap and a hard ' +
        'stop into the exception queue (§ 1.4, gate 1.8 point 4).',
    );
  }

  return deps.db.transaction(async (tx: LicenceEngineDb): Promise<ReclaimResult> => {
    const events: SeatEventRow[] = [];
    const outstanding: ('suspend' | 'revoke_third_party_grants_and_sso' | 'reclaim_seat' | 'verify_read_back')[] = [];

    const idempotencyKey = `reclaim:${input.product_id}:${input.person_id}:${now.toISOString()}`;

    const suspendResult = await deps.google.suspendAccount(idempotencyKey, input.person_id);
    if (suspendResult.status !== 'verified') outstanding.push('suspend');
    const suspendEvent = await tx.insertSeatEvent({
      event_kind: 'suspend_executed',
      person_id: input.person_id,
      vendor_response: suspendResult,
      event_at: now.toISOString(),
      recorded_at: now.toISOString(),
    });
    events.push(suspendEvent);

    if (suspendResult.status === 'verified') {
      const revokeResult = await deps.google.revokeThirdPartyGrantsAndSso(idempotencyKey, input.person_id);
      if (revokeResult.status !== 'verified') outstanding.push('revoke_third_party_grants_and_sso');
      const revokeEvent = await tx.insertSeatEvent({
        event_kind: 'token_revocation_executed',
        person_id: input.person_id,
        revoked: 'third_party_oauth_grants_and_sso_sessions',
        vendor_response: revokeResult,
        event_at: now.toISOString(),
        recorded_at: now.toISOString(),
      });
      events.push(revokeEvent);

      if (revokeResult.status === 'verified') {
        const reclaimResult = await deps.google.reclaimSeat(idempotencyKey, input.product_id, input.person_id);
        if (reclaimResult.status !== 'verified') outstanding.push('reclaim_seat');

        if (reclaimResult.status === 'verified') {
          const readBack = await deps.google.verifyReadBack(idempotencyKey);
          if (readBack.status !== 'verified') outstanding.push('verify_read_back');

          if (readBack.status === 'verified') {
            const poolAfter = await tx.getFreePool(input.product_id);
            const reclaimedEvent = await tx.insertSeatEvent({
              event_kind: 'seat_reclaimed',
              person_id: input.person_id,
              product_id: input.product_id,
              resulting_pool_position: poolAfter.seats_free + 1,
              event_at: now.toISOString(),
              recorded_at: now.toISOString(),
            });
            events.push(reclaimedEvent);
          }
        } else {
          outstanding.push('verify_read_back');
        }
      } else {
        outstanding.push('reclaim_seat', 'verify_read_back');
      }
    } else {
      outstanding.push('revoke_third_party_grants_and_sso', 'reclaim_seat', 'verify_read_back');
    }

    if (deps.auditSink) {
      for (const event of events) {
        await deps.auditSink.recordSeatEvent({ event, event_at: now });
      }
    }

    // "A run that stops partway is recorded... and is retried; it is never
    // rendered as finished" (§ 1.4).
    const reclaim_state_alias: ReclaimStateAlias = outstanding.length === 0 ? 'complete' : 'incomplete';
    return { reclaim_state_alias, outstanding_steps: outstanding, events };
  });
}

// ---------------------------------------------------------------------------
// proposeActivityReclaim — G-6b: "activity-reclaim pulls seats from live
// employees — propose, never execute." This is the ONLY lawful entry point
// for a Microsoft activity-inactivity signal (§ 1.4: "our pool math is
// computed from our own event log and never from a vendor-reported free
// count... the reconcile job specifically looks for a seat that the vendor
// freed while people-read still reports the holder active, and files that as
// an exception on S8 rather than as a pool increment. A human decides
// whether the seat is genuinely free. No automation re-provisions or
// releases on Microsoft's inactivity signal.")
// ---------------------------------------------------------------------------

export type ActivityReclaimProposal = Readonly<{
  product_id: string;
  person_id: string;
  vendor_code: 'microsoft_365';
  filed_as: 'exception';
  detected_at: string;
  reason: string;
}>;

/** Files the vendor-freed-while-active signal as an S8 exception row and
 * returns the proposal — it never mutates pool state and never calls
 * reclaimSeat. `throws ActivityReclaimProposeOnlyError` if a caller passes
 * `execute: true`, which this function has no lawful way to honour (G-6b). */
export function proposeActivityReclaim(
  input: Readonly<{ product_id: string; person_id: string; detected_at: Date; execute?: boolean }>,
): ActivityReclaimProposal {
  if (input.execute === true) {
    throw new ActivityReclaimProposeOnlyError(
      'ActivityReclaimProposeOnlyError: activity-reclaim pulls seats from live employees — propose, ' +
        'never execute (risks.md § G-6b). No automation re-provisions or releases on Microsoft\'s ' +
        'inactivity signal (§ 1.4); a human decides whether the seat is genuinely free.',
    );
  }
  return {
    product_id: input.product_id,
    person_id: input.person_id,
    vendor_code: 'microsoft_365',
    filed_as: 'exception',
    detected_at: input.detected_at.toISOString(),
    reason:
      'Microsoft reports this seat freed by activity-inactivity while people-read still reports the ' +
      'holder active — filed as an exception on S8, never as a pool increment (§ 1.4).',
  };
}

// ---------------------------------------------------------------------------
// assertAdobeAssignable — gate 1.8 point 5: "Adobe auto-assignment is
// detected as on. Assignment execution against Adobe halts and raises,
// because the pool arithmetic underneath it is no longer trustworthy."
// ---------------------------------------------------------------------------

export async function assertAdobeAssignable(adobe: AdobeAdapter): Promise<void> {
  const autoOn = await adobe.isAutoAssignmentOn();
  if (autoOn) {
    throw new AdobeAutoAssignmentDetectedError(
      'AdobeAutoAssignmentDetectedError: Adobe vendor auto-assignment is detected as on — assignment ' +
        'execution against Adobe halts and raises, because the pool arithmetic underneath it is no ' +
        'longer trustworthy (§ 1.4, gate 1.8 point 5). Vendor auto-assignment stays OFF by policy.',
    );
  }
}

// ---------------------------------------------------------------------------
// verifyVendorCall — gate 1.8 point 3: "A vendor call cannot be verified. No
// unverified outcome is written as complete. Pending is an honest state and
// it is used." A timeout is never recorded as a success (§ 1.3).
// ---------------------------------------------------------------------------

/** `throws VendorCallUnverifiedError` if a caller tries to treat a
 * non-`verified` `VendorCallResult` as complete. This is the mechanical
 * enforcement of gotcha § 6.1's rule and gate 1.8 point 3: a `pending` or
 * `failed` outcome is never silently upgraded. */
export function verifyVendorCall(result: VendorCallResult): VendorCallResult {
  if (result.status !== 'verified') {
    throw new VendorCallUnverifiedError(
      `VendorCallUnverifiedError: vendor call '${result.idempotency_key}' is '${result.status}', not ` +
        "'verified' — a vendor call that cannot be verified is never written as complete; pending is " +
        'an honest state and it is used, and a timeout is never recorded as a success (§ 1.3, gate 1.8 ' +
        'point 3).',
    );
  }
  return result;
}

// ---------------------------------------------------------------------------
// § 1.1a — product_term, the renewal clock. This service owns the clock;
// reminder-engine owns the chase. Row shape transcribed verbatim from the
// column tuple § 1.1a states; every value is N41 ("do not populate this
// table from a vendor console screenshot; the contract is the authority").
// ---------------------------------------------------------------------------

/** `product_term (product_id, term_start date, term_end date,
 * renewal_type_code, auto_renew boolean, notice_period_days, seats_contracted,
 * document_id, valid_from, valid_to)` — § 1.1a, verbatim column tuple.
 * Effective dated per gotchas § 2.4. `document_id` points at the contract in
 * `invoice-store`. Every value is N41 — this type describes the shape the
 * corpus states, not a table this module creates (blocker 2). */
export type ProductTermRow = Readonly<{
  product_id: string;
  term_start: string; // date
  term_end: string; // date
  renewal_type_code: number;
  auto_renew: boolean;
  notice_period_days: number;
  seats_contracted: number;
  document_id: string;
  valid_from: string; // date
  valid_to: string | null; // date
}>;

export type ProductTermReader = Readonly<{ getProductTerm(product_id: string): Promise<ProductTermRow | null> }>;

export function needsLiveWireProductTermReader(): ProductTermReader {
  return {
    getProductTerm: async (): Promise<ProductTermRow | null> => {
      throw new Error(
        'NEEDS_LIVE_WIRE / N41: every value in product_term. No locked source names a term, a renewal ' +
          'date, an auto_renew setting or a notice period for any product; do not populate this table ' +
          'from a vendor console screenshot, the contract is the authority (§ 1.1a).',
      );
    },
  };
}

/** "The notice deadline, not the end date, is what the ladder counts down
 * to" (§ 1.1a). `term_end` minus `notice_period_days`, computed in the
 * Asia/Kolkata module (india-time.ts), calendar-date arithmetic, never UTC
 * instant arithmetic that could shift across the IST offset. Pure function —
 * takes an already-resolved `ProductTermRow`, never reaches for a value
 * itself (N41 stays the caller's problem, resolved through
 * needsLiveWireProductTermReader or a real reader once N41 closes). */
export function noticeDeadline(term: Pick<ProductTermRow, 'term_end' | 'notice_period_days'>): string {
  const { year, month, day } = parseIndiaDate(term.term_end);
  const asUtcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  asUtcNoon.setUTCDate(asUtcNoon.getUTCDate() - term.notice_period_days);
  return indiaDateFromInstant(asUtcNoon);
}

/** § 1.1a failure mode: "A renewal that passes its notice deadline unreviewed
 * is itself an exception row, not a silent success." Pure predicate; the
 * caller wires the exception-queue write once that seam exists. */
export function noticeDeadlinePassedUnreviewed(
  term: Pick<ProductTermRow, 'term_end' | 'notice_period_days'>,
  reviewed: boolean,
  now: Date,
): boolean {
  if (reviewed) return false;
  const deadline = noticeDeadline(term);
  return indiaDateFromInstant(now) > deadline;
}

/** Allocation gate used by the software portal. A missing term is N41 — this
 * function does not invent a window and does not refuse on absence; the caller
 * shows the gap. A present term whose notice deadline or term_end has been
 * reached without a later I period is a loud refusal (S12 / E contract state). */
export function assertNoticeWindowAllowsAssignment(
  term: Pick<ProductTermRow, 'term_end' | 'notice_period_days'> | null,
  now: Date,
  hasRenewalDecision: boolean,
): void {
  if (term === null) return;
  if (hasRenewalDecision) return;
  const today = indiaDateFromInstant(now);
  if (today > term.term_end) {
    throw new NoticeWindowAllocationError(
      `NoticeWindowAllocationError: product term ended ${term.term_end}; no new seats without a renewal period on S34.`,
    );
  }
  const deadline = noticeDeadline(term);
  if (today >= deadline) {
    throw new NoticeWindowAllocationError(
      `NoticeWindowAllocationError: notice deadline ${deadline} has been reached for term_end ${term.term_end}; no new seats without a renewal decision on S34.`,
    );
  }
}

/** Rebuild assigned seats from the append-only event log. A non-zero diff
 * against licence_seat_current is an alarm, not a silent rewrite (§ 1.3). */
export type ReplayedSeat = Readonly<{
  product_id: string;
  person_id: string;
  request_id: string | null;
  assigned_at: string;
  source_event_id: string;
  vendor_seat_external_id: string | null;
  assignment_source_code: number | null;
}>;

export type LicenceReplay = Readonly<{
  seats: readonly ReplayedSeat[];
  unreconstructible: boolean;
}>;

function snapshotFromAssignment(event: SeatEventRow): ReplayedSeat | null {
  if (event.event_kind !== 'seat_assigned') return null;
  const vendor = event.vendor_seat_external_id;
  const source = event.assignment_source_code;
  if (typeof vendor !== 'string' || vendor.length === 0 || typeof source !== 'number') return null;
  return {
    product_id: event.product_id,
    person_id: event.person_id,
    request_id: event.request_id,
    assigned_at: event.event_at,
    source_event_id: event.event_id,
    vendor_seat_external_id: vendor,
    assignment_source_code: source,
  };
}

/** Reversal never undoes-in-place; it removes the corrected event from the
 * surviving set and replays everything else in order (§ 1.3: "derive the
 * projection from surviving events", not a stack-based undo — a stack keyed
 * only by (product_id, person_id) pops whichever reclaim is on top, which is
 * wrong the moment two reclaims land on the same key and the older one is
 * reversed). A `seat_assigned` arriving while its key is already held (a
 * reclaim reversal restoring an assignment a newer assignment has since
 * replaced) is unreconstructible — it never silently overwrites the newer
 * holder. A reversal of a reversal is refused by the caller (S32 single
 * successor), never modeled here. */
export function replayLicenceProjection(events: readonly SeatEventRow[]): LicenceReplay {
  const ordered = events.map((event, index) => ({ event, index })).sort((a, b) => {
    const byTime = a.event.event_at.localeCompare(b.event.event_at);
    if (byTime !== 0) return byTime;
    const byRecorded = a.event.recorded_at.localeCompare(b.event.recorded_at);
    if (byRecorded !== 0) return byRecorded;
    return a.index - b.index;
  }).map((row) => row.event);

  // rigor: small — corrective pass on grok-software's own reversal replay, allowlisted file
  const corrected = new Map<string, SeatEventRow>();
  for (const event of ordered) {
    if (event.event_kind === 'reversal') {
      const prior = ordered.find((candidate) => candidate.event_id === event.corrects_event_id);
      if (prior) corrected.set(event.corrects_event_id, prior);
    }
  }
  const survivors = ordered.filter((event) => event.event_kind !== 'reversal' && !corrected.has(event.event_id));

  const seats = new Map<string, ReplayedSeat>();
  let unreconstructible = false;
  for (const event of survivors) {
    if (event.event_kind === 'seat_assigned') {
      const key = `${event.product_id}|${event.person_id}`;
      if (seats.has(key)) {
        unreconstructible = true;
        continue;
      }
      const snapshot = snapshotFromAssignment(event);
      if (!snapshot) unreconstructible = true;
      else seats.set(key, snapshot);
    } else if (event.event_kind === 'seat_reclaimed') {
      seats.delete(`${event.product_id}|${event.person_id}`);
    }
  }

  // A reversed seat_reclaimed only restores a seat that a surviving
  // seat_assigned actually put back at that key — a reclaim with no
  // reconstructible predecessor assignment (e.g. an orphan reclaim event
  // with nothing before it) is a refusal, not a silent no-op.
  for (const prior of corrected.values()) {
    if (prior.event_kind !== 'seat_reclaimed') continue;
    const key = `${prior.product_id}|${prior.person_id}`;
    if (!seats.has(key)) unreconstructible = true;
  }

  return { seats: [...seats.values()], unreconstructible };
}

export function replayAssignedSeats(events: readonly SeatEventRow[]): readonly ReplayedSeat[] {
  return replayLicenceProjection(events).seats;
}

// ---------------------------------------------------------------------------
// The six reads (§ 1.2), all answered from local state.
// ---------------------------------------------------------------------------

export async function getFreePool(db: LicenceEngineDb, product_id: string): Promise<FreePool> {
  return db.getFreePool(product_id);
}

export async function getSeatsByPerson(db: LicenceEngineDb, person_id: string): Promise<readonly SeatsByPersonRow[]> {
  return db.getSeatsByPerson(person_id);
}

export async function getOrphanSeats(db: LicenceEngineDb): Promise<readonly OrphanSeat[]> {
  // Adobe orphan detection "is derived purely from the holder's hrms
  // status" — never activity (§ 1.4); every vendor's orphan read runs
  // through the same db.getOrphanSeats() projection, which is itself
  // built from people-read's status field, never a vendor activity signal.
  return db.getOrphanSeats();
}

export async function getVendorDrift(
  db: LicenceEngineDb,
  vendor_code: VendorDrift['vendor_code'],
): Promise<readonly VendorDrift[]> {
  return db.getVendorDrift(vendor_code);
}

export async function getReclaimReadiness(db: LicenceEngineDb, person_id: string): Promise<readonly ReclaimReadiness[]> {
  return db.getReclaimReadiness(person_id);
}

// Money re-export for callers composing per-team cost / orphan spend against
// this module's reads (E3: money as integer paise, per src/shared/money.ts).
export { paise };
export type { Money };
