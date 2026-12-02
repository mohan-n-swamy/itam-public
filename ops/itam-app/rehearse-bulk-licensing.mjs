// Disposable local PostgreSQL only. Bulk seats, sponsored people, catalogue and vendor records
// through their owning commands under itam_app; no provider, Slack, email or network call.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute } from 'node:path';
import pg from 'pg';
import { createApp } from '../../dist/http/app.js';
import { createDbHandle } from '../../dist/db/pool.js';
import { createBulkRunnerDb } from '../../dist/db/adapters/satellite-adapters.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { approveBulkOverride } from '../../dist/services/bulk-approval.js';
import { createBulkLicensingOperations } from '../../dist/services/bulk-licensing.js';
import { createPolicyPublication } from '../../dist/services/policy-publication.js';
import { createSoftwareRequests } from '../../dist/services/software-request-binding.js';
import { decidePortalRequest } from '../../dist/services/request-workflow.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { uploadJob, parseJob, validateJob, dryRunJob, confirmJob, executeJob } from '../../dist/services/bulk-runner.js';
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url']); const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_bulk_licensing_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app'); return work(tx);
}) };
const suffix = randomUUID(), product = `product-${suffix}`;
const ids = Object.fromEntries(['it', 'manager', 'FinanceLead', 'outsider', 'holderA', 'holderB', 'holderC', 'holderD', 'holderE', 'holderF'].map(name => [name, `bulk-lic-${name}-${suffix}`]));
const SEATS = 'Seat assignment for a team', RECLAIM = 'Seat reclaim after a restructure', SPONSORED = 'Sponsored non-HR people',
  CATALOGUE = 'SKU and catalogue definitions', VENDORS = 'Vendor and contract records';
// Production wiring binds no population. The supplied reader below is a synthetic rehearsal denominator only:
// it proves the share, approval and replay machinery and is not a recorded business decision.
const production = { db: createBulkRunnerDb(app), operations: createBulkLicensingOperations(), validators: {}, dryRunComputers: {}, singleItemServices: {} };
let denominator = 10;
const supplied = { ...production, operations: createBulkLicensingOperations(async (_tx, scope) => ({ count: denominator, members: [scope, denominator] })) };
const policy = createPolicyPublication(app), software = createSoftwareRequests(app), requests = createRequestPortalDb(app), results = [];
let stage = 'setup';
async function check(name, work) { stage = name; await work(); results.push({ name, result: 'PASS' }); }
async function publish(changes) {
  const state = await policy.read(ids.it);
  return policy.execute({ operation: 'publish', idempotency_key: randomUUID(), expected_version_id: state.head?.version_id ?? null,
    effective_on: indiaToday(), changes, reason: 'Synthetic bulk licensing acceptance policy only' }, ids.it);
}
async function counts() { return (await owner.query(`SELECT (SELECT count(*)::int FROM licence_seat_event) AS events,
  (SELECT count(*)::int FROM licence_seat_current) AS seats, (SELECT count(*)::int FROM software_operation) AS operations,
  (SELECT count(*)::int FROM sponsored_person) AS sponsored, (SELECT count(*)::int FROM procurement_vendor_event) AS vendors,
  (SELECT count(*)::int FROM audit_event WHERE action_code<>520) AS audits`)).rows[0]; }
// The pool check reserves nothing, so a request routes to 250 whenever a seat is free at that moment and to 240 when none is.
async function approvedRequest(person, routed = 250) {
  let r = await software.submit({ idempotency_key: randomUUID(), software_product_id: product, request_reason: 'Synthetic licensed work need' }, person);
  r = await decidePortalRequest(requests, { request_id: r.request.request_id, person_id: ids.manager, expected_state_code: 220, action: 'approve', reason: 'Synthetic need approved' });
  r = await software.checkPool(r.request.request_id, ids.it); assert.equal(r.stamp.request_state_code, routed); return r.request.request_id;
}
const seatRow = (person, request_id, operation = 'manual_seat_entry') => ({ natural_key_value: person, data: { operation, idempotency_key: randomUUID(), product_id: product, person_id: person, request_id,
  ...(operation === 'manual_seat_entry' ? { vendor_seat_external_id: `console-${person}`, evidence_ref: 'Synthetic console evidence' } : {}) } });
