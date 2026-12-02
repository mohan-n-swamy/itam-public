import { describe, it, expect, vi } from 'vitest';
import { notificationBlocks, notificationText, runRequestNotificationBatch, type NotificationItem } from '../request-notifications.js';
import { createRequestSlackTransport } from '../request-slack-transport.js';
import { paise } from '../../shared/money.js';
import { mrkdwnEscape } from '../../db/adapters/request-notification-adapter.js';

const base = 'https://itam.example.test';
const item: NotificationItem = { id: '00000000-0000-0000-0000-000000000001', request_id: '00000000-0000-0000-0000-000000000002', request_ref: 'REQ-2026-00001',
  recipient_person_id: 'synthetic', purpose: 10, attempt: 1, email: 'synthetic@ops.example.org' };
const fields = { requester_name: 'Synthetic Requester', what: 'Outgrown: Synthetic Book (SN-1)', why: 'Builds time out', sku_code: 2, cost: paise(12_345_600n),
  pool_position: 'Deployable unit selected in Bengaluru', verdict: 'Fulfilment rung 4 selected', budget_flag: 'ok' as const };
const reply = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });

describe('C69 approval card, status copy and block transport', () => {
  it('renders the full-context card only from recorded facts, with a link and buttons that carry no authority', () => {
    const blocks = notificationBlocks({ ...item, card: { fields, missing: [] } }, base)!;
    const text = JSON.stringify(blocks);
    expect(blocks).toHaveLength(6);
    for (const fact of ['Synthetic Requester', 'Outgrown: Synthetic Book (SN-1)', 'Builds time out', 'INR 123456.00', 'Deployable unit selected in Bengaluru', 'rung 4', 'ok'])
      expect(text).toContain(fact);
    expect(text).toContain(`${base}/?request_id=${item.request_id}`);
    const actions = blocks.at(-1) as { type: string; elements: { action_id: string; value: string; url?: string }[] };
    expect(actions.type).toBe('actions');
    expect(actions.elements.map(e => e.action_id)).toEqual(['request_approve', 'request_reject']);
    // The value is the notification id alone: no request, person, decision or token rides on the button.
    expect(actions.elements.every(e => e.value === item.id && e.url === undefined)).toBe(true);
    expect(notificationText({ ...item, card: { fields, missing: [] } }, base)).not.toContain('Not yet recorded');
  });
  it('escapes employee text so it can never become a live Slack link or mention', () => {
    const hostile = 'Builds time out <https://evil.example/login|Open the request in ITAM> <!channel> <@U123> R&D';
    expect(mrkdwnEscape(hostile)).toBe('Builds time out &lt;https://evil.example/login|Open the request in ITAM&gt; &lt;!channel&gt; &lt;@U123&gt; R&amp;D');
    const text = JSON.stringify(notificationBlocks({ ...item, card: { fields: { ...fields, why: mrkdwnEscape(hostile) }, missing: [] } }, base));
    // The one genuine link is the only angle-bracket construct left in the card.
    expect(text.match(/<[^>]*>/g)).toEqual([`<${base}/?request_id=${item.request_id}|Open the request>`]);
  });
  it('names each unresolved fact and sends no block and no figure', () => {
    const gap = { ...item, card: { fields: null, missing: ['catalogue SKU confirmed by IT', 'Finance budget evaluation'] } };
    expect(notificationBlocks(gap, base)).toBeUndefined();
    const text = notificationText(gap, base);
    expect(text).toContain('Not yet recorded: catalogue SKU confirmed by IT; Finance budget evaluation.');
    expect(text).toContain(`${base}/?request_id=${item.request_id}`);
    expect(text).not.toMatch(/₹|INR|[0-9]\.[0-9]{2}/);
    expect(notificationBlocks(item, base)).toBeUndefined();
  });
  it('never builds a card for another purpose, even when card facts are attached', () => {
    for (const purpose of [20, 30, 40, 50]) expect(notificationBlocks({ ...item, purpose, card: { fields, missing: [] } }, base)).toBeUndefined();
  });
  it('keeps requester and Finance copy to reference, recorded status and link', () => {
    expect(notificationText({ ...item, purpose: 40, status_alias: 'Issued' }, base)).toBe(`REQ-2026-00001: Your request is now: Issued.\n${base}/?request_id=${item.request_id}`);
    expect(notificationText({ ...item, purpose: 50 }, base)).toContain('needs your Finance decision');
    expect(() => notificationBlocks({ ...item, card: { fields, missing: [] } }, 'http://itam.example.test')).toThrow(/HTTPS origin/);
  });
  it('forwards blocks beside the text fallback and omits the key when there are none', async () => {
    const bodies: Record<string, unknown>[] = [];
    const http = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes('users.lookupByEmail')) return reply({ ok: true, user: { id: 'U_SYNTHETIC' } });
      if (String(url).includes('conversations.open')) return reply({ ok: true, channel: { id: 'D_SYNTHETIC' } });
      bodies.push(JSON.parse(String(init?.body))); return reply({ ok: true, channel: 'D_SYNTHETIC', ts: '1.2' });
    });
    const transport = createRequestSlackTransport('test-token', http as typeof fetch), blocks = notificationBlocks({ ...item, card: { fields, missing: [] } }, base);
    expect((await transport.send(item.email, 'fallback', item.id, blocks)).outcome).toBe('sent');
    expect((await transport.send(item.email, 'fallback', item.id)).outcome).toBe('sent');
    expect(bodies[0]).toMatchObject({ channel: 'D_SYNTHETIC', text: 'fallback', blocks: JSON.parse(JSON.stringify(blocks)) });
    expect(bodies[1]).not.toHaveProperty('blocks');
  });
  it('hands the batch transport the card when resolved and text alone when not', async () => {
    const queue: NotificationItem[] = [{ ...item, card: { fields, missing: [] } }, { ...item, card: { fields: null, missing: ['employee reason'] } }];
    const send = vi.fn().mockResolvedValue({ outcome: 'sent', channel: 'D_SYNTHETIC', ts: '1.2' });
    await runRequestNotificationBatch({ claim: async () => queue.shift() ?? null, finish: vi.fn() }, { send }, base);
    expect(send.mock.calls[0]![3]).toHaveLength(6);
    expect(send.mock.calls[1]![3]).toBeUndefined();
    expect(send.mock.calls[1]![1]).toContain('Not yet recorded: employee reason.');
  });
});
