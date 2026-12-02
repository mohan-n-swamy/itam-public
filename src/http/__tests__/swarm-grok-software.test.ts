import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerSoftwareRoutes } from '../routes/software-routes.js';
import { SoftwareRefusedError, parseSoftwareCommand } from '../../services/software-portal.js';

const id = '00000000-0000-4000-8000-000000000001';
const assign = { operation: 'assign_seat', idempotency_key: id, product_id: 'prod-1', person_id: 'holder-1', request_id: id };

describe('software HTTP boundary', () => {
  it('preserves request and product identities on assign', () => {
    expect(parseSoftwareCommand(assign)).toMatchObject({ product_id: 'prod-1', person_id: 'holder-1', request_id: id });
  });

  it('binds the authenticated actor and refuses a forged actor field', async () => {
    const execute = vi.fn(async (input, actor) => ({ actor, operation: (input as { operation: string }).operation }));
    const app = Fastify();
    registerSoftwareRoutes(app, {
      resolvePerson: async () => 'actual-human',
      software: { execute, list: vi.fn(), read: vi.fn(), seatsForPerson: vi.fn(), history: vi.fn(), replay: vi.fn() },
    });
    try {
      const response = await app.inject({ method: 'POST', url: '/api/software/operations', payload: assign });
      expect(response.statusCode).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(execute).toHaveBeenCalledWith(assign, 'actual-human');
      const forged = await app.inject({ method: 'POST', url: '/api/software/operations', payload: { ...assign, actor_person_id: 'foreign' } });
      expect(forged.statusCode).toBe(400);
      expect(execute).toHaveBeenCalledTimes(1);
    } finally { await app.close(); }
  });

  it('refuses unauthenticated access and maps named service refusals', async () => {
    const seatsForPerson = vi.fn(async () => { throw new SoftwareRefusedError('SoftwareAccessRefusedError', 403); });
    let auth = false;
    const app = Fastify();
    registerSoftwareRoutes(app, {
      resolvePerson: async () => { if (!auth) throw new Error('session'); return 'employee'; },
      software: { execute: vi.fn(), list: vi.fn(), read: vi.fn(), seatsForPerson, history: vi.fn(), replay: vi.fn() },
    });
    try {
      expect((await app.inject('/api/software/people/holder-1/seats')).statusCode).toBe(401);
      expect(seatsForPerson).not.toHaveBeenCalled();
      auth = true;
      const denied = await app.inject('/api/software/people/holder-1/seats');
      expect(denied.statusCode).toBe(403);
      expect(denied.json()).toEqual({ error: 'SoftwareAccessRefusedError' });
    } finally { await app.close(); }
  });

  it.each([
    ['/api/software/widgets', 400],
    ['/api/software/products?limit=0', 400],
    ['/api/software/people/bad%20id/seats', 400],
  ])('rejects malformed reads before service work: %s', async (url, status) => {
    const list = vi.fn(async () => { throw new SoftwareRefusedError('SoftwareInputRefusedError', 400); });
    const app = Fastify();
    registerSoftwareRoutes(app, {
      resolvePerson: async () => 'employee',
      software: { execute: vi.fn(), list, read: vi.fn(async () => { throw new SoftwareRefusedError('SoftwareInputRefusedError', 400); }),
        seatsForPerson: vi.fn(async () => { throw new SoftwareRefusedError('SoftwareInputRefusedError', 400); }), history: vi.fn(), replay: vi.fn() },
    });
    try {
      const result = await app.inject(url);
      expect(result.statusCode).toBe(status);
    } finally { await app.close(); }
  });

  it('does not leak internal errors', async () => {
    const execute = vi.fn(async () => { throw new Error('password=private database URL'); });
    const app = Fastify();
    registerSoftwareRoutes(app, {
      resolvePerson: async () => 'actual-human',
      software: { execute, list: vi.fn(), read: vi.fn(), seatsForPerson: vi.fn(), history: vi.fn(), replay: vi.fn() },
    });
    try {
      const failed = await app.inject({ method: 'POST', url: '/api/software/operations', payload: assign });
      expect(failed.statusCode).toBe(500);
      expect(failed.body).not.toContain('password');
    } finally { await app.close(); }
  });
});
