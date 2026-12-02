// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
// RBAC read/write-refusal + policy publication rehearsal against disposable
// PostgreSQL. Every fixture is synthetic and the whole run rolls back.
// Prerequisites owned by root:
//   1. DB named itam_rehearsal_glm_governance_<suffix> with M01..M37 applied.
//      M37 permits only named owners; this generic Admin must remain read-only.
//   2. The approved-sheet emails must resolve uniquely in this DB: run against a
//      migrated-empty DB, or one whose only matching rows are the synthetic fixtures below.
//   3. itam_app must hold INSERT on itam.policy_publication (M29 as applied).
// Usage: node ops/itam-app/rehearse-swarm-glm-governance.mjs --database-url 'postgres://.../itam_rehearsal_glm_governance_<suffix>'
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createRbacPortal } from '../../dist/services/rbac-portal.js';
import { createPolicyPublication, POLICY_DIALS } from '../../dist/services/policy-publication.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url']);
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_glm_governance_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const client = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const query = (sql, params) => client.query(sql, params);
const db = { query, end: async () => {}, transaction: async work => {
  await query('SAVEPOINT glm_governance');
  await query('SET LOCAL ROLE itam_app');
  try { const result = await work({ query }); await query('RESET ROLE'); await query('RELEASE SAVEPOINT glm_governance'); return result; }
  catch (error) { await query('ROLLBACK TO SAVEPOINT glm_governance'); await query('RELEASE SAVEPOINT glm_governance'); throw error; }
} };
const rbac = createRbacPortal(db);
const policy = createPolicyPublication(db);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const results = [];
const check = (name, fn) => Promise.resolve(fn()).then(value => results.push({ name, pass: true, ...value ?? {} }),
  error => { results.push({ name, pass: false, error: String(error?.message ?? error) }); });

