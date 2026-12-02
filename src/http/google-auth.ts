import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { DbHandle, Queryable } from '../db/pool.js';
import type { AuthGuard } from './server.js';
import { authorizeRoute, type AccessIdentity } from '../services/access-policy.js';

const SESSION_COOKIE = '__Host-itam-session';
const STATE_COOKIE = '__Host-itam-oauth';
const SESSION_SECONDS = 8 * 60 * 60;
const TENANT = 'ops.example.org';
const random = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const cookie = (name: string, value: string, seconds: number) => `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${seconds}`;
function readCookie(request: FastifyRequest, name: string): string | undefined {
  const matches = (request.headers.cookie ?? '').split(';').map((p) => p.trim()).filter((p) => p.startsWith(`${name}=`));
  if (matches.length !== 1) return undefined;
  const value = matches[0].slice(name.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}
function equal(a: string, b: string): boolean {
  const aa = Buffer.from(a), bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
export type GoogleAuthConfig = { clientId: string; clientSecret: string; origin: string };
export function googleAuthConfig(env = process.env): GoogleAuthConfig | null {
  let clientId = env.ITAM_GOOGLE_CLIENT_ID, clientSecret = env.ITAM_GOOGLE_CLIENT_SECRET;
  if (env.ITAM_GOOGLE_CREDENTIALS_FILE) {
    try {
      const web = JSON.parse(readFileSync(env.ITAM_GOOGLE_CREDENTIALS_FILE, 'utf8')).web;
      clientId = web?.client_id; clientSecret = web?.client_secret;
    } catch { throw new Error('Google OAuth credential file invalid'); }
  }
  if (!clientId && !clientSecret && !env.ITAM_AUTH_ORIGIN) return null;
  // Operator configuration, never a request Host/forwarded header. The same
  // canonical origin binds OAuth callbacks and CSRF checks after an origin move.
  let origin: URL;
  try { origin = new URL(env.ITAM_AUTH_ORIGIN ?? ''); }
  catch { throw new Error('Google OAuth runtime configuration incomplete or invalid'); }
  if (typeof clientId !== 'string' || !clientId.trim() || typeof clientSecret !== 'string' || !clientSecret.trim() ||
      origin.protocol !== 'https:' || origin.origin !== env.ITAM_AUTH_ORIGIN || origin.username || origin.password)
    throw new Error('Google OAuth runtime configuration incomplete or invalid');
  return { clientId, clientSecret, origin: env.ITAM_AUTH_ORIGIN };
}

type GoogleIdentity = { sub: string; email: string };
type Json = Record<string, unknown>;
function object(value: unknown): value is Json { return !!value && typeof value === 'object' && !Array.isArray(value); }
/** Pinned Google endpoints only. Bodies/tokens never enter errors or logs. */
export function googleOidc(fetcher: typeof fetch = fetch) {
  let cached: { keys: JsonWebKey[]; expires: number } | undefined;
  async function json(url: string, options: RequestInit = {}): Promise<Json> {
    const response = await fetcher(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('Google OAuth request failed');
    // Token/JWKS responses are small; cap streamed bytes before decoding.
    if (!response.body) throw new Error('Google OAuth response invalid');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = []; let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 256 * 1024) { await reader.cancel(); throw new Error('Google OAuth response too large'); }
      chunks.push(value);
    }
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!object(parsed)) throw new Error('Google OAuth response invalid');
    return parsed;
  }
  return {
    async exchange(code: string, verifier: string, config: GoogleAuthConfig): Promise<string> {
      const token = await json('https://oauth2.googleapis.com/token', { method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, code_verifier: verifier, client_id: config.clientId,
          client_secret: config.clientSecret, redirect_uri: `${config.origin}/auth/callback`, grant_type: 'authorization_code' }) });
      if (typeof token.id_token !== 'string') throw new Error('Google ID token missing');
      return token.id_token;
    },
    async verify(token: string, nonce: string, clientId: string, now = Date.now()): Promise<GoogleIdentity> {
      if (token.length > 32768 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new Error('Invalid Google ID token');
      const [head, body, signature] = token.split('.');
      const header: unknown = JSON.parse(Buffer.from(head, 'base64url').toString('utf8'));
      const claims: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (!object(header) || header.alg !== 'RS256' || typeof header.kid !== 'string' || !object(claims)) throw new Error('Invalid Google ID token');
      if (!cached || cached.expires <= now || !cached.keys.some((k) => k.kid === header.kid)) {
        const result = await json('https://www.googleapis.com/oauth2/v3/certs');
        if (!Array.isArray(result.keys)) throw new Error('Google signing keys invalid');
        cached = { keys: result.keys.filter(object) as JsonWebKey[], expires: now + 300_000 };
      }
      const keys = cached.keys.filter((k) => k.kid === header.kid && k.kty === 'RSA' && k.alg === 'RS256' && k.use === 'sig');
      if (keys.length !== 1 || !verify('RSA-SHA256', Buffer.from(`${head}.${body}`), createPublicKey({ key: keys[0], format: 'jwk' }), Buffer.from(signature, 'base64url'))) throw new Error('Invalid Google signature');
      const seconds = now / 1000;
      if (!['https://accounts.google.com', 'accounts.google.com'].includes(String(claims.iss)) ||
          claims.aud !== clientId || (claims.azp !== undefined && claims.azp !== clientId) ||
          typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) || claims.exp <= seconds ||
          typeof claims.iat !== 'number' || !Number.isFinite(claims.iat) || claims.iat > seconds + 60 ||
          (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || claims.nbf > seconds)) ||
          claims.nonce !== nonce || claims.hd !== TENANT || claims.email_verified !== true ||
          typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255 ||
          typeof claims.email !== 'string' || !/^[^\s@]+@ops\.example\.org$/i.test(claims.email)) throw new Error('Google identity refused');
      return { sub: claims.sub, email: claims.email.toLowerCase() };
    },
  };
}

