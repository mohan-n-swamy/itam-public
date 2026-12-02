// R24 confirmation acceptance against a disposable PostgreSQL database only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createProvisionalDb } from '../../dist/db/adapters/provisional-adapters.js';
import { confirmReconciliation, listReconciliationQueue, ProvisionalAccessError, ProvisionalConflictError, ProvisionalNotFoundError } from '../../dist/services/provisional-person.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r24_confirm_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const revoker = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
}) };
const db = createProvisionalDb(app);
const suffix = randomUUID();
const id = Object.fromEntries(['it', 'manager', 'outsider', 'joiner', 'ambiguous'].map(name => [name, `r24c-${name}-${suffix}`]));
const dbx = Object.fromEntries(Object.keys(id).map(name => [name, `R24C-${name}-${suffix}`]));
const checks = []; let activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; await work(); checks.push({ name, result: 'PASS' }); };
const insertProvisional = async (manager = id.manager) => {
  const provisional_id = randomUUID();
  await owner.query(`INSERT INTO provisional_person(provisional_id,full_name,start_date,hiring_manager_person_id,created_by_person_id,created_at)
    VALUES($1,'Synthetic joiner','2026-09-15',$2,$3,clock_timestamp())`, [provisional_id, manager, id.it]);
  return provisional_id;
};
const confirm = (provisional_id, actor = id.it, employee = dbx.joiner, key = randomUUID(), now) =>
  confirmReconciliation(db, { provisional_id, actor_person_id: actor, hrms_employee_id: employee, idempotency_key: key, ...(now ? { now } : {}) });

try {
  await owner.connect();
  await revoker.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 35')).rows[0].n, 35);
  for (const name of Object.keys(id)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city,date_of_joining)
    VALUES($1,$2,$3,'Fixture',$4,$5,'Bengaluru','2026-09-01')`, [id[name], dbx[name], name, `${name}-${suffix}@example.invalid`, name === 'joiner' ? 'pending' : 'active']);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [id.it]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);

  await check('IT and roleless named manager scope the pending queue', async () => {
    const row = await insertProvisional();
    assert.equal((await listReconciliationQueue(db, id.it)).some(x => x.provisional_id === row), true);
    assert.equal((await listReconciliationQueue(db, id.manager)).some(x => x.provisional_id === row), true);
    assert.equal((await listReconciliationQueue(db, id.outsider)).some(x => x.provisional_id === row), false);
  });

  await check('stored receipt replays, but revoked replay is refused', async () => {
    const row = await insertProvisional(); const key = randomUUID();
    const first = await confirm(row, id.it, dbx.joiner, key);
    const replay = await confirm(row, id.it, dbx.joiner, key);
    assert.equal(replay.replayed, true); assert.equal(replay.audit_event_id, first.audit_event_id);
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10', [id.it]);
    await assert.rejects(() => confirm(row, id.it, dbx.joiner, key), ProvisionalAccessError);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [id.it]);
  });

  await check('exact employee id, ambiguity and failures are atomic', async () => {
    const row = await insertProvisional();
    await assert.rejects(() => confirm(row, id.it, 'MISSING'), ProvisionalNotFoundError);
    assert.equal((await owner.query('SELECT reconciled_person_id FROM provisional_person WHERE provisional_id=$1', [row])).rows[0].reconciled_person_id, null);
    // M19 normally prevents this upstream data defect. Remove it only in this
    // disposable rehearsal to prove the service still refuses an ambiguous source.
    await owner.query('DROP INDEX people_employee_hrms_identity_uq');
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
      VALUES($1,$2,'Duplicate','Fixture',$3,'active')`, [`duplicate-${suffix}`, dbx.ambiguous, `duplicate-${suffix}@example.invalid`]);
    await assert.rejects(() => confirm(row, id.it, dbx.ambiguous), ProvisionalConflictError);
  });

  await check('same India-day exit remains linkable', async () => {
    const row = await insertProvisional();
    await owner.query("UPDATE people_employee SET date_of_exit='2026-09-08' WHERE person_id=$1", [id.joiner]);
    const receipt = await confirm(row, id.manager, dbx.joiner, randomUUID(), new Date('2026-09-08T18:00:00Z'));
    assert.equal(receipt.reconciled_person_id, id.joiner);
    await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1', [id.joiner]);
  });

  await check('app role cannot mutate grants and helper returns a locked active role', async () => {
    await app.transaction(async tx => {
      const roles = await tx.query('SELECT role_code FROM provisional_actor_roles_locked($1) AS roles(role_code)', [id.it]);
      assert.deepEqual(roles.rows.map(r => Number(r.role_code)), [10]);
      await assert.rejects(() => tx.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1', [id.it]), /permission denied/);
    });
  });

  await check('helper lock serializes a concurrent grant revocation', async () => {
    let entered;
    let release;
    const enteredLock = new Promise(resolve => { entered = resolve; });
    const releaseLock = new Promise(resolve => { release = resolve; });
    const held = app.transaction(async tx => {
      await tx.query('SELECT role_code FROM provisional_actor_roles_locked($1) AS roles(role_code)', [id.it]);
      entered();
      await releaseLock;
    });
    await enteredLock;
    await revoker.query("SET lock_timeout='100ms'");
    await assert.rejects(
      () => revoker.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10 AND revoked_at IS NULL', [id.it]),
      error => error?.code === '55P03',
    );
    release();
    await held;
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'R24 confirmation under itam_app', checks }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks, failure: error.message, sqlstate: error.code ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled([owner.end(), revoker.end(), pool.end()]); }
