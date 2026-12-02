import { describe, expect, it } from 'vitest';
import { departmentAsAt, type DepartmentChangeRow, type DepartmentHistoryDb, type PeopleEmployeeRow } from '../people-read.js';
import {
  planSyncActions, syncPeopleFeed,
  type hrmsSyncQueries, type MovementEventInsert, type NormalizedEmployeeRow, type PreviousEmployeeSnapshotRow,
} from '../hrms-sync.js';
import type { DeadmanRegistry, JobRunnerDb } from '../../shared/job-runner.js';

function employee(overrides: Partial<NormalizedEmployeeRow> = {}): NormalizedEmployeeRow {
  return {
    person_id: 'p1', hrms_employee_id: 'DB-1', first_name: 'Asha', last_name: 'Rao', company_email: 'asha@example.invalid',
    status: 'active', employee_status: 'Active', date_of_joining: '2024-01-10', date_of_exit: null,
    departments_hierarchy: 'Engineering', sub_function: null, designation: null, office_city: null, office_state: null,
    manager_hrms_id: null, l2_manager_employee_id: null, hod_employee_id: null, ...overrides,
  };
}
const previous = (overrides: Partial<PreviousEmployeeSnapshotRow> = {}): PreviousEmployeeSnapshotRow => ({ ...employee(), absent_syncs: 0, ...overrides });
const deptChanges = (rows: readonly PreviousEmployeeSnapshotRow[], incoming: readonly NormalizedEmployeeRow[], baseline = false) =>
  planSyncActions(rows, incoming, baseline).filter((action) => action.kind === 'dept_change_event');

describe('hrms-sync: dept_change planning (prd.md R4)', () => {
  it('emits {from, to} when the stored department differs, and nothing when it is equal', () => {
    expect(deptChanges([previous()], [employee()])).toEqual([]);
    expect(deptChanges([previous()], [employee({ departments_hierarchy: 'Finance' })]))
      .toEqual([{ kind: 'dept_change_event', person_id: 'p1', from: 'Engineering', to: 'Finance' }]);
  });

  it('records a move from or to no department with an honest null', () => {
    expect(deptChanges([previous({ departments_hierarchy: null })], [employee()]))
      .toEqual([{ kind: 'dept_change_event', person_id: 'p1', from: null, to: 'Engineering' }]);
    expect(deptChanges([previous()], [employee({ departments_hierarchy: null })]))
      .toEqual([{ kind: 'dept_change_event', person_id: 'p1', from: 'Engineering', to: null }]);
  });

  it('a previous row that does not carry the column proves no change', () => {
    expect(deptChanges([{ person_id: 'p1', status: 'active', absent_syncs: 0 }], [employee({ departments_hierarchy: 'Finance' })])).toEqual([]);
  });

  it('emits nothing for a new joiner or a baseline load, which have no prior department', () => {
    expect(deptChanges([], [employee()])).toEqual([]);
    expect(deptChanges([], [employee()], true)).toEqual([]);
  });

  it('still records the move of an exited person, whose row is overwritten all the same', () => {
    const exited = { status: 'exited', employee_status: 'Inactive', date_of_exit: '2026-03-20' } as const;
    expect(deptChanges([previous(exited)], [employee({ ...exited, departments_hierarchy: 'Finance' })]))
      .toEqual([{ kind: 'dept_change_event', person_id: 'p1', from: 'Engineering', to: 'Finance' }]);
  });
});

