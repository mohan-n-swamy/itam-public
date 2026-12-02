// hrms-sync: the R6 own-sync ingest pipeline — full-snapshot pull, shape
// assertion, count breakers, diff, and the write-out into ITAM's people schema.
//
// Sources:
//   specs/001-itam-phase1/components/C4.md § CODE (syncPeopleFeed contract, exact
//     breaker constants, the two permitted calls, refusals)
//   specs/001-itam-phase1/components/C4a.md (the applied schema this writes into)
//   specs/001-itam-phase1/design/services/identity-and-routing.md § 1.2 (the R6
//     reversal — ITAM runs its own sync — and the reference-implementation
//     obligation), § 1.3 (ingest-boundary renames), § 1.7 (every failure mode this
//     pipeline must reproduce: shape drift, count breakers, absence-exit,
//     rejoin void, dead-job detection, duplicate/overlap, id reissue)
//   specs/001-itam-phase1/prd.md (raw employee_status vocabulary: Active/Inactive/
//     Pending; 21-field, 6,082-row baseline)
//   specs/001-itam-phase1/ENGINEERING-GOTCHAS.md §§ 1.3, 1.4, 6.4, 7.1, 7.3, 7.4
//
// syncPeopleFeed is a thin RegisteredJob built on src/shared/job-runner.ts, which
// already owns the advisory lock, the one-transaction-per-run boundary, per-item
// isolation for independent jobs, and deadman registration (gotcha 7.4). Snapshot
// processing opts into abort-on-error so all employee/event/audit writes commit
// together. This module does
// not reimplement any of those.
//
// The diff/plan step (`planSyncActions`) is a pure function, independent of any I/O,
// deliberately factored out so the diff rules are testable without a DB fake.

import { randomUUID } from 'node:crypto';
import { runRegisteredJob, type DeadmanRegistry, type JobItemResult, type JobRunnerDb } from '../shared/job-runner.js';
import { pii, type AuditDelta } from './audit-log.js';
import type { PersonStatus } from './people-read.js';

export class hrmsShapeError extends Error {}
export class BreakerTrippedError extends Error {}

/** C4.md CODE, verbatim. */
export const BREAKER_DROP_RATIO = 0.9;
export const BREAKER_JUMP_RATIO = 1.5;

/** identity-and-routing.md § 1.3: "only at absent_syncs >= 2 is a genuine leaver
 * emitted" (hrms_sync.py:54, LEAVER_DEBOUNCE_SYNCS = 2). */
export const LEAVER_DEBOUNCE_SYNCS = 2;
/** Mohan, 2026-10-25: a row that fails row-level validation (e.g. a Pending hire with
 * no employee_id) is quarantined instead of aborting the snapshot. Above this share of
 * the feed the snapshot is treated as broken and aborts as before, so a bad pull can
 * never mass-deactivate people. */
export const QUARANTINE_MAX_RATIO = 0.05;

/** One quarantined feed row. `company_email` and `hrms_employee_id` are PII: they
 * are kept only in the root-only quarantine state file, never logged. */
export type QuarantinedRow = Readonly<{
  row_index: number;
  reason: string;
  employee_status: string | null;
  company_email: string | null;
  hrms_employee_id: string | null;
}>;

/** C4.md CODE: "Upstream calls: GET /oauth/v2token, POST /masterapi/employee. No
 * per-employee lookup. No live hrms call from a request path." The real HTTP
 * client, its auth (hrms_CLIENT_ID/SECRET/BASE_URL/DATASET_KEY, reused from
 * voc-control-tower per R16), and the endpoint host are NEEDS_LIVE_WIRE — this
 * interface is the only production surface; there is no live implementation here. */
export type hrmsRawEmployee = Readonly<Record<string, unknown>>;

export type hrmsFeedFetcher = Readonly<{
  fetchEmployeeMasterSnapshot(): Promise<readonly hrmsRawEmployee[]>;
}>;

/** A fetcher that names the NEEDS_LIVE_WIRE explicitly rather than faking a
 * response. Never wire this into a request path (C4.md STOP: "Refuse to answer
 * people questions from a live hrms call in a request path"); it exists so a
 * caller has a concrete seam to inject before the credentials are live. ITAM owns
 * this connector independently; it does not read from or depend on VoC. */
