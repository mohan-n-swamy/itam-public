// provisional-person — focused service tests for the R24/R26 confirmation
// lane (swarm lane kimi-r24, 2026-09-08). In-memory fakes implement the
// ProvisionalTx seam exactly like request-workflow.test.ts fakes
// RequestWorkflowDb; every fixture is synthetic and disposable. Contract:
// .session/itam-operational-launch/deploy-next/r24-contract.md.

import { describe, expect, it } from 'vitest';
import type { AuditDb, AuditEventInsert } from '../audit-log.js';
import { indiaToday, parseIndiaDate } from '../../shared/india-time.js';
import {
  ACCESS_ROLE_IT,
  AUDIT_ACTION_CONFIRM_PROVISIONAL,
  AUDIT_ENTITY_PROVISIONAL_PERSON,
  assertProvisionalInput,
  confirmReconciliation,
  listReconciliationQueue,
  ProvisionalAccessError,
  ProvisionalConflictError,
  ProvisionalInputError,
  ProvisionalNotFoundError,
  type ConfirmReconciliationInput,
  type ProvisionalDb,
  type ProvisionalPersonRow,
  type ProvisionalTx,
} from '../provisional-person.js';

type PersonFixture = Readonly<{
  person_id: string;
  status: string;
  date_of_exit: string | null;
  hrms_employee_id: string | null;
  roles: readonly number[];
}>;

const NOW = new Date('2026-09-08T04:00:00.000Z'); // 09:30 IST
const INDIA_TODAY = indiaToday(NOW);

const IT_ACTOR: PersonFixture = {
  person_id: 'P-IT', status: 'active', date_of_exit: null,
  hrms_employee_id: 'DBX-IT', roles: [ACCESS_ROLE_IT],
};
const MANAGER: PersonFixture = {
  person_id: 'P-MGR', status: 'active', date_of_exit: null,
  hrms_employee_id: 'DBX-MGR', roles: [],
};
const OUTSIDER: PersonFixture = {
  person_id: 'P-OUT', status: 'active', date_of_exit: null,
  hrms_employee_id: 'DBX-OUT', roles: [],
};
const JOINER: PersonFixture = {
  person_id: 'P-JOINER', status: 'pending', date_of_exit: null,
  hrms_employee_id: 'DBX-100', roles: [],
};

const PROVISIONAL_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROVISIONAL_ID_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function pendingRow(overrides: Partial<ProvisionalPersonRow> = {}): ProvisionalPersonRow {
  return {
    provisional_id: PROVISIONAL_ID,
    full_name: 'Joiner Example',
    start_date: '2026-09-14',
    role_text: 'Support Engineer',
    level_text: null,
    location_text: 'Bengaluru',
    hiring_manager_person_id: MANAGER.person_id,
    created_by_person_id: IT_ACTOR.person_id,
    reconciled_person_id: null,
    confirmed_by_person_id: null,
    confirmed_at: null,
    confirmation_key: null,
    confirmed_hrms_employee_id: null,
    confirm_audit_event_id: null,
    created_at: NOW,
    ...overrides,
  };
}

type MemoryDb = ProvisionalDb &
  Readonly<{
    provisionals: ProvisionalPersonRow[];
    auditRows: AuditEventInsert[];
  }>;

