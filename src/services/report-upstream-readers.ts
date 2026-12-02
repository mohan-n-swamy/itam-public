// R15 / R29 / R31 — read-only reports over upstream facts that already have applied tables:
//   R15  itam.procurement_contract_period (+cancellation), itam.coverage, itam.licence_product_term
//   R29  itam.work_profile_row (+validation) against people_employee.designation (work-profile.md § R29:
//        "counts per profile band against counts per role, as separate distributions never blended")
//   R31  itam.request_fulfilment_rung — the ladder verdict every request records (FULFILMENT-LADDER.md)
// No figure here is money: contract value, coverage cost and the rupee value of an avoided purchase stay
// with the Finance lane. An absent source is a stated omission, never a zero.
import type { Queryable } from '../db/pool.js';
import type { ReportEvidenceRow, ReportFigure, ReportQueryRequest, ReportResult } from './report-engine.js';
import { indiaDateFromInstant, parseIndiaDate } from '../shared/india-time.js';

type Row = Record<string, any>;
const LIMIT = 5000, KEY_LIMIT = 500;
const iso = (value: string | Date) => new Date(value).toISOString();
const values = (request: ReportQueryRequest, name: string) => request.slice.dimensions.filter(d => d.dimension === name).map(d => d.value);
const SUPPORTED: Record<string, readonly string[]> = { R15: ['time', 'vendor', 'software_product'], R29: ['department'], R31: ['time', 'department'] };
// Owning-surface reader sets: contracts follow procurement-portal (IT, Finance, Sysadmin); person-level
// profile evidence goes to IT, Leadership (ACTOR-LEADERSHIP self-examination) and Sysadmin; the ladder adds Finance.
const READERS: Record<string, readonly number[]> = { R15: [10, 40, 70], R29: [10, 60, 70], R31: [10, 40, 60, 70] };
// Display names verbatim from FULFILMENT-LADDER.md § The ladder; the stored fact is the integer rung.
export const LADDER_RUNG = ['Nothing needs buying', 'Repair under warranty or AppleCare', 'Component upgrade', 'Paid repair', 'Existing ready-to-deploy stock',
  'Reallocation from another holder', 'Loaner', 'Rental', 'Refurbished or ex-lease purchase', 'New purchase'] as const;

