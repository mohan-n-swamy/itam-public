import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerCustodyRoutes, type CustodyRouteDeps } from '../routes/custody-routes.js';
import { CustodyRefusedError, parseCustodyCommand } from '../../services/custody-portal.js';

function server() {
  const app = Fastify();
  const execute = vi.fn<CustodyRouteDeps['execute']>(async value => {
    const command = parseCustodyCommand(value);
    return { ...command, movement_id: randomUUID(), audit_event_id: randomUUID(), service_event_ids: [], gate_event_ids: [], state_code: 140, loaner_return_by: null };
  });
  const resolvePerson = vi.fn(async () => 'authenticated-it');
  const deps: CustodyRouteDeps = { execute, resolvePerson,
    readAsset: async () => { throw new CustodyRefusedError('CustodyAssetNotFound', 404); },
    listAssets: vi.fn(async () => ({ rows: [], next_cursor: null })) };
  registerCustodyRoutes(app, deps); return { app, execute, resolvePerson, deps };
}
const asset = randomUUID();
const body = { operation: 'loaner_pool_entry', idempotency_key: randomUUID(), expected_movement_id: randomUUID(),
  observed_at: '2026-09-07T10:00:00Z', evidence_ref: 'Physical observation', ready_for_loan: true, recovered_machine: true };
describe('custody HTTP boundary', () => {
  it('passes the authenticated human and the path asset to the service', async () => {
    const { app, execute } = server();
    try {
      const result = await app.inject({ method: 'POST', url: `/api/assets/${asset}/custody`, payload: body });
      expect(result.statusCode).toBe(200);
      expect(execute).toHaveBeenCalledWith({ ...body, asset_id: asset }, 'authenticated-it');
      expect(result.headers['cache-control']).toBe('no-store');
    } finally { await app.close(); }
  });
  it.each([{ actor_id: 'someone-else' }, { to_state_code: 110 }, { asset_id: randomUUID() }])('refuses a forged body field %j', async extra => {
    const { app } = server();
    try { expect((await app.inject({ method: 'POST', url: `/api/assets/${asset}/custody`, payload: { ...body, ...extra } })).statusCode).toBe(400); }
    finally { await app.close(); }
  });
  it('does not execute without an authenticated session', async () => {
    const { app, execute, resolvePerson } = server(); resolvePerson.mockRejectedValue(new Error('No session'));
    try {
      expect((await app.inject({ method: 'POST', url: `/api/assets/${asset}/custody`, payload: body })).statusCode).toBe(401);
      expect(execute).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it('preserves actionable evidence blockers and state conflicts', async () => {
    const { app, execute } = server(); execute.mockRejectedValue(new CustodyRefusedError('CustodyReadinessRefused', 422, ['WipeAttestationRequired']));
    try {
      const response = await app.inject({ method: 'POST', url: `/api/assets/${asset}/custody`, payload: body });
      expect(response.statusCode).toBe(422);
      expect(response.json()).toEqual({ error: 'CustodyReadinessRefused', blockers: ['WipeAttestationRequired'] });
    } finally { await app.close(); }
  });
  it('refuses unsupported list filters', async () => {
    const { app, deps } = server();
    try { expect((await app.inject('/api/custody/assets?state_code=110')).statusCode).toBe(400); expect(deps.listAssets).not.toHaveBeenCalled(); }
    finally { await app.close(); }
  });
});
