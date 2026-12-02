// reminder-engine (C24's service half) — the chase, not the cure. Owns due-date
// escalation ladders and the exception queues that are their output, over the
// applied `reminder_event` table (migrations/M08-readers-and-watchers.up.sql,
// partition C24). It owns none of the dates it chases: they live in
// asset-registry, warranty, licence-engine, movement-log, invoice-store and
// request-workflow, and this file reads them only as caller-supplied facts —
// wiring those six readers into a cron sweep is C24a's N-STACK-shaped service
// directory, explicitly out of scope for this pack (components/C24.md § PLACEMENT:
// "Out of scope for this session regardless — the top-level mandate for this pass
// is plain SQL only, never runtime code" for the migration; this file is the pure
// logic and the one applied write surface only).
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C24.md — the applied `reminder_event` DDL,
//     its three-word event vocabulary (code_alias seed, M08), the acknowledgement
//     counter refusal, and the STOP list this file refuses everything named on.
//   specs/001-itam-phase1/design/services/watchers.md § 1 — ownership (1.1), read
//     contract (1.2), write contract and projection (1.3), the gate (1.7).
//   specs/001-itam-phase1/lld-sections/24-svc-watchers.md § reminder-engine — the
//     verbatim runReminderSweep/snooze/getQueue signatures and named throws.
//   migrations/M08-readers-and-watchers.up.sql (partition C24) — the applied
//     `reminder_event` table this file's row type mirrors column-for-column, and
//     the seeded `reminder_event_type` code_alias rows (10 Send, 20 Snooze, 30
//     Cleared).
//   src/shared/india-time.ts — indiaToday: idempotency-key "day" and overdue/
//     snooze-expiry comparisons run in the Asia/Kolkata calendar, never a UTC
//     instant compare (watchers.md § 1.6 failure mode: "Day boundary computed in
//     UTC"; C24.md's own migration comment: "computed in the shared time module
//     (C1), never in a CHECK here" — C1 here is india-time.ts, the pack's one
//     time module).
//   src/services/sync-health.ts — getFeedHealth, the real (applied, built) answer
//     gate 1.7 gates against; reused rather than re-derived, the same posture
//     security-gate.ts takes calling movement.ts's applyMovement().
//   src/services/security-gate.ts — the ActorKindCode / GateActor shape this file
//     mirrors for its own ActorRef (10 Human, 20 Service identity).
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE or refused by
// construction rather than minted, per C24.md § STOP and § CODE:
//   - exception-type integer codes (N53 family) and the escalation cadence per
//     exception type, the rung ladder and the rung-to-recipient mapping (N16):
//     "Resolved by a policy table owned by the Sysadmin role ... The table is
//     held by admin-config" (watchers.md § 1.2). This file never picks a value;
//     every read crosses on the injected CadenceDial seam below, which throws
//     NEEDS_LIVE_WIRE until that table exists.
//   - whether any exception type is non-snoozable (N20/N21 family, the
//     `snooze_permitted` column on the same admin-config policy table): "Modelled
//     as a snooze_permitted column ... rather than shipped as an unsourced hard
//     gate" (watchers.md § 1.7). Carried on the same CadenceDial seam.
//   - exception_row_id minting per queue kind, and an FK target for
//     `cleared_by_event_id`: both named open in C24.md's migration comments as
//     "C24a's read, not this table's shape" — this file accepts both as opaque
//     caller-supplied strings and mints neither.
//   - the acknowledgement counter. C24.md § PLACEMENT, verbatim: "getQueue's own
//     doc calls it 'a required table, not a metric', but no source anywhere —
//     not watchers.md, not 24-svc-watchers.md, not lld-ui.md — states how an
//     acknowledgement is recorded. The interface is exactly three methods:
//     runReminderSweep, snooze, getQueue. None of them writes an acknowledgement.
//     Writing a table's column list for a write path nobody has stated would mint
//     schema for behaviour nobody decided (THE LAW)." This file mints no
//     acknowledge()-shaped function for the identical reason: there is no write
//     path in any cited source for it to implement. The "sends per row per rung"
//     half is already answerable as a projection over reminder_event
//     (`computeDueQueue`'s `ladder_rung`, below); the "acknowledgements against
//     them" half stays unbuilt until a service contract amendment (C24c) states
//     one, per C24.md.
//   - runReminderSweep's own six-way fan-out (overdue loaners, leavers, wipe
//     pending, coverage clocks, renewals, stale approvals, orphan seats) and the
//     shared job runner / withJobLock / deadman-stamp wiring (watchers.md § 1.5,
//     § 1.6): C24a's service-directory concern, not this pure-logic file's.

import { createHash, randomUUID } from 'node:crypto';
import { indiaToday } from '../shared/india-time.js';
import { getFeedHealth, type GetFeedHealthDeps } from './sync-health.js';

