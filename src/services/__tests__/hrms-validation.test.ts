import { describe, expect, it } from 'vitest';
import { normalizeRawEmployee } from '../hrms-sync.js';
import { hrms_RAW_FIELDS, hrms_RAW_MAPPING, converthrmsDates, validatehrmsSnapshot } from '../hrms-validation.js';

function raw() {
  return { ...Object.fromEntries(hrms_RAW_FIELDS.map((key) => [key, ''])),
    employee_id: 'fixture-1', first_name: 'Private first name', last_name: '',
    company_email_id: 'private@example.invalid', employee_status: 'Active',
    date_of_joining: '29-Feb-2024', date_of_exit: '', direct_manager_employee_id: 'fixture-manager',
  };
}

describe('hrms read-only validation', () => {
  it('maps observed vendor names and dates without mutating the raw feed', () => {
    const row = raw();
    const [converted] = converthrmsDates([row]);
    expect(converted?.date_of_joining).toBe('2024-02-29');
    expect(row.date_of_joining).toBe('29-Feb-2024');
    expect(hrms_RAW_MAPPING.manager_hrms_id).toBe('direct_manager_employee_id');
    expect(hrms_RAW_FIELDS).toHaveLength(21);
  });

  it('uses only a SELECT and returns aggregates without personal data', async () => {
    const queries: string[] = [];
    const summary = await validatehrmsSnapshot({ query: async (sql) => {
      queries.push(sql); return { rows: [], rowCount: 0 };
    } }, [raw()]);
    expect(queries).toHaveLength(1);
    expect(queries[0]).toMatch(/^SELECT /);
    expect(summary).toEqual({ mode: 'validate', baseline: false, valid: true, writes: 0, previous_rows: 0,
      incoming_rows: 1, expected_field_count: 21, null_surnames: 1, quarantined_rows: 0,
      status_counts: { active: 1 }, planned_actions: { upsert_employee: 1, joiner_event: 1 } });
    expect(JSON.stringify(summary)).not.toMatch(/Private|private@|fixture-1|2024-02-29/);
  });

  it('preserves existing person identity and produces no repeat joiner', async () => {
    const summary = await validatehrmsSnapshot({ query: async () => ({ rows: [
      { person_id: 'internal-id', hrms_employee_id: 'fixture-1', status: 'active', absent_syncs: 0, date_of_exit: null },
    ], rowCount: 1 }) }, [raw()]);
    expect(summary.planned_actions).toEqual({ upsert_employee: 1 });
  });

  it('validates an unchanged rejoin using the same corroboration fields as import', async () => {
    const previous = { ...normalizeRawEmployee(converthrmsDates([raw()])[0]!, { rawFieldNameFor: hrms_RAW_MAPPING }, 'internal-id'), status: 'exited', absent_syncs: 0 };
    const queries: string[] = [];
    const summary = await validatehrmsSnapshot({ query: async (sql) => {
      queries.push(sql); return { rows: [previous], rowCount: 1 };
    } }, [raw()]);
    expect(summary.planned_actions).toEqual({ upsert_employee: 1, joiner_event: 1 });
    expect(queries[0]).toContain('date_of_joining::text AS date_of_joining');
    expect(queries[0]).toContain('first_name, last_name, company_email');
  });

  it('refuses recycled identity consistently with import without disclosing values', async () => {
    const previous = { ...normalizeRawEmployee(converthrmsDates([raw()])[0]!, { rawFieldNameFor: hrms_RAW_MAPPING }, 'internal-id'), status: 'exited', absent_syncs: 0 };
    await expect(validatehrmsSnapshot({ query: async () => ({ rows: [previous], rowCount: 1 }) },
      [{ ...raw(), first_name: 'New private name', date_of_joining: '05-Sep-2026' }]))
      .rejects.toThrow('hrms rejoin identity changed or lacks corroboration; explicit review required');
  });

  it('baseline dry-run contains employee upserts only, including historical exited rows', async () => {
    const summary = await validatehrmsSnapshot({ query: async () => ({ rows: [], rowCount: 0 }) }, [
      raw(), { ...raw(), employee_id: 'fixture-exited', employee_status: 'Inactive', date_of_exit: '20-Mar-2025' },
    ], true);
    expect(summary.baseline).toBe(true);
    expect(summary.planned_actions).toEqual({ upsert_employee: 2 });
    expect(summary.writes).toBe(0);
  });

  it.each(['31-Apr-2024', '29-Feb-2023', '01-XXX-2024', '2024-01-01'])('refuses invalid or changed date format: %s', async (date) => {
    await expect(validatehrmsSnapshot({ query: async () => ({ rows: [], rowCount: 0 }) },
      [{ ...raw(), date_of_joining: date }])).rejects.toThrow();
  });

  it('refuses ambiguous stored identity before planning', async () => {
    await expect(validatehrmsSnapshot({ query: async () => ({ rows: [
      { person_id: 'one', hrms_employee_id: 'fixture-1' },
      { person_id: 'two', hrms_employee_id: 'fixture-1' },
    ], rowCount: 2 }) }, [raw()])).rejects.toThrow('ambiguous stored hrms employee ID');
  });

  it('refuses count collapse against actual prior snapshot', async () => {
    await expect(validatehrmsSnapshot({ query: async () => ({ rows: [
      { person_id: 'one', hrms_employee_id: 'fixture-1', status: 'active', absent_syncs: 0 },
      { person_id: 'two', hrms_employee_id: 'fixture-2', status: 'active', absent_syncs: 0 },
    ], rowCount: 2 }) }, [raw()])).rejects.toThrow('BREAKER_DROP_RATIO');
  });
});
