import { expect, it } from 'vitest';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { authorizeRoute } from '../../services/access-policy.js';
import type { DbHandle } from '../../db/pool.js';

it('mounts every software route behind authentication in createApp', async () => {
  const db: DbHandle = { query: async () => { throw Error('No unauthenticated SQL'); }, transaction: async () => { throw Error('No unauthenticated SQL'); }, end: async () => {} };
  const app = createApp(db, needsLiveWireAuthGuard());
  try {
    for (const url of ['/api/software/products', '/api/software/products/product', '/api/software/products/product/history',
      '/api/software/products/product/replay', '/api/software/people/person/seats']) {
      expect((await app.inject(url)).statusCode).toBe(401);
    }
    expect((await app.inject({ method: 'POST', url: '/api/software/operations', payload: {} })).statusCode).toBe(401);
  } finally { await app.close(); }
});

it('composes route authorization with service role checks and own-person scope', async () => {
  let roles: number[] = [];
  let transactions = 0;
  const db: DbHandle = {
    query: async sql => ({ rows: sql.includes('FROM people_employee p') ? [{ person_id: 'person', status: 'active', date_of_exit: null,
      roles, feed_fresh: true, computed_at: '2026-09-01T00:00:00Z', feed_as_of: '2026-09-01T00:00:00Z' }] : [], rowCount: 0 }),
    transaction: async work => { transactions++; return work(db); }, end: async () => {},
  };
  const app = createApp(db, {
    resolvePerson: async () => 'person',
    install: app => { app.addHook('preHandler', async (request, reply) => {
      if (!await authorizeRoute(db, { personId: 'person', roles, company_email: 'staff2@ops.example.org' }, request)) {
        return reply.code(403).send({ error: 'forbidden' });
      }
    }); },
  });
  try {
    expect((await app.inject('/api/software/people/person/seats')).statusCode).toBe(200);
    const before = transactions;
    for (const url of ['/api/software/people/other/seats', '/api/software/products', '/api/software/products/product']) {
      expect((await app.inject(url)).statusCode).toBe(403);
    }
    expect(transactions).toBe(before);
    for (const role of [10, 50, 70, 100]) {
      roles = [role];
      expect((await app.inject('/api/software/products/product')).statusCode).toBe(404);
      expect((await app.inject('/api/software/widgets')).statusCode).toBe(403);
      for (const operation of ['product_security_review', 'product_approve', 'product_activate', 'product_retire',
        'product_deprecate', 'product_review', 'record_probe', 'first_entitlement', 'assign_seat', 'manual_seat_entry', 'reclaim_seat', 'reverse_event', 'unknown']) {
        const allowed = operation === 'product_security_review' ? role === 50
          : ['product_approve', 'product_activate', 'product_retire'].includes(operation) ? role === 100
            : operation === 'product_deprecate' ? [10, 100].includes(role) : operation !== 'unknown' && role === 10;
        // Missing required command fields produce 400 only after the mounted handler is authorized.
        const response = await app.inject({ method: 'POST', url: '/api/software/operations', payload: { operation } });
        expect(response.statusCode, `${role}: ${operation}`).toBe(allowed ? 400 : 403);
      }
    }
  } finally { await app.close(); }
});