// ---------------------------------------------------------------------------
// The event vocabulary — `reminder_event_type` code_alias rows seeded by M08,
// partition C24: "10 Send, 20 Snooze, 30 Cleared" (C24.md § CODE). Applied,
// closed at exactly three values by the send/snooze/cleared shape CHECKs on
// `reminder_event` — a fourth word arrives only by a later numbered migration's
// INSERT (13-code-tables.md § "Reserved and open", the same precedent M10 sets).
// ---------------------------------------------------------------------------

export const REMINDER_EVENT_SEND = 10;
export const REMINDER_EVENT_SNOOZE = 20;
export const REMINDER_EVENT_CLEARED = 30;

export type ReminderEventTypeCode =
  | typeof REMINDER_EVENT_SEND
  | typeof REMINDER_EVENT_SNOOZE
  | typeof REMINDER_EVENT_CLEARED;

/** security-gate.ts's ActorKindCode/GateActor shape, mirrored: 10 Human, 20
 * Service identity (movement.ts carries the same pair under the same name). The
 * snooze-shape CHECK requires both fields NOT NULL on a snooze row; send and
 * cleared rows carry neither (C24.md § CODE). */
export const ACTOR_KIND_HUMAN = 10;
export const ACTOR_KIND_SERVICE = 20;
export type ActorKindCode = typeof ACTOR_KIND_HUMAN | typeof ACTOR_KIND_SERVICE;

export type ActorRef = Readonly<{
  actor_kind_code: ActorKindCode;
  actor_id: string;
}>;

// ---------------------------------------------------------------------------
// ReminderEventRow — mirrored column-for-column against the applied
// `reminder_event` table (migrations/M08-readers-and-watchers.up.sql, partition
// C24; verified present there before this file was written).
// ---------------------------------------------------------------------------

export type ReminderEventRow = Readonly<{
  reminder_event_id: string;
  event_type_code: ReminderEventTypeCode;
  exception_row_id: string;
  rung: number | null;
  channel: string | null;
  recipient: string | null;
  actor_kind_code: ActorKindCode | null;
  actor_id: string | null;
  reason_code: number | null;
  snooze_until: string | null; // date
  cleared_by_event_id: string | null;
  idempotency_key: string | null;
  event_at: Date;
  recorded_at: Date;
}>;

// ---------------------------------------------------------------------------
// The narrow injected db interface — no ssh, no live connection; a fake
// implements this in tests exactly as sync-health.test.ts's SyncHealthDb fake
// does. `reminder_event` is applied and append-only (REVOKE + the
// reminder_event_no_update_delete trigger, C24.md § CODE); this file offers no
// update or delete method because none exists to call.
// ---------------------------------------------------------------------------

export type ReminderEngineDb = Readonly<{
  insertReminderEvent(row: ReminderEventRow): Promise<void>;
  /** Backs the `reminder_event_send_idempotency_uq` unique index — "one send
   * row per (exception_row_id, rung, day)" (C24.md § CODE, watchers.md § 1.6). */
  findSendByIdempotencyKey(idempotency_key: string): Promise<ReminderEventRow | null>;
  /** All events for one exception row, any order — `computeDueQueue` sorts. */
  listReminderEvents(exception_row_id: string): Promise<readonly ReminderEventRow[]>;
}>;

// ---------------------------------------------------------------------------
// Errors — thrown verbatim per 24-svc-watchers.md § reminder-engine, never
// softened into a validation or a default return.
// ---------------------------------------------------------------------------

/** 24-svc-watchers.md: "throws SnoozeReasonMissingError without a reason code
 * and a return date — a silent snooze is how a queue becomes a spreadsheet."
 * Also covers the schema's own "actor NOT NULL" rule (watchers.md § 1.3, "A row
 * was snoozed": "requires a reason code and a return date, actor NOT NULL") —
 * one refusal for the whole snooze-shape requirement, matching the single
 * CHECK constraint it mirrors. */
export class SnoozeReasonMissingError extends Error {}

/** watchers.md § 1.7: "throws StaleFeedSuppressedError per suppressed row so
 * the caller records it" — the suppression is itself an S8 row, never a silent
 * drop. */
export class StaleFeedSuppressedError extends Error {}

/** 24-svc-watchers.md: "throws RefusedCloseError on any policy that would
 * auto-close a Missing row — it keeps rows open indefinitely." */
export class RefusedCloseError extends Error {}

/** watchers.md § 1.6: "Idempotency key unique per exception row, rung and day
 * ... overlapping runs cannot double-send." Backed by the applied
 * `reminder_event_send_idempotency_uq` unique index. */
export class SendIdempotencyConflictError extends Error {}

/** C24.md § CODE, `reminder_event_cleared_shape` CHECK: "a cleared event naming
 * the movement or seat event that removed the condition" — required on every
 * cleared row. */
export class ClearedEventMissingReferenceError extends Error {}

// ---------------------------------------------------------------------------
// The cadence dial — cadence per exception type, the rung ladder, whether a
// type is snooze-permitted, and the rung-to-recipient mapping are all
// NEEDS_LIVE_WIRE (N16, N20/N21 family): "Resolved by a policy table owned by
// the Sysadmin role ... held by admin-config" (watchers.md § 1.2, § 1.7).
// Injected, never defaulted — the same needsLiveWireStalenessPolicy /
// needsLiveWireProductTermReader posture sync-health.ts and licence-engine.ts
// take on their own unset dials.
// ---------------------------------------------------------------------------

