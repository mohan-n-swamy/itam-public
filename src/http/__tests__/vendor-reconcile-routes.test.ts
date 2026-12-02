import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerVendorReconcileRoutes } from '../routes/vendor-reconcile-routes.js';
import { VendorReconcileRefused, parseConsoleCount } from '../../services/vendor-reconcile.js';

const id = '00000000-0000-4000-8000-000000000001', at = '2026-09-21T10:00:00.000000Z', url = '/api/software/products/console-product/console-count';
const stored = { count_id: id, product_id: 'console-product', observed_assigned_count: 4, local_assigned_count: 4, evidence_document_id: id, evidence_sha256: 'a'.repeat(64),
  drift_event_id: null, actor_person_id: 'ORG-IT', audit_event_id: id, recorded_at: at, differs: false, basis: 'vendor_reported_not_pool_truth' };
function build(recordConsoleCount: ReturnType<typeof vi.fn>, resolvePerson: () => Promise<string> = async () => 'ORG-IT') {
  const app = Fastify(); registerVendorReconcileRoutes(app, { resolvePerson, reconcile: { recordConsoleCount } as never }); return app;
}
describe('console seat count route boundary', () => {
  it('serialises every declared field with no-store, keeps a null drift id null, passes the raw body and the session actor, and drops anything undeclared', async () => {
    const record = vi.fn().mockResolvedValue({ ...stored, undeclared_secret: 'x' }), app = build(record);
    const response = await app.inject({ method: 'POST', url, payload: { actor: 'forged' } });
    expect(response.statusCode).toBe(200); expect(response.headers['cache-control']).toBe('no-store');
    expect(record).toHaveBeenCalledWith('console-product', { actor: 'forged' }, 'ORG-IT'); expect(response.json()).toEqual(stored);
    await app.close();
  });
  it('maps refusals to their 4xx status, a raced unique key to 409, and an unknown fault to 500', async () => {
    const record = vi.fn().mockRejectedValueOnce(new VendorReconcileRefused('CONSOLE_COUNT_API_PRODUCT')).mockRejectedValueOnce(new VendorReconcileRefused('ConsoleCountAccessRefused', 403))
      .mockRejectedValueOnce(new VendorReconcileRefused('InvalidConsoleCountInput', 400)).mockRejectedValueOnce(Object.assign(Error('duplicate'), { code: '23505' }))
      .mockRejectedValueOnce(Object.assign(Error('guard'), { code: 'P0001' })), app = build(record);
    const refused = await app.inject({ method: 'POST', url, payload: {} });
    expect(refused.statusCode).toBe(422); expect(refused.json()).toEqual({ error: 'CONSOLE_COUNT_API_PRODUCT' }); expect(refused.headers['cache-control']).toBe('no-store');
    for (const status of [403, 400, 409, 500]) expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(status);
    expect((await app.inject({ method: 'POST', url, payload: '[]', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
    expect(record).toHaveBeenCalledTimes(5); await app.close();
  });
  it('rejects an unauthenticated caller before any write', async () => {
    const record = vi.fn(), app = build(record, async () => { throw Error('no session'); });
    expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(401); expect(record).not.toHaveBeenCalled(); await app.close();
  });
  it('parses the body strictly: bad input is a 400 refusal, never a 500', () => {
    const good = { idempotency_key: id, observed_assigned_count: 3, evidence_document_id: id };
    expect(parseConsoleCount(good)).toEqual(good);
    for (const bad of [null, [], { ...good, extra: 1 }, { ...good, observed_assigned_count: -1 }, { ...good, observed_assigned_count: 1.5 }, { ...good, observed_assigned_count: '3' },
      { ...good, idempotency_key: 'not-a-uuid' }, { ...good, evidence_document_id: undefined }])
      expect(() => parseConsoleCount(bad)).toThrow(expect.objectContaining({ message: 'InvalidConsoleCountInput', status: 400 }));
  });
});

it('central policy opens the console count to IT role 10 only', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const allowed = (roles: readonly number[]) => authorizeRoute(db as never, { personId: 'ORG-1', roles, company_email: 'person@ops.example.org' },
    { method: 'POST', routeOptions: { url: '/api/software/products/:productId/console-count' }, params: { productId: 'p' }, body: {} } as never);
  expect(await allowed([10])).toBe(true);
  for (const roles of [[50], [70], [40], [60], []]) expect(await allowed(roles)).toBe(false);
});
