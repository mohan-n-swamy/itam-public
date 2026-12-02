// C72 Finance SKU-to-category mapping: publication, database guards and the default C60 category resolver under itam_app PostgreSQL.
// rigor: small — governed by the root .rigor.md 2026-09-19 Phase1 continuation (slice finance-sku-category-mapping, C72).
// Synthetic identities, SKUs, categories and amounts in a disposable local database only. No real mapping exists; none is seeded. Nothing is sent anywhere.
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
import { createFinanceBreach } from '../../dist/services/finance-breach.js';
import { createFinanceSkuCategory, FinanceSkuCategoryRefusedError } from '../../dist/services/finance-sku-category.js';
import { submitPortalRequest, verifyPortalRequest, decidePortalRequest, fulfilPortalRequest } from '../../dist/services/request-workflow.js';
import { indiaDateFromInstant, indiaFyQuarterForDate } from '../../dist/shared/india-time.js';
import { createApp } from '../../dist/http/app.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit disposable local database URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_finance_sku_category_mapping[a-z0-9_]*$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const app = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  // Role proof runs after the work: the mapping read sets its isolation level first, which PostgreSQL refuses after any query.
  const out = await work(tx);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return out;
}) };
const requests = createRequestPortalDb(app), breaches = createFinanceBreach(app), budget = createFinanceBudgetPublication(app), spend = createFinanceSpendPublication(app), mapping = createFinanceSkuCategory(app);
const suffix = randomUUID(), city = `Synthetic city ${suffix}`, LOCATION = `Synthetic Finance location ${suffix}`, site = randomUUID(), results = [];
const ids = Object.fromEntries(['requester', 'it', 'manager', 'finance', 'FinanceLead'].map(name => [name, `c72-${name}-${suffix}`]));
const MAPPING = 'Finance-published SKU-to-category mapping', STALE = 'Finance SKU-to-category mapping bound to the publication this evaluation read';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
let stage = 'setup', http;
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };
const refusal = (status, message) => error => { assert.ok(error instanceof FinanceSkuCategoryRefusedError, error.stack); assert.equal(error.statusCode, status); assert.match(error.message, message); return true; };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM finance_sku_category_publication) mappings,(SELECT count(*)::int FROM finance_sku_category_row) mapping_rows,
  (SELECT count(*)::int FROM audit_event WHERE action_code=660) audits`)).rows[0];
const headId = async () => (await owner.query('SELECT mapping_id::text FROM finance_sku_category_publication ORDER BY mapping_number DESC LIMIT 1')).rows[0]?.mapping_id ?? null;

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=58')).rows[0].n, 1);
  assert.deepEqual((await owner.query("SELECT vocabulary,alias FROM code_alias WHERE code=660 AND vocabulary IN ('action','entity_type') ORDER BY vocabulary")).rows,
    [{ vocabulary: 'action', alias: 'Publish Finance SKU category mapping' }, { vocabulary: 'entity_type', alias: 'Finance SKU category mapping' }]);
  assert.deepEqual(await counts(), { mappings: 0, mapping_rows: 0, audits: 0 }); // the migration seeds no mapping
  const hrms = Object.fromEntries(Object.keys(ids).map(name => [name, `C72-${name}-${suffix}`]));
  for (const name of Object.keys(ids)) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
    company_email,status,office_city,date_of_joining,manager_hrms_id) VALUES($1,$2,$3,'Fixture',$4,'active',$5,'2026-09-01',$6)`,
  [ids[name], hrms[name], name, name === 'FinanceLead' ? 'staff1@ops.example.org' : `${name}-${suffix}@example.invalid`, city, name === 'requester' ? hrms.manager : null]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10),($2,40),($3,40)', [ids.it, ids.finance, ids.FinanceLead]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [site, `C72 site ${suffix}`, city]);
  // Synthetic SKUs: 3 is the request's SKU, 4 is a second catalogue SKU, 5 is never in the catalogue.
  await owner.query("INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(3,'Synthetic C72 request SKU',false),(4,'Synthetic C72 second SKU',false) ON CONFLICT DO NOTHING");
  assert.equal((await owner.query('SELECT count(*)::int n FROM catalog_sku WHERE sku_code=5')).rows[0].n, 0);
  await owner.query("INSERT INTO catalog_sku_version(sku_code,effective_from,sku_alias,unit_price_paise) VALUES(3,CURRENT_DATE,'Synthetic C72 SKU',6000000)");

  // A real request at the Finance leg (240), through the owning request services.
  const actor = { actor_employee_id: ids.requester, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 };
  let request = await submitPortalRequest(requests, { idempotency_key: randomUUID(), requester_employee_id: ids.requester, trigger_code: 30, sku_code: null, platform_choice: null, actor });
  const requestId = request.request.request_id;
  await verifyPortalRequest(requests, { request_id: requestId, person_id: ids.it, expected_state_code: 210,
    evidence: { evidence_ref: 'Synthetic HR confirmation', sku_code: 3, facts: { new_joiner_confirmed: true, no_healthy_loaner_in_city: true } } });
  await decidePortalRequest(requests, { request_id: requestId, person_id: ids.manager, expected_state_code: 220, action: 'approve' });
  request = await fulfilPortalRequest(requests, { request_id: requestId, person_id: ids.it, expected_state_code: 230, fulfilment: { evidence_ref: 'Synthetic purchase need',
    verdict: { selected_rung: 9, rungs: Array.from({ length: 10 }, (_, rung) => ({ rung, outcome: rung === 9 ? 'passed' : 'refused',
      reason_code: `synthetic_rung_${rung}`, reason_detail: 'Synthetic source observation for disposable acceptance' })) } } });
  assert.equal(request.stamp.request_state_code, 240);
  const view = await breaches.read(requestId, ids.finance);
  const evaluate = (service = breaches) => service.evaluate(requestId, { idempotency_key: randomUUID(), expected_leg_event_id: view.leg_event_id }, ids.finance);

  // Real C53 publication, budget line and C59 spend manifest by the named publisher; amounts are synthetic.
  const storageRoot = await mkdtemp(join(tmpdir(), 'itam-r3-finance-sku-category-')); process.env.ITAM_DOCUMENT_ROOT = storageRoot;
  const documents = createDocumentPortal(app, { storageRoot });
  const upload = (type, tag, by, extra = {}) => documents.upload({ idempotency_key: randomUUID(), file_name: `synthetic-${randomUUID()}.png`, content_type: 'image/png', content_base64: PNG,
    document_type_code: type, vendor_name: 'Synthetic issuer', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, tags: [tag], ...extra }, by);
  const op = (operation, fields) => ({ operation, idempotency_key: randomUUID(), reason: 'Synthetic Finance approval only', ...fields });
  const source = await budget.execute(op('prepare_source', { title: 'Synthetic C72 Finance evidence' }), ids.FinanceLead);
  const doc = await upload(40, { entity_type_code: 70, entity_id: source.source_id }, ids.FinanceLead);
  const proof = { source_id: source.source_id, document_id: doc.document_id };
  const published = { locations: [{ location: LOCATION, location_ids: [site] }], categories: [7, 8].map(category_code => ({ category_code, source_account_code: `SYNTHETIC-${category_code}-${suffix}`, label: `Synthetic Finance category ${category_code}` })) };
  let pub = await budget.execute(op('publish_categories', { ...proof, expected_publication_id: null, ...published }), ids.FinanceLead);
  const today = indiaDateFromInstant((await owner.query('SELECT clock_timestamp() AS now')).rows[0].now), period = indiaFyQuarterForDate(today);
  await budget.execute(op('load_budget_line', { ...proof, publication_id: pub.publication_id, expected_budget_line_id: null, ...period, category_code: 7, location: LOCATION, budget_paise: '10000000', currency: 'INR' }), ids.FinanceLead);
  const money = total => ({ total_paise: total, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null });
  const invoice = async (number, total) => (await upload(10, { entity_type_code: 20, entity_id: site }, ids.finance, { invoice_number: number, invoice_date: today, financial: money(total) })).document_id;
  const invoices = [await invoice(`SYN-${suffix}-A`, '4000000')];
  let manifest = null;
  const publishSpend = async () => { manifest = (await spend.publish({ idempotency_key: randomUUID(), reason: 'Synthetic Finance spend approval only', ...proof, publication_id: pub.publication_id, expected_manifest_id: manifest,
    external_manifest_reference: 'Synthetic ledger extract', completeness_statement: 'Synthetic statement: covers the synthetic fixture only',
    invoices: invoices.map(id => ({ external_record_id: `EXT-${id}`, invoice_document_id: id, category_code: 7, location: LOCATION })), commitments: [], settlements: [], exclusions: [] }, ids.FinanceLead)).manifest_id; };
  await publishSpend();
  const body = async (fields = {}) => ({ idempotency_key: randomUUID(), reason: 'Synthetic Finance mapping approval only', ...proof, publication_id: pub.publication_id, expected_mapping_id: await headId(),
    mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 4, category_code: 8 }], ...fields });

  const fixturePerson = request => { const person = { finance: ids.finance, it: ids.it, FinanceLead: ids.FinanceLead, requester: ids.requester }[request.headers['x-r3-fixture']]; if (!person) throw Error('Synthetic session absent'); return person; };
  http = createApp(app, {
    resolvePerson: async request => fixturePerson(request), resolveRequest: async request => fixturePerson(request),
    install: server => server.addHook('preHandler', async (request, reply) => {
      if (!request.url.startsWith('/api/')) return;
      let personId; try { personId = fixturePerson(request); } catch { return reply.code(401).send({ error: 'unauthenticated' }); }
      const roles = (await owner.query('SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL', [personId])).rows.map(r => Number(r.role_code));
      if (!await authorizeRoute(app, { personId, roles }, request)) return reply.code(403).send({ error: 'forbidden' });
    }),
  });
  const get = as => http.inject({ url: '/api/finance-portal/sku-categories', headers: as ? { 'x-r3-fixture': as } : {} });
  const post = (as, payload) => http.inject({ method: 'POST', url: '/api/finance-portal/sku-category-mappings', headers: { 'x-r3-fixture': as }, payload });

  await check('with no mapping published the page is the designed gap and the default resolver records 5130 naming it', async () => {
    const before = await counts(), res = await get('finance');
    assert.equal(res.statusCode, 200, res.body); assert.equal(res.headers['cache-control'], 'no-store');
    const page = res.json();
    assert.deepEqual([page.mapping, page.unmapped_sku_codes, page.allowed_operations, page.publication.publication_id], [null, [], [], pub.publication_id]); // null stays null through the response schema
    assert.match(page.refusal, /^NEEDS_LIVE_WIRE: no Finance SKU-to-category mapping has been published/);
    assert.deepEqual(page.skus.filter(s => [3, 4].includes(s.sku_code)).map(s => s.sku_code), [3, 4]);
    assert.deepEqual((await get('FinanceLead')).json().allowed_operations, ['publish_sku_category_mapping']);
    assert.equal((await get()).statusCode, 401); assert.equal((await get('it')).statusCode, 403); assert.equal((await get('requester')).statusCode, 403);
    const receipt = await evaluate();
    assert.deepEqual([receipt.outcome_code, receipt.missing_inputs, receipt.category_code, receipt.sku_mapping_id, receipt.location, receipt.unit_price_paise], [5130, [MAPPING], null, null, LOCATION, '6000000']);
    assert.deepEqual(await counts(), before);
  });

  let first, firstBody;
  await check('the named publisher records the first mapping over HTTP: one row per SKU, a human audit 660 and the Approval digest', async () => {
    firstBody = await body();
    const res = await post('FinanceLead', firstBody); assert.equal(res.statusCode, 200, res.body); assert.equal(res.headers['cache-control'], 'no-store'); first = res.json();
    assert.deepEqual([first.operation, first.previous_mapping_id, first.publication_id, first.source_id, first.document_id, first.mapping_count, first.mappings],
      ['publish_sku_category_mapping', null, pub.publication_id, source.source_id, doc.document_id, 2, firstBody.mappings]);
    assert.match(first.source_sha256, /^[0-9a-f]{64}$/); assert.match(first.recorded_at, /^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
    assert.equal(first.source_sha256, (await owner.query('SELECT sha256 FROM document_blob WHERE document_id=$1', [doc.document_id])).rows[0].sha256);
    const audit = (await owner.query('SELECT actor_kind_code,actor_person_id,entity_type_code,entity_id::text,action_code FROM audit_event WHERE event_id=$1', [first.audit_event_id])).rows[0];
    assert.deepEqual([audit.actor_kind_code, audit.actor_person_id, audit.entity_type_code, audit.entity_id, audit.action_code], [10, ids.FinanceLead, 660, first.mapping_id, 660]);
    assert.deepEqual((await owner.query('SELECT sku_code::int,category_code::int FROM finance_sku_category_row WHERE mapping_id=$1 ORDER BY sku_code', [first.mapping_id])).rows, firstBody.mappings);
    const page = (await get('finance')).json();
    assert.deepEqual([page.refusal, page.mapping.mapping_id, page.mapping.previous_mapping_id, page.mapping.mappings, page.mapping.actor_person_id, page.unmapped_sku_codes.includes(3), page.unmapped_sku_codes.includes(4)],
      [null, first.mapping_id, null, firstBody.mappings, ids.FinanceLead, false, false]);
  });

  await check('the same attempt replays its receipt; a different payload or another actor under that key is refused without writes', async () => {
    const before = await counts();
    assert.deepEqual(await mapping.publish(firstBody, ids.FinanceLead), first);
    await assert.rejects(() => mapping.publish({ ...firstBody, reason: 'Synthetic different reason' }, ids.FinanceLead), refusal(409, /idempotency conflict/));
    await assert.rejects(() => mapping.publish(firstBody, ids.finance), refusal(403, /Only active FinanceLead/));
    assert.deepEqual(await counts(), before);
  });

  let within;
  await check('with no injected resolver the evaluation reads the head mapping: exact within and breach rows carry the category and the mapping', async () => {
    assert.deepEqual(indiaFyQuarterForDate(indiaDateFromInstant((await owner.query('SELECT clock_timestamp() AS now')).rows[0].now)), period, 'India FY quarter rolled during the rehearsal; rerun');
    within = await evaluate();
    assert.deepEqual([within.outcome_code, within.missing_inputs, within.category_code, within.sku_mapping_id, within.publication_id, within.spend_manifest_id, within.actual_paise, within.remaining_before_paise, within.remaining_after_paise],
      [5110, [], 7, first.mapping_id, pub.publication_id, manifest, '4000000', '6000000', '0']);
    const audited = (await owner.query("SELECT delta->'after'->>'sku_mapping_id' AS id FROM audit_event WHERE event_id=$1", [within.audit_event_id])).rows[0];
    assert.equal(audited.id, first.mapping_id);
    assert.deepEqual((await breaches.read(requestId, ids.it)).evaluations.find(e => e.evaluation_id === within.evaluation_id), within); // the stored row reads back with its mapping
    invoices.push(await invoice(`SYN-${suffix}-B`, '1')); await publishSpend();
    const breach = await evaluate();
    assert.deepEqual([breach.outcome_code, breach.category_code, breach.sku_mapping_id, breach.actual_paise, breach.remaining_after_paise], [5120, 7, first.mapping_id, '4000001', '-1']);
  });

  let second;
  await check('a supersession follows the head; stale head, stale or unknown publication, unpublished category, unknown SKU, duplicate, empty and unexpected fields each refuse without writes', async () => {
    second = await mapping.publish(await body(), ids.FinanceLead); // positive control: the same body shape is accepted when every reference is current
    assert.deepEqual([second.previous_mapping_id, (await headId())], [first.mapping_id, second.mapping_id]);
    const before = await counts();
    await assert.rejects(async () => mapping.publish(await body({ expected_mapping_id: first.mapping_id }), ids.FinanceLead), refusal(409, /mapping changed; reload/));
    await assert.rejects(async () => mapping.publish(await body({ expected_mapping_id: null }), ids.FinanceLead), refusal(409, /mapping changed; reload/));
    await assert.rejects(async () => mapping.publish(await body({ publication_id: randomUUID() }), ids.FinanceLead), refusal(409, /publication changed or unavailable/));
    await assert.rejects(async () => mapping.publish(await body({ mappings: [{ sku_code: 3, category_code: 9 }] }), ids.FinanceLead), refusal(422, /Category 9 is absent from the published Finance mapping/));
    await assert.rejects(async () => mapping.publish(await body({ mappings: [{ sku_code: 5, category_code: 7 }] }), ids.FinanceLead), refusal(422, /SKU 5 is absent from the catalogue/));
    await assert.rejects(async () => mapping.publish(await body({ mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 3, category_code: 8 }] }), ids.FinanceLead), refusal(400, /more than once/));
    await assert.rejects(async () => mapping.publish(await body({ mappings: [] }), ids.FinanceLead), refusal(400, /restates 1 to 1000 SKU rows/));
    await assert.rejects(async () => mapping.publish(await body({ actor_person_id: ids.FinanceLead }), ids.FinanceLead), refusal(400, /Unexpected or missing/));
    await assert.rejects(async () => mapping.publish(await body({ mappings: [{ sku_code: 3, category_code: 7, label: 'guess' }] }), ids.FinanceLead), refusal(400, /Unexpected or missing/));
    const bad = await post('FinanceLead', await body({ mappings: [{ sku_code: '3', category_code: 7 }] })); assert.equal(bad.statusCode, 400, bad.body); // bad input is 4xx over HTTP, never 500
    assert.deepEqual(await counts(), before);
  });

  await check('wrong role, a Finance member who is not the named publisher, and an untagged or financial Approval document refuse without writes', async () => {
    const untagged = await upload(40, { entity_type_code: 20, entity_id: site }, ids.FinanceLead);
    // The document service itself refuses a financial document tagged to a Finance source, so the financial case is a recorded synthetic invoice.
    const financial = { document_id: invoices[0] };
    const third = await mapping.publish(await body(), ids.FinanceLead); assert.equal(third.previous_mapping_id, second.mapping_id); second = third; // positive control
    const before = await counts();
    await assert.rejects(async () => mapping.publish(await body(), ids.it), refusal(403, /Only active FinanceLead/));
    await assert.rejects(async () => mapping.publish(await body(), ids.finance), refusal(403, /Only active FinanceLead/));
    assert.equal((await post('it', await body())).statusCode, 403); assert.equal((await post('finance', await body())).statusCode, 403);
    await assert.rejects(async () => mapping.publish(await body({ document_id: untagged.document_id }), ids.FinanceLead), refusal(422, /nonfinancial Approval document tagged to its actual Finance source/));
    await assert.rejects(async () => mapping.publish(await body({ document_id: financial.document_id }), ids.FinanceLead), refusal(422, /nonfinancial Approval document tagged to its actual Finance source/));
    await assert.rejects(async () => mapping.publish(await body({ source_id: randomUUID() }), ids.FinanceLead), refusal(422, /nonfinancial Approval document tagged to its actual Finance source/));
    await assert.rejects(() => mapping.read(ids.it), refusal(403, /read access unavailable/));
    assert.deepEqual(await counts(), before);
  });

  await check('an audit failure rolls the whole publication back', async () => {
    const before = await counts(), failing = { ...app, transaction: work => app.transaction(q => work({ query: (sql, args) => {
      if (/INSERT INTO (itam\.)?audit_event/i.test(sql)) throw Error('Synthetic audit failure'); return q.query(sql, args);
    } })) };
    await assert.rejects(async () => createFinanceSkuCategory(failing).publish(await body(), ids.FinanceLead), /Synthetic audit failure/);
    assert.deepEqual(await counts(), before);
    assert.equal((await mapping.read(ids.finance)).mapping.mapping_id, second.mapping_id);
  });

  // Direct SQL under itam_app: the guards hold without the service. A sentinel rolls each transaction back.
  const ROLLBACK = Symbol('rollback');
  const direct = (publication, rows) => app.transaction(async tx => { await publication(tx); for (const row of rows) await tx.query('INSERT INTO finance_sku_category_row(mapping_id,sku_code,category_code) VALUES($1,$2,$3)', row); throw ROLLBACK; })
    .catch(error => { if (error !== ROLLBACK) throw error; });
  const insert = (id, previous, publicationId) => tx => tx.query(`INSERT INTO finance_sku_category_publication(mapping_id,idempotency_key,previous_mapping_id,publication_id,source_id,document_id,source_sha256,actor_person_id,recorded_at,audit_event_id,request_payload,receipt)
    SELECT $1,gen_random_uuid(),$2,$3,source_id,document_id,source_sha256,actor_person_id,clock_timestamp(),audit_event_id,request_payload,receipt FROM finance_sku_category_publication WHERE mapping_id=$4`, [id, previous, publicationId, second.mapping_id]);
  // The deferred empty check fires at COMMIT, so that one must commit rather than roll back.
  const commit = (publication, rows = []) => app.transaction(async tx => { await publication(tx); for (const row of rows) await tx.query('INSERT INTO finance_sku_category_row(mapping_id,sku_code,category_code) VALUES($1,$2,$3)', row); });
  await check('the database alone refuses a sealed mapping row, an unpublished category, an empty mapping, a second root and a forked chain', async () => {
    const before = await counts(), id = randomUUID();
    await direct(insert(id, second.mapping_id, pub.publication_id), [[id, 3, 7]]); // positive control: a consistent successor with one published row is accepted
    await assert.rejects(() => direct(async () => {}, [[second.mapping_id, 4, 7]]), /FinanceSkuCategoryMappingSealed/);
    await assert.rejects(() => direct(async () => {}, [[first.mapping_id, 3, 8]]), /FinanceSkuCategoryMappingSealed/);
    await assert.rejects(() => direct(insert(id, second.mapping_id, pub.publication_id), [[id, 3, 9]]), /FinanceSkuCategoryNotPublished/);
    await assert.rejects(() => commit(insert(id, second.mapping_id, pub.publication_id)), /FinanceSkuCategoryMappingEmpty/);
    await assert.rejects(() => direct(insert(id, null, pub.publication_id), [[id, 3, 7]]), error => error.code === '23505' && error.constraint === 'finance_sku_category_one_root');
    await assert.rejects(() => direct(insert(id, first.mapping_id, pub.publication_id), [[id, 3, 7]]), error => error.code === '23505' && /previous_mapping_id/.test(error.constraint));
    assert.deepEqual(await counts(), before);
  });

  await check('both tables refuse UPDATE, DELETE and TRUNCATE for the app role and for the owner', async () => {
    assert.equal((await owner.query('SELECT count(*)::int n FROM finance_sku_category_row WHERE mapping_id=$1', [second.mapping_id])).rows[0].n, 2); // positive control: the rows addressed below exist
    for (const sql of ['UPDATE finance_sku_category_publication SET source_sha256=source_sha256', 'DELETE FROM finance_sku_category_publication', 'TRUNCATE finance_sku_category_publication CASCADE',
      'UPDATE finance_sku_category_row SET category_code=8', 'DELETE FROM finance_sku_category_row', 'TRUNCATE finance_sku_category_row']) {
      await assert.rejects(() => app.transaction(tx => tx.query(sql)), error => error.code === '42501', sql);
      await assert.rejects(() => owner.query(sql), /append-only/, sql);
    }
  });

  await check('a republished category publication strands the mapping as one named gap until Finance publishes it again; a non-head publication cannot be bound', async () => {
    assert.equal((await evaluate()).sku_mapping_id, second.mapping_id); // positive control
    const older = pub.publication_id;
    pub = await budget.execute(op('publish_categories', { ...proof, expected_publication_id: older, ...published }), ids.FinanceLead);
    await publishSpend(); // spend is rebound first, so the mapping is the only gap left
    const stale = await evaluate();
    assert.deepEqual([stale.outcome_code, stale.missing_inputs, stale.category_code, stale.sku_mapping_id, stale.publication_id, stale.actual_paise], [5130, [STALE], null, null, pub.publication_id, null]);
    const page = (await get('finance')).json();
    assert.match(page.refusal, /category publication changed after this mapping/); assert.deepEqual([page.mapping.mapping_id, page.unmapped_sku_codes], [second.mapping_id, []]);
    const before = await counts(), id = randomUUID();
    await direct(insert(id, second.mapping_id, pub.publication_id), [[id, 3, 7]]); // positive control: the head publication binds
    await assert.rejects(() => direct(insert(id, second.mapping_id, older), [[id, 3, 7]]), /FinanceSkuCategoryPublicationNotHead/);
    await assert.rejects(async () => mapping.publish(await body({ publication_id: older }), ids.FinanceLead), refusal(409, /publication changed or unavailable/));
    assert.deepEqual(await counts(), before);
    const rebound = await mapping.publish(await body(), ids.FinanceLead);
    const again = await evaluate();
    assert.deepEqual([again.outcome_code, again.category_code, again.sku_mapping_id, again.publication_id], [5120, 7, rebound.mapping_id, pub.publication_id]);
    second = rebound;
  });

  await check('a mapping Finance published without the request\'s SKU names that SKU; an injected test resolver never claims a mapping', async () => {
    const partial = await mapping.publish(await body({ mappings: [{ sku_code: 4, category_code: 8 }] }), ids.FinanceLead);
    const receipt = await evaluate();
    assert.deepEqual([receipt.outcome_code, receipt.missing_inputs, receipt.category_code, receipt.sku_mapping_id], [5130, ['SKU 3 in the Finance-published SKU-to-category mapping'], null, null]);
    const page = await mapping.read(ids.finance);
    assert.deepEqual([page.mapping.mapping_id, page.refusal, page.unmapped_sku_codes.includes(3), page.unmapped_sku_codes.includes(4)], [partial.mapping_id, null, true, false]);
    const injected = await evaluate(createFinanceBreach(app, { resolveCategory: async () => 7 })); // synthetic seam, labelled: figures resolve, no mapping is named
    assert.deepEqual([injected.outcome_code, injected.category_code, injected.sku_mapping_id], [5120, 7, null]);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'C72 Finance SKU-to-category mapping publication, database guards and the default C60 resolver through composed HTTP and itam_app PostgreSQL; synthetic SKUs, categories and amounts only',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', stage, checks: results.length, results, failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null, stack: error.stack }));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([http?.close(), owner.end(), pool.end()]);
}
