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

const { values } = parseArgs({ options: { 'database-url': { type: 'string' }, 'build-web': { type: 'boolean' } } });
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
const transaction = (work) => pool.transaction(async (tx) => {
  await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
  assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
  return work(tx);
});
const applicationDb = { ...pool, transaction, query: (sql, params) => transaction((tx) => tx.query(sql, params)) };
const suffix = randomUUID();
const people = Object.fromEntries(['employee', 'it', 'manager', 'security', 'sysadmin'].map((name) => [name, {
  id: `browser-${name}-${suffix}`, email: `browser-${name}-${suffix}@example.invalid`,
  token: randomBytes(32).toString('base64url'), csrf: randomBytes(32).toString('base64url'),
}]));
const locationId = randomUUID(), assetId = randomUUID();
const assetSerial = `BROWSER${suffix.replaceAll('-', '').toUpperCase()}`;
const proof = await mkdtemp('/private/tmp/itam-browser-workflow-proof-');
const traffic = [], browserErrors = [], states = [], checks = [];
let activeCheck = 'fixture setup', app, browser, lastPage, requestId, requestRef;

async function check(name, work) { activeCheck = name; await work(); checks.push({ name, pass: true }); }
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
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,10)', [people.it.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,50)', [people.security.id]);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,70)', [people.sysadmin.id]);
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
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 },
      extraHTTPHeaders: { cookie: `__Host-itam-session=${person.token}` } });
    const page = await context.newPage(); pages[name] = page;
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (error) => browserErrors.push(error.message));
    page.on('response', (response) => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith('/api/') || path === '/auth/whoami') traffic.push({ actor: name, method: response.request().method(), path, status: response.status() });
    });
  }
  await check('built employee browser authenticates against real session rows and submits a request', async () => {
    const page = pages.employee; lastPage = page;
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('[data-ui-s44] [data-ui-action="new"]').click();
    await page.locator('#app-s44-f-trigger_code').selectOption('30');
    const submitted = await clickMutation(page, '/api/requests', 'submit', 210);
    requestId = submitted.request.request_id; requestRef = submitted.request.request_ref;
    assert.equal(submitted.request.requester_employee_id, people.employee.id);
    assert.deepEqual(submitted.allowed_actions, ['cancel']);
    await page.screenshot({ path: join(proof, 'employee-submitted.png'), fullPage: true });
  });
  await check('IT uses real catalogue responses and submits evidenced verification in the browser', async () => {
    const page = pages.it; lastPage = page;
    await openRequest(page, baseUrl);
    await page.locator('[data-ui-s44] [data-ui-action="verify"]').click();
    await page.locator('#app-s44-f-sku_code option[value="3"]').waitFor({ state: 'attached' });
    await page.locator('#app-s44-f-evidence_ref').fill('Synthetic browser HR and city loaner verification');
    await page.locator('#app-s44-f-sku_code').selectOption('3');
    await page.locator('#app-s44-f-new_joiner_confirmed').check();
    await page.locator('#app-s44-f-no_healthy_loaner_in_city').check();
    const verified = await clickMutation(page, `/api/requests/${requestId}/evidence`, 'submit', 220);
    assert.equal(verified.approvers[0].person_id, people.manager.id);
  });
  await check('the actual HR manager approves through the built browser and real HTTP policy', async () => {
    const page = pages.manager; lastPage = page;
    await openRequest(page, baseUrl);
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    await clickMutation(page, `/api/requests/${requestId}/decision`, 'submit', 230);
    await page.screenshot({ path: join(proof, 'manager-approved.png'), fullPage: true });
  });
  await check('IT selects actual PostgreSQL stock and records the ladder through browser controls', async () => {
    const page = pages.it; lastPage = page;
    await openRequest(page, baseUrl);
    await page.locator('[data-ui-s44] [data-ui-action="fulfil"]').click();
    await page.locator('#app-s44-f-evidence_ref').fill('Synthetic browser physical stock inspection');
    await page.locator('#app-s44-f-selected_rung').selectOption('4');
    const stockOption = page.locator(`#app-s44-f-asset_id option[value="${assetId}"]`);
    for (let attempt = 0; attempt < 20 && !(await stockOption.count()); attempt++) {
      // Other acceptance journeys leave real stock in this disposable database.
      // Exercise the existing page control instead of assuming the fixture is on page1.
      const more = page.locator('[data-ui-s44] [data-ui-action="more-stock"]');
      if (!(await more.count())) break;
      await Promise.all([page.waitForResponse(response => new URL(response.url()).pathname === '/api/assets'), more.click()]);
      await page.waitForFunction(() => document.querySelector('[data-ui-s44]')?.getAttribute('aria-busy') === 'false');
    }
    await stockOption.waitFor({ state: 'attached' });
    await page.locator('#app-s44-f-asset_id').selectOption(assetId);
    await page.locator('#app-s44-f-city_confirmed').check();
    // No existing unit belongs to this synthetic new joiner: those earlier repair
    // inputs are explicitly unevaluable, never fabricated failed repair evidence.
    const reasons = ['hardware_constraint_shown', 'no_current_asset', 'no_upgradeability_attribute', 'no_repair_history', 'ready_to_deploy_stock'];
    for (const [rung, reason] of reasons.entries()) {
      await page.locator(`#app-s44-f-reason-${rung}`).selectOption(reason);
      await page.locator(`#app-s44-f-detail-${rung}`).fill(rung === 4 ? 'Selected synthetic stock was physically checked in Bengaluru.'
        : rung === 0 ? 'Synthetic new joiner requires a first work device.' : 'Synthetic employee has no existing device for this check.');
    }
    await clickMutation(page, `/api/requests/${requestId}/fulfilment`, 'submit', 250);
  });
  await check('browser issue commits one real custody movement, correlated audit and issued request', async () => {
    const page = pages.it; lastPage = page;
    await clickMutation(page, `/api/requests/${requestId}/execute`, 'execute', 260);
    const custody = (await owner.query('SELECT state_code,custodian_person_id FROM asset_current_state WHERE asset_id=$1', [assetId])).rows[0];
    assert.deepEqual(custody, { state_code: 120, custodian_person_id: people.employee.id });
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1 AND action_code=10', [assetId])).rows[0].n, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE entity_id=$1 AND request_id=$2 AND actor_person_id=$3 AND action_code=10',
      [assetId, requestId, people.it.id])).rows[0].n, 1);
    const transitions = (await owner.query("SELECT to_state_code,actor_employee_id FROM request_event WHERE request_id=$1 AND event_kind='transition' ORDER BY event_id", [requestId])).rows;
    assert.deepEqual(transitions.map((row) => row.to_state_code), [210, 220, 230, 250, 260]);
    assert.deepEqual(transitions.map((row) => row.actor_employee_id), [people.employee.id, people.it.id, people.manager.id, people.it.id, people.it.id]);
    await page.screenshot({ path: join(proof, 'it-issued.png'), fullPage: true });
  });
  await check('employee reopens the committed issued request on desktop and mobile', async () => {
    const page = pages.employee; lastPage = page;
    await openRequest(page, baseUrl); await stateVisible(page, 260);
    assert.equal(await page.locator('[data-ui-s44] [data-ui-action="execute"]').count(), 0);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.screenshot({ path: join(proof, `employee-issued-${width}.png`), fullPage: true });
    }
  });
  await check('S11 records an actual observation and preserves issued custody through the composed app', async () => {
    const page = pages.it; lastPage = page;
    const before = (await owner.query('SELECT to_jsonb(s) AS state FROM asset_current_state s WHERE asset_id=$1', [assetId])).rows[0].state;
    await page.locator('[data-ui-nav-item="intake-and-capture"]').click();
    await page.getByLabel('Serial number', { exact: true }).fill(assetSerial);
    await page.getByRole('button', { name: 'Check register', exact: true }).click();
    await page.getByText('Matching register record', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Capture configuration', exact: true }).click();
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    await page.getByLabel(/^Capture date/).fill(date);
    await page.getByLabel('Model', { exact: true }).fill('Synthetic browser observed configuration');
    const pending = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/intake/confirm' && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Confirm capture', exact: true }).click();
    const response = await pending;
    assert.equal(response.status(), 200, await response.text());
    const receipt = await response.json();
    await page.getByText('Configuration capture saved. The saved receipt is shown below.', { exact: true }).waitFor();
    const recorded = (await owner.query('SELECT model,current_capture_id FROM asset WHERE asset_id=$1', [assetId])).rows[0];
    assert.deepEqual(recorded, { model: 'Synthetic browser observed configuration', current_capture_id: receipt.capture_id });
    assert.deepEqual((await owner.query('SELECT to_jsonb(s) AS state FROM asset_current_state s WHERE asset_id=$1', [assetId])).rows[0].state, before);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE intake_confirmation_key=$1 AND actor_person_id=$2',
      [receipt.idempotency_key, people.it.id])).rows[0].n, 1);
    await page.screenshot({ path: join(proof, 'it-capture-receipt.png'), fullPage: true });
  });
  await check('reconciliation browser recovers from rejected creation and reloads its committed cycle', async () => {
    const page = pages.it; lastPage = page;
    await page.locator('[data-ui-nav-item="reconciliation"]').click();
    await page.locator('[data-ui-action="open-cycle"]').click();
    // The register is paginated (50 per page) and shared rehearsals seed many assets;
    // page forward until the synthetic asset's row is present, as an operator would.
    const registerRows = page.locator('[data-ui-s44] tr:has([data-ui-open])');
    const row = registerRows.filter({ hasText: assetSerial });
    await registerRows.first().waitFor();
    for (let hop = 0; await row.count() === 0; hop += 1) {
      const next = page.locator('[data-ui-action="scope-next"]');
      assert.ok(hop < 40 && await next.count() === 1, `asset ${assetSerial} not found in the register after ${hop} pages`);
      const firstBefore = await registerRows.first().innerText();
      await next.click();
      await page.waitForFunction(({ selector, before }) => {
        const first = document.querySelector(selector);
        return first !== null && first.textContent !== before;
      }, { selector: '[data-ui-s44] tr:has([data-ui-open])', before: firstBefore });
    }
    await row.locator('[data-ui-open]').click();
    await page.locator('[data-ui-action="scope-continue"]').click();
    await page.locator(`#app-s44-f-site_${locationId}`).check();
    await page.locator(`[id="ui-s44-f-scanner_${people.it.id}"]`).check();
    const start = new Date(Date.now() - 3600000).toISOString().slice(0, 16);
    const end = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
    await page.locator('#app-s44-f-window_start').fill(start);
    await page.locator('#app-s44-f-window_end').fill(end);
    await page.locator('#app-s44-f-reason').fill('Synthetic browser reconciliation acceptance');
    const before = (await owner.query('SELECT count(*)::int AS n FROM reconciliation_cycle')).rows[0].n;
    // Invalidate the selected synthetic fixture after selection; the actual
    // server must reject the stale scope without creating a cycle or receipt.
    await owner.query('UPDATE asset SET active=false WHERE asset_id=$1', [assetId]);
    try {
      const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/reconciliation/operations' && r.request().method() === 'POST');
      await page.locator('[data-ui-action="submit"]').click();
      const response = await pending;
      assert.equal(response.status(), 422, await response.text());
      assert.equal((await response.json()).error, 'ReconciliationAssetUnavailable');
      await page.locator('[data-ui-action="reload-scope"]').waitFor();
      assert.equal((await owner.query('SELECT count(*)::int AS n FROM reconciliation_cycle')).rows[0].n, before);
    } finally { await owner.query('UPDATE asset SET active=true WHERE asset_id=$1', [assetId]); }
    await page.locator('[data-ui-action="reload-scope"]').click();
    await page.locator('[data-ui-action="submit"]').waitFor();
    const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/reconciliation/operations' && r.request().method() === 'POST');
    await page.locator('[data-ui-action="submit"]').click();
    const response = await pending;
    assert.equal(response.status(), 200, await response.text());
    const receipt = await response.json();
    await page.locator('[data-ui-action="reload"]').click();
    await page.getByText(receipt.cycle_id, { exact: true }).waitFor();
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM reconciliation_cycle')).rows[0].n, before + 1);
    await page.screenshot({ path: join(proof, 'reconciliation-recovered-open.png'), fullPage: true });
  });
  await check('security browser records a real bar, reloads, replays without duplication and refuses an IT-only writer', async () => {
    const page = pages.security; lastPage = page;
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('[data-ui-nav-item="security-console"]').click();
    await page.locator('[data-ui-action="lookup"]').click();
    await page.locator('#app-s44-f-lookup_serial').fill(assetSerial);
    await page.locator('[data-ui-action="submit"]').click();
    await page.locator('[data-ui-action="bar_place"]').click();
    await page.locator('#app-s44-f-observed_at').fill(new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16).replace(' ', 'T'));
    await page.locator('#app-s44-f-evidence_ref').fill('Synthetic browser security evidence');
    await page.locator('#app-s44-f-reason_code').selectOption('10');
    const path = `/api/assets/${assetId}/security`;
    const movementCount = (await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [assetId])).rows[0].n;
    const pending = page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === 'POST');
    await page.locator('[data-ui-action="submit"]').click();
    const response = await pending;
    assert.equal(response.status(), 200, await response.text());
    const receipt = await response.json(), body = response.request().postData();
    await page.locator('[data-ui-action="reload"]').click();
    await page.locator('[data-ui-action="bar_lift"]').waitFor();
    const replay = await page.evaluate(async ({ path, body, csrf }) => {
      const result = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body });
      return { status: result.status, body: await result.json() };
    }, { path, body, csrf: people.security.csrf });
    assert.equal(replay.status, 200); assert.deepEqual(replay.body, receipt);
    const refused = await pages.it.evaluate(async ({ path, body, csrf }) => {
      const result = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body });
      return result.status;
    }, { path, body, csrf: people.it.csrf });
    assert.equal(refused, 403);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM bar_event WHERE asset_id=$1', [assetId])).rows[0].n, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM audit_event WHERE event_id=$1', [receipt.audit_event_id])).rows[0].n, 1);
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM movement WHERE asset_id=$1', [assetId])).rows[0].n, movementCount);
    await page.screenshot({ path: join(proof, 'security-bar-reloaded.png'), fullPage: true });
  });
  await check('governance browser publishes a future policy and keeps the IT policy view read-only', async () => {
    const page = pages.sysadmin; lastPage = page;
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    const loaded = page.waitForResponse(r => new URL(r.url()).pathname === '/api/policy');
    await page.locator('[data-ui-nav-item="admin-configuration"]').click();
    const initial = await (await loaded).json();
    assert.ok(initial.head, 'Published initial policy prerequisite required');
    await page.locator('[data-ui-action="publish"]').click();
    const effective = new Date(Date.parse(`${initial.head.effective_on}T00:00:00+05:30`) + 86400000)
      .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    await page.locator('#app-s44-f-effective_on').fill(effective);
    await page.locator('#app-s44-f-reason').fill('Synthetic browser policy acceptance');
    await page.getByLabel('Queue width threshold', { exact: true }).fill('83');
    const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/policy/publications' && r.request().method() === 'POST');
    await page.locator('[data-ui-action="submit"]').click();
    const response = await pending;
    assert.equal(response.status(), 200, await response.text());
    const receipt = await response.json();
    assert.equal(receipt.values['queue.width_threshold'], 83);
    const reloaded = page.waitForResponse(r => new URL(r.url()).pathname === '/api/policy');
    await page.locator('[data-ui-action="reload"]').click();
    const after = await (await reloaded).json();
    assert.equal(after.head.version_id, receipt.version_id);
    assert.equal(after.current.version_id, initial.current.version_id);
    await page.getByText(new RegExp(receipt.version_id)).waitFor();
    await page.screenshot({ path: join(proof, 'policy-future-publication.png'), fullPage: true });
    // Navigation from an editable form must not preserve its submit action in S41.
    await page.locator('[data-ui-action="publish"]').click();
    await page.locator('[data-ui-nav-item="it-policy"]').click();
    await page.locator('[data-ui-action="history"]').waitFor();
    assert.equal(await page.locator('[data-ui-action="submit"], [data-ui-action="publish"]').count(), 0);
    await page.locator('[data-ui-action="history"]').click();
    await page.locator(`[data-ui-open="${receipt.version_id}"]`).click();
    assert.equal(await page.locator('[data-ui-action="revert"]').count(), 0);
  });
  await check('RBAC browser shows real grant history with unknown evidence and no write controls', async () => {
    const page = pages.sysadmin; lastPage = page;
    const pending = page.waitForResponse(r => new URL(r.url()).pathname === '/api/rbac/grants');
    await page.locator('[data-ui-nav-item="rbac-and-roles"]').click();
    const response = await pending;
    assert.equal(response.status(), 200, await response.text());
    const read = await response.json();
    assert.equal(read.writes_available, true);
    assert.equal(read.can_administer, false);
    const grant = read.grants.find(g => g.person_id === people.security.id && g.role_code === 50);
    assert.ok(grant); assert.equal(grant.authority, 'unknown');
    await page.locator(`[data-ui-open="${grant.person_id}:${grant.role_code}:${grant.granted_at}"]`).click();
    await page.getByText('unknown', { exact: true }).waitFor();
    assert.equal(await page.locator('[data-ui-action="grant"], [data-ui-action="revoke"], [data-ui-action="submit"]').count(), 0);
    await page.screenshot({ path: join(proof, 'rbac-grant-history.png'), fullPage: true });
  });
  assert.deepEqual(states, [210, 220, 230, 250, 260]);
  assert.deepEqual(browserErrors, []);
  const refusals = traffic.filter(entry => entry.status >= 400);
  assert.deepEqual(refusals, [
    { actor: 'it', method: 'POST', path: '/api/reconciliation/operations', status: 422 },
    { actor: 'it', method: 'POST', path: `/api/assets/${assetId}/security`, status: 403 },
  ]);
  assert.ok(traffic.length > 15);
  const result = { rehearsal: 'PASS', scope: 'built Chrome browser -> production Fastify/session/CSRF/policy -> itam_app PostgreSQL',
    checks: checks.length, results: checks, states, api_responses: traffic.length, browser_errors: browserErrors.length,
    auth: 'explicit synthetic session fixtures; Google identity issuance not exercised', proof_directory: proof };
  await writeFile(join(proof, 'result.json'), JSON.stringify({ ...result, traffic }, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  if (lastPage) await lastPage.screenshot({ path: join(proof, 'failure.png'), fullPage: true }).catch(() => {});
  const result = { rehearsal: 'FAIL', activeCheck, failure: error.message, results: checks, states, traffic,
    browser_errors: browserErrors, proof_directory: proof };
  await writeFile(join(proof, 'result.json'), JSON.stringify(result, null, 2));
  console.error(JSON.stringify(result)); process.exitCode = 1;
} finally { await browser?.close(); await app?.close(); await Promise.allSettled([owner.end(), pool.end()]); }