const reclaimRow = person => ({ natural_key_value: person, data: { operation: 'reclaim_seat', idempotency_key: randomUUID(), product_id: product, person_id: person, evidence_ref: 'Synthetic console removal evidence' } });
async function prepare(deps, type, scope, column, rows, actor = ids.it) {
  const job_id = `BJ-${randomUUID()}`;
  await uploadJob(deps, { job_id, file_digest: randomUUID(), operation_type: type, declared_scope: JSON.stringify(scope), natural_key_column: column, actor, idempotency_key: randomUUID() });
  await parseJob(deps, { job_id, column_mapping: { [column]: column }, natural_key_column: column, actor });
  await validateJob(deps, { job_id, rows, actor }); return job_id;
}
const preview = (deps, job_id, rows) => dryRunJob(deps, { job_id, rows, actor: ids.it, addressed_scope_count: 999999, scope_as_at: new Date('2000-01-01') });
async function commit(deps, job_id, rows, dry) {
  await confirmJob(deps, { job_id, dry_run_id: dry.dry_run_id, confirmer: ids.it, written_reason: 'Reviewed each synthetic row and its evidence' });
  return executeJob(deps, { job_id, rows, actor: ids.it });
}
const auditActor = async id => (await owner.query('SELECT actor_kind_code,actor_person_id FROM audit_event WHERE event_id=$1', [id])).rows[0];
try {
  await owner.connect();
  for (const name of Object.keys(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city,manager_hrms_id,date_of_joining)
    VALUES($1,$2,$3,$4,'active','Bengaluru',$5,'2026-09-01')`, [ids[name], `dbx-${ids[name]}`, name,
    name === 'FinanceLead' ? 'staff1@ops.example.org' : `${name}-${suffix}@example.invalid`, name.startsWith('holder') ? `dbx-${ids.manager}` : null]);
  for (const [name, role] of [['it', 10], ['it', 70], ['FinanceLead', 40]]) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [ids[name], role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  let previous = null;
  for (const state of [1210, 1220, 1230, 1240]) { const event = randomUUID(); await owner.query(`INSERT INTO software_product_event(event_id,product_id,previous_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code,reason,actor_person_id,event_at,recorded_at)
    VALUES($1,$2,$3,'Synthetic bulk software','fixture-vendor','Synthetic vendor',$4,'work','Synthetic processing','Synthetic region','Synthetic approved review','none','Synthetic manual probe','manual',$5,$6,20,'Synthetic source fixture',$4,clock_timestamp(),clock_timestamp())`,
    [event, product, previous, ids.it, state, state === 1210 ? 10 : 20]); previous = event; }
  await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code)
    SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,security_review_outcome,admin_api_capability,deprovisioning_probe,sso_position,state_code,record_status_code,acquisition_lane_code FROM software_product_event WHERE event_id=$1`, [previous]);
  await owner.query('INSERT INTO licence_product_pool(product_id,acquisition_lane_code,seats_owned,computed_at) VALUES($1,20,3,clock_timestamp())', [product]);
  const requestA = await approvedRequest(ids.holderA), requestB = await approvedRequest(ids.holderB), requestC = await approvedRequest(ids.holderC);
  const requestD = await approvedRequest(ids.holderD), requestE = await approvedRequest(ids.holderE);
  const rowA = seatRow(ids.holderA, requestA), unapproved = seatRow(ids.holderD, randomUUID()), automated = seatRow(ids.holderB, requestB, 'assign_seat');
  const mixed = [rowA, unapproved, automated];

  await check('production wiring previews through the owning command, writes nothing, and cannot be confirmed without a population decision', async () => {
    const job = await prepare(production, SEATS, { product_id: product }, 'person_id', mixed), unpublished = await counts();
    await assert.rejects(() => preview(production, job, mixed), /NEEDS_LIVE_WIRE N58/);
    assert.deepEqual(await counts(), unpublished);
    // Publication writes its own audit row, so the no-write baseline is taken after it.
    await publish({ 'bulk.failure_threshold_percent': 20 });
    const before = await counts();
    const dry = await preview(production, job, mixed);
    assert.equal(dry.n_updated, 1); assert.equal(dry.n_rejected, 2); assert.equal(dry.addressed_scope_count, 0);
    const reasons = Object.fromEntries(dry.row_diff.map(row => [row.natural_key_value, row.reason]));
    assert.match(reasons[ids.holderD], /approved request/); assert.match(reasons[ids.holderB], /Automated seat assignment is unavailable/);
    assert.match(dry.row_diff.find(row => row.natural_key_value === ids.holderA).after.bulk_population, /NEEDS_DECISION/);
    await assert.rejects(() => confirmJob(production, { job_id: job, dry_run_id: dry.dry_run_id, confirmer: ids.it, written_reason: 'A reason is not a population decision' }), /NEEDS_DECISION.*Seat assignment for a team/);
    await assert.rejects(() => approveBulkOverride(production, { job_id: job, dry_run_id: dry.dry_run_id, actor: ids.FinanceLead, reason: 'Approval cannot supply a denominator' }), /NEEDS_DECISION.*Seat assignment for a team/);
    assert.deepEqual(await counts(), before);
  });

  await check('execution itself refuses the missing population decision even when a confirm row exists', async () => {
    denominator = 10;
    const job = await prepare(production, SEATS, { product_id: product }, 'person_id', [rowA]), dry = await preview(production, job, [rowA]), before = await counts();
    assert.equal(dry.n_updated, 1);
    // Positive control: the same retained dry run confirms once a population is supplied, so the refusal below is the execute-side guard.
    await confirmJob(supplied, { job_id: job, dry_run_id: dry.dry_run_id, confirmer: ids.it, written_reason: 'Synthetic confirm under the supplied population' });
    await assert.rejects(() => executeJob(production, { job_id: job, rows: [rowA], actor: ids.it }), /NEEDS_DECISION.*Seat assignment for a team/);
    assert.deepEqual(await counts(), before);
  });

  await check('at the published share an approved manual seat commits once under the human actor; refused rows never abort the batch', async () => {
    denominator = 5;
    const job = await prepare(supplied, SEATS, { product_id: product }, 'person_id', mixed), before = await counts(), dry = await preview(supplied, job, mixed);
    assert.equal(dry.blast_radius_count, 1); assert.equal(dry.addressed_scope_count, 5); assert.deepEqual(await counts(), before);
    await assert.rejects(() => approveBulkOverride(supplied, { job_id: job, dry_run_id: dry.dry_run_id, actor: ids.FinanceLead, reason: 'Not needed at the exact maximum' }), /only to a batch above/);
    const result = await commit(supplied, job, mixed, dry), byKey = Object.fromEntries(result.map(row => [row.natural_key_value, row]));
    assert.equal(byKey[ids.holderA].outcome, 'applied'); assert.equal(byKey[ids.holderD].outcome, 'skipped'); assert.equal(byKey[ids.holderB].outcome, 'skipped');
    assert.deepEqual(await auditActor(byKey[ids.holderA].audit_row_id), { actor_kind_code: 10, actor_person_id: ids.it });
    assert.deepEqual(await counts(), { ...before, events: before.events + 1, seats: before.seats + 1, operations: before.operations + 1, audits: before.audits + 1 });
    const seat = (await owner.query('SELECT vendor_seat_external_id FROM licence_seat_current WHERE product_id=$1 AND person_id=$2', [product, ids.holderA])).rows;
    assert.deepEqual(seat, [{ vendor_seat_external_id: `console-${ids.holderA}` }]);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM provider_assignment')).rows[0].n, 0);
    const committed = await counts();
    assert.deepEqual(await executeJob(supplied, { job_id: job, rows: mixed, actor: ids.it }), result);
    await assert.rejects(() => executeJob(supplied, { job_id: job, rows: [{ ...rowA, data: { ...rowA.data, evidence_ref: 'Changed retry' } }, unapproved, automated], actor: ids.it }), /content digest/);
    const again = await prepare(supplied, SEATS, { product_id: product }, 'person_id', [rowA]), replay = await preview(supplied, again, [rowA]);
    assert.equal(replay.n_unchanged, 1); assert.equal((await commit(supplied, again, [rowA], replay))[0].outcome, 'skipped');
    assert.deepEqual(await counts(), committed);
  });

  await check('above the published share only FinanceLead approval of the exact dry run opens execution', async () => {
    denominator = 5;
    const rows = [seatRow(ids.holderB, requestB), seatRow(ids.holderC, requestC)];
    const job = await prepare(supplied, SEATS, { product_id: product }, 'person_id', rows), dry = await preview(supplied, job, rows), before = await counts();
    assert.equal(dry.blast_radius_count, 2);
    const confirm = () => confirmJob(supplied, { job_id: job, dry_run_id: dry.dry_run_id, confirmer: ids.it, written_reason: 'Reviewed both synthetic seats' });
    await assert.rejects(confirm, /requires FinanceLead/);
    for (const denied of [ids.it, ids.outsider]) await assert.rejects(() => approveBulkOverride(supplied, { job_id: job, dry_run_id: dry.dry_run_id, actor: denied, reason: 'Synthetic review' }), /Only active FinanceLead/);
    await approveBulkOverride(supplied, { job_id: job, dry_run_id: dry.dry_run_id, actor: ids.FinanceLead, reason: 'Reviewed synthetic above-limit seats' });
    denominator = 6;
    await assert.rejects(confirm, /policy or scope changed/);
    denominator = 5; await confirm(); assert.deepEqual(await counts(), before);
    const result = await executeJob(supplied, { job_id: job, rows, actor: ids.it });
    assert.deepEqual(result.map(row => row.outcome), ['applied', 'applied']);
    assert.equal((await counts()).seats, before.seats + 2);
  });

  await check('an exhausted pool routes a new request to purchase and the seat command refuses an earlier executing request', async () => {
    assert.deepEqual((await owner.query('SELECT seats_owned,(SELECT count(*)::int FROM licence_seat_current c WHERE c.product_id=p.product_id) AS held FROM licence_product_pool p WHERE product_id=$1', [product])).rows, [{ seats_owned: 3, held: 3 }]);
    await approvedRequest(ids.holderF, 240);
    const row = seatRow(ids.holderD, requestD), job = await prepare(supplied, SEATS, { product_id: product }, 'person_id', [row]), before = await counts();
    const dry = await preview(supplied, job, [row]); assert.equal(dry.n_rejected, 1); assert.match(dry.row_diff[0].reason, /PoolEmpty/);
    const result = await commit(supplied, job, [row], dry);
    assert.equal(result[0].outcome, 'skipped'); assert.match(result[0].reason, /PoolEmpty/); assert.deepEqual(await counts(), before);
  });

  await check('reclaim keeps the people-feed, active-holder and provider-capability refusals and never calls a provider', async () => {
    denominator = 10;
    const row = reclaimRow(ids.holderA), job = await prepare(supplied, RECLAIM, { product_id: product }, 'person_id', [row]), unpublished = await counts();
    assert.match((await preview(supplied, job, [row])).row_diff[0].reason, /N17/);
    assert.deepEqual(await counts(), unpublished);
    // Publication writes its own audit row, so the no-write baseline is taken after it.
    await publish({ 'people_feed.maximum_snapshot_age_seconds': 86400 });
    const before = await counts();
    await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1", [ids.holderA]);
    assert.equal((await preview(supplied, job, [row])).n_updated, 1);
    await owner.query("UPDATE software_product_current SET admin_api_capability='microsoft_365' WHERE product_id=$1", [product]);
    // C71: an API product queues a durable reclaim; with the provider gate off nothing is queued and no provider is called.
    assert.match((await preview(supplied, job, [row])).row_diff[0].reason, /PROVIDER_DISPATCH_DISABLED|Provider dispatch is disabled/);
    await owner.query("UPDATE software_product_current SET admin_api_capability='none' WHERE product_id=$1", [product]);
    await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1', [ids.holderA]);
    assert.match((await preview(supplied, job, [row])).row_diff[0].reason, /ActiveHolderRefusedError/);
    const foreign = { ...reclaimRow(ids.holderB), data: { ...reclaimRow(ids.holderB).data, product_id: `other-${product}` } };
    const foreignJob = await prepare(supplied, RECLAIM, { product_id: product }, 'person_id', [foreign]);
    assert.match((await preview(supplied, foreignJob, [foreign])).row_diff[0].reason, /declared scope/);
    assert.deepEqual(await counts(), before);
    await owner.query("UPDATE people_employee SET date_of_exit='2020-01-01' WHERE person_id=$1", [ids.holderA]);
    const dry = await preview(supplied, job, [row]), result = await commit(supplied, job, [row], dry);
    assert.equal(result[0].outcome, 'applied'); assert.deepEqual(await auditActor(result[0].audit_row_id), { actor_kind_code: 10, actor_person_id: ids.it });
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM licence_seat_current WHERE product_id=$1 AND person_id=$2', [product, ids.holderA])).rows[0].n, 0);
    assert.deepEqual(await counts(), { ...before, events: before.events + 1, seats: before.seats - 1, operations: before.operations + 1, audits: before.audits + 1 });
  });

  await check('a batch larger than the free pool applies up to the pool and skips the excess with the pool refusal', async () => {
    denominator = 10;
    const free = (await owner.query('SELECT p.seats_owned-(SELECT count(*)::int FROM licence_seat_current c WHERE c.product_id=p.product_id) AS free FROM licence_product_pool p WHERE product_id=$1', [product])).rows[0].free;
    assert.equal(free, 1);
    const rows = [seatRow(ids.holderD, requestD), seatRow(ids.holderE, requestE)];
    const job = await prepare(supplied, SEATS, { product_id: product }, 'person_id', rows), before = await counts(), dry = await preview(supplied, job, rows);
    // Each row is previewed alone, and the retained diff says so; the pool is enforced by the owning command at execution.
    assert.equal(dry.n_updated, 2); assert.match(dry.row_diff[1].after.preview_basis, /enforced at execution/); assert.deepEqual(await counts(), before);
    const result = await commit(supplied, job, rows, dry);
    assert.deepEqual(result.map(row => row.outcome), ['applied', 'skipped']); assert.match(result[1].reason, /PoolEmpty/);
    assert.deepEqual(await counts(), { ...before, events: before.events + 1, seats: before.seats + 1, operations: before.operations + 1, audits: before.audits + 1 });
    assert.deepEqual((await owner.query('SELECT seats_owned,(SELECT count(*)::int FROM licence_seat_current c WHERE c.product_id=p.product_id) AS held FROM licence_product_pool p WHERE product_id=$1', [product])).rows, [{ seats_owned: 3, held: 3 }]);
  });

  await check('a sponsored cohort registers as created rows; an ineligible sponsor and a non-IT actor refuse', async () => {
    const register = (sponsor, name) => { const key = randomUUID(); return { natural_key_value: key, data: { operation: 'register', idempotency_key: key, observed_at: new Date().toISOString(),
      evidence_ref: 'Synthetic sponsor letter', full_name: name, sponsor_person_id: sponsor, end_date: '2027-03-31' } }; };
    const mailed = name => { const row = register(ids.manager, name); return { ...row, data: { ...row.data, company_email: `Shared-${suffix}@example.invalid` } }; };
    const rows = [register(ids.manager, 'Synthetic contractor'), register(`missing-${suffix}`, 'Synthetic unsponsored'), mailed('Synthetic mailbox holder'), mailed('Synthetic mailbox collision')];
    const job = await prepare(supplied, SPONSORED, { operation: 'register' }, 'idempotency_key', rows), before = await counts(), dry = await preview(supplied, job, rows);
    assert.equal(dry.n_created, 2); assert.equal(dry.n_rejected, 2); assert.match(dry.row_diff[1].reason, /SponsorNotEligible/);
    // Positive control is row 3: the same address is accepted once, so row 4 is refused for the collision alone.
    assert.equal(dry.row_diff[2].outcome, 'created'); assert.match(dry.row_diff[3].reason, /Conflicts with an earlier row in this file/); assert.deepEqual(await counts(), before);
    const result = await commit(supplied, job, rows, dry);
    assert.deepEqual(result.map(row => row.outcome), ['applied', 'skipped', 'applied', 'skipped']);
    assert.deepEqual(await auditActor(result[0].audit_row_id), { actor_kind_code: 10, actor_person_id: ids.it });
    assert.deepEqual(await counts(), { ...before, sponsored: before.sponsored + 2, audits: before.audits + 2 });
    assert.equal((await owner.query("SELECT count(*)::int AS n FROM sponsored_person WHERE full_name='Synthetic contractor' AND registered_by=$1", [ids.it])).rows[0].n, 1);
    await assert.rejects(() => validateJob(supplied, { job_id: job, rows, actor: ids.outsider }), /does not currently hold IT/);
  });

  await check('vendor records create through procurement; orders, foreign authority and hardware catalogue writes refuse', async () => {
    const key = randomUUID(), legal = `Synthetic bulk vendor ${suffix}`;
    const create = { natural_key_value: legal, data: { operation: 'vendor_create', idempotency_key: key, legal_name: legal, trading_name: null, category: 'Software',
      contact: 'Synthetic contact', escalation_contact: 'Synthetic escalation', payment_terms: 'Synthetic net 30', service_terms: 'Synthetic terms',
      warranty_counterparty: false, owner_person_id: ids.manager, reason: 'Synthetic vendor onboarding' } };
    const job = await prepare(supplied, VENDORS, { operation: 'vendor_create' }, 'legal_name', [create]), before = await counts(), dry = await preview(supplied, job, [create]);
    assert.equal(dry.n_created, 1); assert.deepEqual(await counts(), before);
    const result = await commit(supplied, job, [create], dry); assert.equal(result[0].outcome, 'applied');
    const vendor = (await owner.query('SELECT vendor_id,event_id,state_code,actor_person_id FROM procurement_vendor_event WHERE legal_name=$1', [legal])).rows;
    assert.equal(vendor.length, 1); assert.equal(vendor[0].state_code, 1010); assert.equal(vendor[0].actor_person_id, ids.it);
    // The same sheet re-exported under fresh keys, in any letter case, mints nothing; its own key replays as unchanged.
    const vendorsNow = await counts();
    for (const name of [legal, legal.toUpperCase()]) {
      const again = { natural_key_value: name, data: { ...create.data, idempotency_key: randomUUID(), legal_name: name } };
      const repeat = await prepare(supplied, VENDORS, { operation: 'vendor_create' }, 'legal_name', [again]), redo = await preview(supplied, repeat, [again]);
      assert.equal(redo.n_created, 0); assert.equal(redo.n_rejected, 1); assert.equal(redo.blast_radius_count, 0); assert.match(redo.row_diff[0].reason, /legal_name .* already exists/);
      assert.equal((await commit(supplied, repeat, [again], redo))[0].outcome, 'skipped');
    }
    const same = await prepare(supplied, VENDORS, { operation: 'vendor_create' }, 'legal_name', [create]);
    assert.equal((await preview(supplied, same, [create])).n_unchanged, 1);
    assert.deepEqual(await counts(), vendorsNow);
    const activate = { natural_key_value: vendor[0].vendor_id, data: { operation: 'vendor_transition', idempotency_key: randomUUID(), vendor_id: vendor[0].vendor_id,
      expected_event_id: vendor[0].event_id, state_code: 1020, reason: 'Synthetic activation without vendor authority' } };
    const transition = await prepare(supplied, VENDORS, { operation: 'vendor_transition' }, 'vendor_id', [activate]);
    assert.match((await preview(supplied, transition, [activate])).row_diff[0].reason, /ProcurementAccessRefused/);
    await assert.rejects(() => prepare(supplied, VENDORS, { operation: 'order_create' }, 'reference', [create]).then(id => preview(supplied, id, [create])), /does not carry operation 'order_create'/);
    const retire = { natural_key_value: '1', data: { operation: 'sku_retire', idempotency_key: randomUUID(), sku_code: 1, reason: 'Synthetic retirement' } };
    const catalogue = await prepare(supplied, CATALOGUE, { operation: 'sku_retire' }, 'sku_code', [retire]), after = await counts();
    assert.match((await preview(supplied, catalogue, [retire])).row_diff[0].reason, /CatalogHardwareWriteUnavailable/);
    assert.deepEqual(await counts(), after);
  });

  await check('composed HTTP serves the same stages and refuses confirmation with the named missing decision', async () => {
    const http = createApp(app, { resolvePerson: async token => { if (!Object.values(ids).includes(token)) throw Error('Synthetic unauthenticated'); return token; } });
    try {
      const row = reclaimRow(ids.holderB), job_id = `BJ-${randomUUID()}`, headers = { authorization: ids.it }, before = await counts();
      const post = (path, payload, as = headers) => http.inject({ method: 'POST', url: path, headers: as, payload });
      const upload = { job_id, file_digest: randomUUID(), operation_type: RECLAIM, declared_scope: JSON.stringify({ product_id: product }),
        natural_key_column: 'person_id', idempotency_key: randomUUID(), drive_class: null };
      // The same well-formed upload is refused without a session and accepted with one.
      assert.equal((await post('/api/bulk/jobs', upload, {})).statusCode, 401);
      assert.equal((await post('/api/bulk/jobs', upload)).statusCode, 201);
      assert.equal((await post(`/api/bulk/jobs/${job_id}/parse`, { column_mapping: { person_id: 'person_id' }, natural_key_column: 'person_id' })).statusCode, 200);
      assert.equal((await post(`/api/bulk/jobs/${job_id}/validate`, { rows: [{ natural_key_value: ids.holderB }] })).statusCode, 422);
      assert.equal((await post(`/api/bulk/jobs/${job_id}/validate`, { rows: [row] })).statusCode, 200);
      const dry = await post(`/api/bulk/jobs/${job_id}/dry-run`, { rows: [row], addressed_scope_count: 999999 });
      assert.equal(dry.statusCode, 200, dry.body); assert.equal(dry.json().addressed_scope_count, 0); assert.match(dry.json().row_diff[0].reason, /ActiveHolderRefusedError/);
      const confirm = await post(`/api/bulk/jobs/${job_id}/confirm`, { dry_run_id: dry.json().dry_run_id, written_reason: 'Synthetic confirmation attempt' });
      assert.equal(confirm.statusCode, 409); assert.match(confirm.json().message, /NEEDS_DECISION/);
      // This refusal is the unconfirmed stage; the execute-side population guard is proven at service level above.
      const execute = await post(`/api/bulk/jobs/${job_id}/execute`, { rows: [row] });
      assert.equal(execute.statusCode, 409); assert.match(execute.json().message, /no confirm row/);
      assert.deepEqual(await counts(), before);
    } finally { await http.close(); }
  });
  console.log(JSON.stringify({ result: 'PASS', scope: 'Bulk seats, sponsored people, catalogue and vendor records through owning commands; supplied population is synthetic; no provider calls', checks: results.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ result: 'FAIL', stage, results, error: error.message, code: error.code }, null, 2)); process.exitCode = 1; }
finally { await Promise.allSettled([pool.end(), owner.end()]); }
