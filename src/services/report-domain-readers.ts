// Read-only reporting over immutable domain evidence. No fact or projection writes.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportMetric, ReportQueryRequest, ReportResult } from './report-engine.js';
import { readRemainingReport } from './report-remaining-readers.js';
import { readQueueAgeing } from './report-queue-ageing.js';
import { readUpstreamReport } from './report-upstream-readers.js';
import { readFailureReport } from './report-failure-readers.js';
import { readRecoveryReport } from './report-recovery-readers.js';
import { FINANCE_REPORTS, readFinanceReport } from './report-finance-readers.js';
import { accuracyPercent } from './reconciliation.js';
import { readReconciliationCoveragePolicy } from './policy-publication.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

const LIMIT = 5000;
export const DOMAIN_REPORTS = new Set(['R15', 'R17', 'R18', 'R19', 'R20', 'R21', 'R22', 'R24', 'R25', 'R26', 'R29', 'R31']);
for (const code of FINANCE_REPORTS) DOMAIN_REPORTS.add(code);
type SourceRow = Record<string, any>;
type DomainResult = { result: ReportResult; members: Map<string, ReportEvidenceRow[]> };
const instant = (value: string | Date) => new Date(value).toISOString();
const day = (value: string | Date) => indiaDateFromInstant(instant(value));
function dimensions(request: ReportQueryRequest, name: string): string[] {
  return request.slice.dimensions.filter(d => d.dimension === name).map(d => d.value);
}
function endOfDay(date: string): number { return Date.parse(`${date}T00:00:00+05:30`) + 86400000; }
/** SQL's exclusive bound. `now` is a millisecond-grain JS clock and rows keep microseconds, so "up to now" ends where
 * this millisecond does; a row written a moment before the read is not in the future. A past as-of keeps its exact midnight. */
const sqlBound = (request: ReportQueryRequest, now: Date): Date => new Date(Math.min(endOfDay(request.as_of), now.getTime() + 1));
function resultFor(request: ReportQueryRequest): DomainResult {
  return { result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures: [], omissions: [], evidence_rows: [] }, members: new Map() };
}
function omission(out: DomainResult, marker: string, reason: string) {
  (out.result.omissions as { marker: string; reason: string }[]).push({ marker, reason });
}
function add(out: DomainResult, keyParts: string[], rows: ReportEvidenceRow[], now: Date, metric?: ReportMetric, count?: number) {
  const key = JSON.stringify(keyParts);
  (out.result.figures as ReportFigure[]).push({ key, ...(count === undefined ? {} : { count }), ...(metric ? { metric } : {}),
    computed_at: now, evidence_refs: [`drilldown:${out.result.report_code}:${key}`] });
  out.members.set(key, rows);
}
function collectEvidence(out: DomainResult): DomainResult {
  const rows = new Map<string, ReportEvidenceRow>();
  for (const members of out.members.values()) for (const row of members) rows.set(`${row.kind}:${row.id}`, row);
  return { ...out, result: { ...out.result, evidence_rows: [...rows.values()] } };
}

/** Same caller transaction/snapshot for run, drilldown and export; no nested portal reads. */
export async function readDomainReport(tx: Queryable, request: ReportQueryRequest, now = new Date()): Promise<DomainResult> {
  if (['R21','R24','R25'].includes(request.report_code)) return readRemainingReport(tx, request, now);
  if (request.report_code === 'R18') return readQueueAgeing(tx, request, now);
  if (['R15','R29','R31'].includes(request.report_code)) return readUpstreamReport(tx, request, now);
  if (request.report_code === 'R20') return readFailureReport(tx, request, now);
  if (request.report_code === 'R22') return readRecoveryReport(tx, request, now);
  if (FINANCE_REPORTS.has(request.report_code)) return readFinanceReport(tx, request, now);
  const out = resultFor(request);
  const supported = request.report_code === 'R17' ? ['time', 'city', 'location'] : request.report_code === 'R19' ? ['time', 'department'] : ['time'];
  for (const d of request.slice.dimensions) if (!supported.includes(d.dimension)) omission(out, `slice:${d.dimension}`, `The ${d.dimension} filter is not supported by this report; no unfiltered figures were returned.`);
  try { parseIndiaDate(request.as_of); for (const date of dimensions(request, 'time')) parseIndiaDate(date); }
  catch { omission(out, 'slice:time', 'Use valid India calendar dates for as-of and time slices.'); }
  if (out.result.omissions.length) return out;
  const cutoff = new Date(Math.min(endOfDay(request.as_of), now.getTime()));
  if (endOfDay(request.as_of) > endOfDay(day(now))) { omission(out, 'as_of', 'Future reporting dates are unavailable.'); return out; }
  if (request.report_code === 'R26') {
    const allowed = await tx.query(`SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code IN(10,50,70)`, [request.requested_by_person_id]);
    if (!allowed.rows.length) { const error = new Error('ReportAuditAccessRefusedError'); Object.assign(error, { statusCode: 403 }); throw error; }
    await audit(tx, request, out, cutoff, now);
  } else if (request.report_code === 'R19') await stages(tx, request, out, cutoff, now);
  else await cycles(tx, request, out, cutoff, now);
  return collectEvidence(out);
}