export function needsLiveWirehrmsFeedFetcher(): hrmsFeedFetcher {
  return {
    async fetchEmployeeMasterSnapshot(): Promise<readonly hrmsRawEmployee[]> {
      throw new Error(
        'NEEDS_LIVE_WIRE: hrms OAuth token mint (GET /oauth/v2token) and employee master ' +
          'pull (POST /masterapi/employee) — ITAM-owned connector, credentials referenced ' +
          'by name only (hrms_CLIENT_ID, hrms_CLIENT_SECRET, hrms_BASE_URL, ' +
          'hrms_DATASET_KEY). See identity-and-routing.md § 1.2.',
      );
    },
  };
}

/** identity-and-routing.md § 1.3: the two decided ingest-boundary renames. Every
 * other raw→normalized field mapping is NEEDS_LIVE_WIRE — no source states the raw
 * spelling of any other field, only that "21 expected fields" exist. Callers must
 * supply the rest via `rawFieldNameFor`; there is no assumed identity mapping. */
export const DECIDED_RAW_FIELD_RENAMES: Readonly<Record<string, string>> = {
  company_email: 'company_email_id',
  sub_function: 'sub-function',
};

export type NormalizedEmployeeField =
  | 'first_name'
  | 'last_name'
  | 'company_email'
  | 'employee_status'
  | 'date_of_joining'
  | 'date_of_exit'
  | 'departments_hierarchy'
  | 'sub_function'
  | 'designation'
  | 'office_city'
  | 'office_state'
  | 'manager_hrms_id'
  | 'l2_manager_employee_id'
  | 'hod_employee_id'
  | 'hrms_employee_id';

export type NormalizedEmployeeRow = Readonly<{
  person_id: string;
  hrms_employee_id: string;
  first_name: string;
  last_name: string | null;
  company_email: string | null;
  status: PersonStatus;
  employee_status: string;
  date_of_joining: string | null;
  date_of_exit: string | null;
  departments_hierarchy: string | null;
  sub_function: string | null;
  designation: string | null;
  office_city: string | null;
  office_state: string | null;
  manager_hrms_id: string | null;
  l2_manager_employee_id: string | null;
  hod_employee_id: string | null;
}>;

function readRawField(raw: hrmsRawEmployee, normalized: NormalizedEmployeeField, rawFieldNameFor: Readonly<Partial<Record<NormalizedEmployeeField, string>>>): unknown {
  const rawKey = rawFieldNameFor[normalized] ?? DECIDED_RAW_FIELD_RENAMES[normalized];
  if (!rawKey) {
    throw new Error(
      `NEEDS_LIVE_WIRE: raw hrms field name for '${normalized}' is not decided by any source; ` +
        'supply it via rawFieldNameFor before syncing (identity-and-routing.md § 1.3).',
    );
  }
  return raw[rawKey];
}

function readOptionalString(raw: hrmsRawEmployee, normalized: NormalizedEmployeeField, rawFieldNameFor: Readonly<Partial<Record<NormalizedEmployeeField, string>>>): string | null {
  const value = readRawField(raw, normalized, rawFieldNameFor);
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new hrmsShapeError(`hrms feed row invalid optional field '${normalized}'; expected string or null`);
  }
  return value;
}

function readOptionalDate(raw: hrmsRawEmployee, normalized: 'date_of_joining' | 'date_of_exit', rawFieldNameFor: NormalizeDeps['rawFieldNameFor']): string | null {
  const value = readOptionalString(raw, normalized, rawFieldNameFor);
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new hrmsShapeError(`hrms feed row invalid date field '${normalized}'; expected YYYY-MM-DD`);
  }
  const instant = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== value || value.startsWith('0000-')) {
    throw new hrmsShapeError(`hrms feed row invalid calendar date in '${normalized}'`);
  }
  return value;
}

function readRequiredString(raw: hrmsRawEmployee, normalized: NormalizedEmployeeField, rawFieldNameFor: Readonly<Partial<Record<NormalizedEmployeeField, string>>>): string {
  const value = readRawField(raw, normalized, rawFieldNameFor);
  if (typeof value !== 'string' || value.length === 0) {
    throw new hrmsShapeError(`hrms feed row missing required field '${normalized}'`);
  }
  return value;
}

/** prd.md § hrms Employee Master API: "6,082 rows covering Active, Inactive and
 * Pending" — the only raw employee_status vocabulary any source states.
 * identity-and-routing.md § 1.3 closes people_employee.status to exactly
 * active/pending/missing/exited, with `missing` owned entirely by ITAM's own
 * absence-debounce path (never a raw hrms value). The three raw values map
 * onto the three remaining enum members in the only reading consistent with both
 * sources. Any other raw value is a shape violation, not a silent default. */