describe('hrms-sync: dept_change write', () => {
  const lockDb: JobRunnerDb = { withAdvisoryLock: async (_key, fn) => fn(), transaction: async (fn) => fn(), recordJobItemError: async () => undefined };
  const deadman: DeadmanRegistry = { isRegistered: async () => true, stampSuccess: async () => undefined };
  const fields = ['employee_id', 'first_name', 'last_name', 'company_email_id', 'employee_status', 'date_of_joining', 'date_of_exit',
    'departments_hierarchy', 'sub-function', 'designation', 'office_city', 'office_state', 'manager', 'l2', 'hod'];
  const raw = (department: string) => ({ ...Object.fromEntries(fields.map((field) => [field, null])), employee_id: 'DB-1', first_name: 'Asha',
    employee_status: 'Active', date_of_joining: '2024-01-10', departments_hierarchy: department });

  it('writes one event stamped with the run instant, and a repeated snapshot writes none', async () => {
    const stored = new Map<string, NormalizedEmployeeRow>();
    const events: MovementEventInsert[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [...stored.values()].map((row) => ({ ...row, absent_syncs: 0 })),
      getExistingPersonId: async (id) => stored.get(id)?.person_id ?? null,
      upsertEmployee: async (row) => { stored.set(row.hrms_employee_id, row); },
      markMissing: async () => undefined,
      insertMovementEvent: async (event) => { events.push(event); },
      updateSyncState: async () => undefined,
      recordAuditEvent: async () => undefined,
    };
    let department = 'Engineering';
    const deps = {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [raw(department)] }, queries, expectedRawFields: fields, generateEventId: () => 'event-1',
      normalize: { rawFieldNameFor: { first_name: 'first_name', last_name: 'last_name', employee_status: 'employee_status', date_of_joining: 'date_of_joining',
        date_of_exit: 'date_of_exit', departments_hierarchy: 'departments_hierarchy', designation: 'designation', office_city: 'office_city',
        office_state: 'office_state', manager_hrms_id: 'manager', l2_manager_employee_id: 'l2', hod_employee_id: 'hod', hrms_employee_id: 'employee_id' } },
    };
    await syncPeopleFeed(lockDb, deadman, { ...deps, baseline: true }, new Date('2026-09-01T00:00:00.000Z'));
    expect(events).toEqual([]);
    department = 'Finance';
    const movedAt = new Date('2026-09-10T00:00:00.000Z');
    await syncPeopleFeed(lockDb, deadman, deps, movedAt);
    await syncPeopleFeed(lockDb, deadman, deps, new Date('2026-09-11T00:00:00.000Z'));
    expect(events).toEqual([{ event_id: 'event-1', person_id: [...stored.values()][0]!.person_id, event_type: 'dept_change',
      payload: { from: 'Engineering', to: 'Finance', date_basis: 'detected_at' }, detected_at: movedAt }]);
  });
});

