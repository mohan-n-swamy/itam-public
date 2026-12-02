import { describe, expect, it, vi } from 'vitest';
import type { DbHandle } from '../../db/pool.js';
import { DESTINATION_GAP, FEED_DIAL, OpsAlertReadError, OpsAlertRefusedError, alertWebhookUrl, resolveAlertConfig, runOpsAlert, unhealthyReasons, type OpsCounts } from '../ops-alert-runtime.js';

const thresholds = { ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS: '900', ITAM_ALERT_LOOKBACK_SECONDS: '1800' };
const healthy: OpsCounts = { request_notification_backlog: 0, reminder_notification_backlog: 0, request_notification_failed_40: 0,
  request_notification_uncertain_80: 0, reminder_notification_failed_40: 0, reminder_notification_uncertain_80: 0,
  request_notification_lease_expired_70: 0, provider_assignment_lease_expired_1520: 0, provider_assignment_retry_1530: 0,
  provider_assignment_reconciliation_1540: 0, people_feed_status_ok: true, people_feed_age_seconds: 60, people_feed_maximum_age_seconds: 86400 };
/** Fake database: answers each count from the table and state named in the SQL, so a wrong query reads a wrong number. */
function fakeDb(counts: OpsCounts): DbHandle & { sql: string[] } {
  const sql: string[] = [];
  const query = async (text: string) => {
    sql.push(text);
    if (text.includes('policy_publication')) return { rowCount: 1, rows: counts.people_feed_maximum_age_seconds === null ? [] : [{ version_id: 'v', publication_number: 1,
      previous_version_id: null, effective_at: new Date(0), published_at: new Date(0), values: { [FEED_DIAL]: counts.people_feed_maximum_age_seconds } }] };
    if (text.includes('sync_state')) return { rowCount: 1, rows: counts.people_feed_age_seconds === null ? [] : [{ ok: counts.people_feed_status_ok, age: counts.people_feed_age_seconds }] };
    if (!text.includes('count(*)')) return { rowCount: 0, rows: [] };
    const reminder = text.includes('reminder_notification'), prefix = reminder ? 'reminder_notification' : 'request_notification';
    const key = text.includes('provider_assignment_attempt') ? (text.includes('state_code=1530') ? 'provider_assignment_retry_1530' : 'provider_assignment_reconciliation_1540')
      : text.includes('provider_assignment') ? 'provider_assignment_lease_expired_1520'
      : text.includes('last.state_code=70') ? 'request_notification_lease_expired_70'
      : text.includes('_outbox') ? `${prefix}_backlog` : text.includes('state_code=40') ? `${prefix}_failed_40` : `${prefix}_uncertain_80`;
    return { rowCount: 1, rows: [{ n: counts[key as keyof OpsCounts] }] };
  };
  return { sql, query, transaction: work => work({ query }), end: async () => {} };
}

describe('alert configuration', () => {
  it('names the missing threshold instead of defaulting it', () => {
    for (const name of Object.keys(thresholds)) {
      const env = { ...thresholds, [name]: undefined };
      expect(() => resolveAlertConfig(env)).toThrow(OpsAlertRefusedError);
      try { resolveAlertConfig(env); } catch (error) { expect((error as OpsAlertRefusedError).missing_input).toBe(name); }
    }
    for (const bad of ['0', '-5', '1.5', '15m', ' 900']) expect(() => resolveAlertConfig({ ...thresholds, ITAM_ALERT_LOOKBACK_SECONDS: bad })).toThrow(/positive whole number/);
  });
  it('needs the gate and the destination together', () => {
    const url = 'https://hooks.example.invalid/services/T/B/x';
    expect(resolveAlertConfig(thresholds).webhook_url).toBeNull();
    expect(resolveAlertConfig({ ...thresholds, ITAM_ALERT_WEBHOOK_URL: url }).webhook_url).toBeNull();
    expect(resolveAlertConfig({ ...thresholds, ITAM_ALERT_WEBHOOK_URL: url, ITAM_ALERTS_ENABLED: 'TRUE' }).webhook_url).toBeNull();
    expect(resolveAlertConfig({ ...thresholds, ITAM_ALERTS_ENABLED: 'true' }).webhook_url).toBeNull();
    expect(resolveAlertConfig({ ...thresholds, ITAM_ALERT_WEBHOOK_URL: url, ITAM_ALERTS_ENABLED: 'true' }).webhook_url).toBe(url);
  });
  it('refuses any destination that is not a plain HTTPS URL', () => {
    expect(alertWebhookUrl('https://hooks.example.invalid/a/b')).toBe('https://hooks.example.invalid/a/b');
    for (const bad of ['http://hooks.example.invalid/a', 'https://user:pw@hooks.example.invalid/a', 'https://hooks.example.invalid/a?token=1',
      'https://hooks.example.invalid/a#x', 'file:///etc/passwd', 'not a url'])
      expect(() => resolveAlertConfig({ ...thresholds, ITAM_ALERTS_ENABLED: 'true', ITAM_ALERT_WEBHOOK_URL: bad })).toThrow(/HTTPS URL/);
  });
});