export function maphrmsEmployeeStatus(raw_employee_status: string): PersonStatus {
  switch (raw_employee_status) {
    case 'Active':
      return 'active';
    case 'Pending':
      return 'pending';
    case 'Inactive':
      return 'exited';
    default:
      throw new hrmsShapeError(`unrecognised hrms employee_status '${raw_employee_status}'; expected Active, Pending or Inactive`);
  }
}

export type NormalizeDeps = Readonly<{
  rawFieldNameFor: Readonly<Partial<Record<NormalizedEmployeeField, string>>>;
  /** person_id is ITAM's own internal id, deliberately decoupled from
   * hrms_employee_id (gotcha 1.4 — "nothing else in the schema stores a raw
   * external id"; identity-and-routing.md § 1.3). No source names a generation
   * scheme; every id column in the applied schema that is not a natural key is
   * UUID-typed (movement_event.event_id, C4a.md), so UUID is the house convention
   * this follows rather than inventing one. Overridable for deterministic tests. */
  generatePersonId?: () => string;
}>;

/** Normalizes one raw hrms row to ITAM's people_employee shape. Throws
 * hrmsShapeError on a missing required field or an unrecognised status —
 * callers run this only after `asserthrmsShape` has passed on the whole page,
 * per C4.md CODE ("Shape assertion on all 21 expected fields" before diffing). */
export function normalizeRawEmployee(raw: hrmsRawEmployee, deps: NormalizeDeps, existingPersonId: string | undefined): NormalizedEmployeeRow {
  const { rawFieldNameFor } = deps;
  const generatePersonId = deps.generatePersonId ?? randomUUID;
  const employee_status = readRequiredString(raw, 'employee_status', rawFieldNameFor);

  return {
    person_id: existingPersonId ?? generatePersonId(),
    hrms_employee_id: readRequiredString(raw, 'hrms_employee_id', rawFieldNameFor),
    first_name: readRequiredString(raw, 'first_name', rawFieldNameFor),
    last_name: readOptionalString(raw, 'last_name', rawFieldNameFor),
    company_email: readOptionalString(raw, 'company_email', rawFieldNameFor), // nullable, § 1.3
    status: maphrmsEmployeeStatus(employee_status),
    employee_status,
    date_of_joining: readOptionalDate(raw, 'date_of_joining', rawFieldNameFor),
    date_of_exit: readOptionalDate(raw, 'date_of_exit', rawFieldNameFor),
    departments_hierarchy: readOptionalString(raw, 'departments_hierarchy', rawFieldNameFor),
    sub_function: readOptionalString(raw, 'sub_function', rawFieldNameFor),
    designation: readOptionalString(raw, 'designation', rawFieldNameFor),
    office_city: readOptionalString(raw, 'office_city', rawFieldNameFor),
    office_state: readOptionalString(raw, 'office_state', rawFieldNameFor),
    manager_hrms_id: readOptionalString(raw, 'manager_hrms_id', rawFieldNameFor),
    l2_manager_employee_id: readOptionalString(raw, 'l2_manager_employee_id', rawFieldNameFor),
    hod_employee_id: readOptionalString(raw, 'hod_employee_id', rawFieldNameFor),
  };
}

/**
 * Shape assertion — C4.md CODE step 1, "throws hrmsShapeError", must run and
 * abort "before diffing", nothing written. Checked against the raw page as
 * delivered, before any per-row normalization.
 */
export function asserthrmsShape(rawRows: readonly hrmsRawEmployee[], expectedRawFields: readonly string[]): void {
  if (expectedRawFields.length === 0) {
    throw new Error(
      'NEEDS_LIVE_WIRE: expectedRawFields (the 21-field hrms shape) must be supplied — no ' +
        'source enumerates the literal field list, only its count (C4.md CODE, prd.md).',
    );
  }
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    throw new hrmsShapeError('hrms employee snapshot must be a non-empty array');
  }
  for (const row of rawRows) {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      throw new hrmsShapeError('hrms employee snapshot row must be an object');
    }
    for (const field of expectedRawFields) {
      if (!(field in row)) {
        throw new hrmsShapeError(`hrms feed row missing expected field '${field}'`);
      }
    }
  }
}

export type SnapshotCounts = Readonly<{ active_count: number; total_count: number }>;

