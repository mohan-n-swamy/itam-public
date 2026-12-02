// Disposable local PostgreSQL only; run before a policy rehearsal schedules future publications.
// Bulk PO intake is the single-item first-receipt command, wider: same facts, same gates, same actor.
// rigor: small — one rehearsal file of the bulk-procurement slice, which the root .rigor.md
// (full Phase1 completion, 2026-09-19) governs; this folder's older note covers a different fix.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createBulkProcurementIntakeOperation } from '../../dist/services/bulk-procurement-intake.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { approveBulkOverride } from '../../dist/services/bulk-approval.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { uploadJob, parseJob, validateJob, dryRunJob, confirmJob, executeJob } from '../../dist/services/bulk-runner.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required'); const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_bulk_procurement[a-z0-9_]*$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app'); return work(tx);
}) };
const suffix = randomUUID(), person = name => `bulk-po-${name}-${suffix}`;
const it = person('it'), both = person('both'), FinanceLead = person('FinanceLead'), otherFinance = person('finance'), vendorOwner = person('vendor');
const site = randomUUID(), elsewhere = randomUUID();
const operation = 'Asset intake against a PO', domain = createBulkProcurementIntakeOperation();
const deps = { db: createBulkRunnerDb(app), operations: { [operation]: domain }, validators: {}, dryRunComputers: {}, singleItemServices: {} };
const portal = createProcurementPortal(app), policy = createPolicyPublication(app), results = [];
const documents = createDocumentPortal(app, { storageRoot: await mkdtemp(join(tmpdir(), 'itam-bulk-procurement-files-')) });
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const fields = { cpu: 'Acceptance CPU', ram: '16 GB', disk: '512 GB', os: 'Acceptance OS', model: 'Acceptance model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
const tables = ['procurement_operation', 'procurement_receipt', 'procurement_provisional', 'asset', 'movement', 'audit_event', 'intake_confirmation', 'intake_capture'];
let stage = 'setup', vendorId, vendorDocument;
async function check(name, work) { stage = name; await work(); results.push({ name, result: 'PASS' }); }
async function counts() { const r = {}; for (const t of tables) r[t] = Number((await owner.query(`SELECT count(*) AS n FROM itam.${t}`)).rows[0].n); return r; }
const delta = (before, after) => Object.fromEntries(tables.map(t => [t, after[t] - before[t]]));
const times = (d, n) => Object.fromEntries(tables.map(t => [t, d[t] * n]));
const command = (kind, rest) => ({ operation: kind, idempotency_key: randomUUID(), ...rest });
async function upload(type, entityType, entityId, actor = FinanceLead) {
  return (await documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: png,
    document_type_code: type, vendor_name: 'Synthetic supplier', invoice_number: null, invoice_date: null, vendor_gstin: null,
    financial: [10, 20, 30].includes(type) ? { total_paise: '9900000', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null } : null,
    tags: [{ entity_type_code: entityType, entity_id: entityId }] }, actor)).document_id;
}
// An approved order of `quantity` provisional units; the approver is never the receiving IT actor.
async function order(quantity, location = site, approver = FinanceLead) {
  const created = await portal.execute(command('order_create', { reference: `PO-${randomUUID()}`, vendor_id: vendorId, document_id: vendorDocument,
    demand_reason: 'Synthetic approved bulk intake demand', location_id: location, ordered_on: indiaToday(), currency: 'INR',
    lines: [{ request_id: null, sku_code: 1, asset_class_code: 10, quantity, unit_price_paise: '9900000', ownership_mode_code: 10, contract_period_id: null, return_by: null }] }), it);
  const o = { order_id: created.order_id, line_id: created.line_ids[0], location, approval: await upload(40, 60, created.order_id), receipt: await upload(60, 60, created.order_id) };
  await portal.execute(command('order_approve', { order_id: o.order_id, evidence_document_id: o.approval }), approver); return o;
}
const serial = () => `BPO${randomUUID().replaceAll('-', '').toUpperCase()}`;
const receive = (o, rest = {}) => command('receive', { order_id: o.order_id, line_id: o.line_id, serial_number: serial(), captured_on: indiaToday(),
  observed_at: new Date().toISOString(), confirmed_fields: fields, document_id: o.receipt, location_id: o.location, physically_present: true, ...rest });
