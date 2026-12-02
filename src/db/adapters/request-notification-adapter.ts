import type { DbHandle, Queryable } from '../pool.js';
import type { NotificationItem, RequestNotificationStore, SendResult } from '../../services/request-notifications.js';
import { readSkuPrice, CatalogVersionNotFoundError, CatalogUnresolvedPriceError, type SkuCode } from '../../services/catalog.js';
import type { Money } from '../../shared/money.js';
import { createCatalogDb } from './door-adapters.js';

export async function enqueueRequestNotifications(db: DbHandle, config: { since: string; itPersonId: string }): Promise<number> {
  if (!Number.isFinite(Date.parse(config.since)) || !config.itPersonId.trim()) throw new Error('Notification event start and IT person are required');
  // Each source event remains immutable; the unique key makes polling/replay safe.
  const result = await db.query(`INSERT INTO request_notification_outbox(source_event_id,request_id,recipient_person_id,purpose_code)
    SELECT e.event_id,e.request_id,recipient.person_id,recipient.purpose
    FROM request_event e JOIN request r USING(request_id)
    CROSS JOIN LATERAL (
      SELECT e.delta->'routing'->>'manager_person_id' AS person_id,10 AS purpose
      WHERE e.event_kind='transition' AND e.to_state_code=220
        AND e.delta->'routing'->>'policy'='named-org-owner-v1'
      UNION ALL SELECT r.requester_employee_id,20 WHERE e.event_kind IN ('approval','rejection')
      UNION ALL SELECT $2::text,30 WHERE e.event_kind='transition' AND e.to_state_code=230
        AND e.from_state_code IN (220,225)
      -- C69: requester status (260 is the issue receipt; 280 is purpose 20; a PO falling back 270→250 is not news).
      UNION ALL SELECT r.requester_employee_id,40 WHERE e.event_kind='transition'
        AND (e.to_state_code IN (260,265,285) OR (e.to_state_code=250 AND e.from_state_code IS DISTINCT FROM 270))
      -- C69: only a software request names one Finance approver; role-resolved legs stay on the web queue.
      -- Same resolution as getSoftwareFinanceApprovers: active, role 40 held, email unique across every row. An
      -- unresolvable approver enqueues nothing, so the source event stays unconsumed and a later poll alerts her once.
      UNION ALL SELECT (SELECT f.person_id FROM people_employee f WHERE lower(f.company_email)='staff1@ops.example.org'
          AND f.status='active' AND (f.date_of_exit IS NULL OR f.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
          AND EXISTS(SELECT 1 FROM auth_role_member m WHERE m.person_id=f.person_id AND m.revoked_at IS NULL AND m.role_code=40)
          AND (SELECT count(*) FROM people_employee d WHERE lower(d.company_email)='staff1@ops.example.org')=1),50
        WHERE e.event_kind='transition' AND e.to_state_code=240 AND r.software_product_id IS NOT NULL
    ) recipient
    WHERE e.event_at >= $1::timestamptz AND recipient.person_id IS NOT NULL
      -- The workflow withholds approve/reject on one's own software request; never alert a decision the app refuses.
      AND (recipient.purpose <> 50 OR recipient.person_id IS DISTINCT FROM r.requester_employee_id)
      AND EXISTS(SELECT 1 FROM people_employee p WHERE p.person_id=recipient.person_id)
    ON CONFLICT(source_event_id,purpose_code) DO NOTHING RETURNING notification_id`, [config.since, config.itPersonId]);
  return result.rows.length;
}

async function append(tx: Queryable, id: string, code: number, attempt: number, error: string | null = null,
  channel: string | null = null, ts: string | null = null, retryAfter = 60): Promise<void> {
  await tx.query(`INSERT INTO request_notification_attempt(notification_id,state_code,attempt_number,error_code,provider_channel,provider_ts,retry_at)
    VALUES($1,$2::smallint,$3,$4,$5,$6,CASE WHEN $2::smallint=50 THEN clock_timestamp()+make_interval(secs=>$7) ELSE NULL END)`,
  [id, code, attempt, error, channel, ts, Math.min(3600, Math.max(60, retryAfter))]);
}

