// Disposable PostgreSQL acceptance: real Fastify/session/CSRF/adapters under itam_app.
// Synthetic identity issuance only; no mocked API data and no production credentials.
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createApp } from '../../dist/http/app.js';
import { createGoogleAuth, digest } from '../../dist/http/google-auth.js';
import { createIntakeDb } from '../../dist/db/adapters/intake-adapters.js';
import { getIntakeLocations, getIntakeContext } from '../../dist/services/intake.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit scratch URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_admin_read_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const transaction = work => pool.transaction(async tx => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
  const result = await work(tx);
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return result;
});
const db = { transaction, query: (sql, params) => transaction(tx => tx.query(sql, params)), end: () => pool.end() };
const suffix = randomUUID(), assetId = randomUUID(), locationId = randomUUID();
const people = Object.fromEntries(['admin', 'employee', 'finance', 'it'].map(name => [name, {
  id: `admin-read-${name}-${suffix}`, email: `${name}-${suffix}@example.invalid`,
  token: randomBytes(32).toString('base64url'), csrf: randomBytes(32).toString('base64url'),
}]));
const results = [], traffic = [];
let app, activeCheck = 'setup';
const check = async (name, work) => { activeCheck = name; try { await work(); results.push({name,result:'PASS'}); } catch(error) { results.push({name,result:'FAIL',failure:error.message}); } };
async function request(person, path, method = 'GET', payload) {
  const response = await app.inject({ method, url: path, payload, headers: {
    cookie: `__Host-itam-session=${person.token}`, 'x-csrf-token': person.csrf, origin:'http://localhost',
  } });
  let body; try { body = response.json(); } catch { body = response.body; }
  traffic.push({ actor: Object.keys(people).find(key => people[key] === person), method, path,
    status: response.statusCode, body });
  return { status: response.statusCode, body };
}
async function expect(person, path, status = 200, method = 'GET', payload) {
  const response = await request(person, path, method, payload);
  assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(response.body)}`);
  return response.body;
}
async function counts() {
  return (await owner.query(`SELECT (SELECT count(*) FROM audit_event)::int audit,
    (SELECT count(*) FROM movement)::int movement, (SELECT count(*) FROM asset)::int assets,
    (SELECT count(*) FROM request)::int requests`)).rows[0];
}
try {
  await owner.connect();
  for (const [name, person] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
      company_email,status,office_city,date_of_joining) VALUES($1,$1,'Synthetic admin read',$2,$3,'active','Bengaluru',CURRENT_DATE)`, [person.id,name,person.email]);
    await owner.query('INSERT INTO auth_google_identity(google_sub,person_id) VALUES($1,$1)', [person.id]);
    await owner.query(`INSERT INTO auth_session(token_hash,person_id,google_sub,email,csrf_token,expires_at)
      VALUES($1,$2,$2,$3,$4,clock_timestamp()+interval '1 hour')`, [digest(person.token),person.id,person.email,person.csrf]);
  }
  for (const [name, role] of [['admin',70],['finance',40],['it',10]])
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [people[name].id,role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query("INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,'Bengaluru')", [locationId,`Admin read fixture ${suffix}`]);
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,$3,10,true,false,true)`, [assetId,`ADMIN${suffix}`,`ADMIN-${suffix}`]);
  await transaction(tx => createMovementDb(tx).applyMovement({ asset_id:assetId,from_state_code:null,to_state_code:110,
    action_code:140,custodian_kind_code:20,custodian_person_id:null,custodian_location_id:locationId,
    actor_kind_code:10,actor_id:people.it.id,origin_system_code:10,movement_kind_code:30,
    event_at:new Date(),attribute_delta:null }));
  const noOidc = { exchange: async () => { throw Error('External OIDC forbidden'); }, verify: async () => { throw Error('External OIDC forbidden'); } };
  process.env.ITAM_DOCUMENT_ROOT = await mkdtemp('/private/tmp/itam-admin-read-documents-');
  app = createApp(db, createGoogleAuth(db, { clientId:'synthetic-only',clientSecret:'never-exchanged',origin:'http://localhost' }, noOidc));
  await app.ready();
  const today = (await owner.query("SELECT to_char(clock_timestamp() AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') today")).rows[0].today;
  const paths = [
    '/api/whoami', '/api/estate/summary', '/api/assets', `/api/assets/${assetId}`,
    `/api/assets/${assetId}/history`, `/api/assets/${assetId}/coverage`, `/api/assets/${assetId}/source`,
    `/api/assets/${assetId}/intake-context`, '/api/intake/locations', '/api/custody/assets',
    `/api/assets/${assetId}/custody-context`, '/api/security/assets?view=barred', '/api/security/bar-reasons',
    '/api/people', `/api/people/${people.employee.id}`, `/api/people/${people.employee.id}/holdings`,
    `/api/people/${people.employee.id}/history`, '/api/locations', `/api/locations/${locationId}`,
    `/api/locations/${locationId}/stock`, '/api/procurement/vendors', '/api/procurement/owners',
    '/api/procurement/skus', '/api/procurement/contracts', '/api/procurement/orders',
    `/api/documents?entity_type_code=10&entity_id=${assetId}`, '/api/reports/catalogue', '/api/reports/slices',
    '/api/archive', '/api/bulk/jobs', '/api/bulk/bar', '/api/queues/due', '/api/queues/s8', '/api/queues/mine',
    '/api/feeds/health', '/api/requests', '/api/provisional-people/queue', '/api/loan-extensions',
    '/api/policy', '/api/policy/history', '/api/rbac/grants', '/api/audit/events',
    '/api/sponsored/people', `/api/sponsored/people?after=${randomUUID()}`, '/api/locations/governance', '/api/integrations',
    '/api/reconciliation/cycles', '/api/reconciliation/options',
  ];
  for (const path of paths) await check(`role70 access ${path}`, async () => {
    const response = await request(people.admin,path);
    if (response.status === 501 && /NEEDS_LIVE_WIRE/.test(JSON.stringify(response.body))) {
      traffic.at(-1).classification = 'SOURCE_REFUSAL — access reached source, no data verified';
      return;
    }
    assert.equal(response.status,200,`${path}: ${JSON.stringify(response.body)}`);
  });
  await check('Security read context grants no operations', async () => {
    assert.deepEqual((await expect(people.admin,`/api/assets/${assetId}/security-context`)).allowed_operations, []);
  });
  await check('read-only report POST run, drilldown and export preserve record scope without writes', async () => {
    const before = await counts();
    const body = {report_code:'R4',as_of:today,dimensions:[{dimension:'location',value:`Admin read fixture ${suffix}`}]};
    const run = await expect(people.admin,'/api/reports/run',200,'POST',body);
    assert.equal(run.omissions.length,0); assert.equal(run.figures.length,1); assert.equal(run.figures[0].count,1);
    const drill = await expect(people.admin,'/api/reports/drilldown',200,'POST',{...body,figure_key:run.figures[0].key});
    assert.deepEqual(drill.members.map(row => row.asset_id),[assetId]);
    assert.match(await expect(people.admin,'/api/reports/export.csv',200,'POST',body), /# as_of=/);
    await expect(people.employee,'/api/reports/run',403,'POST',body);
    assert.deepEqual(await counts(),before);
  });
  await check('finance reads preserve explicit source refusals rather than manufacture totals', async () => {
    for (const path of [`/api/finance/book-value?as_of=${today}`, `/api/finance/orphan-spend?as_of=${today}`,
      '/api/finance/run-rate?period=2026-09&currency=INR']) {
      for (const person of [people.admin, people.finance]) {
        const result = await request(person,path);
        assert.equal(result.status,501, JSON.stringify(result));
        assert.match(JSON.stringify(result.body), /NEEDS_LIVE_WIRE/);
        traffic.at(-1).classification = 'SOURCE_REFUSAL — no financial data verified';
      }
      await expect(people.employee,path,403);
    }
  });
  await check('roleless employee cannot inherit organization reads', async () => {
    for (const path of ['/api/assets','/api/estate/summary','/api/audit/events','/api/security/assets?view=barred',`/api/people/${people.admin.id}/holdings`])
      await expect(people.employee,path,403);
  });
  await check('other requester detail visible to admin but not unrelated employee', async () => {
    const created = await expect(people.it,'/api/requests',201,'POST',{idempotency_key:randomUUID(),trigger_code:30});
    const path = `/api/requests/${created.request.request_id}`;
    assert.equal((await expect(people.admin,path)).request.request_id,created.request.request_id);
    const refused = await request(people.employee,path);
    assert.ok([403,404].includes(refused.status), JSON.stringify(refused));
  });
  await check('admin runs another owners saved slice through the report portal; a non-owner reader is refused; the legacy run route is gone', async () => {
    const saved = await expect(people.finance,'/api/reports/slices',201,'POST',{name:'Synthetic foreign slice',
      dimensions:[{dimension:'location',value:`Admin read fixture ${suffix}`}]});
    const body = {report_code:'R4',as_of:today,saved_slice_id:saved.saved_slice_id};
    const run = await expect(people.admin,'/api/reports/run',200,'POST',body);
    traffic.at(-1).classification='ADMIN_READ — foreign saved slice resolved by the portal, ownership gate passed';
    assert.deepEqual([run.slice.slice.saved_slice_id,run.slice.slice.owner_person_id],[saved.saved_slice_id,people.finance.id]);
    assert.equal(run.figures.length,1); assert.equal(run.figures[0].count,1);
    assert.equal((await expect(people.it,'/api/reports/run',404,'POST',body)).error,'SavedSliceNotFoundError');
    // The removed path has no access-policy entry, so the session gate default-denies it before routing.
    assert.equal((await expect(people.admin,`/api/reports/slices/${saved.saved_slice_id}/run?report_code=R4&as_of=${today}`,403)).error,'forbidden');
  });
  await check('admin query validation remains enforced', async () => {
    await expect(people.admin,'/api/audit/events?limit=garbage',400);
    await expect(people.admin,'/api/assets?asset_class_code=garbage',400);
    await expect(people.admin,`/api/requests/${randomUUID()}`,404);
  });
  await check('role70 does not inherit operational writes; no audit or domain changes', async () => {
    const before = await counts();
    for (const path of [`/api/assets/${assetId}/security`,`/api/assets/${assetId}/custody`,
      '/api/procurement/vendors','/api/locations/commands','/api/rbac/grants','/api/rbac/revocations',
      '/api/intake/confirm','/api/intake/baseline-custody'])
      assert.equal((await expect(people.admin,path,403,'POST',{})).error,'forbidden');
    assert.deepEqual(await counts(),before);
  });
  await check('direct intake reads reject active admin with past India exit date', async () => {
    const intake = createIntakeDb(db), actor = {kind:'human',person_id:people.admin.id};
    assert.ok((await getIntakeLocations(intake,actor)).locations.some(row => row.location_id===locationId));
    await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1",[people.admin.id]);
    try {
      const refused = error => error.name==='IntakePermissionRefusedError' && error.statusCode===403;
      await assert.rejects(getIntakeLocations(intake,actor),refused);
      await assert.rejects(getIntakeContext(intake,actor,assetId),refused);
    } finally { await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[people.admin.id]); }
  });
  await check('revoked admin membership denies organization reads with same session', async () => {
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=70',[people.admin.id]);
    await expect(people.admin,'/api/assets',403);
    await expect(people.admin,'/api/audit/events',403);
  });
  await check('exited employee session is refused', async () => {
    await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1",[people.finance.id]);
    await expect(people.finance,'/api/whoami',401);
  });
  await check('stale people feed refuses a still-active admin session', async () => {
    // New fixture identity preserves revoked-grant history; never restore a revoked grant.
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)',[people.it.id]);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '30 days' WHERE source='hrms.employee_master'");
    await expect(people.it,'/api/assets',401);
  });
  assert.equal(results.filter(row => row.result === 'FAIL').length,0,'One or more acceptance checks failed; inspect results');
  console.log(JSON.stringify({rehearsal:'PASS',scope:'actual itam_app PostgreSQL + Fastify + session/CSRF; synthetic Google issuance only',checks:results.length,results,traffic}));
} catch(error) {
  console.error(JSON.stringify({rehearsal:'FAIL',activeCheck,checks:results.length,results,traffic,failure:error.message,sqlstate:error.code??null}));
  process.exitCode=1;
} finally { if(app) await app.close(); await Promise.allSettled([owner.end(),pool.end()]); }
