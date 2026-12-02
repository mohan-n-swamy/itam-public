// C64: derive due reminders and escalation steps into the durable reminder outbox.
// Enqueue only. Nothing here sends, and no store drains this outbox to a transport.
import type { DbHandle, Queryable } from '../db/pool.js';
import { readPublishedPolicy } from './policy-publication.js';
import { indiaToday } from '../shared/india-time.js';

export const ESCALATION_DIAL = 'reminder.escalation_hours';
export const REMINDER_APPROVAL = 801, REMINDER_LOANER = 808;
// C68: the remaining date families of prd.md "Every date drives a reminder". Derived and counted; no source names who to chase for any of them.
export const EXIT_DEADLINE_DIAL = 'exit_recovery.deadline_days';
export const REMINDER_PENDING_RETRIEVAL = 809, REMINDER_WIPE_PENDING = 811;
export class ReminderRefusedError extends Error {
  constructor(message: string) { super(message); this.name = 'ReminderRefusedError'; }
}
export type ReminderSubject = Readonly<{ exception_row_id: string; exception_type_code: number; first_due_at: Date; pending_since: Date;
  recipient_person_id: string | null; recipient_known: boolean; recipient_active: boolean; request_id: string | null; asset_id: string | null }>;
export type ReminderSweepResult = Readonly<{ policy_version_id: string; escalation_hours: number; reminder_day: string;
  enqueued: number; skipped_ineligible: number; already_enqueued: number; unresolved_recipient: number; not_yet_due: number;
  /** Subjects read per exception type, due or not. */ subjects_by_type: Readonly<Record<string, number>>;
  /** Families not derived because a policy value is unpublished: the key is named, the waiting rows are counted, no date is assumed. */
  withheld: readonly Readonly<{ exception_type_code: number; missing_policy: string; subjects: number }>[];
  /** Date families with no reserved exception_queue code: named by their source date, counted, never a subject and never enqueued. */
  uncoded_date_families: readonly Readonly<{ source_date: string; subjects: number; lapsed: number; missing: string }>[] }>;

/** Step N is due at first-due + (N-1) cadences; null before first-due. */
export function dueStep(firstDueAt: Date, now: Date, escalationHours: number): number | null {
  if (!Number.isSafeInteger(escalationHours) || escalationHours < 1) throw new ReminderRefusedError(`Policy value ${ESCALATION_DIAL} must be a positive whole number of hours`);
  const elapsed = now.getTime() - firstDueAt.getTime();
  if (!Number.isFinite(elapsed)) throw new ReminderRefusedError('Reminder due instant is unreadable');
  return elapsed < 0 ? null : Math.floor(elapsed / (escalationHours * 3_600_000)) + 1;
}

// 801: approval pending. Only 0220 under named-org-owner-v1 routing records a named owner (as the M43 adapter reads it); 0225/0240 have no named approver
// and stay unresolved. 808: the lawful overdue-loaner query (0120 + loan + loaner_return_by);
// the loan is overdue from the start of the India day after its return-by date.
// 809: custody 0180 whose current movement is the M45 people-exit movement; due from the start of the India day after exit date + $2 days,
// and absent while $2 (exit_recovery.deadline_days) is unpublished. 811: the lawful S8 wipe-pending query, stale one cadence after entering 0190.
// Neither has a recorded person to chase (the leaver is inactive; PRD open question 2), so their recipient is NULL and they count as unresolved.
// ponytail: every lapsed date stays a subject with no cap on steps, because no cap has a published value (C64 STOP); bound it when one exists.
const PENDING_RETRIEVAL = `FROM itam.asset_current_state cs JOIN itam.movement m ON m.movement_id=cs.as_of_movement_id
    WHERE cs.state_code=180 AND m.origin_system_code=20 AND m.external_id LIKE 'people-exit:%' AND m.attribute_delta->'exit_recovery'->>'date_of_exit' IS NOT NULL`;
