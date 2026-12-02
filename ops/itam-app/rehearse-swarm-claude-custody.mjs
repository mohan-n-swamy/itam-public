// rigor: small — swarm-governed slice; see security-console-routes.ts header.
// Actual security-console commands against an explicitly guarded disposable local
// PostgreSQL database. Mirrors ops/itam-app/rehearse-custody.mjs's shape and guards;
// self-contained (does not import that script) since it is outside this lane's
// write allowlist. Root prepares schema (M30 seeds loss_event_kind, bar_reason,
// and the security action codes) and the published loaner.maximum_days policy
// dial (root feedback #6).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createCustodyPortalDb, createSecurityConsoleDb } from '../../dist/db/adapters/custody-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { executeCustodyCommand, readCustodyAsset } from '../../dist/services/custody-portal.js';
import { executeSecurityCommand, readSecurityAsset, listSecurityAssets } from '../../dist/services/security-console.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol)); assert.match(database, /^itam_rehearsal_claude_custody_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [], suffix = randomUUID();
const people = Object.fromEntries(['it', 'security', 'security2', 'outside'].map(key => [key, `sc-${key}-${suffix}`]));
const site = randomUUID(), actor = (who = people.it) => ({ kind: 'human', person_id: who });
let stage = 'startup';
function handle() {
  return { ...pool, transaction: work => pool.transaction(async tx => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(tx);
  }) };
}
const app = handle(), custodyDb = createCustodyPortalDb(app), securityDb = createSecurityConsoleDb(app);
async function check(name, run) { stage = name; await run(); results.push({ name, pass: true }); }
async function stock(dataBearing = true) {
  const id = randomUUID();
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,$3)`, [id, `SECCONSOLE${randomUUID().replaceAll('-', '').toUpperCase()}`, dataBearing]);
  await app.transaction(tx => createMovementDb(tx).applyMovement({ asset_id: id, from_state_code: null, to_state_code: 110,
    action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: site,
    actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: 30,
    event_at: new Date(Date.now() - 60_000), attribute_delta: null }));
  return id;
}
async function secInput(operation, extra = {}) {
  return { asset_id: '', operation, idempotency_key: randomUUID(), observed_at: new Date().toISOString(),
    evidence_ref: 'Synthetic security observation only', ...extra };
}
async function custInput(id, operation, extra = {}) {
  const current = await readCustodyAsset(custodyDb, actor(), id);
  return { asset_id: id, operation, idempotency_key: randomUUID(), expected_movement_id: current.expected_movement_id,
    observed_at: new Date().toISOString(), evidence_ref: 'Synthetic operator observation only', ...extra };
}
async function custRun(id, operation, extra = {}) { return executeCustodyCommand(custodyDb, actor(), await custInput(id, operation, extra)); }
// rigor: small — Astra review: exercise a real state_transition edge (110 ->
// grade A -> 140 loaner pool), same shape as rehearse-custody.mjs's preparePool,
// instead of asserting against inspection_stock/inspection_record at states
// operations() never allows for a bare stock() asset.
async function preparePool(id) {
  await custRun(id, 'inspection_record', { inspection_grade: 'A', inspection_note: 'Synthetic boot and physical condition inspected' });
  return custRun(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true });
}
async function waitForWaiter() {
  for (let n = 0; n < 100; n++) {
    if ((await owner.query("SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted")).rows[0].n > 0) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Competing transaction never actually waited on the shared portal-custody lock');
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=25')).rows[0].n, 1, 'C36/M25 required');
  // rigor: small — loss_event_kind, bar_reason and the security action codes
  // are seeded by M30 (root assembled schema-proposal.sql exactly). Checks that
  // need them are still gated and report the exact refusal rather than
  // fabricating a pass, in case a rehearsal runs against a database that
  // predates M30.
  const lossVocabPresent = (await owner.query("SELECT count(*)::int AS n FROM code_alias WHERE vocabulary='loss_event_kind' AND active")).rows[0].n > 0;
  const barReasonRows = (await owner.query("SELECT code FROM code_alias WHERE vocabulary='bar_reason' AND active ORDER BY code LIMIT 1")).rows;
  const barReasonPresent = barReasonRows.length > 0, reasonCode = barReasonRows[0] ? Number(barReasonRows[0].code) : null;
  // NEEDS_LIVE_WIRE: root feedback #6 — loan_issue now reads readPublishedPolicy's
  // loaner.maximum_days; every loan_issue in this rehearsal 503s CustodyPolicyUnavailable
  // unless root's policy import has published that dial into this rehearsal DB.
  const loanerPolicyPublished = (await owner.query(`SELECT count(*)::int AS n FROM policy_publication
    WHERE effective_at<=statement_timestamp() AND dial_values ? 'loaner.maximum_days'`)).rows[0].n > 0;
  for (const [key, personId] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
      VALUES($1,$1,'Synthetic security console',$2,$3,'active','Bengaluru')`, [personId, key, `${personId}@example.invalid`]);
  }
  for (const [person, role] of [[people.it, 10], [people.security, 50], [people.security2, 50]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `Synthetic security site ${suffix}`, 'Bengaluru']);

  if (barReasonPresent) {
    await check('direct generic bypass: an IT-only actor cannot place a bar; a non-Security person is refused', async () => {
      const id = await stock();
      await assert.rejects(async () => executeSecurityCommand(securityDb, actor(people.it), await secInput('bar_place', { asset_id: id, reason_code: reasonCode })), /SecurityAccessRefused/);
      await assert.rejects(async () => executeSecurityCommand(securityDb, actor(people.outside), await secInput('bar_place', { asset_id: id, reason_code: reasonCode })), /SecurityAccessRefused/);
    });
    await check('bar place/lift never writes a movement row and the bar state is read back correctly', async () => {
      const id = await stock();
      const before = (await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [id])).rows[0].n;
      const placed = await executeSecurityCommand(securityDb, actor(people.security), await secInput('bar_place', { asset_id: id, reason_code: reasonCode }));
      assert.equal(placed.bar_state_alias, 'barred');
      const after = (await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [id])).rows[0].n;
      assert.equal(after, before, 'security-console.ts must never call applyMovement');
      const context = await readSecurityAsset(securityDb, actor(people.security), id);
      assert.equal(context.bar.bar_state_alias, 'barred'); assert.deepEqual(context.allowed_operations, ['bar_lift', 'loss_report']);
      const lifted = await executeSecurityCommand(securityDb, actor(people.security), await secInput('bar_lift', { asset_id: id }));
      assert.equal(lifted.bar_state_alias, 'not_barred');
    });
    await check('bar race: a concurrent Security bar_place and a custody safety() read for the same asset serialize on the shared portal-custody lock', async () => {
      const id = await stock();
      let release, entered;
      const held = new Promise(resolve => { release = resolve; }), locked = new Promise(resolve => { entered = resolve; });
      const holder = app.transaction(async tx => { await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('portal-custody:'||$1::uuid::text,0))", [id]); entered(); await held; });
      await locked;
      const pending = executeSecurityCommand(securityDb, actor(people.security), await secInput('bar_place', { asset_id: id, reason_code: reasonCode }))
        .then(value => ({ value }), error => ({ error }));
      await waitForWaiter();
      release();
      await holder;
      const result = await pending;
      assert.ok(result.value, 'security write completes once the competing custody-shaped lock holder releases');
    });
  } else {
    results.push({ name: 'bar place/lift/race/bypass', pass: 'UNRUN', reason: 'NEEDS_LIVE_WIRE: bar_reason has no seed row (schema-proposal.sql); root owns the M25 follow-on migration' });
  }
  // rigor: small — Astra review: inspection_stock/loan_issue are not allowed
  // operations for a bare stock() asset (operations() gates on state); use
  // loaner_pool_entry, which is allowed at 110 and calls ready().
  await check('a barred asset still refuses loaner-pool entry through the existing custody enforcement point (unchanged, root-owned)', async () => {
    const id = await stock(false);
    await owner.query(`INSERT INTO bar_event(event_id,asset_id,event_kind_code,actor_kind_code,actor_id,event_at,recorded_at)
      VALUES($1,$2,10,10,$3,clock_timestamp(),clock_timestamp())`, [randomUUID(), id, people.security]);
    await custRun(id, 'inspection_record', { inspection_grade: 'A', inspection_note: 'Synthetic' });
    await assert.rejects(() => custRun(id, 'loaner_pool_entry', { ready_for_loan: true, recovered_machine: true }), /CustodyReadinessRefused/);
  });
  if (lossVocabPresent && barReasonPresent) {
    await check('loss report preserves last observed custody; lifting the bar never clears an unresolved loss; closing the investigation does not either; only actual physical recovery does (root feedback #1, Astra review 2026-09-08)', async () => {
      const id = await stock(false);
      await preparePool(id);
      const issued = await custRun(id, 'loan_issue', { borrower_person_id: people.it, loan_reason: 'Synthetic', basis_return_on: '2099-01-01' });
      assert.equal(issued.state_code, 120);
      const before = await readSecurityAsset(securityDb, actor(people.security), id);
      const reported = await executeSecurityCommand(securityDb, actor(people.security), await secInput('loss_report', { asset_id: id, circumstances: 'Synthetic: not returned after courier handoff' }));
      assert.ok(reported.gate_event_id);
      const afterReport = await readSecurityAsset(securityDb, actor(people.security), id);
      assert.equal(afterReport.state_code, before.state_code, 'loss_report must never move custody (N55)');
      assert.equal(afterReport.custodian_person_id, before.custodian_person_id);
      assert.equal(afterReport.loss_state, 'reported');
      await assert.rejects(async () => executeSecurityCommand(securityDb, actor(people.security), await secInput('loss_report', { asset_id: id, circumstances: 'Second report' })), /SecurityOperationNotAllowed/);
      const investigated = await executeSecurityCommand(securityDb, actor(people.security2), await secInput('loss_investigate', { asset_id: id, findings: 'Synthetic: no lead', external_reference: null }));
      assert.ok(investigated.gate_event_id);
      assert.equal((await readSecurityAsset(securityDb, actor(people.security), id)).loss_state, 'investigated');
      // root feedback #1: bar place/lift is orthogonal to the loss blocker.
      const barred = await executeSecurityCommand(securityDb, actor(people.security), await secInput('bar_place', { asset_id: id, reason_code: reasonCode }));
      assert.equal(barred.bar_state_alias, 'barred');
      assert.ok((await readCustodyAsset(custodyDb, actor(), id)).blockers.includes('UnresolvedLossReportRequiresPhysicalRecovery'),
        'a bar alone does not touch the shared blocker list');
      await executeSecurityCommand(securityDb, actor(people.security), await secInput('bar_lift', { asset_id: id }));
      assert.ok((await readCustodyAsset(custodyDb, actor(), id)).blockers.includes('UnresolvedLossReportRequiresPhysicalRecovery'),
        'bar lift alone must not clear the unresolved-loss safety blocker');
      assert.ok((await listSecurityAssets(securityDb, actor(people.security), { view: 'loss_open', limit: 100 })).rows.some(row => row.asset_id === id));
      // Closing the investigation unrecovered is a live operation, but a decision
      // record, not a recovery: it must not clear the blocker either.
      const closed = await executeSecurityCommand(securityDb, actor(people.security2), await secInput('loss_close_unrecovered', { asset_id: id, findings: 'Synthetic: confirmed unrecoverable', external_reference: 'SYNTHETIC-POLICE-1' }));
      assert.ok(closed.gate_event_id);
      assert.equal((await readSecurityAsset(securityDb, actor(people.security), id)).loss_state, 'closed');
      assert.ok((await readCustodyAsset(custodyDb, actor(), id)).blockers.includes('UnresolvedLossReportRequiresPhysicalRecovery'),
        'closing the investigation is a decision, not a recovery — it must not clear the blocker');
      await assert.rejects(async () => executeSecurityCommand(securityDb, actor(people.security), await secInput('loss_close_unrecovered', { asset_id: id, findings: 'Second closure', external_reference: null })), /SecurityOperationNotAllowed/);
      // Physical recovery: the real edge (120 -> 190, human, action 20/Return,
      // evidence_ref carried) via custody-portal.ts, not a synthetic row.
      await custRun(id, 'loan_return', { location_id: site });
      assert.equal((await readSecurityAsset(securityDb, actor(people.security), id)).loss_state, 'none', 'physical recovery clears the loss state');
      assert.ok(!(await readCustodyAsset(custodyDb, actor(), id)).blockers.includes('UnresolvedLossReportRequiresPhysicalRecovery'));
      assert.ok(!(await listSecurityAssets(securityDb, actor(people.security), { view: 'loss_open', limit: 100 })).rows.some(row => row.asset_id === id));
    });
    // rigor: small — Astra review 2026-09-08: an admin-correction row landing at
    // 190 must not read as a recovery. Proves the negative directly against the
    // predicate's movement_kind/actor/action filter, on a second asset so it does
    // not interact with the positive case above.
    await check('an admin-correction movement to 0190 does not count as physical recovery of a loss', async () => {
      const id = await stock(false);
      await preparePool(id);
      await custRun(id, 'loan_issue', { borrower_person_id: people.it, loan_reason: 'Synthetic', basis_return_on: '2099-01-01' });
      await executeSecurityCommand(securityDb, actor(people.security), await secInput('loss_report', { asset_id: id, circumstances: 'Synthetic: not returned' }));
      await owner.query(`INSERT INTO movement(movement_id,asset_id,from_state_code,to_state_code,action_code,custodian_kind_code,
        custodian_person_id,custodian_location_id,actor_kind_code,actor_id,origin_system_code,movement_kind_code,event_at,attribute_delta)
        VALUES($1,$2,120,190,90,20,NULL,$3,10,$4,10,40,clock_timestamp(),'{"custody_operation":{"evidence_ref":"Synthetic"}}'::jsonb)`,
        [randomUUID(), id, site, people.it]);
      assert.equal((await readSecurityAsset(securityDb, actor(people.security), id)).loss_state, 'reported', 'an admin correction (kind 40/action 90) is not a physical recovery');
    });
  } else {
    results.push({ name: 'loss report/investigate/close/physical-recovery', pass: 'UNRUN', reason: 'NEEDS_LIVE_WIRE: loss_event_kind and/or bar_reason have no seed rows (M30); root owns assembling that migration' });
  }
  // rigor: small — Astra review: loan_issue is only allowed at 140 (loaner
  // pool); use preparePool so this exercises the real state_transition edge.
  if (loanerPolicyPublished) {
    await check('loan_issue binds the actual published loaner.maximum_days policy, never a hardcoded 14 (root feedback #6)', async () => {
      const id = await stock(false);
      await preparePool(id);
      const issued = await custRun(id, 'loan_issue', { borrower_person_id: people.it, loan_reason: 'Synthetic', basis_return_on: '2099-01-01' });
      assert.ok(issued.loaner_return_by, 'loan_issue must bind an actual published policy value, not 503');
      const movementRow = (await owner.query('SELECT attribute_delta FROM movement WHERE movement_id=$1', [issued.movement_id])).rows[0];
      assert.ok(movementRow.attribute_delta.policy_version_id, 'root feedback #6: the exact policy version must be retained on the decision');
    });
  } else {
    results.push({ name: 'loan_issue policy binding', pass: 'UNRUN', reason: 'NEEDS_LIVE_WIRE: loaner.maximum_days is not published in this rehearsal database; root publishes via policy-publication.ts before loan_issue can run at all' });
  }
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'security-console commands using actual itam_app PostgreSQL transactions', checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, passed: results.length, error: error instanceof Error ? error.message : String(error) }));
  throw error;
} finally { await owner.end(); await pool.end(); }
