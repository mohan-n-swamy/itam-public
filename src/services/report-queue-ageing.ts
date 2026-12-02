// C64 / R18: how long open exception rows have sat. Read-only over the same source facts the
// reminder sweep and S8 use; no bucket, threshold or closed-row duration is assumed.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportQueryRequest, ReportResult } from './report-engine.js';
import { createQueueFactReader } from '../db/adapters/watcher-adapters.js';
import { QUEUE_OVERDUE_LOANERS } from './reminder-engine.js';
import { ESCALATION_DIAL, REMINDER_APPROVAL, dueStep } from './reminder-runtime.js';
import { readPublishedPolicy } from './policy-publication.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

const LIMIT = 5000;
type Open = { id: string; type: number; since: number; first_due_at: string; city: string | null };

export async function readQueueAgeing(tx: Queryable, request: ReportQueryRequest, now: Date) {
  const figures: ReportFigure[] = [], omissions: { marker: string; reason: string }[] = [], members = new Map<string, ReportEvidenceRow[]>();
  const finish = () => ({ result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures, omissions,
    evidence_rows: [...members.values()].flat() } as ReportResult, members });
  for (const d of request.slice.dimensions) if (d.dimension !== 'city') omissions.push({ marker: `slice:${d.dimension}`, reason: 'Unsupported filter; no unfiltered figures were returned.' });
  const today = indiaDateFromInstant(now.toISOString());
  try { parseIndiaDate(request.as_of); } catch { omissions.push({ marker: 'as_of', reason: 'Use a valid India calendar date.' }); }
  if (!omissions.length && request.as_of !== today) omissions.push({ marker: 'as_of', reason: 'Open queues are a current projection; no source proves which rows were open on another date, so other dates are omitted.' });
  if (omissions.length) return finish();

  const facts = createQueueFactReader(tx);
  const due = [...await facts.listOverdueLoanerFacts(today), ...await facts.listPendingRetrievalFacts(), ...await facts.listWipePendingFacts()];
  const holders = [...new Set(due.map(f => f.holder?.person_id).filter((id): id is string => !!id))];
  const cityOf = new Map((await tx.query('SELECT person_id,office_city FROM itam.people_employee WHERE person_id=ANY($1::text[])', [holders])).rows
    .map(row => [String(row.person_id), (row.office_city as string | null) ?? null]));
  // A loan is overdue from the start of the India day after its return-by date; the other two sit from their recorded day.
  const open: Open[] = due.map(f => ({ id: f.exception_row_id, type: f.exception_type_code, first_due_at: f.first_due_at,
    since: Date.parse(`${f.first_due_at}T00:00:00+05:30`) + (f.exception_type_code === QUEUE_OVERDUE_LOANERS ? 86_400_000 : 0),
    city: f.holder ? cityOf.get(f.holder.person_id) ?? null : null }));
  const approvals = await tx.query(`SELECT c.request_id,c.last_transition_at,p.office_city FROM itam.request_current c
    JOIN itam.request r USING(request_id) LEFT JOIN itam.people_employee p ON p.person_id=r.requester_employee_id
    WHERE c.request_state_code IN (220,225,240) ORDER BY c.last_transition_at LIMIT ${LIMIT + 1}`);
  // An approval is overdue by the sweep's own rule: pending for one published cadence. No cadence, no overdue figure.
  const hours = (await readPublishedPolicy(tx, now))?.values[ESCALATION_DIAL];
  if (typeof hours !== 'number') omissions.push({ marker: 'approval_queue', reason: `Policy value ${ESCALATION_DIAL} is not published, so no approval can be called overdue; the approval queue is omitted, never estimated.` });
  else for (const row of approvals.rows) {
    const firstDue = new Date(new Date(row.last_transition_at).getTime() + hours * 3_600_000);
    if (dueStep(firstDue, now, hours) === null) continue;
    open.push({ id: String(row.request_id), type: REMINDER_APPROVAL, since: firstDue.getTime(), first_due_at: firstDue.toISOString(), city: row.office_city ?? null });
  }
  if (open.length > LIMIT) { omissions.push({ marker: 'source_limit', reason: 'More than 5000 open rows match. No partial figures were returned.' }); return finish(); }

  const cities = request.slice.dimensions.map(d => d.value);
  const rows = open.filter(row => !cities.length || (row.city !== null && cities.includes(row.city)));
  const steps = new Map((await tx.query(`SELECT exception_row_id,count(*)::int AS n FROM itam.reminder_notification_outbox
    WHERE exception_row_id=ANY($1::uuid[]) GROUP BY exception_row_id`, [rows.map(row => row.id)])).rows.map(row => [String(row.exception_row_id), Number(row.n)]));
  const alias = new Map((await tx.query("SELECT code,alias FROM itam.code_alias WHERE vocabulary='exception_queue' AND active")).rows.map(row => [Number(row.code), String(row.alias)]));
  const groups = new Map<number, Open[]>();
  for (const row of rows) groups.set(row.type, [...(groups.get(row.type) ?? []), row]);
  for (const [type, group] of [...groups].sort(([a], [b]) => a - b)) {
    const key = JSON.stringify([alias.get(type) ?? `Unmapped queue ${type}`]), age = (row: Open) => Math.max(0, Math.floor((now.getTime() - row.since) / 1000));
    members.set(key, group.map(row => ({ id: row.id, kind: 'exception_row', fields: { exception_type_code: type, first_due_at: row.first_due_at,
      age_seconds: age(row), city: row.city, reminder_steps_enqueued: steps.get(row.id) ?? 0 } })));
    figures.push({ key, count: group.length, metric: { value: Math.max(...group.map(age)), unit: 'seconds', label: 'Oldest open row' },
      computed_at: now, evidence_refs: [`drilldown:${request.report_code}:${key}`] });
  }
  omissions.push({ marker: 'closed_rows', reason: 'Open rows only. No source records when an exception row was worked, so time-to-work for closed rows is omitted, never estimated.' });
  return finish();
}