const SUBJECTS = `SELECT s.*, p.person_id IS NOT NULL AS recipient_known,
    COALESCE(p.status='active' AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date), false) AS recipient_active
  FROM (
    SELECT c.request_id AS exception_row_id, ${REMINDER_APPROVAL} AS exception_type_code,
      c.last_transition_at + make_interval(hours => $1::integer) AS first_due_at, c.last_transition_at AS pending_since,
      CASE WHEN c.request_state_code=220 THEN (SELECT e.delta->'routing'->>'manager_person_id' FROM itam.request_event e
        WHERE e.request_id=c.request_id AND e.event_kind='transition' AND e.to_state_code=220
          AND e.delta->'routing'->>'policy'='named-org-owner-v1' ORDER BY e.event_id DESC LIMIT 1) END AS recipient_person_id,
      c.request_id, NULL::uuid AS asset_id
    FROM itam.request_current c WHERE c.request_state_code IN (220,225,240)
    UNION ALL
    SELECT cs.as_of_movement_id, ${REMINDER_LOANER}, ((m.loaner_return_by + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'), m.event_at,
      cs.custodian_person_id, NULL::uuid, cs.asset_id
    FROM itam.asset_current_state cs JOIN itam.movement m ON m.movement_id=cs.as_of_movement_id
    WHERE cs.state_code=120 AND cs.custodian_kind_code=10 AND m.movement_kind_code=20 AND m.loaner_return_by IS NOT NULL
    UNION ALL
    SELECT cs.as_of_movement_id, ${REMINDER_PENDING_RETRIEVAL}, (((m.attribute_delta->'exit_recovery'->>'date_of_exit')::date + $2::integer + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'),
      m.event_at, NULL::text, NULL::uuid, cs.asset_id ${PENDING_RETRIEVAL} AND $2::integer IS NOT NULL
    UNION ALL
    SELECT cs.as_of_movement_id, ${REMINDER_WIPE_PENDING}, m.event_at + make_interval(hours => $1::integer), m.event_at, NULL::text, NULL::uuid, cs.asset_id
    FROM itam.asset_current_state cs JOIN itam.movement m ON m.movement_id=cs.as_of_movement_id JOIN itam.asset a ON a.asset_id=cs.asset_id
    WHERE cs.state_code=190 AND a.data_bearing AND NOT EXISTS(SELECT 1 FROM itam.wipe_disposal_event w WHERE w.asset_id=cs.asset_id AND w.event_kind_code IN (20,30))
  ) s LEFT JOIN itam.people_employee p ON p.person_id=s.recipient_person_id
  ORDER BY s.first_due_at, s.exception_row_id, s.exception_type_code`;
// Warranty, AppleCare and insurance expiry (a custodied asset with no ITAD certificate) and the licence renewal notice deadline (current term per
// product, term_end minus notice_period_days). The S8 exception_queue vocabulary closes at 812 and no code is reserved for these four, so they are
// named by the source date they read and counted; lapsed means the India day after the date has begun. They cannot reach the outbox.
const UNCODED_DATE_FAMILIES = `SELECT f.source_date, count(*)::int AS subjects, count(*) FILTER (WHERE ((f.until + 1)::timestamp AT TIME ZONE 'Asia/Kolkata') <= $1::timestamptz)::int AS lapsed
  FROM (
    SELECT clock.source_date, clock.until FROM itam.asset a
      CROSS JOIN LATERAL (VALUES ('asset.warranty_until', a.warranty_until), ('asset.applecare_until', a.applecare_until), ('asset.insurance_until', a.insurance_until)) clock(source_date, until)
    WHERE clock.until IS NOT NULL AND EXISTS(SELECT 1 FROM itam.asset_current_state cs WHERE cs.asset_id=a.asset_id)
      AND NOT EXISTS(SELECT 1 FROM itam.wipe_disposal_event w WHERE w.asset_id=a.asset_id AND w.event_kind_code=40)
    UNION ALL
    SELECT 'licence_product_term.term_end-notice_period_days', t.term_end - t.notice_period_days
    FROM (SELECT DISTINCT ON (product_id) * FROM itam.licence_product_term WHERE valid_to IS NULL ORDER BY product_id, valid_from DESC) t
  ) f GROUP BY f.source_date ORDER BY f.source_date`;
export const UNCODED_FAMILY_MISSING = 'a reserved exception_queue code and a recipient rule (PRD open question 2)';

