// Synthetic identities on a disposable local database only; never uses DATABASE_URL.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import Fastify from 'fastify';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createReconciliationPortal } from '../../dist/services/reconciliation-portal.js';
import { createPolicyPublication, readPublishedPolicy, readReconciliationCoveragePolicy } from '../../dist/services/policy-publication.js';
import { registerPolicyRoutes } from '../../dist/http/routes/policy-routes.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';
import { importInitialPolicy, readInitialPolicyManifest } from './import-policy.mjs';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), suffix = randomUUID(), results = [];
const people = Object.fromEntries(['author', 'admin', 'employee', 'duplicate'].map(key => [key, `policy-synthetic-${key}-${suffix}`]));
let stage = 'startup';
function handle(intercept) {
  return { ...pool, transaction: work => pool.transaction(async tx => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(intercept ? { query: async (sql, params) => {
      const result = await tx.query(sql, params); await intercept(sql, params, tx); return result;
    } } : tx);
  }) };
}
const app = handle(), policy = createPolicyPublication(app);
const command = (head, changes, extra = {}) => ({ operation: 'publish', idempotency_key: randomUUID(),
  expected_version_id: head, effective_on: indiaDateFromInstant(new Date().toISOString()),
  changes, reason: 'Synthetic policy acceptance publication', ...extra });
async function check(name, run) { stage = name; await run(); results.push({ name, pass: true }); }
async function fresh() { await owner.query(`INSERT INTO sync_state(source,last_synced_at,status)
  VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source)
  DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`); }
async function counts() { return (await owner.query(`SELECT
  (SELECT count(*)::int FROM policy_publication) AS publications,
  (SELECT count(*)::int FROM audit_event WHERE action_code=400) AS audits`)).rows[0]; }
