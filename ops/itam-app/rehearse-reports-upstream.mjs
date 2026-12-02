// R15/R29/R31 through the real report portal and HTTP routes under itam_app on a disposable local
// PostgreSQL clone only. Fixtures are synthetic owner-role inserts; nothing here is a business fact.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { indiaToday } from '../../dist/shared/india-time.js';
import { createReportPortal } from '../../dist/services/report-portal.js';
import { registerReportRoutes } from '../../dist/http/routes/report-routes.js';
import { createReportEngineTx } from '../../dist/db/adapters/report-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_reports_upstream_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const appRole = { ...pool, transaction: work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  // Role proof runs after the work: the portal sets its isolation level first, which PostgreSQL refuses after any query.
  const out = await work(tx);
  readOnly.push((await tx.query('SHOW transaction_read_only')).rows[0].transaction_read_only);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return out;
}) };
const readOnly = [];
const suffix = randomUUID();
const people = Object.fromEntries(['it', 'finance', 'leadership', 'security', 'employee', 'builder', 'hod'].map(name => [name, `rup-${name}-${suffix}`]));
const DEPARTMENT = `Reports Upstream ${suffix}`, VENDOR = `Upstream Vendor ${suffix}`, PROVIDER = `Upstream Cover ${suffix}`, PRODUCT = `rup-product-${suffix}`;
const today = indiaToday();
const day = offset => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
const results = [];
let stage = 'setup';
const check = async (name, work) => { stage = name; await work(); results.push({ name, result: 'PASS' }); };

const portal = createReportPortal({ db: appRole, bindEngine: createReportEngineTx });
const app = Fastify();
registerReportRoutes(app, { reports: portal, resolvePerson: async request => {
  const who = request.headers['x-rup-fixture'];
  if (typeof who !== 'string' || !people[who]) throw new Error('Synthetic session absent');
  return people[who];
} });
const post = async (path, who, payload, status = 200) => {
  const response = await app.inject({ method: 'POST', url: path, headers: { 'x-rup-fixture': who }, payload });
  assert.equal(response.statusCode, status, response.body);
  return path.endsWith('.csv') && status === 200 ? response.body : response.json();
};
const parts = figure => JSON.parse(figure.key);
const find = (result, ...wanted) => result.figures.find(figure => wanted.every(text => parts(figure).includes(text)));
const refused = name => error => { assert.equal(error.name, name); assert.equal(error.statusCode, 403); return true; };

