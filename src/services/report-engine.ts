// report-engine (C22/C31a service cut) — saved slices plus read-only report
// query assembly. It owns no entity attribute and writes no reported fact:
// only a user's saved view question.
//
// Sources:
//   specs/001-itam-phase1/design/services/report-engine.md §§ 1.1-1.9 —
//     owns saved slices only; reads everything; no invented figures, no
//     unsliced/undated/undrilled numbers, no blended money, no fleet total.
//   specs/001-itam-phase1/lld-services.md § report-engine — saved slices are
//     the one owned fact; runReport reads upstream services and throws
//     omission-shaped refusals for non-computable figures.
//   specs/001-itam-phase1/components/C31.md — saved-slice schema partition,
//     N97/N98/N99 markers, private-by-default slices, no report store.
//   migrations/M09-satellites.up.sql — applied saved_slice and
//     saved_slice_dimension table shapes mirrored below column-for-column.
//   specs/001-itam-phase1/CAPABILITIES-SECURITY-SYSADMIN.md § Claimed nowhere
//     and ACTOR-LEADERSHIP's S7 rule — no verified fleet count exists to print.

// ---------------------------------------------------------------------------
// Applied row shapes — mirrored exactly from M09's itam.saved_slice and
// itam.saved_slice_dimension. No version/share/retention/result column exists.
// Append-only versions are represented by inserting a new saved_slice_id for a
// changed definition; re-running any id recomputes, never replays a figure.
// ---------------------------------------------------------------------------

export type SavedSliceRow = Readonly<{
  saved_slice_id: string;
  owner_person_id: string;
  name: string;
  created_at: Date;
}>;

export type SavedSliceDimension =
  | 'city'
  | 'location'
  | 'department'
  | 'cost_centre'
  | 'asset_class'
  | 'model_sku'
  | 'software_product'
  | 'status'
  | 'time'
  | 'vendor';

export type SavedSliceDimensionRow = Readonly<{
  saved_slice_id: string;
  dimension: SavedSliceDimension;
  value: string;
}>;

export const SAVED_SLICE_DIMENSIONS: readonly SavedSliceDimension[] = [
  'city',
  'location',
  'department',
  'cost_centre',
  'asset_class',
  'model_sku',
  'software_product',
  'status',
  'time',
  'vendor',
];

export type SaveSliceInput = Readonly<{
  saved_slice_id: string;
  owner_person_id: string;
  name: string;
  dimensions: readonly SavedSliceDimensionRowInput[];
  created_at?: Date;
}>;

export type SavedSliceDimensionRowInput = Readonly<{
  dimension: SavedSliceDimension;
  value: string;
}>;

export type SavedSliceDefinition = Readonly<{
  slice: SavedSliceRow;
  dimensions: readonly SavedSliceDimensionRow[];
}>;

export type ReportEngineDb = Readonly<{
  transaction<T>(fn: (tx: ReportEngineDb) => Promise<T>): Promise<T>;
  insertSavedSlice(row: SavedSliceRow): Promise<void>;
  insertSavedSliceDimension(row: SavedSliceDimensionRow): Promise<void>;
  findSavedSlice(saved_slice_id: string): Promise<SavedSliceRow | null>;
  listSavedSliceDimensions(saved_slice_id: string): Promise<readonly SavedSliceDimensionRow[]>;
}>;

// ---------------------------------------------------------------------------
// Report request object — this is the only thing runSavedSlice assembles for
// the injected reader. It is deliberately data, not SQL.
// ---------------------------------------------------------------------------

export type ReportCode = `R${number}`;

export type ReportQueryRequest = Readonly<{
  report_code: ReportCode;
  slice: SavedSliceDefinition;
  as_of: string;
  requested_by_person_id: string;
  require_slice_and_as_at: true;
  require_drillable_evidence: true;
  prohibit_blended_money: true;
  prohibit_fleet_total: true;
}>;

