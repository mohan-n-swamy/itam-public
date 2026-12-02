import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerFaultReportRoutes } from '../routes/fault-report-routes.js';
import { FaultReportRefused } from '../../services/fault-report.js';

const id = '00000000-0000-4000-8000-000000000001', asset = '00000000-0000-4000-8000-000000000002';
const at = '2026-09-19T10:00:00.000Z';
const stored = { report_id: id, asset_id: asset, reporter_person_id: 'ORG-1', description: 'Keyboard fault', asset_snapshot: { serial_number: 'S1', ram: '8 GB', asset_tag: null },
  service_event_id: id, audit_event_id: id, recorded_at: at, undeclared_secret: 'x', external_references: [{ link_id: id, service_event_id: id, actor_person_id: 'ORG-IT',
    recorded_at: at, evidence_sha256: 'a'.repeat(64), source_system: 'osticket', source_base_url: 'https://tickets.example.invalid', ticket_no: '000045-A', ticket_status: 'open' }],
  external_submission_available: false, classification_available: false };
function build(faults: Record<string, ReturnType<typeof vi.fn>>, resolvePerson: () => Promise<string> = async () => 'ORG-1') {
  const app = Fastify(); registerFaultReportRoutes(app, { resolvePerson, faults: faults as never }); return app;
}
describe('fault report route boundary', () => {
  it('serialises every declared field, keeps ISO instants and snapshot keys, and drops anything undeclared', async () => {
    const capture = vi.fn().mockResolvedValue(stored), app = build({ capture });
    const response = await app.inject({ method: 'POST', url: '/api/faults', payload: { actor: 'forged', description: 'x' } });
    expect(response.statusCode).toBe(200); expect(response.headers['cache-control']).toBe('no-store');
    expect(capture).toHaveBeenCalledWith({ actor: 'forged', description: 'x' }, 'ORG-1');
    const { undeclared_secret: _, external_references, ...declared } = stored, { ticket_status: __, ...link } = external_references[0]!;
    expect(response.json()).toEqual({ ...declared, external_references: [link] });
    await app.close();
  });
  it('keeps the loaner view null where the service says null and drops undeclared loan keys', async () => {
    const withheld = { loaner_view_available: false, asset_custody: null, linked_loans: [], swap_back_due: false, loaner_pool_in_reporter_city: null };
    const loan = { kind: 'fault_report', id, basis_landed_at: null, swap_back_due: false, open: true, movement_id: id, loaner_asset_id: asset, loaner_serial_number: null,
      borrower_person_id: 'ORG-1', issued_at: at, loaner_return_by: null };
    const read = vi.fn().mockResolvedValueOnce({ ...stored, ...withheld }).mockResolvedValueOnce({ ...stored, loaner_view_available: true,
      asset_custody: { state_code: 150, state_alias: 'In repair', movement_at: null }, linked_loans: [{ ...loan, custodian_secret: 'x' }], swap_back_due: false, loaner_pool_in_reporter_city: 0 });
    const app = build({ read });
    expect((await app.inject('/api/faults/' + id)).json()).toMatchObject(withheld);
    const body = (await app.inject('/api/faults/' + id)).json();
    expect(body.asset_custody).toEqual({ state_code: 150, state_alias: 'In repair', movement_at: null });
    expect(body.linked_loans).toEqual([loan]); expect(body.loaner_pool_in_reporter_city).toBe(0);
    await app.close();
  });
  it('coerces list paging, returns a null cursor as null and refuses malformed paging before the service', async () => {
    const list = vi.fn().mockResolvedValue({ reports: [stored], next_before: null, external_submission_available: false, classification_available: false }), app = build({ list });
    const response = await app.inject('/api/faults?limit=25&own=true&before=' + id);
    expect(list).toHaveBeenCalledWith('ORG-1', { limit: 25, before: id, own: true });
    expect(response.json().next_before).toBeNull(); expect(response.json().reports[0].recorded_at).toBe(at);
    expect(response.json().reports[0].asset_snapshot).toEqual(stored.asset_snapshot);
    await app.inject('/api/faults'); expect(list).toHaveBeenLastCalledWith('ORG-1', {});
    for (const query of ['limit=0', 'limit=101', 'limit=many', 'before=ticket-45', 'own=everyone', 'reporter=ORG-2']) expect((await app.inject('/api/faults?' + query)).statusCode).toBe(400);
    expect(list).toHaveBeenCalledTimes(2); await app.close();
  });
  it('keeps null asset identity facts null and class codes integer', async () => {
    const reportableAssets = vi.fn().mockResolvedValue({ assets: [{ asset_id: asset, asset_tag: null, serial_number: null, asset_class_code: 10, model: null }] }), app = build({ reportableAssets });
    expect((await app.inject('/api/faults/assets')).json()).toEqual({ assets: [{ asset_id: asset, asset_tag: null, serial_number: null, asset_class_code: 10, model: null }] });
    await app.close();
  });
  it('maps service refusals to their 4xx status, bad identifiers and bodies to 400, never 500', async () => {
    const linkExternal = vi.fn().mockResolvedValueOnce(stored).mockRejectedValue(new FaultReportRefused('FaultOperatorRequired', 403));
    const read = vi.fn().mockRejectedValue(new FaultReportRefused('FaultReportUnavailable', 404)), app = build({ linkExternal, read });
    expect((await app.inject({ method: 'POST', url: `/api/faults/${id}/external-ticket`, payload: {} })).statusCode).toBe(200);
    const refused = await app.inject({ method: 'POST', url: `/api/faults/${id}/external-ticket`, payload: {} });
    expect(refused.statusCode).toBe(403); expect(refused.json()).toEqual({ error: 'FaultOperatorRequired' });
    expect((await app.inject(`/api/faults/${id}`)).statusCode).toBe(404);
    expect((await app.inject('/api/faults/not-a-report')).statusCode).toBe(400);
    expect((await app.inject({ method: 'POST', url: '/api/faults', payload: '[]', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
    expect(read).toHaveBeenCalledTimes(1); await app.close();
  });
  it('rejects an unauthenticated caller before any read or write', async () => {
    const faults = { capture: vi.fn(), list: vi.fn(), read: vi.fn(), linkExternal: vi.fn(), reportableAssets: vi.fn() };
    const app = build(faults, async () => { throw Error('no session'); });
    expect((await app.inject('/api/faults')).statusCode).toBe(401);
    for (const request of [{ method: 'POST' as const, url: '/api/faults', payload: {} }, { method: 'GET' as const, url: '/api/faults/assets' },
      { method: 'GET' as const, url: `/api/faults/${id}` }, { method: 'POST' as const, url: `/api/faults/${id}/external-ticket`, payload: {} }]) expect((await app.inject(request)).statusCode).toBe(401);
    for (const spy of Object.values(faults)) expect(spy).not.toHaveBeenCalled();
    await app.close();
  });
});

it('central policy opens employee capture and scoped reads to every identity, external linking to IT role 10 only', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const allowed = (roles: readonly number[], email: string, method: string, url: string) =>
    authorizeRoute(db as never, { personId: 'ORG-TEXT-1', roles, company_email: email }, { method, routeOptions: { url } } as never);
  for (const [method, url] of [['GET', '/api/faults/assets'], ['GET', '/api/faults'], ['GET', '/api/faults/:reportId'], ['POST', '/api/faults']] as const)
    expect(await allowed([], 'employee@ops.example.org', method, url)).toBe(true);
  for (const [roles, email, expected] of [[[10], 'it@ops.example.org', true], [[70], 'staff2@ops.example.org', false], [[10, 70], 'operator@ops.example.org', true], [[70], 'other@ops.example.org', false],
    [[40], 'staff1@ops.example.org', false], [[50], 'security@ops.example.org', false], [[], 'employee@ops.example.org', false]] as const)
    expect(await allowed(roles, email, 'POST', '/api/faults/:reportId/external-ticket')).toBe(expected);
  expect(await allowed([10], 'it@ops.example.org', 'POST', '/api/faults/:reportId/classification')).toBe(false);
});
