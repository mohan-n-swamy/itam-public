import { describe, expect, it } from 'vitest';
import {
  AbsenceLeaverNotExecutableError,
  StaleFeedRefusedError,
  StatusDisagreementError,
  assertExitProvable,
  consumeLeaverSignal,
  getPersonCurrent,
  OUTCOME_CANCELLED,
  OUTCOME_IGNORED,
  OUTCOME_PROPOSAL_RAISED,
  type ConsumedEventRow,
  type LeaverProposalInput,
  type MovementEventRow,
  type PeopleEmployeeRow,
  type PeopleReadDb,
  type PeopleWriteTx,
} from '../people-read.js';
import {
  BREAKER_DROP_RATIO,
  BREAKER_JUMP_RATIO,
  BreakerTrippedError,
  hrmsShapeError,
  LEAVER_DEBOUNCE_SYNCS,
  assertCountBreakers,
  asserthrmsShape,
  maphrmsEmployeeStatus,
  needsLiveWirehrmsFeedFetcher,
  normalizeRawEmployee,
  planSyncActions,
  preparehrmsSnapshot,
  QUARANTINE_MAX_RATIO,
  syncPeopleFeed,
  type hrmsSyncQueries,
  type NormalizedEmployeeRow,
  type NormalizeDeps,
  type PreviousEmployeeSnapshotRow,
} from '../hrms-sync.js';
import { serializeAuditDelta } from '../audit-log.js';
import type { DeadmanRegistry, JobRunnerDb } from '../../shared/job-runner.js';

const RAW_FIELD_NAMES: NormalizeDeps['rawFieldNameFor'] = {
  first_name: 'first_name',
  last_name: 'last_name',
  employee_status: 'employee_status',
  date_of_joining: 'date_of_joining',
  date_of_exit: 'date_of_exit',
  departments_hierarchy: 'departments_hierarchy',
  designation: 'designation',
  office_city: 'office_city',
  office_state: 'office_state',
  manager_hrms_id: 'manager_hrms_id',
  l2_manager_employee_id: 'l2_manager_employee_id',
  hod_employee_id: 'hod_employee_id',
  hrms_employee_id: 'employee_id',
};

const EXPECTED_RAW_FIELDS = [
  'employee_id',
  'first_name',
  'last_name',
  'company_email_id',
  'employee_status',
  'date_of_joining',
  'date_of_exit',
  'departments_hierarchy',
  'sub-function',
  'designation',
  'office_city',
  'office_state',
  'manager_hrms_id',
  'l2_manager_employee_id',
  'hod_employee_id',
];

function person(overrides: Partial<PeopleEmployeeRow> = {}): PeopleEmployeeRow {
  return {
    person_id: 'p1',
    first_name: 'Asha',
    last_name: 'Rao',
    company_email: 'staff14@ops.example.org',
    status: 'active',
    date_of_joining: '2024-01-10',
    date_of_exit: null,
    departments_hierarchy: 'Engineering',
    sub_function: 'Platform',
    designation: 'SDE2',
    office_city: 'Bengaluru',
    office_state: 'Karnataka',
    ...overrides,
  };
}

describe('people-read: getPersonCurrent', () => {
  it('returns the person with a fresh, non-stale feed stamp when within bound', async () => {
    const now = new Date('2026-04-01T00:00:00.000Z');
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person(),
      gethrmsSyncState: async () => ({
        source: 'hrms.employee_master',
        last_synced_at: new Date('2026-03-31T23:00:00.000Z'), // 1h old
        status: 'ok',
        error: null,
        records_synced: 6082,
      }),
      getMovementEvent: async () => null,
    };

    const result = await getPersonCurrent('p1', 'display', 6 * 60 * 60 * 1000, db, now);
    expect(result).toEqual({ ...person(), feed_stale: false, feed_age_ms: 60 * 60 * 1000 });
  });

  it('returns null for an unknown person_id rather than inventing a refusal', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => null,
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => null,
    };
    await expect(getPersonCurrent('ghost', 'display', 1000, db)).resolves.toBeNull();
  });

  it('purpose=display past the staleness bound returns a visible stamp, not a refusal', async () => {
    const now = new Date('2026-04-02T00:00:00.000Z');
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person(),
      gethrmsSyncState: async () => ({
        source: 'hrms.employee_master',
        last_synced_at: new Date('2026-03-31T00:00:00.000Z'), // 2 days before `now`
        status: 'ok',
        error: null,
        records_synced: 6082,
      }),
      getMovementEvent: async () => null,
    };
    const result = await getPersonCurrent('p1', 'display', 60 * 60 * 1000, db, now);
    expect(result?.feed_stale).toBe(true);
    expect(result?.feed_age_ms).toBe(48 * 60 * 60 * 1000);
  });

  it('refuses purpose=authorise past the staleness bound (StaleFeedRefusedError)', async () => {
    const now = new Date('2026-04-02T00:00:00.000Z');
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person(),
      gethrmsSyncState: async () => ({
        source: 'hrms.employee_master',
        last_synced_at: new Date('2026-03-31T00:00:00.000Z'),
        status: 'ok',
        error: null,
        records_synced: 6082,
      }),
      getMovementEvent: async () => null,
    };
    await expect(getPersonCurrent('p1', 'authorise', 60 * 60 * 1000, db, now)).rejects.toThrow(StaleFeedRefusedError);
  });

  it('treats a never-synced feed as infinitely stale and refuses authorise', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person(),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => null,
    };
    await expect(getPersonCurrent('p1', 'authorise', 1000, db)).rejects.toThrow(StaleFeedRefusedError);
  });

  it('refuses to default the N19 staleness bound (NEEDS_LIVE_WIRE)', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person(),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => null,
    };
    // @ts-expect-error -- exercising the runtime guard for a caller that skips the type system
    await expect(getPersonCurrent('p1', 'display', undefined, db)).rejects.toThrow('NEEDS_LIVE_WIRE / N19');
  });
});

