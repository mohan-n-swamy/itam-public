// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { RbacRefusedError, type RbacRead, type createRbacPortal } from '../../services/rbac-portal.js';
import { registerRbacRoutes } from '../routes/rbac-routes.js';

const read: RbacRead = { actor: { person_id: 'admin', roles: [{ role_code: 70, role: 'Sysadmin' }] }, can_administer: true,
  writes_available: false, writes_requirement: 'S22 grant authority unstated', grants: [], approved: [] };
function stub() {
  return { read: vi.fn(async () => read),
    // The only truthful execute today: the authority refusal, never a success.
    execute: vi.fn(async () => { throw new RbacRefusedError('RbacWriteAuthorityUnavailable', 501); }) } satisfies ReturnType<typeof createRbacPortal>;
}

describe('rbac HTTP boundary', () => {
  it('binds the read to the authenticated actor', async () => {
    const app = Fastify(), rbac = stub();
    registerRbacRoutes(app, { resolvePerson: async () => 'authenticated-person', ...rbac });
    try {
      const response = await app.inject('/api/rbac/grants');
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(read);
      expect(rbac.read).toHaveBeenCalledWith('authenticated-person');
    } finally { await app.close(); }
  });
  it.each([
    ['/api/rbac/grants', { idempotency_key: '00000000-0000-4000-8000-0000000000bb', person_id: 'p1', role_code: 80, reason: 'sheet onboarding' }],
    ['/api/rbac/revocations', { idempotency_key: '00000000-0000-4000-8000-0000000000bb', person_id: 'p1', role_code: 80, reason: 'access review' }],
  ] as const)('reports writes on %s as authority-unavailable, never as success', async (url, payload) => {
    const app = Fastify(), rbac = stub();
    registerRbacRoutes(app, { resolvePerson: async () => 'admin', ...rbac });
    try {
      const response = await app.inject({ method: 'POST', url, payload });
      expect(response.statusCode).toBe(501);
      expect(response.json()).toEqual({ error: 'RbacWriteAuthorityUnavailable' });
      expect(rbac.execute).toHaveBeenCalledWith(expect.objectContaining({ idempotency_key: payload.idempotency_key }), 'admin');
    } finally { await app.close(); }
  });
  it('rejects a body-supplied operation before the service and refuses malformed input by name', async () => {
    const app = Fastify(), rbac = stub();
    registerRbacRoutes(app, { resolvePerson: async () => 'admin', ...rbac });
    try {
      const forged = await app.inject({ method: 'POST', url: '/api/rbac/revocations', payload: { operation: 'grant',
        idempotency_key: '00000000-0000-4000-8000-0000000000bb', person_id: 'p1', role_code: 80, reason: 'forged' } });
      expect(forged.statusCode).toBe(400);
      expect(rbac.execute).not.toHaveBeenCalled();
      const malformed = await app.inject({ method: 'POST', url: '/api/rbac/grants', payload: { operation: 'no-such-operation' } });
      expect(malformed.statusCode).toBe(400);
      expect(malformed.json()).toEqual({ error: 'RbacInputRefused' });
    } finally { await app.close(); }
  });
  it('keeps unauthenticated callers out and never leaks internals', async () => {
    const app = Fastify(), rbac = stub();
    let signedIn = false;
    registerRbacRoutes(app, { resolvePerson: async () => { if (!signedIn) throw new Error('private session detail'); return 'admin'; }, ...rbac });
    try {
      expect((await app.inject('/api/rbac/grants')).statusCode).toBe(401);
      signedIn = true;
      rbac.read.mockRejectedValueOnce(new RbacRefusedError('RbacAccessRefused', 403));
      expect((await app.inject('/api/rbac/grants')).json()).toEqual({ error: 'RbacAccessRefused' });
      rbac.read.mockRejectedValueOnce(new Error('postgres://secret@host/db'));
      const failed = await app.inject('/api/rbac/grants');
      expect(failed.statusCode).toBe(500);
      expect(failed.json()).toEqual({ error: 'internal_server_error' });
      expect(failed.body).not.toContain('secret');
    } finally { await app.close(); }
  });
  it('refuses unexpected query parameters on the read', async () => {
    const app = Fastify(), rbac = stub();
    registerRbacRoutes(app, { resolvePerson: async () => 'admin', ...rbac });
    try {
      expect((await app.inject('/api/rbac/grants?include_credentials=true')).statusCode).toBe(400);
      expect(rbac.read).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });
});