export type CadenceDial = Readonly<{
  /** Days between rungs for this exception type. NEEDS_LIVE_WIRE (N16). */
  cadenceDaysFor(exception_type_code: number): number;
  /** N20/N21 family: whether this exception type may be snoozed at all. */
  snoozePermittedFor(exception_type_code: number): boolean;
  /** N16: who rung N of this exception type's ladder chases. */
  recipientForRung(exception_type_code: number, rung: number): 'holder' | 'manager' | 'sysadmin';
}>;

/** The live-wire default: names the undecided policy rather than inventing a
 * cadence or a recipient no source has stated (watchers.md § 1.2: "Exact column
 * names above that are not quoted from the PRD are proposals for the LLD, not
 * established schema. The numeric exception type codes and the escalation
 * cadence per exception type are NEEDS_LIVE_WIRE"). */
export function needsLiveWireCadenceDial(): CadenceDial {
  const refuse = (exception_type_code: number): never => {
    throw new Error(
      `NEEDS_LIVE_WIRE: cadence, snooze-permitted and rung-to-recipient values for exception_type_code ` +
        `${exception_type_code} are not seeded by any applied migration — owned by the Sysadmin-role ` +
        'policy table held by admin-config, seeded as a numbered migration, editable in S15 (watchers.md ' +
        '§ 1.2, N16; § 1.7, N20/N21 family). No cadence, ladder or recipient value is invented here.',
    );
  };
  return {
    cadenceDaysFor: (exception_type_code: number): number => refuse(exception_type_code),
    snoozePermittedFor: (exception_type_code: number): boolean => refuse(exception_type_code),
    recipientForRung: (exception_type_code: number, _rung: number): 'holder' | 'manager' | 'sysadmin' =>
      refuse(exception_type_code),
  };
}

// ---------------------------------------------------------------------------
// recordSend — one append-only send row. Idempotency key is computed here, not
// accepted from the caller: "computing 'day' is India-calendar arithmetic ...
// C24a computes the key from that module; this table only enforces the
// invariant once computed" (C24.md § CODE). This file is C24a.
// ---------------------------------------------------------------------------

export type RecordSendInput = Readonly<{
  exception_row_id: string;
  rung: number;
  channel: string;
  recipient: string;
  event_at?: Date;
}>;

export async function recordSend(
  db: ReminderEngineDb,
  input: RecordSendInput,
  now: Date = new Date(),
): Promise<ReminderEventRow> {
  const event_at = input.event_at ?? now;
  const day = indiaToday(event_at);
  const idempotency_key = `${input.exception_row_id}:${input.rung}:${day}`;

  const existing = await db.findSendByIdempotencyKey(idempotency_key);
  if (existing) {
    throw new SendIdempotencyConflictError(
      `reminder-engine send refusal: idempotency_key '${idempotency_key}' already recorded as ` +
        `${existing.reminder_event_id} — one send row per (exception_row_id, rung, day), overlapping ` +
        'runs cannot double-send (watchers.md § 1.6; reminder_event_send_idempotency_uq).',
    );
  }

  const row: ReminderEventRow = {
    reminder_event_id: randomUUID(),
    event_type_code: REMINDER_EVENT_SEND,
    exception_row_id: input.exception_row_id,
    rung: input.rung,
    channel: input.channel,
    recipient: input.recipient,
    actor_kind_code: null,
    actor_id: null,
    reason_code: null,
    snooze_until: null,
    cleared_by_event_id: null,
    idempotency_key,
    event_at,
    recorded_at: now,
  };
  await db.insertReminderEvent(row);
  return row;
}

// ---------------------------------------------------------------------------
// recordSnooze — 24-svc-watchers.md: "throws SnoozeReasonMissingError without a
// reason code and a return date". "Snoozing never clears the underlying fact;
// only a cleared event ... does" (watchers.md § 1.3) — this function writes no
// clearing side effect of any kind.
// ---------------------------------------------------------------------------

export type RecordSnoozeInput = Readonly<{
  exception_row_id: string;
  actor: ActorRef;
  reason_code: number;
  snooze_until: string; // date
  event_at?: Date;
}>;

export async function recordSnooze(
  db: ReminderEngineDb,
  input: RecordSnoozeInput,
  now: Date = new Date(),
): Promise<ReminderEventRow> {
  if (input.actor.actor_id.length === 0 || !Number.isFinite(input.reason_code) || input.snooze_until.length === 0) {
    throw new SnoozeReasonMissingError(
      `reminder-engine snooze refusal: exception_row_id '${input.exception_row_id}' — a snooze requires ` +
        'a reason code, a return date, and a NOT NULL actor; a silent snooze is how a queue becomes a ' +
        'spreadsheet (24-svc-watchers.md § reminder-engine; watchers.md § 1.3, § 1.7).',
    );
  }

  const row: ReminderEventRow = {
    reminder_event_id: randomUUID(),
    event_type_code: REMINDER_EVENT_SNOOZE,
    exception_row_id: input.exception_row_id,
    rung: null,
    channel: null,
    recipient: null,
    actor_kind_code: input.actor.actor_kind_code,
    actor_id: input.actor.actor_id,
    reason_code: input.reason_code,
    snooze_until: input.snooze_until,
    cleared_by_event_id: null,
    idempotency_key: null,
    event_at: input.event_at ?? now,
    recorded_at: now,
  };
  await db.insertReminderEvent(row);
  return row;
}