// Slack's documented mrkdwn escaping. Employee-typed and feed-sourced text must never become a live link or mention.
export const mrkdwnEscape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// C69: the approval card's facts, read under the claim's lock. An absent fact is named, never filled.
async function approvalCard(tx: Queryable, requestId: string): Promise<NonNullable<NotificationItem['card']>> {
  const row = (await tx.query(`SELECT btrim(p.first_name||' '||COALESCE(p.last_name,'')) AS requester_name,r.sku_code,
      (SELECT alias FROM code_alias WHERE vocabulary='trigger' AND code=r.trigger_code) AS trigger_alias,
      s.delta->'request_context'->>'reason' AS why,s.delta->'request_context'->'asset_snapshot'->>'model' AS model,
      s.delta->'request_context'->'asset_snapshot'->>'serial_number' AS serial,
      (SELECT e.delta->'pool_check' FROM request_event e WHERE e.request_id=r.request_id AND e.delta ? 'pool_check'
        ORDER BY e.event_at DESC,e.event_id DESC LIMIT 1) AS pool_check,
      (SELECT f.outcome_code FROM finance_breach_evaluation f WHERE f.request_id=r.request_id ORDER BY f.evaluated_at DESC,f.evaluation_id LIMIT 1) AS outcome_code
    FROM request r JOIN people_employee p ON p.person_id=r.requester_employee_id
    LEFT JOIN LATERAL(SELECT e.delta FROM request_event e WHERE e.request_id=r.request_id AND e.from_state_code=205 AND e.to_state_code=210
      ORDER BY e.event_id LIMIT 1) s ON true WHERE r.request_id=$1`, [requestId])).rows[0];
  const missing: string[] = [];
  if (!row?.requester_name) missing.push('requester name');
  if (!row?.trigger_alias) missing.push('request trigger');
  if (!row?.why?.trim()) missing.push('employee reason');
  let cost: Money | null = null;
  if (row?.sku_code == null) missing.push('catalogue SKU confirmed by IT');
  else try { cost = await readSkuPrice(createCatalogDb(tx), row.sku_code as SkuCode); }
  catch (error) {
    if (!(error instanceof CatalogVersionNotFoundError || error instanceof CatalogUnresolvedPriceError)) throw error;
    missing.push(`current catalogue unit price for SKU ${row.sku_code}`);
  }
  const check = row?.pool_check as { selected_rung?: unknown; office_city?: unknown } | null, rung = check?.selected_rung;
  const pool = rung === 4 && typeof check?.office_city === 'string' && check.office_city.trim() ? `Deployable unit selected in ${check.office_city.trim()}`
    : rung === 9 ? 'No deployable unit; purchase required' : rung === 2 ? 'Component upgrade on the assigned device; no pool unit' : null;
  if (pool === null) missing.push('IT fulfilment check (pool position and verdict)');
  const flag = ({ 5110: 'ok', 5120: 'breach', 5130: 'unloaded' } as const)[Number(row?.outcome_code) as 5110 | 5120 | 5130];
  if (!flag) missing.push('Finance budget evaluation');
  if (missing.length || cost === null || pool === null || !flag) return { fields: null, missing };
  // C20's renderer puts every string below into a mrkdwn section unescaped, so they are escaped where they leave ITAM.
  return { missing, fields: { requester_name: mrkdwnEscape(row.requester_name), why: mrkdwnEscape(row.why.trim()), sku_code: row.sku_code, cost, pool_position: mrkdwnEscape(pool),
    what: mrkdwnEscape(`${row.trigger_alias}${row.model ? `: ${row.model}` : ''}${row.serial ? ` (${row.serial})` : ''}`),
    verdict: `Fulfilment rung ${rung} selected`, budget_flag: flag } };
}

