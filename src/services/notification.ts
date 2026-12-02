// notification (C20a) — the service half of C20, cut now that R30 has closed
// N-STACK (TypeScript on Node; prd.md line 31: "N-STACK closes: TypeScript on
// Node") and C20.md's own text pre-dates that close ("N-STACK is open (pinned
// by C0)" is stale against R30 — the split's own escape hatch: "write only when
// N-STACK closes"). This module is that write, scoped exactly to what
// components/C20.md's corpus names and refusing everything it names as still
// open.
//
// Sources (every non-obvious value below cites one of these):
//   specs/001-itam-phase1/components/C20.md — the read-first split, the five
//     gate refusals (§ 2.8), the corpus transcription, the STOP list.
//   specs/001-itam-phase1/design/services/licences-and-notification.md § 2 —
//     the base contract: adapter, destinations, send()/verifyInteractivePayload()
//     signatures and throws, read/write contracts, the five gate refusals.
//   specs/001-itam-phase1/design/services/CONTRACTS-DELTA.md § 10 — J1/J2
//     digest cadence, audience and the five binding rules.
//   specs/001-itam-phase1/lld-services.md § `notification` — the verbatim
//     adapter/send/verify prose this file's doc comments quote from.
//   specs/001-itam-phase1/lld-sections/31-ui-screens-a.md § S4 — the approval
//     card's own data contract (requester/what/why/sku_code/cost/verdict/budget
//     flag) and the delivery-state read shape (notification_id,
//     destination_type_code, slack_channel_or_user_id, sent_at,
//     delivery_state_code + alias, last_error, retry count).
//   specs/001-itam-phase1/CAPABILITIES-IT-LEAD.md (J1's six lines) and
//     specs/001-itam-phase1/CAPABILITY-CATALOGUE-FINANCE.md § C12 (J2's eight
//     lines) — the digest field lists, transcribed verbatim below.
//   specs/001-itam-phase1/lld-services.md § `audit-log` and
//     src/services/audit-log.ts (ACTOR_KIND_SERVICE = 20, M02 lines 118-123) —
//     "the notification service identity writes with actor_kind_code 20."
//
// Deliberately NOT built here, each throwing NEEDS_LIVE_WIRE rather than
// minted, per C20.md § STOP:
//   - the delivery-state table itself (C20b; verified against migrations/*.up.sql
//     below — no notification/delivery table exists in any applied wave)
//   - the raw inbound-payload store and its dedupe index (same C20b partition)
//   - delivery_state_code / destination_type_code integers (unnumbered,
//     N53's family; C2 asserts zero rows for delivery_state)
//   - the interactive-payload staleness bound (unnumbered, N19's family)
//   - the Slack signing secret / bot token and their env-var names (N-STACK's
//     configuration seam, never a bare literal)
//   - the size of the Slack-membership gap (N14) and any second-channel
//     decision (N15, D9 — SCREEN-LIST.md "D9. The Slack reachability gap")
//   - whether this service or report-engine computes the two digests' figures
//     (N97) — the render functions below accept already-computed figures only
//   - action_code / entity_type_code for this service's audit-log writes (no
//     source enumerates a notification row in the code-tables doc; the audit
//     obligation is wired through an optional, injected AuditSink instead of
//     inventing codes)
//
// The three fixed destinations, the five gate refusals, and the six-state
// delivery vocabulary are decided by the corpus and are NOT a runtime choice
// (licences-and-notification.md § 2.1, § 2.3, § 2.8).

import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { formatMoney, type Money } from '../shared/money.js';
import { indiaToday } from '../shared/india-time.js';

// ---------------------------------------------------------------------------
// Errors — the named throws, verbatim in effect (C20.md corpus; licences-and-
// notification.md § 2.4, § 2.8; lld-services.md § notification).
// ---------------------------------------------------------------------------

/** "An approval is never posted to any channel, including when the DM path
 * fails; the fallback is the UI, not a public post." */
export class ApprovalChannelRefusedError extends Error {}

/** "when `company_email` resolves to no Slack user — an exception row, never
 * a dropped message" (N14/N15 carried; SCREEN-LIST.md D9). */
export class IdentityUnresolvedError extends Error {}

