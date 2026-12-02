import { describe, expect, it } from 'vitest';
import {
  appendApprovalEvent,
  CancellationRefusedError,
  DuplicateIdempotencyKeyError,
  ExpiryRefusedError,
  getRequestStamp,
  IllegalTransitionError,
  NoFinanceApprovalError,
  REQUEST_STATE_DRAFT,
  REQUEST_STATE_EXECUTING,
  REQUEST_STATE_EXPIRED,
  REQUEST_STATE_ISSUED,
  REQUEST_STATE_REJECTED,
  REQUEST_STATE_SUBMITTED,
  submitRequest,
  transition,
  type ActorRef,
  type ItamRequestRow,
  type RequestCurrentRow,
  type RequestEventRow,
  type RequestWorkflowDb,
  type StateTransitionRow,
} from '../request-workflow.js';

type MemoryDb = RequestWorkflowDb &
  Readonly<{
    requests: ItamRequestRow[];
    events: RequestEventRow[];
    currents: RequestCurrentRow[];
  }>;

const REQUESTER: ActorRef = {
  actor_employee_id: 'P-001',
  actor_role: 'requester',
  actor_role_code: 10,
  origin_system_code: 10,
};

const SYSTEM: ActorRef = {
  actor_employee_id: null,
  actor_role: 'system',
  actor_role_code: 20,
  origin_system_code: 20,
};

const TIMER: ActorRef = {
  actor_employee_id: null,
  actor_role: 'system (timer)',
  actor_role_code: 21,
  origin_system_code: 30,
};

const FINANCE: ActorRef = {
  actor_employee_id: 'P-FIN',
  actor_role: 'finance',
  actor_role_code: 40,
  origin_system_code: 10,
};

const MANAGER: ActorRef = {
  actor_employee_id: 'P-MGR',
  actor_role: 'manager',
  actor_role_code: 30,
  origin_system_code: 10,
};

const T0 = new Date('2026-08-24T04:00:00.000Z');

const TRANSITIONS: readonly StateTransitionRow[] = [
  row(205, 210, 'requester'),
  row(210, 220, 'system'),
  row(210, 280, 'system'),
  row(210, 285, 'requester'),
  row(220, 230, 'manager'),
  row(220, 290, 'system (timer)'),
  row(230, 240, 'system'),
  row(230, 285, 'requester'),
  row(240, 250, 'finance'),
  row(250, 260, 'system'),
  row(250, 270, 'system'),
  row(250, 285, 'requester'),
  row(270, 250, 'system'),
];

function row(from_state_code: number, to_state_code: number, actor_role: string): StateTransitionRow {
  return {
    domain_code: 'request',
    from_state_code,
    to_state_code,
    actor_role,
    guard: 'test seed mirrors M03 row shape',
  };
}

function makeDb(): MemoryDb {
  const requests: ItamRequestRow[] = [];
  const events: RequestEventRow[] = [];
  const currents: RequestCurrentRow[] = [];
  let eventId = 1n;
  let refSeq = 1;

  const db: MemoryDb = {
    requests,
    events,
    currents,
    transaction: async <T>(fn: (tx: RequestWorkflowDb) => Promise<T>): Promise<T> => fn(db),
    lockSubmission: async () => {},
    lockRequest: async () => {},
    insertRequest: async (request: ItamRequestRow): Promise<void> => {
      if (requests.some((row: ItamRequestRow): boolean => row.idempotency_key === request.idempotency_key)) {
        throw new DuplicateIdempotencyKeyError('request idempotency key already exists');
      }
      requests.push(request);
    },
    findRequest: async (request_id: string): Promise<ItamRequestRow | null> =>
      requests.find((request: ItamRequestRow): boolean => request.request_id === request_id) ?? null,
    findRequestByIdempotencyKey: async (idempotency_key: string): Promise<ItamRequestRow | null> =>
      requests.find((request: ItamRequestRow): boolean => request.idempotency_key === idempotency_key) ?? null,
    updateRequestReference: async (request_id: string, request_ref: string): Promise<ItamRequestRow> => {
      const index = requests.findIndex((request: ItamRequestRow): boolean => request.request_id === request_id);
      if (index < 0) throw new Error(`request '${request_id}' was not found`);
      const updated: ItamRequestRow = { ...requests[index], request_ref };
      requests[index] = updated;
      return updated;
    },
    nextRequestReference: async (year: number): Promise<string> => `REQ-${year}-${String(refSeq++).padStart(5, '0')}`,
    insertRequestEvent: async (event: Omit<RequestEventRow, 'event_id'>): Promise<RequestEventRow> => {
      const inserted: RequestEventRow = { ...event, event_id: eventId++ };
      events.push(inserted);
      return inserted;
    },
    upsertRequestCurrent: async (current: RequestCurrentRow): Promise<void> => {
      const index = currents.findIndex((row: RequestCurrentRow): boolean => row.request_id === current.request_id);
      if (index >= 0) currents[index] = current;
      else currents.push(current);
    },
    findRequestCurrent: async (request_id: string): Promise<RequestCurrentRow | null> =>
      currents.find((current: RequestCurrentRow): boolean => current.request_id === request_id) ?? null,
    listRequestEvents: async (request_id: string): Promise<readonly RequestEventRow[]> =>
      events.filter((event: RequestEventRow): boolean => event.request_id === request_id),
    findStateTransition: async (input: {
      domain_code: 'request';
      from_state_code: number;
      to_state_code: number;
      actor_role: string;
    }): Promise<StateTransitionRow | null> =>
      TRANSITIONS.find(
        (transitionRow: StateTransitionRow): boolean =>
          transitionRow.domain_code === input.domain_code &&
          transitionRow.from_state_code === input.from_state_code &&
          transitionRow.to_state_code === input.to_state_code &&
          transitionRow.actor_role === input.actor_role,
      ) ?? null,
    hasFinanceApprovalEvent: async (request_id: string): Promise<boolean> =>
      events.some(
        (event: RequestEventRow): boolean =>
          event.request_id === request_id && event.event_kind === 'approval' && event.approval_leg === 'finance',
      ),
  };
  return db;
}

