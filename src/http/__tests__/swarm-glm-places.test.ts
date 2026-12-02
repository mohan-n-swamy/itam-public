// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerSponsoredRoutes, type SponsoredRouteDeps } from '../routes/sponsored-routes.js';
import { SponsoredRefusedError } from '../../services/sponsored-portal.js';
import { registerLocationRoutes, type LocationRouteDeps } from '../routes/location-routes.js';
import { LocationRefusedError } from '../../services/location-portal.js';
import { registerConnectionRoutes, type ConnectionRouteDeps } from '../routes/connection-routes.js';
import { ConnectionRefusedError } from '../../services/connection-portal.js';
import { registerIntegrationRoutes, type IntegrationRouteDeps } from '../routes/integration-routes.js';
import { IntegrationRefusedError } from '../../services/integration-portal.js';

describe('sponsored-routes', () => {
  function app(deps: Partial<SponsoredRouteDeps> = {}) {
    const instance = Fastify();
    registerSponsoredRoutes(instance, {
      resolvePerson: async () => 'admin-1',
      list: async () => ({ rows: [], today: '2026-09-08', next_after: null }),
      read: async () => { throw new SponsoredRefusedError('SponsoredNotFound', 404); },
      execute: async () => { throw new SponsoredRefusedError('SponsoredAccessRefused', 403); },
      ...deps,
    });
    return instance;
  }
  it('returns 401 when the session cannot be resolved (unauthenticated, no leak of internals)', async () => {
    const res = await app({ resolvePerson: async () => { throw new Error('no session'); } }).inject('/api/sponsored/people');
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'unauthenticated' });
  });
  it('propagates a named service refusal with its status code', async () => {
    const res = await app().inject('/api/sponsored/people/11111111-1111-1111-1111-111111111111');
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('SponsoredNotFound');
  });
  it('rejects an unknown query key rather than silently dropping it', async () => {
    const res = await app().inject('/api/sponsored/people?unexpected=1');
    expect(res.statusCode).toBe(400);
  });
  it('preserves unexpected body keys for the service parser (no AJV stripping)', async () => {
    let seen: unknown;
    const res = await app({ execute: async input => { seen = input; return { idempotency_key: '1', sponsored_person_id: '2', operation: 'register', state_code: 10, audit_event_id: '3' }; } })
      .inject({ method: 'POST', url: '/api/sponsored/commands', payload: { operation: 'register', forged_actor: 'someone-else' } });
    expect(res.statusCode).toBe(200);
    expect(seen).toMatchObject({ forged_actor: 'someone-else' });
  });
});

describe('location-routes', () => {
  function app(deps: Partial<LocationRouteDeps> = {}) {
    const instance = Fastify();
    registerLocationRoutes(instance, {
      resolvePerson: async () => 'admin-1',
      list: async () => ({ rows: [], next_after: null }),
      read: async () => { throw new LocationRefusedError('LocationNotFound', 404); },
      execute: async () => { throw new LocationRefusedError('LocationAccessRefused', 403); },
      ...deps,
    });
    return instance;
  }
  it('surfaces the explicit merge refusal before the service is ever called (S32 owns merges)', async () => {
    const res = await app().inject({ method: 'POST', url: '/api/locations/commands', payload: { operation: 'merge' } });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toBe('LocationMergeNotSupportedError');
  });
  it('carries blockers (active holdings) through to the response body', async () => {
    const res = await app({ execute: async () => { throw new LocationRefusedError('LocationHoldingsRefused', 422, ['asset-1']); } })
      .inject({ method: 'POST', url: '/api/locations/commands', payload: { operation: 'close' } });
    expect(res.statusCode).toBe(422);
    expect(res.json().blockers).toEqual(['asset-1']);
  });
});

describe('connection-routes', () => {
  function app(deps: Partial<ConnectionRouteDeps> = {}) {
    const instance = Fastify();
    registerConnectionRoutes(instance, {
      resolvePerson: async () => 'admin-1',
      list: async () => ({ rows: [], next_after: null }),
      read: async () => { throw new ConnectionRefusedError('ConnectionNotFound', 404); },
      execute: async () => { throw new ConnectionRefusedError('ConnectionAccessRefused', 403); },
      ...deps,
    });
    return instance;
  }
  it('rejects a malformed org_held query value rather than coercing it', async () => {
    const res = await app().inject('/api/connections?org_held=maybe');
    expect(res.statusCode).toBe(400);
  });
  it('reads and scopes by holder_person_id', async () => {
    let seenQuery: unknown;
    const res = await app({ list: async query => { seenQuery = query; return { rows: [], next_after: null }; } })
      .inject('/api/connections?holder_person_id=EMP-1');
    expect(res.statusCode).toBe(200);
    expect(seenQuery).toMatchObject({ holder_person_id: 'EMP-1' });
  });
});

describe('integration-routes', () => {
  function app(deps: Partial<IntegrationRouteDeps> = {}) {
    const instance = Fastify();
    registerIntegrationRoutes(instance, {
      resolvePerson: async () => 'admin-1',
      overview: async () => ({ integrations: [], registry_status: 'ok', computed_at: '2026-09-08T04:00:00.000Z' }),
      retry: async () => { throw new IntegrationRefusedError('IntegrationRetryUnsupportedError', 501); },
      reset: async () => { throw new IntegrationRefusedError('IntegrationBreakerOverrideRefusedError', 403); },
      ...deps,
    });
    return instance;
  }
  it('retry always surfaces the explicit unsupported refusal, never a 2xx', async () => {
    const res = await app().inject({ method: 'POST', url: '/api/integrations/hrms/retry' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toBe('IntegrationRetryUnsupportedError');
  });
  it('breaker reset always surfaces the explicit override refusal, never a 2xx', async () => {
    const res = await app().inject({ method: 'POST', url: '/api/integrations/hrms/breaker-reset' });
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe('IntegrationBreakerOverrideRefusedError');
  });
  it('overview sets no-store so a stale health snapshot is never cached client-side', async () => {
    const res = await app().inject('/api/integrations');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});