// ---------------------------------------------------------------------------
// recordCleared — watchers.md § 1.3: "Written when the underlying condition is
// gone, with the movement or seat event id that cleared it." No FK target is
// invented for cleared_by_event_id (C24.md § CODE: "resolving which table it
// points at is C24a's read, not this column's constraint" — this file accepts
// the id as an opaque caller-supplied string and validates only its presence).
// ---------------------------------------------------------------------------

export type RecordClearedInput = Readonly<{
  exception_row_id: string;
  cleared_by_event_id: string;
  event_at?: Date;
}>;

export async function recordCleared(
  db: ReminderEngineDb,
  input: RecordClearedInput,
  now: Date = new Date(),
): Promise<ReminderEventRow> {
  if (input.cleared_by_event_id.length === 0) {
    throw new ClearedEventMissingReferenceError(
      `reminder-engine cleared refusal: exception_row_id '${input.exception_row_id}' — a cleared event ` +
        'must name the movement or seat event that removed the condition (C24.md § CODE, ' +
        'reminder_event_cleared_shape CHECK).',
    );
  }

  const row: ReminderEventRow = {
    reminder_event_id: randomUUID(),
    event_type_code: REMINDER_EVENT_CLEARED,
    exception_row_id: input.exception_row_id,
    rung: null,
    channel: null,
    recipient: null,
    actor_kind_code: null,
    actor_id: null,
    reason_code: null,
    snooze_until: null,
    cleared_by_event_id: input.cleared_by_event_id,
    idempotency_key: null,
    event_at: input.event_at ?? now,
    recorded_at: now,
  };
  await db.insertReminderEvent(row);
  return row;
}

// ---------------------------------------------------------------------------
// computeDueQueue — the PURE projection. "The current contents of every
// exception queue are a projection derived from the underlying due dates plus
// this log. There is no editable is_overdue column and no editable
// queue_status field" (watchers.md § 1.3). Takes the due-date facts a caller
// has already read from whichever upstream service owns them (asset-registry,
// warranty, licence-engine, movement-log, invoice-store, request-workflow —
// § 1.2) plus this row's own event log, and derives everything else. No db
// access, no side effect, no stored aggregate — a rebuild is a replay of this
// same function over the same inputs (gotchas 4.2: "a rebuild producing a
// non-zero diff is an alarm rather than a chore").
// ---------------------------------------------------------------------------

/** One upstream due-date fact for one exception row (watchers.md § 1.2's
 * seven read rows, whichever queue kind the caller is projecting). Minting
 * `exception_row_id` per queue kind is C24a's read (C24.md § CODE); this
 * function accepts it as already resolved. */
export type DueFact = Readonly<{
  exception_row_id: string;
  exception_type_code: number;
  first_due_at: string; // date — loaner_return_by / warranty_until / notice deadline / etc., per § 1.2
}>;

export type QueueRow = Readonly<{
  exception_row_id: string;
  exception_type_code: number;
  first_due_at: string;
  /** Derived from `first_due_at` vs the India-calendar today — never a stored
   * column (watchers.md § 1.3: "no editable is_overdue column"). */
  is_overdue: boolean;
  /** Sends recorded since the row's last cleared event, if any — "how many
   * times the ladder has been climbed" (watchers.md § 1.1), computed from the
   * log, never stored. */
  ladder_rung: number;
  last_chase_at: Date | null;
  /** getQueue's own field name (24-svc-watchers.md § getQueue); mapped to the
   * most recent send row's `recipient`, the row's own record of who was chased. */
  last_chased_actor: string | null;
  snooze_until: string | null;
  snooze_reason_code: number | null;
  /** True when the newest event for this row (by event_at) is a cleared event.
   * A caller passing a due fact whose row is already cleared is the replay-diff
   * alarm gotchas 4.2 describes — surfaced here, not silently dropped, because a
   * pure function has no side channel to alarm through. */
  cleared: boolean;
}>;

