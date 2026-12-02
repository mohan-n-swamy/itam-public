// rigor: small — Astra corrective pass. Focused fastify.inject tests for the
// loan-extension HTTP surface, mirroring request-routes.test.ts's own
// pattern with injected RequestRouteDeps fakes.
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerRequestRoutes, type RequestRouteDeps } from '../routes/request-routes.js';
import {
  LOAN_EXTENSION_STATE_APPROVED,
  LOAN_EXTENSION_STATE_REQUESTED,
  LoanExtensionAccessError,
  LoanExtensionConflictError,
  LoanExtensionRefusedError,
  type LoanExtensionRead,
  type LoanExtensionRow,
} from '../../services/request-workflow.js';

const now = new Date('2026-09-08T10:00:00.000Z');

const extensionRow: LoanExtensionRow = {
  extension_id: '11111111-1111-4111-8111-111111111111',
  idempotency_key: 'idem-ext-1',
  asset_id: '22222222-2222-2222-2222-222222222222',
  requester_employee_id: 'EMP-1',
  current_loan_movement_id: '33333333-3333-3333-3333-333333333333',
  current_return_by: '2026-09-10',
  requested_return_by: '2026-09-13',
  reason: 'Client engagement extended',
  minimum_days_policy_version_id: '44444444-4444-4444-4444-444444444444',
  created_at: now,
};

const extensionRead: LoanExtensionRead = {
  extension: extensionRow,
  extension_state_code: LOAN_EXTENSION_STATE_REQUESTED,
  last_transition_at: now,
  events: [],
  allowed_actions: [],
};

function makeDeps(overrides: Partial<RequestRouteDeps> = {}): RequestRouteDeps {
  return {
    resolvePerson: async () => 'EMP-1',
    submitRequest: async () => { throw new Error('unused in this suite'); },
    getRequest: async () => null,
    listRequests: async () => [],
    transition: async () => { throw new Error('unused in this suite'); },
    resolveFulfilment: async () => { throw new Error('unused in this suite'); },
    getCurrentSku: async () => { throw new Error('unused in this suite'); },
    ...overrides,
  };
}

function appWith(deps: RequestRouteDeps) {
  const app = Fastify({ logger: false });
  registerRequestRoutes(app, deps);
  return app;
}

describe('loan extension routes: POST /api/loan-extensions', () => {
  it('raises through injected service deps and returns 201', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({
      requestLoanExtension: async (input) => { seen = input; return extensionRead; },
    }));
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      idempotency_key: 'idem-ext-1', asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13', reason: 'Client engagement extended',
    } });
    expect(res.statusCode).toBe(201);
    expect(res.json().extension.extension_id).toBe(extensionRow.extension_id);
    expect((seen as { requester_employee_id: string }).requester_employee_id).toBe('EMP-1');
  });

  it('404s the router when no requestLoanExtension dep is supplied (opt-in mounting)', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      idempotency_key: 'idem-ext-1', asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13', reason: 'x',
    } });
    expect(res.statusCode).toBe(404);
  });

  it('maps LoanExtensionRefusedError to 400', async () => {
    const app = appWith(makeDeps({
      requestLoanExtension: async () => { throw new LoanExtensionRefusedError('This asset is not currently on an active loan'); },
    }));
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      idempotency_key: 'idem-ext-1', asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13', reason: 'x',
    } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('LoanExtensionRefusedError');
  });

  it('maps LoanExtensionAccessError to 403', async () => {
    const app = appWith(makeDeps({
      requestLoanExtension: async () => { throw new LoanExtensionAccessError('An extension may only be raised for the signed-in employee'); },
    }));
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      idempotency_key: 'idem-ext-1', asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13', reason: 'x',
    } });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('LoanExtensionAccessError');
  });

  it('schema rejects a missing idempotency_key', async () => {
    const app = appWith(makeDeps({ requestLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13', reason: 'x',
    } });
    expect(res.statusCode).toBe(400);
  });

  it('schema rejects a missing reason', async () => {
    const app = appWith(makeDeps({ requestLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'POST', url: '/api/loan-extensions', payload: {
      idempotency_key: 'idem-ext-1', asset_id: extensionRow.asset_id, requested_return_by: '2026-09-13',
    } });
    expect(res.statusCode).toBe(400);
  });
});

