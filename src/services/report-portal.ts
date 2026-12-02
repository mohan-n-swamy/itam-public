import { DOMAIN_REPORTS, readDomainReport } from './report-domain-readers.js';
// report-portal — the S37 read surface over report-engine. Catalogue, saved
// slices, report runs, drilldowns and CSV export. It owns no fact: every
// figure is computed inside one REPEATABLE READ, READ ONLY transaction from
// the owning services' tables, and non-computable figures are stated
// omissions, never estimates (report-engine.md § 1.2, § 1.9).
//
// Sources:
//   specs/001-itam-phase1/design/services/report-engine.md — the catalogue
//     (R1-R31), the slice contract, the money rules, the refusal list.
//   src/services/report-engine.ts — saved-slice ownership and the runSavedSlice
//     assembly this portal drives.
//   specs/001-itam-phase1/SCREEN-LIST.md § 3b row S37 — a report surface that
//     writes is wrong; nothing here mutates anything.
// Money: R10, R11, R14 (replacement wave only) and R16 are read by report-finance-readers
// from their owning records. R5-R9 and R28 stay omissions, each naming the
// Finance input it waits for — report-engine does not reconstruct money.

import { randomUUID } from 'node:crypto';
import type { DbHandle, Queryable } from '../db/pool.js';
import { ACCESS_ROLE } from './access-policy.js';
import { indiaToday } from '../shared/india-time.js';
import {
  assertNoFleetTotal,
  assertReportGrainSpecified,
  getSavedSlice,
  listSavedSlices,
  runSavedSlice,
  saveSlice,
  SAVED_SLICE_DIMENSIONS,
  SavedSliceNotFoundError,
  type ReportCode,
  type ReportEvidenceRow,
  type ReportReader,
  type ReportQueryRequest,
  type ReportResult,
  type SavedSliceDefinition,
  type SavedSliceDimension,
  type SavedSliceRow,
} from './report-engine.js';
import type { ReportPortalEngineDb } from '../db/adapters/report-adapters.js';
import { FINANCE_REPORTS, FINANCE_REPORT_READERS } from './report-finance-readers.js';

export class ReportRefusedError extends Error {
  constructor(name: string, readonly statusCode: 400 | 403 | 404) {
    super(name);
    this.name = name;
  }
}

function refuse(name = 'ReportInputRefusedError', status: 400 | 403 | 404 = 400): never {
  throw new ReportRefusedError(name, status);
}
function text(value: unknown, maximum = 200): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) refuse();
  return value.trim();
}
function dateOnly(value: unknown): string {
  const date = text(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) refuse();
  return date;
}
function reportCode(value: unknown): ReportCode {
  const code = text(value, 6);
  if (!/^R([1-9]|[12][0-9]|3[01])$/.test(code)) refuse();
  return code as ReportCode;
}
function parseDimensions(raw: unknown): { dimension: SavedSliceDimension; value: string }[] {
  if (!Array.isArray(raw)) refuse();
  return raw.map((entry: unknown): { dimension: SavedSliceDimension; value: string } => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) refuse();
    const row = entry as Record<string, unknown>;
    const dimension = text(row.dimension, 20) as SavedSliceDimension;
    if (!SAVED_SLICE_DIMENSIONS.includes(dimension)) refuse();
    return { dimension, value: text(row.value, 200) };
  });
}

// ---------------------------------------------------------------------------
// The catalogue: R1-R31, MECE by question (report-engine.md § 1.5). Each entry
// states whether this build computes it or carries a stated omission, and why.
// ---------------------------------------------------------------------------

export type CatalogueEntry = Readonly<{
  report_code: ReportCode;
  question: string;
  native_slices: readonly SavedSliceDimension[];
  availability: 'computable' | 'omitted';
  omission_reason: string | null;
}>;

const MONEY_PENDING = (input: string): string =>
  `NEEDS_LIVE_WIRE: money comes only from the Finance lane's own records; report-engine does not reconstruct it. The missing input is ${input} Until it exists this report is a stated omission, never an estimate.`;