describe('people-read: departmentAsAt', () => {
  const person: PeopleEmployeeRow = { person_id: 'p1', first_name: 'Asha', last_name: null, company_email: null, status: 'active',
    date_of_joining: null, date_of_exit: null, departments_hierarchy: 'Legal', sub_function: null, designation: null, office_city: null, office_state: null };
  const change = (event_id: string, india_date: string, from: unknown, to: unknown): DepartmentChangeRow => ({ event_id, india_date, payload: { from, to } });
  const history = (overrides: Partial<DepartmentHistoryDb> = {}): DepartmentHistoryDb => ({
    getPersonEmployee: async () => person,
    // 2026-09-20T20:00Z is 21 September in India: the last recorded day is the India date.
    gethrmsSyncState: async () => ({ source: 'hrms.employee_master', last_synced_at: new Date('2026-09-20T20:00:00.000Z'), status: 'ok', error: null, records_synced: 1 }),
    getFirstSyncSnapshotIndiaDate: async () => '2026-09-01',
    getLatestSyncImageAtOrBefore: async () => ({ audit_event_id: 'a1', has_department: true, department: 'Engineering' }),
    getDepartmentChanges: async () => [change('e1', '2026-09-05', 'Engineering', 'Finance'), change('e2', '2026-09-10', 'Finance', 'Legal')],
    ...overrides,
  });
  const recorded = { person_id: 'p1', kind: 'recorded', date_basis: 'detected_at' } as const;

  it('reads the sync image before the first move, and each to from its detection date inclusive', async () => {
    expect(await departmentAsAt('p1', '2026-09-01', history())).toEqual({ ...recorded, india_date: '2026-09-01', department: 'Engineering', basis: 'sync_image', source_event_id: 'a1' });
    expect(await departmentAsAt('p1', '2026-09-04', history())).toMatchObject({ department: 'Engineering', source_event_id: 'a1' });
    expect(await departmentAsAt('p1', '2026-09-05', history())).toEqual({ ...recorded, india_date: '2026-09-05', department: 'Finance', basis: 'dept_change_to', source_event_id: 'e1' });
    expect(await departmentAsAt('p1', '2026-09-09', history())).toMatchObject({ department: 'Finance', source_event_id: 'e1' });
    expect(await departmentAsAt('p1', '2026-09-21', history())).toMatchObject({ department: 'Legal', source_event_id: 'e2' });
  });

  it('two moves on one day resolve to the later one', async () => {
    const db = history({ getDepartmentChanges: async () => [change('e1', '2026-09-05', 'A', 'B'), change('e2', '2026-09-05', 'B', 'C')] });
    expect(await departmentAsAt('p1', '2026-09-05', db)).toMatchObject({ department: 'C', source_event_id: 'e2' });
  });

  it('with no dept_change at or before the date the answer is the sync image, never the current row or a later from', async () => {
    // Pre-recording move Engineering -> Finance left images only. Current row is Legal; the first later event claims from Finance.
    const images: Record<string, string> = { '2026-09-01': 'Engineering', '2026-09-08': 'Finance' };
    const asked: string[] = [];
    const db = history({
      getDepartmentChanges: async () => [change('e1', '2026-09-15', 'Finance', 'Legal')],
      getLatestSyncImageAtOrBefore: async (_person, date) => {
        asked.push(date);
        const at = Object.keys(images).filter((day) => day <= date).at(-1)!;
        return { audit_event_id: `a-${at}`, has_department: true, department: images[at]! };
      },
    });
    expect(await departmentAsAt('p1', '2026-09-05', db)).toEqual({ ...recorded, india_date: '2026-09-05', department: 'Engineering', basis: 'sync_image', source_event_id: 'a-2026-09-01' });
    expect(await departmentAsAt('p1', '2026-09-08', db)).toMatchObject({ department: 'Finance', basis: 'sync_image', source_event_id: 'a-2026-09-08' });
    expect(await departmentAsAt('p1', '2026-09-15', db)).toMatchObject({ department: 'Legal', basis: 'dept_change_to' });
    expect(asked).toEqual(['2026-09-05', '2026-09-08']);
    expect(await departmentAsAt('p1', '2026-09-10', history({ getDepartmentChanges: async () => [],
      getLatestSyncImageAtOrBefore: async () => ({ audit_event_id: 'a2', has_department: true, department: null }) })))
      .toEqual({ ...recorded, india_date: '2026-09-10', department: null, basis: 'sync_image', source_event_id: 'a2' });
  });

  it('omits when the image at the date is absent or carries no department key', async () => {
    const none = history({ getDepartmentChanges: async () => [] });
    expect(await departmentAsAt('p1', '2026-09-10', { ...none, getLatestSyncImageAtOrBefore: async () => null }))
      .toEqual({ person_id: 'p1', india_date: '2026-09-10', kind: 'omitted', reason: 'no_recorded_snapshot' });
    expect(await departmentAsAt('p1', '2026-09-10', { ...none, getLatestSyncImageAtOrBefore: async () => ({ audit_event_id: 'a3', has_department: false, department: null }) }))
      .toEqual({ person_id: 'p1', india_date: '2026-09-10', kind: 'omitted', reason: 'sync_image_without_department' });
  });

  it('omits rather than answering with the current department outside the recorded window', async () => {
    expect(await departmentAsAt('p1', '2026-08-31', history())).toEqual({ person_id: 'p1', india_date: '2026-08-31', kind: 'omitted', reason: 'before_first_recorded_snapshot' });
    expect(await departmentAsAt('p1', '2026-09-22', history())).toEqual({ person_id: 'p1', india_date: '2026-09-22', kind: 'omitted', reason: 'after_last_recorded_snapshot' });
    expect(await departmentAsAt('p1', '2026-09-10', history({ getFirstSyncSnapshotIndiaDate: async () => null }))).toMatchObject({ kind: 'omitted', reason: 'no_recorded_snapshot' });
    expect(await departmentAsAt('p1', '2026-09-10', history({ gethrmsSyncState: async () => null }))).toMatchObject({ kind: 'omitted', reason: 'no_recorded_snapshot' });
  });

  it('returns null for an unknown person and refuses a malformed date or payload', async () => {
    expect(await departmentAsAt('nobody', '2026-09-10', history({ getPersonEmployee: async () => null }))).toBeNull();
    await expect(departmentAsAt('p1', '2026-02-30', history())).rejects.toThrow('E4 time refusal');
    await expect(departmentAsAt('p1', '10-09-2026', history())).rejects.toThrow('E4 time refusal');
    await expect(departmentAsAt('p1', '2026-09-10', history({ getDepartmentChanges: async () => [change('e1', '2026-09-05', 'A', 7)] }))).rejects.toThrow('payload is not {from, to}');
    await expect(departmentAsAt('p1', '2026-09-10', history({ getDepartmentChanges: async () => [{ event_id: 'e1', india_date: '2026-09-05', payload: {} }] }))).rejects.toThrow('payload is not {from, to}');
  });
});
