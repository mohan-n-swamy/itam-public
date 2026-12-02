import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard, type AuthGuard } from '../server.js';
import type { DbHandle, Queryable } from '../../db/pool.js';

describe('createApp', () => {
  it('refuses birth on an existing custody projection before SQL movement or audit', async () => {
    const statements: string[] = [];
    const query: Queryable['query'] = async (sql) => {
      statements.push(sql);
      return { rows: sql.includes('FROM asset_current_state') ? [{ asset_id: 'asset-1' }] : sql.includes('SELECT p.person_id FROM itam.people_employee') ? [{person_id:'person-1'}] : [], rowCount: 1 };
    };
    const app = createApp({ query, transaction: async (fn) => fn({ query }), end: async () => {} },
      { resolvePerson: async () => 'person-1' });
    try {
      const response = await app.inject({ method: 'POST', url: '/api/assets/asset-1/movements', payload: {
        kind: 'birth', action_code: 140, custodian_kind_code: 20, custodian_location_id: 'location-1',
        origin_system_code: 10, movement_kind_code: 30, event_at: '2026-09-06T00:00:00Z',
      } });
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
      expect(statements.some((sql) => sql.includes('pg_advisory_xact_lock'))).toBe(true);
      expect(statements.some((sql) => sql.includes('applyMovement(') || sql.includes('INSERT INTO audit_event'))).toBe(false);
    } finally { await app.close(); }
  });
  it('rechecks the actor after waiting for custody and refuses revocation before any movement or audit', async () => {
    let currentActor = true, release!: () => void, started!: () => void;
    const waiting = new Promise<void>(resolve => { started = resolve; });
    const held = new Promise<void>(resolve => { release = resolve; });
    const statements: string[] = [];
    const query: Queryable['query'] = async (sql, params) => {
      statements.push(sql);
      if (sql.includes('pg_advisory_xact_lock')) { started(); await held; }
      if (sql.includes('SELECT p.person_id FROM itam.people_employee')) {
        expect(params).toEqual(['person-1']);
        return {rows:currentActor?[{person_id:'person-1'}]:[],rowCount:currentActor?1:0};
      }
      return {rows:[],rowCount:0};
    };
    const app=createApp({query,transaction:async fn=>fn({query}),end:async()=>{}},{resolvePerson:async()=> 'person-1'});
    try {
      const pending=app.inject({method:'POST',url:'/api/assets/asset-1/movements',payload:{kind:'birth',action_code:140,
        custodian_kind_code:20,custodian_location_id:'location-1',origin_system_code:10,movement_kind_code:30,event_at:'2026-09-07T00:00:00Z'}});
      await waiting;currentActor=false;release();
      const response=await pending;expect(response.statusCode).toBe(403);expect(response.json().error).toBe('CustodyAccessRefused');
      expect(statements.some(sql=>sql.includes('applyMovement(')||sql.includes('INSERT INTO audit_event'))).toBe(false);
    } finally {release();await app.close();}
  });
  it.each([
    '/api/budget/aggregate?fy=2026&quarter=2&category_code=1&locations=Delhi',
    '/api/finance/book-value?as_of=2026-09-05',
    '/api/finance/run-rate?period=2026-Q2&currency=INR',
    '/api/finance/orphan-spend?as_of=2026-09-05',
  ])('registers S7 read behind the real unwired auth guard: %s', async (url) => {
    const app = createApp(fakeDb(), needsLiveWireAuthGuard());
    const res = await app.inject(url);
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('SSO OAuth');
    await app.close();
  });

  it.each(['/api/security/assets?view=barred', '/api/security/bar-reasons'])(
    'registers security reads and refuses unavailable identity: %s', async url => {
      const app = createApp(fakeDb(), needsLiveWireAuthGuard());
      try {
        const res = await app.inject(url);
        expect(res.statusCode).toBe(401);
        expect(res.json().error).toBe('unauthenticated');
      } finally { await app.close(); }
    });

  it.each([
    ['GET' as const, '/api/provisional-people/queue'],
    ['POST' as const, '/api/provisional-people/11111111-1111-4111-8111-111111111111/confirm'],
  ])('mounts provisional-person route and refuses unavailable identity: %s %s', async (method, url) => {
    const app = createApp(fakeDb(), needsLiveWireAuthGuard());
    try {
      const res = await app.inject({ method, url, ...(method === 'POST' ? { payload: {} } : {}) });
      expect(res.statusCode).toBe(401);
      expect(res.json().error).toBe('unauthenticated');
    } finally { await app.close(); }
  });

  it('wires server, routes, services and adapters', async () => {
    const db = fakeDb();
    const auth: AuthGuard = { resolvePerson: async () => 'EMP-1' };
    const app = createApp(db, auth);

    const ready = await app.inject({ method: 'GET', url: '/readyz' });
    expect(ready.statusCode).toBe(200);

    const asset = await app.inject({ method: 'GET', url: '/api/assets/nope', headers: { authorization: 'test' } });
    expect(asset.statusCode).toBe(404);

    const due = await app.inject({ method: 'GET', url: '/api/queues/due', headers: { authorization: 'test' } });
    expect(due.statusCode).toBe(501);
    expect(due.json().error).toContain('NEEDS_LIVE_WIRE: due-queue facts and events are not wired');

    const feedHealth = await app.inject({
      method: 'GET',
      url: '/api/feeds/health',
      headers: { authorization: 'test' },
    });
    expect(feedHealth.statusCode).toBe(200);
    const feeds = feedHealth.json();
    expect(feeds.length).toBeGreaterThan(0);
    for (const feed of feeds) {
      expect(feed.health).toBe('red');
      expect(feed.last_ok_at).toBeNull();
      expect(feed.last_attempt_at).toBeNull();
    }

    await app.close();
  });
});

function fakeDb(): DbHandle {
  const query: Queryable['query'] = async (sql) => {
    if (sql.includes('SELECT max(number) FROM migration')) {
      return { rows: [{ max: 12 }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  };
  return {
    query,
    transaction: async (fn) => fn({ query }),
    end: async () => undefined,
  };
}