/**
 * Count breakers — C4.md CODE step 2, "throws BreakerTrippedError", must trip
 * "before any write". identity-and-routing.md § 1.7 is explicit these "bound only
 * large drops" — a bootstrap run with no previous snapshot (`total_count === 0`) has
 * no baseline to compare against and is not tripped; that is the only carve-out.
 */
export function assertCountBreakers(previous: SnapshotCounts, incoming: SnapshotCounts): void {
  if (previous.total_count === 0) {
    return;
  }
  if (incoming.active_count < previous.active_count * BREAKER_DROP_RATIO) {
    throw new BreakerTrippedError(
      `BREAKER_DROP_RATIO tripped: incoming actives ${incoming.active_count} < ${BREAKER_DROP_RATIO} * previous actives ${previous.active_count}`,
    );
  }
  if (incoming.total_count > previous.total_count * BREAKER_JUMP_RATIO) {
    throw new BreakerTrippedError(
      `BREAKER_JUMP_RATIO tripped: incoming total ${incoming.total_count} > ${BREAKER_JUMP_RATIO} * previous total ${previous.total_count}`,
    );
  }
}

/** The prior snapshot's per-person state, as far as this pipeline's diff needs it. */
type EmployeeSnapshotFields = Readonly<Partial<Omit<NormalizedEmployeeRow, 'employee_status'>> & {
  employee_status?: string | null;
  absent_syncs?: number;
}>;

export type PreviousEmployeeSnapshotRow = EmployeeSnapshotFields & Readonly<{
  person_id: string;
  status: PersonStatus;
  absent_syncs: number;
  date_of_exit?: string | null;
}>;

/** An upstream key is not sufficient evidence to reactivate an old holder.
 * Equality corroborates an already-resolved identity; it never finds a person. */
function assertRejoinIdentity(previous: PreviousEmployeeSnapshotRow, incoming: NormalizedEmployeeRow): void {
  if (!previous.date_of_joining || previous.date_of_joining !== incoming.date_of_joining ||
      typeof previous.first_name !== 'string' || !previous.first_name.trim() ||
      previous.first_name !== incoming.first_name ||
      previous.last_name === undefined || previous.last_name !== incoming.last_name ||
      previous.company_email === undefined || previous.company_email !== incoming.company_email) {
    throw new hrmsShapeError('hrms rejoin identity changed or lacks corroboration; explicit review required');
  }
}

const EMPLOYEE_AUDIT_FIELDS = [
  'person_id', 'hrms_employee_id', 'first_name', 'last_name', 'company_email',
  'status', 'employee_status', 'absent_syncs', 'date_of_joining', 'date_of_exit',
  'departments_hierarchy', 'sub_function', 'designation', 'office_city', 'office_state',
  'manager_hrms_id', 'l2_manager_employee_id', 'hod_employee_id',
] as const;
const EMPLOYEE_AUDIT_PII = new Set<string>([
  'hrms_employee_id', 'first_name', 'last_name', 'company_email',
  'manager_hrms_id', 'l2_manager_employee_id', 'hod_employee_id',
]);

/** Full normalized image, through the house PII wrapper and delta allowlist.
 * Vendor-only fields (DOB, personal contacts, credentials) never enter this image. */
function employeeAuditImage(row: EmployeeSnapshotFields): AuditDelta {
  const image: Record<string, AuditDelta[string]> = {};
  for (const field of EMPLOYEE_AUDIT_FIELDS) {
    const value = row[field];
    if (value !== undefined) image[field] = EMPLOYEE_AUDIT_PII.has(field) && typeof value === 'string' ? pii(value) : value;
  }
  return image;
}

export type PlannedAction =
  | Readonly<{ kind: 'upsert_employee'; person_id: string; employee: NormalizedEmployeeRow }>
  | Readonly<{ kind: 'joiner_event'; person_id: string; rejoin: boolean }>
  | Readonly<{ kind: 'leaver_event'; person_id: string; source: 'hrms'; date_of_exit: string }>
  | Readonly<{ kind: 'dept_change_event'; person_id: string; from: string | null; to: string | null }>
  | Readonly<{ kind: 'mark_missing'; person_id: string; absent_syncs: number }>
  | Readonly<{ kind: 'absence_leaver_event'; person_id: string; absent_syncs: number }>;

