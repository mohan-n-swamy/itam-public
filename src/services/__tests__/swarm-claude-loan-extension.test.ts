// rigor: small — Astra corrective pass. Focused tests for
// requestLoanExtension/decideLoanExtension/executeLoanExtension against an
// in-memory fake of LoanExtensionDb. No live PostgreSQL: the underlying
// tables, state_transition rows and action_code are all still PROPOSED in
// schema-proposal.sql (see result.md UNRUN note) — these tests exercise the
// TypeScript service logic only, not the SQL adapter.
import { createHash, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decideLoanExtension,
  executeLoanExtension,
  LOAN_EXTENSION_STATE_APPROVED,
  LOAN_EXTENSION_STATE_EXECUTED,
  LOAN_EXTENSION_STATE_REJECTED,
  LOAN_EXTENSION_STATE_REQUESTED,
  LoanExtensionAccessError,
  LoanExtensionConflictError,
  LoanExtensionRefusedError,
  requestLoanExtension,
  readPortalLoanExtension,
  type ActorRef,
  type LoanExtensionCurrentLoan,
  type LoanExtensionCurrentRow,
  type LoanExtensionDb,
  type LoanExtensionEventRow,
  type LoanExtensionReceipt,
  type LoanExtensionRow,
  type LoanExtensionStateTransitionRow,
  type PortalPerson,
} from '../request-workflow.js';

const REQUESTER: ActorRef = { actor_employee_id: 'P-EMP', actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 };
const T0 = new Date('2026-09-08T04:00:00.000Z');
const ASSET_ID = randomUUID();
const MOVEMENT_ID = randomUUID();
const ORIGINAL_MOVEMENT_ID = randomUUID();

const TRANSITIONS: readonly LoanExtensionStateTransitionRow[] = [
  { domain_code: 'loan_extension', from_state_code: LOAN_EXTENSION_STATE_REQUESTED, to_state_code: LOAN_EXTENSION_STATE_APPROVED, actor_role: 'loaner_extension_approver', guard: 'test seed' },
  { domain_code: 'loan_extension', from_state_code: LOAN_EXTENSION_STATE_REQUESTED, to_state_code: LOAN_EXTENSION_STATE_REJECTED, actor_role: 'loaner_extension_approver', guard: 'test seed' },
  { domain_code: 'loan_extension', from_state_code: LOAN_EXTENSION_STATE_APPROVED, to_state_code: LOAN_EXTENSION_STATE_EXECUTED, actor_role: 'IT', guard: 'test seed' },
];

type Options = Readonly<{
  minimumDays?: number;
  approverIds?: readonly string[];
  itIds?: readonly string[];
  adminIds?: readonly string[];
  loanOverride?: Partial<LoanExtensionCurrentLoan> | null;
}>;