/** "when a card's cost or pool position is unresolved — it states what is
 * missing and routes the approver to the UI; no placeholder, no invented
 * number." */
export class UnresolvedFigureRefusedError extends Error {}

/** "on any failure of X-Slack-Signature verification, timestamp staleness, or
 * event-id dedupe — the payload is stored raw, recorded, discarded, and never
 * reaches request-workflow." */
export class SignatureVerificationError extends Error {}

// ---------------------------------------------------------------------------
// The three fixed destinations (licences-and-notification.md § 2.1) — not a
// runtime choice. The channel id is the corpus's own literal
// (C20.md § COMMANDS 5: "the channel id belongs to the corpus and, later,
// C20a's configuration — never a bare implementation literal"), named here as
// C20a's configuration default, not buried inside logic.
// ---------------------------------------------------------------------------

export const HELP_DESK_CHANNEL_ID = 'C0000000000';

export type DestinationKindAlias = 'approver_dm' | 'requester_dm' | 'help_desk_channel';

export type Destination =
  | Readonly<{ kind: 'approver_dm'; company_email: string }>
  | Readonly<{ kind: 'requester_dm'; company_email: string }>
  | Readonly<{ kind: 'help_desk_channel' }>;

// ---------------------------------------------------------------------------
// Code tables — destination_type_code and delivery_state_code are integer
// codes with mutable aliases (E1), and neither vocabulary is seeded by any
// applied migration (C2 asserts zero rows for delivery_state;
// destination_type is not enumerated by any source at all — C20.md § Read
// first). Same injected-seam shape as sync-health.ts's SyncCodeTable.
// ---------------------------------------------------------------------------

export type NotificationVocabulary = 'destination_type' | 'delivery_state';

export type NotificationCodeTable = Readonly<{
  codeFor(vocabulary: NotificationVocabulary, alias: string): number;
  aliasFor(vocabulary: NotificationVocabulary, code: number): string;
}>;

export function needsLiveWireNotificationCodeTable(): NotificationCodeTable {
  const refuse = (vocabulary: NotificationVocabulary): never => {
    throw new Error(
      `NEEDS_LIVE_WIRE: code_alias integers for vocabulary '${vocabulary}' are not seeded by any ` +
        'applied migration (C2 asserts zero delivery_state rows; destination_type is unenumerated ' +
        'by any source — C20.md § Read first, "the destination_type_code is not enumerated by any ' +
        'source at all"). C20b\'s seed replaces this seam once the table-shape wire closes.',
    );
  };
  return {
    codeFor: (vocabulary: NotificationVocabulary, _alias: string): number => refuse(vocabulary),
    aliasFor: (vocabulary: NotificationVocabulary, _code: number): string => refuse(vocabulary),
  };
}

/** The six-state delivery vocabulary this module reasons over by alias
 * (licences-and-notification.md § 2.3: "queued, sent, delivered, failed,
 * retried, interaction received"; "not a boolean"). The integers behind them
 * are the code table's business. */
export type DeliveryStateAlias = 'queued' | 'sent' | 'delivered' | 'failed' | 'retried' | 'interaction_received'
  | 'sending' | 'uncertain' | 'skipped'; // M43 worker outcomes; sent does not prove user receipt.

// ---------------------------------------------------------------------------
// The SCHEMA-PENDING delivery-state store (C20b's future table; C20.md § Read
// first, "the delivery-state storage shape is stated nowhere"). Row shape
// transcribed from the one field list any source states — the *read
// contract's* query result (lld-sections/31-ui-screens-a.md § S4): notification_id,
// destination_type_code, slack_channel_or_user_id, sent_at, delivery_state_code
// + alias, last_error, retry count. Append-only (E5) — no update method on
// this interface, by design, matching audit-log.ts's insert-only AuditDb.
// ---------------------------------------------------------------------------

export type DeliveryEventRow = Readonly<{
  notification_id: string;
  destination_type_code: number;
  slack_channel_or_user_id: string;
  delivery_state_code: number;
  delivery_state_alias: DeliveryStateAlias;
  sent_at: string | null; // timestamptz UTC instant, set only on 'sent'
  last_error: string | null;
  retry_count: number;
  event_at: string; // timestamptz UTC instant
}>;