export const REPORT_CATALOGUE: readonly CatalogueEntry[] = [
  { report_code: 'R1', question: 'Portfolio summary: hardware by class, software by product, held against issued against free', native_slices: ['city', 'location', 'department', 'asset_class', 'status'], availability: 'omitted', omission_reason: 'The verified fleet count is Claimed nowhere; no fleet total is printed by any surface until the reconciliation drive produces a scan-evidenced count (gates-and-truth.md; report-engine.ts assertNoFleetTotal).' },
  { report_code: 'R2', question: 'Stock position: what is deployable today, by readiness bucket', native_slices: ['city', 'location'], availability: 'computable', omission_reason: null },
  { report_code: 'R3', question: 'Holdings by person', native_slices: ['department', 'city'], availability: 'computable', omission_reason: null },
  { report_code: 'R4', question: 'Holdings by location, including location-bound equipment', native_slices: ['location'], availability: 'computable', omission_reason: null },
  { report_code: 'R5', question: 'Run rate: recurring cost of the estate', native_slices: ['city', 'location', 'department', 'software_product'], availability: 'omitted', omission_reason: MONEY_PENDING('a Finance-published recurring-cost record per licence, connection, AMC, bill, repair and insurance line, with its period; the spend manifest attributes invoices to a budget key only and carries no recurring flag or cost period.') },
  { report_code: 'R6', question: 'Capital held and book value after depreciation', native_slices: ['asset_class', 'city', 'time'], availability: 'omitted', omission_reason: MONEY_PENDING('the dated Finance decision on depreciation method and life years (admin-config.md § 1), and the asset-class mapping (end-user or server) that picks the life; neither is published.') },
  { report_code: 'R7', question: 'Cost per head and cost per team', native_slices: ['department', 'cost_centre', 'city'], availability: 'omitted', omission_reason: MONEY_PENDING('money records that carry the cost centre as at their own period (prd.md cost attribution on a team change), plus the R5 recurring-cost record; a join to the current team is refused.') },
  { report_code: 'R8', question: 'Total cost of ownership, per asset and per model', native_slices: ['model_sku', 'asset_class', 'time'], availability: 'omitted', omission_reason: MONEY_PENDING('per-asset run cost (the R5 recurring-cost record) and Finance-gated repair cost attributed per asset over its life; only the acquisition cost of receipted assets is sourced today.') },
  { report_code: 'R9', question: 'Orphan spend: seats and services billing with no live holder', native_slices: ['software_product', 'department'], availability: 'omitted', omission_reason: MONEY_PENDING('a Finance-published cost per seat and per service line; licence pools record allocation, not price.') },
  { report_code: 'R10', question: 'Undeployed capital: store-new sitting unissued', native_slices: ['city', 'location'], availability: 'computable', omission_reason: null },
  { report_code: 'R11', question: 'Spend by vendor', native_slices: ['vendor', 'time'], availability: 'computable', omission_reason: null },
  { report_code: 'R12', question: 'Fleet ageing profile, in the 0-1, 1-3, 3-5, 5+ buckets', native_slices: ['city', 'department', 'asset_class', 'model_sku'], availability: 'computable', omission_reason: null },
  { report_code: 'R13', question: 'Obsolescence: below the minimum spec bar', native_slices: ['city', 'department', 'model_sku'], availability: 'omitted', omission_reason: 'NEEDS_LIVE_WIRE N23: IT owns the minimum spec bar as an effective-dated table (admin-config.md) and has not published one; the missing input is that published bar. A bar shipped in code would be an invented value.' },
  { report_code: 'R14', question: 'Capex forecast, replacement wave and joiner wave kept separate', native_slices: ['time', 'city', 'model_sku'], availability: 'computable', omission_reason: null },
  { report_code: 'R15', question: 'Renewals and expiries due: warranty, AppleCare, insurance, licence, AMC, ISP', native_slices: ['time', 'vendor', 'software_product'], availability: 'computable', omission_reason: null },
  { report_code: 'R16', question: 'Budget versus actual versus committed, with projected overrun', native_slices: ['time', 'location'], availability: 'computable', omission_reason: null },
  { report_code: 'R17', question: 'Register accuracy per reconciliation cycle, with drift', native_slices: ['time', 'city', 'location'], availability: 'computable', omission_reason: null },
  { report_code: 'R18', question: 'Exception ageing: how long queues sit before being worked', native_slices: ['city'], availability: 'computable', omission_reason: null },
  { report_code: 'R19', question: 'Request cycle time, from raise to fulfilment', native_slices: ['time', 'department'], availability: 'computable', omission_reason: null },
  { report_code: 'R20', question: 'Failure patterns by model and by location', native_slices: ['model_sku', 'location', 'time'], availability: 'computable', omission_reason: null },
  { report_code: 'R21', question: 'Recorded licence allocation and free pool (not provider usage)', native_slices: ['software_product', 'department'], availability: 'computable', omission_reason: null },
  { report_code: 'R22', question: 'Recovery performance on exit', native_slices: ['department', 'city'], availability: 'computable', omission_reason: null },
  { report_code: 'R23', question: 'Vendor performance: turnaround and dispute rate', native_slices: ['vendor'], availability: 'omitted', omission_reason: 'NEEDS_LIVE_WIRE: no applied vendor performance source exists in this build. The missing input is the metric definition itself (clock start, clock stop and denominator for turnaround and dispute rate), which no pack document states and Mohan has to decide; no fabricated vendor-performance metric is emitted (C29-CUT-PHASE1.md discipline).' },
  { report_code: 'R24', question: 'Wipe and disposal evidence pack', native_slices: ['time', 'asset_class'], availability: 'computable', omission_reason: null },
  { report_code: 'R25', question: 'Access review: who holds which seat and role', native_slices: ['department', 'software_product'], availability: 'computable', omission_reason: null },
  { report_code: 'R26', question: 'Audit trail extract, human actors separated from service identities', native_slices: ['time'], availability: 'computable', omission_reason: null },
  { report_code: 'R27', question: 'Archive: what we used to hold and what happened to it', native_slices: ['time', 'asset_class'], availability: 'computable', omission_reason: null },
  { report_code: 'R28', question: 'Rent-versus-buy, per contract and per SKU', native_slices: ['model_sku'], availability: 'omitted', omission_reason: MONEY_PENDING("the Finance lane's rental contracts read: rental spend per contract and SKU (RENTALS.md).") },
  { report_code: 'R29', question: 'Profile distribution against role distribution', native_slices: ['department'], availability: 'computable', omission_reason: null },
  { report_code: 'R30', question: 'Exception rate by department, type and approver', native_slices: ['department'], availability: 'omitted', omission_reason: 'NEEDS_LIVE_WIRE N99: the approver leg has no source (approval-router stores no approver identities) and no policy-exception record table is applied. The missing input is the LLD decision naming the record the approver slice reads, then Mohan; no guessed join is emitted.' },
  { report_code: 'R31', question: 'Purchases avoided and by which ladder rung', native_slices: ['time', 'department'], availability: 'computable', omission_reason: null },
];