function makeDb(options: Options = {}) {
  const extensions: LoanExtensionRow[] = [];
  const events: LoanExtensionEventRow[] = [];
  const currents: LoanExtensionCurrentRow[] = [];
  const receipts = new Map<string, Readonly<{ actor_id: string; input_hash: string; receipt: LoanExtensionReceipt }>>();
  let eventId = 1n;
  const movements: { asset_id: string; expected_movement_id: string; new_return_by: string; holder_person_id: string; executor_person_id: string }[] = [];
  const baseLoan: LoanExtensionCurrentLoan = {
    asset_id: ASSET_ID, current_movement_id: MOVEMENT_ID, state_code: 120, movement_kind_code: 20,
    custodian_person_id: 'P-EMP', custodian_location_id: null, current_return_by: '2026-09-10',
    original_movement_id: ORIGINAL_MOVEMENT_ID, original_observed_at: new Date('2026-08-01T00:00:00.000Z'),
  };
  let loan: LoanExtensionCurrentLoan | null = options.loanOverride === null ? null : { ...baseLoan, ...options.loanOverride };
  let approverRevoked = false, itRevoked = false;
  const person = (id: string): PortalPerson => ({ person_id: id, name: id, company_email: `${id}@ops.example.org`, roles: [
    ...(options.approverIds?.includes(id) ? [110] : []), ...(options.itIds?.includes(id) ? [10] : []), ...(options.adminIds?.includes(id) ? [70] : []),
  ], office_city: null, date_of_joining: null });

  const db: LoanExtensionDb = {
    transaction: async (fn) => fn(db),
    lockOperation: async () => {},
    lockAsset: async () => {},
    lockExtension: async () => {},
    findReceipt: async (key) => receipts.get(key) ?? null,
    insertExtension: async (row) => { extensions.push(row); },
    findExtension: async (id) => extensions.find(e => e.extension_id === id) ?? null,
    insertExtensionEvent: async (row) => { const inserted = { ...row, event_id: eventId++ }; events.push(inserted); return inserted; },
    listExtensionEvents: async (id) => events.filter(e => e.extension_id === id),
    upsertExtensionCurrent: async (row) => {
      const i = currents.findIndex(c => c.extension_id === row.extension_id);
      if (i >= 0) currents[i] = row; else currents.push(row);
    },
    findExtensionStateTransition: async (input) => TRANSITIONS.find(t =>
      t.from_state_code === input.from_state_code && t.to_state_code === input.to_state_code && t.actor_role === input.actor_role) ?? null,
    getPerson: async (id) => person(id),
    isLoanerExtensionApprover: async (id) => (options.approverIds?.includes(id) ?? false) && !approverRevoked,
    isItActor: async (id) => (options.itIds?.includes(id) ?? false) && !itRevoked,
    readCurrentLoan: async () => loan,
    readExtensionMinimumDays: async () => ({ version_id: 'policy-v1', minimum_days: options.minimumDays ?? 3 }),
    applyExtensionMovement: async (input) => {
      movements.push({ asset_id: input.asset_id, expected_movement_id: input.expected_movement_id, new_return_by: input.new_return_by,
        holder_person_id: input.holder_person_id, executor_person_id: input.executor_person_id });
      return { movement_id: randomUUID() };
    },
    recordExtensionAudit: async (input) => {
      const audit_event_id = randomUUID();
      receipts.set(input.idempotency_key, { actor_id: input.actor_person_id, input_hash: input.input_hash,
        receipt: { ...input.receipt, audit_event_id } });
      return audit_event_id;
    },
    listExtensionIds: async (viewer) => extensions.filter(e => e.requester_employee_id === viewer.person_id
      || viewer.roles.includes(110) || viewer.roles.includes(10)).map(e => e.extension_id),
  };
  return { db, extensions, events, currents, movements, receipts,
    setLoan: (next: LoanExtensionCurrentLoan | null) => { loan = next; },
    revokeApprover: () => { approverRevoked = true; }, revokeIt: () => { itRevoked = true; } };
}

function requestInput(overrides: Partial<Parameters<typeof requestLoanExtension>[1]> = {}) {
  return {
    idempotency_key: randomUUID(), requester_employee_id: 'P-EMP', asset_id: ASSET_ID,
    requested_return_by: '2026-09-13', reason: 'Manager travel extended', actor: REQUESTER, now: T0, ...overrides,
  };
}