/**
 * The pure diff/plan step. C4.md CODE "Diff rules":
 *  - Rows absent from a pull set status = 'missing' and increment absent_syncs.
 *  - Only absent_syncs >= 2 emits a leaver event with payload.source = 'absence'
 *    and no date_of_exit.
 *  - A rejoin voids unacked leaver rows and emits a joiner row with
 *    payload.rejoin = true. (The "voiding" itself is consumeLeaverSignal's job —
 *    see people-read.ts's cancel-on-rejoin path; this function only emits the
 *    joiner event that triggers it.)
 *  - A person present in the pull with status = 'exited' (raw Inactive) and a
 *    date_of_exit is a hrms-sourced leaver (identity-and-routing.md § 1.3 Q3:
 *    payload carries date_of_exit "on a hrms-sourced leaver").
 *  - prd.md R4: a stored departments_hierarchy that differs from the incoming one
 *    emits dept_change {from, to}, whatever the person's status, because the upsert
 *    overwrites the stored value in the same transaction. A previous row that does
 *    not carry the column (undefined) proves no change and emits nothing. Baseline
 *    emits none. Replay-safe per person and snapshot without a key: upsert and event
 *    commit together under the sync lock, so a repeated snapshot diffs equal.
 *
 * No I/O — takes and returns plain data, independently testable of any DB fake.
 */
export function planSyncActions(previousRows: readonly PreviousEmployeeSnapshotRow[], incomingRows: readonly NormalizedEmployeeRow[], baseline = false,
  absenceProtected: Readonly<{ all: boolean; personIds: ReadonlySet<string> }> = { all: false, personIds: new Set() }): readonly PlannedAction[] {
  // Mohan, 2026-09-05: initial load establishes a baseline without historical
  // joiner/leaver events. Explicit and empty-only; never infer this on reruns.
  if (baseline) {
    if (previousRows.length !== 0) throw new Error('hrms baseline requires an empty employee snapshot');
    return incomingRows.map((employee) => ({ kind: 'upsert_employee', person_id: employee.person_id, employee }));
  }
  const previousById = new Map(previousRows.map((row) => [row.person_id, row]));
  const incomingIds = new Set(incomingRows.map((row) => row.person_id));
  const actions: PlannedAction[] = [];

  for (const employee of incomingRows) {
    const previous = previousById.get(employee.person_id);
    if (previous && (previous.status === 'missing' || previous.status === 'exited') && employee.status !== 'exited') {
      assertRejoinIdentity(previous, employee);
    }
    actions.push({ kind: 'upsert_employee', person_id: employee.person_id, employee });

    if (!previous && employee.status !== 'exited') {
      actions.push({ kind: 'joiner_event', person_id: employee.person_id, rejoin: false });
    } else if (previous && employee.status !== 'exited' && (previous.status === 'missing' || previous.status === 'exited')) {
      // Reappeared after being missing or exited: a rejoin.
      actions.push({ kind: 'joiner_event', person_id: employee.person_id, rejoin: true });
    }

    if (employee.status === 'exited' && employee.date_of_exit &&
        (!previous || previous.status !== 'exited' || previous.date_of_exit === null || previous.absent_syncs >= LEAVER_DEBOUNCE_SYNCS)) {
      actions.push({ kind: 'leaver_event', person_id: employee.person_id, source: 'hrms', date_of_exit: employee.date_of_exit });
    }

    if (previous && previous.departments_hierarchy !== undefined && previous.departments_hierarchy !== employee.departments_hierarchy) {
      actions.push({ kind: 'dept_change_event', person_id: employee.person_id, from: previous.departments_hierarchy, to: employee.departments_hierarchy });
    }
  }

  for (const previous of previousRows) {
    if (incomingIds.has(previous.person_id) || previous.status === 'exited') {
      continue;
    }
    // A person who may be one of this pull's quarantined rows is not absent: their row
    // arrived but could not be read. Leave them untouched rather than count an absence.
    if (absenceProtected.all || absenceProtected.personIds.has(previous.person_id)) {
      continue;
    }
    const nextAbsentSyncs = previous.absent_syncs + 1;
    if (nextAbsentSyncs >= LEAVER_DEBOUNCE_SYNCS) {
      actions.push({ kind: 'absence_leaver_event', person_id: previous.person_id, absent_syncs: nextAbsentSyncs });
    } else {
      actions.push({ kind: 'mark_missing', person_id: previous.person_id, absent_syncs: nextAbsentSyncs });
    }
  }

  return actions;
}

export type MovementEventInsert = Readonly<{
  event_id: string;
  person_id: string;
  event_type: 'joiner' | 'leaver' | 'dept_change';
  payload: Readonly<Record<string, unknown>>;
  detected_at: Date;
}>;