export function computeDueQueue(
  facts: readonly DueFact[],
  events: readonly ReminderEventRow[],
  now: Date = new Date(),
): readonly QueueRow[] {
  const today = indiaToday(now);
  const eventsByRow = new Map<string, ReminderEventRow[]>();
  for (const event of events) {
    const bucket = eventsByRow.get(event.exception_row_id);
    if (bucket) {
      bucket.push(event);
    } else {
      eventsByRow.set(event.exception_row_id, [event]);
    }
  }

  return facts.map((fact: DueFact): QueueRow => {
    const rowEvents = (eventsByRow.get(fact.exception_row_id) ?? [])
      .slice()
      .sort((a: ReminderEventRow, b: ReminderEventRow): number => a.event_at.getTime() - b.event_at.getTime());

    let lastClearedIndex = -1;
    for (let i = rowEvents.length - 1; i >= 0; i -= 1) {
      if (rowEvents[i].event_type_code === REMINDER_EVENT_CLEARED) {
        lastClearedIndex = i;
        break;
      }
    }
    const active = lastClearedIndex === -1 ? rowEvents : rowEvents.slice(lastClearedIndex + 1);

    const sends = active.filter((event: ReminderEventRow): boolean => event.event_type_code === REMINDER_EVENT_SEND);
    const lastSend = sends.length > 0 ? sends[sends.length - 1] : null;
    const newestActive = active.length > 0 ? active[active.length - 1] : null;
    const cleared = rowEvents.length > 0 && rowEvents[rowEvents.length - 1].event_type_code === REMINDER_EVENT_CLEARED;

    const snoozedActive =
      newestActive !== null &&
      newestActive.event_type_code === REMINDER_EVENT_SNOOZE &&
      newestActive.snooze_until !== null &&
      newestActive.snooze_until >= today;

    return {
      exception_row_id: fact.exception_row_id,
      exception_type_code: fact.exception_type_code,
      first_due_at: fact.first_due_at,
      is_overdue: fact.first_due_at < today,
      ladder_rung: sends.length,
      last_chase_at: lastSend?.event_at ?? null,
      last_chased_actor: lastSend?.recipient ?? null,
      snooze_until: snoozedActive ? newestActive.snooze_until : null,
      snooze_reason_code: snoozedActive ? newestActive.reason_code : null,
      cleared,
    };
  });
}

// ---------------------------------------------------------------------------
// The gate (§ 1.7) — "refuses to fire people driven reminders when the people
// feed is not trustworthy". Calls sync-health's real, applied getFeedHealth
// rather than re-deriving staleness/breaker logic here, the same reuse
// security-gate.ts takes calling movement.ts's applyMovement(). Scoping which
// exception types are people-feed-driven (exit recovery, leaver-held hardware)
// needs the exception-type vocabulary (N53 family), itself NEEDS_LIVE_WIRE — so
// this function gates one row at a time and leaves the "which rows" decision to
// the caller, per C24.md's refusal to invent the exception-type codes.
// ---------------------------------------------------------------------------

export type StaleFeedGateDeps = Readonly<{
  syncHealth: GetFeedHealthDeps;
  /** The registered sync-health source code for the hrms feed. The source
   * inventory itself is NEEDS_LIVE_WIRE (watchers.md § 2.2) — this file accepts
   * it as a caller-supplied string rather than hardcoding a guess. */
  hrms_source_code: string;
}>;

/** `throws StaleFeedSuppressedError` per suppressed row so the caller records
 * the suppression as its own S8 row (watchers.md § 1.7). Resolves silently
 * (returns) when the feed is green. */
export async function asserthrmsFeedTrustworthy(
  deps: StaleFeedGateDeps,
  exception_row_id: string,
  now: Date = new Date(),
): Promise<void> {
  const health = await getFeedHealth(deps.syncHealth, deps.hrms_source_code, now);
  if (health.health !== 'green') {
    throw new StaleFeedSuppressedError(
      `reminder-engine suppression: exception_row_id '${exception_row_id}' — hrms feed ` +
        `'${deps.hrms_source_code}' is not trustworthy (${health.health_reason}); every exit- and ` +
        'leaver-driven chase is suppressed while the feed is stale, breaker open, or shape-assertion ' +
        'failed, and the suppression is itself an S8 row (watchers.md § 1.7).',
    );
  }
}

// ---------------------------------------------------------------------------
// "It refuses to chase past the record." (watchers.md § 1.7) Missing is not a
// closeable state; this guard is the named refusal any would-be auto-close
// caller hits, matching 24-svc-watchers.md's "throws RefusedCloseError on any
// policy that would auto-close a Missing row". No function in this module ever
// closes or expires a row — there is no such write path to call instead.
// ---------------------------------------------------------------------------

export function refuseAutoClose(exception_row_id: string, attempted_reason: string): never {
  throw new RefusedCloseError(
    `reminder-engine refusal: exception_row_id '${exception_row_id}' stays open — missing is not a ` +
      'closeable state, the engine keeps a Missing row open indefinitely rather than aging it out, and ' +
      `any policy that would auto-close it is refused (attempted reason: '${attempted_reason}') ` +
      '(watchers.md § 1.7; 24-svc-watchers.md § reminder-engine).',
  );
}

// ---------------------------------------------------------------------------
// S8 queue reads (swarm lane kimi-queues, 2026-09-08). The six designed queues
// and their integer codes come from migrations/M21-s8-queue-code-correction.up.sql
// verbatim; 0801-0806 stay the policy-owned N53-family exception types and are
// never queue keys here. Every builder below is a pure projection over
// caller-supplied source facts plus the reminder_event log — the same E5 posture
// as computeDueQueue. No queue has an editable status anywhere; a row leaves a
// queue because the source fact changed, never because someone marked it done
// (watchers.md § 1.3).
// ---------------------------------------------------------------------------