describe('people-read: assertExitProvable', () => {
  const leaverEvent: MovementEventRow = {
    event_id: 'e1',
    person_id: 'p1',
    event_type: 'leaver',
    payload: { source: 'hrms', date_of_exit: '2026-03-15' },
    detected_at: new Date('2026-03-15T00:00:00.000Z'),
  };

  it('rejects unrelated people, wrong event kinds, untrusted sources and future or changed exit dates', async () => {
    for (const event of [
      {...leaverEvent,person_id:'other'}, {...leaverEvent,event_type:'joiner' as const},
      {...leaverEvent,payload:{source:'manual',date_of_exit:'2026-03-15'}},
      {...leaverEvent,payload:{source:'hrms',date_of_exit:'2099-03-15'}},
      {...leaverEvent,payload:{source:'hrms',date_of_exit:'2026-03-14'}},
    ]) {
      const db:PeopleReadDb={getPersonEmployee:async()=>person({status:'exited',date_of_exit:'2026-03-15'}),gethrmsSyncState:async()=>null,getMovementEvent:async()=>event};
      await expect(assertExitProvable('p1','e1',db,new Date('2026-09-19T00:00:00Z'))).rejects.toThrow();
    }
  });
  it('returns provable=true when status is exited, source is not absence, and date_of_exit is present', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person({ status: 'exited', date_of_exit: '2026-03-15' }),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => leaverEvent,
    };
    await expect(assertExitProvable('p1', 'e1', db)).resolves.toEqual({
      person_id: 'p1',
      event_id: 'e1',
      provable: true,
      date_of_exit: '2026-03-15',
    });
  });

  it('refuses when the re-read status disagrees with exited (StatusDisagreementError)', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person({ status: 'active' }),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => leaverEvent,
    };
    await expect(assertExitProvable('p1', 'e1', db)).rejects.toThrow(StatusDisagreementError);
  });

  it('refuses an absence-sourced leaver even when status is exited (AbsenceLeaverNotExecutableError)', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person({ status: 'exited' }),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => ({ ...leaverEvent, payload: { source: 'absence' } }),
    };
    await expect(assertExitProvable('p1', 'e1', db)).rejects.toThrow(AbsenceLeaverNotExecutableError);
  });

  it('refuses when payload.date_of_exit is absent, independent of source (AbsenceLeaverNotExecutableError)', async () => {
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person({ status: 'exited' }),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => ({ ...leaverEvent, payload: { source: 'hrms' } }),
    };
    await expect(assertExitProvable('p1', 'e1', db)).rejects.toThrow(AbsenceLeaverNotExecutableError);
  });

  it('a bare status=exited re-check is not sufficient by itself (absence leaver still refuses)', async () => {
    // This is the sub-threshold hazard identity-and-routing.md § 1.8 names explicitly:
    // the absence path also sets status='exited', so clause (a) alone would pass.
    const db: PeopleReadDb = {
      getPersonEmployee: async () => person({ status: 'exited' }),
      gethrmsSyncState: async () => null,
      getMovementEvent: async () => ({ ...leaverEvent, payload: { source: 'absence' } }),
    };
    await expect(assertExitProvable('p1', 'e1', db)).rejects.toThrow(AbsenceLeaverNotExecutableError);
  });
});

function makeWriteTx(overrides: Partial<PeopleWriteTx> = {}): PeopleWriteTx & { calls: string[] } {
  const calls: string[] = [];
  const base: PeopleWriteTx = {
    getMovementEvent: async () => null,
    getConsumedEvent: async () => null,
    getOpenhrmsExternalIdentity: async () => null,
    getPersonhrmsEmployeeId: async () => null,
    closehrmsExternalIdentity: async () => {
      calls.push('close-external-identity');
    },
    inserthrmsExternalIdentity: async () => {
      calls.push('insert-external-identity');
    },
    insertConsumptionLedgerRow: async () => {
      calls.push('insert-ledger');
    },
    insertConsumptionOutcomeRow: async (row) => {
      calls.push(`insert-outcome:${row.event_id}:${row.outcome_code}`);
    },
    getOpenProposalEventIds: async () => [],
    raiseLeaverProposal: async () => {
      calls.push('raise-proposal');
    },
    recordAuditEvent: async () => {
      calls.push('audit');
    },
    ...overrides,
  };
  return Object.assign(base, { calls });
}