export type ReportMetric = Readonly<{ value: number; unit: 'seconds' | 'percent' | 'percentage_points'; label: string }>;
export type ReportEvidenceRow = Readonly<{ id: string; kind: 'cycle' | 'request_stage' | 'audit_event' | 'licence_pool' | 'licence_seat' | 'wipe_event' | 'role_grant' | 'exception_row' | 'renewal_period' | 'work_profile' | 'ladder_verdict' | 'service_failure_event' | 'finance_budget_line' | 'finance_spend_manifest' | 'finance_spend_attribution' | 'asset_acquisition' | 'exit_recovery_device' | 'exit_recovery_seat' | 'asset_replacement_due' | 'catalog_sku_price'; fields: Readonly<Record<string, string | number | null>> }>;

export type ReportFigure = Readonly<{
  key: string;
  amount_paise?: bigint;
  currency?: string;
  count?: number;
  metric?: ReportMetric;
  computed_at: Date;
  evidence_refs: readonly string[];
}>;

export type ReportResult = Readonly<{
  report_code: ReportCode;
  as_of: string;
  slice: SavedSliceDefinition;
  figures: readonly ReportFigure[];
  evidence_rows?: readonly ReportEvidenceRow[];
  omissions: readonly OmittedFigure[];
}>;

export type OmittedFigure = Readonly<{
  marker: string;
  reason: string;
}>;

export type ReportReader = Readonly<{
  run(request: ReportQueryRequest): Promise<ReportResult>;
}>;

export class SavedSliceNotFoundError extends Error {}
export class FleetTotalRefusedError extends Error {}
export class SchemaPendingReportError extends Error {}
export class OmittedFigureError extends Error {}

/** Read-side extension for the S37 surface: the catalogue lists a user's own
 * saved slices. Kept off ReportEngineDb so existing adapters stay valid; the
 * pg implementation lives in src/db/adapters/report-adapters.ts. N98: private
 * to the creator by default-of-silence — this lists only the owner's own. */
export type SavedSliceListDb = Readonly<{
  listSavedSlicesForOwner(owner_person_id: string): Promise<readonly SavedSliceRow[]>;
}>;

export async function listSavedSlices(
  db: SavedSliceListDb,
  owner_person_id: string,
): Promise<readonly SavedSliceRow[]> {
  if (typeof owner_person_id !== 'string' || owner_person_id.trim().length === 0) {
    throw new SavedSliceNotFoundError(
      'report-engine refusal: a saved-slice list needs its explicit owner; no shared or anonymous slice listing exists (N98).',
    );
  }
  return db.listSavedSlicesForOwner(owner_person_id);
}

export type ReportRefusalKind =
  | 'write_path'
  | 'invented_figure'
  | 'unsliced_undated'
  | 'undrillable_figure'
  | 'blended_money'
  | 'pii_in_channel'
  | 'silent_digest_failure';

const REFUSAL_WORDING: Readonly<Record<ReportRefusalKind, string>> = {
  write_path: 'No write path, anywhere.',
  invented_figure: 'No invented figures, ever.',
  unsliced_undated: 'No unsliced, undated number.',
  undrillable_figure: 'No undrillable figure.',
  blended_money: 'No blended money.',
  pii_in_channel: 'No PII in channels.',
  silent_digest_failure: 'No silent failure.',
};

export function assertReportRefusal(kind: ReportRefusalKind): never {
  throw new OmittedFigureError(`report-engine refusal: ${REFUSAL_WORDING[kind]}`);
}

export function assertNoFleetTotal(report_code: ReportCode): void {
  if (report_code === 'R1') {
    throw new FleetTotalRefusedError(
      'report-engine refusal: the verified fleet count is Claimed nowhere — no number exists to publish. Until the S25/S21 reconciliation drive produces a scan-evidenced count, no fleet total is printed by any surface.',
    );
  }
}

