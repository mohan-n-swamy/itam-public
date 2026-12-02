// Built browser -> production Fastify composition -> actual disposable PostgreSQL.
// Explicit synthetic session fixtures bypass Google issuance only. No response mocks.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import pg from 'pg';
import { chromium } from 'playwright-core';
import { createDbHandle } from '../../dist/db/pool.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createApp } from '../../dist/http/app.js';
import { createGoogleAuth, digest } from '../../dist/http/google-auth.js';
import { registerStaticSite } from '../../dist/http/static-site.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' }, 'build-web': { type: 'boolean' }, video: { type: 'boolean' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
const database = decodeURIComponent(url.pathname.slice(1));
assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const root = resolve(import.meta.dirname, '../..');
const chrome = process.env.CHROME_APP || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
assert.ok(existsSync(chrome), 'Installed macOS Chrome required; browser acceptance is not a silent skip');
if (values['build-web']) execFileSync('npm', ['run', 'build:web'], { cwd: root, stdio: 'pipe' });
assert.ok(existsSync(join(root, 'web/dist/index.html')), 'Build web/dist before browser acceptance');

const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
let failAfterServiceInsert = false;
const transaction = (work) => pool.transaction(async (tx) => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
  // Holdings sets REPEATABLE READ itself; do not take a snapshot before it.
  try { return await work({ ...tx, query: async (sql, params) => {
    const result = await tx.query(sql, params);
    if (failAfterServiceInsert && /INSERT INTO\s+(?:itam\.)?service_event\b/i.test(sql)) {
      failAfterServiceInsert = false; throw new Error('Synthetic component service rollback');
    }
    return result;
  } }); }
  catch (error) { console.error(`Synthetic database operation failed: ${error.message}`); throw error; }
});
const applicationDb = { ...pool, transaction, query: (sql, params) => transaction((tx) => tx.query(sql, params)) };
const suffix = randomUUID();
const people = Object.fromEntries(['employee', 'it', 'manager', 'head', 'CoFounder', 'directReport', 'outsider', 'security', 'finance', 'sysadmin'].map((name) => [name, {
  id: `browser-${name}-${suffix}`, email: `browser-${name.toLowerCase()}-${suffix}@example.invalid`,
  token: randomBytes(32).toString('base64url'), csrf: randomBytes(32).toString('base64url'),
}]));
people.it.email = 'staff2@ops.example.org';
people.head.email = 'staff4@ops.example.org';
people.CoFounder.email = 'staff9@ops.example.org';
const locationId = randomUUID(), assetId = randomUUID(), heldAssetId = randomUUID(), reportAssetId = randomUUID();
const assetSerial = `BROWSER${suffix.replaceAll('-', '').toUpperCase()}`;
const proof = await mkdtemp('/private/tmp/itam-mobile-upgrade-proof-');
const traffic = [], browserErrors = [], states = [], checks = [];
const videoFrames = [];
let activeCheck = 'fixture setup', app, browser, lastPage, requestId, requestRef;

async function videoFrame(page, title, caption, duration = 6) {
  if (!values.video) return;
  const desktop = page.viewportSize().width > 720;
  const panel = desktop ? await page.locator('[data-ui-s44]').boundingBox() : null;
  const shot = await page.screenshot(panel ? { clip: { x: Math.max(0, panel.x), y: 70, width: Math.min(900, panel.width), height: 900 } } : {});
  const composite = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  try {
    await composite.setContent(`<html><head><style>*{box-sizing:border-box}body{margin:0;background:#111b24;color:white;font-family:Arial,sans-serif}header{height:88px;padding:20px 38px;display:flex;justify-content:space-between;align-items:center;font-size:26px}header b{color:#f7941d}main{height:1624px;display:flex;justify-content:center;background:#dde3e7}img{height:1624px;width:${desktop ? 1000 : 750}px;object-fit:contain}footer{height:208px;padding:24px 42px}h1{font-size:35px;margin:0 0 12px}p{font-size:27px;line-height:1.3;margin:0}</style></head><body><header><b>Enterprise ITAM · Upgrade walkthrough</b><span>DEMO DATA</span></header><main><img src="data:image/png;base64,${shot.toString('base64')}"/></main><footer><h1>${escape(title)}</h1><p>${escape(caption)}</p></footer></body></html>`);
    await composite.locator('img').evaluate(img => img.decode());
    const path = join(proof, `video-${String(videoFrames.length).padStart(2, '0')}.png`);
    await composite.screenshot({ path }); videoFrames.push({ path, title, caption, duration });
  } finally { await composite.close(); }
}