function submitInput(idempotency_key = 'tap-1') {
  return {
    idempotency_key,
    requester_employee_id: 'P-001',
    trigger_code: 30,
    sku_code: 1,
    platform_choice: null,
    actor: REQUESTER,
    now: T0,
  };
}

async function submitted(db: RequestWorkflowDb): Promise<string> {
  const result = await submitRequest(db, submitInput());
  return result.request.request_id;
}

async function moveToFinancePending(db: RequestWorkflowDb, requestId: string): Promise<void> {
  await transition(db, {}, { request_id: requestId, to_state_code: 220, actor: SYSTEM, now: T0 });
  await transition(db, {}, { request_id: requestId, to_state_code: 230, actor: MANAGER, now: T0 });
  await transition(db, {}, { request_id: requestId, to_state_code: 240, actor: SYSTEM, now: T0 });
}

describe('request-workflow: submitRequest', () => {
  it('creates draft then submits it from 0205 to 0210, issuing REQ-YYYY-NNNNN in the same event transaction', async () => {
    const db = makeDb();
    const result = await submitRequest(db, submitInput());

    expect(result.request.request_ref).toBe('REQ-2026-00001');
    expect(result.stamp).toMatchObject({
      request_ref: 'REQ-2026-00001',
      request_state_code: REQUEST_STATE_SUBMITTED,
      submitted_at: T0,
      last_transition_at: T0,
      terminal_outcome: null,
    });
    expect(db.requests).toHaveLength(1);
    expect(db.events).toHaveLength(1);
    expect(db.currents[0].request_state_code).toBe(REQUEST_STATE_SUBMITTED);
  });

  it('honours the idempotency key: replay returns the existing request and creates no duplicate', async () => {
    const db = makeDb();
    const first = await submitRequest(db, submitInput('same-tap'));
    const replay = await submitRequest(db, submitInput('same-tap'));

    expect(replay.request.request_id).toBe(first.request.request_id);
    expect(replay.request.request_ref).toBe(first.request.request_ref);
    expect(db.requests).toHaveLength(1);
    expect(db.events).toHaveLength(1);
  });

  it('refuses another employee or changed questionnaire replaying an idempotency key', async () => {
    const db = makeDb();
    await submitRequest(db, submitInput());
    await expect(submitRequest(db, { ...submitInput(), requester_employee_id: 'P-OTHER' }))
      .rejects.toThrow(DuplicateIdempotencyKeyError);
    await expect(submitRequest(db, { ...submitInput(), trigger_code: 40 }))
      .rejects.toThrow(DuplicateIdempotencyKeyError);
    expect(db.requests).toHaveLength(1);
    expect(db.events).toHaveLength(1);
  });
});

describe('request-workflow: transition', () => {
  it('consults state_transition through the DB, appends request_event, and rewrites the projection in one transaction', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    const stamp = await transition(db, {}, { request_id: requestId, to_state_code: 220, actor: SYSTEM, now: T0 });

    expect(stamp.request_state_code).toBe(220);
    expect(db.events.map((event: RequestEventRow): number | null => event.to_state_code)).toEqual([210, 220]);
    expect(db.currents[0]).toMatchObject({ request_id: requestId, request_state_code: 220 });
  });

  it('refuses when no state_transition row matches', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: 270, actor: SYSTEM, now: T0 }),
    ).rejects.toThrow(IllegalTransitionError);
    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: 270, actor: SYSTEM, now: T0 }),
    ).rejects.toThrow('no itam.state_transition row matches');
  });

  it('derives every stamp from the event log, not the overwritable projection', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    db.currents[0] = {
      request_id: requestId,
      request_state_code: REQUEST_STATE_REJECTED,
      submitted_at: null,
      last_transition_at: new Date('1999-01-01T00:00:00Z'),
    };

    const stamp = await getRequestStamp(db, requestId);
    expect(stamp.request_state_code).toBe(REQUEST_STATE_SUBMITTED);
    expect(stamp.submitted_at).toEqual(T0);
  });
});

