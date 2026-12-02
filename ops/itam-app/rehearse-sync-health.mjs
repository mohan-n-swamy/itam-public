// M12 adapter acceptance against a caller-created, local scratch PostgreSQL DB.
// Build first. Usage: node ops/itam-app/rehearse-sync-health.mjs /absolute/socket
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createSyncHealthDb } from '../../dist/db/adapters/watcher-adapters.js';
import {
  BreakerMirrorDivergenceError, SyncRunConflictError, getFeedHealth,
  needsLiveWireStalenessPolicy, needsLiveWireSyncCodeTable,
  recordBreakerTransition, recordSyncRun,
} from '../../dist/services/sync-health.js';

const socket = process.argv[2];
assert.ok(process.argv.length === 3 && socket && isAbsolute(socket), 'An explicit local Unix-socket directory is required');
const client = new pg.Client({ host: socket, port: 55422, user: 'itam', database: 'itam_rehearsal_sync_health', connectionTimeoutMillis: 5000 });
const results = [];
const source = `synthetic-sync-${randomUUID()}' OR true --`;
// Test sentinels only: never install these as production code mappings.
const aliases = { sync_outcome: { success: 30001, failure: 30002 }, breaker_state: { closed: 30003, open: 30004 } };
const codes = {
  codeFor: (vocabulary, alias) => { const code = aliases[vocabulary]?.[alias]; assert.notEqual(code, undefined); return code; },
  aliasFor: (vocabulary, code) => { const entry = Object.entries(aliases[vocabulary] ?? {}).find(([, value]) => value === code); assert.ok(entry); return entry[0]; },
};
const stamp = seconds => new Date(Date.UTC(2026, 0, 1, 0, 0, seconds));
async function check(name, work) { await work(); results.push({ name, pass: true }); }
async function sqlRefuses(work, code) {
  await client.query('SAVEPOINT expected_refusal');
  try { await assert.rejects(work, error => error.code === code); }
  finally { await client.query('ROLLBACK TO SAVEPOINT expected_refusal'); await client.query('RELEASE SAVEPOINT expected_refusal'); }
}

