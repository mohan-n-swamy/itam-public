// provisional-routes — focused HTTP tests for the R24 provisional-people
// surface (swarm lane kimi-r24, 2026-09-08): GET /api/provisional-people/queue
// and POST /api/provisional-people/:provisionalId/confirm. Fakes mirror the
// committed swarm-kimi-queues.test.ts pattern; the real provisional-person
// service functions run over an in-memory ProvisionalDb, so route + service +
// error mapping are exercised together. Every fixture is synthetic.

import Fastify, { type FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerPeopleRoutes, type PeopleRouteDeps } from '../routes/people-routes.js';
import type { AuditDb, AuditEventInsert } from '../../services/audit-log.js';
import {
  ACCESS_ROLE_IT,
  type ProvisionalDb,
  type ProvisionalPersonRow,
  type ProvisionalTx,
} from '../../services/provisional-person.js';

const NOW = new Date('2026-09-08T04:00:00.000Z');
const PROVISIONAL_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const IT = 'P-IT';
const MANAGER = 'P-MGR';
const OUTSIDER = 'P-OUT';
const JOINER = 'P-JOINER';

type PersonFixture = Readonly<{
  person_id: string; status: string; date_of_exit: string | null;
  hrms_employee_id: string | null; roles: readonly number[];
}>;

const PEOPLE: readonly PersonFixture[] = [
  { person_id: IT, status: 'active', date_of_exit: null, hrms_employee_id: 'DBX-IT', roles: [ACCESS_ROLE_IT] },
  { person_id: MANAGER, status: 'active', date_of_exit: null, hrms_employee_id: 'DBX-MGR', roles: [] },
  { person_id: OUTSIDER, status: 'active', date_of_exit: null, hrms_employee_id: 'DBX-OUT', roles: [] },
  { person_id: JOINER, status: 'pending', date_of_exit: null, hrms_employee_id: 'DBX-100', roles: [] },
];

function pendingRow(): ProvisionalPersonRow {
  return {
    provisional_id: PROVISIONAL_ID,
    full_name: 'Joiner Example',
    start_date: '2026-09-14',
    role_text: 'Support Engineer',
    level_text: null,
    location_text: 'Bengaluru',
    hiring_manager_person_id: MANAGER,
    created_by_person_id: IT,
    reconciled_person_id: null,
    confirmed_by_person_id: null,
    confirmed_at: null,
    confirmation_key: null,
    confirmed_hrms_employee_id: null,
    confirm_audit_event_id: null,
    created_at: NOW,
  };
}

function makeProvisionalDb(provisionals: ProvisionalPersonRow[]): ProvisionalDb & { auditRows: AuditEventInsert[] } {
  const auditRows: AuditEventInsert[] = [];
  const audit: AuditDb = {
    insertAuditEvent: async (row: AuditEventInsert): Promise<void> => {
      auditRows.push(row);
    },
    lookupServiceIdentityCode: async () => null,
  };
  const tx: ProvisionalTx = {
    lockConfirmation: async () => {},
    lockProvisionalRow: async (id) => provisionals.find(p => p.provisional_id === id) ?? null,
    findByConfirmationKey: async (key) => provisionals.find(p => p.confirmation_key === key) ?? null,
    lockConfirmationParties: async ({ actor_person_id, hrms_employee_id }) => {
      const actor = PEOPLE.find(p => p.person_id === actor_person_id) ?? null;
      return {
        actor: actor ? { person_id: actor.person_id, status: actor.status, date_of_exit: actor.date_of_exit } : null,
        targets: PEOPLE.filter(p => p.hrms_employee_id === hrms_employee_id)
          .map(p => ({ person_id: p.person_id, status: p.status, date_of_exit: p.date_of_exit })),
        actor_roles: actor?.roles ?? [],
        feed_fresh: true,
      };
    },
    readEligibleActor: async (person_id) => {
      const p = PEOPLE.find(candidate => candidate.person_id === person_id);
      return p && p.status === 'active' ? { person_id: p.person_id, roles: p.roles } : null;
    },
    applyConfirmation: async (row) => {
      const index = provisionals.findIndex(
        p => p.provisional_id === row.provisional_id && p.reconciled_person_id === null,
      );
      if (index === -1) throw new Error('fake applyConfirmation: row missing or already reconciled');
      provisionals[index] = { ...provisionals[index]!, ...row };
    },
    listPending: async (scope) =>
      provisionals.filter(
        p => p.reconciled_person_id === null && (scope.it || p.hiring_manager_person_id === scope.person_id),
      ),
    insertProvisional: async () => {},
    audit,
  };
  return {
    auditRows,
    transaction: async <T>(fn: (inner: ProvisionalTx) => Promise<T>): Promise<T> => fn(tx),
  };
}