export type SyncStateUpdateInput = Readonly<{
  source: 'hrms.employee_master';
  last_synced_at: Date;
  status: 'ok' | 'error';
  error: string | null;
  /** identity-and-routing.md § 1.3: "the hrms worker never writes it ... Under
   * R6 ITAM owns its worker, so it should simply write records_synced from the
   * start." One of the deliberate, written-down divergences R6/I1 obliges. */
  records_synced: number;
}>;

/** Approved service actor for hrms sync audit rows (M02 + M18 + M19).
 * Never default an actor: callers must pass these explicit codes. */
export const hrms_SYNC_ACTOR_KIND_CODE = 20;
export const hrms_SYNC_SERVICE_IDENTITY_CODE = 10;
/** M19 truthful action — not legacy action 90 Correct. */
export const hrms_SYNC_ACTION_CODE = 100;
export const hrms_SYNC_ENTITY_TYPE_CODE = 10;
/** M19 external_identity.system_code for hrms. */
export const hrms_EXTERNAL_SYSTEM_CODE = 10;

export type AuditEventInput = Readonly<{
  action: 'hrms-sync-upsert';
  entity_type: 'people_employee';
  entity_id: string;
  delta: AuditDelta;
  actor_kind_code: typeof hrms_SYNC_ACTOR_KIND_CODE;
  service_identity_code: typeof hrms_SYNC_SERVICE_IDENTITY_CODE;
  action_code: typeof hrms_SYNC_ACTION_CODE;
  entity_type_code: typeof hrms_SYNC_ENTITY_TYPE_CODE;
}>;

/** DB surface syncPeopleFeed needs beyond the lock/transaction wrapper (which
 * src/shared/job-runner.ts already owns). Identity resolution must use the
 * hrms external_identity mapping (and people_employee only as bootstrap
 * fallback). Never infer person_id from name or email. */
export type hrmsSyncQueries = Readonly<{
  getAllPreviousRows(): Promise<readonly PreviousEmployeeSnapshotRow[]>;
  getExistingPersonId(hrms_employee_id: string): Promise<string | null>;
  upsertEmployee(row: NormalizedEmployeeRow & Readonly<{ absent_syncs: number }>): Promise<void>;
  markMissing(person_id: string, absent_syncs: number, status?: 'missing' | 'exited'): Promise<void>;
  insertMovementEvent(row: MovementEventInsert): Promise<void>;
  updateSyncState(row: SyncStateUpdateInput): Promise<void>;
  recordAuditEvent(input: AuditEventInput): Promise<void>;
}>;

export type SyncRunResult = Readonly<{
  jobName: string;
  item_count: number;
  failed_item_count: number;
  stamped_deadman: true;
  records_synced: number;
  quarantined: readonly QuarantinedRow[];
  feed_rows: number;
}>;

export type SyncPeopleFeedDeps = Readonly<{
  fetcher: hrmsFeedFetcher;
  queries: hrmsSyncQueries;
  expectedRawFields: readonly string[];
  normalize: NormalizeDeps;
  generateEventId?: () => string;
  baseline?: boolean;
}>;

export type PreparehrmsSnapshotDeps = Readonly<{
  expectedRawFields: readonly string[];
  normalize: NormalizeDeps;
  getExistingPersonId(hrms_employee_id: string): Promise<string | null>;
  baseline?: boolean;
}>;

/** Shared read-only validation and planning path for imports and dry-runs.
 * Callers supply identity reads only; this helper has no write capability. */