function makeDb(fixture: Readonly<{
  people: readonly PersonFixture[];
  provisionals?: ProvisionalPersonRow[];
  feedFresh?: boolean;
}>): MemoryDb {
  const provisionals: ProvisionalPersonRow[] = [...(fixture.provisionals ?? [])];
  const auditRows: AuditEventInsert[] = [];
  const feedFresh = fixture.feedFresh ?? true;

  const audit: AuditDb = {
    insertAuditEvent: async (row: AuditEventInsert): Promise<void> => {
      auditRows.push(row);
    },
    lookupServiceIdentityCode: async () => null,
  };

  const tx: ProvisionalTx = {
    lockConfirmation: async () => {},
    lockProvisionalRow: async (provisional_id) =>
      provisionals.find(p => p.provisional_id === provisional_id) ?? null,
    findByConfirmationKey: async (key) =>
      provisionals.find(p => p.confirmation_key === key) ?? null,
    lockConfirmationParties: async ({ actor_person_id, hrms_employee_id }) => {
      const actor = fixture.people.find(p => p.person_id === actor_person_id) ?? null;
      return {
        actor: actor
          ? { person_id: actor.person_id, status: actor.status, date_of_exit: actor.date_of_exit }
          : null,
        targets: fixture.people
          .filter(p => p.hrms_employee_id === hrms_employee_id)
          .map(p => ({ person_id: p.person_id, status: p.status, date_of_exit: p.date_of_exit })),
        actor_roles: actor?.roles ?? [],
        feed_fresh: feedFresh,
      };
    },
    readEligibleActor: async (person_id) => {
      const p = fixture.people.find(candidate => candidate.person_id === person_id);
      if (!p || p.status !== 'active' || !feedFresh) return null;
      if (p.date_of_exit !== null && p.date_of_exit < INDIA_TODAY) return null;
      return { person_id: p.person_id, roles: p.roles };
    },
    applyConfirmation: async (row) => {
      const index = provisionals.findIndex(
        p => p.provisional_id === row.provisional_id && p.reconciled_person_id === null,
      );
      if (index === -1) throw new Error('fake applyConfirmation: row missing or already reconciled');
      provisionals[index] = {
        ...provisionals[index]!,
        reconciled_person_id: row.reconciled_person_id,
        confirmed_by_person_id: row.confirmed_by_person_id,
        confirmed_at: row.confirmed_at,
        confirmation_key: row.confirmation_key,
        confirmed_hrms_employee_id: row.confirmed_hrms_employee_id,
        confirm_audit_event_id: row.confirm_audit_event_id,
      };
    },
    listPending: async (scope) =>
      provisionals.filter(
        p => p.reconciled_person_id === null && (scope.it || p.hiring_manager_person_id === scope.person_id),
      ),
    insertProvisional: async (row) => {
      provisionals.push({
        provisional_id: row.provisional_id,
        ...row.input,
        created_by_person_id: row.created_by_person_id,
        reconciled_person_id: null,
        confirmed_by_person_id: null,
        confirmed_at: null,
        confirmation_key: null,
        confirmed_hrms_employee_id: null,
        confirm_audit_event_id: null,
        created_at: row.created_at,
      });
    },
    audit,
  };

  return {
    provisionals,
    auditRows,
    transaction: async <T>(fn: (inner: ProvisionalTx) => Promise<T>): Promise<T> => fn(tx),
  };
}

function confirmInput(overrides: Partial<ConfirmReconciliationInput> = {}): ConfirmReconciliationInput {
  return {
    provisional_id: PROVISIONAL_ID,
    hrms_employee_id: 'DBX-100',
    idempotency_key: 'confirm-key-1',
    actor_person_id: IT_ACTOR.person_id,
    now: NOW,
    ...overrides,
  };
}

