// Disposable local PostgreSQL only; run before a policy rehearsal schedules future publications.
// Evidence for two bulk claims that were reasoned, never run: the 500-row PO intake ceiling against the
// shared lock table, and the contract_create duplicate-reference and in-file previous_period_id guards.
// No provider, Slack, email or network call. The supplied contract population is synthetic, not a decision.
// rigor: small — one rehearsal file of the r2 bulk-hardening slice, governed by the root .rigor.md.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp } from 'node:fs/promises';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { BULK_INTAKE_MAX_ROWS, createBulkProcurementIntakeOperation } from '../../dist/services/bulk-procurement-intake.js';
import { createBulkLicensingOperations } from '../../dist/services/bulk-licensing.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { approveBulkOverride } from '../../dist/services/bulk-approval.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { uploadJob, parseJob, validateJob, dryRunJob, confirmJob, executeJob } from '../../dist/services/bulk-runner.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required'); const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_bulk_hardening[a-z0-9_]*$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
// Locks this backend holds, read on the same transaction just before a bulk write. The dry_run stage stamp is written
// BEFORE the preview loop and the retained dry run AFTER it, so the pair brackets every preview; at the
// execute->result stamp every applied row's transaction-level locks are still held.
const locksAtStamp = {};
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work({ query: async (sql, params) => {
    const stamp = typeof sql !== 'string' ? null : /INSERT INTO bulk_job_stage\b/.test(sql) ? `${params[1]}:${params[3]}` : /INSERT INTO bulk_job_dry_run\b/.test(sql) ? `${params[1]}:dry_run_retained` : null;
    if (stamp) locksAtStamp[stamp] = (await tx.query(`SELECT count(*)::int AS total,
      (count(*) FILTER (WHERE NOT fastpath))::int AS shared_table,(count(*) FILTER (WHERE locktype='advisory'))::int AS advisory FROM pg_locks WHERE pid=pg_backend_pid()`)).rows[0];
    return tx.query(sql, params);
  } });
}) };
const suffix = randomUUID(), person = name => `r2-bulk-${name}-${suffix}`;
const it = person('it'), financeIt = person('finance-it'), FinanceLead = person('FinanceLead'), vendorOwner = person('vendor');
const site = randomUUID(), controlSite = randomUUID();
const INTAKE = 'Asset intake against a PO', VENDORS = 'Vendor and contract records';
// Production binds no population for vendor and contract records; this denominator only lets the guards under test run to execute.
const deps = { db: createBulkRunnerDb(app), validators: {}, dryRunComputers: {}, singleItemServices: {},
  operations: { ...createBulkLicensingOperations(async (_tx, scope) => ({ count: 10, members: [scope, 10] })), [INTAKE]: createBulkProcurementIntakeOperation() } };
const portal = createProcurementPortal(app), policy = createPolicyPublication(app), results = [], measured = {};
const documents = createDocumentPortal(app, { storageRoot: await mkdtemp(join(tmpdir(), 'itam-r2-bulk-hardening-files-')) });
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const fields = { cpu: 'Acceptance CPU', ram: '16 GB', disk: '512 GB', os: 'Acceptance OS', model: 'Acceptance model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
const tables = ['procurement_operation', 'procurement_receipt', 'procurement_provisional', 'procurement_contract_period', 'asset', 'movement', 'audit_event', 'intake_confirmation', 'intake_capture'];
let stage = 'setup', vendorId, vendorDocument;
async function check(name, work) { stage = name; const started = performance.now(); await work(); results.push({ name, result: 'PASS', seconds: Math.round((performance.now() - started) / 100) / 10 }); }
async function counts() { const r = {}; for (const t of tables) r[t] = Number((await owner.query(`SELECT count(*) AS n FROM itam.${t}`)).rows[0].n); return r; }
const delta = (before, after) => Object.fromEntries(tables.map(t => [t, after[t] - before[t]]));
const times = (d, n) => Object.fromEntries(tables.map(t => [t, d[t] * n]));
const command = (kind, rest) => ({ operation: kind, idempotency_key: randomUUID(), ...rest });
async function upload(type, entityType, entityId) {
  return (await documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: png,
    document_type_code: type, vendor_name: 'Synthetic supplier', invoice_number: null, invoice_date: null, vendor_gstin: null,
    financial: [10, 20, 30].includes(type) ? { total_paise: '9900000', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null } : null,
    tags: [{ entity_type_code: entityType, entity_id: entityId }] }, FinanceLead)).document_id;
}
// An approved order of `quantity` provisional units; the approver is never the receiving IT actor.
async function order(quantity, location) {
  const created = await portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: vendorDocument,
    demand_reason: 'Synthetic approved bulk intake demand', location_id: location, ordered_on: indiaToday(), currency: 'INR',
    lines: [{ request_id: null, sku_code: 1, asset_class_code: 10, quantity, unit_price_paise: '9900000', ownership_mode_code: 10, contract_period_id: null, return_by: null }] }), it);
  const o = { order_id: created.order_id, line_id: created.line_ids[0], location, approval: await upload(40, 60, created.order_id), receipt: await upload(60, 60, created.order_id) };
  await portal.execute(command('order_approve', { order_id: o.order_id, evidence_document_id: o.approval }), FinanceLead); return o;
}
const receive = o => command('receive', { order_id: o.order_id, line_id: o.line_id, serial_number: `R2B${randomUUID().replaceAll('-', '').toUpperCase()}`, captured_on: indiaToday(),
  observed_at: new Date().toISOString(), confirmed_fields: fields, document_id: o.receipt, location_id: o.location, physically_present: true });
