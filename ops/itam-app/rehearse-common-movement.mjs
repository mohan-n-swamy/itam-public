// Composed HTTP movement guard against disposable PostgreSQL; every fixture rolls back.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createApp } from '../../dist/http/app.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url']);
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const client = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const actor = `movement-guard-${randomUUID()}`, location = randomUUID();
const query = (sql, params) => client.query(sql, params);
const db = { query, end: async () => {}, transaction: async work => {
  await query('SAVEPOINT movement_guard');
  await query('SET LOCAL ROLE itam_app');
  try { const result = await work({ query }); await query('RESET ROLE'); await query('RELEASE SAVEPOINT movement_guard'); return result; }
  catch (error) { await query('ROLLBACK TO SAVEPOINT movement_guard'); await query('RELEASE SAVEPOINT movement_guard'); throw error; }
} };
const app = createApp(db, { resolvePerson: async () => actor });
const results = [];
try {
  await client.connect(); await query('BEGIN');
  await query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES($1,$1,'Synthetic','Operator',$2,'active')`, [actor, `${actor}@example.invalid`]);
  await query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [actor]);
  await query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await query("INSERT INTO asset_location(location_id,name,city) VALUES($1,'Synthetic guard site','Bengaluru')", [location]);
  for (const status of ['active', 'pending']) for (const offset of [0, -1, null]) {
    const recipient = `recipient-${randomUUID()}`, asset = randomUUID();
    await query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,date_of_exit)
      VALUES($1,$1,'Synthetic','Recipient',$2,$3,CASE WHEN $4::integer IS NULL THEN NULL
        ELSE (clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date+$4::integer END)`, [recipient, `${recipient}@example.invalid`, status, offset]);
    await query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES($1,$2,10,true,false,false)`, [asset, `GUARD${randomUUID().replaceAll('-', '').toUpperCase()}`]);
    await createMovementDb({ query }).applyMovement({ asset_id: asset, from_state_code: null, to_state_code: 110,
      action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location,
      actor_kind_code: 10, actor_id: actor, origin_system_code: 10, movement_kind_code: 30,
      event_at: new Date(Date.now() - 60_000), attribute_delta: null });
    const response = await app.inject({ method: 'POST', url: `/api/assets/${asset}/movements`, payload: {
      kind: 'issue', from_state_code: 110, action_code: 10, custodian_kind_code: 10,
      custodian_person_id: recipient, origin_system_code: 10, movement_kind_code: 10, event_at: new Date().toISOString(),
    } });
    assert.equal(response.statusCode, offset === -1 ? 409 : 201, response.body);
    if (offset === -1) assert.equal(response.json().error, 'DeadCustodianRefusedError');
    const count = (await query(`SELECT (SELECT count(*)::integer FROM movement WHERE asset_id=$1) AS movements,
      (SELECT count(*)::integer FROM audit_event WHERE entity_id=$1::text) AS audits`, [asset])).rows[0];
    assert.deepEqual(count, offset === -1 ? { movements: 1, audits: 0 } : { movements: 2, audits: 1 });
    results.push({ status, exit_day_offset: offset, pass: true });
  }
  console.log(JSON.stringify({ suite: 'common-movement-recipient-exit', checks: results }, null, 2));
} finally { await query('ROLLBACK'); await app.close(); await client.end(); }
