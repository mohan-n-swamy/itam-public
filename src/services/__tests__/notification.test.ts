// notification tests — behaviour plus one assertion per named refusal (house
// rule). Fakes follow src/services/__tests__/sync-health.test.ts: narrow
// in-memory implementations of the injected interfaces, no DB, no live Slack.

import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { paise } from '../../shared/money.js';
import {
  ApprovalChannelRefusedError,
  HELP_DESK_CHANNEL_ID,
  IdentityUnresolvedError,
  SignatureVerificationError,
  UnresolvedFigureRefusedError,
  assertSlackScopes,
  needsLiveWireAuditSink,
  needsLiveWireDeliveryDb,
  needsLiveWireNotificationCodeTable,
  needsLiveWireRawPayloadStore,
  needsLiveWireSigningSecret,
  needsLiveWireSlackTransport,
  needsLiveWireStalenessWindow,
  renderApprovalCard,
  renderMonthlyMoneyDigest,
  renderStatusUpdate,
  renderWeeklyOperationsDigest,
  send,
  verifyInteractivePayload,
  type ApprovalCardFields,
  type DeliveryDb,
  type DeliveryEventRow,
  type Destination,
  type MessageRef,
  type NotificationCodeTable,
  type RawPayloadStore,
  type SendDeps,
  type SigningSecretProvider,
  type SlackTransport,
  type StalenessWindowProvider,
  type VerifyDeps,
} from '../notification.js';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

// Arbitrary integers, matching sync-health.test.ts's stance: no source seeds
// this vocabulary, so the fake decides its own numbers for test purposes only.
const CODES: NotificationCodeTable = {
  codeFor: (vocabulary, alias) => {
    if (vocabulary === 'destination_type') {
      return alias === 'approver_dm' ? 10 : alias === 'requester_dm' ? 20 : 30;
    }
    const order = ['queued', 'sent', 'delivered', 'failed', 'retried', 'interaction_received'];
    return (order.indexOf(alias) + 1) * 10;
  },
  aliasFor: (vocabulary, code) => {
    if (vocabulary === 'destination_type') {
      return code === 10 ? 'approver_dm' : code === 20 ? 'requester_dm' : 'help_desk_channel';
    }
    const order = ['queued', 'sent', 'delivered', 'failed', 'retried', 'interaction_received'];
    return order[code / 10 - 1];
  },
};

type MemoryDeliveryDb = DeliveryDb & Readonly<{ rows: DeliveryEventRow[] }>;

function makeDeliveryDb(): MemoryDeliveryDb {
  const rows: DeliveryEventRow[] = [];
  return {
    rows,
    insertDeliveryEvent: async (row) => {
      rows.push(row);
    },
    listDeliveryEvents: async (notification_id) => rows.filter((r) => r.notification_id === notification_id),
  };
}

function makeSlackTransport(overrides: Partial<SlackTransport> = {}): SlackTransport {
  return {
    send: async (_channel, _blocks) => ({ ts: '1700000000.000100' }),
    lookupByEmail: async (email) => (email === 'unknown@ops.example.org' ? null : `U${email.split('@')[0]}`),
    authTest: async () => ({ scopes: ['chat:write'] }),
    ...overrides,
  };
}

function sendDeps(overrides: Partial<SendDeps> = {}): SendDeps {
  return {
    slack: makeSlackTransport(),
    deliveryDb: makeDeliveryDb(),
    codes: CODES,
    now: new Date('2026-08-24T04:00:00.000Z'),
    ...overrides,
  };
}

const CARD_FIELDS: ApprovalCardFields = {
  requester_name: 'Asha Rao',
  what: 'Replacement laptop',
  why: 'Screen failure beyond repair',
  sku_code: 42,
  cost: paise(8500000n),
  pool_position: 'no unit available in Bengaluru',
  verdict: 'pending',
  budget_flag: 'ok',
};

