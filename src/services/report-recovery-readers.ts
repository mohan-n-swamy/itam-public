// R22 — recovery performance on exit: how much came back, how fast (REPORTING.md R22; prd.md "Mean time to reclaim
// on exit (devices)" and "Mean time to reclaim seats on exit"). Read-only over facts that already have applied tables:
//   devices: the hrms-sync 120->180 movement (action 570, origin 20, external_id 'people-exit:<signal>:<asset>', M45)
//            and the later 180->190 receipt, the only legal move out of Pending Retrieval (M10; custody-portal asset_return)
//   seats:   licence_seat_event kind 30 reclaim_proposed bound to the leaver signal (M60) and the later unreversed
//            kind 70 seat_reclaimed on the same (product, person), the only seat uniqueness (M67). A person can carry
//            several proposals on one seat (one per leaver signal), so a reclaim belongs only to the latest proposal before it.
// The leaver signal is joined on single-relation expressions so the planner can hash it; its uuid is never cast from text.
// Devices and seats are never blended. Counts and durations only: the payroll-deduction and damage-recovery case is an
// explicit Phase1 cut (S43/C29) and no money is read here. Every duration and every mean is computed in SQL from
// microsecond instants; no JS Date enters a comparison.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportQueryRequest, ReportResult } from './report-engine.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

type Row = Record<string, any>;
const LIMIT = 5000, KEY_LIMIT = 500;
const SUPPORTED = ['time', 'department', 'city'];
// Owning-surface readers: the exit proposals these facts come from are read by IT and Sysadmin only (exit-recovery listProposals).
const READERS = [10, 70];
const values = (request: ReportQueryRequest, name: string) => request.slice.dimensions.filter(d => d.dimension === name).map(d => d.value);
const UTC = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

export const RECOVERY_SOURCE = `WITH bound AS (SELECT (($1::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata') AS at),
 device AS (SELECT 'device' AS unit,m.movement_id::text AS id,e.event_id::text AS signal_id,m.custodian_person_id AS person_id,m.event_at AS started_at,
    m.asset_id::text AS asset_id,a.asset_tag,a.model,NULL::text AS product_id,NULL::timestamptz AS expires_at,back.event_at AS ended_at,back.id AS ended_by,COALESCE(back.corrected,false) AS corrected,
    e.payload->>'date_of_exit' AS date_of_exit,NULL::timestamptz AS confirmed_at
   FROM itam.movement m JOIN itam.asset a ON a.asset_id=m.asset_id
   JOIN itam.people_movement_event e ON e.event_id::text=split_part(m.external_id,':',2) AND m.external_id='people-exit:'||e.event_id::text||':'||m.asset_id::text
   LEFT JOIN LATERAL (SELECT r.movement_id::text AS id,r.event_at,
      (r.corrects_movement_id IS NOT NULL OR EXISTS(SELECT 1 FROM itam.movement fix WHERE fix.corrects_movement_id=r.movement_id)) AS corrected
     FROM itam.movement r,bound WHERE r.asset_id=m.asset_id AND r.from_state_code=180 AND r.to_state_code=190 AND r.recorded_at>=m.recorded_at AND r.event_at<bound.at
     ORDER BY r.recorded_at,r.movement_id LIMIT 1) back ON true
   WHERE m.origin_system_code=20 AND m.action_code=570 AND m.from_state_code=120 AND m.to_state_code=180 AND m.external_id LIKE 'people-exit:%'),
 seat AS (SELECT 'seat',q.event_id::text,q.leaver_signal_id,q.person_id,q.event_at,NULL::text,NULL::text,NULL::text,q.product_id,q.proposal_expires_at,back.event_at,back.id,false,e.payload->>'date_of_exit',conf.event_at
   FROM itam.licence_seat_event q LEFT JOIN itam.people_movement_event e ON e.event_id::text=q.leaver_signal_id
   LEFT JOIN LATERAL (SELECT r.event_id::text AS id,r.event_at FROM itam.licence_seat_event r,bound
     WHERE r.event_kind_code=70 AND r.product_id=q.product_id AND r.person_id=q.person_id AND r.recorded_at>=q.recorded_at AND r.event_at<bound.at
      AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event undo WHERE undo.event_kind_code=80 AND undo.corrects_event_id=r.event_id)
      AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event nxt WHERE nxt.event_kind_code=30 AND nxt.leaver_signal_id IS NOT NULL AND nxt.product_id=q.product_id AND nxt.person_id=q.person_id
       AND (nxt.recorded_at,nxt.event_id)>(q.recorded_at,q.event_id) AND nxt.recorded_at<=r.recorded_at)
     ORDER BY r.event_at,r.event_id LIMIT 1) back ON true
   -- A human confirmation (exit-seat-confirm) keeps a proposal open past its expiry: the reclaim is then owed by the worker, not lapsed.
   LEFT JOIN LATERAL (SELECT k.event_at FROM itam.licence_seat_event k,bound WHERE k.event_kind_code=40 AND k.idempotency_key='exit-seat-confirm:'||q.event_id::text AND k.event_at<bound.at
      AND NOT EXISTS(SELECT 1 FROM itam.licence_seat_event u WHERE u.event_kind_code=80 AND u.corrects_event_id=k.event_id) LIMIT 1) conf ON true
   WHERE q.event_kind_code=30 AND q.leaver_signal_id IS NOT NULL),
 scoped AS (SELECT s.*,p.departments_hierarchy AS department,p.office_city AS city,
    CASE WHEN s.ended_at IS NULL OR s.corrected THEN NULL ELSE EXTRACT(EPOCH FROM s.ended_at-s.started_at) END AS seconds,
    (s.ended_at IS NULL AND s.confirmed_at IS NULL AND s.expires_at IS NOT NULL AND s.expires_at<bound.at) AS lapsed
   FROM (SELECT * FROM device UNION ALL SELECT * FROM seat) s CROSS JOIN bound LEFT JOIN itam.people_employee p ON p.person_id=s.person_id
   WHERE s.started_at<bound.at AND ($2::text[]='{}' OR (s.started_at AT TIME ZONE 'Asia/Kolkata')::date::text=ANY($2))
    AND ($3::text[]='{}' OR p.departments_hierarchy=ANY($3)) AND ($4::text[]='{}' OR p.office_city=ANY($4)))
 SELECT unit,id,signal_id,person_id,asset_id,asset_tag,model,product_id,department,city,ended_by,corrected,lapsed,date_of_exit,seconds::float8 AS seconds,
   ${UTC('started_at')} AS started_at,${UTC('ended_at')} AS ended_at,${UTC('expires_at')} AS expires_at,${UTC('confirmed_at')} AS confirmed_at,
   round(avg(seconds) FILTER (WHERE seconds>=0) OVER (PARTITION BY unit))::float8 AS mean_all,
   round(avg(seconds) FILTER (WHERE seconds>=0) OVER (PARTITION BY unit,department))::float8 AS mean_department
 FROM scoped ORDER BY scoped.started_at,id LIMIT 5001`;