describe('assertProvisionalInput', () => {
  const base = {
    full_name: 'Joiner Example',
    start_date: '2026-09-14',
    role_text: null,
    level_text: null,
    location_text: 'Bengaluru',
    hiring_manager_person_id: MANAGER.person_id,
  };

  it('accepts the six S1 fields', () => {
    expect(() => assertProvisionalInput(base)).not.toThrow();
  });

  it('rejects a rollover calendar date before SQL (core-feedback §8)', () => {
    expect(() => parseIndiaDate('2026-02-31')).toThrow();
    expect(() => assertProvisionalInput({ ...base, start_date: '2026-02-31' }))
      .toThrowError(ProvisionalInputError);
  });

  it('accepts a real leap day', () => {
    expect(() => parseIndiaDate('2024-02-29')).not.toThrow();
    expect(() => assertProvisionalInput({ ...base, start_date: '2024-02-29' })).not.toThrow();
  });

  it('rejects any email or unknown field (R26)', () => {
    expect(() => assertProvisionalInput({ ...base, personal_email: 'a@b.c' } as never))
      .toThrowError(ProvisionalInputError);
    expect(() => assertProvisionalInput({ ...base, company_email: 'a@ops.example.org' } as never))
      .toThrowError(ProvisionalInputError);
  });

  it('rejects a blank or oversize name', () => {
    expect(() => assertProvisionalInput({ ...base, full_name: '  ' })).toThrowError(ProvisionalInputError);
    expect(() => assertProvisionalInput({ ...base, full_name: 'x'.repeat(201) }))
      .toThrowError(ProvisionalInputError);
  });
});

