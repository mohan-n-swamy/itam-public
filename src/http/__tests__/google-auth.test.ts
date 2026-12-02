import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { DbHandle } from '../../db/pool.js';
import { buildServer } from '../server.js';
import { createGoogleAuth, digest, googleAuthConfig, googleOidc } from '../google-auth.js';

const config = { clientId: 'test-client', clientSecret: 'test-secret', origin: 'https://app.example.org' };
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const key = { ...publicKey.export({ format: 'jwk' }), kid: 'test-key', alg: 'RS256', use: 'sig' };
const now = Date.now();
function jwt(overrides: Record<string, unknown> = {}, signingKey = privateKey) {
  const head = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'test-key' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: config.clientId,
    exp: Math.floor(now / 1000) + 3600, iat: Math.floor(now / 1000), nonce: 'test-nonce',
    sub: 'google-sub', hd: 'ops.example.org', email: 'person@ops.example.org', email_verified: true, ...overrides })).toString('base64url');
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), signingKey).toString('base64url')}`;
}
describe('Google ID token verification', () => {
  const oidc = () => googleOidc(async (url) => {
    expect(String(url)).toBe('https://www.googleapis.com/oauth2/v3/certs');
    return new Response(JSON.stringify({ keys: [key] }));
  });
  it('verifies a signed same-tenant token', async () => {
    expect(await oidc().verify(jwt(), 'test-nonce', config.clientId, now)).toEqual({ sub: 'google-sub', email: 'person@ops.example.org' });
  });
  it.each([{ hd: 'other.example' }, { email: 'person@other.example' }, { email_verified: false },
    { aud: 'other-client' }, { azp: 'other-client' }, { iss: 'https://attacker.example' },
    { exp: Math.floor(now / 1000) - 1 }, { iat: Math.floor(now / 1000) + 3600 }, { nonce: 'wrong' }, { sub: '' }])('rejects invalid claims %j', async (claims) => {
    await expect(oidc().verify(jwt(claims), 'test-nonce', config.clientId, now)).rejects.toThrow();
  });
  it('rejects an untrusted signature', async () => {
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
    await expect(oidc().verify(jwt({}, other.privateKey), 'test-nonce', config.clientId, now)).rejects.toThrow('signature');
  });
  it('exchanges code with PKCE at pinned endpoint and refuses redirects', async () => {
    const provider = googleOidc(async (url, init) => {
      expect(url).toBe('https://oauth2.googleapis.com/token');
      expect(init?.redirect).toBe('error');
      const form = init?.body as URLSearchParams;
      expect(form.get('code_verifier')).toBe('proof');
      expect(form.get('redirect_uri')).toBe(`${config.origin}/auth/callback`);
      return new Response(JSON.stringify({ id_token: 'result' }));
    });
    expect(await provider.exchange('code', 'proof', config)).toBe('result');
  });
  it('retains refusal without config and rejects partial config', () => {
    expect(googleAuthConfig({})).toBeNull();
    expect(() => googleAuthConfig({ ITAM_GOOGLE_CLIENT_ID: 'id' })).toThrow();
  });
  it('accepts an explicit canonical HTTPS deployment origin without changing the primary tenant', () => {
    expect(googleAuthConfig({ ITAM_GOOGLE_CLIENT_ID: 'id', ITAM_GOOGLE_CLIENT_SECRET: 'secret',
      ITAM_AUTH_ORIGIN: 'https://itam.ops.example.org' })).toEqual({ clientId: 'id', clientSecret: 'secret', origin: 'https://itam.ops.example.org' });
  });
  it.each(['http://itam.ops.example.org', 'https://itam.ops.example.org/',
    'https://itam.ops.example.org/auth', 'https://itam.ops.example.org?next=evil',
    'https://itam.ops.example.org#fragment', 'https://user:pass@itam.ops.example.org',
    ' https://itam.ops.example.org', 'https://ITAM.ops.example.org', '', 'not-a-url'])('refuses noncanonical origin %s', origin => {
    expect(() => googleAuthConfig({ ITAM_GOOGLE_CLIENT_ID: 'id', ITAM_GOOGLE_CLIENT_SECRET: 'secret', ITAM_AUTH_ORIGIN: origin })).toThrow();
  });
});

function fixture(deploymentConfig = config) {
  const states = new Map<string, { verifier: string; nonce: string }>();
  const sessions = new Map<string, { person_id: string; email: string; csrf_token: string; expires_at: number }>();
  let roles: number[] = [], active = true, unique = true, exchanged = 0;
  let logoutFails = false, sessionLookupFails = false, employeeReadsFail = false;
  let employee: { first_name: string; last_name: string | null; company_email: string } = {
    first_name: 'Sample', last_name: 'Employee', company_email: 'person@ops.example.org',
  };
  const db: DbHandle = {
    async query(sql, values = []) {
      const v = values as string[];
      let rows: any[] = [];
      if (employeeReadsFail && /FROM people_employee|FROM auth_role_member/.test(sql)) throw new Error('Synthetic employee read failure');
      if (sql.startsWith('INSERT INTO auth_oauth_state')) states.set(v[0], { verifier: v[1], nonce: v[2] });
      else if (sql.startsWith('DELETE FROM auth_oauth_state WHERE state_hash')) {
        const state = states.get(v[0]); states.delete(v[0]); if (state) rows = [state];
      } else if (sql.startsWith('SELECT p.person_id')) rows = active ? [{ person_id: 'person-1', ...employee }] : [];
      else if (sql.startsWith('SELECT person_id FROM people_employee')) rows = unique ? [{ person_id: 'person-1' }] : [{}, {}];
      else if (sql.startsWith('SELECT role_code')) rows = roles.map((role_code) => ({ role_code }));
      else if (sql.startsWith('SELECT person_id FROM auth_google_identity')) rows = [{ person_id: 'person-1' }];
      else if (sql.startsWith('INSERT INTO auth_session')) sessions.set(v[0], { person_id: v[1], email: v[3], csrf_token: v[4], expires_at: Date.now() + 8 * 60 * 60 * 1000 });
      else if (sql.startsWith('DELETE FROM auth_session WHERE token_hash')) {
        if (logoutFails) throw new Error('Synthetic session delete failure');
        sessions.delete(v[0]);
      }
      else if (sql.startsWith('SELECT s.person_id')) {
        if (sessionLookupFails) throw new Error('Synthetic session lookup failure');
        const s = sessions.get(v[0]); if (s && s.expires_at > Date.now()) rows = [s];
      }
      else if (sql.startsWith('SELECT a.asset_id FROM asset a')) rows = v[0] === 'owned-asset' && v[1] === 'person-1' ? [{ asset_id: v[0] }] : [];
      return { rows, rowCount: rows.length };
    },
    transaction: async (fn) => fn(db), end: async () => {},
  };
  const auth = createGoogleAuth(db, deploymentConfig, {
    exchange: async (_code, verifier) => { expect(verifier).toHaveLength(43); exchanged++; return 'id-token'; },
    verify: async (_token, nonce) => { expect(nonce).toHaveLength(43); return { sub: 'google-sub', email: 'person@ops.example.org' }; },
  });
  const app = buildServer({ db: { ping: async () => ({ ok: true, detail: '' }) }, auth });
  let assetListReads = 0;
  app.get('/api/assets', async () => { assetListReads++; return { rows: [], next_cursor: null }; });
  app.get('/api/assets/:assetId', async () => ({ asset: true }));
  app.get('/api/unlisted', async () => ({ leaked: true }));
  app.get('/api/finance/run-rate', async () => ({ finance: true }));
  app.post('/api/requests', async () => ({ submitted: true }));
  app.get('/api/requests', async (request) => request.query);
  app.post('/api/assets', async () => ({ registered: true }));
  app.post('/api/assets/:assetId/movements', async (request) => request.body);
  async function login(oldCookie?: string) {
    const start = await app.inject({ url: '/auth/login?return_to=https://attacker.example' });
    expect(start.statusCode).toBe(302);
    const url = new URL(start.headers.location!);
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('hd')).toBe('ops.example.org');
    expect(url.searchParams.get('redirect_uri')).toBe(`${deploymentConfig.origin}/auth/callback`);
    const stateCookie = String(start.headers['set-cookie']).split(';')[0];
    const callback = `/auth/callback?code=code&state=${url.searchParams.get('state')}`;
    const finish = await app.inject({ url: callback, headers: { cookie: stateCookie + (oldCookie ? `; ${oldCookie}` : '') } });
    expect(finish.statusCode).toBe(302); expect(finish.headers.location).toBe('/');
    const cookies = finish.headers['set-cookie'] as string[];
    const sessionCookie = cookies.find((c) => c.startsWith('__Host-itam-session='))!;
    expect(sessionCookie).toContain('Secure; HttpOnly; SameSite=Lax');
    return { cookie: sessionCookie.split(';')[0], callback, stateCookie };
  }
  return { app, login, states, sessions, get assetListReads() { return assetListReads; }, get exchanged() { return exchanged; }, setRoles: (v: number[]) => { roles = v; },
    setEmployee: (patch: Partial<typeof employee>) => { employee = { ...employee, ...patch }; },
    failLogout: (value: boolean) => { logoutFails = value; },
    failSessionLookup: (value: boolean) => { sessionLookupFails = value; },
    failEmployeeReads: () => { employeeReadsFail = true; },
    disable: () => { active = false; }, ambiguous: () => { unique = false; } };
}

describe('session HTTP and route policy', () => {
  it('binds login and CSRF to the configured primary destination and rejects the old origin', async () => {
    const origin = 'https://itam.ops.example.org';
    const f = fixture({ ...config, origin });
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers = { cookie, origin, 'x-csrf-token': who.json().csrf_token };
      expect((await f.app.inject({ method: 'POST', url: '/api/requests', headers, payload: {} })).statusCode).toBe(200);
      expect((await f.app.inject({ method: 'POST', url: '/api/requests', headers: { ...headers, origin: config.origin }, payload: {} })).statusCode).toBe(403);
    } finally { await f.app.close(); }
  });
  it('returns only current employee account fields, live roles and session CSRF without caching', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      f.setRoles([10, 40, 110]);
      const first = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      expect(first.statusCode).toBe(200);
      expect(first.headers['cache-control']).toBe('no-store');
      expect(first.json()).toEqual({ person_id: 'person-1', first_name: 'Sample', last_name: 'Employee',
        company_email: 'person@ops.example.org', roles: [10, 40, 110], csrf_token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });
      f.setEmployee({ first_name: 'Updated', last_name: null });
      f.setRoles([50]);
      const updated = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      expect(updated.statusCode).toBe(200);
      expect(updated.json()).toEqual({ ...first.json(), first_name: 'Updated', last_name: null, roles: [50] });
    } finally { await f.app.close(); }
  });

  it.each(['missing token', 'wrong token', 'missing origin', 'wrong origin'])('refuses logout with %s without changing the session', async fault => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers: Record<string, string> = { cookie, origin: config.origin, 'x-csrf-token': who.json().csrf_token };
      if (fault === 'missing token') delete headers['x-csrf-token'];
      if (fault === 'wrong token') headers['x-csrf-token'] = 'wrong';
      if (fault === 'missing origin') delete headers.origin;
      if (fault === 'wrong origin') headers.origin = 'https://attacker.example';
      const response = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ error: 'csrf_refused' });
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(f.sessions.size).toBe(1);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode).toBe(200);
    } finally { await f.app.close(); }
  });

  it('reports session deletion failure as retryable and clears the cookie only after successful retry', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers = { cookie, origin: config.origin, 'x-csrf-token': who.json().csrf_token };
      f.failLogout(true);
      const failed = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(failed.statusCode).toBe(503);
      expect(failed.json()).toEqual({ error: 'logout_unavailable' });
      expect(failed.headers['set-cookie']).toBeUndefined();
      expect(failed.headers['cache-control']).toBe('no-store');
      expect(f.sessions.size).toBe(1);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode).toBe(200);
      f.failLogout(false);
      const retry = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(retry.statusCode).toBe(204);
      expect(retry.body).toBe('');
      expect(retry.headers['set-cookie']).toBe('__Host-itam-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
      expect(f.sessions.size).toBe(0);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode).toBe(401);
      expect((await f.app.inject({ method: 'POST', url: '/auth/logout', headers })).statusCode).toBe(401);
    } finally { await f.app.close(); }
  });

  it.each(['stale feed or inactive employee', 'ambiguous employee', 'employee reads unavailable'])('revokes the bound session despite %s', async fault => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers = { cookie, origin: config.origin, 'x-csrf-token': who.json().csrf_token };
      if (fault === 'stale feed or inactive employee') f.disable();
      if (fault === 'ambiguous employee') f.ambiguous();
      if (fault === 'employee reads unavailable') f.failEmployeeReads();
      expect((await f.app.inject({ url: '/api/whoami', headers: { cookie } })).statusCode).toBe(401);
      for (const invalid of [{ ...headers, origin: 'https://attacker.example' }, { ...headers, 'x-csrf-token': 'wrong' }]) {
        const refused = await f.app.inject({ method: 'POST', url: '/auth/logout', headers: invalid });
        expect(refused.statusCode).toBe(403);
        expect(refused.headers['set-cookie']).toBeUndefined();
        expect(f.sessions.size).toBe(1);
      }
      const response = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(response.statusCode).toBe(204);
      expect(response.headers['set-cookie']).toBe('__Host-itam-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
      expect(f.sessions.size).toBe(0);
    } finally { await f.app.close(); }
  });

  it('reports session lookup failure as retryable and preserves the session for retry', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers = { cookie, origin: config.origin, 'x-csrf-token': who.json().csrf_token };
      f.failSessionLookup(true);
      const failed = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(failed.statusCode).toBe(503);
      expect(failed.json()).toEqual({ error: 'logout_unavailable' });
      expect(failed.headers['set-cookie']).toBeUndefined();
      expect(failed.headers['cache-control']).toBe('no-store');
      expect(f.sessions.size).toBe(1);
      f.failSessionLookup(false);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode).toBe(200);
      const retry = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(retry.statusCode).toBe(204);
      expect(retry.headers['set-cookie']).toBe('__Host-itam-session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
      expect(f.sessions.size).toBe(0);
    } finally { await f.app.close(); }
  });

  it.each(['missing cookie', 'malformed cookie', 'missing session', 'expired session'])('refuses logout with %s without deleting another session', async fault => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const headers: Record<string, string> = {};
      if (fault === 'malformed cookie') headers.cookie = '__Host-itam-session=invalid';
      if (fault === 'missing session') headers.cookie = `__Host-itam-session=${'x'.repeat(43)}`;
      if (fault === 'expired session') {
        headers.cookie = cookie;
        f.sessions.get(digest(cookie.split('=')[1]))!.expires_at = 0;
      }
      const response = await f.app.inject({ method: 'POST', url: '/auth/logout', headers });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ error: 'unauthenticated' });
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(f.sessions.size).toBe(1);
    } finally { await f.app.close(); }
  });

  it('rejects header identity, unknown routes and cross-owner access', async () => {
    const f = fixture();
    try {
      expect((await f.app.inject({ url: '/api/whoami', headers: { authorization: 'Bearer person-1' } })).statusCode).toBe(401);
      const { cookie } = await f.login();
      expect((await f.app.inject({ url: '/api/assets/owned-asset', headers: { cookie } })).statusCode).toBe(200);
      expect((await f.app.inject({ url: '/api/assets/other-asset', headers: { cookie } })).statusCode).toBe(403);
      expect((await f.app.inject({ url: '/api/unlisted', headers: { cookie } })).statusCode).toBe(403);
      const listing = await f.app.inject({ url: '/api/requests?requester_person_id=other', headers: { cookie } });
      expect(listing.statusCode).toBe(200);
      // Portal reads enforce requester/manager/approver scope in their service;
      // the HTTP guard preserves a requested filter rather than hiding the
      // manager's queue by rewriting every read to their own employee ID.
      expect(listing.json().requester_person_id).toBe('other');
    } finally { await f.app.close(); }
  });
  it('consumes state once, rotates session and rechecks feed/active status', async () => {
    const f = fixture();
    try {
      const first = await f.login();
      expect((await f.app.inject({ url: first.callback, headers: { cookie: first.stateCookie } })).statusCode).toBe(401);
      expect(f.exchanged).toBe(1);
      const second = await f.login(first.cookie);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie: first.cookie } })).statusCode).toBe(401);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie: second.cookie } })).statusCode).toBe(200);
      f.disable();
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie: second.cookie } })).statusCode).toBe(401);
    } finally { await f.app.close(); }
  });
  it('rejects missing state cookie and ambiguous employee identities', async () => {
    const f = fixture();
    try {
      expect((await f.app.inject({ url: '/auth/callback?code=x&state=x' })).statusCode).toBe(401);
      expect(f.exchanged).toBe(0);
      const session = await f.login(); f.ambiguous();
      expect((await f.app.inject({ url: '/api/whoami', headers: { cookie: session.cookie } })).statusCode).toBe(401);
    } finally { await f.app.close(); }
  });
  it('requires CSRF + same Origin, forbids requester spoofing and invalidates logout', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const token = who.json().csrf_token;
      expect((await f.app.inject({ method: 'POST', url: '/api/requests', headers: { cookie }, payload: {} })).statusCode).toBe(403);
      const headers = { cookie, origin: config.origin, 'x-csrf-token': token };
      expect((await f.app.inject({ method: 'POST', url: '/api/requests', headers, payload: { requester_employee_id: 'other' } })).statusCode).toBe(403);
      expect((await f.app.inject({ method: 'POST', url: '/api/requests', headers, payload: {} })).statusCode).toBe(200);
      expect((await f.app.inject({ method: 'POST', url: '/auth/logout', headers: { ...headers, origin: 'https://attacker.example' } })).statusCode).toBe(403);
      expect((await f.app.inject({ method: 'POST', url: '/auth/logout', headers })).statusCode).toBe(204);
      expect((await f.app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode).toBe(401);
    } finally { await f.app.close(); }
  });
  it('reads live role grants; admin finance reads disappear when revoked', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      f.setRoles([70]); expect((await f.app.inject({ url: '/api/finance/run-rate', headers: { cookie } })).statusCode).toBe(200);
      f.setRoles([40]); expect((await f.app.inject({ url: '/api/finance/run-rate', headers: { cookie } })).statusCode).toBe(200);
      f.setRoles([]); expect((await f.app.inject({ url: '/api/finance/run-rate', headers: { cookie } })).statusCode).toBe(403);
      expect([...f.sessions.keys()].every((hash) => /^[0-9a-f]{64}$/.test(hash))).toBe(true);
      expect(f.sessions.has(digest(cookie.split('=')[1]))).toBe(true);
    } finally { await f.app.close(); }
  });
  it('allows IT intake and bounded moves; rejects finance custody and bypasses', async () => {
    const f = fixture();
    try {
      const { cookie } = await f.login();
      const who = await f.app.inject({ url: '/auth/whoami', headers: { cookie } });
      const headers = { cookie, origin: config.origin, 'x-csrf-token': who.json().csrf_token };
      f.setRoles([40]);
      expect((await f.app.inject({ method: 'POST', url: '/api/assets', headers, payload: {} })).statusCode).toBe(403);
      f.setRoles([10]);
      expect((await f.app.inject({ method: 'POST', url: '/api/assets', headers, payload: {} })).statusCode).toBe(200);
      const move = { kind: 'return', action_code: 20, from_state_code: 120, movement_kind_code: 10, origin_system_code: 40 };
      const accepted = await f.app.inject({ method: 'POST', url: '/api/assets/owned-asset/movements', headers, payload: move });
      expect(accepted.statusCode).toBe(200); expect(accepted.json().origin_system_code).toBe(10);
      const issue = { ...move, kind: 'issue', from_state_code: 110, action_code: 10, custodian_kind_code: 10, custodian_person_id: 'person-1' };
      const loan = { ...issue, kind: 'loan', from_state_code: 140, movement_kind_code: 20, loaner_return_by: '2026-10-01' };
      const birth = { ...move, kind: 'birth', from_state_code: null, movement_kind_code: 30, action_code: 140 };
      for (const safe of [issue, birth]) {
        expect((await f.app.inject({ method: 'POST', url: '/api/assets/owned-asset/movements', headers, payload: safe })).statusCode).toBe(200);
      }
      for (const blocked of [loan, { ...move, action_code: 80 }, { ...move, corrects_movement_id: 'previous' },
        { ...move, kind: 'apply', from_state_code: 190, to_state_code: 110 }, { ...move, movement_kind_code: 40 },
        { ...loan, movement_kind_code: 10 }, { ...loan, loaner_return_by: undefined },
        { ...loan, loaner_return_by: '2026-02-30' }, { ...issue, from_state_code: 140 },
        { ...issue, from_state_code: 160 }, { ...move, from_state_code: 150 },
        { ...loan, kind: 'apply', to_state_code: 120 },
        { ...issue, kind: 'apply', to_state_code: 160 }, { ...issue, kind: 'apply', to_state_code: 170 },
        { ...birth, action_code: 10 }, { ...birth, action_code: 30 },
        { ...issue, action_code: 140 }, { ...move, action_code: 140 }, { ...loan, action_code: 140 }]) {
        expect((await f.app.inject({ method: 'POST', url: '/api/assets/owned-asset/movements', headers, payload: blocked })).statusCode).toBe(403);
      }
    } finally { await f.app.close(); }
  });
});

describe('asset register list authorization', () => {
  it('allows IT, Security and Admin; refuses unauthenticated and other memberships before read', async () => {
    const f = fixture();
    try {
      expect((await f.app.inject('/api/assets')).statusCode).toBe(401);
      expect(f.assetListReads).toBe(0);
      const { cookie } = await f.login();
      for (const roles of [[], [40], [60], [80], [90], [100], [110], [120]]) {
        f.setRoles(roles);
        expect((await f.app.inject({ url: '/api/assets', headers: { cookie } })).statusCode).toBe(403);
      }
      expect(f.assetListReads).toBe(0);
      for (const roles of [[10], [50], [70]]) {
        f.setRoles(roles);
        expect((await f.app.inject({ url: '/api/assets', headers: { cookie } })).statusCode).toBe(200);
      }
      expect(f.assetListReads).toBe(3);
    } finally { await f.app.close(); }
  });
});