/** R30's approver leg and digest compute/render ownership are still marker
 * wires (N99/N97); unsupported report grains must stop here rather than mint
 * table names, joins or result shapes the LLD never specified. */
export function assertReportGrainSpecified(report_code: ReportCode): void {
  if (report_code === 'R30') {
    throw new SchemaPendingReportError(
      'SCHEMA-PENDING / NEEDS_LIVE_WIRE N99: R30 approver grain has no source. approval-router stores no approver identities; department and type legs may ship, but the approver leg is a stated omission, never a guessed join.',
    );
  }
  // R14 is read live by report-finance-readers: the replacement wave only, the joiner wave a named omission, no blended total and no report table.
}

export function needsLiveWireDigestRenderer(): never {
  throw new SchemaPendingReportError(
    'SCHEMA-PENDING / NEEDS_LIVE_WIRE N97: digest compute/render split is undecided; notification owns cadence, audience and delivery, while report-engine may own content only after the split is assigned.',
  );
}

export async function saveSlice(db: ReportEngineDb, input: SaveSliceInput): Promise<SavedSliceDefinition> {
  const created_at = input.created_at ?? new Date();
  const slice: SavedSliceRow = {
    saved_slice_id: input.saved_slice_id,
    owner_person_id: input.owner_person_id,
    name: input.name,
    created_at,
  };
  const dimensions = input.dimensions.map(
    (dimension: SavedSliceDimensionRowInput): SavedSliceDimensionRow => ({
      saved_slice_id: input.saved_slice_id,
      dimension: dimension.dimension,
      value: dimension.value,
    }),
  );

  await db.transaction(async (tx: ReportEngineDb): Promise<void> => {
    await tx.insertSavedSlice(slice);
    for (const dimension of dimensions) {
      await tx.insertSavedSliceDimension(dimension);
    }
  });
  return { slice, dimensions };
}

export async function getSavedSlice(db: ReportEngineDb, saved_slice_id: string): Promise<SavedSliceDefinition> {
  const slice = await db.findSavedSlice(saved_slice_id);
  if (!slice) {
    throw new SavedSliceNotFoundError(
      `report-engine refusal: saved_slice_id '${saved_slice_id}' does not exist. A saved slice stores a question, never a cached report result.`,
    );
  }
  const dimensions = await db.listSavedSliceDimensions(saved_slice_id);
  return { slice, dimensions };
}

export async function runSavedSlice(
  deps: Readonly<{ db: ReportEngineDb; reader: ReportReader;
    /** Server-bound live employment/feed/role70 check; never supplied by request input. */
    canReadOrganizationSlices?: (personId: string) => Promise<boolean>;
  }>,
  input: Readonly<{ saved_slice_id: string; report_code: ReportCode; requested_by_person_id: string; as_of: string }>,
): Promise<ReportResult> {
  assertDateOnly(input.as_of);
  assertNoFleetTotal(input.report_code);
  assertReportGrainSpecified(input.report_code);

  const slice = await getSavedSlice(deps.db, input.saved_slice_id);
  if (slice.slice.owner_person_id !== input.requested_by_person_id &&
      !(await deps.canReadOrganizationSlices?.(input.requested_by_person_id))) {
    throw new SavedSliceNotFoundError(
      `report-engine refusal: saved_slice_id '${input.saved_slice_id}' is private to its creator by default-of-silence (N98); no source grants sharing.`,
    );
  }

  return deps.reader.run({
    report_code: input.report_code,
    slice,
    as_of: input.as_of,
    requested_by_person_id: input.requested_by_person_id,
    require_slice_and_as_at: true,
    require_drillable_evidence: true,
    prohibit_blended_money: true,
    prohibit_fleet_total: true,
  });
}

function assertDateOnly(as_of: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(as_of)) {
    throw new OmittedFigureError('report-engine refusal: as_of must be a calendar date (YYYY-MM-DD), not an instant.');
  }
}