export async function readRecoveryReport(tx: Queryable, request: ReportQueryRequest, now: Date) {
  const figures: ReportFigure[] = [], omissions: { marker: string; reason: string }[] = [], members = new Map<string, ReportEvidenceRow[]>();
  const finish = () => ({ result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures, omissions,
    evidence_rows: [...new Map([...members.values()].flat().map(row => [`${row.kind}:${row.id}`, row])).values()] } as ReportResult, members });
  const omit = (marker: string, reason: string) => { omissions.push({ marker, reason }); };
  const valid = (date: string) => { try { parseIndiaDate(date); return true; } catch { return false; } };
  for (const d of request.slice.dimensions) if (!SUPPORTED.includes(d.dimension)) omit(`slice:${d.dimension}`, 'Unsupported filter; no unfiltered figures were returned.');
  if (!values(request, 'time').every(valid)) omit('slice:time', 'Use valid India calendar dates for time slices.');
  if (!valid(request.as_of)) omit('as_of', 'Use a valid India calendar date for as-of.');
  else if (request.as_of > indiaDateFromInstant(now.toISOString())) omit('as_of', 'Future reporting dates are unavailable.');
  if (omissions.length) return finish();
  if (!(await tx.query('SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code=ANY($2::smallint[])', [request.requested_by_person_id, READERS])).rows.length)
    throw new Error('ReportSourceAccessRefusedError');

  const rows: Row[] = (await tx.query(RECOVERY_SOURCE, [request.as_of, values(request, 'time'), values(request, 'department'), values(request, 'city')])).rows;
  if (rows.length > LIMIT) { omit('source_limit', 'More than 5000 exit recovery records match. Narrow by department, city or exact day; no partial figures were returned.'); return finish(); }
  const evidence = (row: Row): ReportEvidenceRow => row.unit === 'device'
    ? { id: row.id, kind: 'exit_recovery_device', fields: { leaver_signal_id: row.signal_id, person_id: row.person_id ?? null, hr_date_of_exit: row.date_of_exit ?? null, asset_id: row.asset_id, asset_tag: row.asset_tag ?? null,
      model_current: row.model ?? null, department_current: row.department ?? null, city_current: row.city ?? null, marked_pending_retrieval_at: row.started_at, received_at: row.ended_at ?? null,
      receipt_movement_id: row.ended_by ?? null, receipt_corrected: row.corrected ? 'yes' : 'no', seconds_to_recovery: row.seconds ?? null } }
    : { id: row.id, kind: 'exit_recovery_seat', fields: { leaver_signal_id: row.signal_id, person_id: row.person_id ?? null, hr_date_of_exit: row.date_of_exit ?? null, product_id: row.product_id ?? null,
      department_current: row.department ?? null, city_current: row.city ?? null, reclaim_proposed_at: row.started_at, proposal_expires_at: row.expires_at ?? null, confirmed_at: row.confirmed_at ?? null, seat_reclaimed_at: row.ended_at ?? null,
      seat_reclaimed_event_id: row.ended_by ?? null, seconds_to_recovery: row.seconds ?? null } };
  const timed = (row: Row) => typeof row.seconds === 'number' && row.seconds >= 0;
  const add = (key: string[], list: readonly Row[], mean?: number | null) => {
    if (!list.length) return;
    const text = JSON.stringify(key);
    if (text.length > KEY_LIMIT) { omit(`key:${text.slice(0, 80)}`, 'This group label exceeds the drilldown key limit; the figure is omitted rather than shown undrillable.'); return; }
    members.set(text, list.map(evidence));
    figures.push({ key: text, count: list.length, ...(mean === undefined || mean === null ? {} : { metric: { value: mean, unit: 'seconds' as const, label: 'Mean time from start to recovery' } }),
      computed_at: now, evidence_refs: [`drilldown:${request.report_code}:${text}`] });
  };
  for (const [unit, label, start, done, open, source] of [
    ['device', 'Devices', 'Marked pending retrieval on a verified exit', 'Received back', 'Still pending retrieval', 'No device has been marked pending retrieval on a verified exit in this slice'],
    ['seat', 'Seats', 'Reclaim proposed on a verified exit', 'Seat reclaimed', 'Proposal open, seat not reclaimed', 'No seat reclaim has been proposed on a verified exit in this slice'],
  ] as const) {
    const all = rows.filter(row => row.unit === unit);
    if (!all.length) { omit(`source:${unit}`, `${source}. An absent record is not evidence that nothing was owed back; no zero and no duration was emitted.`); continue; }
    const department = (row: Row) => String(row.department ?? 'Department not recorded');
    const scopes: [string[], Row[], string][] = [[[label], all, 'mean_all'],
      ...[...new Set(all.map(department))].sort().map((name): [string[], Row[], string] => [[`${label} by department`, name], all.filter(row => department(row) === name), 'mean_department'])];
    for (const [[head, ...rest], list, mean] of scopes) {
      const back = list.filter(row => row.ended_at), key = (measure: string) => [head!, measure, ...rest];
      add(key(start), list);
      add(key(done), back);
      add(key(open), list.filter(row => !row.ended_at && !row.lapsed && !row.confirmed_at));
      add(key('Confirmed, reclaim pending'), list.filter(row => !row.ended_at && row.confirmed_at));
      add(key('Proposal lapsed, seat not reclaimed'), list.filter(row => row.lapsed));
      add(key('Mean time to recovery'), back.filter(timed), back.find(timed)?.[mean] as number | undefined);
    }
    if (!all.some(row => row.ended_at)) omit(`recovered:${unit}`, `${label}: nothing in this slice has come back by the as-at date, so no recovered count and no mean time exists. This is an absent figure, not a zero.`);
    else if (!all.some(timed)) omit(`duration:${unit}`, `${label}: every recovery in this slice is excluded from the mean (see duration_exclusions), so no mean time is shown.`);
    const excluded = all.filter(row => row.ended_at && !timed(row)).length;
    if (excluded) omit(`duration_exclusions:${unit}`, `${label}: ${excluded} recovered record(s) are counted as recovered but left out of the mean, because the receipt was later corrected or its observed instant is earlier than the start. They stay drillable.`);
  }
  if (!figures.length) return finish();
  omit('clock', 'Device time runs from the instant ITAM marked the device pending retrieval on the verified HR exit to the observed instant of its receipt at a location. Seat time runs from the reclaim proposal to the seat_reclaimed event. A proposal raised late, because the proposal expiry value was unpublished when the exit was first consumed, starts its clock late. The HR exit date travels on every evidence row and is not the clock start.');
  omit('coverage', 'Only exits ITAM verified from the HR feed appear. A device returned, or a seat reclaimed, before the exit was verified was never marked or proposed and is not represented.');
  omit('department_grain', 'Department and city are the leaver\'s current HR row, for the figures and the filters alike; the department as at the exit date is not joined here.');
  omit('money', 'Payroll deduction and damage recovery are an explicit Phase1 cut (S43/C29). No money figure is part of this report.');
  return finish();
}