describe('request-workflow: named refusals', () => {
  it('refuses 0250 to 0270 without a finance approval row in the event log', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await moveToFinancePending(db, requestId);
    await transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_EXECUTING, actor: FINANCE, now: T0 });

    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: 270, actor: SYSTEM, now: T0 }),
    ).rejects.toThrow(NoFinanceApprovalError);
    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: 270, actor: SYSTEM, now: T0 }),
    ).rejects.toThrow('no committed spend without finance');
  });

  it('allows the finance-approved path to PO raised', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await moveToFinancePending(db, requestId);
    await appendApprovalEvent(db, { request_id: requestId, approval_leg: 'finance', actor: FINANCE, now: T0 });
    await transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_EXECUTING, actor: FINANCE, now: T0 });

    const stamp = await transition(db, {}, { request_id: requestId, to_state_code: 270, actor: SYSTEM, now: T0 });
    expect(stamp.request_state_code).toBe(270);
  });

  it('refuses cancellation from 0250 once a movement or vendor seat assignment has committed', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await moveToFinancePending(db, requestId);
    await transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_EXECUTING, actor: FINANCE, now: T0 });

    await expect(
      transition(
        db,
        { cancellationHasCommittedWork: async (_request_id: string): Promise<boolean> => true },
        { request_id: requestId, to_state_code: 285, actor: REQUESTER, now: T0 },
      ),
    ).rejects.toThrow(CancellationRefusedError);
    await expect(
      transition(
        db,
        { cancellationHasCommittedWork: async (_request_id: string): Promise<boolean> => true },
        { request_id: requestId, to_state_code: 285, actor: REQUESTER, now: T0 },
      ),
    ).rejects.toThrow('Withdrawal before execution. Refused from 0250');
  });

  it('refuses expiry when policy N and the reminder ladder predicate are unset', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await transition(db, {}, { request_id: requestId, to_state_code: 220, actor: SYSTEM, now: T0 });

    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_EXPIRED, actor: TIMER, now: T0 }),
    ).rejects.toThrow('NEEDS_LIVE_WIRE: expiry dial N');
  });

  it('refuses expiry before the reminder ladder has run', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await transition(db, {}, { request_id: requestId, to_state_code: 220, actor: SYSTEM, now: T0 });

    await expect(
      transition(
        db,
        {
          reminderLadder: {
            hasReminderLadderRun: async (
              _request_id: string,
              _from_state_code: number,
              _now: Date,
            ): Promise<boolean> => false,
          },
        },
        { request_id: requestId, to_state_code: REQUEST_STATE_EXPIRED, actor: TIMER, now: T0 },
      ),
    ).rejects.toThrow(ExpiryRefusedError);
  });

  it('records expired only from approval-pending states after the reminder ladder has run', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await transition(db, {}, { request_id: requestId, to_state_code: 220, actor: SYSTEM, now: T0 });

    const stamp = await transition(
      db,
      {
        reminderLadder: {
          hasReminderLadderRun: async (_request_id: string, _from_state_code: number, _now: Date): Promise<boolean> => true,
        },
      },
      { request_id: requestId, to_state_code: REQUEST_STATE_EXPIRED, actor: TIMER, now: T0 },
    );
    expect(stamp.terminal_outcome).toBe('expired');
  });

  it('refuses any outgoing transition after one of the four terminal outcomes', async () => {
    const db = makeDb();
    const requestId = await submitted(db);
    await transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_REJECTED, actor: SYSTEM, now: T0 });

    await expect(
      transition(db, {}, { request_id: requestId, to_state_code: REQUEST_STATE_ISSUED, actor: SYSTEM, now: T0 }),
    ).rejects.toThrow('issued, component upgraded, rejected, cancelled and expired are terminal outcomes');
  });
});

describe('request-workflow: event-log outcomes', () => {
  it('keeps issued, rejected, cancelled and expired as four distinct terminal outcomes', async () => {
    const db = makeDb();
    const rejectedId = await submitted(db);
    const rejected = await transition(db, {}, { request_id: rejectedId, to_state_code: REQUEST_STATE_REJECTED, actor: SYSTEM, now: T0 });
    expect(rejected.terminal_outcome).toBe('rejected');

    const cancelledId = (await submitRequest(db, submitInput('cancel-tap'))).request.request_id;
    const cancelled = await transition(db, {}, { request_id: cancelledId, to_state_code: 285, actor: REQUESTER, now: T0 });
    expect(cancelled.terminal_outcome).toBe('cancelled');
  });

  it('starts new requests in 0205 draft before event-log submission', async () => {
    const db = makeDb();
    const request: ItamRequestRow = {
      request_id: 'draft-only',
      idempotency_key: 'draft-only',
      request_ref: null,
      requester_employee_id: 'P-001',
      trigger_code: 30,
      sku_code: null,
      platform_choice: null,
      created_at: T0,
    };
    await db.insertRequest(request);

    const stamp = await getRequestStamp(db, request.request_id);
    expect(stamp.request_state_code).toBe(REQUEST_STATE_DRAFT);
    expect(stamp.request_ref).toBeNull();
  });
});