export type DeliveryDb = Readonly<{
  insertDeliveryEvent(row: DeliveryEventRow): Promise<void>;
  listDeliveryEvents(notification_id: string): Promise<readonly DeliveryEventRow[]>;
}>;

/** The honest-empty default: verified against the live schema — no
 * notification/delivery table exists in any applied migration wave
 * (grep -rniE "notification|delivery_state|slack_channel_or_user_id|destination_type"
 * migrations/ matches only comments naming the gap, never DDL). Any function
 * needing delivery persistence throws this at the db boundary; the module's
 * pure logic (render, resolve, verify) runs regardless. */
export function needsLiveWireDeliveryDb(): DeliveryDb {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE: delivery-state table unapplied — no migration wave carries a notification ' +
        'delivery-state table (verified against migrations/*.up.sql; C20.md § Read first, "the ' +
        'delivery-state storage shape is stated nowhere ... M07 puts notification delivery state ' +
        'inside it, but no section enumerates a notification table\'s columns"). C20b lands it once ' +
        'the table-shape wire and the delivery_state/destination_type seed rows close.',
    );
  };
  return {
    insertDeliveryEvent: async (): Promise<void> => refuse(),
    listDeliveryEvents: async (): Promise<readonly DeliveryEventRow[]> => refuse(),
  };
}

// ---------------------------------------------------------------------------
// The audit-log obligation (lld-services.md § notification: "Every delivery
// and every verified interaction lands in audit-log ... with an actor; the
// notification service identity writes with actor_kind_code 20"). No source
// enumerates action_code/entity_type_code for a notification row in the
// code-tables doc, so this module never calls audit-log.ts directly (that
// would mint codes nobody chose) — it exposes an injected, optional sink the
// caller wires once those codes exist. actor_kind_code 20 IS decided
// (src/services/audit-log.ts ACTOR_KIND_SERVICE = 20, M02 lines 118-123).
// ---------------------------------------------------------------------------

export type AuditSink = Readonly<{
  recordDelivery(input: Readonly<{
    notification_id: string;
    destination: Destination;
    event_kind: DeliveryStateAlias;
    event_at: Date;
  }>): Promise<void>;
}>;

export function needsLiveWireAuditSink(): AuditSink {
  return {
    recordDelivery: async (): Promise<void> => {
      throw new Error(
        'NEEDS_LIVE_WIRE: notification -> audit-log action_code/entity_type_code are not ' +
          'enumerated by any applied code-table seed (lld-sections/13-code-tables.md has no ' +
          "notification row) — audit-log.ts's recordAuditEvent needs both to record this " +
          'service\'s actor_kind_code 20 write (lld-services.md § notification / § audit-log; ' +
          'ACTOR_KIND_SERVICE = 20 in audit-log.ts).',
      );
    },
  };
}

// ---------------------------------------------------------------------------
// The Slack adapter over the one mohan_app (licences-and-notification.md § 2.4:
// "Reuse mohan_app. Do not create a second Slack app (I1)."). A real webhook
// transport is N-STACK's configuration (bot token, HTTP client) and is never
// built here — the default throws NEEDS_LIVE_WIRE on every method so a caller
// forgetting to inject a real transport fails loudly instead of silently
// hitting nothing.
// ---------------------------------------------------------------------------

export type SlackBlock = Readonly<Record<string, unknown>>;

export type SlackTransport = Readonly<{
  send(channel_or_user_id: string, blocks: readonly SlackBlock[]): Promise<Readonly<{ ts: string }>>;
  lookupByEmail(company_email: string): Promise<string | null>;
  /** "A startup and post-deploy scope assertion calls auth.test, reads the
   * granted scope list, and fails loudly when any scope the code depends on
   * is absent." */
  authTest(): Promise<Readonly<{ scopes: readonly string[] }>>;
}>;

export function needsLiveWireSlackTransport(): SlackTransport {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE: the real mohan_app Slack Web API client — its bot token, HTTP layer and ' +
        "env-var names are N-STACK's configuration seam (licences-and-notification.md § 2.4: " +
        '"Reuse mohan_app. Do not create a second Slack app"). Token rotation stays OFF (a runbook ' +
        'known-failure entry).',
    );
  };
  return {
    send: async (): Promise<Readonly<{ ts: string }>> => refuse(),
    lookupByEmail: async (): Promise<string | null> => refuse(),
    authTest: async (): Promise<Readonly<{ scopes: readonly string[] }>> => refuse(),
  };
}