const row = data => ({ natural_key_value: data.serial_number, data });
async function prepare(rows, o, actor = it) {
  const job_id = `BJ-${randomUUID()}`;
  await uploadJob(deps, { job_id, file_digest: randomUUID(), operation_type: operation, declared_scope: JSON.stringify({ order_id: o.order_id, location_id: o.location }),
    natural_key_column: 'serial_number', actor, idempotency_key: randomUUID() });
  await parseJob(deps, { job_id, column_mapping: { serial_number: 'serial_number' }, natural_key_column: 'serial_number', actor });
  await validateJob(deps, { job_id, rows, actor }); return job_id;
}
// The caller's denominator is forged on purpose: the server derives its own.
const preview = (job_id, rows, actor = it) => dryRunJob(deps, { job_id, rows, actor, addressed_scope_count: 999999, scope_as_at: new Date('2000-01-01') });
const confirm = (job_id, dry, actor = it) => confirmJob(deps, { job_id, dry_run_id: dry.dry_run_id, confirmer: actor, written_reason: 'Reviewed each synthetic received unit' });
const stageOf = async job_id => (await owner.query('SELECT stage FROM bulk_job_stage_current WHERE job_id=$1', [job_id])).rows[0].stage;
try {
  await owner.connect();
  for (const id of [it, both, FinanceLead, otherFinance, vendorOwner]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
    VALUES($1,$1,'Synthetic bulk intake',$2,'active','Bengaluru')`, [id, id === FinanceLead ? 'staff1@ops.example.org' : `${id}@example.invalid`]);
  for (const [id, role] of [[it, 10], [it, 70], [both, 10], [both, 40], [FinanceLead, 40], [otherFinance, 40], [vendorOwner, 90]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [id, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic bulk intake SKU',false) ON CONFLICT(sku_code) DO NOTHING`);
  for (const id of [site, elsewhere]) await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [id, `Synthetic bulk intake ${id}`, 'Bengaluru']);
  const vendor = await portal.execute(command('vendor_create', { legal_name: `Synthetic supplier ${suffix}`, trading_name: null, category: 'Hardware', contact: 'Test contact',
    escalation_contact: 'Test escalation', payment_terms: 'Synthetic terms', service_terms: 'Synthetic SLA', warranty_counterparty: true, owner_person_id: vendorOwner, reason: 'Synthetic onboarding' }), it);
  vendorId = vendor.vendor_id;
  await portal.execute(command('vendor_transition', { vendor_id: vendorId, expected_event_id: vendor.event_id, state_code: 1020, reason: 'Verified synthetic source' }), vendorOwner);
  vendorDocument = await upload(20, 40, vendorId);
  const a = await order(5), b = await order(5), foreign = await order(2, elsewhere);
  let single, applied;

  await check('single-item control receipt defines the facts one unit writes', async () => {
    const before = await counts(); await portal.execute(receive(foreign), it); single = delta(before, await counts());
    assert.equal(single.procurement_receipt, 1); assert.equal(single.asset, 0); assert.equal(single.procurement_operation, 1); assert.ok(single.movement >= 1); assert.ok(single.audit_event >= 1);
  });
  const first = [row(receive(a)), row(receive(a))], job = await prepare(first, a);
  await check('no published bar refuses the dry run; nothing is enforced from an invented constant', async () => {
    const before = await counts(); await assert.rejects(() => preview(job, first), /NEEDS_LIVE_WIRE N58/); assert.deepEqual(await counts(), before);
    const head = (await policy.read(it)).head;
    await policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: head?.version_id ?? null, effective_on: indiaToday(),
      changes: { 'bulk.failure_threshold_percent': 20 }, reason: 'Synthetic bulk intake acceptance policy only' }, it);
  });
  await check('write-free preview derives the site population across orders; exactly twenty percent applies as two single-item receipts', async () => {
    const before = await counts(), dry = await preview(job, first);
    assert.equal(dry.addressed_scope_count, 10); assert.equal(dry.n_updated, 2); assert.equal(dry.blast_radius_count, 2); assert.deepEqual(await counts(), before);
    assert.equal(dry.row_diff[0].after.bulk_policy.status, 'published'); assert.equal(dry.row_diff[1].before.received_quantity, 1);
    await confirm(job, dry); applied = await executeJob(deps, { job_id: job, rows: first, actor: it });
    assert.deepEqual(applied.map(r => r.outcome), ['applied', 'applied']); assert.deepEqual(delta(before, await counts()), times(single, 2));
    for (const [index, outcome] of applied.entries()) {
      const fact = (await owner.query(`SELECT e.actor_person_id,e.action_code,m.asset_id,s.state_code,s.custodian_location_id,x.serial_number,o.actor_person_id AS operator
        FROM audit_event e JOIN movement m ON m.movement_id=$2 JOIN asset_current_state s USING(asset_id) JOIN asset x USING(asset_id)
        JOIN procurement_operation o ON o.operation_id=$3 WHERE e.event_id=$1`, [outcome.audit_row_id, outcome.movement_row_id, first[index].data.idempotency_key])).rows[0];
      assert.equal(fact.actor_person_id, it); assert.equal(fact.operator, it); assert.equal(fact.action_code, 370); assert.equal(fact.state_code, 110);
      assert.equal(fact.custodian_location_id, site); assert.equal(fact.serial_number, first[index].natural_key_value);
    }
    assert.equal(await stageOf(job), 'result');
  });
  await check('job replay is identical; substituted content is refused; a re-uploaded file reports unchanged and writes nothing', async () => {
    const before = await counts(); assert.deepEqual(await executeJob(deps, { job_id: job, rows: first, actor: it }), applied);
    await assert.rejects(() => executeJob(deps, { job_id: job, rows: [first[0], row({ ...first[1].data, captured_on: '2020-01-01' })], actor: it }), /content digest/);
    const again = await prepare(first, a), dry = await preview(again, first); assert.equal(dry.n_unchanged, 2); assert.equal(dry.blast_radius_count, 0);
    await confirm(again, dry); assert.deepEqual((await executeJob(deps, { job_id: again, rows: first, actor: it })).map(r => r.outcome), ['skipped', 'skipped']);
    assert.deepEqual(await counts(), before);
  });
  await check('refused rows are reported per row and never abort the batch', async () => {
    const good = row(receive(a)), bad = [row(receive(foreign)), row({ ...receive(a), serial_number: first[0].natural_key_value }), row(receive(a, { physically_present: false })),
      row(receive(a, { document_id: a.approval })), row(receive(a, { observed_at: new Date(Date.now() + 3600000).toISOString() })), { natural_key_value: 'NOT-THE-SERIAL', data: receive(a) }];
    const rows = [good, ...bad], id = await prepare(rows, a), before = await counts(), dry = await preview(id, rows);
    assert.equal(dry.n_updated, 1); assert.equal(dry.n_rejected, 6); assert.equal(dry.addressed_scope_count, 8); assert.deepEqual(await counts(), before);
    const reasons = Object.fromEntries(dry.row_diff.map(r => [r.natural_key_value, r.reason]));
    assert.match(reasons[bad[0].natural_key_value], /declared order, site/); assert.match(reasons[bad[1].natural_key_value], /DuplicateSerialRefusedError/);
    assert.match(reasons[bad[3].natural_key_value], /ProcurementDocumentUnavailable/); assert.match(reasons[bad[4].natural_key_value], /ProcurementReceiptTimeRefused/);
    await confirm(id, dry); const outcomes = await executeJob(deps, { job_id: id, rows, actor: it });
    assert.equal(outcomes[0].outcome, 'applied'); assert.ok(outcomes.slice(1).every(r => r.outcome === 'skipped' && r.reason));
    assert.deepEqual(delta(before, await counts()), single); assert.equal(await stageOf(id), 'result');
  });
  await check('a file claiming more units than its line has left is refused at dry run, not halted at execute', async () => {
    const one = await order(1), rows = [row(receive(one)), row(receive(one))], id = await prepare(rows, one), before = await counts(), dry = await preview(id, rows);
    assert.equal(dry.addressed_scope_count, 8); assert.equal(dry.n_updated, 1); assert.match(dry.row_diff[1].reason, /claims more units/);
    await confirm(id, dry); assert.deepEqual((await executeJob(deps, { job_id: id, rows, actor: it })).map(r => r.outcome), ['applied', 'skipped']);
    assert.deepEqual(delta(before, await counts()), single); assert.equal(await stageOf(id), 'result');
  });
  await check('separation of duty and the IT-only job guard hold inside bulk', async () => {
    const own = await order(1, elsewhere, both), rows = [row(receive(own))];
    const allowed = await prepare(rows, own), control = await preview(allowed, rows); assert.equal(control.n_updated, 1);
    const before = await counts(), id = await prepare(rows, own, both), dry = await preview(id, rows, both);
    assert.equal(dry.n_rejected, 1); assert.match(dry.row_diff[0].reason, /ProcurementReceiptSeparationRefused/);
    await assert.rejects(() => prepare(rows, own, FinanceLead), /does not currently hold IT/); assert.deepEqual(await counts(), before);
  });
  await check('above twenty percent needs FinanceLead approval of the exact preview; a changed site population voids it', async () => {
    const rows = [row(receive(b)), row(receive(b))], id = await prepare(rows, b), dry = await preview(id, rows);
    assert.equal(dry.blast_radius_count, 2); assert.equal(dry.addressed_scope_count, 7);
    await assert.rejects(() => confirm(id, dry), /requires FinanceLead approval of this exact dry run/);
    for (const denied of [it, otherFinance]) await assert.rejects(() => approveBulkOverride(deps, { job_id: id, dry_run_id: dry.dry_run_id, actor: denied, reason: 'Synthetic review' }), /Only active FinanceLead/);
    const approval = await approveBulkOverride(deps, { job_id: id, dry_run_id: dry.dry_run_id, actor: FinanceLead, reason: 'Reviewed synthetic above-limit delivery' });
    assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1', [approval.audit_event_id])).rows[0].actor_person_id, FinanceLead);
    const before = await counts(); await confirm(id, dry);
    assert.deepEqual((await executeJob(deps, { job_id: id, rows, actor: it })).map(r => r.outcome), ['applied', 'applied']); assert.deepEqual(delta(before, await counts()), times(single, 2));
    const next = [row(receive(b)), row(receive(b))], stale = await prepare(next, b), old = await preview(stale, next); assert.equal(old.addressed_scope_count, 5);
    await approveBulkOverride(deps, { job_id: stale, dry_run_id: old.dry_run_id, actor: FinanceLead, reason: 'Synthetic first dry-run review' });
    await portal.execute(receive(a), it);
    await assert.rejects(() => confirm(stale, old), /scope changed; create a fresh dry run/);
    const fresh = await preview(stale, next); assert.equal(fresh.addressed_scope_count, 4);
    await assert.rejects(() => confirm(stale, fresh), /requires FinanceLead approval of this exact dry run/);
    await approveBulkOverride(deps, { job_id: stale, dry_run_id: fresh.dry_run_id, actor: FinanceLead, reason: 'Synthetic fresh dry-run review' });
    await confirm(stale, fresh); assert.deepEqual((await executeJob(deps, { job_id: stale, rows: next, actor: it })).map(r => r.outcome), ['applied', 'applied']);
  });
  await check('an audit failure during execute unwinds that unit at its savepoint; the halted job resumes', async () => {
    const wide = await order(6), rows = [row(receive(wide))], id = await prepare(rows, wide), dry = await preview(id, rows); assert.equal(dry.addressed_scope_count, 8);
    await confirm(id, dry); const before = await counts(); let receiptAudits = 0;
    // The first receipt audit of the call belongs to the unwound preview; the second is the real write.
    const broken = { ...deps, db: createBulkRunnerDb({ ...app, transaction: work => app.transaction(tx => work({ query: (sql, params) => {
      if (/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql) && params?.includes(370) && ++receiptAudits === 2) throw new Error('synthetic receipt audit failure');
      return tx.query(sql, params);
    } })) }) };
    const failed = await executeJob(broken, { job_id: id, rows, actor: it });
    assert.equal(failed[0].outcome, 'failed to write'); assert.match(failed[0].reason, /synthetic receipt audit failure/); assert.equal(receiptAudits, 2);
    assert.deepEqual(await counts(), before); assert.equal(await stageOf(id), 'halted');
    const resumed = await preview(id, rows); await confirm(id, resumed);
    assert.equal((await executeJob(deps, { job_id: id, rows, actor: it }))[0].outcome, 'applied'); assert.deepEqual(delta(before, await counts()), single);
  });
  await check('a row rejected at dry run that turns valid by execute is skipped without starving the confirmed units of its line', async () => {
    const two = await order(2), late = row(receive(two, { observed_at: new Date(Date.now() + 5000).toISOString() })), rows = [late, row(receive(two)), row(receive(two))];
    const id = await prepare(rows, two), dry = await preview(id, rows);
    assert.deepEqual(dry.row_diff.map(r => r.outcome), ['rejected', 'updated', 'updated']); assert.match(dry.row_diff[0].reason, /ProcurementReceiptTimeRefused/);
    await approveBulkOverride(deps, { job_id: id, dry_run_id: dry.dry_run_id, actor: FinanceLead, reason: 'Reviewed synthetic two-unit delivery' });
    await confirm(id, dry); await sleep(5100);
    // The first row now previews as a valid receipt; only the two confirmed rows may be written, and both fit the line.
    const before = await counts(), outcomes = await executeJob(deps, { job_id: id, rows, actor: it });
    assert.deepEqual(outcomes.map(r => r.outcome), ['skipped', 'applied', 'applied']); assert.match(outcomes[0].reason, /Confirmed row is not a pending update/);
    assert.deepEqual(delta(before, await counts()), times(single, 2)); assert.equal(await stageOf(id), 'result');
  });
  await check('a confirmed job refused at execute after the site population changed takes a fresh dry run, approval and confirm (M56)', async () => {
    const three = await order(3), rows = [row(receive(three)), row(receive(three))], id = await prepare(rows, three), dry = await preview(id, rows);
    assert.equal(dry.addressed_scope_count, 10); assert.equal(dry.blast_radius_count, 2);
    // Positive control: confirm runs the same bar check execute repeats, and it passes at exactly twenty percent.
    await confirm(id, dry); assert.equal(await stageOf(id), 'confirm');
    await portal.execute(receive(three), it);
    const before = await counts();
    await assert.rejects(() => executeJob(deps, { job_id: id, rows, actor: it }), /scope changed; create a fresh dry run/);
    assert.equal(await stageOf(id), 'confirm'); assert.deepEqual(await counts(), before);
    const fresh = await preview(id, rows); assert.equal(fresh.addressed_scope_count, 9); assert.equal(await stageOf(id), 'dry_run');
    // The old confirm accepts the old dry run only: the new move opens nothing by itself.
    await assert.rejects(() => executeJob(deps, { job_id: id, rows, actor: it }), /no confirm row accepts this job's latest retained dry run/);
    await assert.rejects(() => confirm(id, fresh), /requires FinanceLead approval of this exact dry run/);
    await approveBulkOverride(deps, { job_id: id, dry_run_id: fresh.dry_run_id, actor: FinanceLead, reason: 'Reviewed synthetic fresh dry run after the site changed' });
    const approved = await counts(); await confirm(id, fresh);
    assert.deepEqual((await executeJob(deps, { job_id: id, rows, actor: it })).map(r => r.outcome), ['applied', 'applied']);
    assert.deepEqual(delta(approved, await counts()), times(single, 2)); assert.equal(await stageOf(id), 'result');
    // Under the app role the trigger still refuses every other backward move.
    await assert.rejects(() => app.transaction(tx => tx.query(`INSERT INTO itam.bulk_job_stage(stage_id,job_id,from_stage,to_stage,actor,stamped_at,recorded_at)
      VALUES($1,$2,'result','dry_run',$3,clock_timestamp(),clock_timestamp())`, [randomUUID(), id, it])), /illegal bulk stage advancement/);
  });
  console.log(JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ result: 'FAIL', stage, error: error.message, stack: error.stack }, null, 2)); process.exitCode = 1; }
finally { await pool.end(); await owner.end(); }
