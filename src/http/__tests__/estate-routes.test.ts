import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import type { DbHandle } from '../../db/pool.js';
import { createEstatePortal, EstateRefusedError, type EstatePortal } from '../../services/estate-portal.js';
import { registerEstateRoutes } from '../routes/estate-routes.js';

const empty = { items: [], total: 0, next_cursor: null, computed_at: '2026-09-07T00:00:00.000000Z', people_feed_as_of: '2026-09-07T00:00:00.000000Z' };
const location = '00000000-0000-4000-8000-000000000001';
function stub() {
  return { people: vi.fn(async () => empty), holdings: vi.fn(async () => ({ ...empty, source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' })),
    history: vi.fn(async () => empty), locations: vi.fn(async () => empty), location: vi.fn(async () => ({})), stock: vi.fn(async () => empty),
    summary: vi.fn(async () => ({})), audit: vi.fn(async () => empty), sync: vi.fn(async () => empty), reconciliation: vi.fn(async () => empty) } satisfies EstatePortal;
}

describe('estate HTTP boundary', () => {
  it.each([
    ['/api/people?q=employee&limit=2','people',[{ q: 'employee', limit: '2' },'authenticated-person']],
    ['/api/people/employee-1/holdings','holdings',['employee-1',{},'authenticated-person']],
    ['/api/people/employee-1/history','history',['employee-1',{},'authenticated-person']],
    ['/api/locations?active=false','locations',[{ active: 'false' },'authenticated-person']],
    [`/api/locations/${location}`,'location',[location,{},'authenticated-person']],
    [`/api/locations/${location}/stock`,'stock',[location,{},'authenticated-person']],
    ['/api/estate/summary','summary',[{},'authenticated-person']],
    ['/api/audit/events','audit',[{},'authenticated-person']],
    ['/api/sync/status','sync',[{},'authenticated-person']],
    ['/api/estate/reconciliation?limit=2','reconciliation',[{ limit: '2' },'authenticated-person']],
  ] as const)('binds %s to the authenticated actor', async (url, method, args) => {
    const app = Fastify(), estate = stub();
    registerEstateRoutes(app, { resolvePerson: async () => 'authenticated-person', estate, confirmReconciliation: vi.fn(async () => ({})) });
    try { expect((await app.inject(url)).statusCode).toBe(200); expect(estate[method]).toHaveBeenCalledWith(...args); }
    finally { await app.close(); }
  });

  it('keeps a confirmed empty result separate from authentication and service refusals', async () => {
    const app = Fastify(), estate = stub();
    let signedIn = false;
    registerEstateRoutes(app, { resolvePerson: async () => { if (!signedIn) throw new Error('private session detail'); return 'employee'; }, estate, confirmReconciliation: vi.fn(async () => ({})) });
    try {
      const denied = await app.inject('/api/people'); expect(denied.statusCode).toBe(401); expect(estate.people).not.toHaveBeenCalled();
      signedIn = true;
      expect((await app.inject('/api/people')).json()).toEqual(empty);
      estate.people.mockRejectedValueOnce(new EstateRefusedError('EstatePeopleFeedRefusedError',403));
      const stale = await app.inject('/api/people'); expect(stale.statusCode).toBe(403); expect(stale.json()).toEqual({ error: 'EstatePeopleFeedRefusedError' });
      estate.people.mockRejectedValueOnce(new Error('password=private database URL'));
      const failed = await app.inject('/api/people'); expect(failed.statusCode).toBe(500); expect(failed.json()).toEqual({ error: 'internal_server_error' });
    } finally { await app.close(); }
  });

  it.each([
    '/api/people?actor_person_id=forged', '/api/people?limit=0', '/api/people?limit=101', '/api/people?limit=1.5',
    '/api/people?limit=01', '/api/people?q=a&q=b', '/api/people?status=unknown', '/api/people?after=broken',
    '/api/people/invalid%20person/holdings', '/api/locations/not-a-uuid', '/api/locations?active=yes',
    '/api/estate/summary?dump_raw=true', '/api/audit/events?action_code=1e2', '/api/audit/events?entity_type_code=32768',
    '/api/sync/status?include_credentials=true',
  ])('rejects malformed or unsupported input before SQL: %s', async (url) => {
    const transaction = vi.fn(async () => { throw new Error('SQL must not run'); });
    const db = { transaction, query: vi.fn(), end: vi.fn() } as unknown as DbHandle;
    const app = Fastify(); registerEstateRoutes(app, { resolvePerson: async () => 'employee', estate: createEstatePortal(db), confirmReconciliation: vi.fn(async () => ({})) });
    try { const result = await app.inject(url); expect(result.statusCode).toBe(400); expect(result.json()).toEqual({ error: 'EstateInputRefusedError' }); expect(transaction).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
});