// ---------------------------------------------------------------------------
// Auth — the estate-portal discipline: live authorization copy, fresh HR row,
// fresh people feed, never client-supplied roles.
// ---------------------------------------------------------------------------

type Context = Readonly<{ tx: Queryable; computed_at: string; people_feed_as_of: string; adminRead: boolean; moneyRead: boolean }>;

const REPORT_READERS: readonly number[] = [
  ACCESS_ROLE.it,
  ACCESS_ROLE.finance,
  ACCESS_ROLE.security,
  ACCESS_ROLE.leadership,
];

/** The live authorization copy: fresh HR row, fresh people feed, current
 * roles — run inside the caller's transaction so writes are authorized by the
 * same snapshot they mutate in, never by a pre-transaction peek. */
async function authorize(tx: Queryable, actor: string, requireReportRole: boolean, readOnly = false): Promise<Omit<Context, 'tx'>> {
  text(actor);
  const result = await tx.query(
    `SELECT p.status, (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) AS not_exited,
      (s.status='ok' AND s.last_synced_at <= clock_timestamp()
        AND s.last_synced_at >= clock_timestamp()-interval '24 hours') AS feed_fresh,
      to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS computed_at,
      to_char(s.last_synced_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS people_feed_as_of,
      COALESCE((SELECT array_agg(r.role_code) FROM itam.auth_role_member r
        WHERE r.person_id=p.person_id AND r.revoked_at IS NULL),'{}'::smallint[]) AS roles
    FROM itam.people_employee p LEFT JOIN itam.sync_state s ON s.source='hrms.employee_master'
    WHERE p.person_id=$1`,
    [actor],
  );
  const row = result.rows[0];
  if (!row || row.status !== 'active' || !row.not_exited) refuse('ReportAccessRefusedError', 403);
  if (!row.feed_fresh) refuse('ReportPeopleFeedRefusedError', 403);
  if (requireReportRole && !(row.roles as number[]).some((role) => (REPORT_READERS.includes(Number(role)) || (readOnly && Number(role) === ACCESS_ROLE.sysadmin)))) {
    refuse('ReportAccessRefusedError', 403);
  }
  return { computed_at: row.computed_at, people_feed_as_of: row.people_feed_as_of, adminRead: readOnly && (row.roles as number[]).some(role => Number(role) === ACCESS_ROLE.sysadmin),
    moneyRead: (row.roles as number[]).some(role => FINANCE_REPORT_READERS.includes(Number(role))) };
}

async function read<T>(
  db: DbHandle,
  actor: string,
  requireReportRole: boolean,
  work: (ctx: Context) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx: Queryable) => {
    await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const auth = await authorize(tx, actor, requireReportRole, true);
    return work({ tx, ...auth });
  });
}

// ---------------------------------------------------------------------------
// Slice filtering. Each supported dimension maps to a parameterised predicate
// over the report's own FROM/JOIN set; a dimension the report cannot honour
// turns every figure into a stated omission, never a silently ignored filter.
// Alias-valued dimensions resolve through code_alias (E1: codes are the stored
// fact, aliases are display); an unknown alias filters to nothing, which is
// the honest empty answer to a filter that matches no vocabulary entry.
// ---------------------------------------------------------------------------

type SqlFragment = Readonly<{ where: string; param: string }>;

function slicePredicates(
  dimensions: readonly { dimension: SavedSliceDimension; value: string }[],
  supported: Readonly<Partial<Record<SavedSliceDimension, (value: string, at: number) => SqlFragment>>>,
  startAt: number,
): { clauses: string[]; params: string[]; unsupported: SavedSliceDimension[] } {
  // Multi-value semantics, per the slice contract: values WITHIN one dimension
  // OR (M09's one-row-per-(slice, dimension, value); C31's within-dimension
  // lists — "held or issued", "tablets and phones"); DIFFERENT dimensions AND
  // (report-engine.md § 1.3: "Slices compose: city plus department plus
  // status"). Pushing one ANDed clause per entry made two values of one
  // dimension contradictory (city = X AND city = Y → always zero rows).
  const byDimension = new Map<SavedSliceDimension, string[]>();
  for (const { dimension, value } of dimensions) {
    const values = byDimension.get(dimension);
    if (values) values.push(value);
    else byDimension.set(dimension, [value]);
  }
  const clauses: string[] = [];
  const params: string[] = [];
  const unsupported: SavedSliceDimension[] = [];
  let at = startAt;
  for (const [dimension, values] of byDimension) {
    const build = supported[dimension];
    if (!build) {
      unsupported.push(dimension);
      continue;
    }
    const alternatives: string[] = [];
    for (const value of values) {
      const fragment = build(value, at);
      alternatives.push(fragment.where);
      params.push(fragment.param);
      at += 1;
    }
    clauses.push(alternatives.length === 1 ? alternatives[0]! : `( ${alternatives.join(' OR ')} )`);
  }
  return { clauses, params, unsupported };
}