describe('people-read: consumeLeaverSignal', () => {
  it('a leaver event raises a proposal (outcome 10), including an absence-sourced one', async () => {
    const tx = makeWriteTx({
      getMovementEvent: async () => ({
        event_id: 'e1',
        person_id: 'p1',
        event_type: 'leaver',
        payload: { source: 'absence' },
        detected_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
    });
    const result = await consumeLeaverSignal('e1', { transaction: (fn) => fn(tx) });
    expect(result).toEqual({ event_id: 'e1', outcome_code: OUTCOME_PROPOSAL_RAISED, already_consumed: false });
    expect(tx.calls).toContain('raise-proposal');
    expect(tx.calls).toContain('insert-ledger');
    expect(tx.calls).toContain('audit');
  });

  it('a joiner event cancels every open leaver proposal for the person (rejoin void) and is itself ignored', async () => {
    const tx = makeWriteTx({
      getMovementEvent: async () => ({
        event_id: 'e2',
        person_id: 'p1',
        event_type: 'joiner',
        payload: { rejoin: true },
        detected_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
      getOpenProposalEventIds: async () => ['e0-old-leaver'],
    });
    const result = await consumeLeaverSignal('e2', { transaction: (fn) => fn(tx) });
    expect(result.outcome_code).toBe(OUTCOME_IGNORED);
    expect(tx.calls).toContain(`insert-outcome:e0-old-leaver:${OUTCOME_CANCELLED}`);
  });

  it('ignores scope_change and the other non joiner/leaver event types (outcome 30), never treating scope_out as a leaver', async () => {
    const tx = makeWriteTx({
      getMovementEvent: async () => ({
        event_id: 'e3',
        person_id: 'p1',
        event_type: 'scope_change',
        payload: { direction: 'out' },
        detected_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
    });
    const result = await consumeLeaverSignal('e3', { transaction: (fn) => fn(tx) });
    expect(result.outcome_code).toBe(OUTCOME_IGNORED);
    expect(tx.calls).not.toContain('raise-proposal');
  });

  it('re-consuming an already-consumed event_id is a no-op (idempotency)', async () => {
    const consumed: ConsumedEventRow = { event_id: 'e1', current_outcome_code: OUTCOME_PROPOSAL_RAISED };
    const tx = makeWriteTx({ getConsumedEvent: async () => consumed });
    const result = await consumeLeaverSignal('e1', { transaction: (fn) => fn(tx) });
    expect(result).toEqual({ event_id: 'e1', outcome_code: OUTCOME_PROPOSAL_RAISED, already_consumed: true });
    expect(tx.calls).toEqual([]);
  });

  it('closes and re-inserts external_identity when the hrms id changed since the last open mapping row', async () => {
    let proposalInput: LeaverProposalInput | undefined;
    const tx = makeWriteTx({
      getMovementEvent: async () => ({
        event_id: 'e1',
        person_id: 'p1',
        event_type: 'leaver',
        payload: { source: 'hrms', date_of_exit: '2026-04-01' },
        detected_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
      getPersonhrmsEmployeeId: async () => 'DB-999-NEW',
      getOpenhrmsExternalIdentity: async () => ({ external_id: 'DB-999-OLD' }),
      raiseLeaverProposal: async (input) => {
        proposalInput = input;
      },
    });
    await consumeLeaverSignal('e1', { transaction: (fn) => fn(tx) });
    expect(tx.calls).toContain('close-external-identity');
    expect(tx.calls).toContain('insert-external-identity');
    expect(proposalInput).toEqual({ event_id: 'e1', person_id: 'p1', source: 'hrms', date_of_exit: '2026-04-01' });
  });

  it('does not touch external_identity when the mapping is already current', async () => {
    const tx = makeWriteTx({
      getMovementEvent: async () => ({
        event_id: 'e1',
        person_id: 'p1',
        event_type: 'leaver',
        payload: {},
        detected_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
      getPersonhrmsEmployeeId: async () => 'DB-999',
      getOpenhrmsExternalIdentity: async () => ({ external_id: 'DB-999' }),
    });
    await consumeLeaverSignal('e1', { transaction: (fn) => fn(tx) });
    expect(tx.calls).not.toContain('close-external-identity');
    expect(tx.calls).not.toContain('insert-external-identity');
  });

  it('refuses to consume an unknown event_id', async () => {
    const tx = makeWriteTx({ getMovementEvent: async () => null });
    await expect(consumeLeaverSignal('missing', { transaction: (fn) => fn(tx) })).rejects.toThrow(/not found/);
  });
});

// ---------------------------------------------------------------------------
// hrms-sync
// ---------------------------------------------------------------------------

function rawEmployee(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    employee_id: 'DB-1',
    first_name: 'Asha',
    last_name: 'Rao',
    company_email_id: 'staff14@ops.example.org',
    employee_status: 'Active',
    date_of_joining: '2024-01-10',
    date_of_exit: '',
    departments_hierarchy: 'Engineering',
    'sub-function': 'Platform',
    designation: 'SDE2',
    office_city: 'Bengaluru',
    office_state: 'Karnataka',
    manager_hrms_id: 'DB-9',
    l2_manager_employee_id: 'DB-8',
    hod_employee_id: 'DB-7',
    ...overrides,
  };
}

describe('hrms-sync: needsLiveWirehrmsFeedFetcher', () => {
  it('throws NEEDS_LIVE_WIRE rather than faking a response', async () => {
    await expect(needsLiveWirehrmsFeedFetcher().fetchEmployeeMasterSnapshot()).rejects.toThrow('NEEDS_LIVE_WIRE');
  });
});

describe('hrms-sync: maphrmsEmployeeStatus', () => {
  it('maps the three documented raw values onto the closed enum', () => {
    expect(maphrmsEmployeeStatus('Active')).toBe('active');
    expect(maphrmsEmployeeStatus('Pending')).toBe('pending');
    expect(maphrmsEmployeeStatus('Inactive')).toBe('exited');
  });

  it('refuses an unrecognised raw status (hrmsShapeError)', () => {
    expect(() => maphrmsEmployeeStatus('OnLeave')).toThrow(hrmsShapeError);
  });
});

describe('hrms-sync: normalizeRawEmployee', () => {
  it('applies the two decided ingest-boundary renames and the status mapping', () => {
    const normalized = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, undefined);
    expect(normalized.company_email).toBe('staff14@ops.example.org');
    expect(normalized.sub_function).toBe('Platform');
    expect(normalized.status).toBe('active');
    expect(normalized.hrms_employee_id).toBe('DB-1');
    expect(typeof normalized.person_id).toBe('string');
    expect(normalized.person_id.length).toBeGreaterThan(0);
  });

  it('keeps the existing person_id for a returning employee instead of minting a new one', () => {
    const normalized = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'existing-person-id');
    expect(normalized.person_id).toBe('existing-person-id');
  });

  it('treats company_email as nullable rather than inferring an exit from its absence', () => {
    const normalized = normalizeRawEmployee(rawEmployee({ company_email_id: '' }), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    expect(normalized.company_email).toBeNull();
    expect(normalized.status).toBe('active');
  });

  it('refuses to default an undecided raw field mapping (NEEDS_LIVE_WIRE)', () => {
    const { first_name: _dropped, ...incompleteMap } = RAW_FIELD_NAMES;
    expect(() => normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: incompleteMap }, 'p1')).toThrow('NEEDS_LIVE_WIRE');
  });

  it('refuses a row missing a required field (hrmsShapeError)', () => {
    const raw = rawEmployee();
    delete (raw as Record<string, unknown>).first_name;
    expect(() => normalizeRawEmployee(raw, { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1')).toThrow(hrmsShapeError);
  });
});

describe('hrms-sync: asserthrmsShape', () => {
  it('passes when every expected field is present on every row', () => {
    expect(() => asserthrmsShape([rawEmployee()], EXPECTED_RAW_FIELDS)).not.toThrow();
  });

  it('refuses before diffing when a field is missing from any row (hrmsShapeError)', () => {
    const raw = rawEmployee();
    delete (raw as Record<string, unknown>).designation;
    expect(() => asserthrmsShape([raw], EXPECTED_RAW_FIELDS)).toThrow(hrmsShapeError);
  });

  it('refuses to default the expected-field list itself (NEEDS_LIVE_WIRE)', () => {
    expect(() => asserthrmsShape([rawEmployee()], [])).toThrow('NEEDS_LIVE_WIRE');
  });
});

describe('hrms-sync: assertCountBreakers', () => {
  it('does not trip on a bootstrap run with no previous snapshot', () => {
    expect(() => assertCountBreakers({ active_count: 0, total_count: 0 }, { active_count: 6082, total_count: 6082 })).not.toThrow();
  });

  it('does not trip on an ordinary small delta', () => {
    expect(() => assertCountBreakers({ active_count: 6000, total_count: 6082 }, { active_count: 5950, total_count: 6090 })).not.toThrow();
  });

  it(`trips BREAKER_DROP_RATIO (${BREAKER_DROP_RATIO}) when actives fall below the ratio of the previous count`, () => {
    expect(() => assertCountBreakers({ active_count: 1000, total_count: 1000 }, { active_count: 800, total_count: 1000 })).toThrow(BreakerTrippedError);
  });

  it('does not trip exactly at the drop boundary', () => {
    expect(() => assertCountBreakers({ active_count: 1000, total_count: 1000 }, { active_count: 900, total_count: 1000 })).not.toThrow();
  });

  it(`trips BREAKER_JUMP_RATIO (${BREAKER_JUMP_RATIO}) when total exceeds the ratio of the previous count`, () => {
    expect(() => assertCountBreakers({ active_count: 1000, total_count: 1000 }, { active_count: 1000, total_count: 1600 })).toThrow(BreakerTrippedError);
  });

  it('does not trip exactly at the jump boundary', () => {
    expect(() => assertCountBreakers({ active_count: 1000, total_count: 1000 }, { active_count: 1000, total_count: 1500 })).not.toThrow();
  });
});

describe(`hrms-sync: planSyncActions (absence debounce at ${LEAVER_DEBOUNCE_SYNCS} syncs)`, () => {
  const incoming: NormalizedEmployeeRow[] = [];

  it('explicit baseline seeds active, pending and historical exited people without lifecycle events', () => {
    const employees = ['Active', 'Pending', 'Inactive'].map((employee_status, index) =>
      normalizeRawEmployee(rawEmployee({ employee_status, date_of_exit: employee_status === 'Inactive' ? '2026-03-20' : null }),
        { rawFieldNameFor: RAW_FIELD_NAMES }, `baseline-${index}`));
    expect(planSyncActions([], employees, true)).toEqual(employees.map((employee) =>
      ({ kind: 'upsert_employee', person_id: employee.person_id, employee })));
    const previous = employees.map((employee) => ({ person_id: employee.person_id, status: employee.status,
      absent_syncs: 0, date_of_exit: employee.date_of_exit }));
    expect(planSyncActions(previous, employees).map((action) => action.kind)).toEqual(['upsert_employee', 'upsert_employee', 'upsert_employee']);
    const changed = employees.map((employee, index) => index === 0 ?
      { ...employee, status: 'exited' as const, employee_status: 'Inactive', date_of_exit: '2026-09-05' } : employee);
    expect(planSyncActions(previous, changed)).toContainEqual({ kind: 'leaver_event', person_id: 'baseline-0',
      source: 'hrms', date_of_exit: '2026-09-05' });
  });

  it('refuses baseline mode against an existing snapshot', () => {
    const employee = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'existing');
    expect(() => planSyncActions([{ person_id: 'existing', status: 'active', absent_syncs: 0 }], [employee], true))
      .toThrow('baseline requires an empty employee snapshot');
  });

  it('a brand-new person_id emits a non-rejoin joiner event and an upsert', () => {
    const employee = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p-new');
    const actions = planSyncActions([], [employee]);
    expect(actions).toContainEqual({ kind: 'upsert_employee', person_id: 'p-new', employee });
    expect(actions).toContainEqual({ kind: 'joiner_event', person_id: 'p-new', rejoin: false });
  });

  it.each(['missing', 'exited'] as const)('an unchanged person reappearing after %s emits a rejoin event', (status) => {
    const employee = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    const previous: PreviousEmployeeSnapshotRow[] = [{ ...employee, status, absent_syncs: 1 }];
    const actions = planSyncActions(previous, [employee]);
    expect(actions).toContainEqual({ kind: 'joiner_event', person_id: 'p1', rejoin: true });
  });

  it.each([
    { date_of_joining: '2026-09-05' }, { date_of_joining: null },
    { first_name: 'Different' }, { first_name: undefined },
    { last_name: 'Different' }, { last_name: undefined },
    { company_email: 'different@example.com' }, { company_email: undefined },
  ])('refuses recycled or uncorroborated identity before planning writes: %j', (change) => {
    const incoming = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    for (const status of ['missing', 'exited'] as const) {
      expect(() => planSyncActions([{ ...incoming, ...change, status, absent_syncs: 1 }], [incoming]))
        .toThrow('rejoin identity changed or lacks corroboration');
    }
  });

  it('permits unchanged nullable surname/email with corroborating joining date and first name', () => {
    const incoming = normalizeRawEmployee(rawEmployee({ last_name: '', company_email_id: '' }), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    expect(planSyncActions([{ ...incoming, status: 'exited', absent_syncs: 0 }], [incoming]))
      .toContainEqual({ kind: 'joiner_event', person_id: 'p1', rejoin: true });
  });

  it('a person present with a stable active status emits no joiner/leaver event, only the upsert', () => {
    const employee = normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    const previous: PreviousEmployeeSnapshotRow[] = [{ person_id: 'p1', status: 'active', absent_syncs: 0 }];
    const actions = planSyncActions(previous, [employee]);
    expect(actions).toEqual([{ kind: 'upsert_employee', person_id: 'p1', employee }]);
  });

  it('a person present in the pull with status=exited and a date_of_exit emits a hrms-sourced leaver event', () => {
    const employee = normalizeRawEmployee(rawEmployee({ employee_status: 'Inactive', date_of_exit: '2026-03-20' }), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    const previous: PreviousEmployeeSnapshotRow[] = [{ person_id: 'p1', status: 'active', absent_syncs: 0 }];
    const actions = planSyncActions(previous, [employee]);
    expect(actions).toContainEqual({ kind: 'leaver_event', person_id: 'p1', source: 'hrms', date_of_exit: '2026-03-20' });
  });

  it('an unchanged inactive row emits no duplicate lifecycle event', () => {
    const employee = normalizeRawEmployee(rawEmployee({ employee_status: 'Inactive', date_of_exit: '2026-03-20' }), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    expect(planSyncActions([{ person_id: 'p1', status: 'exited', absent_syncs: 0, date_of_exit: '2026-03-20' }], [employee]))
      .toEqual([{ kind: 'upsert_employee', person_id: 'p1', employee }]);
  });

  it('an inactive bootstrap row emits only a leaver, and a subsequently supplied exit date emits once', () => {
    const employee = normalizeRawEmployee(rawEmployee({ employee_status: 'Inactive', date_of_exit: '2026-03-20' }), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1');
    expect(planSyncActions([], [employee]).map((action) => action.kind)).toEqual(['upsert_employee', 'leaver_event']);
    expect(planSyncActions([{ person_id: 'p1', status: 'exited', absent_syncs: 0, date_of_exit: null }], [employee]).map((action) => action.kind)).toEqual(['upsert_employee', 'leaver_event']);
  });

  it('a first absence sets status to missing (absent_syncs=1) without emitting a leaver event', () => {
    const previous: PreviousEmployeeSnapshotRow[] = [{ person_id: 'p1', status: 'active', absent_syncs: 0 }];
    const actions = planSyncActions(previous, incoming);
    expect(actions).toEqual([{ kind: 'mark_missing', person_id: 'p1', absent_syncs: 1 }]);
  });

  it(`a second consecutive absence (absent_syncs reaching ${LEAVER_DEBOUNCE_SYNCS}) emits an absence leaver event`, () => {
    const previous: PreviousEmployeeSnapshotRow[] = [{ person_id: 'p1', status: 'missing', absent_syncs: 1 }];
    const actions = planSyncActions(previous, incoming);
    expect(actions).toEqual([{ kind: 'absence_leaver_event', person_id: 'p1', absent_syncs: 2 }]);
  });

  it('an already-exited person absent from the pull is left alone (no re-triggered leaver)', () => {
    const previous: PreviousEmployeeSnapshotRow[] = [{ person_id: 'p1', status: 'exited', absent_syncs: 0 }];
    const actions = planSyncActions(previous, incoming);
    expect(actions).toEqual([]);
  });
});

describe('hrms-sync: syncPeopleFeed', () => {
  function makeLockDb(): JobRunnerDb {
    return {
      withAdvisoryLock: async (_key, fn) => fn(),
      transaction: async (fn) => fn(),
      recordJobItemError: async () => undefined,
    };
  }
  function makeDeadman(registered = true): DeadmanRegistry {
    return {
      isRegistered: async () => registered,
      stampSuccess: async () => undefined,
    };
  }

  it('refuses the whole run on shape drift, before any write (hrmsShapeError, nothing queued)', async () => {
    const raw = rawEmployee();
    delete (raw as Record<string, unknown>).designation;
    const upserts: unknown[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [],
      getExistingPersonId: async () => null,
      upsertEmployee: async (row) => {
        upserts.push(row);
      },
      markMissing: async () => undefined,
      insertMovementEvent: async () => undefined,
      updateSyncState: async () => undefined,
      recordAuditEvent: async () => undefined,
    };
    await expect(
      syncPeopleFeed(makeLockDb(), makeDeadman(), {
        fetcher: { fetchEmployeeMasterSnapshot: async () => [raw] },
        queries,
        expectedRawFields: EXPECTED_RAW_FIELDS,
        normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
      }),
    ).rejects.toThrow(hrmsShapeError);
    expect(upserts).toEqual([]);
  });

  it('refuses the whole run when a count breaker trips, before any write', async () => {
    const upserts: unknown[] = [];
    const previous: PreviousEmployeeSnapshotRow[] = Array.from({ length: 1000 }, (_, i) => ({
      person_id: `p${i}`,
      status: 'active',
      absent_syncs: 0,
    }));
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => previous,
      getExistingPersonId: async () => null,
      upsertEmployee: async (row) => {
        upserts.push(row);
      },
      markMissing: async () => undefined,
      insertMovementEvent: async () => undefined,
      updateSyncState: async () => undefined,
      recordAuditEvent: async () => undefined,
    };
    // Only 1 incoming active row against 1000 previously active — trips BREAKER_DROP_RATIO.
    await expect(
      syncPeopleFeed(makeLockDb(), makeDeadman(), {
        fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee()] },
        queries,
        expectedRawFields: EXPECTED_RAW_FIELDS,
        normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
      }),
    ).rejects.toThrow(BreakerTrippedError);
    expect(upserts).toEqual([]);
  });

  it('refuses any scheduled run missing deadman registration', async () => {
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [],
      getExistingPersonId: async () => null,
      upsertEmployee: async () => undefined,
      markMissing: async () => undefined,
      insertMovementEvent: async () => undefined,
      updateSyncState: async () => undefined,
      recordAuditEvent: async () => undefined,
    };
    await expect(
      syncPeopleFeed(makeLockDb(), makeDeadman(false), {
        fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee()] },
        queries,
        expectedRawFields: EXPECTED_RAW_FIELDS,
        normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
      }),
    ).rejects.toThrow('missing deadman registration');
  });

  it('baseline sync retains employee, audit and success writes without lifecycle events', async () => {
    const writes: string[] = [];
    const audits: Array<{ action_code: number; actor_kind_code: number; service_identity_code: number }> = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [], getExistingPersonId: async () => null,
      upsertEmployee: async () => { writes.push('employee'); },
      markMissing: async () => { writes.push('missing'); },
      insertMovementEvent: async () => { writes.push('event'); },
      updateSyncState: async () => { writes.push('sync-state'); },
      recordAuditEvent: async (input) => {
        writes.push('audit');
        audits.push({
          action_code: input.action_code,
          actor_kind_code: input.actor_kind_code,
          service_identity_code: input.service_identity_code,
        });
      },
    };
    const result = await syncPeopleFeed(makeLockDb(), makeDeadman(), {
      baseline: true, fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee()] },
      queries, expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    });
    expect(writes).toEqual(['employee', 'audit', 'sync-state']);
    expect(audits).toEqual([{ action_code: 100, actor_kind_code: 20, service_identity_code: 10 }]);
    expect(result.records_synced).toBe(1);
  });

  it('a clean bootstrap run upserts the pulled employee, emits a joiner event, and writes sync_state within the run', async () => {
    const upserts: Array<{ person_id: string }> = [];
    const events: Array<{ event_type: string; person_id: string }> = [];
    let syncState: { records_synced: number; status: string } | undefined;
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [],
      getExistingPersonId: async () => null,
      upsertEmployee: async (row) => {
        upserts.push({ person_id: row.person_id });
      },
      markMissing: async () => undefined,
      insertMovementEvent: async (row) => {
        events.push({ event_type: row.event_type, person_id: row.person_id });
      },
      updateSyncState: async (row) => {
        syncState = { records_synced: row.records_synced, status: row.status };
      },
      recordAuditEvent: async () => undefined,
    };

    const result = await syncPeopleFeed(makeLockDb(), makeDeadman(), {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee()] },
      queries,
      expectedRawFields: EXPECTED_RAW_FIELDS,
      normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    });

    expect(result.stamped_deadman).toBe(true);
    expect(result.failed_item_count).toBe(0);
    expect(result.records_synced).toBe(1);
    expect(upserts).toEqual([{ person_id: expect.any(String) }]);
    expect(events).toEqual([{ event_type: 'joiner', person_id: upserts[0]!.person_id }]);
    expect(syncState).toEqual({ records_synced: 1, status: 'ok' });
  });

  it('a poison snapshot item aborts before subsequent writes or success', async () => {
    const upserts: string[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [],
      getExistingPersonId: async () => null,
      upsertEmployee: async (row) => {
        if (row.hrms_employee_id === 'DB-BAD') {
          throw new Error('poison row');
        }
        upserts.push(row.person_id);
      },
      markMissing: async () => undefined,
      insertMovementEvent: async () => undefined,
      updateSyncState: async () => undefined,
      recordAuditEvent: async () => undefined,
    };
    await expect(syncPeopleFeed(makeLockDb(), makeDeadman(), {
      fetcher: {
        fetchEmployeeMasterSnapshot: async () => [rawEmployee({ employee_id: 'DB-BAD' }), rawEmployee({ employee_id: 'DB-GOOD' })],
      },
      queries,
      expectedRawFields: EXPECTED_RAW_FIELDS,
      normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    })).rejects.toThrow('poison row');
    expect(upserts).toEqual([]);
  });
  it('audits complete normalized before/after images with identifying values redacted', async () => {
    const previous = { ...normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1'), absent_syncs: 0 };
    const audits: string[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [previous], getExistingPersonId: async () => 'p1',
      upsertEmployee: async () => undefined, markMissing: async () => undefined,
      insertMovementEvent: async () => undefined, updateSyncState: async () => undefined,
      recordAuditEvent: async (event) => { audits.push(serializeAuditDelta(event.delta)); },
    };
    await syncPeopleFeed(makeLockDb(), makeDeadman(), {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee({ designation: 'Lead Engineer', office_city: 'Mumbai' })] },
      queries, expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    });
    const audit = JSON.parse(audits[0]!);
    expect(Object.keys(audit.after).sort()).toEqual(Object.keys(previous).sort());
    expect(audit.before.designation).toBe(previous.designation);
    expect(audit.after.designation).toBe('Lead Engineer');
    expect(audit.before.office_city).toBe(previous.office_city);
    expect(audit.after.office_city).toBe('Mumbai');
    expect(audit.after.first_name).toBe('[REDACTED]');
    expect(audit.after.company_email).toBe('[REDACTED]');
    expect(audits[0]).not.toContain(previous.company_email!);
    expect(audits[0]).not.toContain('personal_email_id');
    expect(audits[0]).not.toContain('date_of_birth');
  });

  it('refuses a recycled exited identity before any employee, audit or success write', async () => {
    const previous = { ...normalizeRawEmployee(rawEmployee(), { rawFieldNameFor: RAW_FIELD_NAMES }, 'p1'), status: 'exited' as const, absent_syncs: 0 };
    const writes: string[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [previous], getExistingPersonId: async () => 'p1',
      upsertEmployee: async () => { writes.push('employee'); }, markMissing: async () => { writes.push('missing'); },
      insertMovementEvent: async () => { writes.push('event'); }, updateSyncState: async () => { writes.push('success'); },
      recordAuditEvent: async () => { writes.push('audit'); },
    };
    await expect(syncPeopleFeed(makeLockDb(), makeDeadman(), {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee({ first_name: 'Different', date_of_joining: '2026-09-05' })] },
      queries, expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    })).rejects.toThrow('rejoin identity changed or lacks corroboration');
    expect(writes).toEqual([]);
  });

  it('rejects duplicate incoming IDs before any write', async () => {
    const writes: string[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [], getExistingPersonId: async () => null,
      upsertEmployee: async () => { writes.push('employee'); },
      markMissing: async () => { writes.push('missing'); },
      insertMovementEvent: async () => { writes.push('event'); },
      updateSyncState: async () => { writes.push('success'); },
      recordAuditEvent: async () => { writes.push('audit'); },
    };
    await expect(syncPeopleFeed(makeLockDb(), makeDeadman(), {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee(), rawEmployee()] },
      queries, expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    })).rejects.toThrow('duplicate hrms employee ID');
    expect(writes).toEqual([]);
  });

  it.each(['employee', 'audit', 'event', 'success'])('rolls back the snapshot on %s failure and never stamps', async (failAt) => {
    const committed: string[] = [];
    let pending: string[] = [];
    const write = async (kind: string) => {
      if (kind === failAt) throw new Error('snapshot write failed');
      pending.push(kind);
    };
    const lockDb: JobRunnerDb = {
      withAdvisoryLock: async (_key, fn) => fn(),
      transaction: async (fn) => { const result = await fn(); committed.push(...pending); return result; },
      recordJobItemError: async () => { throw new Error('must not isolate snapshot failures'); },
    };
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [], getExistingPersonId: async () => null,
      upsertEmployee: async () => write('employee'), markMissing: async () => write('missing'),
      insertMovementEvent: async () => write('event'), updateSyncState: async () => write('success'),
      recordAuditEvent: async () => write('audit'),
    };
    await expect(syncPeopleFeed(lockDb, { isRegistered: async () => true, stampSuccess: async () => { committed.push('stamp'); } }, {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee()] }, queries,
      expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    })).rejects.toThrow('snapshot write failed');
    expect(committed).toEqual([]);
  });

  it('marks second absence exited, emits once, and leaves third absence alone', async () => {
    let previous: PreviousEmployeeSnapshotRow = { person_id: 'p1', status: 'missing', absent_syncs: 1 };
    const events: string[] = [];
    const absenceAudits: unknown[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [previous, { person_id: 'p2', status: 'pending', absent_syncs: 0 }], getExistingPersonId: async () => 'p2',
      upsertEmployee: async () => undefined,
      markMissing: async (person_id, absent_syncs, status = 'missing') => { previous = { person_id, absent_syncs, status }; },
      insertMovementEvent: async (event) => { events.push(event.event_type); },
      updateSyncState: async () => undefined, recordAuditEvent: async (event) => { if (event.entity_id === 'p1') absenceAudits.push(event.delta); },
    };
    const deps = { fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee({ employee_status: 'Pending' })] }, queries,
      expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES } };
    await syncPeopleFeed(makeLockDb(), makeDeadman(), deps);
    expect(previous.status).toBe('exited');
    await syncPeopleFeed(makeLockDb(), makeDeadman(), deps);
    expect(events).toEqual(['leaver']);
    expect(absenceAudits).toEqual([{ before: { person_id: 'p1', status: 'missing', absent_syncs: 1 }, after: { person_id: 'p1', status: 'exited', absent_syncs: 2 } }]);
  });

  it('preserves person IDs and lifecycle event count across identical snapshot reruns', async () => {
    const stored = new Map<string, NormalizedEmployeeRow>();
    const events: string[] = [];
    const successCounts: number[] = [];
    const queries: hrmsSyncQueries = {
      getAllPreviousRows: async () => [...stored.values()].map((row) => ({ ...row, absent_syncs: 0 })),
      getExistingPersonId: async (id) => stored.get(id)?.person_id ?? null,
      upsertEmployee: async (row) => { stored.set(row.hrms_employee_id, row); },
      markMissing: async () => undefined,
      insertMovementEvent: async (event) => { events.push(event.event_type); },
      updateSyncState: async (state) => { successCounts.push(state.records_synced); },
      recordAuditEvent: async () => undefined,
    };
    const deps = {
      fetcher: { fetchEmployeeMasterSnapshot: async () => [rawEmployee(), rawEmployee({ employee_id: 'DB-INACTIVE', employee_status: 'Inactive', date_of_exit: '2026-03-20' })] },
      queries, expectedRawFields: EXPECTED_RAW_FIELDS, normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    };
    await syncPeopleFeed(makeLockDb(), makeDeadman(), deps);
    const originalIds = [...stored.values()].map((row) => row.person_id);
    const rerun = await syncPeopleFeed(makeLockDb(), makeDeadman(), deps);
    expect([...stored.values()].map((row) => row.person_id)).toEqual(originalIds);
    expect(events).toEqual(['joiner', 'leaver']);
    expect(successCounts).toEqual([2, 2]);
    expect(rerun.records_synced).toBe(2);
  });

});


