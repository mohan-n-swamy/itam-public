import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerFinanceSpendRoutes } from '../routes/finance-spend-routes.js';
import { FinanceSpendRefusedError, parseFinanceSpendCommand } from '../../services/finance-spend-publication.js';
import { authorizeRoute } from '../../services/access-policy.js';

const GET = '/api/finance-portal/spend', POST = '/api/finance-portal/spend-manifests';
const command = { idempotency_key: '11111111-1111-4111-8111-111111111111', reason: 'Source publication', source_id: '22222222-2222-4222-8222-222222222222', document_id: '33333333-3333-4333-8333-333333333333',
  publication_id: '44444444-4444-4444-8444-444444444444', expected_manifest_id: null, external_manifest_reference: 'Synthetic extract', completeness_statement: 'Synthetic statement', invoices: [], commitments: [], settlements: [], exclusions: [] };
describe('Finance spend HTTP boundary', () => {
  async function setup(authenticated = true) {
    const app = Fastify();
    const publish = vi.fn(async (body: unknown, actor: string) => ({ ...parseFinanceSpendCommand(body), actor }));
    const read = vi.fn(async () => ({ manifest: null, rollup: null, refusal: 'NEEDS_LIVE_WIRE', allowed_operations: [] }));
    registerFinanceSpendRoutes(app, {
      resolvePerson: async () => { if (!authenticated) throw Error('No session'); return 'real-session-person'; },
      spend: { publish, read } as unknown as Parameters<typeof registerFinanceSpendRoutes>[1]['spend'],
    });
    await app.ready();
    return { app, publish, read };
  }
  it('never invokes Finance spend without an authenticated identity', async () => {
    const { app, publish, read } = await setup(false);
    try {
      expect((await app.inject(GET)).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(401);
      expect(publish).not.toHaveBeenCalled(); expect(read).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
  it('binds a strict manifest to session identity, keeps every unpublished-state field and refuses injection', async () => {
    const { app } = await setup();
    try {
      const read = await app.inject(GET);
      expect(read.statusCode).toBe(200); expect(read.headers['cache-control']).toBe('no-store');
      expect(read.json()).toEqual({ manifest: null, rollup: null, refusal: 'NEEDS_LIVE_WIRE', allowed_operations: [] });
      const result = await app.inject({ method: 'POST', url: POST, payload: command });
      expect(result.statusCode).toBe(200); expect(result.json().actor).toBe('real-session-person'); expect(result.json().expected_manifest_id).toBeNull();
      expect(result.headers['cache-control']).toBe('no-store');
      expect((await app.inject({ method: 'POST', url: POST, payload: { ...command, actor_person_id: 'other' } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: POST, payload: { ...command, invoices: [{ amount_paise: '1' }] } })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: POST, payload: 'not json', headers: { 'content-type': 'application/json' } })).statusCode).toBe(400);
    } finally { await app.close(); }
  });
  it('maps domain refusals, write races and hides database errors', async () => {
    const { app, publish } = await setup();
    try {
      publish.mockRejectedValueOnce(new FinanceSpendRefusedError('Only publisher', 403));
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(403);
      publish.mockRejectedValueOnce(Object.assign(Error('duplicate key'), { code: '23505' }));
      expect((await app.inject({ method: 'POST', url: POST, payload: command })).statusCode).toBe(409);
      publish.mockRejectedValueOnce(Error('secret database detail'));
      const result = await app.inject({ method: 'POST', url: POST, payload: command });
      expect(result.statusCode).toBe(500); expect(result.body).not.toContain('secret');
    } finally { await app.close(); }
  });
  it('requires Finance for publication and allows established aggregate reader roles only', async () => {
    const db = { query: vi.fn() };
    for (const role of [10, 40, 50, 60, 70]) {
      for (const [method, url, allowed] of [['GET', GET, [40, 60, 70]], ['POST', POST, [40]]] as const) {
        const request = { method, routeOptions: { url } };
        expect(await authorizeRoute(db as never, { personId: 'person', roles: [role] }, request as never)).toBe((allowed as readonly number[]).includes(role));
      }
    }
    expect(db.query).not.toHaveBeenCalled();
  });
});