export async function preparehrmsSnapshot(
  rawRows: readonly hrmsRawEmployee[],
  previousRows: readonly PreviousEmployeeSnapshotRow[],
  deps: PreparehrmsSnapshotDeps,
): Promise<Readonly<{ normalizedRows: readonly NormalizedEmployeeRow[]; actions: readonly PlannedAction[]; quarantined: readonly QuarantinedRow[] }>> {
  // Step 1: shape assertion, before diffing (C4.md CODE).
  asserthrmsShape(rawRows, deps.expectedRawFields);

  // Resolve each incoming row to an existing person_id (by hrms_employee_id)
  // before normalizing, so a returning employee keeps their ITAM-internal id.
  const normalizedRows: NormalizedEmployeeRow[] = [];
  const incomingIds = new Set<string>();
  const personIds = new Set<string>();
  const quarantined: QuarantinedRow[] = [];
  const peek = (raw: hrmsRawEmployee, field: NormalizedEmployeeField): string | null => {
    const key = deps.normalize.rawFieldNameFor[field] ?? DECIDED_RAW_FIELD_RENAMES[field];
    const value = key ? raw[key] : undefined;
    return typeof value === 'string' && value.length > 0 ? value : null;
  };
  for (const [row_index, raw] of rawRows.entries()) {
    // Row-level validation: a row that cannot be read is quarantined, not fatal.
    // Identity conflicts (duplicates, two IDs on one person) still abort below.
    let hrmsId: string;
    let normalized: NormalizedEmployeeRow;
    let existingPersonId: string | null;
    try {
      hrmsId = readRequiredString(raw, 'hrms_employee_id', deps.normalize.rawFieldNameFor);
      existingPersonId = await deps.getExistingPersonId(hrmsId);
      normalized = normalizeRawEmployee(raw, deps.normalize, existingPersonId ?? undefined);
    } catch (error) {
      if (!(error instanceof hrmsShapeError)) throw error;
      quarantined.push({ row_index, reason: error.message, employee_status: peek(raw, 'employee_status'),
        company_email: peek(raw, 'company_email'), hrms_employee_id: peek(raw, 'hrms_employee_id') });
      continue;
    }
    if (incomingIds.has(hrmsId)) throw new hrmsShapeError('duplicate hrms employee ID in snapshot');
    incomingIds.add(hrmsId);
    if (existingPersonId && personIds.has(existingPersonId)) throw new hrmsShapeError('multiple hrms IDs resolve to the same person');
    if (existingPersonId) personIds.add(existingPersonId);
    normalizedRows.push(normalized);
  }
  if (quarantined.length > rawRows.length * QUARANTINE_MAX_RATIO) {
    throw new hrmsShapeError(
      `hrms quarantine guard tripped: ${quarantined.length} of ${rawRows.length} rows failed validation (max ${QUARANTINE_MAX_RATIO * 100}%); first reason: ${quarantined[0]?.reason}`,
    );
  }
  // Quarantined people must never be treated as leavers. Match by the hrms id when the
  // row still has one, else by company email, which here only PROTECTS a person from an
  // absence count; it never assigns identity or writes anything. A row with neither
  // protects everyone absent this run.
  const protectedIds = new Set<string>();
  let protectAll = false;
  for (const q of quarantined) {
    const byId = q.hrms_employee_id ? await deps.getExistingPersonId(q.hrms_employee_id) : null;
    if (byId) { protectedIds.add(byId); continue; }
    const email = q.company_email?.trim().toLowerCase();
    if (!email) { protectAll = true; continue; }
    for (const prev of previousRows) if (typeof prev.company_email === 'string' && prev.company_email.trim().toLowerCase() === email) protectedIds.add(prev.person_id);
  }

  // Step 2: count breakers, before any write (C4.md CODE).
  const previousCounts: SnapshotCounts = {
    active_count: previousRows.filter((row) => row.status === 'active').length,
    total_count: previousRows.length,
  };
  const incomingCounts: SnapshotCounts = {
    active_count: normalizedRows.filter((row) => row.status === 'active').length,
    total_count: normalizedRows.length,
  };
  assertCountBreakers(previousCounts, incomingCounts);

  // Step 3: diff.
  const actions = planSyncActions(previousRows, normalizedRows, deps.baseline, { all: protectAll, personIds: protectedIds });

  return { normalizedRows, actions, quarantined };
}

/**
 * syncPeopleFeed(): SyncRunResult — C4.md CODE.
 *
 * Wraps src/shared/job-runner.ts's `runRegisteredJob` so the advisory lock, the
 * one-transaction-per-run boundary and deadman registration are the house
 * implementation. Snapshot writes opt into fail-fast processing: any failed
 * employee, event, audit or sync-state write rolls back the full run. Shape assertion and count breakers both run, and both refuse, before
 * any `JobItemResult` is even constructed — nothing is queued to write once either
 * has tripped.
 */