async function check(name, work) { activeCheck = name; await work(); checks.push({ name, pass: true }); }
// Chrome canonicalizes datetime-local: omit zero seconds and trailing fraction
// zeros. Playwright fill compares the resulting value, so use that same spelling.
function localDateTimeValue(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23)
    .replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '').replace(/:00$/, '');
}
async function stateVisible(page, code) {
  await page.locator('[data-ui-s44]').getByText(new RegExp(`^${String(code).padStart(4, '0')} ·`)).waitFor();
}
async function clickMutation(page, path, button, code) {
  const pending = page.waitForResponse((response) => new URL(response.url()).pathname === path && response.request().method() === 'POST');
  await page.locator(`[data-ui-s44] [data-ui-action="${button}"]`).click();
  const response = await pending;
  assert.ok(response.status() === 200 || response.status() === 201, `${path} returned ${response.status()}: ${await response.text()}`);
  const data = await response.json();
  assert.equal(data.stamp.request_state_code, code);
  await stateVisible(page, code); states.push(code);
  return data;
}
async function openRequest(page, baseUrl) {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: `Open request ${requestRef}`, exact: true }).click();
  await page.locator('[data-ui-s44]').getByText(requestRef, { exact: true }).waitFor();
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await applicationDb.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=24')).rows[0].n, 1);
  for (const [name, person] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,
      company_email,status,office_city,date_of_joining) VALUES ($1,$1,'Synthetic browser',$2,$3,'active','Bengaluru',CURRENT_DATE)`,
    [person.id, name, person.email]);
    await owner.query('INSERT INTO auth_google_identity(google_sub,person_id) VALUES ($1,$2)', [person.id, person.id]);
    await owner.query(`INSERT INTO auth_session(token_hash,person_id,google_sub,email,csrf_token,expires_at)
      VALUES ($1,$2,$2,$3,$4,now()+interval '1 hour')`, [digest(person.token), person.id, person.email, person.csrf]);
  }
  await owner.query('UPDATE people_employee SET manager_hrms_id=$2 WHERE person_id=$1', [people.employee.id, people.manager.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,70)', [people.it.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,50)', [people.security.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,40)', [people.finance.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,70)', [people.sysadmin.id]);
  await owner.query('UPDATE people_employee SET manager_hrms_id=$2 WHERE person_id=$1', [people.manager.id, people.head.id]);
  await owner.query('UPDATE people_employee SET manager_hrms_id=$2 WHERE person_id=$1', [people.directReport.id, people.CoFounder.id]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES ($1,$2,$3)',
    [locationId, `Synthetic browser warehouse ${suffix}`, 'Bengaluru']);
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES ($1,$2,$3,10,true,false,true)`, [assetId, assetSerial, `BROWSER-${suffix}`]);
  const staged = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
    row_payload,serial_raw,row_content_hash) VALUES ($1,$2,'Synthetic browser acceptance',1,$3,$4,$1) RETURNING staging_row_id`,
    [digest(`Synthetic browser source ${suffix}`), suffix, JSON.stringify({ Serial: assetSerial }), assetSerial]);
  await owner.query("INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES ($1,$2,'[]',$3)",
    [staged.rows[0].staging_row_id, assetId, people.it.id]);
  await transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: assetId, from_state_code: null, to_state_code: 110,
    action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
    actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 30,
    event_at: new Date(), attribute_delta: null }));

  for (const [id, holder, tag] of [[heldAssetId, people.employee.id, 'HELD'], [reportAssetId, people.directReport.id, 'CoFounder']]) {
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,model,cpu,ram,disk,os,config_source_code,config_captured_at)
      VALUES ($1,$2,$3,10,true,false,true,'Synthetic Windows workstation','Intel Core i5','8 GB','256 GB','Windows 11',10,clock_timestamp())`,
      [id, `${tag}${suffix.replaceAll('-', '').toUpperCase()}`, `${tag}-${suffix}`]);
    await transaction(async tx => {
      const movements = createMovementDb(tx);
      await movements.applyMovement({ asset_id: id, from_state_code: null, to_state_code: 110,
        action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 30,
        event_at: new Date(), attribute_delta: null });
      await movements.applyMovement({ asset_id: id, from_state_code: 110, to_state_code: 120,
        action_code: 10, custodian_kind_code: 10, custodian_person_id: holder, custodian_location_id: null,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 10,
        event_at: new Date(), attribute_delta: null });
    });
  }

  // The real session reader and authorization middleware are used. This OIDC
  // adapter deliberately refuses every call: no Google login is being claimed.
  const config = { clientId: 'synthetic-browser-only', clientSecret: 'synthetic-never-exchanged', origin: '' };
  const noOidc = { exchange: async () => { throw new Error('External OIDC forbidden in local rehearsal'); },
    verify: async () => { throw new Error('External OIDC forbidden in local rehearsal'); } };
  app = createApp(applicationDb, createGoogleAuth(applicationDb, config, noOidc));
  assert.equal(registerStaticSite(app, { distDir: join(root, 'web/dist'), designDir: join(root, 'specs/001-itam-phase1/design') }), true);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`; config.origin = baseUrl;
  browser = await chromium.launch({ executablePath: chrome, args: ['--force-color-profile=srgb'] });
  const pages = {};
  for (const [name, person] of Object.entries(people)) {
    // The local server is HTTP, so Chrome cannot install the production Secure
    // __Host cookie. Supply only this synthetic session header in the privileged
    // test context; the production reader validates its actual database hash.
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: values.video ? 2 : 1,
      extraHTTPHeaders: { cookie: `__Host-itam-session=${person.token}` } });
    const page = await context.newPage(); pages[name] = page;
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (error) => browserErrors.push(error.message));
    page.on('response', async (response) => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith('/api/') || path === '/auth/whoami') traffic.push({ actor: name, method: response.request().method(), path, status: response.status(),
        ...(response.status() >= 400 ? { error: await response.text().catch(() => 'Response unavailable') } : {}) });
    });
  }
  async function api(name, path, body) {
    return app.inject({ method: body ? 'POST' : 'GET', url: path,
      headers: { cookie: `__Host-itam-session=${people[name].token}`, origin: baseUrl,
        'x-csrf-token': people[name].csrf }, ...(body ? { payload: body } : {}) });
  }
  async function noOverflow(page) {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
  }
  async function approve(page, expected, note, showHead = false) {
    await page.locator('[data-ui-s44] [data-ui-action="approve"]').click();
    await page.locator('#app-s44-f-reason').fill(note);
    if (showHead && values.video) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('#app-s44-f-reason').scrollIntoViewIfNeeded();
      await videoFrame(page, 'Organization head · Desktop decision', 'The approver reviews the justification and adds decision notes. Confirm approval to send the need to ItOpsLead.');
      await page.setViewportSize({ width: 375, height: 812 });
    }
    return clickMutation(page, `/api/requests/${requestId}/decision`, 'submit', expected);
  }
  let submittedBody;
  await check('ordinary employee sees own Windows asset and submits a reason at 375px', async () => {
    const page = pages.employee; lastPage = page;
    if (values.video) {
      const anonymous = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true });
      await anonymous.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await anonymous.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
      for (const partial of ['itam.', 'itam.ops_host.', 'app.example.org']) await videoFrame(anonymous,
        '1. Type the address in your browser', `Type: ${partial}`, 0.5);
      await videoFrame(anonymous, '2. Continue with Google', 'Select your Restricted work account. This walkthrough uses a demo session; it does not perform Google sign-in.', 4.5);
      await anonymous.close();
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-mobile-toggle]').click();
      await page.locator('[data-ui-mobile-item="holdings-by-person"]').click();
      await page.getByRole('heading', { name: 'My holdings', exact: true }).waitFor();
      await videoFrame(page, 'Employee · Check My holdings', 'Your own assigned devices appear here. Demo records shown; no real employee data.');
    }
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/api/requests' && request.method() === 'POST') submittedBody = request.postDataJSON();
    });
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await videoFrame(page, '3. Open Requests, then New request', 'Track your requests here. Choose New request to start.');
    await page.locator('[data-ui-s44] [data-ui-action="new"]').click();
    await page.locator('#app-s44-f-trigger_code').selectOption('50');
    await videoFrame(page, '4. Choose Outgrown / memory upgrade', 'Use this when your device no longer meets the workload, including Windows and Mac.');
    await page.locator(`#app-s44-f-existing_asset_id option[value="${heldAssetId}"]`).waitFor({ state: 'attached' });
    await page.locator('#app-s44-f-existing_asset_id').selectOption(heldAssetId);
    await page.getByText('Synthetic Windows workstation', { exact: false }).first().waitFor();
    assert.match(await page.locator('[data-ui-s44]').innerText(), /8 GB/);
    if (values.video) {
      await page.getByText('Synthetic Windows workstation', { exact: true }).first().scrollIntoViewIfNeeded();
      await videoFrame(page, '5. Review your current device', 'Check the selected device and recorded specifications. This example is a Windows memory upgrade.');
    }
    await page.locator('#app-s44-f-request_reason').fill('Synthetic test: Windows workload outgrows 8 GB; assess memory upgrade.');
    await videoFrame(page, '6. Explain what you need', 'Describe the work affected and the change needed. Then tap Submit request.');
    await noOverflow(page);
    const submitted = await clickMutation(page, '/api/requests', 'submit', 220);
    requestId = submitted.request.request_id; requestRef = submitted.request.request_ref;
    assert.equal(submitted.request.requester_employee_id, people.employee.id);
    assert.equal(submitted.approvers[0].person_id, people.head.id);
    assert.ok(!submitted.allowed_actions.includes('approve'));
    if (values.video) await page.locator('[data-ui-s44]').scrollIntoViewIfNeeded();
    await videoFrame(page, '7. Keep your request reference', 'The request routes to your organization head. CoFounder can approve as an override.');
    await page.screenshot({ path: join(proof, 'employee-submitted-375.png'), fullPage: true });
  });
  await check('retry is idempotent, another asset is refused and wrong approvers cannot mutate', async () => {
    assert.ok(submittedBody);
    const replay = await api('employee', '/api/requests', submittedBody);
    assert.ok([200, 201].includes(replay.statusCode), replay.body);
    assert.equal(replay.json().request.request_id, requestId);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM request WHERE idempotency_key=$1', [submittedBody.idempotency_key])).rows[0].n, 1);
    const wrongAsset = await api('outsider', '/api/requests', { ...submittedBody, idempotency_key: randomUUID() });
    assert.ok([403, 422].includes(wrongAsset.statusCode), wrongAsset.body);
    for (const actor of ['employee', 'manager', 'outsider', 'sysadmin']) {
      const refused = await api(actor, `/api/requests/${requestId}/decision`, { expected_state_code: 220, action: 'approve' });
      assert.equal(refused.statusCode, 403, `${actor}: ${refused.body}`);
    }
    assert.equal((await api('outsider', `/api/requests/${requestId}`)).statusCode, 403);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1', [requestId])).rows[0].request_state_code, 220);
  });
  await check('Rajendra resolves through multiple reporting hops and approves with a persisted note on mobile', async () => {
    const page = pages.head; lastPage = page; await openRequest(page, baseUrl);
    const approved = await approve(page, 230, 'Synthetic head approval: assess the reported Windows memory constraint.', true);
    assert.ok(approved.events.some(event => event.event_kind === 'approval' && event.actor_employee_id === people.head.id
      && event.delta.reason === 'Synthetic head approval: assess the reported Windows memory constraint.'));
    await noOverflow(page);
    await page.screenshot({ path: join(proof, 'head-approved-375.png'), fullPage: true });
    if (values.video) {
      await openRequest(pages.employee, baseUrl);
      await pages.employee.getByText(/Synthetic head approval: assess the reported Windows memory constraint/).first().scrollIntoViewIfNeeded();
      await videoFrame(pages.employee, '8. Follow decisions in your ticket', 'Approval notes stay with the request. ItOpsLead assesses the device next; required checks still apply.');
    }
  });
  await check('named ItOpsLead with role70 assesses the saved asset after head approval', async () => {
    const page = pages.it; lastPage = page; await openRequest(page, baseUrl);
    await page.locator('[data-ui-s44] [data-ui-action="verify"]').click();
    await page.locator('#app-s44-f-sku_code option[value="3"]').waitFor({ state: 'attached' });
    await page.locator('#app-s44-f-sku_code').selectOption('3');
    await page.locator('#app-s44-f-evidence_ref').fill('Synthetic seven-day Windows workload trace');
    await page.locator('#app-s44-f-workload_constraint_verified').check();
    await page.locator('#app-s44-f-constraint_details').fill('Synthetic measured memory saturation; sealed component, replacement assessment.');
    await page.locator('#app-s44-f-measurement_from').fill('2026-09-01');
    await page.locator('#app-s44-f-measurement_to').fill('2026-09-09');
    await page.locator('#app-s44-f-workload_ref').fill('Synthetic memory measurements; no real employee claim');
    if (values.video) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('#app-s44-f-constraint_details').scrollIntoViewIfNeeded();
      await videoFrame(page, 'ItOpsLead · Desktop assessment', 'ItOpsLead checks the device and measured workload evidence. Required Security and purchase checks still apply.');
      await page.setViewportSize({ width: 375, height: 812 });
    }
    const assessed = await clickMutation(page, `/api/requests/${requestId}/evidence`, 'submit', 225);
    assert.ok(assessed.events.some(event => event.event_kind === 'evidence_attestation' && event.delta.asset_id === heldAssetId));
    await noOverflow(page);
    await page.screenshot({ path: join(proof, 'ItOpsLead-assessed-375.png'), fullPage: true });
  });
  await check('linked asset keeps Security approval before ItOpsLead implementation', async () => {
    const page = pages.security; lastPage = page; await openRequest(page, baseUrl);
    await approve(page, 230, 'Synthetic security review completed.');
  });
  await check('ItOpsLead selects existing stock and issues exactly once through the mobile browser', async () => {
    const page = pages.it; lastPage = page; await openRequest(page, baseUrl);
    await page.locator('[data-ui-s44] [data-ui-action="fulfil"]').click();
    await page.locator('#app-s44-f-evidence_ref').fill('Synthetic stock suitability inspection');
    await page.locator('#app-s44-f-selected_rung').selectOption('4');
    const stockOption = page.locator(`#app-s44-f-asset_id option[value="${assetId}"]`);
    for (let attempt = 0; attempt < 30 && !(await stockOption.count()); attempt++) {
      const more = page.locator('[data-ui-s44] [data-ui-action="more-stock"]');
      if (!(await more.count())) break;
      await Promise.all([page.waitForResponse(response => new URL(response.url()).pathname === '/api/assets'), more.click()]);
      await page.waitForFunction(() => document.querySelector('[data-ui-s44]')?.getAttribute('aria-busy') === 'false');
    }
    await stockOption.waitFor({ state: 'attached' });
    await page.locator('#app-s44-f-asset_id').selectOption(assetId);
    await page.locator('#app-s44-f-city_confirmed').check();
    for (const [rung, reason] of ['hardware_constraint_shown', 'out_of_coverage', 'soldered_sealed', 'no_repair_history', 'ready_to_deploy_stock'].entries()) {
      await page.locator(`#app-s44-f-reason-${rung}`).selectOption(reason);
      await page.locator(`#app-s44-f-detail-${rung}`).fill('Synthetic fixture finding recorded for this rung.');
    }
    await clickMutation(page, `/api/requests/${requestId}/fulfilment`, 'submit', 250);
    if (values.video) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('[data-ui-action="execute"]').scrollIntoViewIfNeeded();
      await videoFrame(page, 'ItOpsLead · Record fulfilment', 'This example uses available replacement stock. ItOpsLead issues the selected device; RAM upgrades are assessed separately.');
      await page.setViewportSize({ width: 375, height: 812 });
    }
    await clickMutation(page, `/api/requests/${requestId}/execute`, 'execute', 260);
    assert.deepEqual((await owner.query('SELECT state_code,custodian_person_id FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0],
      { state_code: 120, custodian_person_id: people.employee.id });
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1 AND action_code=10', [assetId])).rows[0].n, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE entity_id=$1 AND request_id=$2 AND actor_person_id=$3 AND action_code=10',
      [assetId, requestId, people.it.id])).rows[0].n, 1);
    const transitions = (await owner.query("SELECT to_state_code,actor_employee_id FROM request_event WHERE request_id=$1 AND event_kind='transition' ORDER BY event_id", [requestId])).rows;
    assert.deepEqual(transitions.map(row => row.to_state_code), [210, 220, 230, 225, 230, 250, 260]);
    assert.deepEqual(transitions.map(row => row.actor_employee_id), [people.employee.id, people.employee.id,
      people.head.id, people.it.id, people.security.id, people.it.id, people.it.id]);
    const repeat = await api('it', `/api/requests/${requestId}/execute`, { expected_state_code: 250 });
    assert.equal(repeat.statusCode, 409, repeat.body);
  });
  await check('employee reopens persisted outcome at 360px and 430px without privileged actions or overflow', async () => {
    const page = pages.employee; lastPage = page; await openRequest(page, baseUrl); await stateVisible(page, 260);
    await videoFrame(page, '9. Reopen the tracker for progress', 'Your organization approver decides; IT assesses the eligible upgrade. This demo ends with replacement stock issued.');
    for (const width of [360, 430]) {
      await page.setViewportSize({ width, height: 812 }); await noOverflow(page);
      assert.equal(await page.locator('[data-ui-action="execute"], [data-ui-action="approve"]').count(), 0);
      await page.screenshot({ path: join(proof, `employee-issued-${width}.png`), fullPage: true });
    }
  });
  await check('CoFounder reporting exception requires only CoFounder approval before ItOpsLead', async () => {
    const response = await api('directReport', '/api/requests', { idempotency_key: randomUUID(), trigger_code: 50,
      platform_choice: false, existing_asset_id: reportAssetId, request_reason: 'Synthetic CoFounder direct-report upgrade.' });
    assert.equal(response.statusCode, 201, response.body);
    const request = response.json();
    assert.equal(request.stamp.request_state_code, 220);
    assert.deepEqual(request.approvers.map(person => person.person_id), [people.CoFounder.id]);
    const approved = await api('CoFounder', `/api/requests/${request.request.request_id}/decision`, {
      expected_state_code: 220, action: 'approve', reason: 'Synthetic direct approval.' });
    assert.equal(approved.statusCode, 200, approved.body);
    assert.equal(approved.json().stamp.request_state_code, 230);
    const ItOpsLead = await api('it', `/api/requests/${request.request.request_id}`);
    assert.ok(ItOpsLead.json().allowed_actions.includes('verify'));
    const override = await api('employee', '/api/requests', { ...submittedBody, idempotency_key: randomUUID(),
      request_reason: 'Synthetic global CoFounder override of Rajendra route.' });
    assert.equal(override.statusCode, 201, override.body);
    const overridden = await api('CoFounder', `/api/requests/${override.json().request.request_id}/decision`, {
      expected_state_code: 220, action: 'approve', reason: 'Synthetic global override without head approval.' });
    assert.equal(overridden.statusCode, 200, overridden.body);
    assert.equal(overridden.json().stamp.request_state_code, 230);
    assert.equal(overridden.json().events.filter(event => event.event_kind === 'approval').length, 1);
  });
  await check('accepted backend assignment can request an upgrade without inventing physical custody or ItOpsLead approval', async () => {
    const importedAsset = randomUUID(), importedSerial = `IMPORTED${suffix.replaceAll('-', '').toUpperCase()}`;
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES($1,$2,$3,10,true,false,true)`, [importedAsset, importedSerial, `IMPORTED-${suffix}`]);
    const payload = Array(17).fill(''); payload[15] = 'Synthetic employee'; payload[16] = people.employee.id;
    const source = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
      row_payload,serial_raw,row_content_hash) VALUES($1,$2,'Synthetic accepted backend register',1,$3,$4,$1) RETURNING staging_row_id`,
      [digest(`Imported synthetic ${suffix}`), randomUUID(), JSON.stringify(payload), importedSerial]);
    await owner.query("INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES($1,$2,'[]',$3)",
      [source.rows[0].staging_row_id, importedAsset, people.it.id]);
    const response = await api('employee', '/api/requests', { ...submittedBody, idempotency_key: randomUUID(),
      existing_asset_id: importedAsset, request_reason: 'Synthetic request based on accepted backend assignment.' });
    assert.equal(response.statusCode, 201, response.body);
    const context = response.json().events.find(event => event.delta.request_context)?.delta.request_context;
    assert.equal(context.asset_id, importedAsset); assert.equal(context.asset_snapshot.source_links.length, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [importedAsset])).rows[0].n, 0);
    await transaction(async tx => {
      const movement = createMovementDb(tx);
      await movement.applyMovement({ asset_id: importedAsset, from_state_code: null, to_state_code: 110,
        action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 30,
        event_at: new Date(), attribute_delta: null });
      await movement.applyMovement({ asset_id: importedAsset, from_state_code: 110, to_state_code: 120,
        action_code: 10, custodian_kind_code: 10, custodian_person_id: people.outsider.id, custodian_location_id: null,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 10,
        event_at: new Date(), attribute_delta: null });
    });
    assert.equal((await api('employee', `/api/assets/${importedAsset}`)).statusCode, 403);
    const holdings = await api('employee', `/api/people/${people.employee.id}/holdings`);
    assert.equal(holdings.statusCode, 200, holdings.body);
    assert.ok(!holdings.json().items.some(item => item.asset_id === importedAsset));
    const stale = await api('employee', '/api/requests', { ...submittedBody, idempotency_key: randomUUID(),
      existing_asset_id: importedAsset, request_reason: 'Synthetic stale import assignment must be denied after reassignment.' });
    assert.equal(stale.statusCode, 403, stale.body);
  });
  await check('accepted location-bound desktop remains in employee holdings and supports scoped upgrade requests', async () => {
    const desktop = randomUUID();
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES($1,$2,$3,30,false,true,true)`, [desktop, `DESKTOP${suffix.replaceAll('-', '').toUpperCase()}`, `DESKTOP-${suffix}`]);
    const marker = { uploaded_custody_acceptance: { asset_id: desktop,
      target: { state_code: 130, person_id: null, location_id: locationId, assigned_person_id: people.employee.id },
      basis: 'explicit_user_acceptance_of_uploaded_custody', prior_observation_at: null, physical_scan_performed: false } };
    await transaction(async tx => {
      const movement = createMovementDb(tx);
      await movement.applyMovement({ asset_id: desktop, from_state_code: null, to_state_code: 110,
        action_code: 140, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 30,
        event_at: new Date(), attribute_delta: null });
      await movement.applyMovement({ asset_id: desktop, from_state_code: 110, to_state_code: 130,
        action_code: 10, custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId,
        actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, movement_kind_code: 10,
        event_at: new Date(), attribute_delta: marker });
    });
    const holdings = await api('employee', `/api/people/${people.employee.id}/holdings`);
    assert.equal(holdings.statusCode, 200, holdings.body);
    assert.ok(holdings.json().items.some(item => item.asset_id === desktop));
    assert.equal((await api('employee', `/api/assets/${desktop}`)).statusCode, 200);
    assert.equal((await api('outsider', `/api/assets/${desktop}`)).statusCode, 403);
    const request = await api('employee', '/api/requests', { ...submittedBody, idempotency_key: randomUUID(),
      existing_asset_id: desktop, request_reason: 'Synthetic assigned desktop memory upgrade.' });
    assert.equal(request.statusCode, 201, request.body);
    assert.equal(request.json().stamp.request_state_code, 220);
    const denied = await api('outsider', '/api/requests', { ...submittedBody, idempotency_key: randomUUID(),
      existing_asset_id: desktop, request_reason: 'Synthetic outsider desktop must be refused.' });
    assert.equal(denied.statusCode, 403, denied.body);
  });
  await check('ItOpsLead confirms the linked old asset return; employee cannot return it and reuse stays blocked pending safety checks', async () => {
    const page = pages.it; lastPage = page; await openRequest(page, baseUrl);
    await page.getByRole('button', { name: 'Confirm old device return', exact: true }).click();
    await page.locator('#app-s44-f-location_id').waitFor();
    assert.equal(await page.locator('#app-s44-f-evidence_ref').inputValue(), `Replacement request ${requestRef}`);
    const observed = new Date(Date.now() - 1000);
    const localTime = localDateTimeValue(observed);
    await page.locator('#app-s44-f-observed_at').fill(localTime);
    await page.locator('#app-s44-f-location_id').selectOption(locationId);
    await page.locator('#app-s44-f-return_serial').fill(`HELD${suffix.replaceAll('-', '').toUpperCase()}`);
    await page.locator('#app-s44-f-return_received').check();
    const beforeReturn = await api('it', `/api/assets/${heldAssetId}/custody-context`);
    assert.equal(beforeReturn.statusCode, 200, beforeReturn.body);
    const returnProbe = { operation: 'asset_return', idempotency_key: randomUUID(),
      expected_movement_id: beforeReturn.json().expected_movement_id, observed_at: observed.toISOString(),
      evidence_ref: `Replacement request ${requestRef}`, location_id: locationId,
      serial_number: `HELD${suffix.replaceAll('-', '').toUpperCase()}`, physically_present: true };
    const wrongSerial = await api('it', `/api/assets/${heldAssetId}/custody`, { ...returnProbe, serial_number: 'WRONG-SYNTHETIC-SERIAL' });
    assert.ok([400, 409, 422].includes(wrongSerial.statusCode), wrongSerial.body);
    assert.match(wrongSerial.body, /serial/i);
    const notReceived = await api('it', `/api/assets/${heldAssetId}/custody`, { ...returnProbe,
      idempotency_key: randomUUID(), physically_present: false });
    assert.equal(notReceived.statusCode, 400, notReceived.body);
    assert.equal((await owner.query('SELECT state_code FROM asset_current_state WHERE asset_id=$1', [heldAssetId])).rows[0].state_code, 120);
    if (values.video) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('#app-s44-f-location_id').scrollIntoViewIfNeeded();
      await videoFrame(page, 'ItOpsLead · Confirm the old device return', 'Record the actual return time and receiving location. The replacement request reference stays on the asset record.', 3);
    }
    const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === `/api/assets/${heldAssetId}/custody` && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Confirm operation', exact: true }).click();
    const response = await responsePromise; assert.equal(response.status(), 200, await response.text());
    const receipt = await response.json(), body = response.request().postDataJSON();
    assert.equal(receipt.operation, 'asset_return'); assert.equal(receipt.state_code, 190);
    await page.getByRole('heading', { name: 'Saved custody operation', exact: true }).waitFor();
    if (values.video) {
      await videoFrame(page, 'ItOpsLead · Return recorded on the asset', 'The old device is now awaiting inspection. The custody receipt records the movement and audit event.', 3);
      await page.setViewportSize({ width: 375, height: 812 });
    }
    assert.equal((await api('employee', `/api/assets/${heldAssetId}/custody`, body)).statusCode, 403);
    assert.equal((await api('it', `/api/assets/${heldAssetId}/custody`, body)).json().movement_id, receipt.movement_id);
    const returned = (await owner.query('SELECT state_code,custodian_person_id,custodian_location_id FROM asset_current_state WHERE asset_id=$1', [heldAssetId])).rows[0];
    assert.deepEqual(returned, { state_code: 190, custodian_person_id: null, custodian_location_id: locationId });
    const movement = (await owner.query('SELECT actor_id,event_at,custodian_location_id,attribute_delta FROM movement WHERE movement_id=$1', [receipt.movement_id])).rows[0];
    assert.equal(movement.actor_id, people.it.id);
    assert.equal(movement.event_at.toISOString(), body.observed_at);
    assert.equal(movement.custodian_location_id, locationId);
    assert.equal(movement.attribute_delta.custody_operation.evidence_ref, `Replacement request ${requestRef}`);
    assert.equal(movement.attribute_delta.custody_operation.serial_number, returnProbe.serial_number);
    assert.equal(movement.attribute_delta.custody_operation.physically_present, true);
    const audit = (await owner.query('SELECT actor_person_id,event_at,delta FROM audit_event WHERE event_id=$1', [receipt.audit_event_id])).rows[0];
    assert.equal(audit.actor_person_id, people.it.id); assert.equal(audit.delta.after.evidence_ref, `Replacement request ${requestRef}`);
    assert.equal(audit.event_at.toISOString(), body.observed_at);
    assert.equal(audit.delta.after.serial_number, returnProbe.serial_number);
    assert.equal(audit.delta.after.physically_present, true);
    const unsafe = await api('it', `/api/assets/${heldAssetId}/custody`, { operation: 'inspection_stock', idempotency_key: randomUUID(),
      expected_movement_id: receipt.movement_id, observed_at: new Date().toISOString(), evidence_ref: 'Synthetic unsafe restock attempt',
      inspection_grade: 'A', inspection_note: 'Synthetic attempt before mandatory wipe', ready_for_issue: true });
    assert.equal(unsafe.statusCode, 422, unsafe.body);
    assert.ok(unsafe.json().blockers.includes('WipeAttestationRequired'));
    const holdings = await api('employee', `/api/people/${people.employee.id}/holdings`);
    assert.equal(holdings.statusCode, 200, holdings.body);
    assert.ok(!holdings.json().items.some(item => item.asset_id === heldAssetId));
    assert.ok(holdings.json().items.some(item => item.asset_id === assetId));
    if (values.video) {
      const employee = pages.employee; await employee.setViewportSize({ width: 375, height: 812 });
      await employee.locator('[data-ui-mobile-toggle]').click();
      await employee.locator('[data-ui-mobile-item="holdings-by-person"]').click();
      await employee.getByRole('heading', { name: 'My holdings', exact: true }).waitFor();
      await employee.getByRole('button', { name: `Open holding BROWSER-${suffix}`, exact: true }).scrollIntoViewIfNeeded();
      await videoFrame(employee, 'Employee · Replacement held, old device returned', 'ItOpsLead records fulfilment and custody; your holdings update. The old device is removed after its return is confirmed.');
    }
  });
  for (const locationBound of [false, true]) await check(`RAM completion on ${locationBound ? 'accepted desktop' : 'person-held laptop'} keeps custody and atomically records capture, service, audit and outcome`, async () => {
    const device = randomUUID(), serial = `RAM${device.replaceAll('-', '').toUpperCase()}`;
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing,
      model,cpu,ram,disk,os,config_source_code,config_captured_at) VALUES($1,$2,$3,$4,$5,$6,true,
      'Synthetic upgradeable Windows device','Intel Core i5','8 GB','256 GB','Windows 11',10,clock_timestamp())`,
      [device, serial, `RAM-${device}`, locationBound ? 30 : 10, !locationBound, locationBound]);
    const source = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
      row_payload,serial_raw,row_content_hash) VALUES($1,$2,'Synthetic component acceptance',$3,$4,$5,$1) RETURNING staging_row_id`,
      [digest(`Synthetic RAM ${device}`), suffix, locationBound ? 2 : 1, JSON.stringify({ 16: people.employee.id, Serial: serial }), serial]);
    await owner.query("INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES($1,$2,'[]',$3)",
      [source.rows[0].staging_row_id, device, people.it.id]);
    await transaction(async tx => {
      const movement = createMovementDb(tx), common = { asset_id: device, actor_kind_code: 10, actor_id: people.it.id, origin_system_code: 10, event_at: new Date() };
      await movement.applyMovement({ ...common, from_state_code: null, to_state_code: 110, action_code: 140, movement_kind_code: 30,
        custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: locationId, attribute_delta: null });
      await movement.applyMovement({ ...common, from_state_code: 110, to_state_code: locationBound ? 130 : 120, action_code: 10, movement_kind_code: 10,
        custodian_kind_code: locationBound ? 20 : 10, custodian_person_id: locationBound ? null : people.employee.id,
        custodian_location_id: locationBound ? locationId : null, attribute_delta: locationBound ? { uploaded_custody_acceptance: {
          asset_id: device, target: { state_code: 130, person_id: null, location_id: locationId, assigned_person_id: people.employee.id },
          basis: 'explicit_user_acceptance_of_uploaded_custody', prior_observation_at: null, physical_scan_performed: false } } : null });
    });
    const custody = (await owner.query('SELECT to_jsonb(s) AS state FROM asset_current_state s WHERE asset_id=$1', [device])).rows[0].state;
    const employee = pages.employee; lastPage = employee;
    await employee.setViewportSize({ width: 375, height: 812 });
    await employee.goto(baseUrl, { waitUntil: 'networkidle' });
    await employee.locator('[data-ui-s44] [data-ui-action="new"]').click();
    await employee.locator('#app-s44-f-trigger_code').selectOption('50');
    await employee.locator(`#app-s44-f-existing_asset_id option[value="${device}"]`).waitFor({ state: 'attached' });
    await employee.locator('#app-s44-f-existing_asset_id').selectOption(device);
    await employee.locator('#app-s44-f-request_reason').fill('Synthetic request: retain this device and upgrade its verified compatible RAM from 8 GB to 16 GB.');
    const requested = await clickMutation(employee, '/api/requests', 'submit', 220);
    requestId = requested.request.request_id; requestRef = requested.request.request_ref;
    await openRequest(pages.head, baseUrl); await approve(pages.head, 230, 'Synthetic budget owner supports assessing a RAM upgrade.');
    const ItOpsLead = pages.it; lastPage = ItOpsLead; await openRequest(ItOpsLead, baseUrl);
    await ItOpsLead.locator('[data-ui-action="verify"]').click();
    await ItOpsLead.locator(`#app-s44-f-sku_code option[value="${locationBound ? 4 : 3}"]`).waitFor({ state: 'attached' });
    await ItOpsLead.locator('#app-s44-f-sku_code').selectOption(locationBound ? '4' : '3');
    await ItOpsLead.locator('#app-s44-f-evidence_ref').fill('Synthetic seven-day component workload evidence');
    await ItOpsLead.locator('#app-s44-f-workload_constraint_verified').check();
    await ItOpsLead.locator('#app-s44-f-constraint_details').fill('Synthetic RAM capacity constraint; suitable removable memory verified on exact unit.');
    await ItOpsLead.locator('#app-s44-f-measurement_from').fill('2026-09-01');
    await ItOpsLead.locator('#app-s44-f-measurement_to').fill('2026-09-09');
    await ItOpsLead.locator('#app-s44-f-workload_ref').fill('Synthetic seven-day workload measurements');
    await clickMutation(ItOpsLead, `/api/requests/${requestId}/evidence`, 'submit', 225);
    await openRequest(pages.security, baseUrl); await approve(pages.security, 230, 'Synthetic security assessment for same-device component work.');
    const life = new Date(); life.setUTCFullYear(life.getUTCFullYear() + 2);
    const plan = { target_ram_gb: 16, quoted_cost_paise: 250000, remaining_life_until: life.toISOString().slice(0, 10),
      eligibility_ref: 'Synthetic assessed remaining life', memory_upgradeable: true, max_memory_gb: 32, compatibility_ref: 'Synthetic exact-device service manual and slot check' };
    const rungs = ['hardware_constraint_shown', 'out_of_coverage', 'component_upgrade'].map((reason_code, rung) => ({
      rung, outcome: rung === 2 ? 'passed' : 'refused', reason_code, reason_detail: 'Synthetic evidence checked for this device.' }));
    const fulfilment = { evidence_ref: 'Synthetic component assessment', asset_id: device, verdict: { selected_rung: 2, rungs }, component_upgrade: plan };
    for (const altered of [{ memory_upgradeable: false }, { max_memory_gb: 8 }, { compatibility_ref: '' }, { remaining_life_until: '2026-09-01' }]) {
      const denied = await api('it', `/api/requests/${requestId}/fulfilment`, { expected_state_code: 230,
        fulfilment: { ...fulfilment, component_upgrade: { ...plan, ...altered } } });
      assert.ok([400, 422].includes(denied.statusCode), denied.body);
    }
    await openRequest(ItOpsLead, baseUrl); await ItOpsLead.locator('[data-ui-action="fulfil"]').click();
    await ItOpsLead.locator('#app-s44-f-evidence_ref').fill(fulfilment.evidence_ref);
    await ItOpsLead.locator('#app-s44-f-selected_rung').selectOption('2');
    for (const [field, value] of Object.entries(plan)) {
      if (value === true) await ItOpsLead.locator(`#app-s44-f-${field}`).check();
      else await ItOpsLead.locator(`#app-s44-f-${field}`).fill(String(value));
    }
    for (const rung of rungs) {
      await ItOpsLead.locator(`#app-s44-f-reason-${rung.rung}`).selectOption(rung.reason_code);
      await ItOpsLead.locator(`#app-s44-f-detail-${rung.rung}`).fill(rung.reason_detail);
    }
    await clickMutation(ItOpsLead, `/api/requests/${requestId}/fulfilment`, 'submit', 240);
    const completion = { expected_state_code: 250, idempotency_key: randomUUID(), serial_number: serial,
      observed_at: new Date().toISOString(), evidence_ref: 'Synthetic RAM installation and functional check',
      installed_ram_gb: 16, functional_check_passed: true, actual_cost_paise: 240000 };
    const premature = await api('it', `/api/requests/${requestId}/complete-component`, completion);
    assert.ok([409, 422].includes(premature.statusCode), premature.body);
    await openRequest(pages.finance, baseUrl); await approve(pages.finance, 250, 'Synthetic Finance approval within component quote.');
    completion.observed_at = new Date().toISOString();
    const evidenceCounts = async () => (await owner.query(`SELECT
      (SELECT count(*)::int FROM intake_capture WHERE asset_id=$1) AS captures,
      (SELECT count(*)::int FROM service_event WHERE asset_id=$1) AS services,
      (SELECT count(*)::int FROM movement WHERE asset_id=$1) AS movements,
      (SELECT count(*)::int FROM audit_event WHERE entity_id=$1::text) AS audits,
      (SELECT count(*)::int FROM request_event WHERE request_id=$2) AS request_events,
      (SELECT ram FROM asset WHERE asset_id=$1) AS ram`, [device, requestId])).rows[0];
    const before = await evidenceCounts();
    assert.equal((await api('employee', `/api/requests/${requestId}/complete-component`, completion)).statusCode, 403);
    for (const changed of [{ serial_number: 'WRONG-SERIAL' }, { installed_ram_gb: 32 }, { actual_cost_paise: 250001 },
      { functional_check_passed: false }, { evidence_ref: '' }]) {
      const denied = await api('it', `/api/requests/${requestId}/complete-component`, { ...completion, ...changed });
      assert.ok([400, 409, 422].includes(denied.statusCode), denied.body);
    }
    assert.deepEqual(await evidenceCounts(), before);
    failAfterServiceInsert = true;
    const rollback = await api('it', `/api/requests/${requestId}/complete-component`, completion);
    assert.equal(rollback.statusCode, 500, rollback.body);
    assert.equal(failAfterServiceInsert, false, 'Failure injection must reach the real service insert');
    assert.deepEqual(await evidenceCounts(), before);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1', [requestId])).rows[0].request_state_code, 250);
    await openRequest(ItOpsLead, baseUrl);
    assert.equal(await ItOpsLead.locator('[data-ui-action="execute"]').count(), 0);
    await ItOpsLead.locator('[data-ui-action="complete_component"]').click();
    const localTime = localDateTimeValue(new Date());
    for (const [field, value] of Object.entries({ serial_number: serial, observed_at: localTime, installed_ram_gb: '16',
      actual_cost_paise: '240000', evidence_ref: completion.evidence_ref })) await ItOpsLead.locator(`#app-s44-f-${field}`).fill(value);
    await ItOpsLead.locator('#app-s44-f-functional_check_passed').check();
    const responsePromise = ItOpsLead.waitForResponse(r => new URL(r.url()).pathname === `/api/requests/${requestId}/complete-component` && r.request().method() === 'POST');
    const completed = await clickMutation(ItOpsLead, `/api/requests/${requestId}/complete-component`, 'submit', 265);
    const response = await responsePromise, body = response.request().postDataJSON();
    assert.equal(completed.stamp.terminal_outcome, 'component_upgraded');
    assert.equal(await ItOpsLead.locator('[data-ui-action="return-old-asset"]').count(), 0);
    assert.equal(await ItOpsLead.locator('[data-ui-action="execute"]').count(), 0);
    const after = await evidenceCounts();
    assert.equal(after.ram, '16 GB'); assert.equal(after.captures, before.captures + 1);
    assert.equal(after.services, before.services + 1); assert.equal(after.movements, before.movements + 1);
    assert.ok(after.audits > before.audits);
    assert.deepEqual((await owner.query('SELECT to_jsonb(s) AS state FROM asset_current_state s WHERE asset_id=$1', [device])).rows[0].state, custody);
    const receipt = completed.events.find(e => e.delta.component_completion)?.delta.component_completion;
    assert.ok(receipt.capture_id && receipt.service_event_id && receipt.movement_id);
    const service = (await owner.query('SELECT ticket_id,cost_paise,description FROM service_event WHERE event_id=$1', [receipt.service_event_id])).rows[0];
    assert.equal(service.ticket_id, requestId); assert.equal(service.cost_paise, 240000);
    assert.equal(JSON.parse(service.description).installed_ram_gb, 16);
    for (const auditId of receipt.audit_event_ids) assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1', [auditId])).rows[0].actor_person_id, people.it.id);
    assert.equal((await api('it', `/api/requests/${requestId}/complete-component`, body)).statusCode, 200);
    assert.equal((await api('it', `/api/requests/${requestId}/complete-component`, { ...body, actual_cost_paise: 230000 })).statusCode, 409);
    assert.deepEqual(await evidenceCounts(), after);
    await openRequest(employee, baseUrl); await stateVisible(employee, 265); await noOverflow(employee);
    assert.equal(await employee.locator('[data-ui-action="complete_component"]').count(), 0);
    const held = await api('employee', `/api/people/${people.employee.id}/holdings`);
    assert.ok(held.json().items.some(item => item.asset_id === device));
    assert.equal((await api('employee', `/api/assets/${device}`)).statusCode, 200);
    await employee.screenshot({ path: join(proof, `component-completed-${locationBound ? 'desktop' : 'laptop'}-375.png`), fullPage: true });
  });
  await check('notification request links open only authorized detail and resume after simulated same-tab sign-in', async () => {
    const linkedUrl = `${baseUrl}/?request_id=${requestId}`;
    const employee = pages.employee; lastPage = employee;
    await employee.goto(linkedUrl, { waitUntil: 'networkidle' });
    await employee.locator('[data-ui-s44]').getByText(requestRef, { exact: true }).waitFor();
    await stateVisible(employee, 265);
    const outsider = pages.outsider; lastPage = outsider;
    let denied;
    const captureDenied = response => {
      if (new URL(response.url()).pathname === `/api/requests/${requestId}`) denied = response;
    };
    outsider.on('response', captureDenied);
    try {
      await outsider.goto(linkedUrl, { waitUntil: 'domcontentloaded' });
      await outsider.getByText(/outside your scope|cannot perform this action/i).first().waitFor();
      assert.ok(denied, 'The denial UI must follow a real request-detail response');
      assert.equal(denied.status(), 403);
      assert.ok(!JSON.stringify(await denied.json()).includes(requestRef));
    } finally { outsider.off('response', captureDenied); }
    assert.equal(await outsider.getByText(requestRef, { exact: true }).count(), 0);
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
    try {
      const page = await context.newPage(); lastPage = page;
      page.on('pageerror', error => browserErrors.push(error.message));
      await page.goto(`${linkedUrl}&redirect=https%3A%2F%2Fexample.invalid`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Continue with Google', exact: true }).waitFor();
      assert.equal(await page.evaluate(() => sessionStorage.getItem('itam.pending-request')), null);
      // Stop before any provider navigation. This is an explicit same-tab callback
      // simulation, not Google authentication or a mocked protected API response.
      await page.route(`${baseUrl}/auth/login`, route => route.fulfill({ status: 204, body: '' }));
      const started = page.waitForRequest(r => new URL(r.url()).pathname === '/auth/login');
      await page.getByRole('button', { name: 'Continue with Google', exact: true }).click();
      await started;
      assert.equal(await page.evaluate(() => sessionStorage.getItem('itam.pending-request')), requestId);
      assert.ok(!JSON.stringify(await page.evaluate(() => ({ ...sessionStorage }))).includes('example.invalid'));
      // Install the same synthetic identity mechanism used throughout the proof,
      // then simulate the existing OAuth callback's redirect to the site root.
      await context.setExtraHTTPHeaders({ cookie: `__Host-itam-session=${people.employee.token}` });
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.locator('[data-ui-s44]').getByText(requestRef, { exact: true }).waitFor();
      await stateVisible(page, 265);
      assert.equal(await page.evaluate(() => sessionStorage.getItem('itam.pending-request')), null);
      assert.equal(new URL(page.url()).origin, baseUrl);
      await noOverflow(page);
      await page.screenshot({ path: join(proof, 'notification-link-resumed-375.png'), fullPage: true });
    } finally { await context.close(); lastPage = employee; }
  });
  assert.deepEqual(browserErrors, []);
  let videoPath;
  if (values.video) {
    const manifest = join(proof, 'video-frames.txt');
    await writeFile(manifest, videoFrames.map(frame => `file '${frame.path}'\nduration ${frame.duration}`).join('\n') + `\nfile '${videoFrames.at(-1).path}'\n`);
    await writeFile(join(proof, 'video-captions.json'), JSON.stringify(videoFrames, null, 2));
    videoPath = join(proof, 'enterprise-itam-mobile-guide.mp4');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', manifest,
      '-t', String(videoFrames.reduce((sum, frame) => sum + frame.duration, 0)), '-r', '24', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', videoPath]);
  }
  const result = { rehearsal: 'PASS', scope: 'mobile built Chrome -> real HTTP/session/CSRF -> itam_app PostgreSQL',
    checks: checks.length, results: checks, states, auth: 'synthetic session fixtures; Google identity issuance not exercised',
    proof_directory: proof, ...(videoPath ? { video_path: videoPath, video_duration_seconds: videoFrames.reduce((sum, frame) => sum + frame.duration, 0) } : {}) };
  await writeFile(join(proof, 'result.json'), JSON.stringify({ ...result, traffic }, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  if (lastPage) await lastPage.screenshot({ path: join(proof, 'failure.png'), fullPage: true }).catch(() => {});
  const result = { rehearsal: 'FAIL', activeCheck, failure: error.message, results: checks, states, traffic,
    browser_errors: browserErrors, proof_directory: proof };
  await writeFile(join(proof, 'result.json'), JSON.stringify(result, null, 2));
  console.error(JSON.stringify(result)); process.exitCode = 1;
} finally { await browser?.close(); await app?.close(); await Promise.allSettled([owner.end(), pool.end()]); }
