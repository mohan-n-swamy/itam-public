// R20 — failure patterns by model and by location (REPORTING.md R20; prd.md "hotspots surfaced", "service-desk
// feedback loop"). Read-only over facts that already have applied tables:
//   itam.service_event type 50 (Local fault reported, M49) bound one-to-one to itam.fault_report
//   itam.service_event types 20/30 (Repair sent / Repair received, M25)
// Uncorrected events only, exactly as door-adapters getRepairHistory reads them. Counts only: repair cost and
// vendor stay with the Finance lane, and the reporter and the fault description never leave the fault surface.
// Issue type and severity are NOT derived: the classification vocabulary was never supplied.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportQueryRequest, ReportResult } from './report-engine.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

type Row = Record<string, any>;
const LIMIT = 5000, KEY_LIMIT = 500;
const SUPPORTED = ['time', 'model_sku', 'location'];
// Owning-surface readers: fault reports are read by request operators (IT, Sysadmin) and repairs are custody (IT) facts.
const READERS = [10, 70];
const values = (request: ReportQueryRequest, name: string) => request.slice.dimensions.filter(d => d.dimension === name).map(d => d.value);
// The one repair event counted per repair is "Repair sent" (20): counting 20 and 30 together would count one repair twice.
const REPAIR_SENT = 20;

