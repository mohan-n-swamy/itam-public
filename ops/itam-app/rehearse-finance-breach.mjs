// C60 Finance breach evaluation through real request, publication and document services under itam_app PostgreSQL.
// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-breach, C60); the .rigor.md beside this file is the 2026-09-05 public-endpoint job.
// Synthetic identities and disposable local data only. No Finance-published SKU mapping exists in this base, so the
// category resolver is explicitly synthetic and labelled where injected. Spend is never injected: within/breach rows
// read a real C59 manifest published over synthetic invoices (slice finance-spend-budget-wire).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createFinanceBudgetPublication } from '../../dist/services/finance-budget-publication.js';
import { createFinanceSpendPublication } from '../../dist/services/finance-spend-publication.js';
import { createFinanceBreach, FinanceBreachRefusedError } from '../../dist/services/finance-breach.js';
import { readPortalRequest, submitPortalRequest, verifyPortalRequest, decidePortalRequest, fulfilPortalRequest, RequestAccessError } from '../../dist/services/request-workflow.js';
import { indiaDateFromInstant, indiaFyQuarterForDate } from '../../dist/shared/india-time.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_finance_breach_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
}) };
const requests = createRequestPortalDb(app), breaches = createFinanceBreach(app), finance = createFinanceBudgetPublication(app);
const suffix = randomUUID(), city = `Synthetic city ${suffix}`, budgetLocation = `Synthetic Finance location ${suffix}`;
const ids = Object.fromEntries(['requester', 'it', 'manager', 'finance', 'FinanceLead', 'outsider'].map(name => [name, `c60-${name}-${suffix}`]));
const site = randomUUID(), results = [];
const MAPPING = 'Finance-published SKU-to-category mapping', SPEND = 'Finance-attributed invoice actuals and purchase-order commitments (C59)';
let activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM finance_breach_evaluation) evaluations,
  (SELECT count(*)::int FROM audit_event WHERE action_code=630) audits, (SELECT count(*)::int FROM request_event) events`)).rows[0];
const refusal = (status, message) => error => { assert.ok(error instanceof FinanceBreachRefusedError, error.stack); assert.equal(error.statusCode, status); assert.match(error.message, message); return true; };

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=51')).rows[0].n, 1);
  assert.deepEqual((await owner.query("SELECT code FROM code_alias WHERE vocabulary='finance_breach_outcome' ORDER BY code")).rows.map(r => r.code), [5110, 5120, 5130]);
  const hrms = Object.fromEntries(Object.keys(ids).map(name => [name, `C60-${name}-${suffix}`]));
  for (const name of Object.keys(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
    company_email,status,office_city,date_of_joining,manager_hrms_id) VALUES($1,$2,$3,'Fixture',$4,'active',$5,'2026-09-01',$6)`,
  [ids[name], hrms[name], name, name === 'FinanceLead' ? 'staff1@ops.example.org' : `${name}-${suffix}@example.invalid`, city, name === 'requester' ? hrms.manager : null]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10),($2,40),($3,40)', [ids.it, ids.finance, ids.FinanceLead]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `C60 site ${suffix}`, city]);
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(3,'Synthetic C60 request SKU',false) ON CONFLICT DO NOTHING");

  const actor = { actor_employee_id: ids.requester, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 };
  let request = await submitPortalRequest(requests, { idempotency_key: randomUUID(), requester_employee_id: ids.requester, trigger_code: 30, sku_code: null, platform_choice: null, actor });
  const requestId = request.request.request_id;
  request = await verifyPortalRequest(requests, { request_id: requestId, person_id: ids.it, expected_state_code: 210,
    evidence: { evidence_ref: 'Synthetic HR confirmation', sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } });
  const command = () => ({ idempotency_key: randomUUID(), expected_leg_event_id: '1' });

  await check('before the Finance leg nothing is evaluated', async () => {
    const before = await counts();
    assert.equal(request.stamp.request_state_code, 220);
    await assert.rejects(() => breaches.evaluate(requestId, command(), ids.it), refusal(409, /not at the Finance approval leg/));
    assert.deepEqual(await counts(), before);
  });

  request = await decidePortalRequest(requests, { request_id: requestId, person_id: ids.manager, expected_state_code: 220, action: 'approve' });
  assert.equal(request.stamp.request_state_code, 230);
  request = await fulfilPortalRequest(requests, { request_id: requestId, person_id: ids.it, expected_state_code: 230, fulfilment: { evidence_ref: 'Synthetic purchase need',
    verdict: { selected_rung: 9, rungs: Array.from({ length: 10 }, (_, rung) => ({ rung, outcome: rung === 9 ? 'passed' : 'refused',
      reason_code: `synthetic_rung_${rung}`, reason_detail: 'Synthetic source observation for disposable acceptance' })) } } });
  assert.equal(request.stamp.request_state_code, 240);

  let view = await breaches.read(requestId, ids.finance), firstCommand, first;
  await check('Finance approver reads the designed gap, then records an unavailable outcome naming every missing input', async () => {
    assert.deepEqual({ state: view.request_state_code, can: view.can_evaluate, evaluations: view.evaluations }, { state: 240, can: true, evaluations: [] });
    assert.match(view.leg_event_id, /^[1-9][0-9]*$/);
    firstCommand = { idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id };
    first = await breaches.evaluate(requestId, firstCommand, ids.finance);
    assert.equal(first.outcome_code, 5130);
    assert.deepEqual(first.missing_inputs, ['Published Finance categories and locations', 'Current catalogue unit price for SKU 3', MAPPING]);
    assert.deepEqual([first.budget_paise, first.actual_paise, first.remaining_after_paise, first.category_code, first.location], [null, null, null, null, null]);
    const { fy, quarter } = indiaFyQuarterForDate(indiaDateFromInstant(first.evaluated_at));
    assert.deepEqual([first.fy, first.quarter], [fy, quarter]);
    const audit = (await owner.query('SELECT actor_kind_code,actor_person_id,entity_id::text,action_code FROM audit_event WHERE event_id=$1', [first.audit_event_id])).rows[0];
    assert.deepEqual([audit.actor_kind_code, audit.actor_person_id, audit.entity_id, audit.action_code], [10, ids.finance, first.evaluation_id, 630]);
    assert.deepEqual((await breaches.read(requestId, ids.it)).evaluations, [first]);
  });

  await check('same attempt replays its receipt; a different payload or actor is refused without writes', async () => {
    const before = await counts();
    assert.deepEqual(await breaches.evaluate(requestId, firstCommand, ids.finance), first);
    await assert.rejects(() => breaches.evaluate(requestId, { ...firstCommand, expected_leg_event_id: '999999' }, ids.finance), refusal(409, /different attempt/));
    await assert.rejects(() => breaches.evaluate(requestId, firstCommand, ids.it), refusal(409, /different attempt/));
    assert.deepEqual(await counts(), before);
  });

  await check('wrong role, stale leg and caller-supplied scope refuse without writes', async () => {
    const before = await counts(), live = () => ({ idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id });
    assert.equal((await breaches.read(requestId, ids.finance)).can_evaluate, true); // positive control: the same read succeeds for Finance
    await assert.rejects(() => breaches.read(requestId, ids.outsider), error => error instanceof RequestAccessError && /outside your scope/.test(error.message));
    await assert.rejects(() => breaches.read(requestId, ids.manager), refusal(403, /limited to Finance, IT and the deciding approver/));
    await assert.rejects(() => breaches.evaluate(requestId, live(), ids.manager), refusal(403, /current Finance approver or active IT/));
    await assert.rejects(() => breaches.evaluate(requestId, live(), ids.requester), refusal(403, /current Finance approver or active IT/));
    await assert.rejects(() => breaches.evaluate(requestId, { ...live(), expected_leg_event_id: '999999' }, ids.finance), refusal(409, /Finance leg changed/));
    for (const forged of [{ category_code: 7 }, { location: budgetLocation }, { fy: 2020, quarter: 1 }, { sku_unit_price_paise: '1' }, { actor_person_id: ids.FinanceLead }])
      await assert.rejects(() => breaches.evaluate(requestId, { ...live(), ...forged }, ids.finance), refusal(400, /only an attempt key/));
    await assert.rejects(() => breaches.evaluate(randomUUID(), live(), ids.finance), refusal(404, /Request not found/));
    assert.deepEqual(await counts(), before);
  });

  await check('audit failure rolls back the evaluation', async () => {
    const before = await counts(), failing = { ...app, transaction: work => app.transaction(q => work({ query: (sql, args) => {
      if (/INSERT INTO (itam\.)?audit_event/i.test(sql)) throw Error('Synthetic audit failure'); return q.query(sql, args);
    } })) };
    await assert.rejects(() => createFinanceBreach(failing).evaluate(requestId, { idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id }, ids.finance), /Synthetic audit failure/);
    assert.deepEqual(await counts(), before);
  });

  // Real C53 publication and budget load by the named publisher; amounts are synthetic.
  const storageRoot = await mkdtemp(join(tmpdir(), 'itam-finance-breach-')); process.env.ITAM_DOCUMENT_ROOT = storageRoot;
  const documents = createDocumentPortal(app, { storageRoot });
  const op = (operation, fields) => ({ operation, idempotency_key: randomUUID(), reason: 'Synthetic Finance approval only', ...fields });
  const source = await finance.execute(op('prepare_source', { title: 'Synthetic C60 Finance evidence' }), ids.FinanceLead);
  const doc = await documents.upload({ idempotency_key: randomUUID(), file_name: 'Finance approval.png', content_type: 'image/png', document_type_code: 40,
    content_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=',
    vendor_name: 'Synthetic Finance issuer', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, tags: [{ entity_type_code: 70, entity_id: source.source_id }] }, ids.FinanceLead);
  const proof = { source_id: source.source_id, document_id: doc.document_id };
  const pub = await finance.execute(op('publish_categories', { ...proof, expected_publication_id: null, locations: [{ location: budgetLocation, location_ids: [site] }],
    categories: [{ category_code: 7, source_account_code: `SYNTHETIC-${suffix}`, label: 'Synthetic Finance category' }] }), ids.FinanceLead);
  // The service dates the period from the database clock, so the rehearsal does too.
  const period = indiaFyQuarterForDate(indiaDateFromInstant((await owner.query('SELECT clock_timestamp() AS now')).rows[0].now));
  const line = await finance.execute(op('load_budget_line', { ...proof, publication_id: pub.publication_id, expected_budget_line_id: null, ...period,
    category_code: 7, location: budgetLocation, budget_paise: '10000000', currency: 'INR' }), ids.FinanceLead);
  await owner.query("INSERT INTO catalog_sku_version(sku_code,effective_from,sku_alias,unit_price_paise) VALUES(3,CURRENT_DATE,'Synthetic C60 SKU',6000000)");
  const evaluate = (service, person = ids.finance) => service.evaluate(requestId, { idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id }, person);

  await check('published location and catalogue price resolve; the absent category mapping is the one named gap', async () => {
    const receipt = await evaluate(breaches, ids.it);
    assert.deepEqual([receipt.outcome_code, receipt.missing_inputs, receipt.location, receipt.unit_price_paise, receipt.publication_id, receipt.category_code, receipt.budget_line_id],
      [5130, [MAPPING], budgetLocation, '6000000', pub.publication_id, null, null]);
    assert.equal(receipt.actor_person_id, ids.it);
  });

  const syntheticCategory = { resolveCategory: async () => 7 }; // synthetic: no Finance-published SKU mapping exists
  await check('with a category and no published spend manifest, the real reader refuses spend, recorded as the named C59 gap', async () => {
    const receipt = await evaluate(createFinanceBreach(app, syntheticCategory));
    assert.deepEqual([receipt.outcome_code, receipt.missing_inputs, receipt.budget_line_id, receipt.budget_paise, receipt.actual_paise, receipt.remaining_before_paise],
      [5130, [SPEND], line.budget_line_id, '10000000', null, null]);
    const unknown = await evaluate(createFinanceBreach(app, { resolveCategory: async () => 8 }));
    assert.deepEqual(unknown.missing_inputs, ['Category 8 in the published Finance categories']);
  });

  // Real C59 publication by the named publisher over synthetic invoices dated today in India, so they fall in the evaluated quarter.
  const spend = createFinanceSpendPublication(app), real = createFinanceBreach(app, syntheticCategory);
  const today = indiaDateFromInstant((await owner.query('SELECT clock_timestamp() AS now')).rows[0].now);
  const invoice = async (number, total) => (await documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${number}.png`, content_type: 'image/png', document_type_code: 10,
    content_base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=', vendor_name: 'Synthetic supplier', invoice_number: number, invoice_date: today,
    vendor_gstin: null, financial: { total_paise: total, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null },
    tags: [{ entity_type_code: 20, entity_id: site }] }, ids.finance)).document_id;
  const publishSpend = async (expected, invoiceIds, publicationId = pub.publication_id) => spend.publish({ idempotency_key: randomUUID(), reason: 'Synthetic Finance spend approval only', ...proof, publication_id: publicationId,
    expected_manifest_id: expected, external_manifest_reference: 'Synthetic ledger extract', completeness_statement: 'Synthetic statement: covers the synthetic fixture only',
    invoices: invoiceIds.map(id => ({ external_record_id: `EXT-${id}`, invoice_document_id: id, category_code: 7, location: budgetLocation })), commitments: [], settlements: [], exclusions: [] }, ids.FinanceLead);
  let breach;
  await check('a published manifest yields exact within and breach rows from the real spend reader; a stale manifest is the named gap again', async () => {
    const paid = await invoice(`SYN-${suffix}-A`, '4000000'), manifest = await publishSpend(null, [paid]);
    assert.deepEqual(indiaFyQuarterForDate(today), period, 'India FY quarter rolled during the rehearsal; rerun');
    const within = await evaluate(real);
    assert.deepEqual([within.outcome_code, within.missing_inputs, within.actual_paise, within.committed_paise, within.remaining_before_paise, within.remaining_after_paise], [5110, [], '4000000', '0', '6000000', '0']);
    // The row and its audit name the manifest that sourced the figures.
    const audited = async receipt => (await owner.query("SELECT delta->'after'->>'spend_manifest_id' AS id, delta->'after' ? 'spend_manifest_id' AS named FROM audit_event WHERE event_id=$1", [receipt.audit_event_id])).rows[0];
    assert.deepEqual([within.spend_manifest_id, await audited(within)], [manifest.manifest_id, { id: manifest.manifest_id, named: true }]);
    const onePaisa = await invoice(`SYN-${suffix}-B`, '1');
    const stale = await evaluate(real);
    assert.deepEqual([stale.outcome_code, stale.missing_inputs, stale.actual_paise, stale.committed_paise, stale.remaining_after_paise, stale.spend_manifest_id, await audited(stale)],
      [5130, [SPEND], null, null, null, null, { id: null, named: true }]);
    const latest = await publishSpend(manifest.manifest_id, [paid, onePaisa]);
    breach = await evaluate(real);
    assert.deepEqual([breach.outcome_code, breach.remaining_before_paise, breach.remaining_after_paise, breach.actual_paise, breach.committed_paise, breach.spend_manifest_id],
      [5120, '5999999', '-1', '4000001', '0', latest.manifest_id]);
    const stored = (await owner.query('SELECT outcome_code,remaining_after_paise::text r,leg_event_id::text leg FROM finance_breach_evaluation WHERE evaluation_id=$1', [breach.evaluation_id])).rows[0];
    assert.deepEqual([stored.outcome_code, stored.r, stored.leg], [5120, '-1', view.leg_event_id]);
    // A republished category mapping strands the manifest the same way.
    const newer = await finance.execute(op('publish_categories', { ...proof, expected_publication_id: pub.publication_id, locations: [{ location: budgetLocation, location_ids: [site] }],
      categories: [{ category_code: 7, source_account_code: `SYNTHETIC-${suffix}`, label: 'Synthetic Finance category' }] }), ids.FinanceLead);
    assert.deepEqual((await evaluate(real)).missing_inputs, [SPEND]);
    const rebound = await publishSpend(latest.manifest_id, [paid, onePaisa], newer.publication_id);
    const settledRow = await evaluate(real);
    assert.deepEqual([settledRow.outcome_code, settledRow.publication_id, settledRow.spend_manifest_id], [5120, newer.publication_id, rebound.manifest_id]); // positive control for the race below
    // Finance republishes the mapping AND a manifest bound to it after this evaluation read its publication but before it reads spend (READ COMMITTED).
    // That manifest is current, yet it is not the publication this row resolved its category and location against: the named gap, never figures.
    let raced = null, racedManifest;
    const racing = { ...app, transaction: work => app.transaction(q => work({ query: async (sql, args) => {
      if (raced === null && /FROM itam\.budget_line/.test(sql)) {
        raced = await finance.execute(op('publish_categories', { ...proof, expected_publication_id: newer.publication_id, locations: [{ location: budgetLocation, location_ids: [site] }],
          categories: [{ category_code: 7, source_account_code: `SYNTHETIC-${suffix}`, label: 'Synthetic Finance category' }] }), ids.FinanceLead);
        racedManifest = await publishSpend(rebound.manifest_id, [paid, onePaisa], raced.publication_id);
      }
      return q.query(sql, args);
    } })) };
    const split = await evaluate(createFinanceBreach(racing, syntheticCategory));
    assert.ok(racedManifest?.manifest_id, 'the synthetic republish did not run inside the evaluation');
    assert.deepEqual([split.outcome_code, split.missing_inputs, split.publication_id, split.actual_paise, split.spend_manifest_id],
      [5130, ['Finance spend manifest (C59) bound to the publication this evaluation read'], newer.publication_id, null, null]);
    const after = await evaluate(real);
    assert.deepEqual([after.outcome_code, after.publication_id, after.spend_manifest_id], [5120, raced.publication_id, racedManifest.manifest_id]);
    assert.deepEqual((await evaluate(createFinanceBreach(app, { ...syntheticCategory, readSpend: async () => ({ actual_paise: -1n, committed_paise: 0n }) }))).missing_inputs, [SPEND]); // a negative figure from any reader is never arithmetic input
  });

  await check('a city with a site outside the published location is ambiguous, never guessed', async () => {
    assert.equal((await evaluate(createFinanceBreach(app, syntheticCategory))).location, budgetLocation); // positive control
    await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [randomUUID(), `C60 unmapped site ${suffix}`, city]);
    const receipt = await evaluate(createFinanceBreach(app, syntheticCategory));
    assert.deepEqual([receipt.outcome_code, receipt.location, receipt.missing_inputs], [5130, null, [`One published Finance location covering every active site in ${city}`]]);
  });

  await check('rows are append-only for the app role and the owner, and inconsistent arithmetic cannot be stored', async () => {
    const copy = `INSERT INTO finance_breach_evaluation SELECT gen_random_uuid(),gen_random_uuid(),request_id,leg_event_id,$2::smallint,missing_inputs,publication_id,fy,quarter,category_code,location,budget_line_id,
      sku_code,unit_price_paise,budget_paise,actual_paise,committed_paise,remaining_before_paise,$3::bigint,currency,actor_person_id,request_payload,receipt,audit_event_id,evaluated_at FROM finance_breach_evaluation WHERE evaluation_id=$1`;
    await owner.query('BEGIN'); await owner.query(copy, [breach.evaluation_id, 5120, -1]); await owner.query('ROLLBACK'); // positive control: a consistent copy is accepted
    await assert.rejects(() => owner.query(copy, [breach.evaluation_id, 5110, -1]), /violates check constraint/);
    await assert.rejects(() => owner.query(copy, [breach.evaluation_id, 5120, -2]), /violates check constraint/);
    await assert.rejects(() => owner.query(copy, [first.evaluation_id, 5110, null]), /violates check constraint/);
    // SQL three-valued logic: a NULL figure must fail the arithmetic CHECK, not slip through it as unknown.
    await assert.rejects(() => owner.query(copy, [breach.evaluation_id, 5110, null]), /violates check constraint/);
    await assert.rejects(() => owner.query(copy, [breach.evaluation_id, 5120, null]), /violates check constraint/);
    const nullSpend = column => copy.replace(`,${column},`, ',NULL::bigint,');
    for (const column of ['actual_paise', 'committed_paise']) {
      assert.notEqual(nullSpend(column), copy);
      await assert.rejects(() => owner.query(nullSpend(column), [breach.evaluation_id, 5120, -1]), /violates check constraint/);
    }
    await owner.query('BEGIN'); await owner.query(copy, [first.evaluation_id, 5130, null]); await owner.query('ROLLBACK'); // positive control: an unavailable row with no remainder is accepted
    await assert.rejects(() => owner.query(copy, [first.evaluation_id, 5130, 0]), /violates check constraint/);
    await assert.rejects(() => owner.query(copy, [breach.evaluation_id, 5140, -1]), /violates check constraint/);
    await assert.rejects(() => owner.query('UPDATE finance_breach_evaluation SET outcome_code=5110 WHERE evaluation_id=$1', [breach.evaluation_id]), /append-only/i);
    await assert.rejects(() => owner.query('DELETE FROM finance_breach_evaluation WHERE evaluation_id=$1', [breach.evaluation_id]), /append-only/i);
    assert.equal((await app.transaction(tx => tx.query('SELECT count(*)::int n FROM finance_breach_evaluation'))).rows[0].n, (await counts()).evaluations); // positive control: the app role reads
    for (const sql of ['UPDATE finance_breach_evaluation SET outcome_code=5110', 'DELETE FROM finance_breach_evaluation', 'TRUNCATE finance_breach_evaluation'])
      await assert.rejects(() => app.transaction(tx => tx.query(sql)), /permission denied/);
  });

  await check('a recorded breach never decides: Finance still approves, and the closed leg takes no new evaluation', async () => {
    assert.ok((await breaches.read(requestId, ids.finance)).evaluations.some(e => e.outcome_code === 5120));
    const otherCommand = { idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id }, other = await breaches.evaluate(requestId, otherCommand, ids.FinanceLead);
    assert.equal(other.actor_person_id, ids.FinanceLead);
    request = await decidePortalRequest(requests, { request_id: requestId, person_id: ids.finance, expected_state_code: 240, action: 'approve' });
    assert.equal(request.stamp.request_state_code, 250);
    const before = await counts();
    await assert.rejects(() => evaluate(breaches, ids.it), refusal(409, /not at the Finance approval leg/));
    assert.deepEqual(await breaches.evaluate(requestId, firstCommand, ids.finance), first);
    // A Finance member who evaluated but did not decide is outside the request's portal scope once the leg closes,
    // yet the same attempt still replays its receipt and the recorded evaluations stay readable to Finance.
    await assert.rejects(() => readPortalRequest(requests, requestId, ids.FinanceLead), error => error instanceof RequestAccessError && /outside your scope/.test(error.message));
    assert.deepEqual(await breaches.evaluate(requestId, otherCommand, ids.FinanceLead), other);
    await assert.rejects(() => breaches.evaluate(requestId, { ...otherCommand, expected_leg_event_id: '999999' }, ids.FinanceLead), refusal(409, /different attempt/));
    const financeView = await breaches.read(requestId, ids.FinanceLead);
    assert.deepEqual([financeView.request_state_code, financeView.can_evaluate, financeView.leg_event_id, financeView.evaluations[0]], [250, false, null, other]);
    await assert.rejects(() => evaluate(breaches, ids.FinanceLead), refusal(403, /current Finance approver or active IT/));
    assert.equal((await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=40 AND revoked_at IS NULL', [ids.FinanceLead])).rowCount, 1);
    assert.deepEqual((await breaches.read(requestId, ids.FinanceLead)).evaluations[0], other); // the author reads their own record after the grant ends
    await assert.rejects(() => breaches.read(requestId, ids.outsider), error => error instanceof RequestAccessError && /outside your scope/.test(error.message));
    const closed = await breaches.read(requestId, ids.it);
    assert.deepEqual([closed.can_evaluate, closed.leg_event_id, closed.evaluations.length], [false, null, before.evaluations]);
    assert.deepEqual(await counts(), before);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'C60 Finance breach evaluation through actual itam_app PostgreSQL services; within/breach rows read a real C59 spend manifest over synthetic invoices; the category resolver is labelled synthetic',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null, stack: error.stack }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([owner.end(), pool.end()]);
}