export const QUEUE_FAILED_SYNCS = 807;
export const QUEUE_OVERDUE_LOANERS = 808;
export const QUEUE_PENDING_RETRIEVAL = 809;
export const QUEUE_ORPHAN_SEATS = 810;
export const QUEUE_WIPE_PENDING = 811;
export const QUEUE_SECURITY_FORCED_REPLACEMENTS = 812;

export type S8QueueKey = 'syncs' | 'overdue' | 'retrieval' | 'seats' | 'wipe' | 'security';

export const S8_QUEUE_KEY_BY_CODE: Readonly<Record<number, S8QueueKey>> = {
  [QUEUE_FAILED_SYNCS]: 'syncs',
  [QUEUE_OVERDUE_LOANERS]: 'overdue',
  [QUEUE_PENDING_RETRIEVAL]: 'retrieval',
  [QUEUE_ORPHAN_SEATS]: 'seats',
  [QUEUE_WIPE_PENDING]: 'wipe',
  [QUEUE_SECURITY_FORCED_REPLACEMENTS]: 'security',
};

/** Custody-state codes read by the queue readers (M02 code_alias seeds, E1/E1a):
 * 0120 Issued to person (the lawful overdue-loaner query state, watchers.md § 1.2),
 * 0180 Pending Retrieval, 0190 Pending Inspection (the wipe-pending landing state). */
export const CUSTODY_STATE_ISSUED_TO_PERSON = 120;
export const CUSTODY_STATE_PENDING_RETRIEVAL = 180;
export const CUSTODY_STATE_PENDING_INSPECTION = 190;

/** movement_kind_code 20 = loan (the lawful overdue-loaner query kind,
 * 24-svc-watchers.md § runReminderSweep: "movement_kind_code = 20"). */
export const MOVEMENT_KIND_LOAN = 20;

/** wipe_event_kind codes seeded by M25: a wipe attestation (20) or its
 * verification (30) is the evidence that ends wipe-pending (watchers.md § 1.2,
 * "Which returned machines have no wipe evidence?"). */
export const WIPE_EVIDENCE_KIND_CODES: readonly number[] = [20, 30];

// ---------------------------------------------------------------------------
// Source-fact shapes — what the queue readers hand the projection. Every field
// is a source-table column (movement, asset_current_state, asset,
// people_employee); null stays null, nothing is interpolated.
// ---------------------------------------------------------------------------

export type QueueHolder = Readonly<{
  person_id: string;
  /** first + last name joined; null when the person row carries neither. */
  display_name: string | null;
  /** people-read status, carried only by person-driven queues (retrieval). */
  person_status?: string;
  date_of_exit?: string | null;
}>;

export type QueueAsset = Readonly<{
  asset_id: string;
  serial_number: string | null;
  asset_tag: string | null;
  model: string | null;
  purchase_date: string | null;
  ram: string | null;
  disk: string | null;
}>;

/** One due-input fact for the movement-backed queues (808/809/811).
 * `exception_row_id` is the custody movement UUID that put the asset in the
 * excepted state — provenance to the source row, and a real UUID so snooze and
 * chase events can hang off it without any minting convention. */
export type QueueSourceFact = Readonly<{
  exception_row_id: string;
  exception_type_code: number;
  first_due_at: string; // date
  holder: QueueHolder | null;
  asset: QueueAsset | null;
}>;

/** The neutral S8 entry the HTTP layer serialises. Display wording is the web
 * controller's job (the approved Row contract lives in the generated screen);
 * this DTO carries facts only. */
export type S8QueueEntry = Readonly<{
  id: string;
  queue: S8QueueKey;
  exception_type_code: number;
  first_due_at: string | null;
  is_overdue: boolean;
  days_overdue: number | null;
  ladder_rung: number;
  last_chase_at: string | null;
  last_chased_actor: string | null;
  snooze_until: string | null;
  snooze_reason_code: number | null;
  cleared: boolean;
  holder: QueueHolder | null;
  asset: QueueAsset | null;
  /** A factual secondary line from the source: an orphan reason, a feed-health
   * reason. Never copy drafted here. */
  detail: string | null;
}>;

/** Bulk read of the reminder_event log for a set of exception rows — the
 * fan-out half of getQueue that ReminderEngineDb's per-row listReminderEvents
 * cannot serve without N+1 queries. A separate seam so the applied
 * ReminderEngineDb interface (and its committed fakes) stays untouched. */
export type QueueEventReader = Readonly<{
  listReminderEventsForRows(exception_row_ids: readonly string[]): Promise<readonly ReminderEventRow[]>;
}>;

/** The full S8 due-fact read seam the HTTP layer consumes (swarm lane
 * kimi-queues): the three movement-backed fact readers plus the bulk event log
 * read. Implemented by watcher-adapters' createQueueFactReader, faked in route
 * tests — the house pattern, same as ReminderEngineDb. */