async function audit(tx: Queryable, request: ReportQueryRequest, out: DomainResult, cutoff: Date, now: Date) {
  const times = dimensions(request, 'time');
  const data = await tx.query(`SELECT e.event_id,e.actor_kind_code,e.actor_person_id,e.service_identity_code,
      si.alias AS service_identity_alias,e.action_code,ac.alias AS action_alias,e.entity_type_code,e.entity_id,e.request_id,e.event_at,e.recorded_at,
      (SELECT COALESCE(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(CASE WHEN jsonb_typeof(e.delta->'after')='object' THEN e.delta->'after' ELSE '{}'::jsonb END) k) AS changed_fields
    FROM itam.audit_event e LEFT JOIN itam.code_alias si ON si.vocabulary='service_identity' AND si.code=e.service_identity_code AND si.active
    LEFT JOIN itam.code_alias ac ON ac.vocabulary='action' AND ac.code=e.action_code AND ac.active
    WHERE e.event_at < $1 AND e.recorded_at < $1
      AND ($2::text[]='{}' OR (e.event_at AT TIME ZONE 'Asia/Kolkata')::date::text=ANY($2))
    ORDER BY e.recorded_at,e.event_id LIMIT 5001`, [sqlBound(request, now), times]);
  if (data.rows.length > LIMIT) { omission(out, 'source_limit', 'More than 5000 audit events match. Narrow the time slice; no partial extract was emitted.'); return; }
  const groups = new Map<string, ReportEvidenceRow[]>();
  for (const row of data.rows) {
    const actor = Number(row.actor_kind_code) === 10 ? `human:${row.actor_person_id}` : `service:${row.service_identity_code}`;
    const key = JSON.stringify([actor, `entity:${row.entity_type_code}`]);
    const evidence: ReportEvidenceRow = { id: String(row.event_id), kind: 'audit_event', fields: {
      actor_kind_code: Number(row.actor_kind_code), actor_person_id: row.actor_person_id ?? null,
      service_identity_code: row.service_identity_code === null ? null : Number(row.service_identity_code), service_identity_alias: row.service_identity_alias ?? null,
      action_code: Number(row.action_code), action_alias: row.action_alias ?? null, entity_type_code: Number(row.entity_type_code),
      entity_id: row.entity_id, request_id: row.request_id ?? null, event_at: instant(row.event_at), recorded_at: instant(row.recorded_at),
      changed_fields: JSON.stringify(row.changed_fields) } };
    groups.set(key, [...(groups.get(key) ?? []), evidence]);
  }
  for (const [key, rows] of groups) add(out, JSON.parse(key), rows, now, undefined, rows.length);
}