/** The scopes this module's code paths depend on. "Adding a scope without
 * Reinstall to Workspace is a silent no-op" — this assertion is the mechanism
 * that turns it into a startup error instead. */
export const REQUIRED_SLACK_SCOPES: readonly string[] = ['chat:write'];

/** Called at startup and post-deploy (lld-services.md § notification).
 * `throws` a plain Error naming the missing scope(s) — the assertion has no
 * bespoke error class in the corpus, so this uses the module's own wording
 * rather than reusing one of the four named-throw classes for an unrelated
 * failure. */
export async function assertSlackScopes(slack: SlackTransport): Promise<void> {
  const { scopes } = await slack.authTest();
  const missing = REQUIRED_SLACK_SCOPES.filter((required: string): boolean => !scopes.includes(required));
  if (missing.length > 0) {
    throw new Error(
      `notification startup refusal: mohan_app is missing required Slack scope(s): ${missing.join(', ')} ` +
        '— adding a scope without Reinstall to Workspace is a silent no-op, so this fails loudly ' +
        'instead (lld-services.md § notification).',
    );
  }
}

// ---------------------------------------------------------------------------
// Message rendering — the designed shapes, fields transcribed verbatim from
// the sources cited on each type. Cost figures render integer paise formatted
// at the edge, rounded nowhere inside (licences-and-notification.md § 2.1,
// "Cost figures render integer paise formatted at the edge").
// ---------------------------------------------------------------------------

export type MessageKind =
  | 'approval_card'
  | 'status_update'
  | 'issue_ack'
  | 'weekly_ops_digest'
  | 'monthly_money_digest';

export type MessageRef = Readonly<{
  message_kind: MessageKind;
  blocks: readonly SlackBlock[];
}>;

const textBlock = (text: string): SlackBlock => ({ type: 'section', text: { type: 'mrkdwn', text } });

/** S4's own data contract (lld-sections/31-ui-screens-a.md § S4): "requester,
 * what, why, sku_code, cost in paise, verdict, budget flag"; the destinations
 * table (licences-and-notification.md § 2.1): "requester, what, why, cost, and
 * pool availability". cost/pool null means unresolved and is refused before
 * a block is ever built — "no placeholder, no invented number." */
export type ApprovalCardFields = Readonly<{
  requester_name: string;
  what: string;
  why: string;
  sku_code: number;
  cost: Money | null;
  pool_position: string | null;
  verdict: string;
  budget_flag: 'ok' | 'breach' | 'unloaded';
}>;

/** `throws UnresolvedFigureRefusedError` per licences-and-notification.md
 * § 2.1 — never renders a guess for cost or pool position. */
export function renderApprovalCard(fields: ApprovalCardFields): MessageRef {
  if (fields.cost === null || fields.pool_position === null) {
    throw new UnresolvedFigureRefusedError(
      "UnresolvedFigureRefusedError: a card's cost or pool position is unresolved — it states what " +
        'is missing and routes the approver to the UI; no placeholder, no invented number ' +
        '(licences-and-notification.md § 2.1).',
    );
  }
  return {
    message_kind: 'approval_card',
    blocks: [
      textBlock(`*Approval requested*\nRequester: ${fields.requester_name}`),
      textBlock(`*What*: ${fields.what}\n*Why*: ${fields.why}`),
      textBlock(`*SKU*: ${fields.sku_code}\n*Cost*: ${formatMoney(fields.cost)}\n*Pool*: ${fields.pool_position}`),
      textBlock(`*Verdict*: ${fields.verdict}\n*Budget*: ${fields.budget_flag}`),
    ],
  };
}

/** DM to the requester: "Status changes, receipt and return acknowledgements,
 * loaner due-date reminders" (licences-and-notification.md § 2.1). */
export type StatusUpdateFields = Readonly<{
  requester_name: string;
  status_text: string;
}>;

export function renderStatusUpdate(fields: StatusUpdateFields): MessageRef {
  return {
    message_kind: 'status_update',
    blocks: [textBlock(`*Update for ${fields.requester_name}*\n${fields.status_text}`)],
  };
}

