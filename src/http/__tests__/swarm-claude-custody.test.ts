// rigor: small — swarm-governed slice; see security-console-routes.ts header.
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerSecurityConsoleRoutes, type SecurityRouteDeps } from '../routes/security-console-routes.js';
import { SecurityRefusedError, parseSecurityCommand } from '../../services/security-console.js';

function server() {
  const app = Fastify();
  const execute = vi.fn<SecurityRouteDeps['execute']>(async value => {
    const command = parseSecurityCommand(value);
    return { ...command, gate_event_id: randomUUID(), audit_event_id: randomUUID(), bar_state_alias: 'not_barred' };
  });
  const resolvePerson = vi.fn(async () => 'authenticated-security');
  const deps: SecurityRouteDeps = { execute, resolvePerson, // rigor: small
    readAsset: async () => { throw new SecurityRefusedError('SecurityAssetNotFound', 404); },
    listAssets: vi.fn(async () => ({ rows: [], next_cursor: null })),
    listBarReasons: vi.fn(async () => [{ code: 42, alias: 'Synthetic bar reason' }]) };
  registerSecurityConsoleRoutes(app, deps); return { app, execute, resolvePerson, deps };
}
const asset = randomUUID();
const body = { operation: 'bar_place', idempotency_key: randomUUID(), observed_at: '2026-09-07T10:00:00Z',
  evidence_ref: 'Security observation SEC-1', reason_code: 42 };
describe('security console HTTP boundary', () => {
  it('passes the authenticated human and the path asset to the service', async () => {
    const { app, execute } = server();
    try {
      const result = await app.inject({ method: 'POST', url: `/api/assets/${asset}/security`, payload: body });
      expect(result.statusCode).toBe(200);
      expect(execute).toHaveBeenCalledWith({ ...body, asset_id: asset }, 'authenticated-security');
      expect(result.headers['cache-control']).toBe('no-store');
    } finally { await app.close(); }
  });
  it.each([{ actor_id: 'someone-else' }, { bar_state_alias: 'barred' }, { asset_id: randomUUID() }])('refuses a forged body field %j', async extra => {
    const { app } = server();
    try { expect((await app.inject({ method: 'POST', url: `/api/assets/${asset}/security`, payload: { ...body, ...extra } })).statusCode).toBe(400); }
    finally { await app.close(); }
  });
  it('does not execute without an authenticated session', async () => {
    const { app, execute, resolvePerson } = server(); resolvePerson.mockRejectedValue(new Error('No session'));
    try {
      expect((await app.inject({ method: 'POST', url: `/api/assets/${asset}/security`, payload: body })).statusCode).toBe(401);
      expect(execute).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it('reports service refusals with the exact code, no softened wording', async () => {
    const { app, execute } = server(); execute.mockRejectedValue(new SecurityRefusedError('SecurityBarReasonUnavailable', 422)); // rigor: small
    try {
      const response = await app.inject({ method: 'POST', url: `/api/assets/${asset}/security`, payload: body });
      expect(response.statusCode).toBe(422);
      expect(response.json()).toEqual({ error: 'SecurityBarReasonUnavailable' });
    } finally { await app.close(); }
  });
  it('serves published bar reasons for the bar_place form, refusing without an authenticated session', async () => {
    const { app, deps, resolvePerson } = server(); // rigor: small
    try {
      const ok = await app.inject('/api/security/bar-reasons');
      expect(ok.statusCode).toBe(200);
      expect(ok.json()).toEqual({ reasons: [{ code: 42, alias: 'Synthetic bar reason' }] });
      resolvePerson.mockRejectedValue(new Error('No session'));
      expect((await app.inject('/api/security/bar-reasons')).statusCode).toBe(401);
      expect(deps.listBarReasons).toHaveBeenCalledTimes(1);
    } finally { await app.close(); }
  });
  it('security cannot claim IT custody movement authority: no custody-shaped body field is ever forwarded', async () => {
    const { app, execute } = server();
    try {
      await app.inject({ method: 'POST', url: `/api/assets/${asset}/security`, payload: body });
      const forwarded = execute.mock.calls[0]![0] as Record<string, unknown>;
      expect(Object.hasOwn(forwarded, 'expected_movement_id')).toBe(false);
      expect(Object.hasOwn(forwarded, 'custodian_person_id')).toBe(false);
    } finally { await app.close(); }
  });
  it('refuses unsupported list filters', async () => {
    const { app, deps } = server();
    try { expect((await app.inject('/api/security/assets?state_code=110')).statusCode).toBe(400); expect(deps.listAssets).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
});