async function document(type) {
  const doc = randomUUID(), audit = randomUUID(), body = Buffer.from('Synthetic report source'), hash = createHash('sha256').update(body).digest('hex');
  await owner.query('BEGIN');
  try {
    await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
      VALUES($1,10,$2,380,380,$3,clock_timestamp(),clock_timestamp(),'{}')`, [audit, people.it, doc]);
    await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,currency,uploaded_by_person_id,recorded_at,is_financial)
      VALUES($1,$3,'Synthetic report source',NULL,$2,clock_timestamp(),false)`, [doc, people.it, type]);
    await owner.query(`INSERT INTO document_blob(document_id,upload_key,input_hash,sha256,byte_length,content_type,file_name,audit_event_id)
      VALUES($1,$2,$3,$3,$4,'application/pdf','fixture.pdf',$5)`, [doc, randomUUID(), hash, body.length, audit]);
    // The schema refuses an untagged document; tag it as supporting evidence (role 10) of a synthetic contract (entity type 50).
    await owner.query('INSERT INTO document_tag(document_id,entity_type_code,entity_id,tag_role_code,recorded_at) VALUES($1,50,$2,10,clock_timestamp())', [doc, randomUUID()]);
    await owner.query('COMMIT'); return doc;
  } catch (error) { await owner.query('ROLLBACK'); throw error; }
}
async function contract(reference, type, starts, ends, vendor, previous = null, contractId = randomUUID()) {
  const period = randomUUID();
  await owner.query(`INSERT INTO procurement_contract_period(period_id,contract_id,previous_period_id,vendor_id,vendor_event_id,reference,contract_type,starts_on,ends_on,
      notice_days,value_paise,currency,auto_renew,owner_person_id,document_id,conditions,actor_person_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,30,77700,'INR',false,$10,$11,'Synthetic conditions',$10)`,
  [period, contractId, previous, vendor.vendor_id, vendor.event_id, reference, type, starts, ends, people.it, await document(50)]);
  return { period, contractId };
}
async function evaluation(requestId, at, selected) {
  await owner.query('BEGIN');
  try {
    for (let rung = 0; rung <= selected; rung += 1) await owner.query(`INSERT INTO request_fulfilment_rung(request_id,evaluated_at,rung,outcome,refusal_reason)
      VALUES($1,$2,$3,$4,$5)`, [requestId, at, rung, rung === selected ? 'selected' : 'refused', rung === selected ? null : `synthetic_rung_${rung}: ruled out in rehearsal`]);
    await owner.query('COMMIT');
  } catch (error) { await owner.query('ROLLBACK'); throw error; }
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 48')).rows[0].n, 48);
  for (const [index, name] of Object.keys(people).entries()) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,
      status,office_city,date_of_joining,departments_hierarchy,designation) VALUES($1,$2,$3,'Rehearsal',$4,'active','Reports City','2026-01-01',$5,$6)`,
  [people[name], `RUP-${suffix}-${index}`, `Upstream ${name}`, `rup-${name}-${suffix}@example.invalid`, DEPARTMENT, name === 'builder' ? 'Software Engineer' : 'Analyst']);
  for (const [name, role] of Object.entries({ it: 10, finance: 40, leadership: 60, security: 50 })) await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [people[name], role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT (source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status=EXCLUDED.status`);

  await check('catalogue lists R15, R29 and R31 as computable and keeps blocked reports omitted with their reasons', async () => {
    const catalogue = await portal.catalogue(people.it), by = code => catalogue.reports.find(entry => entry.report_code === code);
    for (const code of ['R15', 'R18', 'R20', 'R22', 'R29', 'R31']) assert.deepEqual([by(code).availability, by(code).omission_reason], ['computable', null]);
    for (const code of ['R5', 'R6', 'R7', 'R8', 'R9', 'R13', 'R14', 'R23', 'R28', 'R30']) {
      assert.equal(by(code).availability, 'omitted'); assert.ok(by(code).omission_reason);
    }
  });

  await check('absent sources are stated omissions under the app role, never zero figures', async () => {
    for (const [code, dimensions] of [['R15', [{ dimension: 'vendor', value: VENDOR }]], ['R29', [{ dimension: 'department', value: DEPARTMENT }]], ['R31', [{ dimension: 'department', value: DEPARTMENT }]]]) {
      const result = await portal.run({ report_code: code, as_of: today, dimensions }, people.it);
      assert.deepEqual(result.figures, [], code);
      assert.ok(result.omissions.some(o => o.marker.startsWith('source:') && /no zero was emitted/.test(o.reason)), code);
    }
  });

  await check('R15 reads head contract periods, open coverage and current licence terms with run, drilldown and CSV parity and no money', async () => {
    const vendor = { vendor_id: randomUUID(), event_id: randomUUID() };
    await owner.query(`INSERT INTO procurement_vendor_event(event_id,vendor_id,state_code,legal_name,category,contact,escalation_contact,payment_terms,service_terms,
        warranty_counterparty,owner_person_id,reason,actor_person_id) VALUES($1,$2,1010,$3,'services','c','e','net 30','standard',false,$4,'Synthetic vendor',$4)`,
    [vendor.event_id, vendor.vendor_id, VENDOR, people.it]);
    const due = await contract(`RUP-AMC-${suffix}`, 'AMC', day(-300), day(10), vendor);
    const old = await contract(`RUP-ISP-OLD-${suffix}`, 'ISP', day(-400), day(-36), vendor);
    const renewed = await contract(`RUP-ISP-NEW-${suffix}`, 'ISP', day(-35), day(330), vendor, old.period, old.contractId);
    const cancelled = await contract(`RUP-CANCELLED-${suffix}`, 'AMC', day(-100), day(100), vendor);
    await owner.query(`INSERT INTO procurement_contract_cancellation(period_id,cancelled_on,notice_action_code,evidence_document_id,reason,actor_person_id)
      VALUES($1,$2,20,$3,'Synthetic cancellation',$4)`, [cancelled.period, today, await document(50), people.it]);
    const asset = randomUUID(), openCover = randomUUID(), liveCover = randomUUID(), closedCover = randomUUID();
    await owner.query('INSERT INTO asset(asset_id,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing) VALUES($1,$2,10,true,false,false)', [asset, `RUP-${suffix.slice(0, 8).toUpperCase()}`]);
    // Staggered clocks on one asset (M06): an ended row beside a live one, so an ended row may claim nothing about succession.
    for (const [id, type, until] of [[openCover, 10, day(-5)], [liveCover, 20, day(300)], [closedCover, 10, day(400)]]) await owner.query(`INSERT INTO coverage(coverage_id,asset_id,coverage_type_code,provider_name,coverage_until,
        cost_paise,source_code,confirmed_by_person_id,recorded_at,valid_from) VALUES($1,$2,$3,$4,$5,55500,10,$6,clock_timestamp(),clock_timestamp())`, [id, asset, type, PROVIDER, until, people.it]);
    await owner.query('UPDATE coverage SET valid_to=clock_timestamp() WHERE coverage_id=$1', [closedCover]);
    const event = randomUUID();
    await owner.query(`INSERT INTO software_product_event(event_id,product_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code,reason,actor_person_id,event_at,recorded_at)
      VALUES($1,$2,'Upstream Editor','fixture-vendor','Fixture vendor',$3,'editor','none','IN','none','manual',1210,10,'Synthetic report fixture',$3,clock_timestamp(),clock_timestamp())`, [event, PRODUCT, people.it]);
    await owner.query(`INSERT INTO software_product_current(product_id,last_event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code)
      SELECT product_id,event_id,product_name,vendor_id,vendor_name,business_owner_person_id,category,data_processing,data_residency,admin_api_capability,sso_position,state_code,record_status_code FROM software_product_event WHERE event_id=$1`, [event]);
    const terms = { older: randomUUID(), current: randomUUID() };
    for (const [id, end, age] of [[terms.older, day(-1), '2 days'], [terms.current, day(200), '1 second']]) await owner.query(`INSERT INTO licence_product_term(product_term_id,product_id,term_start,
        term_end,renewal_type_code,auto_renew,notice_period_days,seats_contracted,valid_from,event_at,recorded_at) VALUES($1,$2,$3,$4,10,true,30,5,clock_timestamp()-$5::interval,clock_timestamp(),clock_timestamp())`,
    [id, PRODUCT, day(-365), end, age]);

    const byVendor = { report_code: 'R15', as_of: today, dimensions: [{ dimension: 'vendor', value: VENDOR }, { dimension: 'vendor', value: PROVIDER }] };
    const run = await post('/api/reports/run', 'finance', byVendor);
    const amc = find(run, 'Procurement contract period', 'AMC', 'Inside notice window'), isp = find(run, 'Procurement contract period', 'ISP', 'Upcoming');
    const cover = find(run, 'Device coverage', 'Ended'), live = find(run, 'Device coverage', 'Upcoming');
    assert.deepEqual([amc?.count, isp?.count, cover?.count, live?.count, run.figures.length], [1, 1, 1, 1, 4], JSON.stringify(run.figures));
    assert.ok(![...run.figures.map(f => f.key), ...run.evidence_rows.filter(row => row.fields.source === 'Device coverage').map(row => row.fields.due_state)].some(text => /Device coverage.*successor|^Ended without/.test(text)),
      'an ended coverage row beside a live one claims no successor verdict');
    const evidenceIds = run.evidence_rows.map(row => row.id).sort();
    assert.deepEqual(evidenceIds, [`Device coverage:${openCover}`, `Device coverage:${liveCover}`, `Procurement contract period:${due.period}`, `Procurement contract period:${renewed.period}`].sort());
    assert.ok(![old.period, cancelled.period, closedCover].some(id => JSON.stringify(run).includes(id)), 'renewed, cancelled and closed periods are not due');
    // serializeResult always declares amount_paise; the proof is that it is null and no evidence field is money.
    assert.ok(run.figures.every(figure => figure.amount_paise === null && figure.currency === null), 'no money figure in a non-money report');
    assert.ok(run.evidence_rows.every(row => Object.entries(row.fields).every(([key, value]) => !/paise|cost|value/i.test(key) && ![77700, 55500, '77700', '55500'].includes(value))), 'no money field in evidence');
    assert.ok(run.omissions.some(o => o.marker === 'slice:vendor:licence_term') && run.omissions.some(o => o.marker === 'money'));
    const drill = await post('/api/reports/drilldown', 'finance', { ...byVendor, figure_key: amc.key });
    assert.deepEqual([drill.total, drill.evidence_rows[0].id, drill.evidence_rows[0].fields.notice_by, drill.evidence_rows[0].fields.vendor_name_on_contract],
      [1, `Procurement contract period:${due.period}`, day(-20), VENDOR]);
    const csv = await post('/api/reports/export.csv', 'finance', byVendor);
    assert.ok(evidenceIds.every(id => csv.includes(id)) && !csv.includes(old.period) && csv.includes('OMITTED money'));

    const byProduct = await portal.run({ report_code: 'R15', as_of: today, dimensions: [{ dimension: 'software_product', value: PRODUCT }] }, people.it);
    assert.deepEqual(byProduct.evidence_rows.map(row => row.id), [`Licence term:${terms.current}`], 'only the current term per product is due');
    assert.deepEqual(parts(byProduct.figures[0]).slice(0, 4), ['Licence term', 'Upstream Editor', 'Upcoming', 'auto-renews']);
    const exactDay = await portal.run({ report_code: 'R15', as_of: today, dimensions: [{ dimension: 'vendor', value: VENDOR }, { dimension: 'time', value: day(10) }] }, people.it);
    assert.deepEqual(exactDay.evidence_rows.map(row => row.id), [`Procurement contract period:${due.period}`]);

    assert.ok((await portal.run(byVendor, people.it)).figures.length === 4, 'positive control: IT reads R15');
    for (const who of ['leadership', 'security']) await assert.rejects(() => portal.run(byVendor, people[who]), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(() => portal.drilldown({ ...byVendor, figure_key: amc.key }, people.leadership), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(() => portal.exportCsv(byVendor, people.security), refused('ReportSourceAccessRefusedError'));
    const historical = await portal.run({ ...byVendor, as_of: day(-1) }, people.it);
    assert.deepEqual([historical.figures, historical.omissions.map(o => o.marker)], [[], ['as_of']]);
  });

  await check('R29 shows the latest profile per person against HR designation, unclassified people included, with parity and restricted access', async () => {
    for (const [code, basis, corroborator, age] of [[10, 'declared', null, '2 days'], [50, 'evidenced', 'ticket:synthetic', '1 second']]) await owner.query(`INSERT INTO work_profile_row(profile_row_id,
        person_id,work_profile_code,basis,corroborator_ref,classifying_hod_person_id,established_on,recorded_at) VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp()-$8::interval)`,
    [randomUUID(), people.builder, code, basis, corroborator, people.hod, day(-2), age]);
    await owner.query('INSERT INTO work_profile_validation(validation_id,person_id,validated_on,actor_person_id,recorded_at) VALUES($1,$2,$3,$4,clock_timestamp())', [randomUUID(), people.builder, day(-1), people.hod]);
    const body = { report_code: 'R29', as_of: today, dimensions: [{ dimension: 'department', value: DEPARTMENT }] };
    const run = await post('/api/reports/run', 'leadership', body);
    const profile = find(run, 'Work profile', 'AI-assisted builder', 'evidenced'), unclassified = find(run, 'Work profile', 'Not classified');
    assert.deepEqual([profile?.count, unclassified?.count, find(run, 'Work profile', 'Light office')], [1, 6, undefined], JSON.stringify(run.figures));
    assert.deepEqual([find(run, 'HR designation', 'Software Engineer')?.count, find(run, 'HR designation', 'Analyst')?.count], [1, 6]);
    assert.deepEqual(run.omissions.map(o => o.marker), ['inflation_verdict', 'trend']);
    const drill = await post('/api/reports/drilldown', 'leadership', { ...body, figure_key: profile.key });
    assert.deepEqual([drill.total, drill.evidence_rows[0].fields.person_id, drill.evidence_rows[0].fields.work_profile_code, drill.evidence_rows[0].fields.last_validated_on, drill.evidence_rows[0].fields.designation_current],
      [1, people.builder, 50, day(-1), 'Software Engineer']);
    const csv = await post('/api/reports/export.csv', 'leadership', body);
    assert.ok(csv.includes(people.builder) && csv.includes('OMITTED inflation_verdict'));
    assert.equal((await portal.run(body, people.it)).figures.length, run.figures.length, 'positive control: IT reads R29');
    for (const who of ['finance', 'security']) await assert.rejects(() => portal.run(body, people[who]), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(() => portal.drilldown({ ...body, figure_key: profile.key }, people.finance), refused('ReportSourceAccessRefusedError'));
    await post('/api/reports/run', 'finance', body, 403);
    await assert.rejects(() => portal.run(body, people.employee), refused('ReportAccessRefusedError'));
    assert.deepEqual((await portal.run({ ...body, as_of: day(-1) }, people.it)).figures, []);
  });

  await check('R31 groups each request by its latest ladder verdict, honours a historical as-at and keeps purchase rungs out of the avoided figure', async () => {
    const requests = { upgraded: randomUUID(), purchased: randomUUID() }, earlier = new Date(Date.now() - 3 * 86400000);
    // Never before India midnight: as_of=day(-1) cuts off at the start of today IST, so `later` must stay on today.
    const later = new Date(Math.max(Date.parse(`${today}T00:00:00+05:30`), Date.now() - 60000));
    for (const id of Object.values(requests)) await owner.query('INSERT INTO request(request_id,idempotency_key,requester_employee_id,trigger_code,created_at) VALUES($1,$2,$3,50,$4)', [id, randomUUID(), people.employee, earlier]);
    await evaluation(requests.upgraded, earlier, 9); await evaluation(requests.upgraded, later, 2); await evaluation(requests.purchased, later, 9);
    const body = { report_code: 'R31', as_of: today, dimensions: [{ dimension: 'department', value: DEPARTMENT }] };
    const run = await post('/api/reports/run', 'finance', body);
    const upgrade = find(run, 'Rung 2: Component upgrade'), purchase = find(run, 'Rung 9: New purchase'), avoided = find(run, 'Latest ladder verdict below the purchase rungs (0-7)');
    assert.deepEqual([upgrade?.count, purchase?.count, avoided?.count, run.figures.length], [1, 1, 1, 3], JSON.stringify(run.figures));
    assert.deepEqual(run.omissions.map(o => o.marker), ['fulfilment_outcome', 'money']);
    const drill = await post('/api/reports/drilldown', 'finance', { ...body, figure_key: avoided.key });
    assert.deepEqual([drill.total, drill.evidence_rows[0].id, drill.evidence_rows[0].fields.selected_rung, drill.evidence_rows[0].fields.evaluations_recorded], [1, requests.upgraded, 2, 2]);
    assert.match(drill.evidence_rows[0].fields.event_at, /^\d{4}-\d{2}-\d{2}T.*Z$/);
    assert.match(drill.evidence_rows[0].fields.rungs_ruled_out, /^0 refused: synthetic_rung_0/);
    const csv = await post('/api/reports/export.csv', 'finance', body);
    assert.ok(Object.values(requests).every(id => csv.includes(id)) && csv.includes('OMITTED money'));
    const historical = await portal.run({ ...body, as_of: day(-1) }, people.leadership);
    assert.deepEqual([find(historical, 'Rung 9: New purchase')?.count, find(historical, 'Rung 2: Component upgrade'), historical.figures.length], [1, undefined, 1], 'before the re-evaluation the request stood at rung 9');
    assert.equal((await portal.run(body, people.it)).figures.length, 3, 'positive control: IT reads R31');
    await assert.rejects(() => portal.run(body, people.security), refused('ReportSourceAccessRefusedError'));
    await assert.rejects(() => portal.exportCsv(body, people.security), refused('ReportSourceAccessRefusedError'));
  });

  await check('bad input is a 4xx at the boundary and the read stays read-only', async () => {
    await post('/api/reports/run', 'it', { report_code: 'R15', as_of: 'today' }, 400);
    await post('/api/reports/run', 'it', { report_code: 'R15', as_of: today, dimensions: [{ dimension: 'colour', value: 'x' }] }, 400);
    assert.equal((await post('/api/reports/run', 'it', { report_code: 'R29', as_of: today, dimensions: [{ dimension: 'city', value: 'x' }] })).omissions[0].marker, 'slice:city');
    await post('/api/reports/drilldown', 'it', { report_code: 'R31', as_of: today, figure_key: '["not","a","figure"]' }, 404);
    const response = await app.inject({ method: 'POST', url: '/api/reports/run', payload: { report_code: 'R15', as_of: today } });
    assert.equal(response.statusCode, 401);
    // The proof is on the portal's own transactions: every one this file drove (catalogue, run, drilldown, CSV, refusals) reported READ ONLY.
    assert.ok(readOnly.length >= 10 && readOnly.every(mode => mode === 'on'), `portal transactions not all read-only: ${JSON.stringify(readOnly)}`);
    // An INSERT itam_app IS granted: positive control writes it, then the same statement in a portal-shaped transaction is refused for its mode alone.
    const insert = tx => tx.query('INSERT INTO itam.work_profile_validation(validation_id,person_id,validated_on,actor_person_id,recorded_at) VALUES($1,$2,$3,$2,clock_timestamp())', [randomUUID(), people.hod, today]);
    await pool.transaction(async tx => { await tx.query('SET LOCAL ROLE itam_app'); await insert(tx); });
    await assert.rejects(() => pool.transaction(async tx => { await tx.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); await tx.query('SET LOCAL ROLE itam_app'); await insert(tx); }),
      /cannot execute INSERT in a read-only transaction/);
  });

  process.stdout.write(`${JSON.stringify({ result: 'PASS', checks: results.length, results }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result: 'FAIL', check: stage, checks: results.length, results, message: error.message, code: error.code, detail: error.detail, where: error.where }, null, 2)}\n`);
  process.exitCode = 1;
} finally { await app.close(); await pool.end(); await owner.end().catch(() => {}); }