const TERMINAL = new Set([260,265,280,285,290]);
export function requestStageEvidence(row: SourceRow, cutoff: Date): { records: ReportEvidenceRow[]; invalid: boolean } {
  const records: ReportEvidenceRow[] = []; let state = 205, entered = new Date(row.created_at).getTime();
  const totals = new Map<number, { seconds: number; ids: string[] }>();
  const transitions = row.transitions as SourceRow[];
  if (row.has_corrections || !Number.isFinite(entered) || entered > cutoff.getTime()) return { records: [], invalid: true };
  for (const event of transitions) {
    const time = new Date(event.event_at).getTime();
    if (event.corrects_event_id !== null || !Number.isFinite(time) || time < entered || time > cutoff.getTime() || Number(event.from_state_code) !== state || TERMINAL.has(state)) return { records: [], invalid: true };
    const prior = totals.get(state) ?? { seconds: 0, ids: [] };
    prior.seconds += (time - entered) / 1000; prior.ids.push(String(event.event_id)); totals.set(state, prior);
    state = Number(event.to_state_code); entered = time;
  }
  const raised = transitions.find(e => Number(e.to_state_code) === 210);
  if ([260,265].includes(state) && !raised) return { records: [], invalid: true };
  const common = { request_id: String(row.request_id), request_ref: row.request_ref ?? null, department_current: row.department ?? null };
  for (const [stage, value] of totals) records.push({ id: `${row.request_id}:stage:${stage}`, kind: 'request_stage', fields: {
    ...common, stage_code: stage, observation: 'completed stage visits', seconds: value.seconds, transition_ids: value.ids.join(',') } });
  if (!TERMINAL.has(state)) records.push({ id: `${row.request_id}:open:${state}`, kind: 'request_stage', fields: {
    ...common, stage_code: state, observation: 'current stage age', seconds: (cutoff.getTime() - entered) / 1000,
    transition_ids: transitions.map(e => String(e.event_id)).join(',') } });
  else records.push({ id: `${row.request_id}:outcome`, kind: 'request_stage', fields: {
    ...common, stage_code: state, observation: [260,265].includes(state) ? 'fulfilled cycle' : 'closed without fulfilment',
    seconds: (entered - new Date(raised?.event_at ?? row.created_at).getTime()) / 1000, transition_ids: transitions.map(e => String(e.event_id)).join(',') } });
  return { records, invalid: false };
}
async function stages(tx: Queryable, request: ReportQueryRequest, out: DomainResult, cutoff: Date, now: Date) {
  const data = await tx.query(`SELECT r.request_id,r.request_ref,r.created_at,p.departments_hierarchy AS department,
    EXISTS(SELECT 1 FROM itam.request_event correction WHERE correction.request_id=r.request_id AND correction.corrects_event_id IS NOT NULL AND correction.event_at < $1) AS has_corrections,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('event_id',e.event_id::text,'from_state_code',e.from_state_code,'to_state_code',e.to_state_code,
      'event_at',e.event_at,'corrects_event_id',e.corrects_event_id) ORDER BY e.event_id)
      FROM itam.request_event e WHERE e.request_id=r.request_id AND e.event_kind='transition' AND e.event_at < $1),'[]'::jsonb) AS transitions
    FROM itam.request r LEFT JOIN itam.people_employee p ON p.person_id=r.requester_employee_id
    WHERE r.created_at < $1 AND ($2::text[]='{}' OR p.departments_hierarchy=ANY($2))
      AND ($3::text[]='{}' OR (r.created_at AT TIME ZONE 'Asia/Kolkata')::date::text=ANY($3))
    ORDER BY r.created_at,r.request_id LIMIT 5001`, [sqlBound(request, now), dimensions(request, 'department'), dimensions(request, 'time')]);
  if (data.rows.length > LIMIT) { omission(out, 'source_limit', 'More than 5000 requests match. Narrow the department or request-creation day slice; no partial timing report was emitted.'); return; }
  const groups = new Map<string, ReportEvidenceRow[]>();
  for (const row of data.rows) {
    const evidence = requestStageEvidence(row, cutoff);
    if (evidence.invalid) { omission(out, `request:${row.request_id}`, 'Transition chronology is incomplete or corrected; stage durations were not guessed.'); continue; }
    for (const record of evidence.records) {
      const key = JSON.stringify(['Current HR department', String(row.department ?? 'Not recorded'), String(record.fields.observation), String(record.fields.stage_code)]);
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }
  }
  for (const [key, rows] of groups) add(out, JSON.parse(key), rows, now,
    { value: rows.reduce((sum, row) => sum + Number(row.fields.seconds), 0) / rows.length, unit: 'seconds', label: 'Mean duration per request' }, rows.length);
}

