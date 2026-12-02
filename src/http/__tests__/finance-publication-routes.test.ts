import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerFinancePublicationRoutes } from '../routes/finance-publication-routes.js';
import { FinanceBudgetRefusedError, parseFinanceBudgetCommand } from '../../services/finance-budget-publication.js';
import { authorizeRoute } from '../../services/access-policy.js';

describe('Finance publication HTTP boundary', () => {
  async function setup(authenticated = true) {
    const app = Fastify();
    const execute = vi.fn(async (body: unknown, actor: string) => ({ ...parseFinanceBudgetCommand(body), actor }));
    const read = vi.fn(async () => ({ publication: null, sources: [], allowed_operations: [] }));
    registerFinancePublicationRoutes(app, {
      resolvePerson: async () => { if (!authenticated) throw Error('No session'); return 'real-session-person'; },
      finance: { execute, read } as unknown as Parameters<typeof registerFinancePublicationRoutes>[1]['finance'],
    });
    await app.ready();
    return { app, execute, read };
  }
  it('never invokes Finance without an authenticated identity', async () => {
    const { app, execute, read } = await setup(false);
    try {
      expect((await app.inject('/api/finance-portal/publication')).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: '/api/finance-portal/operations', payload: {} })).statusCode).toBe(401);
      expect(execute).not.toHaveBeenCalled(); expect(read).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it('binds a strict command to session identity and refuses actor injection', async () => {
    const { app } = await setup();
    const command = { operation: 'prepare_source', title: 'Approved source', reason: 'Source publication', idempotency_key: '11111111-1111-4111-8111-111111111111' };
    try {
      const result = await app.inject({ method: 'POST', url: '/api/finance-portal/operations', payload: command });
      expect(result.statusCode).toBe(200); expect(result.json().actor).toBe('real-session-person');
      expect(result.headers['cache-control']).toBe('no-store');
      expect((await app.inject({ method: 'POST', url: '/api/finance-portal/operations', payload: { ...command, actor_person_id: 'other' } })).statusCode).toBe(400);
      expect((await app.inject('/api/finance-portal/publication?budget_line_id=wrong')).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it('maps domain refusals and hides database errors', async () => {
    const { app, execute } = await setup();
    try {
      execute.mockRejectedValueOnce(new FinanceBudgetRefusedError('Only publisher', 403));
      expect((await app.inject({ method: 'POST', url: '/api/finance-portal/operations', payload: {} })).statusCode).toBe(403);
      execute.mockRejectedValueOnce(Error('secret database detail'));
      const result = await app.inject({ method: 'POST', url: '/api/finance-portal/operations', payload: {} });
      expect(result.statusCode).toBe(500); expect(result.body).not.toContain('secret');
    } finally { await app.close(); }
  });
  it('requires Finance writes and allows established aggregate reader roles only', async () => {
    const db = { query: vi.fn() };
    for (const role of [10,40,50,60,70]) {
      for (const [method, url, allowed] of [['GET','/api/finance-portal/publication',[40,60,70]],['POST','/api/finance-portal/operations',[40]]] as const) {
        const request = { method, routeOptions: { url } };
        expect(await authorizeRoute(db as never, { personId: 'person', roles: [role] }, request as never)).toBe((allowed as readonly number[]).includes(role));
      }
    }
    expect(db.query).not.toHaveBeenCalled();
  });
});