describe('ops alert pass', () => {
  const config = { backlog_max_age_seconds: 900, lookback_seconds: 1800 };
  const url = 'https://hooks.example.invalid/services/x';
  it('reads inside a read-only transaction and stays silent when healthy', async () => {
    const db = fakeDb(healthy), transport = vi.fn();
    const report = await runOpsAlert(db, { ...config, webhook_url: url }, transport);
    expect(db.sql[0]).toMatch(/^SET TRANSACTION READ ONLY.*statement_timeout='30s'.*lock_timeout='10s'/);
    // The shared policy-publication lock is the last thing taken, so it is held only until COMMIT.
    const counts = db.sql.flatMap((text, index) => /count\(\*\)|sync_state/.test(text) ? [index] : []);
    const lock = db.sql.findIndex(text => text.includes('pg_advisory_xact_lock_shared'));
    expect(counts).toHaveLength(11);
    expect(lock).toBeGreaterThan(Math.max(...counts));
    expect(db.sql.length - lock).toBe(2); // the lock, then the one policy read
    expect(db.sql.some(text => /\b(INSERT|UPDATE|DELETE)\b/.test(text))).toBe(false);
    expect(report).toMatchObject({ healthy: true, reasons: [], counts: healthy, delivery: 'not_needed' });
    expect(transport).not.toHaveBeenCalled();
  });
  it('reports the destination gap and sends nothing when unconfigured, healthy or not', async () => {
    const transport = vi.fn();
    expect((await runOpsAlert(fakeDb(healthy), { ...config, webhook_url: null }, transport))).toMatchObject({ healthy: true, delivery: DESTINATION_GAP });
    const sick = await runOpsAlert(fakeDb({ ...healthy, request_notification_failed_40: 2 }), { ...config, webhook_url: null }, transport);
    expect(sick).toMatchObject({ healthy: false, reasons: ['request_notification_failed_40'], delivery: DESTINATION_GAP });
    expect(transport).not.toHaveBeenCalled();
  });
  it('maps every count to its own reason', async () => {
    for (const key of Object.keys(healthy).filter(k => !k.startsWith('people_feed_')) as (keyof OpsCounts)[]) {
      const report = await runOpsAlert(fakeDb({ ...healthy, [key]: 3 }), { ...config, webhook_url: null }, vi.fn());
      expect(report.reasons).toEqual([key]);
      expect(report.counts[key]).toBe(3);
    }
  });
  it('is red from birth on the people feed', () => {
    expect(unhealthyReasons({ ...healthy, people_feed_status_ok: false })).toEqual(['people_feed_status_not_ok']);
    expect(unhealthyReasons({ ...healthy, people_feed_age_seconds: 86401 })).toEqual(['people_feed_stale']);
    expect(unhealthyReasons({ ...healthy, people_feed_age_seconds: -400 })).toEqual(['people_feed_stale']);
    expect(unhealthyReasons({ ...healthy, people_feed_age_seconds: null, people_feed_status_ok: false })).toEqual(['people_feed_status_not_ok', 'people_feed_never_synced']);
    expect(unhealthyReasons({ ...healthy, people_feed_maximum_age_seconds: null })).toEqual([`policy_unpublished:${FEED_DIAL}`]);
  });
  it('posts counts only: no key outside the declared set reaches the destination', async () => {
    const transport = vi.fn(async () => new Response('ok'));
    const counts = { ...healthy, request_notification_uncertain_80: 1, provider_assignment_reconciliation_1540: 2 };
    const report = await runOpsAlert(fakeDb(counts), { ...config, webhook_url: url }, transport as unknown as typeof fetch);
    expect(report).toMatchObject({ healthy: false, delivery: 'posted' });
    expect(transport).toHaveBeenCalledTimes(1);
    const [target, init] = transport.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe(url);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    const body = JSON.parse(String(init.body));
    expect(Object.keys(body).sort()).toEqual(['counts', 'healthy', 'reasons', 'text', 'thresholds']);
    expect(Object.keys(body.counts).sort()).toEqual(Object.keys(healthy).sort());
    expect(Object.values(body.counts).every(v => v === null || typeof v === 'number' || typeof v === 'boolean')).toBe(true);
    expect(body.text).toBe('ITAM operations unhealthy: request_notification_uncertain_80, provider_assignment_reconciliation_1540');
  });
  it('treats a refused or failed post as unhealthy and never retries it', async () => {
    const counts = { ...healthy, reminder_notification_backlog: 1 };
    const refused = vi.fn(async () => new Response('no', { status: 500 }));
    expect(await runOpsAlert(fakeDb(counts), { ...config, webhook_url: url }, refused as unknown as typeof fetch))
      .toMatchObject({ healthy: false, reasons: ['reminder_notification_backlog', 'alert_post_refused'], delivery: 'refused_500' });
    const broken = vi.fn(async () => { throw new Error('secret https://hooks.example.invalid/services/x'); });
    const failed = await runOpsAlert(fakeDb(counts), { ...config, webhook_url: url }, broken as unknown as typeof fetch);
    expect(failed).toMatchObject({ healthy: false, reasons: ['reminder_notification_backlog', 'alert_post_failed'], delivery: 'failed' });
    expect(JSON.stringify(failed)).not.toContain('hooks.example');
    expect(refused).toHaveBeenCalledTimes(1); expect(broken).toHaveBeenCalledTimes(1);
  });
  it('posts a read failure by reason code only, then still throws so the run exits 1', async () => {
    const transport = vi.fn(async () => new Response('ok'));
    const down: DbHandle = { query: async () => ({ rows: [], rowCount: 0 }), end: async () => {},
      transaction: async () => { throw new Error('connect ECONNREFUSED secret-host row=(person-7)'); } };
    const thrown = await runOpsAlert(down, { ...config, webhook_url: url }, transport as unknown as typeof fetch).catch((error: unknown) => error);
    expect(thrown).toBeInstanceOf(OpsAlertReadError);
    expect(thrown).toMatchObject({ reason: 'ops_alert_read_failed', delivery: 'posted' });
    expect(transport).toHaveBeenCalledTimes(1);
    const [target, init] = transport.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe(url);
    expect(JSON.parse(String(init.body))).toEqual({ text: 'ITAM operations alert pass could not read: ops_alert_read_failed', healthy: false, reasons: ['ops_alert_read_failed'] });
    // Gate off: the same failure still throws and posts nothing.
    const silent = vi.fn();
    await expect(runOpsAlert(down, { ...config, webhook_url: null }, silent)).rejects.toMatchObject({ reason: 'ops_alert_read_failed', delivery: DESTINATION_GAP });
    expect(silent).not.toHaveBeenCalled();
    // A destination that is also down is reported on the thrown error, never retried.
    const broken = vi.fn(async () => { throw new Error('down'); });
    await expect(runOpsAlert(down, { ...config, webhook_url: url }, broken as unknown as typeof fetch)).rejects.toMatchObject({ delivery: 'failed' });
    expect(broken).toHaveBeenCalledTimes(1);
  });
  it('gives up on a read that hangs, inside the deadline, and posts that too', async () => {
    const transport = vi.fn(async () => new Response('ok'));
    const hung: DbHandle = { query: async () => ({ rows: [], rowCount: 0 }), end: async () => {}, transaction: () => new Promise<never>(() => {}) };
    const started = Date.now();
    await expect(runOpsAlert(hung, { ...config, webhook_url: url }, transport as unknown as typeof fetch, 20)).rejects.toMatchObject({ reason: 'ops_alert_read_timeout', delivery: 'posted' });
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(JSON.parse(String((transport.mock.calls[0] as unknown as [string, RequestInit])[1].body)).reasons).toEqual(['ops_alert_read_timeout']);
    // Positive control: the same deadline leaves a read that answers alone.
    await expect(runOpsAlert(fakeDb(healthy), { ...config, webhook_url: url }, transport as unknown as typeof fetch, 20)).resolves.toMatchObject({ healthy: true });
  });
});
