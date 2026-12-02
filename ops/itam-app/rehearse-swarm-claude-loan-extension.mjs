// rigor: small — root-authorised repair. M33-loan-extension.up.sql is applied
// (loan_extension_request/event/current, flow-14 state_transition rows, the
// custody 120->120 seed row, action/entity_type 490, and the BEFORE INSERT
// movement guard). This rehearses the real service+adapter+guard against a
// disposable local PostgreSQL database, as itam_app, with synthetic fixtures
// only. Never run against production, never a live person.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createLoanExtensionDb } from '../../dist/db/adapters/door-adapters.js';
// rigor: small — static import instead of the dynamic import used below.
import { createCustodyPortalDb } from '../../dist/db/adapters/custody-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { executeCustodyCommand, readCustodyAsset, loanReturnBy } from '../../dist/services/custody-portal.js';
import {
  requestLoanExtension, decideLoanExtension, executeLoanExtension,
  LOAN_EXTENSION_STATE_REQUESTED, LOAN_EXTENSION_STATE_APPROVED, LOAN_EXTENSION_STATE_EXECUTED,
  LoanExtensionAccessError, LoanExtensionRefusedError, LoanExtensionConflictError,
} from '../../dist/services/request-workflow.js';
import { indiaDateFromInstant } from '../../dist/shared/india-time.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^itam_rehearsal_claude_loan_extension_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [];
let activeCheck = 'startup';
const suffix = randomUUID();
const ids = Object.fromEntries(['holder', 'ItOpsLead', 'it', 'other']
  .map((name) => [name, `loan-ext-${name}-${suffix}`]));
const site = randomUUID();

