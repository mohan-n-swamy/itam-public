import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerRequestRoutes, type RequestRouteDeps } from '../routes/request-routes.js';
import { CatalogUnresolvedPriceError } from '../../services/catalog.js';
import { IllegalTransitionError, RequestAccessError, RequestConflictError, type ItamRequestRow, type PortalRequestRead, type RequestStamp } from '../../services/request-workflow.js';
import { paise } from '../../shared/money.js';

const now = new Date('2026-08-25T10:00:00.000Z');

const requestRow: ItamRequestRow = {
  request_id: 'REQ-1',
  idempotency_key: 'idem-1',
  request_ref: 'ITAM-2026-0001',
  requester_employee_id: 'EMP-1',
  trigger_code: 10,
  sku_code: 1,
  platform_choice: null,
  created_at: now,
};

const stamp: RequestStamp = {
  request_id: 'REQ-1',
  request_ref: 'ITAM-2026-0001',
  request_state_code: 210,
  submitted_at: now,
  last_transition_at: now,
  terminal_outcome: null,
};

function makeDeps(overrides: Partial<RequestRouteDeps> = {}): RequestRouteDeps {
  return {
    resolvePerson: async () => 'EMP-1',
    submitRequest: async (input) => ({
      request: { ...requestRow, idempotency_key: input.idempotency_key, requester_employee_id: input.requester_employee_id },
      stamp,
    }),
    getRequest: async () => ({ request: requestRow, stamp, requester: { person_id: 'EMP-1', name: 'Employee',
      company_email: 'employee@example.test', roles: [], office_city: 'Bengaluru', date_of_joining: '2026-01-01' } }),
    listRequests: async () => [{ request: requestRow, stamp }],
    transition: async () => stamp,
    resolveFulfilment: async () => ({
      selected_rung: 4,
      rungs: [{ rung: 4, outcome: 'passed', reason_code: 'ready_to_deploy_stock', reason_detail: 'stock exists' }],
    }),
    getCurrentSku: async () => ({
      sku_code: 1,
      sku_alias: 'MacBook Air',
      spec_text: 'M3/16/512',
      unit_price: paise(12345678901234567890n),
      active: true,
      platform_choice_allowed: true,
    }),
    ...overrides,
  };
}

function appWith(deps: RequestRouteDeps) {
  const app = Fastify({ logger: false });
  registerRequestRoutes(app, deps);
  return app;
}