export type S8QueueFactSource = QueueEventReader &
  Readonly<{
    listOverdueLoanerFacts(today: string): Promise<readonly QueueSourceFact[]>;
    listPendingRetrievalFacts(): Promise<readonly QueueSourceFact[]>;
    listWipePendingFacts(): Promise<readonly QueueSourceFact[]>;
  }>;

/** Calendar-day difference between two 'YYYY-MM-DD' dates in the India calendar
 * sense: both are already calendar dates, so a UTC-midnight subtraction is exact
 * and no timezone conversion applies (src/shared/india-time.ts owns instant→date). */
export function indiaDayDiff(from_date: string, to_date: string): number {
  const from = Date.parse(`${from_date}T00:00:00Z`);
  const to = Date.parse(`${to_date}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/** Movement-backed queues (808 overdue loaners, 809 pending retrieval, 811 wipe
 * pending): computeDueQueue supplies the ladder/snooze/cleared projection, the
 * source fact supplies holder and asset. */
export function buildDueEntries(
  facts: readonly QueueSourceFact[],
  events: readonly ReminderEventRow[],
  now: Date = new Date(),
): readonly S8QueueEntry[] {
  const today = indiaToday(now);
  const projections = computeDueQueue(
    facts.map((fact: QueueSourceFact): DueFact => ({
      exception_row_id: fact.exception_row_id,
      exception_type_code: fact.exception_type_code,
      first_due_at: fact.first_due_at,
    })),
    events,
    now,
  );
  return facts.map((fact: QueueSourceFact, i: number): S8QueueEntry => {
    const p = projections[i];
    const overdue = fact.first_due_at < today;
    return {
      id: fact.exception_row_id,
      queue: S8_QUEUE_KEY_BY_CODE[fact.exception_type_code],
      exception_type_code: fact.exception_type_code,
      first_due_at: fact.first_due_at,
      is_overdue: overdue,
      days_overdue: overdue ? indiaDayDiff(fact.first_due_at, today) : null,
      ladder_rung: p.ladder_rung,
      last_chase_at: p.last_chase_at === null ? null : p.last_chase_at.toISOString(),
      last_chased_actor: p.last_chased_actor,
      snooze_until: p.snooze_until,
      snooze_reason_code: p.snooze_reason_code,
      cleared: p.cleared,
      holder: fact.holder,
      asset: fact.asset,
      detail: fact.holder?.date_of_exit ? `exit ${fact.holder.date_of_exit}` : null,
    };
  });
}

/** 807 Failed syncs — rows arrive from sync-health (watchers.md § 1.2: the PRD's
 * set "minus failed syncs, which arrives from sync-health (section 2)"). Only red
 * sources are queue rows; a green source is not a queue entry of any kind. Snooze
 * of a sync alert is sync-health's snoozeAlert write, never a reminder_event, so
 * these ids are 'sync:<source_code>' strings and the snooze route refuses them. */
export function buildSyncEntries(
  healths: readonly Readonly<{ source_code: string; health: 'red' | 'green'; health_reason: string }>[],
): readonly S8QueueEntry[] {
  return healths
    .filter((h) => h.health === 'red')
    .map((h): S8QueueEntry => ({
      id: `sync:${h.source_code}`,
      queue: 'syncs',
      exception_type_code: QUEUE_FAILED_SYNCS,
      first_due_at: null,
      is_overdue: true,
      days_overdue: null,
      ladder_rung: 0,
      last_chase_at: null,
      last_chased_actor: null,
      snooze_until: null,
      snooze_reason_code: null,
      cleared: false,
      holder: null,
      asset: null,
      detail: `${h.source_code}: ${h.health_reason}`,
    }));
}

/** 810 Orphan seats — detection lives in licence-engine (watchers.md § 1.2:
 * "detection lives there, the chase lives here"); this builder only projects the
 * detected seats against the reminder log. The entry id is a deterministic UUID
 * v5 over the seat's composite key so snooze/chase events stick to the same seat
 * across reads (reminder_event.exception_row_id is UUID-typed). */
export type OrphanSeatFact = Readonly<{
  product_id: string;
  person_id: string;
  vendor_seat_external_id: string;
  // C75: the last reason is a vendor drift exception on a live holder's seat, not an orphan; the pool has not moved.
  orphan_reason: 'holder_inactive' | 'date_of_exit_passed' | 'no_live_person_record' | 'vendor_reported_absent_not_pool_truth';
}>;

export function buildOrphanSeatEntries(
  seats: readonly OrphanSeatFact[],
  events: readonly ReminderEventRow[],
  now: Date = new Date(),
): readonly S8QueueEntry[] {
  const facts: QueueSourceFact[] = seats.map((seat: OrphanSeatFact): QueueSourceFact => ({
    exception_row_id: queueRowUuid(QUEUE_ORPHAN_SEATS, `${seat.product_id}:${seat.person_id}:${seat.vendor_seat_external_id}`),
    exception_type_code: QUEUE_ORPHAN_SEATS,
    // An orphan seat bills from the moment it is detected; no source carries a
    // due date for it, so first_due_at is today and the row is a live breach,
    // never an aged one with an invented date.
    first_due_at: indiaToday(now),
    holder: { person_id: seat.person_id, display_name: null },
    asset: null,
  }));
  const entries = buildDueEntries(facts, events, now);
  return entries.map((entry: S8QueueEntry, i: number): S8QueueEntry => ({
    ...entry,
    detail: `${seats[i].product_id}: ${seats[i].orphan_reason}`,
  }));
}

/** Deterministic UUID v5 (SHA-1, RFC 4122 § 4.3) with an ITAM queue namespace —
 * the C24a read C24.md § CODE leaves to this service ("how exception_row_id is
 * minted per queue kind"). Used only where the source row carries no UUID of its
 * own (licence seats); movement-backed rows use the movement UUID verbatim. */
export function queueRowUuid(exception_type_code: number, natural_key: string): string {
  // Namespace: UUID v5 of the DNS namespace over `itam.exception_queue`.
  const namespace = 'f2b2a1a4-6d3a-5f3b-9b0a-3f6a2a2e2d01';
  const name = `${exception_type_code}:${natural_key}`;
  const nsBytes = Buffer.from(namespace.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1').update(nsBytes).update(name, 'utf8').digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ---------------------------------------------------------------------------
// snoozeQueueRow — the policy-enforcing snooze path. watchers.md § 1.7 models
// snooze-permission as a column on the Sysadmin-owned admin-config policy table
// (N20/N21 family); the dial arrives injected and unseeded policy refuses by
// throwing NEEDS_LIVE_WIRE from the dial itself. A snooze additionally requires
// an actual return date: well-formed, and not already past in the India calendar
// — a snooze whose return date has already passed is a silent clear wearing a
// snooze costume. recordSnooze underneath still enforces reason + date + actor.
// ---------------------------------------------------------------------------

export class SnoozeNotPermittedError extends Error {}

export type SnoozeQueueRowInput = RecordSnoozeInput & Readonly<{ exception_type_code: number }>;

export async function snoozeQueueRow(
  db: ReminderEngineDb,
  policy: CadenceDial,
  input: SnoozeQueueRowInput,
  now: Date = new Date(),
): Promise<ReminderEventRow> {
  if (!policy.snoozePermittedFor(input.exception_type_code)) {
    throw new SnoozeNotPermittedError(
      `reminder-engine snooze refusal: exception_row_id '${input.exception_row_id}' — exception type ` +
        `${input.exception_type_code} is not snooze-permitted under the applied admin-config policy ` +
        '(watchers.md § 1.7, snooze_permitted column, N20/N21 family).',
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.snooze_until) || Number.isNaN(Date.parse(`${input.snooze_until}T00:00:00Z`))) {
    throw new SnoozeReasonMissingError(
      `reminder-engine snooze refusal: exception_row_id '${input.exception_row_id}' — snooze_until ` +
        `'${input.snooze_until}' is not a calendar date (YYYY-MM-DD); a snooze requires an actual return date.`,
    );
  }
  if (input.snooze_until < indiaToday(now)) {
    throw new SnoozeReasonMissingError(
      `reminder-engine snooze refusal: exception_row_id '${input.exception_row_id}' — snooze_until ` +
        `'${input.snooze_until}' is already past; a snooze postpones visibility to a future return date, ` +
        'it never retires a row backwards.',
    );
  }
  return recordSnooze(db, input, now);
}

// ---------------------------------------------------------------------------
// My work (NAVIGATION.md, the rail: "My work — assigned to me, snoozed by me").
// The assignment half has no source anywhere — no assignment table, no owning
// contract — and stays unwired. The snoozed half is a projection over this
// service's own log: rows whose newest active event is a snooze by this actor
// whose return date has not passed.
// ---------------------------------------------------------------------------

export function snoozedByActorRowIds(
  events: readonly ReminderEventRow[],
  actor_id: string,
  now: Date = new Date(),
): ReadonlySet<string> {
  const today = indiaToday(now);
  const entries = computeDueQueue(
    [...new Set(events.map((e: ReminderEventRow): string => e.exception_row_id))].map(
      (id: string): DueFact => ({ exception_row_id: id, exception_type_code: 0, first_due_at: today }),
    ),
    events,
    now,
  );
  const ids = new Set<string>();
  for (const entry of entries) {
    if (entry.snooze_until === null || entry.cleared) continue;
    const newestSnooze = events
      .filter(
        (e: ReminderEventRow): boolean =>
          e.exception_row_id === entry.exception_row_id &&
          e.event_type_code === REMINDER_EVENT_SNOOZE &&
          e.snooze_until === entry.snooze_until,
      )
      .sort((a: ReminderEventRow, b: ReminderEventRow): number => b.event_at.getTime() - a.event_at.getTime())[0];
    if (newestSnooze && newestSnooze.actor_id === actor_id && entry.snooze_until >= today) {
      ids.add(entry.exception_row_id);
    }
  }
  return ids;
}