const assetClassFilter = (value: string, at: number): SqlFragment => ({
  where: `a.asset_class_code = (SELECT code FROM itam.code_alias WHERE vocabulary='asset_class' AND alias=$${at})`,
  param: value,
});
const modelFilter = (value: string, at: number): SqlFragment => ({ where: `a.model = $${at}`, param: value });
const vendorFilter = (value: string, at: number): SqlFragment => ({ where: `a.vendor_or_seller = $${at}`, param: value });
const statusFilter = (value: string, at: number): SqlFragment => ({
  where: `c.state_code = (SELECT code FROM itam.code_alias WHERE vocabulary='custody_state' AND alias=$${at})`,
  param: value,
});
const locationNameFilter = (value: string, at: number): SqlFragment => ({ where: `l.name = $${at}`, param: value });
const locationCityFilter = (value: string, at: number): SqlFragment => ({ where: `l.city = $${at}`, param: value });
const departmentFilter = (value: string, at: number): SqlFragment => ({ where: `p.departments_hierarchy = $${at}`, param: value });
const personCityFilter = (value: string, at: number): SqlFragment => ({ where: `p.office_city = $${at}`, param: value });
const anyCityFilter = (value: string, at: number): SqlFragment => ({
  where: `COALESCE(l.city, p.office_city) = $${at}`,
  param: value,
});

const DRILL_LIMIT = 500;

type MemberRow = Readonly<{
  asset_id: string;
  asset_tag: string | null;
  serial_number: string | null;
  model: string | null;
  state_code: number | null;
}>;

type ReportSpec = Readonly<{
  /** FROM/JOIN tail shared by the aggregate and the member read. */
  from: string;
  /** Base WHERE conjuncts (slice clauses are appended). */
  where: readonly string[];
  /** Grouping expression list for the aggregate; also the figure-key parts. */
  group: readonly string[];
  /** The member projection for a drilldown. */
  members: string;
  /** Slice dimensions this report honours. */
  filters: Readonly<Partial<Record<SavedSliceDimension, (value: string, at: number) => SqlFragment>>>;
}>;

const ASSET_CORE =
  'FROM itam.asset a JOIN itam.asset_current_state c USING(asset_id) ' +
  'LEFT JOIN itam.asset_location l ON l.location_id = c.custodian_location_id ' +
  'LEFT JOIN itam.people_employee p ON p.person_id = c.custodian_person_id';

const REPORT_SPECS: Readonly<Partial<Record<ReportCode, ReportSpec>>> = {
  R2: {
    from: ASSET_CORE,
    where: ['a.active', 'a.merged_into_id IS NULL', 'c.custodian_kind_code = 20', 'c.custodian_location_id IS NOT NULL'],
    group: ['c.custodian_location_id', "COALESCE(l.name, c.custodian_location_id::text)", 'c.state_code'],
    members: 'a.asset_id, a.asset_tag, a.serial_number, a.model, c.state_code',
    filters: { city: locationCityFilter, location: locationNameFilter, asset_class: assetClassFilter, model_sku: modelFilter, status: statusFilter, vendor: vendorFilter },
  },
  R3: {
    // "Holdings by person" (report-engine.md § 1.5): the grain is the holder.
    // Department and city are slice filters on the holder, never the grouping.
    from: ASSET_CORE,
    where: ['a.active', 'a.merged_into_id IS NULL', 'c.custodian_kind_code = 10', 'c.custodian_person_id IS NOT NULL'],
    group: ['c.custodian_person_id', "COALESCE(NULLIF(concat_ws(' ', p.first_name, p.last_name), ''), c.custodian_person_id)"],
    members: 'a.asset_id, a.asset_tag, a.serial_number, a.model, c.state_code',
    filters: { department: departmentFilter, city: personCityFilter, asset_class: assetClassFilter, model_sku: modelFilter, status: statusFilter, vendor: vendorFilter },
  },
  R4: {
    from: ASSET_CORE,
    where: ['a.active', 'a.merged_into_id IS NULL', 'c.custodian_kind_code = 20', 'c.custodian_location_id IS NOT NULL'],
    group: ['c.custodian_location_id', "COALESCE(l.name, c.custodian_location_id::text)"],
    members: 'a.asset_id, a.asset_tag, a.serial_number, a.model, c.state_code',
    filters: { location: locationNameFilter, city: locationCityFilter, asset_class: assetClassFilter, model_sku: modelFilter, status: statusFilter, vendor: vendorFilter },
  },
  R12: {
    // Age is an asset-registry fact; missing custody stays visible as unknown.
    from: 'FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id) ' +
      'LEFT JOIN itam.asset_location l ON l.location_id = c.custodian_location_id ' +
      'LEFT JOIN itam.people_employee p ON p.person_id = c.custodian_person_id',
    where: ['a.active', 'a.merged_into_id IS NULL'],
    group: [
      'a.asset_class_code',
      "COALESCE(a.model, 'unknown-model')",
      `CASE WHEN a.purchase_date IS NULL THEN 'undated'
         WHEN a.purchase_date > ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - interval '1 year') THEN '0-1'
         WHEN a.purchase_date > ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - interval '3 years') THEN '1-3'
         WHEN a.purchase_date > ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - interval '5 years') THEN '3-5'
         ELSE '5+' END`,
    ],
    members: 'a.asset_id, a.asset_tag, a.serial_number, a.model, c.state_code',
    filters: { city: anyCityFilter, department: departmentFilter, asset_class: assetClassFilter, model_sku: modelFilter, status: statusFilter, vendor: vendorFilter },
  },
  R27: {
    from: 'FROM itam.asset a LEFT JOIN itam.asset_current_state c USING(asset_id) ' +
      'LEFT JOIN itam.asset_location l ON l.location_id = c.custodian_location_id ' +
      'LEFT JOIN itam.people_employee p ON p.person_id = c.custodian_person_id',
    where: ['(a.merged_into_id IS NOT NULL OR NOT a.active)'],
    group: [
      `CASE WHEN a.merged_into_id IS NOT NULL THEN 'merged' ELSE 'inactive' END`,
      'a.asset_class_code',
    ],
    members: 'a.asset_id, a.asset_tag, a.serial_number, a.model, c.state_code',
    filters: { asset_class: assetClassFilter, model_sku: modelFilter, vendor: vendorFilter },
  },
};

