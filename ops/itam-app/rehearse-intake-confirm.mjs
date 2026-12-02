// Actual coordinator + adapters on the local disposable C13 database; no production URL or real identities.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createIntakeDb, createIntakeTxAdapter } from '../../dist/db/adapters/intake-adapters.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { confirmBaselineCustody, confirmIntake, getIntakeContext, getIntakeLocations } from '../../dist/services/intake.js';
import { requestAssetOwnership } from '../../dist/services/request-asset-ownership.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every((key) => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [];
let activeCheck = 'startup', rowNumber = 0;

function handle(intercept) {
  return { ...pool, transaction: (work) => pool.transaction(async (tx) => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '10s'");
    assert.equal((await tx.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
    return work(intercept ? { query: async (sql, params) => {
      const result = await tx.query(sql, params);
      await intercept(sql, params, tx);
      return result;
    } } : tx);
  }) };
}
const app = handle(), db = createIntakeDb(app);
const suffix = randomUUID(), person = `intake-coordinator-${suffix}`, otherPerson = `intake-coordinator-other-${suffix}`;
const actor = { kind: 'human', person_id: person };
const digest = createHash('sha256').update(`synthetic intake fixture ${suffix}`).digest('hex');

async function check(name, work) { activeCheck = name; await work(); results.push({ name, pass: true }); }
async function counts() {
  return (await owner.query(`SELECT (SELECT count(*)::int FROM asset) AS assets,
    (SELECT count(*)::int FROM intake_capture) AS captures, (SELECT count(*)::int FROM intake_confirmation) AS operations,
    (SELECT count(*)::int FROM movement) AS movements, (SELECT count(*)::int FROM audit_event) AS audits`)).rows[0];
}
async function snapshot(id) {
  return (await owner.query(`SELECT to_jsonb(a) AS asset, to_jsonb(s) AS custody FROM asset a
    LEFT JOIN asset_current_state s USING(asset_id) WHERE a.asset_id=$1`, [id])).rows[0];
}
async function unchangedOnReject(id, work, expected) {
  const before = await counts(), state = await snapshot(id);
  await assert.rejects(work, expected);
  assert.deepEqual(await counts(), before);
  assert.deepEqual(await snapshot(id), state);
}
async function newAsset({ baseline = true, custody = false } = {}) {
  const id = randomUUID(), serial = `INTAKE${randomUUID().replaceAll('-', '').toUpperCase()}`;
  await owner.query('BEGIN');
  try {
    await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing,
      model,config_source_code) VALUES ($1,$2,10,true,false,true,$3,$4)`, [id, serial, baseline ? 'Undated workbook model' : null, baseline ? 20 : null]);
    if (baseline) {
      const staged = await owner.query(`INSERT INTO legacy_import_staging(file_digest,import_job_id,sheet_tab,sheet_row_number,
        row_payload,serial_raw,row_content_hash) VALUES ($1,$2,'Synthetic intake acceptance',$3,$4,$5,$1) RETURNING staging_row_id`,
        [digest, suffix, ++rowNumber, JSON.stringify({ Serial: serial, Model: 'Undated workbook model' }), serial]);
      await owner.query(`INSERT INTO asset_import_row(staging_row_id,asset_id,issues,imported_by) VALUES ($1,$2,'[]',$3)`,
        [staged.rows[0].staging_row_id, id, person]);
    }
    await owner.query('COMMIT');
  } catch (error) { await owner.query('ROLLBACK'); throw error; }
  if (custody) await app.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: id,
    from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 10,
    custodian_person_id: person, custodian_location_id: null, actor_kind_code: 10, actor_id: person,
    origin_system_code: 10, movement_kind_code: 30, event_at: '2026-01-01T00:00:00Z', attribute_delta: null }));
  return { id, serial };
}
async function requestFor(target, changes = {}) {
  const context = await getIntakeContext(db, actor, target.id);
  return { idempotency_key: randomUUID(), operation: 'recapture', asset_id: target.id,
    serial_number: context.serial_number, expected_serial: context.expected_serial,
    expected_capture_id: context.expected_capture_id, expected_movement_id: context.expected_movement_id,
    captured_on: '2026-09-07', observed_at: '2026-09-07T09:00:00.123456+05:30',
    source_code: 10, config_source_code: 10, enrichment_status_code: 10, vendor_system_code: null,
    confirmed_fields: { cpu: null, ram: '16 GB', disk: null, os: null, model: 'Observed model',
      os_name: null, os_version: null, cpu_family: null, is_intel_mac: null }, ...changes };
}

try {
  await owner.connect();
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=24')).rows[0].n, 1, 'M24 is required');
  for (const id of [person, otherPerson]) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
      VALUES ($1,$1,'Synthetic intake','Acceptance',$2,'active')`, [id, `${id}@example.invalid`]);
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES ($1,10)', [id]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES ('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  const baseline = await newAsset(), initial = await requestFor(baseline);
  let first;
  await check('baseline without custody commits capture, audit and receipt with exact microseconds', async () => {
    const before = await counts();
    first = await confirmIntake(db, actor, initial);
    assert.deepEqual(first.movement_ids, []);
    assert.deepEqual(await counts(), { ...before, captures: before.captures + 1, operations: before.operations + 1, audits: before.audits + 1 });
    assert.equal((await snapshot(baseline.id)).custody, null);
    const context = await getIntakeContext(db, actor, baseline.id);
    assert.equal(context.expected_capture_id, first.capture_id);
    assert.equal(context.observed_at, '2026-09-07T03:30:00.123456Z');
    assert.equal((await owner.query('SELECT intake_confirmation_key FROM audit_event WHERE event_id=$1', [first.audit_event_ids[0]])).rows[0].intake_confirmation_key, first.idempotency_key);
  });
  await check('replay survives newer capture and custody; changed payload or actor conflicts without writes', async () => {
    await confirmIntake(db, actor, await requestFor(baseline, { captured_on: '2026-09-08', observed_at: null }));
    await app.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: baseline.id,
      from_state_code: null, to_state_code: 110, action_code: 140, custodian_kind_code: 10,
      custodian_person_id: person, custodian_location_id: null, actor_kind_code: 10, actor_id: person,
      origin_system_code: 10, movement_kind_code: 30, event_at: '2026-09-08T00:00:00Z', attribute_delta: null }));
    const before = await counts();
    assert.deepEqual(await confirmIntake(db, actor, { ...initial, observed_at: '2026-09-07T03:30:00.123456Z' }), first);
    assert.deepEqual(await counts(), before);
    await unchangedOnReject(baseline.id, () => confirmIntake(db, actor, { ...initial, captured_on: '2026-09-06', observed_at: null }), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(baseline.id, () => confirmIntake(db, { kind: 'human', person_id: otherPerson }, initial), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(baseline.id, () => confirmIntake(db, actor, { ...initial, idempotency_key: randomUUID() }), { name: 'StaleIntakeRefusedError' });
  });
  await check('revoked IT role and stale HR data refuse even an otherwise identical replay', async () => {
    await owner.query('UPDATE auth_role_member SET revoked_at=now() WHERE person_id=$1', [person]);
    await unchangedOnReject(baseline.id, () => confirmIntake(db, actor, initial), { name: 'IntakePermissionRefusedError' });
    await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1', [person]);
    await owner.query("UPDATE sync_state SET last_synced_at=now()-interval '25 hours' WHERE source='hrms.employee_master'");
    await unchangedOnReject(baseline.id, () => confirmIntake(db, actor, initial), { name: 'IntakePermissionRefusedError' });
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  });
  await check('a real concurrent same-key waiter receives the committed original receipt', async () => {
    const target = await newAsset(), request = await requestFor(target);
    let release, entered;
    const gate = new Promise((resolve) => { release = resolve; });
    const locked = new Promise((resolve) => { entered = resolve; });
    const firstDb = createIntakeDb(handle(async (sql) => {
      if (sql.includes("'intake-confirmation:'")) { entered(); await gate; }
    }));
    const before = await counts(), a = confirmIntake(firstDb, actor, request);
    await locked;
    const b = confirmIntake(db, actor, request);
    try {
      let waiting = false;
      for (let attempt = 0; attempt < 40 && !waiting; attempt++) {
        waiting = (await owner.query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND wait_event='advisory') AS waiting")).rows[0].waiting;
        if (!waiting) await new Promise((resolve) => setTimeout(resolve, 25));
      }
      assert.ok(waiting, 'second coordinator must actually wait on the operation key');
    } finally { release(); }
    const [left, right] = await Promise.all([a, b]);
    assert.deepEqual(left, right);
    assert.deepEqual(await counts(), { ...before, captures: before.captures + 1, operations: before.operations + 1, audits: before.audits + 1 });
  });
  await check('backdated observations do not override newer facts; correction atomically recomputes winner', async () => {
    const target = await newAsset();
    const current = await confirmIntake(db, actor, await requestFor(target));
    const olderRequest = await requestFor(target, { captured_on: '2026-09-06', observed_at: null });
    olderRequest.confirmed_fields = { ...olderRequest.confirmed_fields, model: 'Earlier physical observation' };
    const older = await confirmIntake(db, actor, olderRequest);
    assert.equal((await getIntakeContext(db, actor, target.id)).expected_capture_id, current.capture_id);
    const corrected = await confirmIntake(db, actor, await requestFor(target, { operation: 'correct_capture',
      corrects_capture_id: current.capture_id, correction_reason: 'Physical observation date corrected', captured_on: '2026-09-05', observed_at: null }));
    assert.ok(corrected.reversal_capture_id);
    assert.deepEqual(corrected.movement_ids, []);
    const context = await getIntakeContext(db, actor, target.id);
    assert.equal(context.expected_capture_id, older.capture_id);
    assert.equal(context.confirmed_fields.model, 'Earlier physical observation');
    await unchangedOnReject(target.id, async () => confirmIntake(db, actor, await requestFor(target, { operation: 'correct_capture',
      corrects_capture_id: current.capture_id, correction_reason: 'Repeated correction' })), { name: 'IntakeConflictRefusedError' });
  });
  await check('historical correction retains old observation serial without colliding with its later reuse', async () => {
    const target = await newAsset();
    const historical = await confirmIntake(db, actor, await requestFor(target, { captured_on: '2026-09-01', observed_at: null }));
    const current = await confirmIntake(db, actor, await requestFor(target));
    const newSerial = `CORRECTED${randomUUID().replaceAll('-', '').toUpperCase()}`;
    const corrected = await confirmIntake(db, actor, await requestFor(target, { operation: 'correct_capture',
      corrects_capture_id: current.capture_id, correction_reason: 'Serial transcription corrected', serial_number: newSerial,
      captured_on: '2026-09-08', observed_at: null }));
    await owner.query(`INSERT INTO asset(serial_number,asset_class_code,person_issuable,location_bound,data_bearing) VALUES ($1,10,true,false,true)`, [target.serial]);
    await confirmIntake(db, actor, await requestFor(target, { operation: 'correct_capture',
      corrects_capture_id: historical.capture_id, correction_reason: 'Earlier configuration corrected', serial_number: target.serial,
      captured_on: '2026-09-01', observed_at: null }));
    const context = await getIntakeContext(db, actor, target.id);
    assert.equal(context.serial_number, newSerial);
    assert.equal(context.expected_capture_id, corrected.capture_id);
  });
  const withCustody = await newAsset({ custody: true });
  await check('capture with custody adds its attribute movement while preserving the custody watermark', async () => {
    const before = await snapshot(withCustody.id);
    const receipt = await confirmIntake(db, actor, await requestFor(withCustody));
    assert.equal(receipt.movement_ids.length, 1);
    assert.deepEqual((await snapshot(withCustody.id)).custody, before.custody);
  });
  const phases = [
    ['capture', /INSERT INTO itam\.intake_capture/], ['projection', /SELECT \* FROM itam\.intake_project_capture/],
    ['audit', /INSERT INTO audit_event/], ['receipt', /INSERT INTO itam\.intake_confirmation/],
  ];
  for (const [phase, pattern] of phases) await check(`failure after ${phase} rolls back everything and leaves the same key retryable`, async () => {
    const request = await requestFor(withCustody);
    request.confirmed_fields = { ...request.confirmed_fields, model: `Observed ${phase} model` };
    const failingDb = createIntakeDb(handle(async (sql) => { if (pattern.test(sql)) throw new Error(`Injected failure after ${phase}`); }));
    await unchangedOnReject(withCustody.id, () => confirmIntake(failingDb, actor, request), new RegExp(`Injected failure after ${phase}`));
    assert.equal((await owner.query('SELECT count(*)::int AS n FROM intake_confirmation WHERE idempotency_key=$1', [request.idempotency_key])).rows[0].n, 0);
    const receipt = await confirmIntake(db, actor, request);
    assert.equal(receipt.idempotency_key, request.idempotency_key);
  });
  await check('unproven assets refuse in coordinator and retain the SQL absent-custody gate', async () => {
    const target = await newAsset({ baseline: false }), request = await requestFor(target);
    await unchangedOnReject(target.id, () => confirmIntake(db, actor, request), { name: 'IntakeProvenanceRefusedError' });
    await unchangedOnReject(target.id, () => app.transaction(async (tx) => {
      const adapter = createIntakeTxAdapter(tx);
      await adapter.insertCapture({ capture_id: randomUUID(), confirmation_key: request.idempotency_key, asset_id: target.id,
        confirmed_by_actor_id: person, is_reversal: false, corrects_capture_id: null, serial_number: target.serial,
        source_code: 10, config_source_code: 10, vendor_system_code: null, enrichment_status_code: 10, raw_vendor_response: null,
        confirmed_fields: request.confirmed_fields, captured_on: request.captured_on, event_at: request.observed_at, event_time_is_date_only: false });
      await adapter.projectCapture({ ...request, confirmation_key: request.idempotency_key });
    }), { constraint: 'intake_custody_context' });
  });
  await check('tag-only baseline has an explicit serial-establishment refusal, never invented identity', async () => {
    const target = await newAsset();
    await owner.query('UPDATE asset SET serial_number=NULL WHERE asset_id=$1', [target.id]);
    await unchangedOnReject(target.id, () => getIntakeContext(db, actor, target.id), { name: 'IntakeSerialMissingRefusedError' });
  });
  const location = randomUUID(), inactiveLocation = randomUUID();
  await owner.query(`INSERT INTO asset_location(location_id,name,city,active) VALUES
    ($1,$2,'Bangalore',true),($3,$4,'Bangalore',false)`, [location, `Synthetic stock ${suffix}`, inactiveLocation, `Inactive synthetic stock ${suffix}`]);
  await check('accepted desktop assignment survives RAM recapture but ends on actual custody return', async () => {
    const desktop = await newAsset();
    await owner.query('UPDATE asset SET asset_class_code=30,person_issuable=false,location_bound=true WHERE asset_id=$1', [desktop.id]);
    const marker = { uploaded_custody_acceptance: { asset_id: desktop.id,
      target: { state_code: 130, person_id: null, location_id: location, assigned_person_id: person },
      basis: 'explicit_user_acceptance_of_uploaded_custody', prior_observation_at: null, physical_scan_performed: false } };
    const move = (from, to, action, kind, delta) => app.transaction(tx => createMovementDb(tx).applyMovement({
      asset_id: desktop.id, from_state_code: from, to_state_code: to, action_code: action,
      custodian_kind_code: 20, custodian_person_id: null, custodian_location_id: location,
      actor_kind_code: 10, actor_id: person, origin_system_code: 10, movement_kind_code: kind,
      event_at: new Date(), attribute_delta: delta }));
    await move(null, 110, 140, 30, null);
    await move(110, 130, 10, 10, marker);
    const owns = id => app.transaction(async tx => (await tx.query(
      `SELECT ${requestAssetOwnership('$1::uuid', '$2::text')} AS owned`, [desktop.id, id])).rows[0].owned);
    const custody = (await snapshot(desktop.id)).custody;
    assert.equal(await owns(person), true);
    assert.equal(await owns(otherPerson), false);
    for (const ram of ['8 GB', '16 GB']) {
      const request = await requestFor(desktop, { captured_on: ram === '8 GB' ? '2026-09-07' : '2026-09-08', observed_at: null });
      request.confirmed_fields.ram = ram;
      const receipt = await confirmIntake(db, actor, request);
      assert.equal(receipt.movement_ids.length, 1);
      assert.deepEqual((await snapshot(desktop.id)).custody, custody);
      const attribute = (await owner.query('SELECT intake_confirmation_key,from_state_code,to_state_code FROM movement WHERE movement_id=$1',
        [receipt.movement_ids[0]])).rows[0];
      assert.equal(attribute.intake_confirmation_key, request.idempotency_key);
      assert.equal(attribute.from_state_code, 130); assert.equal(attribute.to_state_code, 130);
      assert.equal(await owns(person), true); assert.equal(await owns(otherPerson), false);
    }
    assert.equal((await snapshot(desktop.id)).asset.ram, '16 GB');
    await move(130, 190, 20, 40, { custody_operation: { operation: 'asset_return', evidence_ref: 'Synthetic desktop return' } });
    assert.equal(await owns(person), false);
    assert.equal(await owns(otherPerson), false);
  });
  const stockRequest = (target, changes = {}) => ({ idempotency_key: randomUUID(), asset_id: target.id,
    expected_movement_id: null, observed_at: '2026-08-31T09:00:00.654321+05:30', location_id: location, available_for_issue: true, ...changes });
  const stock = await newAsset(), stockInput = stockRequest(stock);
  let stockReceipt;
  await check('explicit available-stock observation commits one location birth and human audit, no capture or purchase receipt', async () => {
    const options = await getIntakeLocations(db, actor);
    assert.ok(options.locations.some((item) => item.location_id === location));
    assert.ok(options.locations.every((item) => item.location_id !== inactiveLocation));
    const before = await counts();
    stockReceipt = await confirmBaselineCustody(db, actor, stockInput);
    assert.deepEqual(await counts(), { ...before, movements: before.movements + 1, audits: before.audits + 1 });
    const current = (await snapshot(stock.id)).custody;
    assert.equal(current.state_code, 110);
    assert.equal(current.custodian_location_id, location);
    assert.equal(current.as_of_movement_id, stockReceipt.movement_id);
    const evidence = (await owner.query(`SELECT actor_id,actor_kind_code,origin_system_code,
      to_char(event_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS observed_at
      FROM movement WHERE movement_id=$1`, [stockReceipt.movement_id])).rows[0];
    assert.deepEqual(evidence, { actor_id: person, actor_kind_code: 10, origin_system_code: 10, observed_at: '2026-08-31T03:30:00.654321Z' });
  });
  await check('stock replay retains exact original receipt after issue and refuses changed actor, input, asset or endpoint', async () => {
    await app.transaction((tx) => createMovementDb(tx).applyMovement({ asset_id: stock.id,
      from_state_code: 110, to_state_code: 120, action_code: 10, custodian_kind_code: 10,
      custodian_person_id: otherPerson, custodian_location_id: null, actor_kind_code: 10, actor_id: person,
      origin_system_code: 10, movement_kind_code: 10, event_at: '2026-09-01T00:00:00Z', attribute_delta: null }));
    const before = await counts();
    assert.deepEqual(await confirmBaselineCustody(db, actor, { ...stockInput, observed_at: '2026-08-31T03:30:00.654321Z' }), stockReceipt);
    assert.deepEqual(await counts(), before);
    await unchangedOnReject(stock.id, () => confirmBaselineCustody(db, { kind: 'human', person_id: otherPerson }, stockInput), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(stock.id, () => confirmBaselineCustody(db, actor, { ...stockInput, location_id: inactiveLocation }), { name: 'IdempotencyConflictError' });
    const other = await newAsset();
    await unchangedOnReject(other.id, () => confirmBaselineCustody(db, actor, { ...stockInput, asset_id: other.id }), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(other.id, () => confirmBaselineCustody(db, actor, stockRequest(other, { idempotency_key: initial.idempotency_key })), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(stock.id, async () => confirmIntake(db, actor, await requestFor(stock, { idempotency_key: stockInput.idempotency_key })), { name: 'IdempotencyConflictError' });
    await unchangedOnReject(stock.id, () => confirmBaselineCustody(db, actor, stockRequest(stock)), { name: 'BaselineCustodyAlreadyRecordedRefusedError' });
  });
  await check('stock confirmation refuses unknown/inactive location, missing provenance, future observation and revoked IT', async () => {
    const target = await newAsset(), unproven = await newAsset({ baseline: false });
    for (const location_id of [randomUUID(), inactiveLocation]) await unchangedOnReject(target.id,
      () => confirmBaselineCustody(db, actor, stockRequest(target, { location_id })), { name: 'BaselineLocationRefusedError' });
    await unchangedOnReject(unproven.id, () => confirmBaselineCustody(db, actor, stockRequest(unproven)), { name: 'IntakeProvenanceRefusedError' });
    await unchangedOnReject(target.id, () => confirmBaselineCustody(db, actor, stockRequest(target, { observed_at: '9999-01-01T00:00:00Z' })), { name: 'BaselineObservationTimeRefusedError' });
    await owner.query('UPDATE auth_role_member SET revoked_at=now() WHERE person_id=$1', [person]);
    await unchangedOnReject(target.id, () => confirmBaselineCustody(db, actor, stockRequest(target)), { name: 'IntakePermissionRefusedError' });
    await unchangedOnReject(stock.id, () => confirmBaselineCustody(db, actor, stockInput), { name: 'IntakePermissionRefusedError' });
    await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1', [person]);
  });
  await check('concurrent identical stock key produces one birth; competing keys for one asset cannot create another', async () => {
    const target = await newAsset(), input = stockRequest(target), before = await counts();
    const [left, right] = await Promise.all([confirmBaselineCustody(db, actor, input), confirmBaselineCustody(db, actor, input)]);
    assert.deepEqual(left, right);
    assert.deepEqual(await counts(), { ...before, movements: before.movements + 1, audits: before.audits + 1 });
    const competing = await newAsset(), beforeRace = await counts();
    const race = await Promise.allSettled([confirmBaselineCustody(db, actor, stockRequest(competing)), confirmBaselineCustody(db, actor, stockRequest(competing))]);
    assert.equal(race.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(race.find((result) => result.status === 'rejected').reason.name, 'BaselineCustodyAlreadyRecordedRefusedError');
    assert.deepEqual(await counts(), { ...beforeRace, movements: beforeRace.movements + 1, audits: beforeRace.audits + 1 });
  });
  await check('concurrent same global stock key on different assets conflicts without giving both assets custody', async () => {
    const left = await newAsset(), right = await newAsset(), key = randomUUID(), before = await counts();
    const race = await Promise.allSettled([confirmBaselineCustody(db, actor, stockRequest(left, { idempotency_key: key })),
      confirmBaselineCustody(db, actor, stockRequest(right, { idempotency_key: key }))]);
    assert.equal(race.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(race.find((result) => result.status === 'rejected').reason.name, 'IdempotencyConflictError');
    assert.deepEqual(await counts(), { ...before, movements: before.movements + 1, audits: before.audits + 1 });
    assert.equal([(await snapshot(left.id)).custody, (await snapshot(right.id)).custody].filter(Boolean).length, 1);
  });
  for (const [phase, pattern] of [['birth', /SELECT \* FROM applyMovement/], ['audit', /INSERT INTO audit_event/]]) {
    await check(`stock failure after ${phase} rolls birth and audit back; same key remains retryable`, async () => {
      const target = await newAsset(), input = stockRequest(target);
      const failingDb = createIntakeDb(handle(async (sql) => { if (pattern.test(sql)) throw new Error(`Injected stock ${phase} failure`); }));
      await unchangedOnReject(target.id, () => confirmBaselineCustody(failingDb, actor, input), new RegExp(`Injected stock ${phase} failure`));
      const receipt = await confirmBaselineCustody(db, actor, input);
      assert.equal(receipt.idempotency_key, input.idempotency_key);
    });
  }
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'authenticated-compatible intake coordinator; actual itam_app PostgreSQL adapters',
    checks: results.length, results, browser_session: 'not exercised by this database acceptance' }));
} catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error.code === 'ERR_ASSERTION' || /^[0-9A-Z]{5}$/.test(error.code ?? '') ? error.message : error.name,
    sqlstate: error.code ?? null, constraint: error.constraint ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled([owner.end(), pool.end()]); }
