// Real PostgreSQL/session rehearsal with synthetic employees and injected OIDC.
// Signature/issuer/tenant verification is separately exercised by JWT unit tests.
import assert from 'node:assert/strict';
import { createDbHandle } from '../../dist/db/pool.js';
import { createApp } from '../../dist/http/app.js';
import { createGoogleAuth } from '../../dist/http/google-auth.js';
import { seedApprovedAccessPolicy } from '../../dist/services/access-policy-seed.js';

const database = process.env.ITAM_REHEARSAL_DATABASE;
assert.match(database ?? '', /^itam_rehearsal_[a-z0-9_]+$/);
const appUrl = new URL(process.env.DATABASE_URL); appUrl.pathname = `/${database}`;
const ownerUrl = new URL(appUrl); ownerUrl.username = process.env.POSTGRES_USER;
ownerUrl.password = process.env.POSTGRES_PASSWORD;
assert.equal(ownerUrl.username, 'itam');
const appDb = createDbHandle(appUrl.toString());
const ownerDb = createDbHandle(ownerUrl.toString());
const origin = 'https://app.example.org';
const owners = ['staff2@ops.example.org', 'staff1@ops.example.org',
  'staff3@ops.example.org', 'staff12@ops.example.org',
  'operator@ops.example.org', 'staff13@ops.example.org', 'staff4@ops.example.org'];
let email = owners[4];
const oidc = {
  exchange: async (_code, verifier) => { assert.match(verifier, /^[A-Za-z0-9_-]{43}$/); return 'synthetic-token'; },
  verify: async (_token, nonce) => {
    assert.match(nonce, /^[A-Za-z0-9_-]{43}$/);
    return { sub: `synthetic-google-${owners.indexOf(email)}`, email };
  },
};
const app = createApp(appDb, createGoogleAuth(appDb,
  { clientId: 'fixture-client', clientSecret: 'fixture-secret', origin }, oidc));