function figureKey(groupValues: readonly unknown[]): string {
  return JSON.stringify(groupValues.map((value) => String(value ?? 'null')));
}

function figureKeyParts(key: string, expected: number): readonly string[] {
  let parsed: unknown;
  try { parsed = JSON.parse(key); }
  catch { refuse('ReportInputRefusedError', 400); }
  if (!Array.isArray(parsed) || parsed.length !== expected || parsed.some(value => typeof value !== 'string')) {
    refuse('ReportInputRefusedError', 400);
  }
  return parsed as string[];
}

/** The live reader injected into report-engine.runSavedSlice. Counts only —
 * no money is computed here, so no figure ever carries amount_paise. Every
 * figure's evidence_refs carry its drill token; the drilldown endpoint
 * resolves the same slice + key to the member rows. */
async function domainRead(tx: Queryable, request: ReportQueryRequest) {
  try { return await readDomainReport(tx, request); }
  catch (error) { if (error instanceof Error && ['ReportAuditAccessRefusedError','ReportSourceAccessRefusedError'].includes(error.message)) refuse(error.message, 403); throw error; }
}

export function createLiveReader(tx: Queryable): ReportReader & {
  drilldown(request: ReportQueryRequest, figure_key: string): Promise<{ total: number; members: readonly MemberRow[]; evidence_rows?: readonly ReportEvidenceRow[] }>;
} {
  async function runQuery(request: ReportQueryRequest, keyFilter: string | null): Promise<{ rows: Record<string, unknown>[]; total: number | null; unsupported: SavedSliceDimension[] }> {
    const spec = REPORT_SPECS[request.report_code];
    if (!spec) refuse('ReportOmittedError', 400);
    const today = indiaToday();
    if (request.as_of !== today) {
      // Current-state tables answer "today"; a historical as-at needs the
      // projection replay (N50), which is not built — stated, not faked.
      return { rows: [], total: null, unsupported: ['time'] };
    }
    const timeDim = request.slice.dimensions.find((d) => d.dimension === 'time');
    if (timeDim && timeDim.value !== request.as_of) {
      return { rows: [], total: null, unsupported: ['time'] };
    }
    const dims = request.slice.dimensions.filter((d) => d.dimension !== 'time');
    const { clauses, params, unsupported } = slicePredicates(dims, spec.filters, 1);
    if (unsupported.length > 0) return { rows: [], total: null, unsupported };
    const where = [...spec.where, ...clauses].join(' AND ');
    if (keyFilter !== null) {
      const parts = figureKeyParts(keyFilter, spec.group.length);
      const keyWhere = spec.group.map((g, i) => `( ${g} )::text = $${params.length + i + 1}`).join(' AND ');
      const memberSql = `SELECT ${spec.members} ${spec.from} WHERE ${where} AND ${keyWhere} ORDER BY a.asset_tag NULLS LAST, a.asset_id LIMIT ${DRILL_LIMIT + 1}`;
      const res = await tx.query(memberSql, [...params, ...parts]);
      return { rows: res.rows, total: res.rows.length > DRILL_LIMIT ? null : res.rows.length, unsupported: [] };
    }
    const aggregateSql =
      `SELECT ${spec.group.map((g, i) => `${g} AS g${i}`).join(', ')}, count(*)::int AS n ` +
      `${spec.from} WHERE ${where} GROUP BY ${spec.group.map((_, i) => `g${i}`).join(', ')}`;
    const res = await tx.query(aggregateSql, params);
    return { rows: res.rows, total: null, unsupported: [] };
  }

  return {
    async run(request: ReportQueryRequest): Promise<ReportResult> {
      if (DOMAIN_REPORTS.has(request.report_code)) return (await domainRead(tx, request)).result;
      const catalogue = REPORT_CATALOGUE.find((entry) => entry.report_code === request.report_code);
      if (!catalogue || catalogue.availability !== 'computable') {
        return {
          report_code: request.report_code,
          as_of: request.as_of,
          slice: request.slice,
          figures: [],
          omissions: [{ marker: `catalogue:${request.report_code}`, reason: catalogue?.omission_reason ?? 'Unknown report code.' }],
        };
      }
      const { rows, unsupported } = await runQuery(request, null);
      if (unsupported.length > 0) {
        return {
          report_code: request.report_code,
          as_of: request.as_of,
          slice: request.slice,
          figures: [],
          omissions: unsupported.map((dimension) => ({
            marker: `slice:${dimension}`,
            reason:
              dimension === 'time'
                ? 'This build computes current-state as-at figures only; a historical as-at requires the projection replay (NEEDS_LIVE_WIRE N50), so the figure is omitted rather than silently re-dated.'
                : `The '${dimension}' slice has no applied source column for this report's grain; the filter is refused as an omission, never silently ignored (report-engine.md § 1.2 rule 3).`,
          })),
        };
      }
      const computedAt = new Date();
      return {
        report_code: request.report_code,
        as_of: request.as_of,
        slice: request.slice,
        figures: rows.map((row) => {
          const key = figureKey(spec_group_values(row));
          return { key, count: Number(row.n), computed_at: computedAt, evidence_refs: [`drilldown:${request.report_code}:${key}`] };
        }),
        omissions: [],
      };
    },
    async drilldown(request: ReportQueryRequest, figure_key: string) {
      if (DOMAIN_REPORTS.has(request.report_code)) {
        const result = await domainRead(tx, request);
        const evidence = result.members.get(figure_key);
        if (!evidence) refuse('ReportFigureUnavailableError', 404);
        return { total: evidence.length, members: [], evidence_rows: evidence };
      }
      const catalogue = REPORT_CATALOGUE.find((entry) => entry.report_code === request.report_code);
      if (!catalogue || catalogue.availability !== 'computable') refuse('ReportOmittedError', 400);
      const { rows, total } = await runQuery(request, figure_key);
      const members = rows.slice(0, DRILL_LIMIT).map((r): MemberRow => ({
        asset_id: r.asset_id as string,
        asset_tag: (r.asset_tag as string | null) ?? null,
        serial_number: (r.serial_number as string | null) ?? null,
        model: (r.model as string | null) ?? null,
        state_code: r.state_code === null || r.state_code === undefined ? null : Number(r.state_code),
      }));
      return { total: total ?? members.length, members };
    },
  };
}

