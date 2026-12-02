// PRD stabilize exit 5: "failures alert rather than rot". One read-only pass over the durable delivery,
// lease, people-feed and provider-attempt history. Counts only: no person, request or asset identifier
// leaves this module, neither to the journal line nor to the webhook.
import type { DbHandle, Queryable } from '../db/pool.js';
import { readPublishedPolicy } from '../services/policy-publication.js';

export const FEED_DIAL = 'people_feed.maximum_snapshot_age_seconds';
export const DESTINATION_GAP = 'alert destination not configured';
/** A missing operator input is named, never defaulted: no source decides these values. */
export class OpsAlertRefusedError extends Error {
  constructor(readonly missing_input: string, message: string) { super(message); }
}
/** The read itself failed or hung. Carries a reason code only: pg puts row values in its errors. */
export class OpsAlertReadError extends Error {
  constructor(readonly reason: 'ops_alert_read_failed' | 'ops_alert_read_timeout', readonly delivery: string, message: string = reason) { super(message); }
}
export type AlertThresholds = Readonly<{ backlog_max_age_seconds: number; lookback_seconds: number }>;
export type AlertConfig = AlertThresholds & Readonly<{ webhook_url: string | null }>;
export type OpsCounts = {
  request_notification_backlog: number; reminder_notification_backlog: number;
  request_notification_failed_40: number; request_notification_uncertain_80: number;
  reminder_notification_failed_40: number; reminder_notification_uncertain_80: number;
  request_notification_lease_expired_70: number; provider_assignment_lease_expired_1520: number;
  provider_assignment_retry_1530: number; provider_assignment_reconciliation_1540: number;
  people_feed_status_ok: boolean; people_feed_age_seconds: number | null; people_feed_maximum_age_seconds: number | null;
};