const row = data => ({ natural_key_value: data.serial_number, data });
async function prepare(type, scope, column, rows, actor) {
  const job_id = `BJ-${randomUUID()}`;
  await uploadJob(deps, { job_id, file_digest: randomUUID(), operation_type: type, declared_scope: JSON.stringify(scope), natural_key_column: column, actor, idempotency_key: randomUUID() });
  await parseJob(deps, { job_id, column_mapping: { [column]: column }, natural_key_column: column, actor });
  await validateJob(deps, { job_id, rows, actor }); return job_id;
}
// The caller's denominator is forged on purpose: the server derives its own.
const preview = (job_id, rows, actor) => dryRunJob(deps, { job_id, rows, actor, addressed_scope_count: 999999, scope_as_at: new Date('2000-01-01') });
const confirm = (job_id, dry, actor) => confirmJob(deps, { job_id, dry_run_id: dry.dry_run_id, confirmer: actor, written_reason: 'Reviewed each synthetic row and its evidence' });
const stageOf = async job_id => (await owner.query('SELECT stage FROM bulk_job_stage_current WHERE job_id=$1', [job_id])).rows[0].stage;
try {
  await owner.connect();
  for (const id of [it, financeIt, FinanceLead, vendorOwner]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic bulk hardening',$2,'active','Bengaluru')`, [id, id === FinanceLead ? 'staff1@ops.example.org' : `${id}@example.invalid`]);
  // Contract commands need Finance (40) and a bulk job needs IT (10): one actor holds both, as the single-item screens already allow.
  for (const [id, role] of [[it, 10], [it, 70], [financeIt, 10], [financeIt, 40], [FinanceLead, 40], [vendorOwner, 90]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [id, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic bulk hardening SKU',false) ON CONFLICT(sku_code) DO NOTHING`);
  for (const id of [site, controlSite]) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [id, `Synthetic bulk hardening ${id}`, 'Bengaluru']);
  const vendor = await portal.execute(command('vendor_create', { legal_name: `Synthetic supplier ${suffix}`, trading_name: null, category: 'Hardware', contact: 'Test contact',
    escalation_contact: 'Test escalation', payment_terms: 'Synthetic terms', service_terms: 'Synthetic SLA', warranty_counterparty: true, owner_person_id: vendorOwner, reason: 'Synthetic onboarding' }), it);
  vendorId = vendor.vendor_id;
  await portal.execute(command('vendor_transition', { vendor_id: vendorId, expected_event_id: vendor.event_id, state_code: 1020, reason: 'Verified synthetic source' }), vendorOwner);
  vendorDocument = await upload(20, 40, vendorId);
  const head = (await policy.read(it)).head;
  await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null, effective_on: indiaToday(),
    changes: { 'bulk.failure_threshold_percent': 20 }, reason: 'Synthetic bulk hardening acceptance policy only' }, it);
  let single, big, full;

  await check('single-item control receipt defines the facts one unit writes', async () => {
    const control = await order(1, controlSite), before = await counts(); await portal.execute(receive(control), it); single = delta(before, await counts());
    assert.equal(single.procurement_receipt, 1); assert.equal(single.procurement_operation, 1); assert.ok(single.audit_event >= 1);
  });
  await check(`a ${BULK_INTAKE_MAX_ROWS}-row intake file applies in one job and its peak held locks stay inside the shared lock table`, async () => {
    assert.equal(BULK_INTAKE_MAX_ROWS, 500);
    big = await order(BULK_INTAKE_MAX_ROWS, site); full = Array.from({ length: BULK_INTAKE_MAX_ROWS }, () => row(receive(big)));
    const before = await counts(), id = await prepare(INTAKE, { order_id: big.order_id, location_id: site }, 'serial_number', full, it), dry = await preview(id, full, it);
    assert.equal(dry.n_updated, BULK_INTAKE_MAX_ROWS); assert.equal(dry.n_rejected, 0); assert.equal(dry.addressed_scope_count, BULK_INTAKE_MAX_ROWS); assert.deepEqual(await counts(), before);
    // The whole site population is above the published share, so the existing named approval opens it.
    await approveBulkOverride(deps, { job_id: id, dry_run_id: dry.dry_run_id, actor: FinanceLead, reason: 'Reviewed synthetic full-order delivery' });
    const approved = await counts(); await confirm(id, dry, it);
    const outcomes = await executeJob(deps, { job_id: id, rows: full, actor: it });
    assert.equal(outcomes.length, BULK_INTAKE_MAX_ROWS); assert.ok(outcomes.every(r => r.outcome === 'applied'));
    assert.deepEqual(delta(approved, await counts()), times(single, BULK_INTAKE_MAX_ROWS)); assert.equal(await stageOf(id), 'result');
    const setting = async name => Number((await owner.query(`SELECT current_setting('${name}') AS v`)).rows[0].v);
    // A lower bound: PostgreSQL also counts autovacuum, background-worker and WAL-sender backends, which this leaves out.
    const perTx = await setting('max_locks_per_transaction'), capacity = perTx * (await setting('max_connections') + await setting('max_prepared_transactions'));
    const before_previews = locksAtStamp[`${id}:dry_run`], preview_locks = locksAtStamp[`${id}:dry_run_retained`], execute_locks = locksAtStamp[`${id}:result`];
    // After all 500 previews the transaction holds no more advisory locks than before the first: each preview unwinds to its
    // savepoint, and the intake operation takes none outside it. Execute is the positive control for the probe: it keeps them all.
    assert.ok(before_previews && preview_locks, JSON.stringify(locksAtStamp));
    assert.ok(preview_locks.advisory <= before_previews.advisory, JSON.stringify({ before_previews, preview_locks }));
    assert.ok(execute_locks.advisory >= BULK_INTAKE_MAX_ROWS, JSON.stringify(execute_locks));
    assert.ok(execute_locks.shared_table < capacity, JSON.stringify({ execute_locks, capacity }));
    Object.assign(measured, { rows: BULK_INTAKE_MAX_ROWS, max_locks_per_transaction: perTx, shared_lock_table_capacity_lower_bound: capacity, locks_before_previews: before_previews, locks_after_previews: preview_locks, locks_at_execute_result_stamp: execute_locks,
      advisory_locks_per_applied_row: Math.round(execute_locks.advisory / BULK_INTAKE_MAX_ROWS * 100) / 100, share_of_lock_table_percent_at_most: Math.round(execute_locks.shared_table / capacity * 1000) / 10 });
  });
  await check(`a ${BULK_INTAKE_MAX_ROWS + 1}-row file is refused whole at validation and writes nothing`, async () => {
    // The 500 applied rows replay cheaply; the control above already validated exactly this file without the extra row.
    const over = [...full, row(receive(big))], before = await counts();
    await assert.rejects(() => prepare(INTAKE, { order_id: big.order_id, location_id: site }, 'serial_number', over, it), /An intake file holds at most 500 rows; split it into smaller jobs/);
    assert.deepEqual(await counts(), before);
  });

  const reference = `CTR-${suffix}`, scope = { operation: 'contract_create' };
  const contractDocument = await upload(50, 40, vendorId);
  const contract = rest => { const data = command('contract_create', { contract_id: null, previous_period_id: null, vendor_id: vendorId, document_id: contractDocument, reference,
    contract_type: 'Synthetic support contract', owner_person_id: vendorOwner, conditions: 'Synthetic conditions', starts_on: '2026-01-01', ends_on: '2026-12-31',
    notice_days: 30, value_paise: '1200000', auto_renew: false, currency: 'INR', ...rest }); return { natural_key_value: data.reference, data }; };
  let held;
  await check('a contract with an active vendor, a Finance-and-IT actor and a tagged contract document is created once under the human actor', async () => {
    const rows = [contract({})], before = await counts(), id = await prepare(VENDORS, scope, 'reference', rows, financeIt), dry = await preview(id, rows, financeIt);
    assert.equal(dry.n_created, 1); assert.equal(dry.addressed_scope_count, 10); assert.deepEqual(await counts(), before);
    await confirm(id, dry, financeIt); const result = await executeJob(deps, { job_id: id, rows, actor: financeIt });
    assert.equal(result[0].outcome, 'applied'); assert.equal(delta(before, await counts()).procurement_contract_period, 1);
    assert.deepEqual((await owner.query('SELECT actor_kind_code,actor_person_id FROM audit_event WHERE event_id=$1', [result[0].audit_row_id])).rows[0], { actor_kind_code: 10, actor_person_id: financeIt });
    held = (await owner.query('SELECT contract_id,period_id,actor_person_id FROM procurement_contract_period WHERE reference=$1', [reference])).rows;
    assert.equal(held.length, 1); assert.equal(held[0].actor_person_id, financeIt);
    // An IT actor without Finance authority is refused per row by the owning command, not by bulk.
    const denied = [contract({ reference: `${reference}-IT` })], deniedJob = await prepare(VENDORS, scope, 'reference', denied, it);
    assert.match((await preview(deniedJob, denied, it)).row_diff[0].reason, /ProcurementAccessRefused/);
  });
  await check('a reference held by a different contract is refused in any letter case and mints nothing', async () => {
    const before = await counts();
    for (const name of [reference, reference.toLowerCase()]) {
      const rows = [contract({ reference: name })], id = await prepare(VENDORS, scope, 'reference', rows, financeIt), dry = await preview(id, rows, financeIt);
      assert.equal(dry.n_created, 0); assert.equal(dry.n_rejected, 1); assert.equal(dry.blast_radius_count, 0); assert.match(dry.row_diff[0].reason, /A record with reference '.*' already exists/);
      await confirm(id, dry, financeIt); assert.equal((await executeJob(deps, { job_id: id, rows, actor: financeIt }))[0].outcome, 'skipped');
    }
    assert.deepEqual(await counts(), before);
  });
  await check('a renewal keeps its own contract reference; a second row claiming the same previous period is rejected in the file', async () => {
    const renewal = { contract_id: held[0].contract_id, previous_period_id: held[0].period_id, starts_on: '2027-01-01', ends_on: '2027-12-31' };
    const rows = [contract(renewal), contract({ ...renewal, reference: `${reference}-B` })], before = await counts();
    // Previewed alone the second row would pass: the first row's period is rolled back before it runs.
    const alone = [rows[1]], aloneJob = await prepare(VENDORS, scope, 'reference', alone, financeIt); assert.equal((await preview(aloneJob, alone, financeIt)).n_created, 1);
    const id = await prepare(VENDORS, scope, 'reference', rows, financeIt), dry = await preview(id, rows, financeIt);
    assert.deepEqual(dry.row_diff.map(r => r.outcome), ['created', 'rejected']); assert.equal(dry.row_diff[1].reason, 'Conflicts with an earlier row in this file'); assert.deepEqual(await counts(), before);
    await confirm(id, dry, financeIt);
    assert.deepEqual((await executeJob(deps, { job_id: id, rows, actor: financeIt })).map(r => r.outcome), ['applied', 'skipped']);
    assert.equal(delta(before, await counts()).procurement_contract_period, 1);
    assert.deepEqual((await owner.query('SELECT contract_id,previous_period_id FROM procurement_contract_period WHERE reference=$1 AND previous_period_id IS NOT NULL', [reference])).rows,
      [{ contract_id: held[0].contract_id, previous_period_id: held[0].period_id }]);
  });
  console.log(JSON.stringify({ result: 'PASS', scope: 'Bulk PO intake ceiling against the shared lock table; bulk contract duplicate-reference and previous-period guards; synthetic population; nothing sent',
    checks: results.length, measured, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ result: 'FAIL', stage, results, measured, locksAtStamp, error: error.message, stack: error.stack }, null, 2)); process.exitCode = 1; }
finally { await Promise.allSettled([pool.end(), owner.end()]); }