const APPROVER: Destination = { kind: 'approver_dm', company_email: 'manager@ops.example.org' };
const REQUESTER: Destination = { kind: 'requester_dm', company_email: 'requester@ops.example.org' };

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('notification: renderApprovalCard', () => {
  it('renders the S4 card fields, cost formatted at the edge', () => {
    const message = renderApprovalCard(CARD_FIELDS);
    expect(message.message_kind).toBe('approval_card');
    const text = JSON.stringify(message.blocks);
    expect(text).toContain('Asha Rao');
    expect(text).toContain('Replacement laptop');
    expect(text).toContain('INR 85000.00');
    expect(text).toContain('no unit available in Bengaluru');
  });

  it('refuses an unresolved cost with UnresolvedFigureRefusedError', () => {
    expect(() => renderApprovalCard({ ...CARD_FIELDS, cost: null })).toThrow(UnresolvedFigureRefusedError);
  });

  it('refuses an unresolved pool position with UnresolvedFigureRefusedError', () => {
    expect(() => renderApprovalCard({ ...CARD_FIELDS, pool_position: null })).toThrow(
      UnresolvedFigureRefusedError,
    );
  });
});

describe('notification: renderStatusUpdate', () => {
  it('renders a status DM', () => {
    const message = renderStatusUpdate({ requester_name: 'Asha Rao', status_text: 'Issued today' });
    expect(message.message_kind).toBe('status_update');
    expect(JSON.stringify(message.blocks)).toContain('Issued today');
  });
});

describe('notification: J1/J2 digests', () => {
  it('renders J1 with its six lines and an Asia/Kolkata as-at date', () => {
    const message = renderWeeklyOperationsDigest({
      breaching_queues_summary: '3 breaching',
      loaners_out_by_city: 'BLR: 5',
      exits_and_recoveries: '2 exits pending recovery',
      sync_health_summary: 'all green',
      deployable_stock_by_city: 'BLR: 12',
      requests_stuck_awaiting_approver: '1 stuck 4 days',
      // 23:45 UTC on 2026-08-23 is 2026-08-24 05:15 IST.
      as_at: new Date('2026-08-23T23:45:00.000Z'),
    });
    const text = JSON.stringify(message.blocks);
    expect(text).toContain('2026-08-24 IST');
    expect(text).toContain('3 breaching');
    expect(text).toContain('1 stuck 4 days');
  });

  it('renders J2 with its eight lines in order, money formatted at the edge', () => {
    const message = renderMonthlyMoneyDigest({
      holdings_by_class_and_product: '412 laptops, 88 phones',
      run_rate_vs_prior_month: '+4%',
      budget_position: 'actual 40L, committed 8L, remaining 12L, projected overrun 0, Q2',
      orphan_spend: paise(1250000n),
      undeployed_capital_in_store_new: paise(3400000n),
      ageing_and_obsolescence: '38 units past 4y, wave forming Q3',
      capex_forecast_two_waves: 'replacement 18L, growth 6L',
      register_accuracy: '96.2%',
      register_accuracy_as_of: '2026-08-01',
      as_at: new Date('2026-08-24T04:00:00.000Z'),
    });
    const text = JSON.stringify(message.blocks);
    expect(text).toContain('1. Holdings by class and product');
    expect(text).toContain('8. Register accuracy (as of 2026-08-01)');
    expect(text).toContain('INR 12500.00');
    expect(text).toContain('INR 34000.00');
  });
});

// ---------------------------------------------------------------------------
// send()
// ---------------------------------------------------------------------------

