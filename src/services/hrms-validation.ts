import type { Queryable } from '../db/pool.js';
import { hrmsShapeError, preparehrmsSnapshot, type hrmsRawEmployee,
  type NormalizedEmployeeField, type PreviousEmployeeSnapshotRow } from './hrms-sync.js';

/** Observed through ITAM's own connector, 2026-09-05. No values retained. */
export const hrms_RAW_FIELDS = [
  'company_email_id', 'date_of_birth', 'date_of_exit', 'date_of_joining',
  'departments_hierarchy', 'designation', 'direct_manager_employee_id',
  'direct_manager_name', 'employee_id', 'employee_status', 'first_name',
  'hod_email_id', 'hod_employee_id', 'l2_manager', 'l2_manager_employee_id',
  'last_name', 'office_city', 'office_state', 'personal_email_id',
  'primary_mobile_number', 'sub-function',
] as const;

export const hrms_RAW_MAPPING: Readonly<Record<NormalizedEmployeeField, string>> = {
  first_name: 'first_name', last_name: 'last_name', company_email: 'company_email_id',
  employee_status: 'employee_status', date_of_joining: 'date_of_joining', date_of_exit: 'date_of_exit',
  departments_hierarchy: 'departments_hierarchy', sub_function: 'sub-function', designation: 'designation',
  office_city: 'office_city', office_state: 'office_state', manager_hrms_id: 'direct_manager_employee_id',
  l2_manager_employee_id: 'l2_manager_employee_id', hod_employee_id: 'hod_employee_id', hrms_employee_id: 'employee_id',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Vendor dates are dd-Mmm-yyyy, not locale-dependent Date.parse input.
 * Calendar validity is checked by the common snapshot normalizer. */
function date(value: unknown): unknown {
  if (value === null || value === '') return value;
  if (typeof value !== 'string') throw new hrmsShapeError('hrms date must be a string or null');
  const match = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})$/.exec(value);
  if (!match) throw new hrmsShapeError('hrms date must use dd-Mmm-yyyy');
  const month = MONTHS.indexOf(match[2]!);
  if (month < 0) throw new hrmsShapeError('hrms date has an unknown month');
  return `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[1]}`;
}

export function converthrmsDates(rows: readonly hrmsRawEmployee[]): readonly hrmsRawEmployee[] {
  return rows.map((row) => ({ ...row, date_of_joining: date(row.date_of_joining), date_of_exit: date(row.date_of_exit) }));
}

/** Must be invoked in a READ ONLY transaction. Only a SELECT surface is used.
 * Output contains counts, never employee IDs, dates, names or email addresses. */
export async function validatehrmsSnapshot(db: Queryable, rawRows: readonly hrmsRawEmployee[], baseline = false) {
  const result = await db.query(
    'SELECT person_id, hrms_employee_id, status, absent_syncs, date_of_exit::text AS date_of_exit, ' +
      'first_name, last_name, company_email, employee_status, date_of_joining::text AS date_of_joining, ' +
      'departments_hierarchy, sub_function, designation, office_city, office_state, manager_hrms_id, l2_manager_employee_id, hod_employee_id FROM people_employee',
  );
  const previous = result.rows as (PreviousEmployeeSnapshotRow & { hrms_employee_id: string })[];
  const identities = new Map<string, string>();
  for (const row of previous) {
    if (identities.has(row.hrms_employee_id)) throw new hrmsShapeError('ambiguous stored hrms employee ID');
    identities.set(row.hrms_employee_id, row.person_id);
  }
  const prepared = await preparehrmsSnapshot(converthrmsDates(rawRows), previous, {
    baseline,
    expectedRawFields: hrms_RAW_FIELDS,
    normalize: { rawFieldNameFor: hrms_RAW_MAPPING },
    getExistingPersonId: async (id) => identities.get(id) ?? null,
  });
  const status_counts: Record<string, number> = {};
  const planned_actions: Record<string, number> = {};
  for (const row of prepared.normalizedRows) status_counts[row.status] = (status_counts[row.status] ?? 0) + 1;
  for (const action of prepared.actions) planned_actions[action.kind] = (planned_actions[action.kind] ?? 0) + 1;
  return {
    mode: 'validate', baseline, valid: true, writes: 0, previous_rows: previous.length,
    incoming_rows: prepared.normalizedRows.length, expected_field_count: hrms_RAW_FIELDS.length,
    null_surnames: prepared.normalizedRows.filter((row) => row.last_name === null).length,
    quarantined_rows: prepared.quarantined.length,
    status_counts, planned_actions,
  } as const;
}