/** `#it-help-desk`: "Issue reports, general IT questions, the front door for
 * broken hardware" (licences-and-notification.md § 2.1). */
export type IssueAckFields = Readonly<{
  ticket_ref: string;
  summary: string;
}>;

export function renderIssueAck(fields: IssueAckFields): MessageRef {
  return {
    message_kind: 'issue_ack',
    blocks: [textBlock(`*Issue logged*: ${fields.ticket_ref}\n${fields.summary}`)],
  };
}

/** J1 — weekly operations digest, the six lines
 * (CAPABILITIES-IT-LEAD.md § 14 step 4): "breaching queues, loaners out by
 * city, exits and recoveries, sync health, deployable stock by city, requests
 * stuck awaiting an approver." Rule 2 (CONTRACTS-DELTA.md § 10): every digest
 * states its as-at timestamp and its slice, computed in Asia/Kolkata. */
export type WeeklyOperationsDigestFields = Readonly<{
  breaching_queues_summary: string;
  loaners_out_by_city: string;
  exits_and_recoveries: string;
  sync_health_summary: string;
  deployable_stock_by_city: string;
  requests_stuck_awaiting_approver: string;
  as_at: Date;
}>;

export function renderWeeklyOperationsDigest(fields: WeeklyOperationsDigestFields): MessageRef {
  const asAt = indiaToday(fields.as_at);
  return {
    message_kind: 'weekly_ops_digest',
    blocks: [
      textBlock(`*Weekly operations digest* — as at ${asAt} IST`),
      textBlock(`*Breaching queues*: ${fields.breaching_queues_summary}`),
      textBlock(`*Loaners out by city*: ${fields.loaners_out_by_city}`),
      textBlock(`*Exits and recoveries*: ${fields.exits_and_recoveries}`),
      textBlock(`*Sync health*: ${fields.sync_health_summary}`),
      textBlock(`*Deployable stock by city*: ${fields.deployable_stock_by_city}`),
      textBlock(`*Requests stuck awaiting an approver*: ${fields.requests_stuck_awaiting_approver}`),
    ],
  };
}

/** J2 — monthly money digest, the eight lines, in order
 * (CAPABILITY-CATALOGUE-FINANCE.md § C12 step 2): "what we hold by class and
 * product; run rate against prior month; budget position (actual, committed,
 * remaining, projected overrun, by quarter); orphan spend as money;
 * undeployed capital in store-new; ageing and obsolescence with the
 * replacement wave forming; capex forecast with the two waves separately
 * labelled; register accuracy from the last reconciliation cycle, with its
 * date." Line 8 is deliberately last (step 3). PII stays out of channels —
 * this is a DM per destination (§ 2.1: "leadership and finance as DMs"). */
/** C76: a money line is money, labelled money kept apart by place and currency, or a stated omission. An absent
 * Finance input is never a zero (REPORTING.md "No invented figures, ever"); an empty list is refused, not printed. */
export type DigestMoney = Money | readonly Readonly<{ label: string; money: Money }>[] | Readonly<{ omitted: string }>;
function formatDigestMoney(value: DigestMoney): string {
  if ('omitted' in value) return `Omitted: ${value.omitted}`;
  if ('amount_paise' in value) return formatMoney(value);
  if (!value.length) throw new UnresolvedFigureRefusedError('UnresolvedFigureRefusedError: a digest money line has neither a figure nor a stated omission.');
  return value.map(entry => `${entry.label}: ${formatMoney(entry.money)}`).join('; ');
}

export type MonthlyMoneyDigestFields = Readonly<{
  holdings_by_class_and_product: string;
  run_rate_vs_prior_month: string;
  budget_position: string;
  orphan_spend: DigestMoney;
  undeployed_capital_in_store_new: DigestMoney;
  ageing_and_obsolescence: string;
  capex_forecast_two_waves: string;
  register_accuracy: string;
  register_accuracy_as_of: string;
  as_at: Date;
}>;

