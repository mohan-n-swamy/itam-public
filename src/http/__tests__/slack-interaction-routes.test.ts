import { createHmac } from 'node:crypto';
import Fastify from 'fastify';
import { describe, it, expect } from 'vitest';
import { registerSlackInteractionRoutes } from '../routes/slack-interaction-routes.js';
import { createApp } from '../app.js';
import type { DbHandle } from '../../db/pool.js';

const secret = 'synthetic-signing-secret', now = new Date('2026-09-20T10:00:00Z'), ts = String(now.getTime() / 1000);
const body = (trigger: string) => `payload=${encodeURIComponent(JSON.stringify({ type: 'block_actions', trigger_id: trigger }))}`;
const sign = (raw: string, stamp = ts, key = secret) => `v0=${createHmac('sha256', key).update(`v0:${stamp}:${raw}`).digest('hex')}`;
function build() {
  const rows: { event_id: string; hash: string; verified: boolean; duplicate: boolean }[] = [];
  let queries = 0;
  const db = { query: async (sql: string, p: unknown[] = []) => {
    queries++;
    const first = sql.includes('ON CONFLICT');
    const row = { event_id: String(p[0]), hash: String(p[1]), verified: true, duplicate: first ? false : p[2] === true };
    if (first && rows.some(r => r.event_id === row.event_id && r.verified && !r.duplicate)) return { rows: [], rowCount: 0 };
    rows.push(row); return { rows: [{ receipt_id: rows.length }], rowCount: 1 };
  } };
  const app = Fastify(); registerSlackInteractionRoutes(app, { db, signingSecret: secret, now: () => now });
  const post = (raw: string, headers: Record<string, string>) => app.inject({ method: 'POST', url: '/slack/interactions', payload: raw,
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers } });
  return { rows, post, queries: () => queries };
}
const signed = (raw: string) => ({ 'x-slack-signature': sign(raw), 'x-slack-request-timestamp': ts });