describe('hrms-sync: read-only snapshot preparation', () => {
  const deps = {
    expectedRawFields: EXPECTED_RAW_FIELDS,
    normalize: { rawFieldNameFor: RAW_FIELD_NAMES },
    getExistingPersonId: async () => 'existing-person',
  };

  it('returns normalized rows and plans with only identity reads', async () => {
    const { normalizedRows, actions } = await preparehrmsSnapshot([rawEmployee({ last_name: null })], [], deps);
    expect(normalizedRows[0]?.person_id).toBe('existing-person');
    expect(normalizedRows[0]?.last_name).toBeNull();
    expect(actions.map((action) => action.kind)).toEqual(['upsert_employee', 'joiner_event']);
  });

  it.each([{ rows: [] }, { rows: [null] }, { rows: [42] }, { rows: [[]] }])('rejects empty or non-object snapshots before identity reads: %j', async ({ rows }) => {
    let identityReads = 0;
    await expect(preparehrmsSnapshot(rows as unknown as Parameters<typeof preparehrmsSnapshot>[0], [], {
      ...deps, getExistingPersonId: async () => { identityReads += 1; return null; },
    })).rejects.toThrow(hrmsShapeError);
    expect(identityReads).toBe(0);
  });

  it('rejects duplicate IDs during preparation', async () => {
    await expect(preparehrmsSnapshot([rawEmployee(), rawEmployee()], [], deps)).rejects.toThrow('duplicate hrms employee ID');
  });

  it.each([42, {}, [], false, undefined])('rejects invalid surname type: %j', async (last_name) => {
    await expect(preparehrmsSnapshot([rawEmployee({ last_name })], [], deps)).rejects.toThrow('invalid optional field');
  });

  it.each(['2026-02-29', '2026-13-01', '2026-01-32', '0000-01-01', '2026-2-01', '01/02/2026'])('rejects invalid or unverified date format: %s', async (date_of_joining) => {
    await expect(preparehrmsSnapshot([rawEmployee({ date_of_joining })], [], deps)).rejects.toThrow(hrmsShapeError);
  });

  describe('row quarantine (2026-10-25)', () => {
    const feed = (n: number, bad: number) => Array.from({ length: n }, (_, i) => rawEmployee({
      employee_id: i < bad ? '' : `DB-${i}`, company_email_id: `p${i}@ops.example.org`, employee_status: i < bad ? 'Pending' : 'Active' }));
    const fresh = { ...deps, getExistingPersonId: async () => null };
    // Exited filler keeps the count breakers quiet; exited people are never absence-counted.
    const filler = Array.from({ length: 38 }, (_, i) => ({ person_id: `x${i}`, status: 'exited' as const, absent_syncs: 0 }));

    it('quarantines a row missing employee_id and syncs the rest', async () => {
      const { normalizedRows, quarantined } = await preparehrmsSnapshot(feed(40, 1), [], fresh);
      expect(normalizedRows).toHaveLength(39);
      expect(quarantined).toEqual([{ row_index: 0, reason: "hrms feed row missing required field 'hrms_employee_id'",
        employee_status: 'Pending', company_email: 'p0@ops.example.org', hrms_employee_id: null }]);
    });

    it(`aborts when more than ${QUARANTINE_MAX_RATIO * 100}% of the feed is quarantined`, async () => {
      await expect(preparehrmsSnapshot(feed(40, 3), [], fresh)).rejects.toThrow('quarantine guard tripped');
    });

    it('never counts a quarantined person as absent, matched by email', async () => {
      const previous = [
        { person_id: 'q', status: 'active' as const, absent_syncs: 1, company_email: 'P0@ops.example.org' },
        { person_id: 'gone', status: 'active' as const, absent_syncs: 1, company_email: 'staff15@ops.example.org' }, ...filler,
      ];
      const { actions } = await preparehrmsSnapshot(feed(40, 1), previous, fresh);
      expect(actions.some((a) => a.person_id === 'q' && a.kind !== 'upsert_employee')).toBe(false);
      expect(actions).toContainEqual({ kind: 'absence_leaver_event', person_id: 'gone', absent_syncs: 2 });
    });

    it('protects every absent person when a quarantined row has no email or id', async () => {
      const rows = feed(40, 1); rows[0] = { ...rows[0], company_email_id: '' };
      const { actions } = await preparehrmsSnapshot(rows, [{ person_id: 'gone', status: 'active', absent_syncs: 1 }, ...filler], fresh);
      expect(actions.filter((a) => a.kind === 'absence_leaver_event' || a.kind === 'mark_missing')).toEqual([]);
    });
  });

  it('accepts leap dates and null/empty optional dates', async () => {
    const { normalizedRows } = await preparehrmsSnapshot([rawEmployee({ date_of_joining: '2024-02-29', date_of_exit: '' })], [], deps);
    expect(normalizedRows[0]?.date_of_joining).toBe('2024-02-29');
    expect(normalizedRows[0]?.date_of_exit).toBeNull();
  });
});