describe('loan extension routes: POST /api/loan-extensions/:extensionId/decision', () => {
  it('decides through injected service deps, requiring idempotency_key', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({
      decideLoanExtension: async (input) => { seen = input; return { ...extensionRead, extension_state_code: LOAN_EXTENSION_STATE_APPROVED }; },
    }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/decision`, payload: {
      idempotency_key: 'idem-decide-1', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve',
    } });
    expect(res.statusCode).toBe(200);
    expect(res.json().extension_state_code).toBe(LOAN_EXTENSION_STATE_APPROVED);
    expect((seen as { idempotency_key: string }).idempotency_key).toBe('idem-decide-1');
  });

  it('schema rejects a decision body missing idempotency_key', async () => {
    const app = appWith(makeDeps({ decideLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/decision`, payload: {
      expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve',
    } });
    expect(res.statusCode).toBe(400);
  });

  it('schema rejects an expected_state_code outside the flow-14 band', async () => {
    const app = appWith(makeDeps({ decideLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/decision`, payload: {
      idempotency_key: 'idem-decide-1', expected_state_code: 291, action: 'approve',
    } });
    expect(res.statusCode).toBe(400);
  });

  it('maps LoanExtensionConflictError to 409', async () => {
    const app = appWith(makeDeps({
      decideLoanExtension: async () => { throw new LoanExtensionConflictError('The extension request changed. Reload before acting.'); },
    }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/decision`, payload: {
      idempotency_key: 'idem-decide-1', expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve',
    } });
    expect(res.statusCode).toBe(409);
  });
});

describe('loan extension routes: POST /api/loan-extensions/:extensionId/execute', () => {
  it('executes through injected service deps, requiring idempotency_key', async () => {
    const app = appWith(makeDeps({
      executeLoanExtension: async () => ({ ...extensionRead, extension_state_code: 1430 }),
    }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/execute`, payload: {
      idempotency_key: 'idem-exec-1', expected_state_code: LOAN_EXTENSION_STATE_APPROVED,
    } });
    expect(res.statusCode).toBe(200);
    expect(res.json().extension_state_code).toBe(1430);
  });

  it('schema rejects an execute body missing idempotency_key', async () => {
    const app = appWith(makeDeps({ executeLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'POST', url: `/api/loan-extensions/${extensionRow.extension_id}/execute`, payload: {
      expected_state_code: LOAN_EXTENSION_STATE_APPROVED,
    } });
    expect(res.statusCode).toBe(400);
  });
});

describe('loan extension routes: GET /api/loan-extensions', () => {
  it('lists through injected service deps', async () => {
    const app = appWith(makeDeps({ listLoanExtensions: async () => [extensionRead] }));
    const res = await app.inject({ method: 'GET', url: '/api/loan-extensions' });
    expect(res.statusCode).toBe(200);
    expect(res.json().extensions).toHaveLength(1);
  });

  it('404s the router when no listLoanExtensions dep is supplied', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/loan-extensions' });
    expect(res.statusCode).toBe(404);
  });
});

describe('loan extension routes: GET /api/loan-extensions/:extensionId', () => {
  it('reads through injected service deps', async () => {
    const app = appWith(makeDeps({ getLoanExtension: async () => extensionRead }));
    const res = await app.inject({ method: 'GET', url: `/api/loan-extensions/${extensionRow.extension_id}` });
    expect(res.statusCode).toBe(200);
    expect(res.json().extension.extension_id).toBe(extensionRow.extension_id);
  });

  it('404s when the service returns null', async () => {
    const app = appWith(makeDeps({ getLoanExtension: async () => null }));
    const res = await app.inject({ method: 'GET', url: `/api/loan-extensions/${extensionRow.extension_id}` });
    expect(res.statusCode).toBe(404);
  });

  it('maps LoanExtensionAccessError to 403', async () => {
    const app = appWith(makeDeps({
      getLoanExtension: async () => { throw new LoanExtensionAccessError('This loan extension is outside your scope'); },
    }));
    const res = await app.inject({ method: 'GET', url: `/api/loan-extensions/${extensionRow.extension_id}` });
    expect(res.statusCode).toBe(403);
  });
});
