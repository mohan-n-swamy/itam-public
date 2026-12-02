// Disposable PostgreSQL only: derived warranty verdicts and the paid-repair gate (C67/M59). Every coverage row here is synthetic.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createWarrantyRepairs } from '../../dist/services/warranty-repair.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createFulfilmentResolverDeps } from '../../dist/db/adapters/door-adapters.js';
import { createFinanceFactsTxAdapter } from '../../dist/db/adapters/money-adapters.js';
import { appendServiceEvent } from '../../dist/services/finance-facts.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0]?.url ?? args[0]?.host ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r2_warranty_repair_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const repairs = createWarrantyRepairs(db), storageRoot = await mkdtemp(join(tmpdir(), 'itam-warranty-proof-'));
const documents = createDocumentPortal(db, { storageRoot });
const key = randomUUID(), operator = `warranty-it-${key}`, finance = `warranty-finance-${key}`, employee = `warranty-employee-${key}`;
const asset = randomUUID(), bare = randomUUID(), lapsed = randomUUID(), location = randomUUID();
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM warranty_check) checks,(SELECT count(*)::int FROM warranty_check_receipt) receipts,
 (SELECT count(*)::int FROM repair_cost_record) costs,(SELECT count(*)::int FROM service_event) services,(SELECT count(*)::int FROM audit_event) audits,
 (SELECT count(*)::int FROM movement) movements,(SELECT count(*)::int FROM coverage) coverages,(SELECT count(*)::int FROM known_issue) known_issues`)).rows[0];
const serviceEvent = (assetId, type, extra = {}) => db.transaction(async q => (await appendServiceEvent(createFinanceFactsTxAdapter(q), { event_id: randomUUID(), asset_id: assetId,
 actor: { actor_kind: 'human', actor_id: operator }, event_type_code: type, event_at: new Date(), recorded_at: new Date(), vendor_name: 'Synthetic repair vendor', cost_paise: null,
 currency: 'INR', description: 'Synthetic repair sent', ticket_id: null, document_id: null, corrects_event_id: null, ...extra })).event_id);
const move = (assetId, from, to, person) => db.transaction(q => createMovementDb(q).applyMovement({ asset_id: assetId,
 from_state_code: from, to_state_code: to, action_code: from === null ? 140 : 10, custodian_kind_code: person ? 10 : 20, custodian_person_id: person,
 custodian_location_id: person ? null : location, actor_kind_code: 10, actor_id: operator, origin_system_code: 10, movement_kind_code: from === null ? 30 : 10, event_at: new Date(), attribute_delta: null }));
// Synthetic clock, written as the owner: this slice adds no coverage write path (C67 STOP). offset is days from today in India.
const coverage = async (assetId, offset) => (await owner.query(`INSERT INTO coverage(coverage_id,asset_id,coverage_type_code,provider_name,coverage_until,source_code,confirmed_by_person_id,recorded_at,valid_from)
 VALUES($1,$2,10,'Synthetic manufacturer',(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date+$3::int,10,$4,clock_timestamp(),clock_timestamp()) RETURNING coverage_id`, [randomUUID(), assetId, offset, operator])).rows[0].coverage_id;
const rung1 = () => db.transaction(q => createFulfilmentResolverDeps(q).getCurrentAssetCoverage(employee));
const repairHistory = () => db.transaction(q => createFulfilmentResolverDeps(q).getRepairHistory(employee));
const upload = (assetId, type = 60) => documents.upload({ idempotency_key: randomUUID(), file_name: 'proof.png', content_type: 'image/png',
 content_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=', document_type_code: type,
 vendor_name: 'Synthetic repair vendor', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, tags: [{ entity_type_code: 10, entity_id: assetId }] }, operator);
try {
 await owner.connect();
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=59')).rows[0].n, 1, 'Real ordered migrations through M59 required');
 for (const id of [operator, finance, employee]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10),($2,40)', [operator, finance]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, `Warranty ${key}`, 'Bengaluru']);
 for (const [id, tag] of [[asset, 'A'], [bare, 'B'], [lapsed, 'C']]) await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
  VALUES($1,$2,10,true,false,false)`, [id, `WARRANTY${tag}${key.replaceAll('-', '').toUpperCase()}`]);
 await move(asset, null, 110, null); await move(asset, 110, 120, employee); await move(bare, null, 110, null); await move(lapsed, null, 110, null);
 const repair = await serviceEvent(asset, 20, { event_at: new Date(Date.now() - 60000) }), bareRepair = await serviceEvent(bare, 20, { event_at: new Date(Date.now() - 30000) });
 // Oldest of the three repairs, so the pagination pages below are unchanged. Its one clock expired yesterday.
 const lapsedRepair = await serviceEvent(lapsed, 20, { event_at: new Date(Date.now() - 90000) }), lapsedClock = await coverage(lapsed, -1);
 const original = await counts();
 const proof = await upload(asset), bareProof = await upload(bare), lapsedProof = await upload(lapsed), approval = await upload(asset, 40);
 const cost = (paise, extra = {}) => ({ idempotency_key: randomUUID(), vendor_name: 'Synthetic repair vendor', cost_paise: paise, evidence_document_id: proof.document_id, ...extra });
 const verdict = (extra = {}) => ({ idempotency_key: randomUUID(), asset_id: asset, repair_event_id: repair, override_reason: null, ...extra });
 // A direct repair_cost_record INSERT under itam_app's bare grant, borrowing a real 671 audit event.
 const record = (checkId, paise, eventId, extra = {}) => q => q.query(`INSERT INTO itam.repair_cost_record(record_id,idempotency_key,asset_id,repair_event_id,check_id,vendor_name,cost_paise,currency,
  evidence_document_id,evidence_sha256,actor_person_id,request_payload,service_event_id,audit_event_id,recorded_at)
  VALUES($1,$2,$3,$4,$5,'Synthetic repair vendor',$6,'INR',$7,$8,$9,'{}',$10,$11,clock_timestamp())`, [randomUUID(), randomUUID(), extra.asset ?? asset, extra.repair ?? repair, checkId, paise,
  (extra.proof ?? proof).document_id, extra.sha ?? (extra.proof ?? proof).blob.sha256, operator, eventId, paid.audit_event_id]);
 await check('outbound instrument counts and refuses every HTTP client entry point', async () => {
  await assert.rejects(fetch('https://warranty.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => https.request('https://warranty.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => http.get('http://warranty.example.invalid/'), /OutboundCallRefused/);
  assert.equal(outbound.length, 3); outbound.length = 0;
 });
 await check('no check performed is a refusal, never a default not-covered', async () => {
  const before = await counts(), detail = await repairs.read(repair, operator);
  assert.equal(detail.repair_event_id, repair, 'positive control: the repair is readable by IT'); assert.equal(detail.derived_verdict_code, 5930);
  assert.deepEqual([detail.checks, detail.costs, detail.coverage_today], [[], [], []]);
  await assert.rejects(repairs.recordCost(repair, cost(125000), operator), /NoWarrantyCheckPerformed/);
  assert.deepEqual(await rung1(), { asset_id: asset, in_coverage_today: false, fault_covered: 'unknown' });
  assert.deepEqual(await counts(), before);
 });
 let unknown;
 await check('no coverage row derives Unknown5930; concurrent same attempt is one check, receipt and audit; unknown blocks the cost', async () => {
  const before = await counts(), command = verdict();
  const [a, b] = await Promise.all([repairs.recordCheck(command, operator), repairs.recordCheck(command, operator)]);
  assert.deepEqual(a, b); unknown = a;
  assert.equal(a.verdict_code, 5930); assert.deepEqual(a.coverage_in_force_codes, []); assert.equal(a.actor_person_id, operator); assert.equal(a.override_actor_person_id, null);
  const after = await counts(); assert.deepEqual(after, { ...before, checks: before.checks + 1, receipts: before.receipts + 1, audits: before.audits + 1 });
  assert.deepEqual((await owner.query('SELECT actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code FROM audit_event WHERE event_id=$1', [a.audit_event_id])).rows[0],
   { actor_kind_code: 10, actor_person_id: operator, service_identity_code: null, action_code: 670, entity_type_code: 670 });
  await assert.rejects(repairs.recordCheck({ ...command, override_reason: 'Changed retry' }, operator), /RepairIdempotencyConflict/);
  await assert.rejects(repairs.recordCost(repair, cost(125000), operator), /WarrantyVerdictUnknown/);
  await assert.rejects(repairs.recordCost(repair, cost(0), operator), /WarrantyVerdictUnknown/);
  assert.deepEqual(await counts(), after);
 });
 let expired, paid;
 await check('an expired clock derives Not covered5920; the costed event, record and audit commit once and rung 3 reads the cost', async () => {
  expired = await coverage(asset, -1);
  await assert.rejects(repairs.recordCheck(verdict({ override_reason: 'Not needed' }), operator), /WarrantyOverrideNotApplicable/);
  const made = await repairs.recordCheck(verdict(), operator); assert.equal(made.verdict_code, 5920); assert.deepEqual(made.coverage_in_force_codes, []);
  assert.ok(made.checked_at > unknown.checked_at, 'each check on an asset is strictly later at millisecond grain');
  assert.deepEqual(await rung1(), { asset_id: asset, in_coverage_today: false, fault_covered: false });
  const before = await counts(), command = cost(125000);
  const [a, b] = await Promise.all([repairs.recordCost(repair, command, operator), repairs.recordCost(repair, command, operator)]);
  assert.deepEqual(a, b); assert.equal(a.costs.length, 1); paid = a.costs[0];
  assert.deepEqual([paid.cost_paise, paid.currency, paid.check_id, paid.evidence_sha256, paid.actor_person_id], [125000, 'INR', made.check_id, proof.blob.sha256, operator]);
  assert.deepEqual(await counts(), { ...before, costs: before.costs + 1, services: before.services + 1, audits: before.audits + 1 });
  const event = (await owner.query('SELECT event_type_code,asset_id,actor_id,vendor_name,cost_paise,currency,document_id FROM service_event WHERE event_id=$1', [paid.service_event_id])).rows[0];
  assert.deepEqual(event, { event_type_code: 670, asset_id: asset, actor_id: operator, vendor_name: 'Synthetic repair vendor', cost_paise: 125000, currency: 'INR', document_id: proof.document_id });
  assert.equal((await repairHistory()).repair_cost_paise, 125000n);
  await serviceEvent(asset, 30, { description: 'Synthetic repair received' });
  assert.equal((await repairHistory()).repair_cost_paise, 125000n, 'a later Repair received30 with no cost must not mask the gated cost');
  await assert.rejects(repairs.recordCost(repair, { ...command, cost_paise: 1 }, operator), /RepairIdempotencyConflict/);
  await assert.rejects(repairs.recordCost(bareRepair, command, operator), /RepairIdempotencyConflict/);
 });
 await check('evidence must be a stored Invoice10 or Receipt proof60 tagged to this asset', async () => {
  const before = await counts();
  assert.equal((await repairs.recordCost(repair, cost(0), operator)).costs.length, 2, 'positive control: this asset\'s own receipt proof is accepted');
  await assert.rejects(repairs.recordCost(repair, cost(100, { evidence_document_id: bareProof.document_id }), operator), /RepairCostEvidenceRequired/);
  await assert.rejects(repairs.recordCost(repair, cost(100, { evidence_document_id: approval.document_id }), operator), /RepairCostEvidenceRequired/);
  await assert.rejects(repairs.recordCost(repair, cost(100, { evidence_document_id: randomUUID() }), operator), /RepairCostEvidenceRequired/);
  assert.deepEqual(await counts(), { ...before, costs: before.costs + 1, services: before.services + 1, audits: before.audits + 1 });
  assert.equal((await repairHistory()).repair_cost_paise, 125000n, 'rung 3 sums the repair: a newest zero-paise row never stands in for the whole cost');
 });
 let covered, overridden;
 await check('a clock in force derives Covered5910: a free repair records, a paid one needs a named human override', async () => {
  await owner.query('SELECT coverage_close($1)', [expired]); await coverage(asset, 30);
  covered = await repairs.recordCheck(verdict(), operator); assert.equal(covered.verdict_code, 5910); assert.deepEqual(covered.coverage_in_force_codes, [10]);
  assert.deepEqual(await rung1(), { asset_id: asset, in_coverage_today: true, fault_covered: true });
  const detail = await repairs.read(repair, finance); assert.equal(detail.derived_verdict_code, 5910);
  assert.deepEqual(detail.coverage_today.map(row => row.in_force), [true], 'the closed expired clock is no longer a current belief');
  assert.equal((await repairs.recordCost(repair, cost(0), operator)).costs.length, 3, 'positive control: a covered repair the vendor did free is recorded');
  const before = await counts();
  await assert.rejects(repairs.recordCost(repair, cost(1), operator), /CoveredRepairNeedsOverride/);
  assert.deepEqual(await counts(), before);
  overridden = await repairs.recordCheck(verdict({ override_reason: 'Vendor declined the claim: liquid damage, see receipt proof' }), operator);
  assert.deepEqual([overridden.verdict_code, overridden.override_actor_person_id], [5910, operator]);
  assert.equal((await repairs.recordCost(repair, cost(990000), operator)).costs.length, 4);
  assert.equal((await repairHistory()).repair_cost_paise, 1115000n, 'rung 3 compares every cost row of the repair, not the newest one');
  assert.deepEqual(await rung1(), { asset_id: asset, in_coverage_today: true, fault_covered: 'unknown' }, 'a human override is not a covered-fault fact');
 });
 await check('an unknown verdict is answered only by a named human override, on the check row itself', async () => {
  const command = { idempotency_key: randomUUID(), asset_id: bare, repair_event_id: bareRepair, override_reason: null };
  assert.equal((await repairs.recordCheck(command, operator)).verdict_code, 5930);
  await assert.rejects(repairs.recordCost(bareRepair, cost(5000, { evidence_document_id: bareProof.document_id }), operator), /WarrantyVerdictUnknown/);
  const human = await repairs.recordCheck({ ...command, idempotency_key: randomUUID(), override_reason: 'No purchase or coverage document exists for this unit' }, operator);
  assert.deepEqual([human.verdict_code, human.override_actor_person_id], [5930, operator]);
  assert.equal((await repairs.recordCost(bareRepair, cost(5000, { evidence_document_id: bareProof.document_id }), operator)).costs.length, 1);
  // A check that names no repair, or another asset's repair, authorises nothing.
  assert.equal((await repairs.recordCheck({ idempotency_key: randomUUID(), asset_id: bare }, operator)).repair_event_id, null);
  await assert.rejects(repairs.recordCheck({ ...command, idempotency_key: randomUUID(), repair_event_id: repair }, operator), /RepairEventUnavailable/);
 });
 await check('IT writes, Finance reads, everyone else is refused; pagination is stable', async () => {
  const before = await counts();
  assert.equal((await repairs.read(repair, finance)).costs.length, 4, 'positive control: Finance role 40 reads');
  await assert.rejects(repairs.recordCheck(verdict(), finance), /RepairOperatorRequired/);
  await assert.rejects(repairs.recordCost(repair, cost(0), finance), /RepairOperatorRequired/);
  await assert.rejects(repairs.read(repair, employee), /RepairOperatorRequired/);
  await assert.rejects(repairs.list(employee), /RepairOperatorRequired/);
  await assert.rejects(repairs.read(randomUUID(), operator), /RepairEventUnavailable/);
  const first = await repairs.list(finance, { limit: 1 }), second = await repairs.list(finance, { limit: 1, before: first.next_before });
  assert.deepEqual([first.repairs[0].repair_event_id, second.repairs[0].repair_event_id], [bareRepair, repair], 'newest repair first, then the cursor page');
  const row = second.repairs[0]; assert.match(row.event_at, /^\d{4}-\d{2}-\d{2}T.*Z$/);
  assert.deepEqual([row.latest_verdict_code, row.latest_overridden, row.cost_count, row.cost_total_paise], [5910, true, 4, 1115000]);
  await assert.rejects(repairs.list(finance, { before: randomUUID() }), /InvalidRepairCursor/);
  assert.deepEqual(await counts(), before);
 });
 await check('audit failure rolls back the check and the cost atomically', async () => {
  const before = await counts();
  await owner.query(`CREATE FUNCTION itam.warranty_test_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN
   IF NEW.action_code IN (670,671) THEN RAISE EXCEPTION 'SyntheticAuditFailure'; END IF; RETURN NEW; END$$;
   CREATE TRIGGER warranty_test_audit_fail BEFORE INSERT ON itam.audit_event FOR EACH ROW EXECUTE FUNCTION itam.warranty_test_audit_fail()`);
  try {
   await assert.rejects(repairs.recordCheck(verdict(), operator), /SyntheticAuditFailure/);
   await assert.rejects(repairs.recordCost(repair, cost(1), operator), /SyntheticAuditFailure/);
  } finally { await owner.query('DROP TRIGGER warranty_test_audit_fail ON itam.audit_event; DROP FUNCTION itam.warranty_test_audit_fail()'); }
  assert.deepEqual(await counts(), before);
 });
 await check('database refuses forged costs, events, checks and receipts under itam_app', async () => {
  const lapsedCheck = await repairs.recordCheck(verdict({ asset_id: lapsed, repair_event_id: lapsedRepair }), operator);
  assert.equal(lapsedCheck.verdict_code, 5920, 'positive control: a derived, receipted check commits under itam_app');
  const before = await counts();
  await serviceEvent(asset, 10, { description: 'Positive control: itam_app may append an ordinary service event' });
  // A cost on Repair sent20 / Repair received30 would reach service history ungated; the null-cost type 30 above is the positive control.
  for (const type of [20, 30]) await assert.rejects(serviceEvent(asset, type, { cost_paise: 990000n }), /RepairCostProofRequired/);
  const forgedEvent = extra => serviceEvent(asset, 670, { cost_paise: 990000n, document_id: proof.document_id, ...extra });
  await assert.rejects(forgedEvent(), /RepairCostProofRequired/);
  // The latest check passes the gate; the row still cannot commit without its own type-670 event.
  await assert.rejects(db.transaction(record(overridden.check_id, 1, randomUUID())), /repair_cost_record_service_event_id_fkey|RepairCostEventBindingRequired/);
  await assert.rejects(db.transaction(record(overridden.check_id, 1, paid.service_event_id)), /repair_cost_record_service_event_id_key/);
  await assert.rejects(db.transaction(record(covered.check_id, 1, randomUUID())), /WarrantyCheckSuperseded/);
  await assert.rejects(db.transaction(record(overridden.check_id, 1, randomUUID(), { sha: '0'.repeat(64) })), /RepairCostEvidenceRequired/);
  await assert.rejects(db.transaction(record(overridden.check_id, 1, randomUUID(), { repair: bareRepair })), /RepairEventRequired/);
  // A proved record whose event states a different cost: the event proof refuses it.
  const eventId = randomUUID();
  await assert.rejects(db.transaction(async q => { await record(overridden.check_id, 1, eventId)(q);
   await appendServiceEvent(createFinanceFactsTxAdapter(q), { event_id: eventId, asset_id: asset, actor: { actor_kind: 'human', actor_id: operator }, event_type_code: 670, event_at: new Date(),
    recorded_at: new Date(), vendor_name: 'Synthetic repair vendor', cost_paise: 2n, currency: 'INR', description: 'Forged', ticket_id: null, document_id: proof.document_id, corrects_event_id: null }); }), /RepairCostProofRequired/);
  // Forged checks are dated an hour ahead so each would be the latest check for its repair if it committed.
  const forgedInsert = (q, code, overrideActor, extra = {}) => q.query(`INSERT INTO itam.warranty_check(check_id,asset_id,checked_at,checked_for_event_id,verdict_code,actor_id,override_reason,override_actor_id)
   VALUES($1,$2,clock_timestamp()+interval '1 hour',$3,$4,$5,$6,$7)`, [extra.id ?? randomUUID(), extra.asset ?? asset, extra.repair ?? repair, code, extra.actor ?? operator, overrideActor && 'Forged', overrideActor]);
  const forgedCheck = (...args) => db.transaction(q => forgedInsert(q, ...args));
  await assert.rejects(forgedCheck(20, null), /warranty_check_verdict_known/);
  await assert.rejects(forgedCheck(5910, 'itam-engine-service'), /warranty_check_override_person/);
  await assert.rejects(forgedCheck(5910, null, { actor: 'itam-engine-service' }), /warranty_check_actor_person/);
  await assert.rejects(forgedCheck(5920, operator, { asset: lapsed, repair: lapsedRepair }), /warranty_check_override_applies/);
  // The clocks derive Covered5910 for this asset: a well-formed typed Not covered or Unknown is refused, whoever inserts it.
  assert.equal((await repairs.read(repair, operator)).derived_verdict_code, 5910);
  await assert.rejects(forgedCheck(5920, null), /WarrantyVerdictNotDerived/);
  await assert.rejects(forgedCheck(5930, operator), /WarrantyVerdictNotDerived/);
  // A truthful check with no receipt and no audit event cannot commit, and cannot authorise a cost inside its own transaction.
  await assert.rejects(forgedCheck(5910, null), /WarrantyCheckReceiptRequired/);
  await assert.rejects(db.transaction(async q => { const id = randomUUID(); await forgedInsert(q, 5910, operator, { id }); await record(id, 990000, randomUUID())(q); }), /WarrantyCheckReceiptRequired/);
  await assert.rejects(db.transaction(q => q.query(`INSERT INTO itam.warranty_check_receipt(check_id,idempotency_key,actor_person_id,request_payload,audit_event_id,recorded_at)
   VALUES($1,$2,$3,'{}',$4,clock_timestamp())`, [covered.check_id, randomUUID(), finance, paid.audit_event_id])), /WarrantyCheckReceiptBindingRequired/);
  // The right human with a borrowed audit event (a 671 cost audit) is still not this check's receipt.
  await assert.rejects(db.transaction(async q => { const id = randomUUID(); await forgedInsert(q, 5910, null, { id });
   await q.query(`INSERT INTO itam.warranty_check_receipt(check_id,idempotency_key,actor_person_id,request_payload,audit_event_id,recorded_at)
    VALUES($1,$2,$3,'{}',$4,clock_timestamp())`, [id, randomUUID(), operator, paid.audit_event_id]); }), /WarrantyCheckReceiptBindingRequired/);
  const after = await counts(); assert.deepEqual({ ...after, services: after.services - 1 }, before, 'only the positive-control inspection event was written');
 });
 await check('a check the clocks no longer derive authorises nothing until a new check is recorded', async () => {
  const lapsedCost = paise => cost(paise, { evidence_document_id: lapsedProof.document_id });
  const lapsedCheck = (await repairs.read(lapsedRepair, operator)).checks[0]; assert.equal(lapsedCheck.verdict_code, 5920);
  assert.equal((await repairs.recordCost(lapsedRepair, lapsedCost(100), operator)).costs.length, 1, 'positive control: Not covered and still not covered is payable');
  // IT then records an in-force clock. The day-1 Not covered check must not pay a repair the vendor now owes free.
  await owner.query('SELECT coverage_close($1)', [lapsedClock]); const found = await coverage(lapsed, 30);
  const before = await counts();
  await assert.rejects(repairs.recordCost(lapsedRepair, lapsedCost(500000), operator), /WarrantyCheckStale/);
  await assert.rejects(db.transaction(record(lapsedCheck.check_id, 500000, randomUUID(), { asset: lapsed, repair: lapsedRepair, proof: lapsedProof })), /WarrantyCheckStale/);
  // The reverse: an Unknown check answered by an override stops authorising once a clock is found.
  await coverage(bare, 30);
  await assert.rejects(repairs.recordCost(bareRepair, cost(5000, { evidence_document_id: bareProof.document_id }), operator), /WarrantyCheckStale/);
  assert.deepEqual(await counts(), { ...before, coverages: before.coverages + 1 });
  assert.equal((await repairs.recordCheck(verdict({ asset_id: lapsed, repair_event_id: lapsedRepair }), operator)).verdict_code, 5910);
  await assert.rejects(repairs.recordCost(lapsedRepair, lapsedCost(500000), operator), /CoveredRepairNeedsOverride/);
  // A Covered check whose clock has since closed asks for a new check, not for an override of a verdict that no longer holds.
  await owner.query('SELECT coverage_close($1)', [found]);
  await assert.rejects(repairs.recordCost(lapsedRepair, lapsedCost(500000), operator), /WarrantyCheckStale/);
 });
 await check('checks, receipts and cost records refuse UPDATE DELETE and TRUNCATE even as owner', async () => {
  for (const table of ['warranty_check', 'warranty_check_receipt', 'repair_cost_record']) {
   assert.ok((await owner.query(`SELECT count(*)::int n FROM itam.${table}`)).rows[0].n > 0);
   await assert.rejects(owner.query(`UPDATE itam.${table} SET check_id=check_id`), /append.only/i);
   await assert.rejects(owner.query(`DELETE FROM itam.${table}`), /append.only/i);
   await assert.rejects(db.transaction(q => q.query(`DELETE FROM itam.${table}`)), /permission denied/);
   await assert.rejects(db.transaction(q => q.query(`UPDATE itam.${table} SET check_id=check_id`)), /permission denied/);
   await assert.rejects(owner.query(`TRUNCATE itam.${table} CASCADE`), /append.only/i);
  }
 });
 await check('stale HR feed refuses reads and writes without a false empty response', async () => {
  const before = await counts();
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  await assert.rejects(repairs.list(operator), /RepairIdentityUnavailable/);
  await assert.rejects(repairs.recordCheck(verdict(), operator), /RepairIdentityUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  assert.equal((await repairs.list(operator)).repairs.length >= 2, true); assert.deepEqual(await counts(), before);
 });
 const final = await counts();
 assert.deepEqual([final.movements, final.known_issues], [original.movements, original.known_issues], 'no custody movement and no known issue was produced');
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); await rm(storageRoot, { recursive: true, force: true }); }