export async function readFailureReport(tx: Queryable, request: ReportQueryRequest, now: Date) {
  const figures: ReportFigure[] = [], omissions: { marker: string; reason: string }[] = [], members = new Map<string, ReportEvidenceRow[]>();
  const finish = () => ({ result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures, omissions,
    evidence_rows: [...new Map([...members.values()].flat().map(row => [`${row.kind}:${row.id}`, row])).values()] } as ReportResult, members });
  const omit = (marker: string, reason: string) => { omissions.push({ marker, reason }); };
  const group = (rows: readonly Row[], key: (row: Row) => string[], evidence: (row: Row) => ReportEvidenceRow) => {
    const groups = new Map<string, ReportEvidenceRow[]>();
    for (const row of rows) { const k = JSON.stringify(key(row)); groups.set(k, [...(groups.get(k) ?? []), evidence(row)]); }
    for (const [key, list] of groups) {
      if (key.length > KEY_LIMIT) { omit(`key:${key.slice(0, 80)}`, 'This group label exceeds the drilldown key limit; the figure is omitted rather than shown undrillable.'); continue; }
      members.set(key, list); figures.push({ key, count: list.length, computed_at: now, evidence_refs: [`drilldown:${request.report_code}:${key}`] });
    }
  };
  const valid = (date: string) => { try { parseIndiaDate(date); return true; } catch { return false; } };
  for (const d of request.slice.dimensions) if (!SUPPORTED.includes(d.dimension)) omit(`slice:${d.dimension}`, 'Unsupported filter; no unfiltered figures were returned.');
  if (!values(request, 'time').every(valid)) omit('slice:time', 'Use valid India calendar dates for time slices.');
  if (!valid(request.as_of)) omit('as_of', 'Use a valid India calendar date for as-of.');
  else if (request.as_of > indiaDateFromInstant(now.toISOString())) omit('as_of', 'Future reporting dates are unavailable.');
  if (omissions.length) return finish();
  if (!(await tx.query('SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code=ANY($2::smallint[])', [request.requested_by_person_id, READERS])).rows.length)
    throw new Error('ReportSourceAccessRefusedError');

  // event_at is an instant on append-only rows, so a historical as-at is honoured; both window bounds are computed in SQL
  // from the as-at date text, so no JS Date enters a comparison. A reversed event was wrong all along and is excluded.
  const days = values(request, 'time');
  const events = (await tx.query(`SELECT se.event_id::text,se.event_type_code,ta.alias AS event_type,se.event_at,se.asset_id::text,a.asset_tag,a.model,
      fr.report_id::text,fr.asset_snapshot->>'model' AS snapshot_model,c.custodian_kind_code,l.name AS location_name,COALESCE(l.city,p.office_city) AS city,
      se.event_at >= ((($1::date + 1) - interval '12 months')::timestamp AT TIME ZONE 'Asia/Kolkata') AS in_12_months
    FROM itam.service_event se JOIN itam.asset a ON a.asset_id=se.asset_id
    LEFT JOIN itam.fault_report fr ON fr.service_event_id=se.event_id
    LEFT JOIN itam.asset_current_state c ON c.asset_id=se.asset_id
    LEFT JOIN itam.asset_location l ON l.location_id=c.custodian_location_id
    LEFT JOIN itam.people_employee p ON p.person_id=c.custodian_person_id
    LEFT JOIN itam.code_alias ta ON ta.vocabulary='service_event_type' AND ta.code=se.event_type_code AND ta.active
    WHERE se.event_type_code IN (20,30,50) AND se.corrects_event_id IS NULL
      AND NOT EXISTS(SELECT 1 FROM itam.service_event reversal WHERE reversal.corrects_event_id=se.event_id)
      AND se.event_at < (($1::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')
      AND ($2::text[]='{}' OR (se.event_at AT TIME ZONE 'Asia/Kolkata')::date::text=ANY($2))
      AND ($3::text[]='{}' OR a.model=ANY($3)) AND ($4::text[]='{}' OR l.name=ANY($4))
    ORDER BY se.event_at,se.event_id LIMIT 5001`, [request.as_of, days, values(request, 'model_sku'), values(request, 'location')])).rows;
  if (events.length > LIMIT) { omit('source_limit', 'More than 5000 fault and repair events match. Narrow by model, location or exact event day; no partial figures were returned.'); return finish(); }
  if (!events.length) {
    omit('source:service_history', 'No recorded fault report or repair event matches this slice. An absent record is not evidence of no failures; no zero was emitted.');
    return finish();
  }
  const type = (row: Row) => String(row.event_type ?? `Unmapped service event type ${row.event_type_code}`);
  const model = (row: Row) => String(row.model ?? 'Model not recorded');
  const place = (row: Row) => row.location_name ? String(row.location_name) : Number(row.custodian_kind_code) === 10 ? 'Held by a person' : 'Custody not recorded';
  const evidence = (row: Row): ReportEvidenceRow => ({ id: row.event_id, kind: 'service_failure_event', fields: { event_type_code: Number(row.event_type_code), event_type: row.event_type ?? null,
    event_at: new Date(row.event_at).toISOString(), asset_id: row.asset_id, asset_tag: row.asset_tag ?? null, model_current: row.model ?? null, snapshot_model: row.snapshot_model ?? null,
    report_id: row.report_id ?? null, custody_place_current: place(row), city_current: row.city ?? null, within_12_months_to_as_at: row.in_12_months ? 'yes' : 'no' } });
  // Two distributions shown against each other, never blended: model tells a lemon, place tells a bad site (REPORTING.md R20).
  group(events, row => ['By model', type(row), model(row)], evidence);
  group(events, row => ['By current custody place', type(row), place(row)], evidence);
  if (days.length) omit('repairs_12_months', 'The rolling 12-month repair count per asset is omitted under an exact-day time slice; a day filter would understate it.');
  else group(events.filter(row => Number(row.event_type_code) === REPAIR_SENT && row.in_12_months),
    row => ['Repair sent events in the 12 months to as-at, per asset', model(row), String(row.asset_tag ?? row.asset_id)], evidence);
  omit('classification', 'Issue type and severity are omitted: classification vocabulary not supplied. The ticket system owns classification and no local vocabulary is seeded, so none is derived from free text.');
  omit('lemon_verdict', 'The per-asset figure is a count of recorded "Repair sent" events, not a judgement. Whether a count meets the "third repair in 12 months" replacement trigger is decided in the request flow, not minted here.');
  omit('model_grain', 'Model is the asset\'s current register model, for the figures and for the model filter alike, so faults and repairs share one grain. A model corrected after a fault moves that fault to the corrected model; the model captured when the fault was reported travels on each fault evidence row as snapshot_model.');
  omit('location_grain', 'Place is the asset\'s current custody projection, not where it was when the event happened. A person-held asset has no location name; its holder\'s HR office city travels with each evidence row.');
  omit('money', 'Repair cost and vendor are Finance-lane facts and are not part of this report.');
  omit('completeness', 'Only faults reported and repairs recorded in ITAM appear. A failure nobody recorded is not represented.');
  return finish();
}
