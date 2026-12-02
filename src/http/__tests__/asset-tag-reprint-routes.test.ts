import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerAssetTagReprintRoutes } from '../routes/asset-tag-reprint-routes.js';
import { AssetTagReprintRefused } from '../../services/asset-tag-reprint.js';

const id = '00000000-0000-4000-8000-000000000001', asset = '00000000-0000-4000-8000-000000000002', at = '2026-09-21T10:00:00.000Z';
const gaps = { print_evidence_recorded: false, tag_issuance_available: false };
const stored = { reprint_id: id, asset_id: asset, asset_tag: 'SYNTHETIC-TAG-1', actor_person_id: 'ORG-IT', audit_event_id: id, recorded_at: at, ...gaps, undeclared_secret: 'x', printed_at: at };
const { undeclared_secret: _, printed_at: __, ...declared } = stored;
const url = `/api/assets/${asset}/tag-reprints`;
function build(reprints: Record<string, ReturnType<typeof vi.fn>>, resolvePerson: () => Promise<string> = async () => 'ORG-IT') {
  const app = Fastify(); registerAssetTagReprintRoutes(app, { resolvePerson, reprints: reprints as never }); return app;
}
describe('asset tag reprint route boundary', () => {
  it('serialises every declared field with no-store, passes the raw body and session actor, and drops anything undeclared', async () => {
    const request = vi.fn().mockResolvedValue(stored), app = build({ request });
    const response = await app.inject({ method: 'POST', url, payload: { actor: 'forged' } });
    expect(response.statusCode).toBe(200); expect(response.headers['cache-control']).toBe('no-store');
    expect(request).toHaveBeenCalledWith(asset, { actor: 'forged' }, 'ORG-IT'); expect(response.json()).toEqual(declared);
    await app.close();
  });
  it('keeps an untagged asset null, never an empty string, and states both gaps as false', async () => {
    const list = vi.fn().mockResolvedValueOnce({ asset_id: asset, asset_tag: null, reprints: [], ...gaps })
      .mockResolvedValueOnce({ asset_id: asset, asset_tag: 'SYNTHETIC-TAG-1', reprints: [stored], ...gaps }), app = build({ list });
    expect((await app.inject(url)).json()).toEqual({ asset_id: asset, asset_tag: null, reprints: [], ...gaps });
    expect((await app.inject(url)).json()).toEqual({ asset_id: asset, asset_tag: 'SYNTHETIC-TAG-1', reprints: [declared], ...gaps });
    expect(list).toHaveBeenCalledWith(asset, 'ORG-IT'); await app.close();
  });
  it('maps refusals to their 4xx status, a raced unique key to 409, bad identifiers and bodies to 400', async () => {
    const request = vi.fn().mockRejectedValueOnce(new AssetTagReprintRefused('AssetTagNotIssued')).mockRejectedValueOnce(new AssetTagReprintRefused('ReprintOperatorRequired', 403))
      .mockRejectedValueOnce(Object.assign(Error('duplicate'), { code: '23505' })).mockRejectedValueOnce(new AssetTagReprintRefused('ReprintAssetChanged', 409))
      .mockRejectedValueOnce(Object.assign(Error('AssetTagReprintAuditBindingRequired'), { code: 'P0001' })), list = vi.fn().mockRejectedValue(new AssetTagReprintRefused('ReprintAssetUnavailable', 404)), app = build({ request, list });
    const untagged = await app.inject({ method: 'POST', url, payload: {} });
    expect(untagged.statusCode).toBe(422); expect(untagged.json()).toEqual({ error: 'AssetTagNotIssued' }); expect(untagged.headers['cache-control']).toBe('no-store');
    expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(409);
    const raced = await app.inject({ method: 'POST', url, payload: {} });
    expect(raced.statusCode).toBe(409); expect(raced.json()).toEqual({ error: 'ReprintAssetChanged' });
    const bug = await app.inject({ method: 'POST', url, payload: {} }); // a broken audit binding is a server bug, never dressed as a client conflict
    expect(bug.statusCode).toBe(500); expect(bug.json()).toEqual({ error: 'internal_server_error' });
    expect((await app.inject(url)).statusCode).toBe(404);
    expect((await app.inject('/api/assets/SYNTHETIC-TAG-1/tag-reprints')).statusCode).toBe(400);
    expect((await app.inject({ method: 'POST', url, payload: '[]', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
    expect(request).toHaveBeenCalledTimes(5); expect(list).toHaveBeenCalledTimes(1); await app.close();
  });
  it('rejects an unauthenticated caller before any read or write', async () => {
    const reprints = { request: vi.fn(), list: vi.fn() }, app = build(reprints, async () => { throw Error('no session'); });
    expect((await app.inject(url)).statusCode).toBe(401); expect((await app.inject({ method: 'POST', url, payload: {} })).statusCode).toBe(401);
    for (const spy of Object.values(reprints)) expect(spy).not.toHaveBeenCalled();
    await app.close();
  });
});

it('central policy opens the reprint request to IT role 10 only and its read to the register read roles 10 and 50', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const allowed = (roles: readonly number[], email: string, method: string) =>
    authorizeRoute(db as never, { personId: 'ORG-TEXT-1', roles, company_email: email }, { method, routeOptions: { url: '/api/assets/:assetId/tag-reprints' } } as never);
  for (const [roles, email, read, write] of [[[10], 'it@ops.example.org', true, true], [[50], 'security@ops.example.org', true, false], [[70], 'staff2@ops.example.org', false, false],
    [[40], 'staff1@ops.example.org', false, false], [[60], 'leader@ops.example.org', false, false], [[], 'employee@ops.example.org', false, false]] as const) {
    expect(await allowed(roles, email, 'GET')).toBe(read); expect(await allowed(roles, email, 'POST')).toBe(write);
  }
});