async function cycles(tx: Queryable, request: ReportQueryRequest, out: DomainResult, cutoff: Date, now: Date) {
  const policy = await readReconciliationCoveragePolicy(tx, new Date(sqlBound(request, now).getTime() - 1)); // last millisecond inside the same exclusive bound
  if (!policy) { omission(out, 'reconciliation:policy', 'Reconciliation coverage policy is unavailable at the as-of instant.'); return; }
  const data = await tx.query(`SELECT c.cycle_id,c.scope,cl.closed_at,
    (SELECT COALESCE(jsonb_agg(pop.asset_id::text ORDER BY pop.asset_id),'[]'::jsonb) FROM itam.reconciliation_population pop WHERE pop.cycle_id=c.cycle_id AND pop.eligible_for_accuracy) AS eligible_asset_ids,ar.report_id,ar.matched_count,ar.in_scope_count,ar.computed_at,
    (SELECT receipt->>'policy_version_id' FROM itam.reconciliation_operation o JOIN itam.policy_publication p ON p.version_id::text=o.receipt->>'policy_version_id' AND p.effective_at<=ar.computed_at WHERE o.cycle_id=c.cycle_id AND o.receipt->>'report_id'=ar.report_id::text LIMIT 1) AS policy_version_id,
    (SELECT max(recorded_at) FROM itam.reconciliation_operation o WHERE o.cycle_id=c.cycle_id AND o.recorded_at < $1) AS latest_operation_at
    FROM itam.reconciliation_cycle c JOIN itam.reconciliation_cycle_closure cl USING(cycle_id)
    LEFT JOIN LATERAL(SELECT * FROM itam.reconciliation_accuracy_report a WHERE a.cycle_id=c.cycle_id AND a.computed_at < $1 ORDER BY a.computed_at DESC,a.report_id DESC LIMIT 1) ar ON true
    WHERE cl.closed_at < $1 ORDER BY cl.closed_at,c.cycle_id LIMIT 5001`, [sqlBound(request, now)]);
  if (data.rows.length > LIMIT) { omission(out, 'source_limit', 'More than 5000 completed reconciliation cycles exist; no partial trend was emitted.'); return; }
  if (!data.rows.length) { omission(out, 'reconciliation:cycles', 'No completed reconciliation cycle exists at this as-of instant.'); return; }
  const previous = new Map<string, { percent: number; record: ReportEvidenceRow }>();
  for (const row of data.rows) {
    const sites: string[] = Array.isArray(row.scope?.sites) ? row.scope.sites : [];
    const cities = row.scope?.asset_filter?.site_cities ?? {}, names = row.scope?.asset_filter?.site_names ?? {};
    const wantedCities = dimensions(request, 'city'), wantedLocations = dimensions(request, 'location');
    const inScope = sites.length > 0 && (!wantedCities.length || sites.every(id => wantedCities.includes(cities[id])))
      && (!wantedLocations.length || sites.every(id => wantedLocations.includes(id) || wantedLocations.includes(names[id])));
    if (!inScope) {
      const overlaps = sites.some(id => (!wantedCities.length || wantedCities.includes(cities[id])) && (!wantedLocations.length || wantedLocations.includes(id) || wantedLocations.includes(names[id])));
      if (overlaps) omission(out, `scope:${row.cycle_id}`, 'This completed cycle also includes sites outside the selected scope. Its stored accuracy cannot be split without inventing a denominator.');
      continue;
    }
    const displayed = !dimensions(request, 'time').length || dimensions(request, 'time').includes(day(row.closed_at));
    if (!row.report_id || !Array.isArray(row.eligible_asset_ids) || row.eligible_asset_ids.length !== Number(row.in_scope_count) || Number(row.in_scope_count) <= 0 || !row.policy_version_id
      || new Date(row.latest_operation_at).getTime() > new Date(row.computed_at).getTime()) {
      if (displayed) omission(out, `cycle:${row.cycle_id}`, 'The completed cycle has no published accuracy with a recorded policy version, or later operations supersede its evidence.');
      continue;
    }
    const percent = accuracyPercent(Number(row.matched_count), Number(row.in_scope_count));
    const record: ReportEvidenceRow = { id: row.cycle_id, kind: 'cycle', fields: { report_id: row.report_id, sites: sites.map(id => names[id] ?? id).join(', '),
      matched_count: Number(row.matched_count), in_scope_count: Number(row.in_scope_count), accuracy_percent: percent,
      closed_at: instant(row.closed_at), source_computed_at: instant(row.computed_at), policy_version_id: row.policy_version_id, eligible_asset_ids: row.eligible_asset_ids.join(',') } };
    // Exact stored scope comparison is deliberately conservative: no drift across changed populations/scanner definitions.
    const scope = JSON.stringify([row.scope, row.policy_version_id, row.eligible_asset_ids]); const prior = previous.get(scope);
    if (displayed) {
      add(out, [row.cycle_id, 'Accuracy'], [record], now, { value: percent, unit: 'percent', label: 'Matched / eligible population' }, Number(row.in_scope_count));
      if (prior) add(out, [row.cycle_id, 'Drift from previous comparable cycle'], [prior.record, record], now,
        { value: percent - prior.percent, unit: 'percentage_points', label: 'Accuracy change' });
      else omission(out, `drift:${row.cycle_id}`, 'No earlier published cycle with the same stored scope and policy is available.');
    }
    previous.set(scope, { percent, record });
  }
}