export function renderMonthlyMoneyDigest(fields: MonthlyMoneyDigestFields): MessageRef {
  const asAt = indiaToday(fields.as_at);
  return {
    message_kind: 'monthly_money_digest',
    blocks: [
      textBlock(`*Monthly money digest* — as at ${asAt} IST`),
      textBlock(`1. Holdings by class and product: ${fields.holdings_by_class_and_product}`),
      textBlock(`2. Run rate vs prior month: ${fields.run_rate_vs_prior_month}`),
      textBlock(`3. Budget position: ${fields.budget_position}`),
      textBlock(`4. Orphan spend: ${formatDigestMoney(fields.orphan_spend)}`),
      textBlock(`5. Undeployed capital in store-new: ${formatDigestMoney(fields.undeployed_capital_in_store_new)}`),
      textBlock(`6. Ageing and obsolescence: ${fields.ageing_and_obsolescence}`),
      textBlock(`7. Capex forecast (two waves, separately labelled): ${fields.capex_forecast_two_waves}`),
      textBlock(`8. Register accuracy (as of ${fields.register_accuracy_as_of}): ${fields.register_accuracy}`),
    ],
  };
}

// ---------------------------------------------------------------------------
// send() — licences-and-notification.md § 2.1:
// `send(destination: Destination, message: MessageRef): DeliveryRef`
// ---------------------------------------------------------------------------

export type DeliveryRef = Readonly<{
  notification_id: string;
  destination_type_code: number;
  slack_channel_or_user_id: string;
  delivery_state_code: number;
  delivery_state_alias: DeliveryStateAlias;
  sent_at: string | null;
}>;

export type SendDeps = Readonly<{
  slack: SlackTransport;
  deliveryDb: DeliveryDb;
  codes: NotificationCodeTable;
  auditSink?: AuditSink;
  now?: Date;
}>;

export async function send(deps: SendDeps, destination: Destination, message: MessageRef): Promise<DeliveryRef> {
  // Gate refusal 3 (§ 2.8): an approval is never posted to any channel,
  // including #it-help-desk, including when the DM path fails.
  if (message.message_kind === 'approval_card' && destination.kind === 'help_desk_channel') {
    throw new ApprovalChannelRefusedError(
      'ApprovalChannelRefusedError: an approval is never posted to any channel, including ' +
        '#it-help-desk — the fallback is the UI, not a public post (licences-and-notification.md ' +
        '§ 2.8).',
    );
  }

  const now = deps.now ?? new Date();
  const notification_id = randomUUID();
  const destination_type_code = deps.codes.codeFor('destination_type', destination.kind);

  let channelOrUserId: string;
  if (destination.kind === 'help_desk_channel') {
    channelOrUserId = HELP_DESK_CHANNEL_ID;
  } else {
    const resolved = await deps.slack.lookupByEmail(destination.company_email);
    if (resolved === null) {
      // N14/N15/D9 reachability gap — an unreachable recipient is a recorded
      // outcome, never a silent drop.
      await deps.deliveryDb.insertDeliveryEvent({
        notification_id,
        destination_type_code,
        slack_channel_or_user_id: destination.company_email,
        delivery_state_code: deps.codes.codeFor('delivery_state', 'failed'),
        delivery_state_alias: 'failed',
        sent_at: null,
        last_error:
          `identity unresolved for '${destination.company_email}' — the Slack reachability gap is ` +
          'unmeasured (N14/N15; SCREEN-LIST.md D9, "the Slack reachability gap")',
        retry_count: 0,
        event_at: now.toISOString(),
      });
      throw new IdentityUnresolvedError(
        `IdentityUnresolvedError: '${destination.company_email}' resolves to no Slack user — an ` +
          'exception row, never a dropped message (N14/N15 carried; licences-and-notification.md ' +
          '§ 2.1).',
      );
    }
    channelOrUserId = resolved;
  }

  // Append-only delivery events (§ 2.3) — queued first, never a boolean.
  await deps.deliveryDb.insertDeliveryEvent({
    notification_id,
    destination_type_code,
    slack_channel_or_user_id: channelOrUserId,
    delivery_state_code: deps.codes.codeFor('delivery_state', 'queued'),
    delivery_state_alias: 'queued',
    sent_at: null,
    last_error: null,
    retry_count: 0,
    event_at: now.toISOString(),
  });

  let sentAtIso: string | null = null;
  let deliveryAlias: DeliveryStateAlias = 'failed';
  let lastError: string | null = null;
  try {
    await deps.slack.send(channelOrUserId, message.blocks);
    sentAtIso = new Date().toISOString();
    deliveryAlias = 'sent';
  } catch (err) {
    // Gate refusal 5 (§ 2.8): delivery failure never blocks or mutates the
    // workflow — Slack is the fast path, the UI equivalent is the pull
    // surface. This is why a transport failure is recorded and returned,
    // never thrown.
    lastError = err instanceof Error ? err.message : String(err);
  }

  const eventAt = sentAtIso ?? new Date().toISOString();
  await deps.deliveryDb.insertDeliveryEvent({
    notification_id,
    destination_type_code,
    slack_channel_or_user_id: channelOrUserId,
    delivery_state_code: deps.codes.codeFor('delivery_state', deliveryAlias),
    delivery_state_alias: deliveryAlias,
    sent_at: sentAtIso,
    last_error: lastError,
    retry_count: 0,
    event_at: eventAt,
  });

  if (deps.auditSink) {
    await deps.auditSink.recordDelivery({ notification_id, destination, event_kind: deliveryAlias, event_at: now });
  }

  return {
    notification_id,
    destination_type_code,
    slack_channel_or_user_id: channelOrUserId,
    delivery_state_code: deps.codes.codeFor('delivery_state', deliveryAlias),
    delivery_state_alias: deliveryAlias,
    sent_at: sentAtIso,
  };
}