async function waitForWaiter() {
  for (let n = 0; n < 100; n++) {
    if ((await owner.query("SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted")).rows[0].n) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Policy transaction did not wait on the real advisory lock');
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=29')).rows[0].n, 1);
  assert.equal((await counts()).publications, 0, 'Policy acceptance requires an empty publication chain');
  const manifest = await readInitialPolicyManifest();
  for (const [name, id] of Object.entries(people)) await owner.query(`INSERT INTO people_employee
    (person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic policy fixture',$2,$3,'active','Bengaluru')`,
    [id, name, name === 'author' ? manifest.author_company_email : `${id}@example.invalid`]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [people.admin]);
  await fresh();
  await check('empty policy stays null; reviewed source import dry-run has no writes or role grant', async () => {
    assert.equal(await app.transaction(readPublishedPolicy), null);
    const before = await counts(), dry = await importInitialPolicy(app, people.author);
    assert.equal(dry.would_publish, 1); assert.deepEqual(await counts(), before);
    assert.equal(dry.values['loaner.maximum_days'], 14);
    assert.equal(dry.values['loaner.extension_minimum_days'], 3);
    assert.equal(dry.values['loaner.substandard_cap_days'], 14);
    assert.equal(dry.values['loaner.purchase_trigger_days'], 21);
    assert.equal(dry.values['tco.include_gst'], null);
    assert.equal(dry.values['people_feed.maximum_snapshot_age_seconds'], null);
    assert.equal(Object.keys(dry.values).length, 21);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM auth_role_member WHERE person_id=$1', [people.author])).rows[0].n, 0);
  });
  await check('bootstrap refuses wrong identity, duplicate author email and stale HR', async () => {
    await assert.rejects(() => importInitialPolicy(app, people.employee), /uniquely resolve/);
    await owner.query('UPDATE people_employee SET company_email=$1 WHERE person_id=$2', [manifest.author_company_email, people.duplicate]);
    await assert.rejects(() => importInitialPolicy(app, people.author), /uniquely resolve/);
    await owner.query('UPDATE people_employee SET company_email=$1 WHERE person_id=$2', [`${people.duplicate}@example.invalid`, people.duplicate]);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    await assert.rejects(() => importInitialPolicy(app, people.author), /uniquely resolve/); await fresh();
  });
  await check('bootstrap audit and publication failures roll back both writes', async () => {
    const before = await counts();
    for (const table of ['audit_event', 'policy_publication']) {
      const broken = handle(async sql => { if (new RegExp(`INSERT INTO\\s+(?:itam\\.)?${table}`, 'i').test(sql)) throw new Error('synthetic rollback'); });
      await assert.rejects(() => importInitialPolicy(broken, people.author, { apply: true }), /synthetic rollback/);
      assert.deepEqual(await counts(), before);
    }
  });
  let initial;
  await check('bootstrap apply and exact replay produce one correlated human publication', async () => {
    // A separate statement can share the bootstrap's clock tick; this is explicitly historical.
    const beforeInitial = new Date((await owner.query("SELECT clock_timestamp()-interval '1 second' AS now")).rows[0].now);
    const before = await counts(); initial = await importInitialPolicy(app, people.author, { apply: true });
    const replay = await importInitialPolicy(app, people.author, { apply: true });
    assert.equal(replay.replay, true); assert.equal(replay.version_id, initial.version_id);
    const stored = (await owner.query('SELECT dial_values,request_payload FROM policy_publication WHERE version_id=$1', [initial.version_id])).rows[0];
    assert.equal(Object.keys(stored.dial_values).length, 21);
    assert.equal(stored.dial_values['people_feed.maximum_snapshot_age_seconds'], null);
    assert.deepEqual(stored.request_payload.values, manifest.values);
    assert.equal(Object.keys(stored.request_payload.values).length, 17);
    assert.equal(initial.manifest_sha256, stored.request_payload.manifest_sha256);
    assert.deepEqual(await counts(), { publications: before.publications + 1, audits: before.audits + 1 });
    const audit = (await owner.query('SELECT actor_person_id,entity_id FROM audit_event WHERE event_id=$1', [initial.audit_event_id])).rows[0];
    assert.equal(audit.actor_person_id, people.author); assert.equal(audit.entity_id, initial.version_id);
    assert.equal(await app.transaction(tx => readPublishedPolicy(tx, beforeInitial)), null, 'Later bootstrap cannot govern an earlier decision');
    assert.equal(await app.transaction(readReconciliationCoveragePolicy), null);
  });
  let second, request;
  await check('owner publication enforces exact replay, stale version, no backdating and live consumer values', async () => {
    await assert.rejects(() => policy.execute(command(initial.version_id, { 'queue.width_threshold': 11 }), people.employee), /PolicyAccessRefused/);
    await assert.rejects(() => policy.execute(command(initial.version_id, { 'queue.width_threshold': 11 }, { effective_on: '2000-01-01' }), people.admin), /PolicyBackdatingRefused/);
    request = command(initial.version_id, { 'queue.width_threshold': 11, 'reconciliation.minimum_coverage_percent': 80 });
    second = await policy.execute(request, people.admin);
    const before = await counts(); assert.equal((await policy.execute(request, people.admin)).version_id, second.version_id);
    assert.deepEqual(await counts(), before);
    await assert.rejects(() => policy.execute({ ...request, reason: 'Different payload' }, people.admin), /PolicyIdempotencyConflict/);
    await assert.rejects(() => policy.execute(command(initial.version_id, { 'queue.width_threshold': 12 }), people.admin), /PolicyVersionConflict/);
    assert.deepEqual(await app.transaction(readReconciliationCoveragePolicy), { version_id: second.version_id, minimum_coverage_percent: 80 });
    await assert.rejects(() => importInitialPolicy(app, people.author, { apply: true }), /different or later publication/);
  });
  let third;
  await check('selected-key revert appends history and retains unrelated current values', async () => {
    third = await policy.execute({ operation: 'revert', idempotency_key: randomUUID(), expected_version_id: second.version_id,
      source_version_id: initial.version_id, keys: ['queue.width_threshold'], effective_on: request.effective_on, reason: 'Synthetic selected-key revert' }, people.admin);
    assert.equal(third.values['queue.width_threshold'], 10);
    assert.equal(third.values['reconciliation.minimum_coverage_percent'], 80);
    const history = await policy.history({ limit: 1 }, people.admin);
    assert.equal(history.items[0].version_id, third.version_id);
    assert.deepEqual(history.items[0].changes, { 'queue.width_threshold': { before: 11, after: 10 } });
    assert.equal((await policy.history({ before: history.next_cursor }, people.admin)).items[0].version_id, second.version_id);
  });
  await check('role revoked during publication lock wait is rechecked before write and replay', async () => {
    const before = await counts(); await owner.query('BEGIN');
    await owner.query("SELECT pg_advisory_xact_lock(hashtextextended('itam-policy-publication',0))");
    const pending = policy.execute(command(third.version_id, { 'queue.width_threshold': 12 }), people.admin).then(value => ({ value }), error => ({ error }));
    try { await waitForWaiter(); await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND revoked_at IS NULL', [people.admin]); }
    finally { await owner.query('COMMIT'); }
    assert.equal((await pending).error?.name, 'PolicyAccessRefused'); assert.deepEqual(await counts(), before);
    await assert.rejects(() => policy.execute(request, people.admin), /PolicyAccessRefused/);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [people.admin]);
  });
  await check('competing expected-version writers serialize; loser leaves no audit', async () => {
    const before = await counts();
    const attempts = await Promise.allSettled([12, 13].map(value => policy.execute(command(third.version_id, { 'queue.width_threshold': value }), people.admin)));
    assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(attempts.find(r => r.status === 'rejected').reason.name, 'PolicyVersionConflict');
    assert.deepEqual(await counts(), { publications: before.publications + 1, audits: before.audits + 1 });
  });
  await check('reconciliation uses the policy effective at its captured decision instant across a publication wait', async () => {
    const head = (await policy.read(people.admin)).head;
    const old = await policy.execute(command(head.version_id, { 'reconciliation.minimum_coverage_percent': 0 }), people.admin);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [people.admin]);
    const site = randomUUID(), asset = randomUUID();
    await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `Synthetic policy site ${suffix}`, 'Bengaluru']);
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES($1,$2,10,true,false,false)`, [asset, `POLICY${randomUUID().replaceAll('-', '').toUpperCase()}`]);
    await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: asset, from_state_code: null, to_state_code: 110,
      action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: site,
      actor_kind_code: 10, actor_id: people.admin, origin_system_code: 10, movement_kind_code: 30,
      event_at: new Date(Date.now() - 60_000), attribute_delta: null }));
    const recon = createReconciliationPortal(app, readReconciliationCoveragePolicy);
    const opened = await recon.execute({ operation: 'open', idempotency_key: randomUUID(), reason: 'Synthetic policy race',
      site_ids: [site], asset_ids: [asset], scanner_person_ids: [people.admin],
      window_start: new Date(Date.now() - 3600_000).toISOString(), window_end: new Date(Date.now() + 3600_000).toISOString() }, people.admin);
    await owner.query('BEGIN');
    await owner.query("SELECT pg_advisory_xact_lock(hashtextextended('itam-policy-publication',0))");
    const pending = recon.execute({ operation: 'compute', idempotency_key: randomUUID(), cycle_id: opened.cycle_id,
      reason: 'Synthetic decision before concurrent policy publication' }, people.admin).then(value => ({ value }), error => ({ error }));
    let newer;
    try {
      await waitForWaiter(); await owner.query('SET LOCAL ROLE itam_app');
      const publishing = createPolicyPublication({ ...app, transaction: work => work({ query: (sql, params) => owner.query(sql, params) }) });
      newer = await publishing.execute(command(old.version_id, { 'reconciliation.minimum_coverage_percent': 100 }), people.admin);
    } finally { await owner.query('COMMIT'); }
    const outcome = await pending; assert.ifError(outcome.error);
    assert.equal(outcome.value.policy_version_id, old.version_id);
    const row = (await owner.query(`SELECT r.computed_at,a.event_at,o.recorded_at,
      r.computed_at<(SELECT effective_at FROM itam.policy_publication WHERE version_id=$2) AS before_newer FROM reconciliation_accuracy_report r
      JOIN reconciliation_operation o ON o.receipt->>'report_id'=r.report_id::text
      JOIN audit_event a ON a.event_id=o.audit_event_id WHERE r.report_id=$1`, [outcome.value.report_id, newer.version_id])).rows[0];
    assert.ok(row.computed_at.getTime() >= Date.parse(old.effective_at));
    assert.equal(row.before_newer, true);
    assert.equal(row.event_at.getTime(), row.computed_at.getTime());
    assert.equal(row.recorded_at.getTime(), row.computed_at.getTime());
  });
  await check('future publication remains scheduled and cannot be copied into an earlier date', async () => {
    const current = await app.transaction(readPublishedPolicy), futureDate = indiaDateFromInstant(new Date(Date.now() + 3 * 86400_000).toISOString());
    const scheduled = await policy.execute(command(current.version_id, { 'queue.width_threshold': 20 }, { effective_on: futureDate }), people.admin);
    assert.equal((await app.transaction(readPublishedPolicy)).version_id, current.version_id);
    assert.equal((await policy.read(people.admin)).head.version_id, scheduled.version_id);
    await assert.rejects(() => policy.execute(command(scheduled.version_id, { 'queue.width_threshold': 21 }), people.admin), /PolicyEffectiveOrderRefused/);
  });
  await check('HTTP actor and input boundaries reach real PG; immutable snapshots reject mutation', async () => {
    const server = Fastify(); registerPolicyRoutes(server, { ...policy, resolvePerson: async req => {
      if (req.headers['x-synthetic-person'] !== people.admin) throw new Error('No rehearsal session'); return people.admin;
    } });
    try {
      assert.equal((await server.inject('/api/policy')).statusCode, 401);
      const headers = { 'x-synthetic-person': people.admin };
      const response = await server.inject({ url: '/api/policy', headers });
      assert.equal(response.statusCode, 200); assert.equal(response.headers['cache-control'], 'no-store');
      assert.equal((await server.inject({ url: '/api/policy/history?limit=1', headers })).json().items.length, 1);
      assert.equal((await server.inject({ method: 'POST', url: '/api/policy/publications', headers, payload: { ...request, actor_id: people.author } })).statusCode, 400);
    } finally { await server.close(); }
    for (const sql of ['UPDATE itam.policy_publication SET reason=reason', 'DELETE FROM itam.policy_publication', 'TRUNCATE itam.policy_publication']) {
      await assert.rejects(() => app.transaction(tx => tx.query(sql)), /permission denied|append-only/);
    }
  });
  console.log(JSON.stringify({ pass: true, database, checks: results.length, results }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ pass: false, database, stage, checks: results.length, error: error.message, code: error.code ?? null, results }, null, 2));
  process.exitCode = 1;
} finally { await owner.query('ROLLBACK').catch(() => {}); await fresh().catch(() => {}); await pool.end(); await owner.end(); }