type EmployeeIdentity = AccessIdentity & { first_name: string; last_name: string | null; company_email: string };

/** Feed freshness and active identity are checked on every protected request. */
export async function activeEmployee(db: Queryable, email: string, personId?: string): Promise<EmployeeIdentity> {
  const result = await db.query(`SELECT p.person_id, p.first_name, p.last_name, p.company_email FROM people_employee p WHERE lower(p.company_email) = $1
    AND p.status = 'active' AND ($2::text IS NULL OR p.person_id = $2)
    AND (p.date_of_exit IS NULL OR p.date_of_exit >= (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)
    AND EXISTS (SELECT 1 FROM sync_state WHERE source = 'hrms.employee_master' AND status = 'ok'
      AND last_synced_at > clock_timestamp() - interval '24 hours' AND last_synced_at <= clock_timestamp())`, [email, personId ?? null]);
  if (result.rows.length !== 1) throw new Error('Employee unavailable or feed stale');
  // Reject duplicate emails across inactive and active rows too: identity must be unique.
  const unique = await db.query('SELECT person_id FROM people_employee WHERE lower(company_email) = $1 LIMIT 2', [email]);
  if (unique.rows.length !== 1) throw new Error('Ambiguous employee identity');
  const id = String(result.rows[0].person_id);
  const roles = await db.query('SELECT role_code FROM auth_role_member WHERE person_id = $1 AND revoked_at IS NULL', [id]);
  return { personId: id, roles: roles.rows.map((r) => Number(r.role_code)),
    first_name: result.rows[0].first_name, last_name: result.rows[0].last_name, company_email: result.rows[0].company_email };
}

