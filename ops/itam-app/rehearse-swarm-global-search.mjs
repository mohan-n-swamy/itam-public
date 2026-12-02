// Global shell search against a disposable PostgreSQL database only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createGlobalSearchDb } from '../../dist/db/adapters/global-search-adapters.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { createAssetRegistryDb } from '../../dist/db/adapters/spine-adapters.js';
import { globalSearch } from '../../dist/services/global-search.js';
import { getAsset } from '../../dist/services/asset-registry.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';
import { readPortalRequest, submitPortalRequest } from '../../dist/services/request-workflow.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_global_search_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const asApp = work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
});
const app = { query: (sql, params) => asApp(tx => tx.query(sql, params)), transaction: asApp, end: () => pool.end() };
const searchDb = createGlobalSearchDb(app);
const requestDb = createRequestPortalDb(app);
const assetDb = createAssetRegistryDb(app);
const suffix = randomUUID();
const people = Object.fromEntries(['it', 'security', 'owner', 'other', 'manager', 'hiring']
  .map(name => [name, `search-${name}-${suffix}`]));
const assets = Object.fromEntries(['tag', 'serial', 'same', 'inactive', 'sink', 'merged']
  .map(name => [name, randomUUID()]));
const results = [];
let activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; await work(); results.push({ name, result: 'PASS' }); };
const search = (person_id, query) => globalSearch(searchDb, { person_id, query });
const actor = person => ({ actor_employee_id: person, actor_role: 'requester', actor_role_code: 20, origin_system_code: 10 });
async function follow(personId, found) {
  if (found.kind === 'request') {
    const detail = await readPortalRequest(requestDb, found.request_id, personId);
    assert.equal(detail?.request.request_id, found.request_id);
    return;
  }
  const roles = (await app.query(`SELECT COALESCE(array_agg(role_code) FILTER (WHERE revoked_at IS NULL),'{}'::smallint[]) roles
    FROM auth_role_member WHERE person_id=$1`, [personId])).rows[0].roles.map(Number);
  const allowed = await authorizeRoute(app, { personId, roles }, {
    routeOptions: { url: '/api/assets/:assetId' }, method: 'GET', params: { assetId: found.asset_id }, query: {}, body: {},
  });
  assert.equal(allowed, true);
  assert.equal((await getAsset(assetDb, { asset_id: found.asset_id }))?.asset_id, found.asset_id);
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 35')).rows[0].n, 35);
  const dbx = Object.fromEntries(Object.keys(people).map(name => [name, `SEARCH-${name}-${suffix}`]));
  for (const name of Object.keys(people)) await owner.query(`INSERT INTO people_employee
    (person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city,date_of_joining,manager_hrms_id)
    VALUES($1,$2,$3,'Fixture',$4,'active','Bengaluru',CURRENT_DATE,$5)`,
  [people[name], dbx[name], name, `${name}-${suffix}@example.invalid`, name === 'owner' ? dbx.manager : null]);
  for (const [person, role] of [[people.it, 10], [people.security, 50]])
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES
    ('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source)
    DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);

  const addAsset = (id, tag, serial, active = true, merged = null) => owner.query(`INSERT INTO asset
    (asset_id,asset_tag,serial_number,asset_class_code,person_issuable,location_bound,data_bearing,active,merged_into_id)
    VALUES($1,$2,$3,10,true,false,false,$4,$5)`, [id, tag, serial, active, merged]);
  await addAsset(assets.tag, 'AMBIG-01', 'TAG-SERIAL-ONLY');
  await addAsset(assets.serial, 'SERIAL-TAG-ONLY', 'ambig 01');
  await addAsset(assets.same, 'SAME-01', 'same 01');
  await addAsset(assets.inactive, 'INACTIVE-01', 'inactive 01', false);
  await addAsset(assets.sink, 'SINK-01', 'sink 01');
  await addAsset(assets.merged, 'MERGED-01', 'merged 01', true, assets.sink);

  const ownerRequest = await submitPortalRequest(requestDb, { idempotency_key: randomUUID(),
    requester_employee_id: people.owner, trigger_code: 30, sku_code: null, platform_choice: null,
    actor: actor(people.owner) });
  const hiringRequest = await submitPortalRequest(requestDb, { idempotency_key: randomUUID(),
    requester_employee_id: people.it, trigger_code: 30, sku_code: null, platform_choice: null,
    beneficiary: { full_name: 'Search Joiner', start_date: '2026-09-15', role_text: 'Operations',
      level_text: '3A', location_text: 'Bengaluru', hiring_manager_person_id: people.hiring }, actor: actor(people.it) });

  await check('roleless request owner and named hiring manager see only their exact request reference', async () => {
    const ownerFound = await search(people.owner, ownerRequest.request.request_ref);
    const hiringFound = await search(people.hiring, hiringRequest.request.request_ref);
    assert.deepEqual(ownerFound, [{ kind: 'request', request_id: ownerRequest.request.request_id }]);
    assert.deepEqual(hiringFound, [{ kind: 'request', request_id: hiringRequest.request.request_id }]);
    await follow(people.owner, ownerFound[0]);
    await follow(people.hiring, hiringFound[0]);
    assert.deepEqual(await search(people.other, ownerRequest.request.request_ref), []);
    assert.deepEqual(await search(people.other, hiringRequest.request.request_ref), []);
  });

  await check('roleless authenticated people never discover assets', async () => {
    assert.deepEqual(await search(people.owner, 'AMBIG-01'), []);
    assert.deepEqual(await search(people.other, 'SAME-01'), []);
  });

  await check('IT and Security get exact normalized asset matches, dedupe, and explicit ambiguity', async () => {
    const ambiguous = [{ kind: 'asset', asset_id: assets.tag }, { kind: 'asset', asset_id: assets.serial }];
    assert.deepEqual(await search(people.it, 'AMBIG-01'), ambiguous);
    assert.deepEqual(await search(people.security, 'AMBIG-01'), ambiguous);
    assert.deepEqual(await search(people.it, 'SAME-01'), [{ kind: 'asset', asset_id: assets.same }]);
    for (const result of ambiguous) await follow(people.it, result);
    for (const result of ambiguous) await follow(people.security, result);
  });

  await check('substring, unknown, inactive and merged searches return honest empty results', async () => {
    for (const query of ['AMBIG', 'unknown-value', 'INACTIVE-01', 'MERGED-01'])
      assert.deepEqual(await search(people.it, query), []);
  });

  await check('revoked asset role is rechecked inside the exact asset statement', async () => {
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=50', [people.security]);
    assert.deepEqual(await search(people.security, 'AMBIG-01'), []);
  });

  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'global search under actual itam_app PostgreSQL role',
    checks: results.length, results }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.message, sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled([owner.end(), pool.end()]); }