export function createRequestNotificationStore(db: DbHandle): RequestNotificationStore {
  return {
    async claim() {
      return db.transaction(async tx => {
        // A crashed sender is never retried automatically: its external result is unknown.
        const expired = await tx.query(`SELECT o.notification_id
          FROM request_notification_outbox o
          JOIN LATERAL(SELECT * FROM request_notification_attempt a WHERE a.notification_id=o.notification_id ORDER BY attempt_id DESC LIMIT 1) last ON true
          WHERE last.state_code=70 AND last.event_at < clock_timestamp()-interval '5 minutes'
          FOR UPDATE OF o SKIP LOCKED`);
        for (const row of expired.rows) {
          const latest = await tx.query(`SELECT state_code,attempt_number,event_at < clock_timestamp()-interval '5 minutes' AS expired
            FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1`,[row.notification_id]);
          if (latest.rows[0]?.state_code===70 && latest.rows[0]?.expired)
            await append(tx,row.notification_id,80,latest.rows[0].attempt_number,'sender_lease_expired');
        }
        // Stale people feed pauses all delivery; it does not discard pending work.
        const fresh = await tx.query(`SELECT 1 FROM sync_state WHERE source='hrms.employee_master' AND status='ok'
          AND last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp()`);
        if (!fresh.rows.length) return null;
        for (let skipped=0;skipped<100;skipped++) {
        const rows = await tx.query(`SELECT o.*,r.request_ref,p.company_email AS email,
            (SELECT count(*)=1 FROM people_employee other WHERE lower(other.company_email)=lower(p.company_email)) AS email_unique,
            p.status='active' AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) AS active,
            c.request_state_code,COALESCE(last.attempt_number,0) AS prior_attempt,
            EXISTS(SELECT 1 FROM auth_role_member m WHERE m.person_id=p.person_id AND m.revoked_at IS NULL
              AND (m.role_code=10 OR (m.role_code=70 AND lower(p.company_email)='staff2@ops.example.org'))) AS it_authorized,
            EXISTS(SELECT 1 FROM auth_role_member m WHERE m.person_id=p.person_id AND m.revoked_at IS NULL
              AND m.role_code=40 AND lower(p.company_email)='staff1@ops.example.org') AS finance_authorized,
            e.to_state_code AS event_state_code,
            (SELECT alias FROM code_alias WHERE vocabulary='request_state' AND code=e.to_state_code) AS status_alias
          FROM request_notification_outbox o JOIN request r USING(request_id)
          JOIN people_employee p ON p.person_id=o.recipient_person_id
          LEFT JOIN request_current c USING(request_id)
          -- After the USING joins: request_event also carries request_id.
          JOIN request_event e ON e.event_id=o.source_event_id
          LEFT JOIN LATERAL(SELECT * FROM request_notification_attempt a WHERE a.notification_id=o.notification_id ORDER BY attempt_id DESC LIMIT 1) last ON true
          WHERE (last.attempt_id IS NULL OR (last.state_code=50 AND last.retry_at<=clock_timestamp() AND last.attempt_number<3))
          ORDER BY o.created_at,o.notification_id FOR UPDATE OF o SKIP LOCKED LIMIT 1`);
        const row = rows.rows[0];
        if (!row) return null;
        // Re-read under the acquired lock: READ COMMITTED's selection snapshot
        // can predate another worker's committed claim of this immutable row.
        const latest = await tx.query(`SELECT state_code,attempt_number,retry_at<=clock_timestamp() AS retry_due
          FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1`,[row.notification_id]);
        const prior=latest.rows[0];
        if (prior && !(prior.state_code===50 && prior.retry_due && prior.attempt_number<3)) continue;
        const eligible = row.active && row.email_unique && typeof row.email === 'string' && row.email.toLowerCase().endsWith('@ops.example.org')
          && (row.purpose_code !== 10 || row.request_state_code === 220)
          && (row.purpose_code !== 30 || (row.request_state_code === 230 && row.it_authorized))
          // A status the request has already left is superseded by that later event's own message.
          && (row.purpose_code !== 40 || (row.request_state_code === row.event_state_code && typeof row.status_alias === 'string'))
          && (row.purpose_code !== 50 || (row.request_state_code === 240 && row.finance_authorized));
        const attempt = Number(prior?.attempt_number ?? 0) + 1;
        if (!eligible) { await append(tx,row.notification_id,90,attempt,'recipient_or_stage_ineligible'); continue; }
        const card = row.purpose_code === 10 ? await approvalCard(tx, row.request_id) : undefined;
        await append(tx,row.notification_id,70,attempt);
        return { id: row.notification_id, request_id: row.request_id, request_ref: row.request_ref,
          recipient_person_id: row.recipient_person_id, purpose: row.purpose_code, attempt, email: row.email,
          ...(row.purpose_code === 40 ? { status_alias: row.status_alias } : {}), ...(card ? { card } : {}) };
        }
        return null;
      });
    },
    async finish(item: NotificationItem, result: SendResult) {
      await db.transaction(async tx => {
        await tx.query('SELECT notification_id FROM request_notification_outbox WHERE notification_id=$1 FOR UPDATE', [item.id]);
        const last = await tx.query('SELECT state_code,attempt_number FROM request_notification_attempt WHERE notification_id=$1 ORDER BY attempt_id DESC LIMIT 1',[item.id]);
        if (last.rows[0]?.state_code !== 70 || last.rows[0]?.attempt_number !== item.attempt) throw new Error('Notification claim no longer active');
        if (result.outcome === 'sent') await append(tx,item.id,20,item.attempt,null,result.channel,result.ts);
        else await append(tx,item.id,result.outcome === 'uncertain' ? 80 : result.outcome === 'retry' && item.attempt < 3 ? 50 : 40,
          item.attempt,result.error,null,null,result.retryAfter);
      });
    },
  };
}