describe('confirmReconciliation', () => {
  it('confirms a fresh exact-id match and stores the immutable receipt sextet', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    const receipt = await confirmReconciliation(db, confirmInput());

    expect(receipt.replayed).toBe(false);
    expect(receipt.reconciled_person_id).toBe(JOINER.person_id);
    expect(receipt.confirmed_by_person_id).toBe(IT_ACTOR.person_id);
    expect(receipt.confirmed_at).toEqual(NOW);
    expect(receipt.confirmed_hrms_employee_id).toBe('DBX-100');

    const stored = db.provisionals[0]!;
    expect(stored.reconciled_person_id).toBe(JOINER.person_id);
    expect(stored.confirm_audit_event_id).toBe(receipt.audit_event_id);
    expect(stored.confirmation_key).toBe('confirm-key-1');
    expect(stored.confirmed_hrms_employee_id).toBe('DBX-100');

    expect(db.auditRows).toHaveLength(1);
    const audit = db.auditRows[0]!;
    expect(audit.action_code).toBe(AUDIT_ACTION_CONFIRM_PROVISIONAL);
    expect(audit.entity_type_code).toBe(AUDIT_ENTITY_PROVISIONAL_PERSON);
    expect(audit.entity_id).toBe(PROVISIONAL_ID);
    expect(audit.actor_person_id).toBe(IT_ACTOR.person_id);
    const delta = JSON.parse(audit.delta) as { after: Record<string, unknown> };
    expect(delta.after.reconciled_person_id).toBe(JOINER.person_id);
    expect(delta.after.confirmed_hrms_employee_id).toBe('DBX-100');
  });

  it('returns the STORED receipt on identical replay and writes nothing new', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    const first = await confirmReconciliation(db, confirmInput());
    const second = await confirmReconciliation(db, confirmInput());

    expect(second.replayed).toBe(true);
    expect(second.audit_event_id).toBe(first.audit_event_id);
    expect(second.confirmed_at).toEqual(first.confirmed_at);
    expect(second.reconciled_person_id).toBe(first.reconciled_person_id);
    expect(db.auditRows).toHaveLength(1);
  });

  it('conflicts when the same key arrives with a changed employee id or actor', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    await confirmReconciliation(db, confirmInput());
    await expect(confirmReconciliation(db, confirmInput({ hrms_employee_id: 'DBX-999' })))
      .rejects.toThrowError(ProvisionalConflictError);
    await expect(confirmReconciliation(db, confirmInput({ actor_person_id: MANAGER.person_id })))
      .rejects.toThrowError(ProvisionalConflictError);
  });

  it('conflicts when the key is stored on a DIFFERENT provisional row', async () => {
    const db = makeDb({
      people: [IT_ACTOR, MANAGER, JOINER],
      provisionals: [
        pendingRow(),
        pendingRow({ provisional_id: PROVISIONAL_ID_2, confirmation_key: 'confirm-key-1',
          reconciled_person_id: JOINER.person_id, confirmed_by_person_id: IT_ACTOR.person_id,
          confirmed_at: NOW, confirmed_hrms_employee_id: 'DBX-100',
          confirm_audit_event_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }),
      ],
    });
    await expect(confirmReconciliation(db, confirmInput())).rejects.toThrowError(ProvisionalConflictError);
  });

  it('refuses a second confirmation of an already-reconciled row under a new key', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    await confirmReconciliation(db, confirmInput());
    await expect(confirmReconciliation(db, confirmInput({ idempotency_key: 'confirm-key-2' })))
      .rejects.toThrowError(ProvisionalConflictError);
  });

  it('lets two provisional rows confirm to the SAME employee (no invented uniqueness)', async () => {
    const db = makeDb({
      people: [IT_ACTOR, MANAGER, JOINER],
      provisionals: [pendingRow(), pendingRow({ provisional_id: PROVISIONAL_ID_2 })],
    });
    await confirmReconciliation(db, confirmInput());
    const second = await confirmReconciliation(db, confirmInput({
      provisional_id: PROVISIONAL_ID_2, idempotency_key: 'confirm-key-2',
    }));
    expect(second.reconciled_person_id).toBe(JOINER.person_id);
    expect(db.provisionals.every(p => p.reconciled_person_id === JOINER.person_id)).toBe(true);
  });

  it('404s on an unknown provisional row and on an unknown employee id', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    await expect(confirmReconciliation(db, confirmInput({
      provisional_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    }))).rejects.toThrowError(ProvisionalNotFoundError);
    await expect(confirmReconciliation(db, confirmInput({ hrms_employee_id: 'DBX-NONE' })))
      .rejects.toThrowError(ProvisionalNotFoundError);
    expect(db.auditRows).toHaveLength(0);
  });

  it('refuses an ambiguous employee-id match', async () => {
    const twin: PersonFixture = { ...JOINER, person_id: 'P-JOINER-2' };
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER, twin], provisionals: [pendingRow()] });
    await expect(confirmReconciliation(db, confirmInput()))
      .rejects.toThrowError(ProvisionalConflictError);
    expect(db.auditRows).toHaveLength(0);
  });

  it('refuses a target that is exited or past its India exit day', async () => {
    const exited: PersonFixture = { ...JOINER, status: 'exited' };
    const pastExit: PersonFixture = { ...JOINER, date_of_exit: '2020-01-01' };
    for (const target of [exited, pastExit]) {
      const db = makeDb({ people: [IT_ACTOR, MANAGER, target], provisionals: [pendingRow()] });
      await expect(confirmReconciliation(db, confirmInput()))
        .rejects.toThrowError(ProvisionalConflictError);
      expect(db.auditRows).toHaveLength(0);
    }
  });

  it('treats a same-day India exit as still linkable (house India-day predicate)', async () => {
    const sameDay: PersonFixture = { ...JOINER, status: 'active', date_of_exit: INDIA_TODAY };
    const db = makeDb({ people: [IT_ACTOR, MANAGER, sameDay], provisionals: [pendingRow()] });
    const receipt = await confirmReconciliation(db, confirmInput());
    expect(receipt.reconciled_person_id).toBe(JOINER.person_id);
  });

  it('authorizes the exact named hiring manager without any IT role', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    const receipt = await confirmReconciliation(db, confirmInput({
      actor_person_id: MANAGER.person_id, idempotency_key: 'mgr-key',
    }));
    expect(receipt.confirmed_by_person_id).toBe(MANAGER.person_id);
  });

  it('refuses an outsider, a wrong-row manager, and writes nothing', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, OUTSIDER, JOINER], provisionals: [pendingRow()] });
    await expect(confirmReconciliation(db, confirmInput({ actor_person_id: OUTSIDER.person_id })))
      .rejects.toThrowError(ProvisionalAccessError);
    const otherManagerRow = pendingRow({ provisional_id: PROVISIONAL_ID_2,
      hiring_manager_person_id: OUTSIDER.person_id });
    const db2 = makeDb({ people: [IT_ACTOR, MANAGER, OUTSIDER, JOINER],
      provisionals: [pendingRow(), otherManagerRow] });
    // OUTSIDER is the named manager of row 2 but not of row 1.
    await expect(confirmReconciliation(db2, confirmInput({ actor_person_id: OUTSIDER.person_id })))
      .rejects.toThrowError(ProvisionalAccessError);
    expect(db.provisionals[0]!.reconciled_person_id).toBeNull();
    expect(db2.provisionals[0]!.reconciled_person_id).toBeNull();
    expect(db.auditRows).toHaveLength(0);
  });

  it('re-authorizes BEFORE replay return: a revoked or stale actor is refused even on identical replay', async () => {
    const people = [IT_ACTOR, MANAGER, JOINER];
    const db = makeDb({ people, provisionals: [pendingRow()] });
    await confirmReconciliation(db, confirmInput());

    // IT grant revoked (roles now empty) — identical replay must not bypass.
    const revoked: PersonFixture = { ...IT_ACTOR, roles: [] };
    const dbRevoked = makeDb({ people: [revoked, MANAGER, JOINER], provisionals: db.provisionals });
    await expect(confirmReconciliation(dbRevoked, confirmInput()))
      .rejects.toThrowError(ProvisionalAccessError);

    // Feed stale — identical replay must not bypass.
    const dbStale = makeDb({ people, provisionals: db.provisionals, feedFresh: false });
    await expect(confirmReconciliation(dbStale, confirmInput()))
      .rejects.toThrowError(ProvisionalAccessError);

    // Actor exited — identical replay must not bypass.
    const exited: PersonFixture = { ...IT_ACTOR, status: 'exited' };
    const dbExited = makeDb({ people: [exited, MANAGER, JOINER], provisionals: db.provisionals });
    await expect(confirmReconciliation(dbExited, confirmInput()))
      .rejects.toThrowError(ProvisionalAccessError);
  });

  it('validates input shape before touching the database', async () => {
    const db = makeDb({ people: [IT_ACTOR, MANAGER, JOINER], provisionals: [pendingRow()] });
    await expect(confirmReconciliation(db, confirmInput({ provisional_id: 'not-a-uuid' })))
      .rejects.toThrowError(ProvisionalInputError);
    await expect(confirmReconciliation(db, confirmInput({ hrms_employee_id: '  ' })))
      .rejects.toThrowError(ProvisionalInputError);
    await expect(confirmReconciliation(db, confirmInput({ idempotency_key: '' })))
      .rejects.toThrowError(ProvisionalInputError);
  });
});

describe('listReconciliationQueue', () => {
  it('scopes IT to all pending rows and a named manager to their own', async () => {
    const rows = [
      pendingRow(),
      pendingRow({ provisional_id: PROVISIONAL_ID_2, hiring_manager_person_id: OUTSIDER.person_id }),
    ];
    const db = makeDb({ people: [IT_ACTOR, MANAGER, OUTSIDER], provisionals: rows });

    const itQueue = await listReconciliationQueue(db, IT_ACTOR.person_id);
    expect(itQueue).toHaveLength(2);

    const mgrQueue = await listReconciliationQueue(db, MANAGER.person_id);
    expect(mgrQueue).toHaveLength(1);
    expect(mgrQueue[0]!.provisional_id).toBe(PROVISIONAL_ID);

    const outQueue = await listReconciliationQueue(db, OUTSIDER.person_id);
    expect(outQueue).toHaveLength(1);
    expect(outQueue[0]!.provisional_id).toBe(PROVISIONAL_ID_2);
  });

  it('refuses a reader who is not a current active employee', async () => {
    const db = makeDb({ people: [], provisionals: [pendingRow()] });
    await expect(listReconciliationQueue(db, 'P-GHOST')).rejects.toThrowError(ProvisionalAccessError);
  });
});
