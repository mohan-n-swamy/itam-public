// Synthetic fixtures only. Refuses every database except a named rehearsal clone.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { createhrmsRuntime, createhrmsDeadman, hrmsOverlapError } from '../../dist/jobs/hrms-runtime.js';
import { hrms_RAW_FIELDS } from '../../dist/services/hrms-validation.js';

const database = process.env.ITAM_REHEARSAL_DATABASE;
assert.match(database ?? '', /^itam_rehearsal_[a-z0-9_]+$/);
const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${database}`;
const pool = new pg.Pool({ connectionString: url.toString(), max: 3 });
const query = async (sql, values) => {
  const client = await pool.connect();
  try { await client.query('SET search_path = itam'); return await client.query(sql, values); }
  finally { client.release(); }
};
const counts = async () => (await query(`SELECT
  (SELECT count(*)::int FROM people_employee) AS people,
  (SELECT count(*)::int FROM external_identity) AS identities,
  (SELECT count(*)::int FROM audit_event) AS audits,
  (SELECT count(*)::int FROM people_movement_event) AS events`)).rows[0];
const directory = await mkdtemp('/tmp/itam-sync-rehearsal-');
const stamp = `${directory}/hrms-sync-last-ok`;
await writeFile(`${directory}/hrms-sync-monitor-registered`, 'itam-hrms-monitor.timer\n');
const deadman = createhrmsDeadman(directory);
let rows = Array.from({ length: 22 }, (_, index) => ({
  ...Object.fromEntries(hrms_RAW_FIELDS.map(field => [field, null])),
  employee_id: `fixture-${index}`, first_name: `Fixture ${index}`, last_name: null,
  company_email_id: `fixture-${index}@example.invalid`,
  employee_status: index < 20 ? 'Active' : index === 20 ? 'Inactive' : 'Pending',
  date_of_joining: '01-Jan-2026', date_of_exit: index === 20 ? '01-Sep-2026' : null,
}));
let fetches = 0;
const fetcher = { fetchEmployeeMasterSnapshot: async () => { fetches++; return rows; } };
const runtime = createhrmsRuntime(pool, deadman, fetcher);
try {
  assert.equal((await counts()).people, 0, 'Rehearsal database must start empty');
  await runtime.run({ baseline: true });
  assert.deepEqual(await counts(), { people: 22, identities: 22, audits: 22, events: 0 });
  const identities = (await query('SELECT person_id, hrms_employee_id FROM people_employee ORDER BY hrms_employee_id')).rows;
  assert.equal((await query("SELECT count(*)::int AS n FROM audit_event WHERE actor_kind_code=20 AND service_identity_code=10 AND actor_person_id IS NULL AND action_code=100")).rows[0].n, 22);
  assert.equal((await query("SELECT records_synced FROM sync_state WHERE source='hrms.employee_master'")).rows[0].records_synced, 22);
  await runtime.run();
  assert.deepEqual(await counts(), { people: 22, identities: 22, audits: 44, events: 0 });
  assert.deepEqual((await query('SELECT person_id, hrms_employee_id FROM people_employee ORDER BY hrms_employee_id')).rows, identities);
  await assert.rejects(() => runtime.run({ baseline: true }));

  rows = rows.map((row, index) => index === 0 ? { ...row, employee_status: 'Inactive', date_of_exit: '05-Sep-2026' } : row);
  await runtime.run();
  assert.equal((await counts()).events, 1);
  await runtime.run();
  assert.equal((await counts()).events, 1, 'Unchanged exit must not repeat lifecycle event');

  const before = await counts();
  const successStamp = await readFile(stamp, 'utf8');
  const watermark = (await query("SELECT last_synced_at FROM sync_state WHERE source='hrms.employee_master'")).rows[0].last_synced_at;
  const failurePool = { connect: async () => {
    const client = await pool.connect();
    return { release: error => client.release(error), query: async (sql, values) => {
      if (/INSERT\s+INTO\s+(?:itam\.)?audit_event/i.test(sql)) throw new Error('Synthetic audit write failure');
      return client.query(sql, values);
    } };
  } };
  rows = rows.map(row => ({ ...row, first_name: 'Must roll back' }));
  await assert.rejects(() => createhrmsRuntime(failurePool, deadman, fetcher).run());
  assert.deepEqual(await counts(), before);
  assert.equal((await query("SELECT count(*)::int AS n FROM people_employee WHERE first_name='Must roll back'")).rows[0].n, 0);
  assert.equal(await readFile(stamp, 'utf8'), successStamp);
  assert.deepEqual((await query("SELECT last_synced_at FROM sync_state WHERE source='hrms.employee_master'")).rows[0].last_synced_at, watermark);

  const lockOwner = await pool.connect();
  try {
    await lockOwner.query("SELECT pg_advisory_lock(hashtextextended('hrms-sync',0))");
    const priorFetches = fetches;
    await assert.rejects(() => runtime.run(), hrmsOverlapError);
    assert.equal(fetches, priorFetches, 'Overlap must refuse before pulling feed');
    assert.equal(await readFile(stamp, 'utf8'), successStamp);
  } finally {
    await lockOwner.query("SELECT pg_advisory_unlock(hashtextextended('hrms-sync',0))");
    lockOwner.release();
  }
  rows = rows.filter(row => row.employee_id !== 'fixture-1');
  const beforeAbsence = await counts();
  await runtime.run();
  assert.equal((await query("SELECT status FROM people_employee WHERE hrms_employee_id='fixture-1'")).rows[0].status, 'missing');
  assert.equal((await counts()).audits - beforeAbsence.audits, 22, 'Missing employee transition must be audited');
  await runtime.run();
  assert.equal((await query("SELECT status FROM people_employee WHERE hrms_employee_id='fixture-1'")).rows[0].status, 'exited');
  assert.equal((await counts()).audits - beforeAbsence.audits, 44, 'Absence exit transition must be audited');
  assert.equal((await counts()).events - beforeAbsence.events, 1);
  await runtime.run();
  assert.equal((await counts()).events - beforeAbsence.events, 1, 'Repeated absence exit must remain quiet');
  console.log(JSON.stringify({ rehearsal: 'PASS', baseline_people: 22, baseline_lifecycle_events: 0,
    stable_identities: true, repeated_exit_events: 0, rollback_verified: true,
    unchanged_failure_stamp: true, overlap_refused_before_fetch: true, absence_transitions_audited: true }));
} catch (error) {
  console.error(error?.code === 'ERR_ASSERTION' ? `hrms rehearsal FAILED: ${error.message}` :
    'hrms rehearsal FAILED; synthetic fixture only; inspect assertions locally.');
  process.exitCode = 1;
} finally { await pool.end(); }