export async function listReminderSubjects(tx: Queryable, escalationHours: number, exitDeadlineDays: number | null = null): Promise<ReminderSubject[]> {
  return (await tx.query(SUBJECTS, [escalationHours, exitDeadlineDays])).rows.map(row => ({
    exception_row_id: String(row.exception_row_id),
    exception_type_code: Number(row.exception_type_code), first_due_at: new Date(row.first_due_at), pending_since: new Date(row.pending_since),
    recipient_person_id: row.recipient_person_id ?? null, recipient_known: row.recipient_known === true, recipient_active: row.recipient_active === true,
    request_id: row.request_id ?? null, asset_id: row.asset_id ?? null }));
}

export async function runReminderSweep(db: DbHandle, now = new Date()): Promise<ReminderSweepResult> {
  return db.transaction(async tx => {
    // ponytail: one global sweep lock; per-queue locks only if sweeps ever run concurrently by design.
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('itam-reminder-runtime',0))");
    const policy = await readPublishedPolicy(tx, now), hours = policy?.values[ESCALATION_DIAL];
    if (!policy || typeof hours !== 'number') throw new ReminderRefusedError(`Policy value ${ESCALATION_DIAL} is not published; no reminder cadence is assumed`);
    const fresh = await tx.query(`SELECT 1 FROM itam.sync_state WHERE source='hrms.employee_master' AND status='ok'
      AND last_synced_at BETWEEN clock_timestamp()-interval '24 hours' AND clock_timestamp()`);
    if (!fresh.rows.length) throw new ReminderRefusedError('People feed is stale; reminder derivation is paused, nothing was enqueued');
    const reminder_day = indiaToday(now);
    const counts = { enqueued: 0, skipped_ineligible: 0, already_enqueued: 0, unresolved_recipient: 0, not_yet_due: 0 };
    const deadlineDays = policy.values[EXIT_DEADLINE_DIAL], deadline = typeof deadlineDays === 'number' ? deadlineDays : null;
    const waiting = deadline === null ? Number((await tx.query(`SELECT count(*)::int AS n ${PENDING_RETRIEVAL}`)).rows[0]?.n ?? 0) : 0;
    const withheld = deadline === null ? [{ exception_type_code: REMINDER_PENDING_RETRIEVAL, missing_policy: EXIT_DEADLINE_DIAL, subjects: waiting }] : [];
    const subjects_by_type: Record<string, number> = {};
    for (const subject of await listReminderSubjects(tx, hours, deadline)) {
      subjects_by_type[subject.exception_type_code] = (subjects_by_type[subject.exception_type_code] ?? 0) + 1;
      const rung = dueStep(subject.first_due_at, now, hours);
      if (rung === null) { counts.not_yet_due++; continue; }
      if (!subject.recipient_person_id || !subject.recipient_known) { counts.unresolved_recipient++; continue; }
      // One row per pending episode and step. The anchor is the source instant, never the derived due instant, which moves when the dial is republished.
      const inserted = await tx.query(`INSERT INTO itam.reminder_notification_outbox(exception_row_id,exception_type_code,rung,reminder_day,first_due_at,pending_since,
          recipient_person_id,request_id,asset_id,policy_version_id,escalation_hours)
        VALUES($1::uuid,$2::smallint,$3::integer,$4::date,$5::timestamptz,$11::timestamptz,$6,$7::uuid,$8::uuid,$9::uuid,$10::integer)
        ON CONFLICT(exception_row_id,pending_since,rung) DO NOTHING RETURNING notification_id`,
      [subject.exception_row_id, subject.exception_type_code, rung, reminder_day, subject.first_due_at, subject.recipient_person_id,
        subject.request_id, subject.asset_id, policy.version_id, hours, subject.pending_since]);
      if (!inserted.rows.length) { counts.already_enqueued++; continue; }
      counts.enqueued++;
      if (!subject.recipient_active) {
        await tx.query(`INSERT INTO itam.reminder_notification_attempt(notification_id,state_code,attempt_number,error_code) VALUES($1,90,1,'recipient_ineligible')`,
          [inserted.rows[0]!.notification_id]);
        counts.skipped_ineligible++;
      }
    }
    const uncoded_date_families = (await tx.query(UNCODED_DATE_FAMILIES, [now])).rows.map(row => ({ source_date: String(row.source_date),
      subjects: Number(row.subjects), lapsed: Number(row.lapsed), missing: UNCODED_FAMILY_MISSING }));
    return { policy_version_id: policy.version_id, escalation_hours: hours, reminder_day, ...counts, subjects_by_type, withheld, uncoded_date_families };
  });
}