/** Only the seams this lane's routes touch are real; the rest are minimal
 * stand-ins borrowed from the committed suite's shapes and never exercised. */
function baseDeps(overrides: Partial<PeopleRouteDeps> = {}): PeopleRouteDeps {
  return {
    resolvePerson: async () => IT,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    peopleDb: { findPerson: async () => null, findLatestSync: async () => null } as any,
    staleFeedBoundMs: 60_000,
    loadDueQueueInputs: async () => ({ facts: [], events: [] }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reminderDb: {} as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    feedHealth: {} as any,
    feedSources: [],
    reconciliationDb: {} as never,
    register: { findInScopeAssets: async () => [], findBySerial: async () => [] },
    discrepancyCodeTable: { codeFor: () => 10 },
    coveragePolicy: { minimumCoveragePercent: () => 0 },
    ...overrides,
  };
}

function makeApp(deps: PeopleRouteDeps): FastifyInstance {
  const app = Fastify();
  registerPeopleRoutes(app, deps);
  return app;
}

describe('GET /api/provisional-people/queue', () => {
  it('401s when the caller cannot be resolved', async () => {
    const app = makeApp(baseDeps({
      resolvePerson: async () => { throw new Error('no session'); },
      provisionalDb: makeProvisionalDb([pendingRow()]),
    }));
    const res = await app.inject({ method: 'GET', url: '/api/provisional-people/queue' });
    expect(res.statusCode).toBe(401);
  });

  it('501s NEEDS_LIVE_WIRE when the provisional seam is not mounted', async () => {
    const app = makeApp(baseDeps());
    const res = await app.inject({ method: 'GET', url: '/api/provisional-people/queue' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toMatch(/^NEEDS_LIVE_WIRE/);
  });

  it('scopes the queue: IT sees all pending, a named manager sees only their rows', async () => {
    const provisionalDb = makeProvisionalDb([pendingRow()]);
    const asIt = makeApp(baseDeps({ provisionalDb }));
    const itRes = await asIt.inject({ method: 'GET', url: '/api/provisional-people/queue' });
    expect(itRes.statusCode).toBe(200);
    expect(itRes.json().queue).toHaveLength(1);
    expect(itRes.json().queue[0].provisional_id).toBe(PROVISIONAL_ID);
    expect(itRes.json().queue[0].created_at).toBe(NOW.toISOString());

    const asManager = makeApp(baseDeps({ resolvePerson: async () => MANAGER, provisionalDb }));
    const mgrRes = await asManager.inject({ method: 'GET', url: '/api/provisional-people/queue' });
    expect(mgrRes.statusCode).toBe(200);
    expect(mgrRes.json().queue).toHaveLength(1);

    const asOutsider = makeApp(baseDeps({ resolvePerson: async () => OUTSIDER, provisionalDb }));
    const outRes = await asOutsider.inject({ method: 'GET', url: '/api/provisional-people/queue' });
    expect(outRes.statusCode).toBe(200);
    expect(outRes.json().queue).toHaveLength(0);
  });
});

describe('POST /api/provisional-people/:provisionalId/confirm', () => {
  const url = `/api/provisional-people/${PROVISIONAL_ID}/confirm`;
  const body = { hrms_employee_id: 'DBX-100', idempotency_key: 'confirm-key-1' };

  it('401s when the caller cannot be resolved', async () => {
    const app = makeApp(baseDeps({
      resolvePerson: async () => { throw new Error('no session'); },
      provisionalDb: makeProvisionalDb([pendingRow()]),
    }));
    const res = await app.inject({ method: 'POST', url, payload: body });
    expect(res.statusCode).toBe(401);
  });

  it('501s NEEDS_LIVE_WIRE when the provisional seam is not mounted', async () => {
    const app = makeApp(baseDeps());
    const res = await app.inject({ method: 'POST', url, payload: body });
    expect(res.statusCode).toBe(501);
  });

  it('422s when body fields are missing (service names the refusal, not the schema)', async () => {
    const app = makeApp(baseDeps({ provisionalDb: makeProvisionalDb([pendingRow()]) }));
    const res = await app.inject({ method: 'POST', url, payload: {} });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toBe('ProvisionalInputError');
  });

  it('404s an unknown provisional row', async () => {
    const app = makeApp(baseDeps({ provisionalDb: makeProvisionalDb([]) }));
    const res = await app.inject({ method: 'POST', url, payload: body });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('ProvisionalNotFoundError');
  });

  it('403s an outsider at the coarse gate and writes nothing', async () => {
    const rows = [pendingRow()];
    const provisionalDb = makeProvisionalDb(rows);
    const app = makeApp(baseDeps({ resolvePerson: async () => OUTSIDER, provisionalDb }));
    const res = await app.inject({ method: 'POST', url, payload: body });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('ProvisionalAccessError');
    expect(rows[0]!.reconciled_person_id).toBeNull();
    expect(provisionalDb.auditRows).toHaveLength(0);
  });

  it('confirms, returns the receipt, and replays the STORED receipt', async () => {
    const provisionalDb = makeProvisionalDb([pendingRow()]);
    const app = makeApp(baseDeps({ provisionalDb }));

    const first = await app.inject({ method: 'POST', url, payload: body });
    expect(first.statusCode).toBe(200);
    const receipt = first.json();
    expect(receipt.replayed).toBe(false);
    expect(receipt.reconciled_person_id).toBe(JOINER);
    expect(receipt.confirmed_by_person_id).toBe(IT);
    expect(receipt.confirmed_hrms_employee_id).toBe('DBX-100');
    expect(typeof receipt.audit_event_id).toBe('string');
    expect(Number.isNaN(Date.parse(receipt.confirmed_at))).toBe(false);
    expect(provisionalDb.auditRows).toHaveLength(1);

    const second = await app.inject({ method: 'POST', url, payload: body });
    expect(second.statusCode).toBe(200);
    expect(second.json().replayed).toBe(true);
    expect(second.json().audit_event_id).toBe(receipt.audit_event_id);
    expect(provisionalDb.auditRows).toHaveLength(1);
  });

  it('409s when the same key arrives with a changed employee id', async () => {
    const provisionalDb = makeProvisionalDb([pendingRow()]);
    const app = makeApp(baseDeps({ provisionalDb }));
    await app.inject({ method: 'POST', url, payload: body });
    const res = await app.inject({
      method: 'POST', url,
      payload: { hrms_employee_id: 'DBX-999', idempotency_key: 'confirm-key-1' },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error).toBe('ProvisionalConflictError');
  });

  it('lets the exact named hiring manager confirm without any IT role', async () => {
    const provisionalDb = makeProvisionalDb([pendingRow()]);
    const app = makeApp(baseDeps({ resolvePerson: async () => MANAGER, provisionalDb }));
    const res = await app.inject({ method: 'POST', url, payload: body });
    expect(res.statusCode).toBe(200);
    expect(res.json().confirmed_by_person_id).toBe(MANAGER);
  });
});