describe('request routes', () => {
  it('submits through injected service deps and uses resolved actor identity', async () => {
    let seenActor: string | null = null;
    let seenRequester: string | null = null;
    const app = appWith(
      makeDeps({
        submitRequest: async (input) => {
          seenActor = input.actor.actor_employee_id;
          seenRequester = input.requester_employee_id;
          return { request: { ...requestRow, idempotency_key: input.idempotency_key }, stamp };
        },
      }),
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/requests',
      payload: { idempotency_key: 'idem-2', trigger_code: 10, sku_code: 1 },
    });

    expect(res.statusCode).toBe(201);
    expect(seenActor).toBe('EMP-1');
    expect(seenRequester).toBe('EMP-1');
    expect(res.json().request.idempotency_key).toBe('idem-2');
  });

  it('forwards only caller context IDs and reason, dropping a caller snapshot', async () => {
    let seen: unknown;
    const app = appWith(makeDeps({ submitRequest: async input => { seen = input; return { request: requestRow, stamp }; } }));
    const payload = { idempotency_key: 'context', trigger_code: 50, existing_asset_id: '00000000-0000-4000-8000-000000000001', request_reason: 'Memory upgrade' };
    expect((await app.inject({ method: 'POST', url: '/api/requests', payload })).statusCode).toBe(201);
    expect(seen).toMatchObject({ ...payload, requester_employee_id: 'EMP-1' });
    const spoof = await app.inject({ method: 'POST', url: '/api/requests', payload: { ...payload, request_context: { asset_snapshot: { ram: 'Fake' } } } });
    expect(spoof.statusCode).toBe(201);
    expect(seen).not.toHaveProperty('request_context');
  });

  it('reads one request and serializes dates', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/requests/REQ-1' });

    expect(res.statusCode).toBe(200);
    expect(res.json().stamp.last_transition_at).toBe('2026-08-25T10:00:00.000Z');
  });

  it('lists requests with querystring filters passed to deps', async () => {
    let filters: unknown;
    const app = appWith(makeDeps({ listRequests: async (input) => { filters = input; return [{ request: requestRow, stamp }]; } }));

    const res = await app.inject({ method: 'GET', url: '/api/requests?request_state_code=210&sku_code=1&trigger_code=10' });

    expect(res.statusCode).toBe(200);
    expect(filters).toEqual({ request_state_code: 210, sku_code: 1, trigger_code: 10 });
    expect(res.json().requests).toHaveLength(1);
  });

  it('parses *_paise request strings to bigint before transition service call', async () => {
    let delta: Readonly<Record<string, unknown>> | undefined;
    const app = appWith(makeDeps({ transition: async (input) => { delta = input.delta; return stamp; } }));

    const res = await app.inject({
      method: 'POST',
      url: '/api/requests/REQ-1/transition',
      payload: { to_state: 250, delta: { approved_price_paise: '90071992547409930000', note: 'ok' } },
    });

    expect(res.statusCode).toBe(200);
    expect(delta?.approved_price_paise).toBe(90071992547409930000n);
    expect(delta?.note).toBe('ok');
  });

  it('rejects non-integer paise request strings with 400', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({
      method: 'POST',
      url: '/api/requests/REQ-1/transition',
      payload: { to_state: 250, delta: { approved_price_paise: '12.34' } },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().message).toContain('approved_price_paise must be an integer paise string');
  });

  it('maps service refusals to named HTTP conflicts', async () => {
    const app = appWith(makeDeps({ transition: async () => { throw new IllegalTransitionError('no row'); } }));
    const res = await app.inject({
      method: 'POST',
      url: '/api/requests/REQ-1/transition',
      payload: { to_state: 250 },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'IllegalTransitionError', message: 'no row' });
  });

  it('runs fulfilment ladder through injected service and maps NEEDS_LIVE_WIRE to 501', async () => {
    const app = appWith(
      makeDeps({
        resolveFulfilment: async () => {
          throw new Error('NEEDS_LIVE_WIRE: N30 predicate is not wired');
        },
      }),
    );

    const res = await app.inject({ method: 'GET', url: '/api/requests/REQ-1/fulfilment' });

    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE: N30');
  });

  it('derives a provisional beneficiary fulfilment subject instead of trusting spoofed query identity or city', async () => {
    let seen: Record<string, unknown> | undefined;
    const app = appWith(makeDeps({
      getRequest: async () => ({ request: { ...requestRow, beneficiary_provisional_id: 'prov-1' }, stamp,
        requester: { person_id: 'RAISER', name: 'Raiser', company_email: 'raiser@example.test', roles: [], office_city: 'Mumbai', date_of_joining: '2020-01-01' },
        beneficiary: { provisional_id: 'prov-1', full_name: 'Joiner', start_date: '2026-10-01', role_text: null, level_text: null,
          location_text: 'Bengaluru', hiring_manager_person_id: 'HM', reconciled_person_id: null,
          company_email: 'Company email: issued on day one', office_city: 'Bengaluru' } }),
      resolveFulfilment: async input => { seen = input as unknown as Record<string, unknown>; return { selected_rung: null, rungs: [] }; },
    }));
    const res = await app.inject({ method: 'GET', url: '/api/requests/REQ-1/fulfilment?requester_person_id=RAISER&office_city=Mumbai&sku_code=4&trigger_code=10' });
    expect(res.statusCode).toBe(200);
    expect(seen).toMatchObject({ requester_person_id: null, office_city: 'Bengaluru', sku_code: 1, trigger_code: 10, beneficiary_unreconciled: true });
  });

  it('serializes catalog bigint paise as strings', async () => {
    const app = appWith(makeDeps());
    const res = await app.inject({ method: 'GET', url: '/api/catalog/skus/1/current' });

    expect(res.statusCode).toBe(200);
    expect(res.json().unit_price_paise).toBe('12345678901234567890');
    expect(res.json().price_status).toBe('resolved');
  });

  it('returns an unpriced catalogue card without fabricating a figure or blocking request entry', async () => {
    const app = appWith(makeDeps({ getCurrentSku: async () => ({ sku_code: 3, sku_alias: 'Standard Windows laptop',
      spec_text: 'Source-backed specification', unit_price: 'NEEDS_LIVE_WIRE', active: true, platform_choice_allowed: false }) }));
    const res = await app.inject({ method: 'GET', url: '/api/catalog/skus/3/current' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ sku_code: 3, unit_price_paise: null, currency: null, price_status: 'NEEDS_LIVE_WIRE' });
  });

  it('maps unpriced SKU NEEDS_LIVE_WIRE to 501 with marker text', async () => {
    const app = appWith(
      makeDeps({
        getCurrentSku: async () => {
          throw new CatalogUnresolvedPriceError('NEEDS_LIVE_WIRE: sku_code=1 unit_price_paise is unresolved');
        },
      }),
    );
    const res = await app.inject({ method: 'GET', url: '/api/catalog/skus/1/current' });

    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE: sku_code=1');
  });

  it('hides unknown errors', async () => {
    const app = appWith(makeDeps({ getRequest: async () => { throw new Error('secret db string'); } }));
    const res = await app.inject({ method: 'GET', url: '/api/requests/REQ-1' });

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_server_error' });
  });

  it('serializes a software request without coercing its null trigger or dropping its product', async () => {
    const software = { ...requestRow, trigger_code: null, sku_code: null, software_product_id: 'product-1' } as unknown as ItamRequestRow;
    const app = appWith(makeDeps({ getRequest: async () => ({ request: software, stamp }), listRequests: async () => [{ request: software, stamp }] }));
    const detail = (await app.inject({ method: 'GET', url: '/api/requests/REQ-1' })).json();
    expect(detail.request.trigger_code).toBeNull(); expect(detail.request.software_product_id).toBe('product-1');
    const listed = (await app.inject({ method: 'GET', url: '/api/requests' })).json();
    expect(JSON.stringify(listed)).toContain('"trigger_code":null'); expect(JSON.stringify(listed)).toContain('"software_product_id":"product-1"');
  });

  it('passes the authenticated viewer into scoped detail and list reads and prevents caching', async () => {
    const seen: string[] = [];
    const app = appWith(makeDeps({ getRequest: async (_id, person) => { seen.push(person); return { request: requestRow, stamp }; },
      listRequests: async (_filters, person) => { seen.push(person); return []; } }));
    for (const url of ['/api/requests/REQ-1', '/api/requests']) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(200); expect(res.headers['cache-control']).toBe('no-store');
    }
    expect(seen).toEqual(['EMP-1', 'EMP-1']);
  });

  it.each([
    ['decision', 'decideRequest', { expected_state_code: 220, action: 'approve' }],
    ['evidence', 'verifyRequest', { expected_state_code: 210, evidence: { evidence_ref: 'Verified source', sku_code: 3,
      facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } }],
    ['fulfilment', 'fulfilRequest', { expected_state_code: 230, fulfilment: { evidence_ref: 'Stock inspection',
      verdict: { selected_rung: 4, rungs: [{ rung: 4, outcome: 'passed', reason_code: 'available', reason_detail: 'Unit inspected' }] } } }],
    ['execute', 'executeRequest', { expected_state_code: 250 }],
    ['complete-component', 'completeComponentUpgrade', { expected_state_code: 250,
      idempotency_key: '00000000-0000-4000-8000-000000000002', serial_number: 'RAM-DEVICE',
      observed_at: '2026-09-18T06:00:00.000Z', evidence_ref: 'Installation receipt', installed_ram_gb: 16,
      functional_check_passed: true, actual_cost_paise: 250000 }],
  ] as const)('mounts %s with the authenticated actor and serializes event identifiers exactly', async (path, dep, payload) => {
    let seen: unknown;
    const read: PortalRequestRead = { request: requestRow, stamp, requester: { person_id: 'EMP-1', name: 'Employee',
      company_email: 'employee@example.test', office_city: 'Bengaluru', date_of_joining: '2026-09-01', roles: [] },
      approvers: [], allowed_actions: ['cancel'], pending_reason: null,
      events: [{ request_id: requestRow.request_id, event_id: 90071992547409930000n, event_kind: 'transition', approval_leg: null,
        from_state_code: 205, to_state_code: 210, actor_employee_id: 'EMP-1', actor_role_code: 20,
        origin_system_code: 10, event_at: now, corrects_event_id: null, delta: {} }] };
    const app = appWith(makeDeps({ [dep]: async (input: unknown) => { seen = input; return read; } }));
    const id = 'f7e7e7da-e945-4b58-a228-ecf910a7f011';
    const res = await app.inject({ method: 'POST', url: `/api/requests/${id}/${path}`,
      payload: { ...payload, person_id: 'FORGED', actor_role_code: 70 } });
    expect(res.statusCode).toBe(200);
    expect(seen).toEqual({ ...payload, request_id: id, person_id: 'EMP-1' });
    expect(res.json().events[0].event_id).toBe('90071992547409930000');
    expect(res.json().events[0].event_at).toBe(now.toISOString());
  });

  it.each([[RequestAccessError, 403], [RequestConflictError, 409]] as const)('maps portal authority and stale state failures: %s', async (Refusal, status) => {
    const app = appWith(makeDeps({ decideRequest: async () => { throw new Refusal('refused'); } }));
    const res = await app.inject({ method: 'POST', url: '/api/requests/f7e7e7da-e945-4b58-a228-ecf910a7f011/decision',
      payload: { expected_state_code: 220, action: 'approve' } });
    expect(res.statusCode).toBe(status); expect(res.json()).toEqual({ error: Refusal.name, message: 'refused' });
  });
});
