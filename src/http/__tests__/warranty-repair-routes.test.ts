import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerWarrantyRepairRoutes } from '../routes/warranty-repair-routes.js';
import { WarrantyRepairRefused } from '../../services/warranty-repair.js';

const id = '00000000-0000-4000-8000-000000000001', asset = '00000000-0000-4000-8000-000000000002', at = '2026-09-21T10:00:00.000Z';
const repair = { repair_event_id: id, asset_id: asset, event_at: at, vendor_name: null, description: null, sent_by_person_id: 'ORG-IT', asset_tag: null, serial_number: 'S1', model: null };
const check = { check_id: id, asset_id: asset, repair_event_id: null, checked_at: at, verdict_code: 5930, coverage_in_force_codes: [], actor_person_id: 'ORG-IT',
  override_reason: null, override_actor_person_id: null, audit_event_id: id };
const cost = { record_id: id, asset_id: asset, repair_event_id: id, check_id: id, vendor_name: 'Synthetic Repairs', cost_paise: 0, currency: 'INR', evidence_document_id: id,
  evidence_sha256: 'a'.repeat(64), actor_person_id: 'ORG-IT', service_event_id: id, audit_event_id: id, recorded_at: at };
const detail = { ...repair, derived_verdict_code: 5930, coverage_today: [{ coverage_id: id, coverage_type_code: 10, provider_name: null, starts_on: null, coverage_until: '2027-01-01', in_force: false }],
  checks: [check], costs: [cost] };
function build(repairs: Record<string, ReturnType<typeof vi.fn>>, resolvePerson: () => Promise<string> = async () => 'ORG-IT') {
  const app = Fastify(); registerWarrantyRepairRoutes(app, { resolvePerson, repairs: repairs as never }); return app;
}
describe('warranty repair route boundary', () => {
  it('serialises every declared field, keeps nulls null and a zero cost zero, and drops anything undeclared', async () => {
    const read = vi.fn().mockResolvedValue({ ...detail, payment_status: 'paid', checks: [{ ...check, request_payload: {} }] }), app = build({ read });
    const response = await app.inject(`/api/repairs/${id}`);
    expect(response.statusCode).toBe(200); expect(response.headers['cache-control']).toBe('no-store');
    expect(read).toHaveBeenCalledWith(id, 'ORG-IT'); expect(response.json()).toEqual(detail);
    await app.close();
  });
  it('returns an unchecked repair with a null verdict, never 0, and refuses malformed paging before the service', async () => {
    const row = { ...repair, latest_verdict_code: null, latest_overridden: null, cost_count: 0, cost_total_paise: 0 };
    const list = vi.fn().mockResolvedValue({ repairs: [row], next_before: null }), app = build({ list });
    const response = await app.inject('/api/repairs?limit=25&before=' + id);
    expect(list).toHaveBeenCalledWith('ORG-IT', { limit: 25, before: id }); expect(response.json()).toEqual({ repairs: [row], next_before: null });
    for (const query of ['limit=0', 'limit=101', 'limit=many', 'before=latest', 'verdict=5920']) expect((await app.inject('/api/repairs?' + query)).statusCode).toBe(400);
    expect(list).toHaveBeenCalledTimes(1); await app.close();
  });
  it('passes the raw body and the resolved actor to both writes; a forged actor in the body is the service parser\'s to refuse', async () => {
    const recordCheck = vi.fn().mockResolvedValue(check), recordCost = vi.fn().mockResolvedValue(detail), app = build({ recordCheck, recordCost });
    expect((await app.inject({ method: 'POST', url: '/api/warranty-checks', payload: { actor: 'forged' } })).json()).toEqual(check);
    expect(recordCheck).toHaveBeenCalledWith({ actor: 'forged' }, 'ORG-IT');
    expect((await app.inject({ method: 'POST', url: `/api/repairs/${id}/costs`, payload: { cost_paise: 1 } })).json()).toEqual(detail);
    expect(recordCost).toHaveBeenCalledWith(id, { cost_paise: 1 }, 'ORG-IT'); await app.close();
  });
  it('maps each gate refusal to 4xx, a unique-key race to 409, bad identifiers and bodies to 400, never 500', async () => {
    const recordCost = vi.fn().mockRejectedValueOnce(new WarrantyRepairRefused('NoWarrantyCheckPerformed')).mockRejectedValueOnce(new WarrantyRepairRefused('RepairOperatorRequired', 403))
      .mockRejectedValueOnce(Object.assign(Error('duplicate'), { code: '23505' }));
    const app = build({ recordCost, read: vi.fn().mockRejectedValue(new WarrantyRepairRefused('RepairEventUnavailable', 404)) });
    const send = () => app.inject({ method: 'POST', url: `/api/repairs/${id}/costs`, payload: {} });
    const refused = await send(); expect(refused.statusCode).toBe(422); expect(refused.json()).toEqual({ error: 'NoWarrantyCheckPerformed' });
    expect((await send()).statusCode).toBe(403); expect((await send()).statusCode).toBe(409);
    expect((await app.inject(`/api/repairs/${id}`)).statusCode).toBe(404);
    expect((await app.inject('/api/repairs/not-a-repair')).statusCode).toBe(400);
    expect((await app.inject({ method: 'POST', url: '/api/repairs/not-a-repair/costs', payload: {} })).statusCode).toBe(400);
    expect((await app.inject({ method: 'POST', url: '/api/warranty-checks', payload: '[]', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
    expect(recordCost).toHaveBeenCalledTimes(3); await app.close();
  });
  it('rejects an unauthenticated caller before any read or write', async () => {
    const repairs = { list: vi.fn(), read: vi.fn(), recordCheck: vi.fn(), recordCost: vi.fn() };
    const app = build(repairs, async () => { throw Error('no session'); });
    for (const request of [{ method: 'GET' as const, url: '/api/repairs' }, { method: 'GET' as const, url: `/api/repairs/${id}` },
      { method: 'POST' as const, url: '/api/warranty-checks', payload: {} }, { method: 'POST' as const, url: `/api/repairs/${id}/costs`, payload: {} }]) expect((await app.inject(request)).statusCode).toBe(401);
    for (const spy of Object.values(repairs)) expect(spy).not.toHaveBeenCalled();
    await app.close();
  });
});

it('central policy opens repair reads to IT and Finance and both writes to IT role 10 only', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const allowed = (roles: readonly number[], email: string, method: string, url: string) =>
    authorizeRoute(db as never, { personId: 'ORG-TEXT-1', roles, company_email: email }, { method, routeOptions: { url } } as never);
  for (const [roles, email, reads, writes] of [[[10], 'it@ops.example.org', true, true], [[40], 'staff1@ops.example.org', true, false], [[70], 'staff2@ops.example.org', false, false],
    [[50], 'security@ops.example.org', false, false], [[60], 'leader@ops.example.org', false, false], [[], 'employee@ops.example.org', false, false]] as const) {
    for (const url of ['/api/repairs', '/api/repairs/:repairEventId']) expect(await allowed(roles, email, 'GET', url)).toBe(reads);
    for (const url of ['/api/warranty-checks', '/api/repairs/:repairEventId/costs']) expect(await allowed(roles, email, 'POST', url)).toBe(writes);
  }
  expect(await allowed([10], 'it@ops.example.org', 'POST', '/api/repairs/:repairEventId/payments')).toBe(false);
});
