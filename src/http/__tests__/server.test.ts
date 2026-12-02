import { describe, expect, it } from 'vitest';
import { buildServer, needsLiveWireAuthGuard, type HealthProbe } from '../server.js';

const okDb: HealthProbe = { ping: async () => ({ ok: true, detail: 'register 1..10' }) };
const sadDb: HealthProbe = { ping: async () => ({ ok: false, detail: 'connection refused' }) };

describe('http spine', () => {
  it('liveness answers without consulting anything, and claims no commit it was not given', async () => {
    const before = process.env.GIT_SHA;
    delete process.env.GIT_SHA;
    try {
      const app = buildServer({ db: sadDb, auth: needsLiveWireAuthGuard() });
      const res = await app.inject({ method: 'GET', url: '/healthz' });
      expect(res.statusCode).toBe(200);
      // null, never a plausible-looking value: a process nobody deployed has no commit
      // to name, and ops/deploy-app.sh compares this field against the SHA it shipped.
      expect(res.json()).toEqual({ ok: true, commit: null });
    } finally {
      if (before === undefined) delete process.env.GIT_SHA;
      else process.env.GIT_SHA = before;
    }
  });

  it('liveness reports the commit it was built from, which is what proves a deploy', async () => {
    const before = process.env.GIT_SHA;
    process.env.GIT_SHA = 'deadbeefcafe';
    try {
      const app = buildServer({ db: sadDb, auth: needsLiveWireAuthGuard() });
      const res = await app.inject({ method: 'GET', url: '/healthz' });
      expect(res.json()).toEqual({ ok: true, commit: 'deadbeefcafe' });
    } finally {
      if (before === undefined) delete process.env.GIT_SHA;
      else process.env.GIT_SHA = before;
    }
  });

  it('readiness is 200 with detail when the database answers', async () => {
    const app = buildServer({ db: okDb, auth: needsLiveWireAuthGuard() });
    const res = await app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, detail: 'register 1..10' });
  });

  it('readiness is 503, not a sad 200, when the database does not answer', async () => {
    const app = buildServer({ db: sadDb, auth: needsLiveWireAuthGuard() });
    const res = await app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(503);
    expect(res.json().detail).toBe('connection refused');
  });

  it('the authenticated surface refuses honestly while SSO OAuth is unwired: 501 + the marker', async () => {
    const app = buildServer({ db: okDb, auth: needsLiveWireAuthGuard() });
    const res = await app.inject({ method: 'GET', url: '/api/whoami' });
    expect(res.statusCode).toBe(501);
    expect(res.json().error).toContain('NEEDS_LIVE_WIRE: SSO OAuth');
  });

  it('a wired guard resolves the person', async () => {
    const app = buildServer({
      db: okDb,
      auth: { resolvePerson: async (h) => { if (h !== 'Bearer t') throw new Error('no'); return 'EMP-0001'; } },
    });
    const ok = await app.inject({ method: 'GET', url: '/api/whoami', headers: { authorization: 'Bearer t' } });
    expect(ok.json()).toEqual({ person_id: 'EMP-0001' });
    const bad = await app.inject({ method: 'GET', url: '/api/whoami' });
    expect(bad.statusCode).toBe(401);
  });
});