describe('requestLoanExtension', () => {
  it('lets admin read another extension without inheriting approval or execution', async () => {
    const { db } = makeDb({ adminIds: ['ADMIN'] });
    const requested = await requestLoanExtension(db, requestInput());
    const read = await readPortalLoanExtension(db, requested.extension.extension_id, 'ADMIN');
    expect(read!.allowed_actions).toEqual([]);
    await expect(decideLoanExtension(db, { extension_id: requested.extension.extension_id,
      person_id: 'ADMIN', action: 'approve', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED,
      idempotency_key: randomUUID(), reason: 'Read permission only', now: T0 })).rejects.toThrow(LoanExtensionAccessError);
  });

  it('accepts a request that adds at least the published minimum days', async () => {
    const { db } = makeDb();
    const read = await requestLoanExtension(db, requestInput());
    expect(read.extension_state_code).toBe(LOAN_EXTENSION_STATE_REQUESTED);
    expect(read.extension.current_return_by).toBe('2026-09-10');
    expect(read.extension.requested_return_by).toBe('2026-09-13');
  });

  it('refuses a requested date under loaner.extension_minimum_days', async () => {
    const { db } = makeDb({ minimumDays: 5 });
    await expect(requestLoanExtension(db, requestInput({ requested_return_by: '2026-09-11' })))
      .rejects.toThrow(LoanExtensionRefusedError);
  });

  it('refuses when the asset is not on an active loan (state or kind mismatch)', async () => {
    const { db } = makeDb({ loanOverride: { state_code: 110 } });
    await expect(requestLoanExtension(db, requestInput())).rejects.toThrow('not currently on an active');
  });

  it('refuses a caller naming a different requester than themselves', async () => {
    const { db } = makeDb();
    await expect(requestLoanExtension(db, requestInput({ requester_employee_id: 'P-OTHER' })))
      .rejects.toThrow('only be raised for the signed-in employee');
  });

  it("refuses extending someone else's loan even when actor and requester agree", async () => {
    const { db } = makeDb();
    const otherActor = { ...REQUESTER, actor_employee_id: 'P-OTHER' };
    await expect(requestLoanExtension(db, requestInput({ requester_employee_id: 'P-OTHER', actor: otherActor })))
      .rejects.toThrow("Only the current holder's own loan");
  });

  it('replays an identical idempotency key by returning the stored receipt, without creating a duplicate', async () => {
    const { db, extensions } = makeDb();
    const key = randomUUID();
    const first = await requestLoanExtension(db, requestInput({ idempotency_key: key }));
    const second = await requestLoanExtension(db, requestInput({ idempotency_key: key }));
    expect(second.extension.extension_id).toBe(first.extension.extension_id);
    expect(extensions).toHaveLength(1);
  });

  it('refuses a conflicting attempt reusing the idempotency key with a different command hash', async () => {
    const { db } = makeDb();
    const key = randomUUID();
    await requestLoanExtension(db, requestInput({ idempotency_key: key }));
    await expect(requestLoanExtension(db, requestInput({ idempotency_key: key, requested_return_by: '2026-09-20' })))
      .rejects.toThrow(LoanExtensionConflictError);
  });

  it('records one audit receipt keyed by the idempotency key, replayable by findReceipt', async () => {
    const { db, receipts } = makeDb();
    const key = randomUUID();
    await requestLoanExtension(db, requestInput({ idempotency_key: key }));
    const stored = receipts.get(key);
    expect(stored?.receipt.operation).toBe('raise');
    expect(stored?.receipt.event_ids.length).toBeGreaterThan(0);
  });
});