function handle() {
  return { ...pool, transaction: (work) => pool.transaction(async (tx) => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(tx);
  }) };
}
const app = handle(), db = createLoanExtensionDb(app), custodyDb = createCustodyPortalDb(app);
async function check(name, work) { activeCheck = name; await work(); results.push({ name, pass: true }); }
function addDays(dateStr, days) {
  const day = new Date(`${dateStr}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}
async function raise(overrides = {}) {
  return requestLoanExtension(db, {
    idempotency_key: randomUUID(), requester_employee_id: ids.holder, asset_id,
    requested_return_by: addDays(currentReturnBy, 3), reason: 'Onsite client engagement extended by two weeks',
    actor: { actor_employee_id: ids.holder, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 },
    ...overrides,
  });
}

let asset_id, loanMovementId, currentReturnBy;

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query("SELECT count(*)::int AS n FROM migration WHERE number=33")).rows[0].n, 1);

  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  for (const [key, personId] of Object.entries(ids)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
      VALUES($1,$1,'Synthetic loan extension',$2,$3,'active','Bengaluru')`, [personId, key, `${personId}@example.invalid`]);
  }
  // rigor: small — fixture-only addition.
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,110)', [ids.ItOpsLead]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [ids.it]);
  // assertBorrower (custody-adapters.ts) requires an active asset_location row
  // whose city matches the borrower's office_city — both 'Bengaluru' above.
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `Synthetic loan-ext site ${suffix}`, 'Bengaluru']);
  // rigor: small — fix >=1, not ==1: every publication's dial_values is a full
  // merged snapshot (revert/edit checks in rehearse-policy.mjs add more rows).
  assert.ok((await owner.query(`SELECT count(*)::int AS n FROM policy_publication
    WHERE effective_at<=statement_timestamp() AND dial_values ? 'loaner.extension_minimum_days'`)).rows[0].n >= 1,
    'root feedback: rehearse-policy.mjs must have published loaner.extension_minimum_days before this lane runs');

  // (b) A real asset on an active, dated loan: stock -> loaner pool -> loan_issue,
  // the same custody-portal path rehearse-custody.mjs exercises, so no seam is
  // fabricated between "loaned asset" and the movement the guard reads.
  asset_id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,false)`, [asset_id, `LOANEXT${randomUUID().replaceAll('-', '').toUpperCase()}`]);
  // rigor: small — same fixture pattern as rehearse-custody.mjs's stock().
  await app.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id, from_state_code: null, to_state_code: 110,
    action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: site,
    actor_kind_code: 10, actor_id: ids.it, origin_system_code: 10, movement_kind_code: 30,
    event_at: new Date(Date.now() - 120_000), attribute_delta: null }));
  await executeCustodyCommand(custodyDb, { kind: 'human', person_id: ids.it }, {
    asset_id, operation: 'inspection_record', idempotency_key: randomUUID(),
    expected_movement_id: (await readCustodyAsset(custodyDb, { kind: 'human', person_id: ids.it }, asset_id)).expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic boot, ports and physical condition inspected',
    inspection_grade: 'A', inspection_note: 'Synthetic boot, ports and physical condition inspected',
  });
  await executeCustodyCommand(custodyDb, { kind: 'human', person_id: ids.it }, {
    asset_id, operation: 'loaner_pool_entry', idempotency_key: randomUUID(),
    expected_movement_id: (await readCustodyAsset(custodyDb, { kind: 'human', person_id: ids.it }, asset_id)).expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic recovered machine into loaner pool',
    ready_for_loan: true, recovered_machine: true,
  });
  const basisReturnOn = addDays(indiaDateFromInstant(new Date().toISOString()), 30);
  const loanIssue = await executeCustodyCommand(custodyDb, { kind: 'human', person_id: ids.it }, {
    asset_id, operation: 'loan_issue', idempotency_key: randomUUID(),
    expected_movement_id: (await readCustodyAsset(custodyDb, { kind: 'human', person_id: ids.it }, asset_id)).expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic loan issue',
    borrower_person_id: ids.holder, loan_reason: 'Synthetic onsite deployment', basis_return_on: basisReturnOn,
  });
  loanMovementId = loanIssue.movement_id;
  currentReturnBy = loanIssue.loaner_return_by ?? loanReturnBy(new Date().toISOString(), 14, basisReturnOn);
  // rigor: small — qualify asset_id, it exists on both joined tables.
  assert.equal((await owner.query('SELECT state_code, movement_kind_code, loaner_return_by::text AS due FROM asset_current_state ' +
    'JOIN movement ON movement.movement_id = asset_current_state.as_of_movement_id WHERE asset_current_state.asset_id=$1', [asset_id])).rows[0].state_code, 120);

  await check('a requested extension below the minimum-days policy is refused', async () => {
    await assert.rejects(() => raise({ idempotency_key: randomUUID(), requested_return_by: addDays(currentReturnBy, 1) }), LoanExtensionRefusedError);
  });

  let requested, extension_id;
  await check('a valid extension raises to 1410 (requested)', async () => {
    requested = await raise();
    extension_id = requested.extension.extension_id;
    assert.equal(requested.extension_state_code, LOAN_EXTENSION_STATE_REQUESTED);
  });

  await check('the requester cannot approve their own extension', async () => {
    await assert.rejects(() => decideLoanExtension(db, { idempotency_key: randomUUID(), extension_id, person_id: ids.holder,
      expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' }), LoanExtensionAccessError);
  });

  let approveKey, approved;
  await check('the role-110 approver approves to 1420, with an audit receipt under action/entity_type 490', async () => {
    approveKey = randomUUID();
    approved = await decideLoanExtension(db, { idempotency_key: approveKey, extension_id, person_id: ids.ItOpsLead,
      expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    assert.equal(approved.extension_state_code, LOAN_EXTENSION_STATE_APPROVED);
    const audit = (await owner.query(`SELECT action_code, entity_type_code FROM audit_event
      WHERE entity_id=$1 AND action_code=490 ORDER BY event_at DESC LIMIT 1`, [extension_id])).rows[0];
    assert.ok(audit, 'expected an audit_event row for the approval');
    assert.equal(audit.action_code, 490); assert.equal(audit.entity_type_code, 490);
  });

  await check('replaying the same idempotency key returns the original receipt, not a fresh decision', async () => {
    const replay = await decideLoanExtension(db, { idempotency_key: approveKey, extension_id, person_id: ids.ItOpsLead,
      expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'approve' });
    assert.equal(replay.extension_state_code, LOAN_EXTENSION_STATE_APPROVED);
  });

  await check('an altered command under the same idempotency key conflicts', async () => {
    await assert.rejects(() => decideLoanExtension(db, { idempotency_key: approveKey, extension_id, person_id: ids.ItOpsLead,
      expected_state_code: LOAN_EXTENSION_STATE_REQUESTED, action: 'reject', reason: 'Synthetic altered replay' }), LoanExtensionConflictError);
  });

  let executed, newMovementId;
  await check('IT executes the approved extension to 1430, writing a bound 120->120 movement', async () => {
    executed = await executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id, person_id: ids.it,
      expected_state_code: LOAN_EXTENSION_STATE_APPROVED });
    assert.equal(executed.extension_state_code, LOAN_EXTENSION_STATE_EXECUTED);
    const attempt = executed.events.find((e) => e.event_kind === 'execution_attempt');
    newMovementId = attempt.delta.movement_id;
    assert.equal(attempt.delta.previous_movement_id, loanMovementId);
    const row = (await owner.query(`SELECT from_state_code, to_state_code, corrects_movement_id, loaner_return_by::text AS due,
        custodian_person_id, action_code, movement_kind_code FROM movement WHERE movement_id=$1`, [newMovementId])).rows[0];
    assert.equal(row.from_state_code, 120); assert.equal(row.to_state_code, 120);
    assert.equal(row.corrects_movement_id, loanMovementId);
    assert.equal(row.due, addDays(currentReturnBy, 3));
    assert.equal(row.custodian_person_id, ids.holder);
    assert.equal(row.action_code, 490);
    assert.equal(row.movement_kind_code, 20);
    const state = (await owner.query('SELECT as_of_movement_id FROM asset_current_state WHERE asset_id=$1', [asset_id])).rows[0];
    assert.equal(state.as_of_movement_id, newMovementId, "the asset's current movement is the new extension movement");
  });

  await check('executing again against a stale expected state refuses: the extension is spent', async () => {
    await assert.rejects(() => executeLoanExtension(db, { idempotency_key: randomUUID(), extension_id, person_id: ids.it,
      expected_state_code: LOAN_EXTENSION_STATE_APPROVED }), LoanExtensionConflictError);
  });

  await check('a direct owner-connection 120->120 loan movement with an unbound differing due date is refused by the guard', async () => {
    await assert.rejects(() => owner.query(`INSERT INTO movement (movement_id, asset_id, from_state_code, to_state_code,
        action_code, custodian_kind_code, custodian_person_id, custodian_location_id, actor_kind_code, actor_id,
        origin_system_code, movement_kind_code, event_at, loaner_return_by, attribute_delta)
      VALUES ($1,$2,120,120,10,10,$3,NULL,10,$4,10,20,now(),$5,'{}'::jsonb)`,
      [randomUUID(), asset_id, ids.holder, ids.it, addDays(currentReturnBy, 9)]), /LoanExtensionGuardRefused/);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'loan-extension service+adapter+guard against a disposable itam_rehearsal_claude_loan_extension_* database',
    checks: results.length, results }, null, 1));
} catch (error) {
  results.push({ name: activeCheck, pass: false, error: String(error && error.message || error) });
  console.log(JSON.stringify({ rehearsal: 'FAIL', scope: 'loan-extension service+adapter+guard against a disposable itam_rehearsal_claude_loan_extension_* database',
    checks: results.length, results }, null, 1));
} finally {
  await owner.end().catch(() => {});
  await pool.end?.().catch(() => {});
}

const pass = results.filter((r) => r.pass).length;
process.exit(pass === results.length && results.length > 0 ? 0 : 1);
