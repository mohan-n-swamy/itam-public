import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerReconciliationRoutes, type ReconciliationRouteDeps } from '../routes/reconciliation-routes.js';
import { parseReconciliationCommand, ReconciliationRefusedError } from '../../services/reconciliation-portal.js';
import { CoverageFloorRefusedError } from '../../services/reconciliation.js';

const body = () => ({ operation: 'compute', idempotency_key: randomUUID(), cycle_id: randomUUID(), reason: 'Publish actual drive result' });
function server() {
  const app = Fastify();
  const execute = vi.fn<ReconciliationRouteDeps['execute']>(async input => {
    const c = parseReconciliationCommand(input);
    return { idempotency_key: c.idempotency_key, operation: c.operation, cycle_id: randomUUID(), audit_event_id: randomUUID(),
      observation_id: null, discrepancy_event_ids: [], report_id: null, policy_version_id: null, closed_at: null };
  });
  const deps: ReconciliationRouteDeps = { execute, resolvePerson: vi.fn(async () => 'signed-in-person'),
    options: vi.fn(async () => ({ sites: [], scanners: [], allowed_operations: ['open'] })),
    observations: vi.fn(async () => ({rows:[],next_cursor:null})),
    list: vi.fn(async () => ({ rows: [], next_cursor: null })), detail: vi.fn(async () => ({})) };
  registerReconciliationRoutes(app, deps); return { app, deps };
}
describe('reconciliation HTTP boundary', () => {
  it('passes the authenticated human, preserving unsupported body fields for refusal', async () => {
    const { app, deps } = server(); const input = body();
    try {
      const accepted = await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: input });
      expect(accepted.statusCode).toBe(200); expect(deps.execute).toHaveBeenCalledWith(input, 'signed-in-person');
      expect(accepted.headers['cache-control']).toBe('no-store');
      expect((await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: { ...input, actor_id: 'forged' } })).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it('refuses absent authentication before any operation', async () => {
    const { app, deps } = server(); vi.mocked(deps.resolvePerson).mockRejectedValue(new Error('No session'));
    try { expect((await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: body() })).statusCode).toBe(401);
      expect(deps.execute).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
  it.each([[new ReconciliationRefusedError('ReconciliationCoveragePolicyUnavailable', 422), 422, 'ReconciliationCoveragePolicyUnavailable'],
    [new CoverageFloorRefusedError(), 422, 'CoverageFloorRefusedError'],
    [new ReconciliationRefusedError('ReconciliationAccessRefused', 403), 403, 'ReconciliationAccessRefused'],
    [new Error('private database details'), 500, 'internal_server_error']] as const)('returns an actionable bounded refusal', async (error, code, name) => {
    const { app, deps } = server(); vi.mocked(deps.execute).mockRejectedValue(error);
    try { const response = await app.inject({ method: 'POST', url: '/api/reconciliation/operations', payload: body() });
      expect(response.statusCode).toBe(code); expect(response.json()).toEqual({ error: name }); } finally { await app.close(); }
  });
  it('rejects unknown list filters instead of silently widening scope', async () => {
    const { app, deps } = server();
    try { expect((await app.inject('/api/reconciliation/cycles?actor_id=someone')).statusCode).toBe(400);
      expect(deps.list).not.toHaveBeenCalled(); } finally { await app.close(); }
  });
});