function seconds(env: NodeJS.ProcessEnv, name: string): number {
  const raw = env[name];
  if (!raw) throw new OpsAlertRefusedError(name, `${name} is unset; no default exists`);
  if (!/^[1-9]\d{0,7}$/.test(raw)) throw new OpsAlertRefusedError(name, `${name} must be a positive whole number of seconds`);
  return Number(raw);
}
/** A webhook carries a path, so unlike notificationText's bare origin a path is allowed; the rest of that check holds. */
export function alertWebhookUrl(raw: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { throw new OpsAlertRefusedError('ITAM_ALERT_WEBHOOK_URL', 'Alert webhook must be an HTTPS URL'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new OpsAlertRefusedError('ITAM_ALERT_WEBHOOK_URL', 'Alert webhook must be an HTTPS URL without credentials, query or fragment');
  return url.href;
}
/** Delivery needs the gate AND the destination. The gate alone, or the URL alone, sends nothing. */
export function resolveAlertConfig(env: NodeJS.ProcessEnv): AlertConfig {
  const thresholds = { backlog_max_age_seconds: seconds(env, 'ITAM_ALERT_BACKLOG_MAX_AGE_SECONDS'), lookback_seconds: seconds(env, 'ITAM_ALERT_LOOKBACK_SECONDS') };
  const raw = env.ITAM_ALERTS_ENABLED === 'true' ? env.ITAM_ALERT_WEBHOOK_URL : undefined;
  return { ...thresholds, webhook_url: raw ? alertWebhookUrl(raw) : null };
}

const latest = (table: string) => `LEFT JOIN LATERAL(SELECT state_code,event_at,retry_at FROM ${table} a WHERE a.notification_id=o.notification_id ORDER BY attempt_id DESC LIMIT 1) last ON true`;
const since = `clock_timestamp()-make_interval(secs=>$1)`;
/** Every window is computed by the database clock; no JS Date enters a comparison. */
export async function readOpsCounts(tx: Queryable, thresholds: AlertThresholds): Promise<OpsCounts> {
  await tx.query("SET TRANSACTION READ ONLY; SET LOCAL statement_timeout='30s'; SET LOCAL lock_timeout='10s'");
  const one = async (sql: string, value: number | null): Promise<number> => Number((await tx.query(sql, value === null ? [] : [value])).rows[0].n);
  const backlog = thresholds.backlog_max_age_seconds, lookback = thresholds.lookback_seconds;
  const attempts = (table: string, state: number) => one(`SELECT count(*)::int n FROM ${table} WHERE state_code=${state} AND event_at>=${since}`, lookback);
  const provider = (state: number) => one(`SELECT count(*)::int n FROM provider_assignment_attempt WHERE state_code=${state} AND recorded_at>=${since}`, lookback);
  const feed = (await tx.query(`SELECT status='ok' AS ok,EXTRACT(EPOCH FROM (clock_timestamp()-last_synced_at))::int AS age
    FROM sync_state WHERE source='hrms.employee_master'`)).rows[0];
  const counted = {
    // Claimable work nobody claimed: never attempted, or a retry (50) whose instant has passed.
    request_notification_backlog: await one(`SELECT count(*)::int n FROM request_notification_outbox o ${latest('request_notification_attempt')}
      WHERE o.created_at<${since} AND (last.state_code IS NULL OR (last.state_code=50 AND last.retry_at<=clock_timestamp()))`, backlog),
    reminder_notification_backlog: await one(`SELECT count(*)::int n FROM reminder_notification_outbox o ${latest('reminder_notification_attempt')}
      WHERE o.created_at<${since} AND last.state_code IS NULL`, backlog),
    request_notification_failed_40: await attempts('request_notification_attempt', 40),
    request_notification_uncertain_80: await attempts('request_notification_attempt', 80),
    reminder_notification_failed_40: await attempts('reminder_notification_attempt', 40),
    reminder_notification_uncertain_80: await attempts('reminder_notification_attempt', 80),
    // The sender lease is the adapter's own five minutes (request-notification-adapter claim()); a disabled worker never converts it to 80.
    request_notification_lease_expired_70: await one(`SELECT count(*)::int n FROM request_notification_outbox o ${latest('request_notification_attempt')}
      WHERE last.state_code=70 AND last.event_at<clock_timestamp()-interval '5 minutes'`, null),
    provider_assignment_lease_expired_1520: await one('SELECT count(*)::int n FROM provider_assignment WHERE state_code=1520 AND lease_until<=clock_timestamp()', null),
    provider_assignment_retry_1530: await provider(1530),
    provider_assignment_reconciliation_1540: await provider(1540),
  };
  // Last statement: the shared policy-publication lock is held only until COMMIT, so a publisher never waits out the counts.
  const dial = (await readPublishedPolicy(tx))?.values[FEED_DIAL];
  return { ...counted,
    people_feed_status_ok: feed?.ok === true,
    people_feed_age_seconds: typeof feed?.age === 'number' ? feed.age : null,
    people_feed_maximum_age_seconds: typeof dial === 'number' && Number.isSafeInteger(dial) && dial > 0 ? dial : null,
  };
}
/** Red from birth (sync-health doctrine): a feed that never synced, or a limit nobody published, is not healthy. */
export function unhealthyReasons(counts: OpsCounts): string[] {
  const reasons = Object.entries(counts).filter(([, value]) => typeof value === 'number' && value > 0)
    .map(([key]) => key).filter(key => !key.startsWith('people_feed_'));
  if (!counts.people_feed_status_ok) reasons.push('people_feed_status_not_ok');
  if (counts.people_feed_age_seconds === null) reasons.push('people_feed_never_synced');
  if (counts.people_feed_maximum_age_seconds === null) reasons.push(`policy_unpublished:${FEED_DIAL}`);
  else if (counts.people_feed_age_seconds !== null && (counts.people_feed_age_seconds < 0 || counts.people_feed_age_seconds > counts.people_feed_maximum_age_seconds)) reasons.push('people_feed_stale');
  return reasons;
}
export type OpsAlertReport = { healthy: boolean; reasons: string[]; counts: OpsCounts; thresholds: AlertThresholds; delivery: string };
/** Never retried inside the pass; the caught error is dropped because it can carry the destination. */
async function post(url: string, transport: typeof fetch, body: Record<string, unknown>): Promise<{ delivery: string; reason: string | null }> {
  try {
    const response = await transport(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return response.ok ? { delivery: 'posted', reason: null } : { delivery: `refused_${response.status}`, reason: 'alert_post_refused' };
  } catch { return { delivery: 'failed', reason: 'alert_post_failed' }; }
}
/** One pass. Posts only when unhealthy and only to a configured destination; a failed post is itself unhealthy.
 *  A read that fails or outlives the deadline is the worst case this job sees, so it is posted too, then thrown.
 *  ponytail: 60 s read + 10 s post stays under the unit's TimeoutStartSec=2min; change them together. */
export async function runOpsAlert(db: DbHandle, config: AlertConfig, transport: typeof fetch, readDeadlineMs = 60_000): Promise<OpsAlertReport> {
  const thresholds = { backlog_max_age_seconds: config.backlog_max_age_seconds, lookback_seconds: config.lookback_seconds };
  let counts: OpsCounts, timer: NodeJS.Timeout | undefined;
  try {
    counts = await Promise.race([db.transaction(tx => readOpsCounts(tx, thresholds)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new OpsAlertReadError('ops_alert_read_timeout', DESTINATION_GAP)), readDeadlineMs); })]);
  } catch (error) {
    const reason = error instanceof OpsAlertReadError ? error.reason : 'ops_alert_read_failed';
    const sent = config.webhook_url ? await post(config.webhook_url, transport, { text: `ITAM operations alert pass could not read: ${reason}`, healthy: false, reasons: [reason] }) : null;
    // The cause reaches the journal line only, as the refusal line always did; the destination gets the reason code.
    throw new OpsAlertReadError(reason, sent?.delivery ?? DESTINATION_GAP, error instanceof Error ? error.message : reason);
  } finally { clearTimeout(timer); }
  const reasons = unhealthyReasons(counts);
  const report: OpsAlertReport = { healthy: reasons.length === 0, reasons, counts, thresholds, delivery: DESTINATION_GAP };
  if (!config.webhook_url) return report;
  if (report.healthy) return { ...report, delivery: 'not_needed' };
  const sent = await post(config.webhook_url, transport, { text: `ITAM operations unhealthy: ${reasons.join(', ')}`, healthy: false, reasons, counts, thresholds });
  return { ...report, reasons: sent.reason ? [...reasons, sent.reason] : reasons, delivery: sent.delivery };
}