// ---------------------------------------------------------------------------
// verifyInteractivePayload() — licences-and-notification.md § 2.4:
// `verifyInteractivePayload(headers, body): ForwardedIntent | Discarded`
// ---------------------------------------------------------------------------

export type VerifyHeaders = Readonly<{
  'x-slack-signature': string;
  'x-slack-request-timestamp': string;
}>;

export type ForwardedIntent = Readonly<{
  kind: 'forwarded';
  event_id: string;
  payload: Readonly<Record<string, unknown>>;
  verified_at: Date;
}>;

/** A payload that verified cleanly but carries no actionable interaction
 * (e.g. a non-interactive Slack callback type). Not sourced from the corpus —
 * the corpus enumerates only the failure throws, not this success-but-inert
 * case — so this branch exists solely so the stated return type
 * `ForwardedIntent | Discarded` is reachable without inventing a failure. A
 * repeated event id is handled as a throw (below), matching the corpus's
 * literal wording, not this branch. */
export type Discarded = Readonly<{
  kind: 'discarded';
  reason: string;
}>;

export type SigningSecretProvider = Readonly<{ signingSecret(): string }>;

export function needsLiveWireSigningSecret(): SigningSecretProvider {
  return {
    signingSecret(): string {
      throw new Error(
        "NEEDS_LIVE_WIRE: the Slack signing secret and its env-var name are N-STACK's / C20a's " +
          'configuration seam, never a bare literal or a guessed env var (C20.md § Read first: ' +
          '"The bot token and signing secret are credentials, and the env-var names that would ' +
          'carry them are N-STACK\'s too").',
      );
    },
  };
}

export type StalenessWindowProvider = Readonly<{ maxAgeSeconds(): number }>;

export function needsLiveWireStalenessWindow(): StalenessWindowProvider {
  return {
    maxAgeSeconds(): number {
      throw new Error(
        'NEEDS_LIVE_WIRE: the interactive-payload staleness bound has no number in any source ' +
          '(unnumbered, N19\'s family; C20.md § Read first: "Verify ... the request timestamp ... ' +
          'rejecting anything stale (§ 2.4) names the check and no window").',
      );
    },
  };
}

/** The C20b partition's raw-payload store and dedupe index
 * (C20.md § Read first: "the raw inbound payloads live ... are all unwritten"). */
export type RawPayloadStore = Readonly<{
  hasSeenEventId(event_id: string): Promise<boolean>;
  recordRawPayload(event_id: string, raw_body: string, verified: boolean): Promise<void>;
}>;

export function needsLiveWireRawPayloadStore(): RawPayloadStore {
  const refuse = (): never => {
    throw new Error(
      'NEEDS_LIVE_WIRE: the raw-payload store and dedupe index — unnumbered N53-family table-shape ' +
        'wire (C20.md § Read first). C20b lands it once the shape wire and the delivery_state / ' +
        'destination_type seed rows close.',
    );
  };
  return {
    hasSeenEventId: async (): Promise<boolean> => refuse(),
    recordRawPayload: async (): Promise<void> => refuse(),
  };
}