function spec_group_values(row: Record<string, unknown>): readonly unknown[] {
  return Object.keys(row)
    .filter((key) => /^g\d+$/.test(key))
    .sort()
    .map((key) => row[key]);
}

// ---------------------------------------------------------------------------
// CSV export — scope-preserving: the slice, the as-at and the compute instant
// travel with the figures. Injection guard: any cell whose text begins with
// =, +, -, @ (or contains a control character) is prefixed with a single
// quote so a spreadsheet never evaluates a stored value as a formula.
// ---------------------------------------------------------------------------

export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = /^[=+\-@]/.test(raw) || /[\u0000-\u001f]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

function sliceLabel(slice: SavedSliceDefinition): string {
  return slice.dimensions.map((d) => `${d.dimension}=${d.value}`).join('; ') || 'no dimensions';
}

export function renderReportCsv(result: ReportResult): string {
  const lines: string[] = [
    `# report=${csvCell(result.report_code)}`,
    `# slice=${csvCell(sliceLabel(result.slice))}`,
    `# as_of=${csvCell(result.as_of)}`,
    `# evidence=each figure's evidence_refs resolve through the drilldown read`,
    result.evidence_rows ? 'figure_key,count,metric_value,metric_unit,metric_label,computed_at,evidence_refs' : 'figure_key,count,computed_at,evidence_refs',
  ];
  // Money reports add two columns at the end, so every count report keeps its exact layout.
  const money = result.figures.some((figure) => figure.amount_paise !== undefined);
  if (money) lines[lines.length - 1] += ',amount_paise,currency';
  for (const figure of result.figures) {
    // Money provenance: a money figure is exported only with its currency and
    // integer paise string; a figure that lost its currency is dropped.
    if (figure.amount_paise !== undefined && !figure.currency) continue;
    // amount_paise is a bigint's own text, a signed integer by construction, so it bypasses the formula guard:
    // guarding it would turn an overrun's negative remainder into the text '-6250000.
    lines.push([...[figure.key, figure.count ?? '', ...(result.evidence_rows ? [figure.metric?.value ?? '', figure.metric?.unit ?? '', figure.metric?.label ?? ''] : []), figure.computed_at.toISOString(), figure.evidence_refs.join(' ')].map(csvCell),
      ...(money ? [figure.amount_paise?.toString() ?? '', csvCell(figure.amount_paise === undefined ? '' : figure.currency)] : [])].join(','));
  }
  for (const omission of result.omissions) {
    lines.push([`OMITTED ${omission.marker}`, '', ...(result.evidence_rows ? ['', '', ''] : []), '', omission.reason, ...(money ? ['', ''] : [])].map(csvCell).join(','));
  }
  if (result.evidence_rows) {
    lines.push('', 'evidence_id,evidence_kind,fields_json');
    for (const row of result.evidence_rows) lines.push([row.id, row.kind, JSON.stringify(row.fields)].map(csvCell).join(','));
  }
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// The portal itself.
// ---------------------------------------------------------------------------

export type ReportPortalDeps = Readonly<{
  db: DbHandle;
  /** Binds the report-engine db boundary to the portal's transaction. */
  bindEngine: (tx: Queryable) => ReportPortalEngineDb;
}>;

/** How a run/drilldown/export is scoped: a persisted saved slice (ownership
 * enforced by the engine) or an inline ad-hoc slice. The ad-hoc slice is the
 * report-engine.md § 1.2 rule-3 slice every figure must carry visibly — a
 * combination of the ten dimensions, possibly empty and stated as such —
 * assembled in memory, never persisted, never shared (N98 holds trivially: it
 * is the actor's own). § 1.1: a saved slice is a preference about a view,
 * never a stored number; persistence is not a correctness gate. This is what
 * lets a report reader run a computable report without the Finance-gated
 * slice save (access-policy POST /api/reports/slices → money). */
type RunSlice =
  | Readonly<{ kind: 'saved'; saved_slice_id: string }>
  | Readonly<{ kind: 'direct'; slice: SavedSliceDefinition }>;

function adHocSlice(actor: string, dimensions: readonly { dimension: SavedSliceDimension; value: string }[]): SavedSliceDefinition {
  return {
    slice: { saved_slice_id: 'ad-hoc', owner_person_id: actor, name: 'Ad-hoc slice', created_at: new Date() },
    dimensions: dimensions.map((d) => ({ saved_slice_id: 'ad-hoc', dimension: d.dimension, value: d.value })),
  };
}

function resolveRunSlice(body: Record<string, unknown>, actor: string): RunSlice {
  const hasSaved = typeof body.saved_slice_id === 'string' && body.saved_slice_id.trim().length > 0;
  const hasDimensions = body.dimensions !== undefined && body.dimensions !== null;
  if (hasSaved && hasDimensions) refuse();
  if (hasSaved) return { kind: 'saved', saved_slice_id: text(body.saved_slice_id, 36) };
  return { kind: 'direct', slice: adHocSlice(actor, hasDimensions ? parseDimensions(body.dimensions) : []) };
}

/** The engine's pre-run guards, applied identically on the direct path:
 * date-only as-at (portal dateOnly), no fleet total, no unspecified grain. */
function assertRunGuards(report_code: ReportCode): void {
  assertNoFleetTotal(report_code);
  assertReportGrainSpecified(report_code);
}

function directRequest(slice: SavedSliceDefinition, report_code: ReportCode, as_of: string, actor: string): ReportQueryRequest {
  return {
    report_code,
    slice,
    as_of,
    requested_by_person_id: actor,
    require_slice_and_as_at: true,
    require_drillable_evidence: true,
    prohibit_blended_money: true,
    prohibit_fleet_total: true,
  };
}

export function createReportPortal(deps: ReportPortalDeps) {
  return {
    async catalogue(actor: string) {
      return read(deps.db, actor, true, async (ctx) => ({
        // The money reports are refused to a reader outside Finance, Leadership and Sysadmin, so the catalogue never offers them as runnable.
        reports: ctx.moneyRead ? REPORT_CATALOGUE : REPORT_CATALOGUE.map(entry => FINANCE_REPORTS.has(entry.report_code)
          ? { ...entry, availability: 'omitted' as const, omission_reason: 'Money reports are read by the Finance, Leadership and Sysadmin roles only; your roles hold none of them, so this report cannot be run, drilled or exported from your account.' } : entry),
        slice_dimensions: SAVED_SLICE_DIMENSIONS,
        computed_at: ctx.computed_at,
        people_feed_as_of: ctx.people_feed_as_of,
      }));
    },

    async listSlices(actor: string) {
      return read(deps.db, actor, true, async (ctx) => {
        const slices = ctx.adminRead
          ? (await ctx.tx.query('SELECT saved_slice_id,owner_person_id,name,created_at FROM itam.saved_slice ORDER BY created_at DESC,saved_slice_id')).rows.map(row => ({ ...row, created_at: new Date(row.created_at) })) as SavedSliceRow[]
          : await listSavedSlices(deps.bindEngine(ctx.tx), actor);
        return { slices: slices.map(serializeSlice), computed_at: ctx.computed_at, people_feed_as_of: ctx.people_feed_as_of };
      });
    },

    async saveSlice(input: unknown, actor: string) {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const body = input as Record<string, unknown>;
      const name = text(body.name, 120);
      const dimensions = parseDimensions(body.dimensions);
      // The owner is the authenticated actor, always — a client-supplied
      // owner_person_id is refused, never honoured (N98 private-by-default).
      if ('owner_person_id' in body || 'saved_slice_id' in body || 'created_at' in body) refuse();
      const saved = await deps.db.transaction(async (tx: Queryable) => {
        // Authorize inside the write transaction: an exited employee, a stale
        // feed or a revoked/missing report role refuses before any insert.
        await authorize(tx, actor, true);
        return saveSlice(deps.bindEngine(tx), { saved_slice_id: randomUUID(), owner_person_id: actor, name, dimensions });
      });
      return { slice: serializeSlice(saved.slice), dimensions: saved.dimensions };
    },

    async run(input: unknown, actor: string) {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const body = input as Record<string, unknown>;
      const scope = resolveRunSlice(body, actor);
      const report_code = reportCode(body.report_code);
      const as_of = dateOnly(body.as_of);
      assertRunGuards(report_code);
      return read(deps.db, actor, true, async (ctx) => {
        const reader = createLiveReader(ctx.tx);
        const result = scope.kind === 'saved'
          ? ctx.adminRead
            ? await reader.run(directRequest(await getSavedSlice(deps.bindEngine(ctx.tx), scope.saved_slice_id), report_code, as_of, actor))
            : await runSavedSlice(
                { db: deps.bindEngine(ctx.tx), reader },
                { saved_slice_id: scope.saved_slice_id, report_code, requested_by_person_id: actor, as_of },
              )
          : await reader.run(directRequest(scope.slice, report_code, as_of, actor));
        return serializeResult(result, ctx);
      });
    },

    async drilldown(input: unknown, actor: string) {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const body = input as Record<string, unknown>;
      const scope = resolveRunSlice(body, actor);
      const report_code = reportCode(body.report_code);
      const figure_key = text(body.figure_key, 500);
      const as_of = dateOnly(body.as_of);
      assertRunGuards(report_code);
      return read(deps.db, actor, true, async (ctx) => {
        const engine = deps.bindEngine(ctx.tx);
        const slice = scope.kind === 'saved'
          ? await getSavedSlice(engine, scope.saved_slice_id)
          : scope.slice;
        if (!ctx.adminRead && slice.slice.owner_person_id !== actor) {
          throw new SavedSliceNotFoundError(
            `report-engine refusal: saved_slice_id '${slice.slice.saved_slice_id}' is private to its creator (N98).`,
          );
        }
        const reader = createLiveReader(ctx.tx);
        const drilled = await reader.drilldown(directRequest(slice, report_code, as_of, actor), figure_key);
        return {
          ...drilled,
          truncated: drilled.evidence_rows ? false : drilled.members.length >= DRILL_LIMIT,
          report_code,
          figure_key,
          as_of,
          computed_at: ctx.computed_at,
          people_feed_as_of: ctx.people_feed_as_of,
        };
      });
    },

    async exportCsv(input: unknown, actor: string): Promise<string> {
      if (input === null || typeof input !== 'object' || Array.isArray(input)) refuse();
      const body = input as Record<string, unknown>;
      const scope = resolveRunSlice(body, actor);
      const report_code = reportCode(body.report_code);
      const as_of = dateOnly(body.as_of);
      assertRunGuards(report_code);
      return read(deps.db, actor, true, async (ctx) => {
        const reader = createLiveReader(ctx.tx);
        const result = scope.kind === 'saved'
          ? ctx.adminRead
            ? await reader.run(directRequest(await getSavedSlice(deps.bindEngine(ctx.tx), scope.saved_slice_id), report_code, as_of, actor))
            : await runSavedSlice(
                { db: deps.bindEngine(ctx.tx), reader },
                { saved_slice_id: scope.saved_slice_id, report_code, requested_by_person_id: actor, as_of },
              )
          : await reader.run(directRequest(scope.slice, report_code, as_of, actor));
        return renderReportCsv(result);
      });
    },
  };
}

export type ReportPortal = ReturnType<typeof createReportPortal>;

function serializeSlice(row: SavedSliceRow) {
  return { ...row, created_at: row.created_at.toISOString() };
}

function serializeResult(result: ReportResult, ctx: Context) {
  return {
    report_code: result.report_code,
    as_of: result.as_of,
    slice: { slice: serializeSlice(result.slice.slice), dimensions: result.slice.dimensions },
    figures: result.figures.map((figure) => ({
      key: figure.key,
      count: figure.count ?? null,
      metric: figure.metric ?? null,
      amount_paise: figure.amount_paise !== undefined && figure.currency ? figure.amount_paise.toString() : null,
      currency: figure.currency ?? null,
      computed_at: figure.computed_at.toISOString(),
      evidence_refs: figure.evidence_refs,
    })),
    omissions: result.omissions,
    evidence_rows: result.evidence_rows ?? [],
    computed_at: ctx.computed_at,
    people_feed_as_of: ctx.people_feed_as_of,
  };
}