export async function syncPeopleFeed(lockDb: JobRunnerDb, deadman: DeadmanRegistry, deps: SyncPeopleFeedDeps, now: Date = new Date()): Promise<SyncRunResult> {
  const generateEventId = deps.generateEventId ?? randomUUID;
  let recordsSynced = 0;
  let quarantinedRows: readonly QuarantinedRow[] = [];
  let feedRows = 0;
  let previousById = new Map<string, PreviousEmployeeSnapshotRow>();
  const auditSnapshot = (person_id: string, after: EmployeeSnapshotFields) => deps.queries.recordAuditEvent({
    action: 'hrms-sync-upsert', entity_type: 'people_employee', entity_id: person_id,
    delta: {
      ...(previousById.has(person_id) ? { before: employeeAuditImage(previousById.get(person_id)!) } : {}),
      after: employeeAuditImage(after),
    },
    actor_kind_code: hrms_SYNC_ACTOR_KIND_CODE,
    service_identity_code: hrms_SYNC_SERVICE_IDENTITY_CODE,
    action_code: hrms_SYNC_ACTION_CODE,
    entity_type_code: hrms_SYNC_ENTITY_TYPE_CODE,
  });

  const jobResult = await runRegisteredJob(
    lockDb,
    deadman,
    {
      jobName: 'hrms-sync',
      failureMode: 'abort',
      deadmanStampPath: '/root/state/hrms-sync-last-ok',
      run: async (): Promise<readonly JobItemResult[]> => {
        const rawRows = await deps.fetcher.fetchEmployeeMasterSnapshot();

        const previousRows = await deps.queries.getAllPreviousRows();
        previousById = new Map(previousRows.map((row) => [row.person_id, row]));
        feedRows = rawRows.length;
        const { normalizedRows, actions, quarantined } = await preparehrmsSnapshot(rawRows, previousRows, {
          baseline: deps.baseline,
          expectedRawFields: deps.expectedRawFields,
          normalize: deps.normalize,
          getExistingPersonId: (id) => deps.queries.getExistingPersonId(id),
        });

        recordsSynced = normalizedRows.length;
        quarantinedRows = quarantined;

        return actions.map((action, index): JobItemResult => {
          const itemKey = `${action.kind}:${action.person_id}:${index}`;
          return {
            itemKey,
            run: async (): Promise<void> => {
              switch (action.kind) {
                case 'upsert_employee':
                  await deps.queries.upsertEmployee({ ...action.employee, absent_syncs: 0 });
                  await auditSnapshot(action.person_id, { ...action.employee, absent_syncs: 0 });
                  return;
                case 'joiner_event':
                  await deps.queries.insertMovementEvent({
                    event_id: generateEventId(),
                    person_id: action.person_id,
                    event_type: 'joiner',
                    payload: action.rejoin ? { rejoin: true } : {},
                    detected_at: now,
                  });
                  return;
                case 'leaver_event':
                  await deps.queries.insertMovementEvent({
                    event_id: generateEventId(),
                    person_id: action.person_id,
                    event_type: 'leaver',
                    payload: { source: action.source, date_of_exit: action.date_of_exit },
                    detected_at: now,
                  });
                  return;
                case 'dept_change_event':
                  await deps.queries.insertMovementEvent({
                    event_id: generateEventId(),
                    person_id: action.person_id,
                    event_type: 'dept_change',
                    // hrms supplies no effective date. detected_at is the instant this
                    // sync first saw the new value; no effective date is written or implied.
                    payload: { from: action.from, to: action.to, date_basis: 'detected_at' },
                    detected_at: now,
                  });
                  return;
                case 'mark_missing':
                  await deps.queries.markMissing(action.person_id, action.absent_syncs);
                  await auditSnapshot(action.person_id, { ...previousById.get(action.person_id), status: 'missing', absent_syncs: action.absent_syncs });
                  return;
                case 'absence_leaver_event':
                  await deps.queries.markMissing(action.person_id, action.absent_syncs, 'exited');
                  await auditSnapshot(action.person_id, { ...previousById.get(action.person_id), status: 'exited', absent_syncs: action.absent_syncs });
                  await deps.queries.insertMovementEvent({
                    event_id: generateEventId(),
                    person_id: action.person_id,
                    event_type: 'leaver',
                    // identity-and-routing.md § 1.3: "an absence leaver carries no
                    // date_of_exit" — both facts (source and the missing key) load-bearing.
                    payload: { source: 'absence' },
                    detected_at: now,
                  });
                  return;
              }
            },
          };
        }).concat([{
          itemKey: 'sync-state',
          run: async () => deps.queries.updateSyncState({
            source: 'hrms.employee_master', last_synced_at: now, status: 'ok',
            error: null, records_synced: recordsSynced,
          }),
        }]);
      },
    },
    now,
  );

  return { ...jobResult, records_synced: recordsSynced, quarantined: quarantinedRows, feed_rows: feedRows };
}