// Synthetic generic Admin and approved-sheet target. No live holder is claimed.
// Named-owner mutation success is covered by rehearse-named-rbac.mjs.
const actor = `glm-sysadmin-${randomUUID()}`, target = `glm-target-${randomUUID()}`;
async function person(id, email) {
  await query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES($1,$1,'Synthetic','Governance',$2,'active')`, [id, email]);
}
try {
  await client.connect(); await query('BEGIN');
  await query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await person(actor, 'generic-admin@example.invalid'); await person(target, 'staff4@ops.example.org');
  // The actor's grant is written directly (pre-sheet import shape): the read must
  // report its authority as an explicit unknown, never an approved-sheet stamp.
  await query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [actor]);

  await check('service transactions execute as the itam_app application role', async () => {
    // App-role proof: inside the same service transaction that carries
    // SET LOCAL ROLE, current_user must be itam_app, never the owner or superuser.
    const who = await db.transaction(async tx => (await tx.query('SELECT current_user AS u')).rows[0].u);
    assert.equal(who, 'itam_app');
  });
  await check('read resolves the approved sheet and reports unknown evidence for the un-evidenced grant', async () => {
    const page = await rbac.read(actor);
    assert.equal(page.can_administer, false);
    assert.equal(page.writes_available, true);
    const own = page.grants.find(g => g.person_id === actor && g.role_code === 70);
    assert.equal(own.authority, 'unknown');
    const absent = page.approved.find(e => e.email === 'staff4@ops.example.org' && e.role_code === 100);
    assert.equal(absent.state, 'absent'); assert.equal(absent.person_id, target);
  });
  await check('generic Admin writes refuse without named owner authority and without rows or audits', async () => {
    const key = randomUUID();
    await assert.rejects(rbac.execute({ operation: 'grant', idempotency_key: key, person_id: target, role_code: 100, reason: 'rehearsal' }, actor),
      e => e.name === 'RbacAccessRefused' && e.statusCode === 403);
    await assert.rejects(rbac.execute({ operation: 'revoke', idempotency_key: randomUUID(), person_id: target, role_code: 100, reason: 'rehearsal' }, actor),
      e => e.name === 'RbacAccessRefused');
    assert.equal((await query('SELECT count(*)::integer AS n FROM auth_role_member WHERE person_id=$1', [target])).rows[0].n, 0);
    assert.equal((await query('SELECT count(*)::integer AS n FROM audit_event WHERE entity_id=$1', [target])).rows[0].n, 0);
  });
  await check('read is refused for an actor without Sysadmin or Security', async () => {
    await assert.rejects(rbac.read(target), e => e.name === 'RbacAccessRefused');
  });

  const pubKey = randomUUID();
  let first;
  await check('policy publish into an empty chain, exact replay, stale version conflict', async () => {
    first = await policy.execute({ operation: 'publish', idempotency_key: pubKey, expected_version_id: null,
      effective_on: today, reason: 'synthetic rehearsal', changes: { 'queue.width_threshold': 10 } }, actor);
    assert.equal(first.publication_number, 1);
    const replay = await policy.execute({ operation: 'publish', idempotency_key: pubKey, expected_version_id: null,
      effective_on: today, reason: 'synthetic rehearsal', changes: { 'queue.width_threshold': 10 } }, actor);
    assert.equal(replay.version_id, first.version_id);
    await assert.rejects(policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: null,
      effective_on: today, reason: 'stale', changes: { 'queue.width_threshold': 11 } }, actor), e => e.name === 'PolicyVersionConflict');
  });
  let reverted;
  await check('null editing and selective revert publish superseding versions effective today', async () => {
    // Effective-today versions land before the future-dated one: identical
    // future midnights are correctly refused (PolicyEffectiveOrderRefused).
    const nulled = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: first.version_id,
      effective_on: today, reason: 'synthetic rehearsal', changes: { 'queue.width_threshold': null } }, actor);
    assert.equal(nulled.values['queue.width_threshold'], null);
    reverted = await policy.execute({ operation: 'revert', idempotency_key: randomUUID(), expected_version_id: nulled.version_id,
      effective_on: today, reason: 'synthetic rehearsal', source_version_id: first.version_id, keys: ['queue.width_threshold'] }, actor);
    assert.equal(reverted.values['queue.width_threshold'], 10);
  });
  await check('future effective publication is head but not current, with the current policy manifest intact', async () => {
    const future = await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: reverted.version_id,
      effective_on: tomorrow, reason: 'synthetic rehearsal', changes: { 'loaner.maximum_days': 14, 'loaner.substandard_cap_days': 14 } }, actor);
    const read = await policy.read(actor);
    assert.equal(read.head.version_id, future.version_id);
    assert.equal(read.current.version_id, reverted.version_id);
    assert.equal(read.dials.length, POLICY_DIALS.length);
    assert.ok(read.dials.every(dial => dial.key !== 'loaner.maximum_days' || dial.kind === 'integer'));
  });
  await check('a second publication at the identical future midnight is refused, and history shows the null→10 revert', async () => {
    await assert.rejects(policy.execute({ operation: 'publish', idempotency_key: randomUUID(),
      expected_version_id: (await policy.read(actor)).head.version_id,
      effective_on: tomorrow, reason: 'synthetic rehearsal', changes: { 'queue.width_threshold': 12 } }, actor),
      e => e.name === 'PolicyEffectiveOrderRefused');
    const history = await policy.history({}, actor);
    assert.ok(history.items.length >= 4);
    assert.ok(history.items.some(i => i.changes['queue.width_threshold']?.before === null && i.changes['queue.width_threshold']?.after === 10));
  });

  console.log(JSON.stringify({ suite: 'swarm-glm-governance', database: url.pathname.slice(1).split('/').pop(), checks: results }, null, 2));
  process.exitCode = results.every(r => r.pass) ? 0 : 1;
} finally { await query('ROLLBACK'); await client.end(); }