export type VerifyDeps = Readonly<{
  signingSecret: SigningSecretProvider;
  stalenessWindow: StalenessWindowProvider;
  payloadStore: RawPayloadStore;
  now?: Date;
}>;

function extractEventId(payload: Readonly<Record<string, unknown>>): string {
  const candidate = payload['event_id'] ?? payload['trigger_id'] ?? payload['action_ts'];
  if (typeof candidate !== 'string' || candidate.length === 0) {
    throw new SignatureVerificationError(
      'SignatureVerificationError: payload carries no usable event id for dedupe.',
    );
  }
  return candidate;
}

export async function verifyInteractivePayload(
  deps: VerifyDeps,
  headers: VerifyHeaders,
  rawBody: string,
): Promise<ForwardedIntent | Discarded> {
  const now = deps.now ?? new Date();
  const signature = headers['x-slack-signature'];
  const timestampHeader = headers['x-slack-request-timestamp'];

  if (!signature || !timestampHeader) {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, false);
    throw new SignatureVerificationError(
      'SignatureVerificationError: missing X-Slack-Signature or X-Slack-Request-Timestamp header.',
    );
  }

  const timestampSeconds = Number(timestampHeader);
  if (!Number.isFinite(timestampSeconds)) {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, false);
    throw new SignatureVerificationError(
      'SignatureVerificationError: X-Slack-Request-Timestamp is not a number.',
    );
  }

  const maxAgeSeconds = deps.stalenessWindow.maxAgeSeconds();
  const ageSeconds = Math.abs(now.getTime() / 1000 - timestampSeconds);
  if (ageSeconds > maxAgeSeconds) {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, false);
    throw new SignatureVerificationError(
      `SignatureVerificationError: request timestamp is ${ageSeconds}s old, beyond the configured ` +
        `staleness bound of ${maxAgeSeconds}s — rejecting anything stale (licences-and-notification.md ` +
        '§ 2.4).',
    );
  }

  const secret = deps.signingSecret.signingSecret();
  const baseString = `v0:${timestampHeader}:${rawBody}`;
  const digest = createHmac('sha256', secret).update(baseString, 'utf8').digest('hex');
  const expected = `v0=${digest}`;

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  const validSignature = sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf);

  if (!validSignature) {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, false);
    throw new SignatureVerificationError('SignatureVerificationError: X-Slack-Signature verification failed.');
  }

  let payload: Readonly<Record<string, unknown>>;
  try {
    // Slack interactivity posts form-encoded `payload=<json>`; the signature above covered the raw body.
    const json = rawBody.startsWith('payload=') ? new URLSearchParams(rawBody).get('payload') ?? '' : rawBody;
    payload = JSON.parse(json) as Readonly<Record<string, unknown>>;
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('not an object');
  } catch {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, true);
    throw new SignatureVerificationError('SignatureVerificationError: payload is not parseable JSON.');
  }

  if (payload['type'] === 'url_verification') {
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, true);
    return { kind: 'discarded', reason: 'non-interactive callback type: url_verification' };
  }

  let eventId: string;
  try { eventId = extractEventId(payload); } catch (error) {
    // Correctly signed but without an id to dedupe on: still stored raw, recorded, discarded.
    await deps.payloadStore.recordRawPayload(randomUUID(), rawBody, true);
    throw error;
  }

  // Gate refusal 2 (§ 2.8): a repeated event id is a no-op, never a second
  // forwarded intent. "throws SignatureVerificationError on any failure of
  // ... event-id dedupe" (§ 2.4) — a duplicate is treated as that failure,
  // recorded, and never reaches request-workflow.
  const seen = await deps.payloadStore.hasSeenEventId(eventId);
  if (seen) {
    await deps.payloadStore.recordRawPayload(eventId, rawBody, true);
    throw new SignatureVerificationError(
      `SignatureVerificationError: event id '${eventId}' already recorded — a repeated event id is ` +
        'a no-op, never a second forwarded intent (licences-and-notification.md § 2.4).',
    );
  }

  await deps.payloadStore.recordRawPayload(eventId, rawBody, true);
  return { kind: 'forwarded', event_id: eventId, payload, verified_at: now };
}
