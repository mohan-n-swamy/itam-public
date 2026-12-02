import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerGlobalSearchRoutes } from '../routes/global-search-routes.js';

describe('global search HTTP boundary', () => {
  it.each(['', '   ', 'x'.repeat(201), 'tag\nvalue'])('refuses malformed query %j', async q => {
    const app = Fastify();
    registerGlobalSearchRoutes(app, { resolvePerson: async () => 'person', search: async () => [] });
    const response = await app.inject({ method: 'GET', url: `/api/search?q=${encodeURIComponent(q)}` });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ error: 'invalid_query' });
  });

  it('trims the query and preserves ordered, explicit ambiguous results', async () => {
    const app = Fastify();
    const calls: unknown[] = [];
    registerGlobalSearchRoutes(app, { resolvePerson: async () => 'viewer', search: async input => {
      calls.push(input);
      return [{ kind: 'asset', asset_id: 'tag-match' }, { kind: 'asset', asset_id: 'serial-match' },
        { kind: 'request', request_id: 'request-match' }];
    } });
    const response = await app.inject({ method: 'GET', url: '/api/search?q=%20MATCH%20' });
    expect(response.statusCode).toBe(200);
    expect(calls).toEqual([{ person_id: 'viewer', query: 'MATCH' }]);
    expect(response.json()).toEqual({ results: [
      { kind: 'asset', asset_id: 'tag-match' }, { kind: 'asset', asset_id: 'serial-match' },
      { kind: 'request', request_id: 'request-match' },
    ] });
  });

  it('returns an honest empty result and never converts a source failure to empty', async () => {
    const empty = Fastify();
    registerGlobalSearchRoutes(empty, { resolvePerson: async () => 'viewer', search: async () => [] });
    expect((await empty.inject({ method: 'GET', url: '/api/search?q=unknown' })).json()).toEqual({ results: [] });

    const failed = Fastify();
    registerGlobalSearchRoutes(failed, { resolvePerson: async () => 'viewer', search: async () => { throw new Error('source failed'); } });
    const response = await failed.inject({ method: 'GET', url: '/api/search?q=known' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).not.toEqual({ results: [] });
  });
});