const auditCount = async () => Number((await ownerDb.query('SELECT count(*)::int AS n FROM audit_event')).rows[0].n);
const login = async (previous) => {
  const start = await app.inject({ url: '/auth/login' });
  assert.equal(start.statusCode, 302);
  const url = new URL(start.headers.location);
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  const stateCookie = String(start.headers['set-cookie']).split(';')[0];
  const callback = `/auth/callback?state=${encodeURIComponent(url.searchParams.get('state'))}&code=synthetic-code`;
  const finish = await app.inject({ url: callback, headers: { cookie: [stateCookie, previous].filter(Boolean).join('; ') } });
  assert.equal(finish.statusCode, 302, 'Synthetic callback must establish persisted session');
  const cookies = finish.headers['set-cookie'];
  const session = cookies.find(value => value.startsWith('__Host-itam-session='));
  assert.ok(session.includes('Secure; HttpOnly; SameSite=Lax'));
  assert.equal((await app.inject({ url: callback, headers: { cookie: stateCookie } })).statusCode, 401);
  return session.split(';')[0];
};
try {
  for (const [index, owner] of owners.entries()) {
    const result = await ownerDb.query("UPDATE people_employee SET company_email=$1,status='active' WHERE hrms_employee_id=$2", [owner, `fixture-${index + 2}`]);
    assert.equal(result.rowCount, 1, 'Only expected synthetic fixture may be remapped');
  }
  await ownerDb.query("UPDATE sync_state SET last_synced_at=now(),status='ok' WHERE source='hrms.employee_master'");
  const before = await auditCount();
  // access-policy-seed.ts: approved seven-owner roster now has12 grants, including Mohan's dated Admin and loan-owner decisions.
  const check = await seedApprovedAccessPolicy(appDb, owners[4], true);
  assert.equal(check.owners_resolved, 7); assert.equal(check.pending_memberships, 12);
  assert.equal(await auditCount(), before);
  await assert.rejects(() => seedApprovedAccessPolicy(appDb, owners[4], false));
  assert.equal(await auditCount(), before, 'Web role must not grant roles');
  const seed = await seedApprovedAccessPolicy(ownerDb, owners[4], false);
  assert.equal(seed.inserted_memberships, 12); assert.equal(await auditCount(), before + 12);
  const repeat = await seedApprovedAccessPolicy(ownerDb, owners[4], false);
  assert.equal(repeat.inserted_memberships, 0); assert.equal(await auditCount(), before + 12);
  assert.equal((await app.inject({ url: '/api/whoami', headers: { authorization: 'Bearer synthetic-person' } })).statusCode, 401);
  let cookie = await login();
  let who = await app.inject({ url: '/auth/whoami', headers: { cookie } });
  assert.equal(who.statusCode, 200); assert.deepEqual(who.json().roles.sort((a,b) => a-b), [10, 70, 80, 110]);
  assert.equal(who.headers['cache-control'], 'no-store');
  const assetPayload = { asset_class_code: 10, asset_tag: 'ITAM-REHEARSAL-1',
    serial_number: 'ITAM-REHEARSAL-1', person_issuable: true, location_bound: false, data_bearing: true };
  const assetHeaders = { cookie, origin, 'x-csrf-token': who.json().csrf_token };
  const beforeAsset = await auditCount();
  const registered = await app.inject({ method: 'POST', url: '/api/assets', headers: assetHeaders, payload: assetPayload });
  assert.equal(registered.statusCode, 201, 'IT asset registration must work with application DB role');
  assert.equal(await auditCount(), beforeAsset + 1);
  const assetId = registered.json().asset_id;
  const birthPayload = { kind: 'birth', action_code: 140, origin_system_code: 10,
    movement_kind_code: 30, custodian_kind_code: 10, custodian_person_id: who.json().person_id,
    event_at: new Date().toISOString() };
  const born = await app.inject({ method: 'POST', url: `/api/assets/${assetId}/movements`, headers: assetHeaders, payload: birthPayload });
  assert.equal(born.statusCode, 201, 'Initial birth must work with application DB role');
  const beforeRepeatedBirth = await auditCount();
  const repeatedBirth = await app.inject({ method: 'POST', url: `/api/assets/${assetId}/movements`, headers: assetHeaders, payload: birthPayload });
  assert.equal(repeatedBirth.statusCode, 409, 'Existing asset must not be born again');
  assert.equal(await auditCount(), beforeRepeatedBirth);
  const failingDb = { ...appDb, transaction: fn => appDb.transaction(tx => fn({ query: (sql, values) => {
    if (/INSERT\s+INTO\s+(?:itam\.)?audit_event/i.test(sql)) throw new Error('Synthetic asset audit failure');
    return tx.query(sql, values);
  } })) };
  const failingApp = createApp(failingDb, createGoogleAuth(appDb,
    { clientId: 'fixture-client', clientSecret: 'fixture-secret', origin }, oidc));
  try {
    const refused = await failingApp.inject({ method: 'POST', url: '/api/assets', headers: assetHeaders,
      payload: { ...assetPayload, asset_tag: 'ITAM-MUST-ROLL-BACK', serial_number: 'ITAM-MUST-ROLL-BACK' } });
    assert.equal(refused.statusCode, 500);
    assert.equal((await ownerDb.query("SELECT count(*)::int AS n FROM asset WHERE asset_tag='ITAM-MUST-ROLL-BACK'")).rows[0].n, 0);
    assert.equal(await auditCount(), beforeRepeatedBirth, 'Failed audit must roll back asset registration');
  } finally { await failingApp.close(); }
  // Canonical UUID locking: coordinate BEFORE the locks, never at projection
  // reads. Hold the first transaction after acquiring its advisory lock and
  // prove PostgreSQL blocks the other spelling of the same asset on that lock.
  // The old raw-text lock query acquires both locks instead and fails this test.
  const concurrentAsset = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  await ownerDb.query(`INSERT INTO asset (asset_id, asset_class_code, person_issuable, location_bound, data_bearing)
    VALUES ($1, 10, true, false, true)`, [concurrentAsset]);
  const beforeConcurrentBirth = await auditCount();
  const bothAtLock = Promise.withResolvers();
  const firstHasLock = Promise.withResolvers();
  const releaseFirst = Promise.withResolvers();
  let arrivals = 0, secondPid, secondAcquired = false;
  const concurrentDb = { ...appDb, transaction: fn => appDb.transaction(tx => fn({ query: async (sql, values) => {
    if (!sql.includes('pg_advisory_xact_lock')) return tx.query(sql, values);
    const ordinal = ++arrivals;
    const pid = (await tx.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    if (ordinal === 2) { secondPid = pid; bothAtLock.resolve(); }
    await bothAtLock.promise;
    if (ordinal === 2) await firstHasLock.promise;
    const result = await tx.query(sql, values);
    if (ordinal === 1) { firstHasLock.resolve(); await releaseFirst.promise; }
    else secondAcquired = true;
    return result;
  } })) };
  const concurrentApp = createApp(concurrentDb, createGoogleAuth(appDb,
    { clientId: 'fixture-client', clientSecret: 'fixture-secret', origin }, oidc));
  const concurrentRequests = [concurrentAsset, concurrentAsset.toUpperCase()].map(id =>
    Promise.resolve(concurrentApp.inject({ method: 'POST', url: `/api/assets/${id}/movements`,
      headers: assetHeaders, payload: birthPayload })));
  let secondBlocked = false;
  try {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && !secondAcquired && !secondBlocked) {
      if (secondPid !== undefined) {
        const lock = await ownerDb.query("SELECT 1 FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND NOT granted", [secondPid]);
        secondBlocked = lock.rows.length === 1;
      }
      if (!secondBlocked && !secondAcquired) await new Promise(resolve => setTimeout(resolve, 10));
    }
    releaseFirst.resolve();
    assert.equal(secondBlocked, true, 'UUID case variants must contend on the same PostgreSQL advisory lock');
    const responses = await Promise.all(concurrentRequests);
    assert.deepEqual(responses.map(response => response.statusCode).sort(), [201, 409]);
    assert.equal((await ownerDb.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [concurrentAsset])).rows[0].n, 1);
    assert.equal(await auditCount(), beforeConcurrentBirth + 1, 'Concurrent birth writes exactly one movement audit');
  } finally {
    // Also unblock setup if an HTTP request failed before reaching its lock.
    bothAtLock.resolve(); firstHasLock.resolve(); releaseFirst.resolve();
    await Promise.allSettled(concurrentRequests);
    await concurrentApp.close();
  }
  assert.equal((await app.inject({ url: '/api/queues/due', headers: { cookie } })).statusCode, 501, 'Unwired queues must not report clear');
  const old = cookie; cookie = await login(old);
  assert.equal((await app.inject({ url: '/auth/whoami', headers: { cookie: old } })).statusCode, 401);
  who = await app.inject({ url: '/auth/whoami', headers: { cookie } });
  const csrf = who.json().csrf_token;
  assert.equal((await app.inject({ method: 'POST', url: '/auth/logout', headers: { cookie } })).statusCode, 403);
  assert.equal((await app.inject({ method: 'POST', url: '/auth/logout', headers: { cookie, origin: 'https://example.invalid', 'x-csrf-token': csrf } })).statusCode, 403);
  await ownerDb.query("UPDATE people_employee SET status='exited' WHERE company_email=$1", [email]);
  assert.equal((await app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode, 401);
  await ownerDb.query("UPDATE people_employee SET status='active' WHERE company_email=$1", [email]);
  await ownerDb.query("UPDATE sync_state SET last_synced_at=now()-interval '25 hours' WHERE source='hrms.employee_master'");
  assert.equal((await app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode, 401);
  await ownerDb.query("UPDATE sync_state SET last_synced_at=now() WHERE source='hrms.employee_master'");
  assert.equal((await app.inject({ method: 'POST', url: '/auth/logout', headers: { cookie, origin, 'x-csrf-token': csrf } })).statusCode, 204);
  assert.equal((await app.inject({ url: '/auth/whoami', headers: { cookie } })).statusCode, 401);
  email = owners[0]; cookie = await login();
  // ItOpsLead's approved role70 grants organization reads; an unwired source must still refuse financial figures.
  const finance = await app.inject({ url: '/api/finance/book-value?as_of=2026-09-05', headers: { cookie } });
  assert.equal(finance.statusCode, 501, 'Admin reads reach the finance source instead of role denial');
  assert.match(finance.body, /NEEDS_LIVE_WIRE/, 'Source refusal must not invent financial data');
  console.log(JSON.stringify({ rehearsal: 'PASS', policy_owners: 7, audited_grants: 12,
    seed_idempotent: true, app_cannot_grant: true, persisted_sessions: true,
    state_replay_refused: true, rotation_verified: true, csrf_verified: true,
    inactive_and_stale_refused: true, logout_verified: true, admin_finance_source_refusal: true,
    it_asset_registration: true, asset_audit_rollback: true, repeated_birth_refused: true,
    uuid_case_concurrent_birth_serialized: true,
    external_google_login: 'UNRUN' }));
} catch (error) {
  console.error(error?.code === 'ERR_ASSERTION' ? `Auth rehearsal FAILED: ${error.message}` : 'Auth rehearsal FAILED; no credentials logged.');
  process.exitCode = 1;
} finally { await app.close(); await appDb.end(); await ownerDb.end(); }