await client.connect();
try {
  await client.query('SET search_path = itam, pg_catalog');
  await client.query("SET statement_timeout = '8s'");
  assert.equal((await client.query('SELECT current_database() AS db')).rows[0].db, 'itam_rehearsal_sync_health');
  assert.equal((await client.query('SELECT count(*)::int AS n FROM migration WHERE number=12')).rows[0].n, 1);
  await client.query('SET ROLE itam_app');
  assert.equal((await client.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  await client.query('BEGIN');
  const db = createSyncHealthDb(client);
  const input = (seconds, outcome, suffix = '', source_code = source) => ({
    source_code, outcome, breaker_verdict: null, idempotency_key: `${source}:${seconds}:${suffix}`,
    started_at: stamp(seconds), finished_at: stamp(seconds + 1), rows_seen: 4,
    error_code: outcome === 'failure' ? 30005 : null,
  });
  let early, good, late, open, closed;

  await check('successful empty reads remain red from absence', async () => {
    assert.deepEqual(await db.listSyncRuns(source), []);
    assert.deepEqual(await db.listBreakerTransitions(source), []);
    assert.equal(await db.findSyncRun(randomUUID()), null);
    assert.equal(await db.findSyncRunByIdempotencyKey(source), null);
    const health = await getFeedHealth({ db, codes: needsLiveWireSyncCodeTable(), policy: needsLiveWireStalenessPolicy() }, source, stamp(30));
    assert.equal(health.health, 'red');
    assert.equal(health.last_ok_at, null);
  });

  await check('real run rows preserve source isolation, time order, UTC dates and nulls', async () => {
    late = await recordSyncRun(db, codes, input(20, 'failure'));
    early = await recordSyncRun(db, codes, input(0, 'failure'));
    good = await recordSyncRun(db, codes, input(10, 'success'));
    await recordSyncRun(db, codes, input(25, 'success', 'foreign', `${source}-other`));
    assert.deepEqual(await db.listSyncRuns(source), [early, good, late]);
    assert.deepEqual(await db.findSyncRun(good.sync_run_id), good);
    assert.deepEqual(await db.findSyncRunByIdempotencyKey(good.idempotency_key), good);
    const health = await getFeedHealth({ db, codes, policy: { maxAgeSecondsFor: () => 60 } }, source, stamp(30));
    assert.equal(health.health, 'green');
    assert.deepEqual(health.last_ok_at, stamp(11));
    assert.deepEqual(health.last_attempt_at, stamp(21));
    assert.equal(health.consecutive_failures, 1);
    assert.equal(health.staleness_seconds, 19);
  });

  await check('real rows do not resolve absent code mappings or staleness policy', async () => {
    await assert.rejects(() => getFeedHealth({ db, codes: needsLiveWireSyncCodeTable() }, source, stamp(30)), /NEEDS_LIVE_WIRE/);
    await assert.rejects(() => getFeedHealth({ db, codes, policy: needsLiveWireStalenessPolicy() }, source, stamp(30)), /NEEDS_LIVE_WIRE/);
  });

  await check('service replay refusal and database uniqueness preserve original attempt', async () => {
    await assert.rejects(() => recordSyncRun(db, codes, input(10, 'success')), SyncRunConflictError);
    await sqlRefuses(() => db.insertSyncRun({ ...good, sync_run_id: randomUUID() }), '23505');
    assert.deepEqual(await db.findSyncRunByIdempotencyKey(good.idempotency_key), good);
  });

  await check('breakers round-trip, sort by transition time and keep latest open state red', async () => {
    open = await recordBreakerTransition(db, codes, { source_code: source, sync_run_id: late.sync_run_id, breaker_state: 'open', breaker_reason_code: 30006 }, stamp(22));
    closed = await recordBreakerTransition(db, codes, { source_code: source, sync_run_id: good.sync_run_id, breaker_state: 'closed', breaker_reason_code: null }, stamp(12));
    assert.deepEqual(await db.listBreakerTransitions(source), [closed, open]);
    assert.deepEqual(await db.listBreakerTransitions(`${source}-other`), []);
    const health = await getFeedHealth({ db, codes, policy: { maxAgeSecondsFor: () => 60 } }, source, stamp(30));
    assert.equal(health.health, 'red');
    assert.equal(health.breaker_state_code, 30004);
    assert.deepEqual(health.breaker_opened_at, stamp(22));
    assert.deepEqual(health.last_ok_at, stamp(11));
  });

  await check('same-source service validation and database run FK both refuse invalid mirrors', async () => {
    await assert.rejects(() => recordBreakerTransition(db, codes, { source_code: `${source}-other`, sync_run_id: good.sync_run_id, breaker_state: 'closed', breaker_reason_code: null }), BreakerMirrorDivergenceError);
    await sqlRefuses(() => db.insertBreakerTransition({ ...closed, breaker_transition_id: randomUUID(), sync_run_id: randomUUID() }), '23503');
    assert.deepEqual(await db.listBreakerTransitions(source), [closed, open]);
  });

  await check('app-role writes remain append-only', async () => {
    await sqlRefuses(() => client.query('UPDATE sync_run SET rows_seen=0 WHERE sync_run_id=$1', [good.sync_run_id]), '42501');
    await sqlRefuses(() => client.query('DELETE FROM breaker_transition WHERE breaker_transition_id=$1', [open.breaker_transition_id]), '42501');
  });

  await check('caller rollback removes both run and breaker appends', async () => {
    await client.query('ROLLBACK');
    assert.deepEqual(await db.listSyncRuns(source), []);
    assert.deepEqual(await db.listSyncRuns(`${source}-other`), []);
    assert.deepEqual(await db.listBreakerTransitions(source), []);
    assert.equal(await db.findSyncRunByIdempotencyKey(good.idempotency_key), null);
  });
  console.log(JSON.stringify({ status: 'PASS', role: 'itam_app', checks: results.length, results, synthetic_codes_only: true, deployment: 'UNRUN' }, null, 2));
} finally {
  try { await client.query('ROLLBACK'); } finally { await client.end(); }
}
