// Real SQL and Fastify acceptance; explicit disposable local database only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import Fastify from 'fastify';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createEstatePortal } from '../../dist/services/estate-portal.js';
import { registerEstateRoutes } from '../../dist/http/routes/estate-routes.js';
import { createMovementDb, createAssetRegistryDb, readAssetMovements } from '../../dist/db/adapters/spine-adapters.js';
import { listAssets } from '../../dist/services/asset-registry.js';
import { birth, issue, returnAsset } from '../../dist/services/movement.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const db = createDbHandle(url.href);
const restricted = { ...db, query: (sql, params) => db.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  return tx.query(sql, params);
}), transaction: (work) => db.transaction(async (tx) => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");
  return work(tx);
}) };
const estate = createEstatePortal(restricted), app = Fastify();
const suffix = randomUUID();
const people = Object.fromEntries(['employee','other','empty','it','security','finance','leadership','sysadmin']
  .map((name) => [name, `estate-${name}-${suffix}`]));
const external = `ESTATE-HR-${suffix}`, firstLocation = randomUUID(), secondLocation = randomUUID();
const locationName = `Estate alpha ${suffix}`, reportedAsset = randomUUID(), heldAsset = randomUUID(), stockAsset = randomUUID(), nameOnlyAsset = randomUUID();
const results = [];
let active = 'setup';
registerEstateRoutes(app, { estate, resolvePerson: async (request) => {
  const role = request.headers['x-estate-fixture'];
  if (typeof role !== 'string' || !people[role]) throw new Error('Synthetic session absent');
  return people[role];
} });
async function check(name, work) { active = name; await work(); results.push({ name, result: 'PASS' }); }
async function get(path, actor = 'it', status = 200) {
  const response = await app.inject({ method: 'GET', url: path, headers: { 'x-estate-fixture': actor } });
  assert.equal(response.statusCode, status, `${path}: ${response.body}`);
  return response.json();
}
async function source(asset, row, employeeId, name = 'Synthetic employee name') {
  const data = Array(17).fill(null); data[15] = name; data[16] = employeeId;
  const staged = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
    row_payload,status_raw,site_raw,row_content_hash) VALUES ($1,$2,'Synthetic estate source',$3,$4,'In Use',$5,$1) RETURNING staging_row_id`,
  [suffix,randomUUID(),row,JSON.stringify(data),locationName]);
  await owner.query(`INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES ($1,$2,'[]',$3)`,
  [staged.rows[0].staging_row_id,asset,people.it]);
}
async function move(operation, asset, person = null) {
  const movement = createMovementDb(owner);
  const common = { asset_id: asset, action_code: operation === 'birth' ? 140 : operation === 'issue' ? 10 : 20,
    custodian_kind_code: person ? 10 : 20, custodian_person_id: person, custodian_location_id: person ? null : firstLocation,
    actor_kind_code: 10, actor_id: people.it, origin_system_code: 10, movement_kind_code: operation === 'birth' ? 30 : 10,
    event_at: new Date().toISOString(), attribute_delta: null };
  return operation === 'birth' ? birth(movement,common)
    : operation === 'issue' ? issue(movement,{ ...common,from_state_code: 110 })
    : returnAsset(movement,{ ...common,from_state_code: 120 });
}

try {
  await owner.connect();
  for (const [name,id] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,
      office_city,date_of_joining) VALUES ($1,$2,$3,'Acceptance',$4,'active','Estate city','2026-09-01')`,
    [id,name === 'employee' ? external : `${external}-${name}`,`Estate ${name}`,`estate-${name}-${suffix}@example.invalid`]);
  }
  for (const [name,role] of Object.entries({ it:10,finance:40,security:50,leadership:60,sysadmin:70 })) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,$2)', [people[name],role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=clock_timestamp(),status='ok'`);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status,error,records_synced)
    VALUES ($1,NULL,'failed','password=private-fixture',NULL)`, [`estate-source-${suffix}`]);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES ($1,$2,$3),($4,$5,$3)',
    [firstLocation,locationName,'Estate city',secondLocation,`Estate empty ${suffix}`]);
  for (const [id,label] of [[reportedAsset,'Reported'],[heldAsset,'Held'],[stockAsset,'Stock'],[nameOnlyAsset,'Name only']]) {
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,purchase_date,warranty_until)
      VALUES ($1,$2,$3,10,true,false,true,$4::date,$5::date)`, [id,`ESTATE-${label}-${suffix}`,`ESTATE-${id}`,
      id === stockAsset ? '2026-01-01' : null,id === stockAsset ? '2027-01-02' : null]);
  }
  await source(reportedAsset,1,external); await source(reportedAsset,2,external); await source(heldAsset,3,external);
  await source(nameOnlyAsset,4,`${external}-wrong`,'Estate employee Acceptance');
  await move('birth',heldAsset); const issued = await move('issue',heldAsset,people.employee); await move('birth',stockAsset);
  const seatEvent = randomUUID();
  await owner.query(`INSERT INTO licence_seat_event(event_id,event_kind_code,product_id,person_id,event_at,recorded_at)
    VALUES ($1,999,$2,$3,clock_timestamp(),clock_timestamp())`, [seatEvent,`estate-product-${suffix}`,people.employee]);
  await owner.query(`INSERT INTO licence_seat_current(product_id,person_id,vendor_seat_external_id,assigned_at,
    assignment_source_code,seat_state_code,last_event_id) VALUES ($1,$2,$3,clock_timestamp(),999,999,$4)`,
  [`estate-product-${suffix}`,people.employee,`estate-seat-${suffix}`,seatEvent]);
  await owner.query(`INSERT INTO people_movement_event(event_id,person_id,event_type,payload,detected_at)
    VALUES ($1,$2,'joiner',$3,clock_timestamp())`, [randomUUID(),people.employee,JSON.stringify({ private_payload: 'must-not-leak' })]);
  for (const [action,entityType,entity] of [[140,30,heldAsset],[110,20,people.it]]) {
    await owner.query(`INSERT INTO audit_event(event_id,actor_kind_code,actor_person_id,action_code,entity_type_code,entity_id,event_at,recorded_at,delta)
      VALUES ($1,10,$2,$3,$4,$5,clock_timestamp(),clock_timestamp(),$6)`,
    [randomUUID(),people.it,action,entityType,entity,JSON.stringify({ after: { private_payload: 'must-not-leak' } })]);
  }

  await check('directory uses actual HR rows with stable pagination and exact filters', async () => {
    const path = `/api/people?q=${encodeURIComponent(suffix)}&limit=2`;
    let response = await get(path), seen = [];
    const total = response.total;
    while (true) {
      seen.push(...response.items.map((item) => item.person_id));
      if (!response.next_cursor) break;
      response = await get(`${path}&after=${response.next_cursor}`);
    }
    assert.equal(total,8); assert.equal(new Set(seen).size,8); assert.equal(seen.length,8);
    const filtered = await get(`/api/people?q=${external}&city=Estate%20city&status=active`);
    assert.equal(filtered.total,8); assert.equal(filtered.items.find((item) => item.person_id === people.employee).date_of_joining,'2026-09-01');
    await get(`/api/people?q=changed&after=${(await get(path)).next_cursor}`,'it',400);
  });
  await check('own holdings need no directory role and keep every reported source link apart from observed custody', async () => {
    const response = await get(`/api/people/${people.employee}/holdings`,'employee');
    assert.equal(response.total,3); assert.equal(response.source_assignment_match,'exact_employee_id');
    const reported = response.items.find((item) => item.asset_id === reportedAsset), held = response.items.find((item) => item.asset_id === heldAsset);
    assert.equal(reported.held_by_person,false); assert.equal(reported.verified_custody,false); assert.equal(reported.state_code,null);
    assert.equal(reported.workbook_reported_assignment,true); assert.equal(reported.source_links.length,2);
    assert.deepEqual(reported.source_links.map((row) => row.sheet_row_number),[1,2]);
    assert.ok(reported.source_links.every((row) => row.staging_row_id && row.file_digest === suffix && row.imported_at));
    assert.equal(held.held_by_person,true); assert.equal(held.verified_custody,true); assert.equal(held.custody_movement_id,issued.movement_id);
    assert.equal(response.items.filter((item) => item.kind === 'licence').length,1);
    assert.equal(response.items.some((item) => item.asset_id === nameOnlyAsset),false);
    assert.equal(JSON.stringify(response).includes('row_payload'),false);
    const empty = await get(`/api/people/${people.empty}/holdings`,'empty');
    assert.equal(empty.total,0); assert.equal(empty.software_basis,'recorded_seats_only');
    await get(`/api/people/${people.other}/holdings`,'employee',403);
    await get('/api/people','employee',403);
    await get('/api/people','security'); await get('/api/people','finance',403); await get('/api/people','sysadmin');
  });
  await check('register search filters actual SQL without treating wildcard characters as patterns', async () => {
    const registry = createAssetRegistryDb(restricted);
    const all = await listAssets(registry, { limit: 50, q: suffix });
    assert.equal(all.rows.length, 4);
    const available = await listAssets(registry, { limit: 50, q: suffix, state_code: 110, asset_class_code: 10 });
    assert.deepEqual(available.rows.map(row => row.asset_id), [stockAsset]);
    assert.equal((await listAssets(registry, { limit: 50, q: '%' })).rows.length, 0);
    assert.equal((await listAssets(registry, { limit: 50, q: `ESTATE-held-${suffix}` })).rows[0].asset_id, heldAsset);
    assert.deepEqual((await listAssets(registry, { limit: 50, q: suffix, holder_kind: 'person' })).rows.map(row => row.asset_id), [heldAsset]);
    assert.deepEqual((await listAssets(registry, { limit: 50, q: suffix, holder_kind: 'location', location_id: firstLocation, verified_custody: true })).rows.map(row => row.asset_id), [stockAsset]);
    const missingState = await listAssets(registry, { limit: 50, q: suffix, custody_state_missing: true });
    assert.ok(missingState.rows.some(row => row.asset_id === reportedAsset));
    assert.ok(missingState.rows.every(row => row.state_code === null));
    assert.ok((await listAssets(registry, { limit: 50, q: suffix, custody_state_missing: false })).rows.every(row => row.state_code !== null));
    const unverified = await listAssets(registry, { limit: 50, q: suffix, verified_custody: false, configuration: 'missing', inspection: 'missing', scan: 'missing', purchase_year: 'unknown' });
    assert.deepEqual(new Set(unverified.rows.map(row => row.asset_id)), new Set([reportedAsset, nameOnlyAsset]));
    assert.equal((await listAssets(registry, { limit: 50, q: suffix, scan: 'recorded' })).rows.length, 0);
    const purchased = await listAssets(registry, { limit: 50, q: suffix, purchase_year: '2026' });
    assert.equal(purchased.rows.length, 1);
    assert.equal(purchased.rows[0].purchase_date, '2026-01-01');
    assert.equal(purchased.rows[0].warranty_until, '2027-01-02');
    assert.equal(all.rows.find(row => row.asset_id === heldAsset).register_facts.holder, 'Estate employee Acceptance');
    assert.equal(all.rows.find(row => row.asset_id === heldAsset).register_facts.verified_custody, true);
    assert.equal(all.rows.find(row => row.asset_id === reportedAsset).register_facts.holder, null);
    assert.equal(all.rows.find(row => row.asset_id === reportedAsset).register_facts.scan_at, null);
    assert.ok(all.filter_groups.find(group => group.id === 'custody').options.some(option => option.value === 'state_code:110'));
    assert.ok(all.filter_groups.find(group => group.id === 'age').options.some(option => option.value === 'purchase_year:unknown'));
  });
  await check('register multi-select unions, intersecting cuts and keyset paging on real PostgreSQL', async () => {
    const registry = createAssetRegistryDb(restricted);
    await owner.query('UPDATE asset SET asset_class_code=20 WHERE asset_id=$1', [nameOnlyAsset]);
    try {
      const all = await listAssets(registry, { limit: 50, q: suffix });
      const ids = rows => rows.map(row => row.asset_id).sort();
      const choices = {
        asset_class_code: [10, 20], purchase_year: ['2026', 'unknown'], holder_kind: ['person', 'location', 'unrecorded'],
        configuration: ['recorded', 'missing'], inspection: ['recorded', 'missing'], scan: ['recorded', 'missing'],
        verified_custody: [true, false], custody_state_missing: [true, false],
      };
      assert.equal(all.rows.length, 4);
      for (const [field, values] of Object.entries(choices)) {
        const union = await listAssets(registry, { limit: 50, q: suffix, [field]: values });
        assert.deepEqual(ids(union.rows), ids(all.rows), field);
      }
      const stateUnion = await listAssets(registry, { limit: 50, q: suffix, state_code: [110, 120] });
      assert.deepEqual(ids(stateUnion.rows), [heldAsset, stockAsset].sort());
      const narrowed = await listAssets(registry, { limit: 50, q: suffix, ...choices,
        holder_kind: ['person', 'location'], purchase_year: ['2026'] });
      assert.deepEqual(ids(narrowed.rows), [stockAsset]);
      const paged = []; let after;
      do {
        const page = await listAssets(registry, { limit: 1, q: suffix, ...choices, ...(after ? { after } : {}) });
        paged.push(...page.rows); after = page.next_cursor;
      } while (after);
      assert.deepEqual(ids(paged), ids(all.rows));
      assert.equal(new Set(ids(paged)).size, 4);
    } finally { await owner.query('UPDATE asset SET asset_class_code=10 WHERE asset_id=$1', [nameOnlyAsset]); }
  });
  await check('database refuses duplicate HR identity and preserves exact source assignment', async () => {
    await assert.rejects(() => owner.query('UPDATE people_employee SET hrms_employee_id=$2 WHERE person_id=$1',
      [people.other,external]), error => error.code === '23505' && error.constraint === 'people_employee_hrms_identity_uq');
    const response = await get(`/api/people/${people.employee}/holdings`,'employee');
    assert.equal(response.source_assignment_match,'exact_employee_id'); assert.equal(response.total,3);
    assert.equal(response.items.find(item => item.asset_id === reportedAsset).verified_custody,false);
  });
  await check('location stock separates workbook reports from physically observed stock with explicit empty locations', async () => {
    const locations = await get(`/api/locations?q=${suffix}`); assert.equal(locations.total,2);
    const first = locations.items.find((item) => item.location_id === firstLocation);
    assert.equal(first.verified_asset_count,1); assert.equal(first.workbook_reported_rows,4);
    const detail = await get(`/api/locations/${firstLocation}`); assert.equal(detail.workbook_reported_assets,3);
    assert.deepEqual(detail.state_counts,[{ state_code:110,verified_asset_count:1,unverified_ledger_count:0 }]);
    const stock = await get(`/api/locations/${firstLocation}/stock`); assert.equal(stock.total,4);
    assert.equal(stock.items.find((item) => item.asset_id === heldAsset).verified_custody,false);
    assert.equal(stock.items.find((item) => item.asset_id === stockAsset).verified_custody,true);
    assert.equal(stock.items.find((item) => item.asset_id === reportedAsset).source_links.length,2);
    assert.equal((await get(`/api/locations/${secondLocation}/stock`)).total,0);
    await get(`/api/locations/${randomUUID()}`,'it',404); await get('/api/locations','employee',403);
  });
  await check('person history includes their issue and return, without raw HR or vendor payloads', async () => {
    const returned = await move('return',heldAsset);
    const history = await get(`/api/people/${people.employee}/history`,'employee');
    assert.ok(history.items.some((item) => item.event_id === issued.movement_id));
    assert.ok(history.items.some((item) => item.event_id === returned.movement_id));
    assert.ok(history.items.some((item) => item.kind === 'people'));
    assert.ok(history.items.some((item) => item.kind === 'licence'));
    assert.equal(JSON.stringify(history).includes('must-not-leak'),false);
    assert.equal((await get(`/api/people/${people.employee}/holdings`,'employee')).items.some(item => item.asset_id === heldAsset),false,
      'returned custody supersedes the historical workbook assignment');
  });
  await check('operational aggregates reconcile to SQL and never expose private source rows', async () => {
    const summary = await get('/api/estate/summary','finance');
    const expected = (await owner.query('SELECT count(*)::int AS count FROM asset WHERE active AND merged_into_id IS NULL')).rows[0].count;
    assert.equal(summary.active_registered_assets,expected);
    assert.equal(summary.verified_custody_assets+summary.unverified_custody_assets,expected);
    assert.equal(summary.asset_breakdown.reduce((sum,row) => sum+row.count,0),expected);
    assert.equal(summary.register_basis,'active_registered_assets');
    assert.equal(JSON.stringify(summary).includes(people.employee),false);
    assert.equal(JSON.stringify(summary).includes('staging_row_id'),false);
    await get('/api/estate/summary','leadership'); await get('/api/estate/summary','employee',403); await get('/api/estate/summary','sysadmin');
  });
  await check('audit lists are scoped, paginated metadata; Admin sees operational and admin actions', async () => {
    const audit = await get(`/api/audit/events?actor_person_id=${people.it}`);
    assert.equal(audit.total,2); assert.equal(JSON.stringify(audit).includes('must-not-leak'),false);
    assert.ok(audit.items.every((item) => item.actor_kind_code === 10 && item.actor_name));
    assert.ok(audit.items.every((item) => item.changed_fields.includes('private_payload')));
    const admin = await get(`/api/audit/events?actor_person_id=${people.it}`,'sysadmin'); assert.equal(admin.total, audit.total); assert.ok(admin.items.some(row => row.action_code !== 110));
    await get('/api/audit/events','finance',403); await get('/api/audit/events','employee',403);
  });
  await check('sync read exposes bounded health evidence without logging secrets or inventing unknown thresholds', async () => {
    const state = await get('/api/sync/status','sysadmin');
    const source = state.items.find((row) => row.source === `estate-source-${suffix}`);
    assert.equal(source.has_error,true); assert.equal(source.freshness,'unknown'); assert.equal(source.age_seconds,null); assert.equal(source.maximum_age_seconds,null);
    assert.equal(JSON.stringify(state).includes('password'),false);
    const hr = state.items.find((row) => row.source === 'hrms.employee_master'); assert.equal(hr.freshness,'fresh'); assert.equal(hr.maximum_age_seconds,86400);
    await get('/api/sync/status','security',403);
  });
  await check('permissions and HR freshness are revalidated on every read', async () => {
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10',[people.it]);
    try { await get('/api/people','it',403); } finally { await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1 AND role_code=10',[people.it]); }
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    try { await get('/api/people','it',403); await get(`/api/people/${people.employee}/holdings`,'employee',403); }
    finally { await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'"); }
    await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1",[people.employee]);
    try { await get(`/api/people/${people.employee}/holdings`,'employee',403); }
    finally { await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1",[people.employee]); }
  });
  await check('asset movement history preserves full ordered correction and imported rows under app role', async () => {
    const historyAsset = randomUUID();
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES ($1,$2,10,true,false,true)`, [historyAsset,`ESTATE-HISTORY-${suffix}`]);
    const original = randomUUID(), correction = randomUUID(), unknown = randomUUID();
    const [later, earlier] = [randomUUID(), randomUUID()].sort();
    for (const [id, eventAt, corrected, kind, delta] of [
      [original, '2025-01-01T00:00:00Z', null, 10, null],
      [correction, '2025-01-01T00:00:00Z', original, 40, { model: 'Corrected fixture' }],
      [earlier, '2025-01-02T00:00:00.000001Z', null, 10, null],
      [later, '2025-01-02T00:00:00.000002Z', null, 10, null],
      [unknown, null, null, 30, null],
    ]) {
      await owner.query(`INSERT INTO movement(movement_id,asset_id,from_state_code,to_state_code,action_code,
        custodian_kind_code,custodian_location_id,actor_kind_code,actor_id,origin_system_code,movement_kind_code,
        event_at,corrects_movement_id,attribute_delta)
        VALUES ($1,$2,NULL,110,140,20,$3,10,$4,40,$5,$6,$7,$8)`,
      [id,historyAsset,firstLocation,people.it,kind,eventAt,corrected,delta]);
    }
    const rows = await readAssetMovements(restricted, historyAsset);
    assert.deepEqual(rows.map(row => row.movement_id), [original, correction].sort().concat(earlier, later, unknown));
    assert.equal(rows.find(row => row.movement_id === correction).corrects_movement_id, original);
    assert.deepEqual(rows.find(row => row.movement_id === correction).attribute_delta, { model: 'Corrected fixture' });
    assert.equal(rows.at(-1).event_at, null);
    assert.ok(rows.every(row => row.asset_id === historyAsset));
    assert.deepEqual(await readAssetMovements(restricted, randomUUID()), []);
  });
  process.stdout.write(`${JSON.stringify({ result:'PASS',checks:results.length,results },null,2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ result:'FAIL',check:active,message:error.message,code:error.code,detail:error.detail,where:error.where },null,2)}\n`);
  process.exitCode=1;
} finally { await app.close(); await db.end(); await owner.end(); }