export function createGoogleAuth(db: DbHandle, config: GoogleAuthConfig, oidc = googleOidc()): AuthGuard {
  const principals = new WeakMap<FastifyRequest, EmployeeIdentity & { csrf: string }>();
  async function readSessionRow(request: FastifyRequest) {
    const token = readCookie(request, SESSION_COOKIE);
    if (!token) return undefined;
    const result = await db.query(`SELECT s.person_id, s.email, s.csrf_token FROM auth_session s
      JOIN auth_google_identity g ON g.person_id = s.person_id AND g.google_sub = s.google_sub
      WHERE s.token_hash = $1 AND s.expires_at > now()`, [digest(token)]);
    return result.rows.length === 1 ? result.rows[0] : undefined;
  }
  async function authenticate(request: FastifyRequest) {
    const found = principals.get(request); if (found) return found;
    const row = await readSessionRow(request);
    if (!row) throw new Error('Unauthenticated');
    const principal = { ...await activeEmployee(db, row.email, row.person_id), csrf: String(row.csrf_token) };
    principals.set(request, principal); return principal;
  }
  return {
    resolvePerson: async () => { throw new Error('Header identity is not supported'); },
    resolveRequest: async (request) => (await authenticate(request)).personId,
    install(app: FastifyInstance) {
      app.addHook('onSend', async (request, reply, payload) => {
        if (request.url.startsWith('/auth/') || request.url.startsWith('/api/')) {
          reply.header('cache-control', 'no-store'); reply.header('referrer-policy', 'no-referrer');
        }
        return payload;
      });
      app.addHook('preHandler', async (request, reply) => {
        if (!request.url.split('?')[0].startsWith('/api/')) return;
        let principal;
        try { principal = await authenticate(request); }
        catch { return reply.code(401).send({ error: 'unauthenticated' }); }
        if (!['GET', 'HEAD'].includes(request.method) &&
            (request.headers.origin !== config.origin || typeof request.headers['x-csrf-token'] !== 'string' || !equal(request.headers['x-csrf-token'], principal.csrf))) {
          return reply.code(403).send({ error: 'csrf_refused' });
        }
        try {
          if (!await authorizeRoute(db, principal, request)) return reply.code(403).send({ error: 'forbidden' });
        } catch { return reply.code(403).send({ error: 'authorization_unavailable' }); }
      });
      app.get('/auth/login', async (request, reply) => {
        const state = random(), verifier = random(), nonce = random();
        try {
          await db.query('DELETE FROM auth_oauth_state WHERE expires_at <= now()');
          const old = readCookie(request, STATE_COOKIE);
          if (old) await db.query('DELETE FROM auth_oauth_state WHERE state_hash = $1', [digest(old)]);
          await db.query(`INSERT INTO auth_oauth_state (state_hash, verifier, nonce, expires_at)
            VALUES ($1, $2, $3, now() + interval '10 minutes')`, [digest(state), verifier, nonce]);
          const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
          url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: `${config.origin}/auth/callback`,
            response_type: 'code', scope: 'openid email', state, nonce, hd: TENANT,
            code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
          return reply.header('set-cookie', cookie(STATE_COOKIE, state, 600)).redirect(url.toString());
        } catch { return reply.code(503).send({ error: 'login_unavailable' }); }
      });
      app.get<{ Querystring: { code?: string; state?: string } }>('/auth/callback', async (request, reply) => {
        reply.header('set-cookie', cookie(STATE_COOKIE, '', 0));
        try {
          const state = readCookie(request, STATE_COOKIE), query = request.query;
          if (!state || typeof query.state !== 'string' || !equal(state, query.state) || typeof query.code !== 'string' || !query.code || query.code.length > 4096) throw new Error('State refused');
          const pending = await db.query('DELETE FROM auth_oauth_state WHERE state_hash = $1 AND expires_at > now() RETURNING verifier, nonce', [digest(state)]);
          if (pending.rows.length !== 1) throw new Error('State expired');
          const token = await oidc.exchange(query.code, pending.rows[0].verifier, config);
          const identity = await oidc.verify(token, pending.rows[0].nonce, config.clientId);
          const session = random(), csrf = random();
          await db.transaction(async (tx) => {
            const person = await activeEmployee(tx, identity.email);
            await tx.query('INSERT INTO auth_google_identity (google_sub, person_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [identity.sub, person.personId]);
            const linked = await tx.query('SELECT person_id FROM auth_google_identity WHERE google_sub = $1 AND person_id = $2', [identity.sub, person.personId]);
            if (linked.rows.length !== 1) throw new Error('Identity binding refused');
            const old = readCookie(request, SESSION_COOKIE);
            if (old) await tx.query('DELETE FROM auth_session WHERE token_hash = $1', [digest(old)]);
            await tx.query('DELETE FROM auth_session WHERE expires_at <= now()');
            await tx.query(`INSERT INTO auth_session (token_hash, person_id, google_sub, email, csrf_token, expires_at)
              VALUES ($1, $2, $3, $4, $5, now() + interval '8 hours')`, [digest(session), person.personId, identity.sub, identity.email, csrf]);
          });
          return reply.header('set-cookie', [cookie(STATE_COOKIE, '', 0), cookie(SESSION_COOKIE, session, SESSION_SECONDS)]).redirect('/');
        } catch { return reply.code(401).send({ error: 'login_refused' }); }
      });
      app.get('/auth/whoami', async (request, reply) => {
        try {
          const identity = await authenticate(request);
          return { person_id: identity.personId, roles: identity.roles, csrf_token: identity.csrf,
            first_name: identity.first_name, last_name: identity.last_name, company_email: identity.company_email };
        }
        catch { return reply.code(401).send({ error: 'unauthenticated' }); }
      });
      app.post('/auth/logout', async (request, reply) => {
        let session;
        try { session = await readSessionRow(request); }
        catch { return reply.code(503).send({ error: 'logout_unavailable' }); }
        if (!session) return reply.code(401).send({ error: 'unauthenticated' });
        if (request.headers.origin !== config.origin || typeof request.headers['x-csrf-token'] !== 'string' || !equal(request.headers['x-csrf-token'], String(session.csrf_token))) return reply.code(403).send({ error: 'csrf_refused' });
        try {
          await db.query('DELETE FROM auth_session WHERE token_hash = $1', [digest(readCookie(request, SESSION_COOKIE)!)]);
        } catch { return reply.code(503).send({ error: 'logout_unavailable' }); }
        return reply.header('set-cookie', cookie(SESSION_COOKIE, '', 0)).code(204).send();
      });
    },
  };
}