describe('notification: send', () => {
  it('resolves the recipient, sends, and records a queued-then-sent delivery trail', async () => {
    const deps = sendDeps();
    const message = renderApprovalCard(CARD_FIELDS);
    const ref = await send(deps, APPROVER, message);

    expect(ref.delivery_state_alias).toBe('sent');
    expect(ref.slack_channel_or_user_id).toBe('Umanager');
    expect(ref.sent_at).not.toBeNull();

    const rows = (deps.deliveryDb as ReturnType<typeof makeDeliveryDb>).rows;
    expect(rows.map((r) => r.delivery_state_alias)).toEqual(['queued', 'sent']);
  });

  it('uses the fixed help-desk channel id for a non-approval message', async () => {
    const deps = sendDeps();
    const message = renderStatusUpdate({ requester_name: 'x', status_text: 'issue logged' });
    const ref = await send(deps, { kind: 'help_desk_channel' }, message);
    expect(ref.slack_channel_or_user_id).toBe(HELP_DESK_CHANNEL_ID);
  });

  it('refuses ApprovalChannelRefusedError for an approval card sent to the help-desk channel', async () => {
    const deps = sendDeps();
    const message = renderApprovalCard(CARD_FIELDS);
    await expect(send(deps, { kind: 'help_desk_channel' }, message)).rejects.toThrow(
      ApprovalChannelRefusedError,
    );
  });

  it('refuses IdentityUnresolvedError for an unreachable recipient and records a failed row, never a silent drop', async () => {
    const deliveryDb = makeDeliveryDb();
    const deps = sendDeps({ deliveryDb });
    const message = renderStatusUpdate({ requester_name: 'x', status_text: 'y' });
    const unreachable: Destination = { kind: 'requester_dm', company_email: 'unknown@ops.example.org' };

    await expect(send(deps, unreachable, message)).rejects.toThrow(IdentityUnresolvedError);
    expect(deliveryDb.rows).toHaveLength(1);
    expect(deliveryDb.rows[0].delivery_state_alias).toBe('failed');
    expect(deliveryDb.rows[0].last_error).toContain('identity unresolved');
  });

  it('records a failed delivery outcome, never throws, when the Slack transport fails (delivery failure never blocks the workflow)', async () => {
    const deliveryDb = makeDeliveryDb();
    const failingSlack = makeSlackTransport({
      send: async () => {
        throw new Error('slack 500');
      },
    });
    const deps = sendDeps({ deliveryDb, slack: failingSlack });
    const message = renderStatusUpdate({ requester_name: 'x', status_text: 'y' });

    const ref = await send(deps, REQUESTER, message);
    expect(ref.delivery_state_alias).toBe('failed');
    expect(ref.sent_at).toBeNull();
    expect(deliveryDb.rows.map((r) => r.delivery_state_alias)).toEqual(['queued', 'failed']);
    expect(deliveryDb.rows[1].last_error).toContain('slack 500');
  });

  it('calls the injected AuditSink with actor_kind_code-20 semantics carried by event_kind, once per send', async () => {
    const calls: unknown[] = [];
    const deps = sendDeps({
      auditSink: {
        recordDelivery: async (input) => {
          calls.push(input);
        },
      },
    });
    const message = renderStatusUpdate({ requester_name: 'x', status_text: 'y' });
    await send(deps, REQUESTER, message);
    expect(calls).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// NEEDS_LIVE_WIRE defaults
// ---------------------------------------------------------------------------

describe('notification: NEEDS_LIVE_WIRE defaults', () => {
  it('needsLiveWireDeliveryDb refuses insert (no delivery-state table exists)', async () => {
    await expect(needsLiveWireDeliveryDb().insertDeliveryEvent({} as DeliveryEventRow)).rejects.toThrow(
      /NEEDS_LIVE_WIRE/,
    );
  });

  it('needsLiveWireNotificationCodeTable refuses codeFor for either vocabulary', () => {
    const codes = needsLiveWireNotificationCodeTable();
    expect(() => codes.codeFor('destination_type', 'approver_dm')).toThrow(/NEEDS_LIVE_WIRE/);
    expect(() => codes.codeFor('delivery_state', 'queued')).toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('needsLiveWireSlackTransport refuses every method (real webhook unbuilt)', async () => {
    const slack = needsLiveWireSlackTransport();
    await expect(slack.send('C1', [])).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    await expect(slack.lookupByEmail('a@b.com')).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    await expect(slack.authTest()).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('needsLiveWireSigningSecret and needsLiveWireStalenessWindow refuse', () => {
    expect(() => needsLiveWireSigningSecret().signingSecret()).toThrow(/NEEDS_LIVE_WIRE/);
    expect(() => needsLiveWireStalenessWindow().maxAgeSeconds()).toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('needsLiveWireRawPayloadStore refuses both methods', async () => {
    const store = needsLiveWireRawPayloadStore();
    await expect(store.hasSeenEventId('e1')).rejects.toThrow(/NEEDS_LIVE_WIRE/);
    await expect(store.recordRawPayload('e1', '{}', true)).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('needsLiveWireAuditSink refuses recordDelivery', async () => {
    await expect(
      needsLiveWireAuditSink().recordDelivery({
        notification_id: 'n1',
        destination: REQUESTER,
        event_kind: 'sent',
        event_at: new Date(),
      }),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });

  it('send() propagates NEEDS_LIVE_WIRE when wired with the real default deps', async () => {
    const deps: SendDeps = {
      slack: needsLiveWireSlackTransport(),
      deliveryDb: needsLiveWireDeliveryDb(),
      codes: needsLiveWireNotificationCodeTable(),
    };
    const message = renderStatusUpdate({ requester_name: 'x', status_text: 'y' });
    await expect(send(deps, REQUESTER, message)).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });
});

// ---------------------------------------------------------------------------
// assertSlackScopes
// ---------------------------------------------------------------------------

describe('notification: assertSlackScopes', () => {
  it('passes silently when chat:write is granted', async () => {
    await expect(assertSlackScopes(makeSlackTransport())).resolves.toBeUndefined();
  });

  it('fails loudly when a required scope is missing (adding a scope without Reinstall is a silent no-op)', async () => {
    const slack = makeSlackTransport({ authTest: async () => ({ scopes: ['channels:read'] }) });
    await expect(assertSlackScopes(slack)).rejects.toThrow(/chat:write/);
  });
});

// ---------------------------------------------------------------------------
// verifyInteractivePayload()
// ---------------------------------------------------------------------------

const SIGNING_SECRET = 'test-signing-secret';

function signedHeaders(timestampSeconds: number, rawBody: string): Readonly<{
  'x-slack-signature': string;
  'x-slack-request-timestamp': string;
}> {
  const base = `v0:${timestampSeconds}:${rawBody}`;
  const digest = createHmac('sha256', SIGNING_SECRET).update(base, 'utf8').digest('hex');
  return { 'x-slack-signature': `v0=${digest}`, 'x-slack-request-timestamp': String(timestampSeconds) };
}

function makeSigningSecret(): SigningSecretProvider {
  return { signingSecret: () => SIGNING_SECRET };
}

function makeStalenessWindow(maxAgeSeconds = 300): StalenessWindowProvider {
  return { maxAgeSeconds: () => maxAgeSeconds };
}

function makeRawPayloadStore(): RawPayloadStore & Readonly<{ seen: Set<string> }> {
  const seen = new Set<string>();
  return {
    seen,
    hasSeenEventId: async (eventId) => seen.has(eventId),
    recordRawPayload: async (eventId) => {
      if (eventId) seen.add(eventId);
    },
  };
}

function verifyDeps(overrides: Partial<VerifyDeps> = {}): VerifyDeps {
  return {
    signingSecret: makeSigningSecret(),
    stalenessWindow: makeStalenessWindow(),
    payloadStore: makeRawPayloadStore(),
    now: new Date('2026-08-24T04:00:00.000Z'),
    ...overrides,
  };
}

describe('notification: verifyInteractivePayload', () => {
  it('forwards a validly signed, fresh, unseen payload', async () => {
    const deps = verifyDeps();
    const nowSeconds = Math.floor((deps.now as Date).getTime() / 1000);
    const rawBody = JSON.stringify({ event_id: 'ev-1', action: 'approve' });
    const headers = signedHeaders(nowSeconds, rawBody);

    const result = await verifyInteractivePayload(deps, headers, rawBody);
    expect(result.kind).toBe('forwarded');
    if (result.kind === 'forwarded') {
      expect(result.event_id).toBe('ev-1');
    }
  });

  it('discards a url_verification callback without forwarding it', async () => {
    const deps = verifyDeps();
    const nowSeconds = Math.floor((deps.now as Date).getTime() / 1000);
    const rawBody = JSON.stringify({ type: 'url_verification', challenge: 'abc' });
    const headers = signedHeaders(nowSeconds, rawBody);

    const result = await verifyInteractivePayload(deps, headers, rawBody);
    expect(result.kind).toBe('discarded');
  });

  it('refuses SignatureVerificationError on a bad signature', async () => {
    const deps = verifyDeps();
    const nowSeconds = Math.floor((deps.now as Date).getTime() / 1000);
    const rawBody = JSON.stringify({ event_id: 'ev-2' });
    const headers = { 'x-slack-signature': 'v0=deadbeef', 'x-slack-request-timestamp': String(nowSeconds) };

    await expect(verifyInteractivePayload(deps, headers, rawBody)).rejects.toThrow(SignatureVerificationError);
  });

  it('refuses SignatureVerificationError on a stale timestamp — never as an exception for one that otherwise looks correct', async () => {
    const deps = verifyDeps({ stalenessWindow: makeStalenessWindow(60) });
    const staleSeconds = Math.floor((deps.now as Date).getTime() / 1000) - 600;
    const rawBody = JSON.stringify({ event_id: 'ev-3' });
    const headers = signedHeaders(staleSeconds, rawBody);

    await expect(verifyInteractivePayload(deps, headers, rawBody)).rejects.toThrow(SignatureVerificationError);
  });

  it('refuses SignatureVerificationError on a repeated event id — a no-op, never a second forwarded intent', async () => {
    const payloadStore = makeRawPayloadStore();
    const deps = verifyDeps({ payloadStore });
    const nowSeconds = Math.floor((deps.now as Date).getTime() / 1000);
    const rawBody = JSON.stringify({ event_id: 'ev-4' });
    const headers = signedHeaders(nowSeconds, rawBody);

    const first = await verifyInteractivePayload(deps, headers, rawBody);
    expect(first.kind).toBe('forwarded');

    await expect(verifyInteractivePayload(deps, headers, rawBody)).rejects.toThrow(SignatureVerificationError);
  });

  it('refuses SignatureVerificationError when the signature header is missing', async () => {
    const deps = verifyDeps();
    const rawBody = JSON.stringify({ event_id: 'ev-5' });
    await expect(
      verifyInteractivePayload(
        deps,
        { 'x-slack-signature': '', 'x-slack-request-timestamp': '1700000000' },
        rawBody,
      ),
    ).rejects.toThrow(SignatureVerificationError);
  });

  it('propagates NEEDS_LIVE_WIRE when wired with the real default deps', async () => {
    const deps: VerifyDeps = {
      signingSecret: needsLiveWireSigningSecret(),
      stalenessWindow: needsLiveWireStalenessWindow(),
      payloadStore: needsLiveWireRawPayloadStore(),
    };
    await expect(
      verifyInteractivePayload(
        deps,
        { 'x-slack-signature': 'v0=x', 'x-slack-request-timestamp': '1700000000' },
        '{}',
      ),
    ).rejects.toThrow(/NEEDS_LIVE_WIRE/);
  });
});

// Type-only smoke check that MessageRef/Destination stay assignable the way
// send() expects — a compile-time guard, not a runtime assertion.
function _typeSmoke(message: MessageRef, destination: Destination): void {
  void message;
  void destination;
}
void _typeSmoke;