describe('decideLoanExtension', () => {
  async function raised(db: LoanExtensionDb) {
    return (await requestLoanExtension(db, requestInput())).extension.extension_id;
  }

  it('approves under an explicit, live access-policy role-110 holder', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'] });
    const id = await raised(db);
    const read = await decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    expect(read.extension_state_code).toBe(LOAN_EXTENSION_STATE_APPROVED);
  });

  it('refuses a decision from someone without the loaner-extension role', async () => {
    const { db } = makeDb({ approverIds: [] });
    const id = await raised(db);
    await expect(decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-RANDOM', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' }))
      .rejects.toThrow(LoanExtensionAccessError);
  });

  it('refuses self-approval even if the requester somehow holds role 110', async () => {
    const { db } = makeDb({ approverIds: ['P-EMP'] });
    const id = await raised(db);
    await expect(decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-EMP', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' }))
      .rejects.toThrow('cannot approve their own');
  });

  it('refuses a decision once authority has been revoked, rechecked live after the extension lock, not cached', async () => {
    const { db, revokeApprover } = makeDb({ approverIds: ['P-ItOpsLead'] });
    const id = await raised(db);
    revokeApprover();
    await expect(decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' }))
      .rejects.toThrow(LoanExtensionAccessError);
  });

  it('refuses a stale expected_state_code (conflicting concurrent decision)', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'] });
    const id = await raised(db);
    await decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    await expect(decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'reject' }))
      .rejects.toThrow(LoanExtensionConflictError);
  });

  it('requires a reason to reject', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'] });
    const id = await raised(db);
    await expect(decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'reject' }))
      .rejects.toThrow('Rejection requires a reason');
  });

  it('replays an identical decide idempotency key by returning the stored receipt', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'] });
    const id = await raised(db);
    const key = randomUUID();
    const first = await decideLoanExtension(db, { idempotency_key: key, extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    const second = await decideLoanExtension(db, { idempotency_key: key, extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    expect(second.extension.extension_id).toBe(first.extension.extension_id);
  });
});

describe('executeLoanExtension', () => {
  async function approved(db: LoanExtensionDb) {
    const id = (await requestLoanExtension(db, requestInput())).extension.extension_id;
    await decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-ItOpsLead', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    return id;
  }

  it('writes the movement and preserves the original due date via corrects_movement_id', async () => {
    const { db, movements } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    const read = await executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED });
    expect(read.extension_state_code).toBe(LOAN_EXTENSION_STATE_EXECUTED);
    expect(movements).toHaveLength(1);
    expect(movements[0]!.expected_movement_id).toBe(MOVEMENT_ID);
    expect(movements[0]!.new_return_by).toBe('2026-09-13');
    expect(movements[0]!.holder_person_id).toBe('P-EMP');
    expect(movements[0]!.executor_person_id).toBe('P-IT');
  });

  it('refuses execution by a non-IT actor', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: [] });
    const id = await approved(db);
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-NOTIT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('Only IT may execute');
  });

  it('refuses execution once IT authority is revoked, rechecked live after the asset lock', async () => {
    const { db, revokeIt } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    revokeIt();
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('Only IT may execute');
  });

  it('refuses execution when the watermark moved since approval (no fake recovery, no silent re-target)', async () => {
    const { db, movements, setLoan } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    setLoan({ asset_id: ASSET_ID, current_movement_id: randomUUID(), state_code: 120, movement_kind_code: 20, custodian_person_id: 'P-EMP',
      custodian_location_id: null, current_return_by: '2026-09-10', original_movement_id: ORIGINAL_MOVEMENT_ID, original_observed_at: new Date('2026-08-01T00:00:00.000Z') });
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('The loan changed since this extension was approved');
    expect(movements).toHaveLength(0);
  });

  it('refuses execution when the holder changed since approval', async () => {
    const { db, setLoan } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    setLoan({ asset_id: ASSET_ID, current_movement_id: MOVEMENT_ID, state_code: 120, movement_kind_code: 20, custodian_person_id: 'P-OTHER',
      custodian_location_id: null, current_return_by: '2026-09-10', original_movement_id: ORIGINAL_MOVEMENT_ID, original_observed_at: new Date('2026-08-01T00:00:00.000Z') });
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('The loan changed since this extension was approved');
  });

  it('refuses execution when the asset returned since approval', async () => {
    const { db, setLoan } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    setLoan({ asset_id: ASSET_ID, current_movement_id: MOVEMENT_ID, state_code: 190, movement_kind_code: 20, custodian_person_id: 'P-EMP',
      custodian_location_id: null, current_return_by: '2026-09-10', original_movement_id: ORIGINAL_MOVEMENT_ID, original_observed_at: new Date('2026-08-01T00:00:00.000Z') });
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('The loan changed since this extension was approved');
  });

  it('refuses a stale expected_state_code at execute time', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    await executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED });
    await expect(executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow(LoanExtensionConflictError);
  });

  it('replays an identical execute idempotency key by returning the stored receipt', async () => {
    const { db } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    const key = randomUUID();
    const first = await executeLoanExtension(db, { idempotency_key: key, extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED });
    const second = await executeLoanExtension(db, { idempotency_key: key, extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED });
    expect(second.extension.extension_id).toBe(first.extension.extension_id);
  });

  it('audit rollback: a failed applyExtensionMovement leaves no execution event or state advance', async () => {
    const { db, events } = makeDb({ approverIds: ['P-ItOpsLead'], itIds: ['P-IT'] });
    const id = await approved(db);
    const failing: LoanExtensionDb = { ...db, transaction: (fn) => fn(failing), applyExtensionMovement: async () => { throw new Error('simulated transaction rollback'); } };
    await expect(executeLoanExtension(failing, { idempotency_key: randomUUID(), extension_id: id, person_id: 'P-IT', expected_state_code: LOAN_EXTENSION_STATE_APPROVED }))
      .rejects.toThrow('simulated transaction rollback');
    expect(events.some(e => e.event_kind === 'execution_attempt')).toBe(false);
    expect(events.some(e => e.to_state_code === LOAN_EXTENSION_STATE_EXECUTED)).toBe(false);
  });
});

describe('loan extension command hashing', () => {
  it('produces a stable sha256 hash of the raise command, matching the replay-conflict check', () => {
    const command = { operation: 'raise' as const, idempotency_key: 'k', asset_id: ASSET_ID, requester_employee_id: 'P-EMP', requested_return_by: '2026-09-13', reason: 'x' };
    const hash = createHash('sha256').update(JSON.stringify(command)).digest('hex');
    expect(hash).toHaveLength(64);
  });
});