export async function readUpstreamReport(tx: Queryable, request: ReportQueryRequest, now: Date) {
  const figures: ReportFigure[] = [], omissions: { marker: string; reason: string }[] = [], members = new Map<string, ReportEvidenceRow[]>();
  const finish = () => ({ result: { report_code: request.report_code, as_of: request.as_of, slice: request.slice, figures, omissions,
    evidence_rows: [...new Map([...members.values()].flat().map(row => [`${row.kind}:${row.id}`, row])).values()] } as ReportResult, members });
  const omit = (marker: string, reason: string) => { omissions.push({ marker, reason }); };
  const add = (parts: string[], rows: ReportEvidenceRow[]) => {
    const key = JSON.stringify(parts);
    if (key.length > KEY_LIMIT) { omit(`key:${key.slice(0, 80)}`, 'This group label exceeds the drilldown key limit; the figure is omitted rather than shown undrillable.'); return; }
    members.set(key, rows); figures.push({ key, count: rows.length, computed_at: now, evidence_refs: [`drilldown:${request.report_code}:${key}`] });
  };
  const group = (rows: readonly Row[], key: (row: Row) => string[], evidence: (row: Row) => ReportEvidenceRow) => {
    const groups = new Map<string, ReportEvidenceRow[]>();
    for (const row of rows) { const k = JSON.stringify(key(row)); groups.set(k, [...(groups.get(k) ?? []), evidence(row)]); }
    for (const [k, list] of groups) add(JSON.parse(k), list);
  };
  const code = request.report_code, today = indiaDateFromInstant(now.toISOString());
  for (const d of request.slice.dimensions) if (!SUPPORTED[code]!.includes(d.dimension)) omit(`slice:${d.dimension}`, 'Unsupported filter; no unfiltered figures were returned.');
  const valid = (date: string) => { try { parseIndiaDate(date); return true; } catch { return false; } };
  if (SUPPORTED[code]!.includes('time') && !values(request, 'time').every(valid)) omit('slice:time', 'Use valid India calendar dates for time slices.');
  if (!valid(request.as_of)) omit('as_of', 'Use a valid India calendar date for as-of.');
  else if (request.as_of > today) omit('as_of', 'Future reporting dates are unavailable.');
  else if (code !== 'R31' && request.as_of !== today) omit('as_of', code === 'R15'
    ? 'Due-state is computed against today from current period rows; a historical as-at is omitted rather than re-dated.'
    : 'HR designation and status are current projections and do not prove a historical distribution; historical figures are omitted.');
  if (omissions.length) return finish();
  if (!(await tx.query('SELECT 1 FROM itam.auth_role_member WHERE person_id=$1 AND revoked_at IS NULL AND role_code=ANY($2::smallint[])', [request.requested_by_person_id, READERS[code]])).rows.length)
    throw new Error('ReportSourceAccessRefusedError');
  const absent = (marker: string, what: string) => omit(`source:${marker}`, `No recorded ${what} matches this slice. An absent record is not evidence of nothing due or nothing held; no zero was emitted.`);

  if (code === 'R15') {
    const vendors = values(request, 'vendor'), products = values(request, 'software_product'), days = values(request, 'time');
    // "Without a recorded successor" is earned only where the query tested it: head contract periods and the latest licence term.
    // Open coverage rows are staggered clocks on one asset (M06) with no recorded succession, so coverage says only that its date passed.
    const state = (source: string, end: string, noticeBy: string | null) => end < request.as_of ? (source === 'Device coverage' ? 'Ended' : 'Ended without a recorded successor') : noticeBy !== null && noticeBy <= request.as_of ? 'Inside notice window' : 'Upcoming';
    const renew = (auto: unknown) => auto === true ? 'auto-renews' : auto === false ? 'manual renewal' : 'renewal terms not recorded';
    const period = (row: Row, source: string, fields: Row): ReportEvidenceRow => ({ id: `${source}:${row.id}`, kind: 'renewal_period', fields: { source,
      starts_on: row.starts_on ?? null, ends_on: row.ends_on, notice_by: row.notice_by ?? null, due_state: state(source, row.ends_on, row.notice_by ?? null),
      auto_renew: row.auto_renew === null || row.auto_renew === undefined ? null : row.auto_renew ? 'yes' : 'no', document_id: row.document_id ?? null, recorded_at: iso(row.recorded_at), ...fields } });
    const sources: [string, Row[]][] = [];
    if (products.length) omit('slice:software_product:other_sources', 'Contracts and device coverage carry no software product; only licence terms were read for this product slice.');
    else {
      // Head periods only: a renewed or cancelled period is no longer due (procurement-portal contractState 1130/1150).
      const contracts = (await tx.query(`SELECT p.period_id::text AS id,p.contract_id::text,p.reference,p.contract_type,p.starts_on::text,p.ends_on::text,
          (p.ends_on-p.notice_days)::text AS notice_by,p.notice_days,p.auto_renew,p.vendor_id::text,v.legal_name,p.document_id::text,p.recorded_at
        FROM itam.procurement_contract_period p JOIN itam.procurement_vendor_event v ON v.event_id=p.vendor_event_id
        WHERE NOT EXISTS(SELECT 1 FROM itam.procurement_contract_cancellation c WHERE c.period_id=p.period_id)
          AND NOT EXISTS(SELECT 1 FROM itam.procurement_contract_period n WHERE n.previous_period_id=p.period_id)
          AND ($1::text[]='{}' OR p.vendor_id::text=ANY($1) OR v.legal_name=ANY($1)) AND ($2::text[]='{}' OR p.ends_on::text=ANY($2))
        ORDER BY p.ends_on,p.period_id LIMIT 5001`, [vendors, days])).rows;
      const coverage = (await tx.query(`SELECT c.coverage_id::text AS id,c.asset_id::text,a.asset_tag,c.coverage_type_code,ca.alias AS coverage_type,c.provider_name,
          c.policy_or_contract_number,c.starts_on::text,c.coverage_until::text AS ends_on,c.document_id::text,c.recorded_at
        FROM itam.coverage c JOIN itam.asset a USING(asset_id)
        LEFT JOIN itam.code_alias ca ON ca.vocabulary='coverage_type' AND ca.code=c.coverage_type_code AND ca.active
        WHERE c.valid_to IS NULL AND ($1::text[]='{}' OR c.provider_name=ANY($1)) AND ($2::text[]='{}' OR c.coverage_until::text=ANY($2))
        ORDER BY c.coverage_until,c.coverage_id LIMIT 5001`, [vendors, days])).rows;
      sources.push(['Procurement contract period', contracts], ['Device coverage', coverage]);
    }
    if (vendors.length) omit('slice:vendor:licence_term', 'Licence terms carry no vendor; they were not read for this vendor slice.');
    else {
      // Current term per product, as software-portal getTerm reads it.
      const terms = (await tx.query(`SELECT * FROM (SELECT DISTINCT ON (t.product_id) t.product_term_id::text AS id,t.product_id,p.product_name,t.term_start::text AS starts_on,
          t.term_end::text AS ends_on,(t.term_end-t.notice_period_days)::text AS notice_by,t.notice_period_days,t.auto_renew,t.renewal_type_code,ra.alias AS renewal_type,
          t.seats_contracted,t.document_id::text,t.recorded_at
        FROM itam.licence_product_term t LEFT JOIN itam.software_product_current p USING(product_id)
        LEFT JOIN itam.code_alias ra ON ra.vocabulary='renewal_type' AND ra.code=t.renewal_type_code AND ra.active
        WHERE t.valid_to IS NULL AND ($1::text[]='{}' OR t.product_id=ANY($1) OR p.product_name=ANY($1))
        ORDER BY t.product_id,t.valid_from DESC) current_term WHERE ($2::text[]='{}' OR ends_on=ANY($2)) ORDER BY ends_on,id LIMIT 5001`, [products, days])).rows;
      sources.push(['Licence term', terms]);
    }
    for (const [source, rows] of sources) {
      // Per source: an oversized source is omitted whole (never a partial count) and the other sources are still answered.
      if (rows.length > LIMIT) { omit(`source_limit:${source}`, `More than 5000 ${source.toLowerCase()} rows match. Narrow by ${source === 'Licence term' ? 'software product' : 'vendor or provider'} or exact end day; no partial figures were returned for this source.`); continue; }
      if (!rows.length) { absent(source, source.toLowerCase()); continue; }
      group(rows, row => [source, source === 'Device coverage' ? (row.coverage_type ?? `Unmapped coverage type ${row.coverage_type_code}`) : source === 'Licence term' ? (row.product_name ?? row.product_id) : row.contract_type,
        state(source, row.ends_on, row.notice_by ?? null), renew(row.auto_renew), `ends ${String(row.ends_on).slice(0, 7)}`],
      row => period(row, source, source === 'Device coverage'
        ? { asset_id: row.asset_id, asset_tag: row.asset_tag ?? null, coverage_type_code: Number(row.coverage_type_code), coverage_type: row.coverage_type ?? null, provider_name: row.provider_name ?? null, policy_or_contract_number: row.policy_or_contract_number ?? null }
        : source === 'Licence term'
          ? { product_id: row.product_id, product_name: row.product_name ?? null, notice_period_days: Number(row.notice_period_days), renewal_type_code: Number(row.renewal_type_code), renewal_type: row.renewal_type ?? null, seats_contracted: Number(row.seats_contracted) }
          : { contract_id: row.contract_id, reference: row.reference, contract_type: row.contract_type, notice_days: Number(row.notice_days), vendor_id: row.vendor_id, vendor_name_on_contract: row.legal_name }));
    }
    omit('money', 'Contract value and coverage cost are Finance-lane money and are not part of this report.');
    omit('connections', 'ISP and SIM connection renewals belong to the post-stabilisation connection sliver and were not read.');
    omit('completeness', 'Only periods recorded in ITAM appear. A warranty, policy or contract nobody recorded is not represented, and coverage "ended" states no verdict on a repair claim.');
    return finish();
  }

  if (code === 'R29') {
    const people = (await tx.query(`SELECT p.person_id,p.departments_hierarchy AS department,p.designation,p.status AS person_status,w.profile_row_id::text,w.work_profile_code,
        a.alias AS work_profile,w.basis,w.classifying_hod_person_id,w.established_on::text,w.recorded_at,
        (SELECT max(v.validated_on)::text FROM itam.work_profile_validation v WHERE v.person_id=p.person_id) AS last_validated_on
      FROM itam.people_employee p
      LEFT JOIN LATERAL(SELECT * FROM itam.work_profile_row r WHERE r.person_id=p.person_id ORDER BY r.recorded_at DESC LIMIT 1) w ON true
      LEFT JOIN itam.code_alias a ON a.vocabulary='work_profile' AND a.code=w.work_profile_code AND a.active
      WHERE (p.status='active' OR w.profile_row_id IS NOT NULL) AND ($1::text[]='{}' OR p.departments_hierarchy=ANY($1))
      ORDER BY p.person_id LIMIT 5001`, [values(request, 'department')])).rows;
    if (people.length > LIMIT) { omit('source_limit', 'More than 5000 people match. Narrow the department slice; no partial distribution was returned.'); return finish(); }
    if (!people.some(row => row.profile_row_id)) { absent('work_profile', 'work-profile classification'); return finish(); }
    const evidence = (row: Row): ReportEvidenceRow => ({ id: row.person_id, kind: 'work_profile', fields: { person_id: row.person_id, department_current: row.department ?? null,
      designation_current: row.designation ?? null, person_status: row.person_status, work_profile_code: row.work_profile_code === null ? null : Number(row.work_profile_code),
      work_profile: row.work_profile ?? null, basis: row.basis ?? null, classifying_hod_person_id: row.classifying_hod_person_id ?? null, established_on: row.established_on ?? null,
      last_validated_on: row.last_validated_on ?? null, profile_row_id: row.profile_row_id ?? null, recorded_at: row.recorded_at ? iso(row.recorded_at) : null } });
    const dept = (row: Row) => String(row.department ?? 'Not recorded');
    group(people, row => ['Work profile', dept(row), row.profile_row_id ? (row.work_profile ?? `Unmapped work profile ${row.work_profile_code}`) : 'Not classified', row.basis ?? 'no basis', `HR status ${row.person_status}`], evidence);
    group(people, row => ['HR designation', dept(row), String(row.designation ?? 'Not recorded'), `HR status ${row.person_status}`], evidence);
    omit('inflation_verdict', 'The two distributions are shown against each other and never blended. No expected profile per designation exists as a published policy, so no inflation verdict is minted.');
    omit('trend', 'Current distribution only: HR designation history is not retained, so a period-on-period trend is not derived.');
    return finish();
  }

  // R31 — evaluated_at is an instant on append-only rows, so a historical as-at is honoured.
  // Exclusive bound: `now` is millisecond grain and rows keep microseconds, so "up to now" ends where this millisecond does.
  const cutoff = new Date(Math.min(Date.parse(`${request.as_of}T00:00:00+05:30`) + 86400000, now.getTime() + 1));
  const verdicts = (await tx.query(`SELECT r.request_id::text,r.request_ref,r.trigger_code,p.departments_hierarchy AS department,f.evaluated_at,
      (SELECT count(DISTINCT g.evaluated_at)::int FROM itam.request_fulfilment_rung g WHERE g.request_id=r.request_id AND g.evaluated_at<$1) AS evaluations,
      (SELECT jsonb_agg(jsonb_build_object('rung',g.rung,'outcome',g.outcome,'refusal_reason',g.refusal_reason) ORDER BY g.rung)
        FROM itam.request_fulfilment_rung g WHERE g.request_id=r.request_id AND g.evaluated_at=f.evaluated_at) AS rungs,
      CASE WHEN EXISTS(SELECT 1 FROM itam.request_event c WHERE c.request_id=r.request_id AND c.corrects_event_id IS NOT NULL AND c.event_at<$1) THEN NULL
        ELSE (SELECT e.to_state_code FROM itam.request_event e WHERE e.request_id=r.request_id AND e.event_kind='transition' AND e.event_at<$1 ORDER BY e.event_id DESC LIMIT 1) END AS request_state_code
    FROM itam.request r
    JOIN LATERAL(SELECT max(g.evaluated_at) AS evaluated_at FROM itam.request_fulfilment_rung g WHERE g.request_id=r.request_id AND g.evaluated_at<$1) f ON f.evaluated_at IS NOT NULL
    LEFT JOIN itam.people_employee p ON p.person_id=r.requester_employee_id
    WHERE ($2::text[]='{}' OR p.departments_hierarchy=ANY($2)) AND ($3::text[]='{}' OR (f.evaluated_at AT TIME ZONE 'Asia/Kolkata')::date::text=ANY($3))
    ORDER BY f.evaluated_at,r.request_id LIMIT 5001`, [cutoff, values(request, 'department'), values(request, 'time')])).rows;
  if (verdicts.length > LIMIT) { omit('source_limit', 'More than 5000 evaluated requests match. Narrow the department or evaluation-day slice; no partial figures were returned.'); return finish(); }
  if (!verdicts.length) { absent('ladder', 'fulfilment-ladder evaluation'); return finish(); }
  const selected = (row: Row): number | null => { const hit = (row.rungs as Row[]).find(g => g.outcome === 'selected'); return hit ? Number(hit.rung) : null; };
  const verdict = (row: Row): ReportEvidenceRow => ({ id: row.request_id, kind: 'ladder_verdict', fields: { request_id: row.request_id, request_ref: row.request_ref ?? null,
    trigger_code: Number(row.trigger_code), department_current: row.department ?? null, selected_rung: selected(row), event_at: iso(row.evaluated_at), evaluations_recorded: Number(row.evaluations),
    request_state_code: row.request_state_code === null || row.request_state_code === undefined ? null : Number(row.request_state_code),
    rungs_ruled_out: (row.rungs as Row[]).filter(g => g.outcome !== 'selected').map(g => `${g.rung} ${g.outcome}: ${g.refusal_reason}`).join(' | ') } });
  const dept = (row: Row) => ['Current HR department', String(row.department ?? 'Not recorded')];
  group(verdicts, row => { const rung = selected(row); return [...dept(row), 'Latest ladder verdict', rung === null ? 'No rung selected' : `Rung ${rung}: ${LADDER_RUNG[rung]}`]; }, verdict);
  // Rungs 8 and 9 are purchases by the ladder's own names; 0-7 are every route that is not one.
  group(verdicts.filter(row => { const rung = selected(row); return rung !== null && rung < 8; }), row => [...dept(row), 'Latest ladder verdict below the purchase rungs (0-7)'], verdict);
  omit('fulfilment_outcome', 'A selected rung is the ladder verdict recorded at evaluation, not proof of how the request was finally fulfilled; the request state at the as-at instant travels with each evidence row.');
  omit('money', 'The rupee value of purchases avoided needs Finance prices and is not computed here.');
  return finish();
}