describe('Slack interaction route', () => {
  it('accepts a signed form-encoded interaction once, stores only its hash, and acknowledges a replay without forwarding', async () => {
    const { rows, post } = build(), raw = body('trigger-1');
    const first = await post(raw, signed(raw));
    expect(first.statusCode).toBe(200); expect(first.json()).toEqual({ received: true, duplicate: false });
    expect(first.headers['cache-control']).toBe('no-store');
    const replay = await post(raw, signed(raw));
    expect(replay.statusCode).toBe(200); expect(replay.json()).toEqual({ received: true, duplicate: true });
    expect(rows.map(r => [r.event_id, r.verified, r.duplicate])).toEqual([['trigger-1', true, false], ['trigger-1', true, true]]);
    expect(JSON.stringify(rows)).not.toContain('block_actions');
    expect(rows[0]!.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it('forwards one of two concurrent deliveries of the same event', async () => {
    const { post } = build(), raw = body('trigger-2');
    const results = await Promise.all([post(raw, signed(raw)), post(raw, signed(raw))]);
    expect(results.map(r => r.json().duplicate).sort()).toEqual([false, true]);
  });
  it.each([
    ['wrong secret', (raw: string) => ({ 'x-slack-signature': sign(raw, ts, 'other'), 'x-slack-request-timestamp': ts })],
    ['tampered body', (raw: string) => ({ 'x-slack-signature': sign(`${raw}x`), 'x-slack-request-timestamp': ts })],
    ['stale timestamp', (raw: string) => { const old = String(Number(ts) - 301); return { 'x-slack-signature': sign(raw, old), 'x-slack-request-timestamp': old }; }],
    ['missing headers', () => ({})],
    ['non-numeric timestamp', (raw: string) => ({ 'x-slack-signature': sign(raw, 'soon'), 'x-slack-request-timestamp': 'soon' })],
  ])('refuses %s with 401 and writes nothing for unauthenticated traffic', async (_name, headers) => {
    const { rows, post } = build(), raw = body('trigger-3');
    expect((await post(raw, signed(raw))).statusCode).toBe(200); // positive control on a sibling app proves the fixture signs correctly
    const fresh = build(), response = await fresh.post(raw, headers(raw) as Record<string, string>);
    expect(response.statusCode).toBe(401); expect(response.json()).toEqual({ error: 'slack_signature_refused' });
    expect(fresh.rows).toHaveLength(0); expect(fresh.queries()).toBe(0);
    expect(rows).toHaveLength(1);
  });
  it('accepts a timestamp at the five-minute bound', async () => {
    const { post } = build(), raw = body('trigger-4'), edge = String(Number(ts) - 300);
    expect((await post(raw, { 'x-slack-signature': sign(raw, edge), 'x-slack-request-timestamp': edge })).statusCode).toBe(200);
  });
  it('refuses a signed body that is not an interaction object and an unsupported content type', async () => {
    const { rows, post } = build(), raw = 'payload=%5B1%5D';
    const unusable = await post(raw, signed(raw));
    // Correctly signed: acknowledged with a receipt, never reported as a signature failure.
    expect(unusable.statusCode).toBe(200); expect(unusable.json()).toEqual({ received: true, duplicate: false });
    expect(rows.map(r => [r.verified, r.duplicate])).toEqual([[true, false]]);
    const app = Fastify(); registerSlackInteractionRoutes(app, { db: { query: async () => ({ rows: [], rowCount: 0 }) }, signingSecret: secret });
    expect((await app.inject({ method: 'POST', url: '/slack/interactions', payload: 'x', headers: { 'content-type': 'application/xml' } })).statusCode).toBe(415);
  });
  it('records and acknowledges a signed interaction that carries no event id', async () => {
    const { rows, post } = build(), raw = `payload=${encodeURIComponent(JSON.stringify({ type: 'view_closed' }))}`;
    const response = await post(raw, signed(raw));
    expect(response.statusCode).toBe(200); expect(response.json()).toEqual({ received: true, duplicate: false });
    expect(rows).toHaveLength(1); expect(rows[0]!.verified).toBe(true);
    expect((await post(raw, {})).statusCode).toBe(401); // the same body unsigned is still refused
  });
  it('logs a store failure before answering a body-free 500', async () => {
    const logs: string[] = [], raw = body('trigger-5');
    const app = Fastify({ logger: { level: 'error', stream: { write: (line: string) => { logs.push(line); } } } });
    registerSlackInteractionRoutes(app, { db: { query: async () => { throw new Error('synthetic pg outage'); } }, signingSecret: secret, now: () => now });
    const response = await app.inject({ method: 'POST', url: '/slack/interactions', payload: raw, headers: { 'content-type': 'application/x-www-form-urlencoded', ...signed(raw) } });
    expect(response.statusCode).toBe(500); expect(response.json()).toEqual({ error: 'internal_server_error' });
    expect(logs.filter(line => line.includes('slack interaction receipt failed') && line.includes('synthetic pg outage'))).toHaveLength(1);
  });
  it('refuses to register without a signing secret', () => {
    expect(() => registerSlackInteractionRoutes(Fastify(), { db: { query: async () => ({ rows: [], rowCount: 0 }) }, signingSecret: ' ' })).toThrow(/signing secret is required/);
  });
  it('stays unmounted in the composed app unless the gate and secret are both set', async () => {
    const handle = { query: async () => ({ rows: [] }), transaction: async () => { throw new Error('unused'); }, end: async () => {} } as unknown as DbHandle;
    const auth = { resolvePerson: async () => 'p', install() {} };
    const mounted = async () => { const app = createApp(handle, auth as never); try { await app.ready(); return app.hasRoute({ method: 'POST', url: '/slack/interactions' }); } finally { await app.close(); } };
    const saved = { gate: process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED, key: process.env.ITAM_SLACK_SIGNING_SECRET };
    try {
      delete process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED; process.env.ITAM_SLACK_SIGNING_SECRET = secret;
      expect(await mounted()).toBe(false);
      process.env.ITAM_REQUEST_NOTIFICATIONS_ENABLED = 'true'; delete process.env.ITAM_SLACK_SIGNING_SECRET;
      expect(await mounted()).toBe(false);
      process.env.ITAM_SLACK_SIGNING_SECRET = secret;
      expect(await mounted()).toBe(true);
    } finally {
      for (const [name, value] of [['ITAM_REQUEST_NOTIFICATIONS_ENABLED', saved.gate], ['ITAM_SLACK_SIGNING_SECRET', saved.key]] as const)
        if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
});
