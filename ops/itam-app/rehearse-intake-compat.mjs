// C13b compatibility participants only; no public confirmation/auth/authority claim.
// Synthetic rows stay in the explicitly named local scratch DB for inspection.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';

const clients = [], results = [];
const codes = { source: 30001, config: 30002, vendor: 30003, outcome: 30004 };
// These four sentinels are test-only storage values, never production mappings.
const stamp = '2026-01-02T00:00:00.000Z';
let connectionString, activeCheck = 'startup', finance, intake, spine, evidence;

function guardedClient() {
  assert.ok(connectionString, 'Explicit --database-url is required; no environment URL is accepted');
  const url = new URL(connectionString);
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol), 'Only a PostgreSQL URL is accepted');
  const database = decodeURIComponent(url.pathname.slice(1));
  assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/, 'Only itam_rehearsal_* databases are accepted');
  assert.ok([...url.searchParams.keys()].every(key => key === 'host'), 'URL overrides are refused except a local Unix-socket host');
  if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')), 'Query host must be an absolute local Unix-socket directory');
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  const host = client.connectionParameters.host;
  assert.ok(['localhost', '127.0.0.1', '::1'].includes(host) || isAbsolute(host ?? ''), 'Only localhost or a local Unix socket is accepted');
  assert.equal(client.connectionParameters.database, database, 'Resolved database must match the explicitly named rehearsal DB');
  return client;
}

async function connect(appRole = false) {
  const client = guardedClient();
  clients.push(client);
  await client.connect();
  await client.query("SET search_path = itam, pg_catalog; SET statement_timeout = '8s'; SET lock_timeout = '8s'");
  assert.equal((await client.query('SELECT current_database() AS name')).rows[0].name, client.connectionParameters.database);
  if (appRole) {
    await client.query('SET ROLE itam_app');
    assert.equal((await client.query('SELECT current_user AS name')).rows[0].name, 'itam_app');
  }
  return client;
}

async function transaction(client, work) {
  await client.query('BEGIN');
  try {
    const value = await work();
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function check(name, work) {
  activeCheck = name;
  await work();
  results.push({ name, pass: true });
}

async function counts(client) {
  return (await client.query(`SELECT
    (SELECT count(*)::int FROM asset) AS assets,
    (SELECT count(*)::int FROM intake_capture) AS captures,
    (SELECT count(*)::int FROM intake_confirmation) AS operations,
    (SELECT count(*)::int FROM movement) AS movements,
    (SELECT count(*)::int FROM document) AS documents,
    (SELECT count(*)::int FROM document_tag) AS tags,
    (SELECT count(*)::int FROM document_line) AS lines,
    (SELECT count(*)::int FROM coverage) AS coverages,
    (SELECT count(*)::int FROM audit_event) AS audits`)).rows[0];
}

async function refuses(client, name, work, { code = ['23514', '23503', '23505'], constraint, errorType, commit = false } = {}) {
  activeCheck = name;
  const before = await counts(client);
  let caught, phase = 'write';
  await client.query('BEGIN');
  try { await work(); phase = 'commit'; await client.query('COMMIT'); }
  catch (error) { caught = error; }
  finally { await client.query('ROLLBACK'); }
  assert.ok(caught, `${name}: invalid transaction was accepted`);
  if (errorType) assert.ok(caught instanceof errorType, `${name}: wrong application refusal ${caught.constructor.name}`);
  else assert.ok((Array.isArray(code) ? code : [code]).includes(caught.code), `${name}: unexpected SQLSTATE ${caught.code}: ${caught.message}`);
  if (constraint) assert.equal(caught.constraint, constraint, `${name}: wrong constraint`);
  if (commit) assert.equal(phase, 'commit', `${name}: expected deferred commit refusal`);
  assert.deepEqual(await counts(client), before, `${name}: partial rows survived rejection`);
  results.push({ name, pass: true, sqlstate: caught.code ?? null, constraint: caught.constraint ?? null });
}

async function newPerson(owner, suffix) {
  const person = `intake-compat-human-${suffix}`;
  await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status)
    VALUES ($1,$1,'Synthetic compatibility human','Fixture',$2,'active')`, [person, `${suffix}@example.invalid`]);
  return person;
}

async function newAsset(owner) {
  const id = randomUUID(), serial = `COMPAT${randomUUID().replaceAll('-', '').toUpperCase()}`;
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES ($1,$2,10,true,false,true)`, [id, serial]);
  return { id, serial };
}

function documentFacts(id = randomUUID()) {
  return { document_id: id, document_type_code: codes.source, invoice_number: null, invoice_date: null,
    vendor_name: 'Synthetic compatibility vendor', vendor_gstin: null, taxable_value_paise: null,
    cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, total_paise: 0n,
    currency: 'INR', fx_rate: null, fx_date: null, recorded_at: new Date(stamp) };
}

function tagsFor(target) {
  return [{ entity_type_code: codes.source, entity_id: target.id, tag_role_code: codes.config, recorded_at: new Date(stamp) }];
}

function coverageFacts(target, id = randomUUID()) {
  return { coverage_id: id, asset_id: target.id, coverage_type_code: codes.source, provider_name: 'Synthetic coverage',
    policy_or_contract_number: null, starts_on: '2026-01-02', coverage_until: '2027-01-02', scope_note: null,
    cost_paise: null, currency: 'INR', fx_rate: null, fx_date: null, document_id: null,
    source_code: codes.config, recorded_at: new Date(stamp), valid_from: new Date(stamp), valid_to: null };
}

async function seedLegacy(owner, output) {
  assert.equal((await owner.query('SELECT count(*)::int AS count FROM migration WHERE number=22')).rows[0].count, 1, 'Seed legacy after M22');
  assert.equal((await owner.query('SELECT count(*)::int AS count FROM migration WHERE number=23')).rows[0].count, 0, 'Seed legacy before M23');
  let fixture;
  await transaction(owner, async () => {
    const run = randomUUID().replaceAll('-', '');
    const actor = await newPerson(owner, run), otherActor = await newPerson(owner, `other-${run}`);
    const target = await newAsset(owner), legacyActor = randomUUID(), document = randomUUID(), coverage = randomUUID();
    await owner.query(`INSERT INTO document(document_id,document_type_code,vendor_name,total_paise,uploaded_by_actor_id,recorded_at)
      VALUES ($1,$2,'Synthetic pre-M23 evidence',0,$3,$4)`, [document, codes.source, legacyActor, stamp]);
    await owner.query(`INSERT INTO document_tag(document_id,entity_type_code,entity_id,tag_role_code,recorded_at)
      VALUES ($1,$2,$3,$4,$5)`, [document, codes.source, target.id, codes.config, stamp]);
    await owner.query(`INSERT INTO coverage(coverage_id,asset_id,coverage_type_code,coverage_until,document_id,
      source_code,confirmed_by_actor_id,recorded_at,valid_from)
      VALUES ($1,$2,$3,'2027-01-02',$4,$5,$6,$7,$7)`, [coverage, target.id, codes.source, document, codes.config, legacyActor, stamp]);
    fixture = { format: 'itam-c13b-synthetic-legacy-v1', database: owner.connectionParameters.database,
      actor, otherActor, target, legacyActor, document, coverage,
      documentBefore: (await owner.query('SELECT to_jsonb(d) AS row FROM document d WHERE document_id=$1', [document])).rows[0].row,
      coverageBefore: (await owner.query('SELECT to_jsonb(c) AS row FROM coverage c WHERE coverage_id=$1', [coverage])).rows[0].row };
  });
  await writeFile(output, `${JSON.stringify(fixture, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  results.push({ name: 'committed synthetic UUID document/tag/coverage before M23', pass: true });
}

async function evidenceChecks(owner, app, fixture) {
  const adapter = finance.createFinanceFactsTxAdapter({ query: (sql, values) => app.query(sql, values) });
  const actor = { kind: 'human', person_id: fixture.actor };
  await check('M23 preserves complete legacy evidence rows and exposes separate nullable person fields', async () => {
    const document = (await owner.query('SELECT to_jsonb(d) AS row FROM document d WHERE document_id=$1', [fixture.document])).rows[0].row;
    const coverage = (await owner.query('SELECT to_jsonb(c) AS row FROM coverage c WHERE coverage_id=$1', [fixture.coverage])).rows[0].row;
    assert.equal(document.uploaded_by_person_id, null);
    assert.equal(coverage.confirmed_by_person_id, null);
    // M27 adds classification while preserving every pre-M23 evidence value.
    if (Object.hasOwn(document, 'is_financial')) {
      assert.equal(document.is_financial, true);
      delete document.is_financial;
    }
    delete document.uploaded_by_person_id;
    delete coverage.confirmed_by_person_id;
    assert.deepEqual(document, fixture.documentBefore);
    assert.deepEqual(coverage, fixture.coverageBefore);
    const readDocument = await adapter.findDocument(fixture.document);
    const readCoverage = (await adapter.listCoverage(fixture.target.id)).find(row => row.coverage_id === fixture.coverage);
    assert.equal(readDocument.uploaded_by_actor_id, fixture.legacyActor);
    assert.equal(readDocument.uploaded_by_person_id, null);
    assert.equal(readCoverage.confirmed_by_actor_id, fixture.legacyActor);
    assert.equal(readCoverage.confirmed_by_person_id, null);
  });

  let createdDocument, replacement;
  await check('itam_app uploads and supersedes legacy coverage using actual TS writers and opaque TEXT human', async () => {
    const queries = [];
    const bound = finance.createFinanceFactsTxAdapter({ query: (sql, values) => { queries.push(sql); return app.query(sql, values); } });
    const pid = (await app.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    await transaction(app, async () => {
      createdDocument = await evidence.uploadDocument(bound, { actor, document: documentFacts(), tags: tagsFor(fixture.target) });
      replacement = await evidence.supersedeCoverage(bound, { actor, coverage_id: fixture.coverage,
        valid_to: new Date('2026-02-01T00:00:00Z'), replacement: { ...coverageFacts(fixture.target),
          document_id: createdDocument.document_id, valid_from: new Date('2026-02-01T00:00:00Z') } });
      // Another connection cannot see participant writes before the outer commit.
      assert.equal((await owner.query('SELECT count(*)::int AS n FROM document WHERE document_id=$1', [createdDocument.document_id])).rows[0].n, 0);
      assert.equal((await owner.query('SELECT valid_to IS NULL AS open FROM coverage WHERE coverage_id=$1', [fixture.coverage])).rows[0].open, true);
      assert.equal((await app.query('SELECT pg_backend_pid() AS pid')).rows[0].pid, pid);
    });
    assert.ok(queries.length >= 4 && queries.every(sql => !/^\s*(BEGIN|COMMIT|ROLLBACK)\b/i.test(sql)), 'Bound services must not own transaction statements');
    assert.equal(createdDocument.uploaded_by_actor_id, null);
    assert.equal(createdDocument.uploaded_by_person_id, actor.person_id);
    const rows = await adapter.listCoverage(fixture.target.id);
    assert.equal(rows.find(row => row.coverage_id === replacement.coverage_id).confirmed_by_person_id, actor.person_id);
    assert.equal(rows.find(row => row.coverage_id === fixture.coverage).confirmed_by_actor_id, fixture.legacyActor);
  });

  for (const invalid of [undefined, null, { kind: 'service', service_identity: 'synthetic-service' },
    { kind: 'human', person_id: '' }, { kind: 'human', person_id: ' \t\n' }]) {
    await refuses(app, `TS evidence writer refuses ${JSON.stringify(invalid) ?? 'missing'} actor before writes`, async () => {
      await evidence.uploadDocument(adapter, { actor: invalid, document: documentFacts(), tags: tagsFor(fixture.target) });
    }, { errorType: evidence.EvidenceHumanActorRefusedError });
    await refuses(app, 'invalid actor cannot close existing coverage', async () => {
      await evidence.supersedeCoverage(adapter, { actor: invalid, coverage_id: replacement.coverage_id,
        valid_to: new Date('2026-03-01T00:00:00Z'), replacement: coverageFacts(fixture.target) });
    }, { errorType: evidence.EvidenceHumanActorRefusedError });
  }
  await refuses(app, 'unknown TEXT person fails the actual document FK', async () => {
    await evidence.uploadDocument(adapter, { actor: { kind: 'human', person_id: `absent-${randomUUID()}` },
      document: documentFacts(), tags: tagsFor(fixture.target) });
  }, { code: '23503' });
  await refuses(app, 'unknown coverage human rolls back the preceding close', async () => {
    await evidence.supersedeCoverage(adapter, { actor: { kind: 'human', person_id: `absent-${randomUUID()}` },
      coverage_id: replacement.coverage_id, valid_to: new Date('2026-03-01T00:00:00Z'), replacement: coverageFacts(fixture.target) });
  }, { code: '23503' });
  assert.equal((await app.query('SELECT valid_to IS NULL AS open FROM coverage WHERE coverage_id=$1', [replacement.coverage_id])).rows[0].open, true);

  for (const [label, legacy, person] of [['both', fixture.legacyActor, fixture.actor], ['neither', null, null],
    ['new legacy only', fixture.legacyActor, null], ['blank human', null, ' \t']]) {
    await refuses(app, `new document rejects ${label} actor pair`, async () => {
      await app.query(`INSERT INTO document(document_id,document_type_code,vendor_name,total_paise,uploaded_by_actor_id,uploaded_by_person_id,recorded_at)
        VALUES ($1,$2,'Synthetic invalid pair',0,$3,$4,$5)`, [randomUUID(), codes.source, legacy, person, stamp]);
    });
    await refuses(app, `new coverage rejects ${label} actor pair`, async () => {
      await adapter.insertCoverage({ ...coverageFacts(fixture.target), confirmed_by_actor_id: legacy, confirmed_by_person_id: person });
    });
  }
  await refuses(app, 'raw SQL whitespace-only human is refused by the evidence trigger', async () => {
    await app.query(`INSERT INTO document(document_id,document_type_code,vendor_name,total_paise,uploaded_by_actor_id,uploaded_by_person_id,recorded_at)
      VALUES ($1,$2,'Synthetic whitespace attack',0,NULL,$3,$4)`, [randomUUID(), codes.source, '\t\n', stamp]);
  }, { code: '23514', constraint: 'intake_evidence_human' });
  await check('itam_app has only column-scoped coverage close privilege and no direct asset/movement write', async () => {
    const p = (await app.query(`SELECT has_column_privilege(current_user,'itam.coverage','valid_to','UPDATE') AS close,
      has_column_privilege(current_user,'itam.coverage','confirmed_by_person_id','UPDATE') AS actor,
      has_table_privilege(current_user,'itam.asset','UPDATE') AS asset,
      has_table_privilege(current_user,'itam.movement','INSERT') AS movement`)).rows[0];
    assert.deepEqual(p, { close: true, actor: false, asset: false, movement: false });
  });
  await refuses(app, 'app cannot rewrite coverage attribution', async () => {
    await app.query('UPDATE coverage SET confirmed_by_person_id=$2 WHERE coverage_id=$1', [replacement.coverage_id, fixture.otherActor]);
  }, { code: '42501' });
  await refuses(owner, 'coverage close guard freezes human attribution even for table owner', async () => {
    await owner.query('UPDATE coverage SET valid_to=now(),confirmed_by_person_id=$2 WHERE coverage_id=$1', [replacement.coverage_id, fixture.otherActor]);
  }, { code: ['23514', 'P0001'] });
  await refuses(app, 'document/tag failure rolls back the actual document upload', async () => {
    await evidence.uploadDocument(adapter, { actor, document: documentFacts(),
      tags: [{ ...tagsFor(fixture.target)[0], entity_id: 'not-a-uuid' }] });
  }, { code: '22P02' });
  await refuses(app, 'outer failure rolls back upload, tags and coverage close/replacement together', async () => {
    await evidence.uploadDocument(adapter, { actor, document: documentFacts(), tags: tagsFor(fixture.target) });
    await evidence.supersedeCoverage(adapter, { actor, coverage_id: replacement.coverage_id,
      valid_to: new Date('2026-03-01T00:00:00Z'), replacement: coverageFacts(fixture.target) });
    await app.query('SELECT 1 / 0');
  }, { code: '22012' });
  assert.equal((await app.query('SELECT valid_to IS NULL AS open FROM coverage WHERE coverage_id=$1', [replacement.coverage_id])).rows[0].open, true);
}

function movementInput(target, actor, from = null, to = 110) {
  return { asset_id: target.id, from_state_code: from, to_state_code: to,
    action_code: from === null ? 140 : to === 120 ? 10 : 20,
    custodian_kind_code: 10, custodian_person_id: actor, custodian_location_id: null,
    actor_kind_code: 10, actor_id: actor, origin_system_code: 10,
    movement_kind_code: from === null ? 30 : to === 120 ? 20 : 10,
    event_at: new Date('2026-01-01T04:00:00Z'), attribute_delta: null,
    loaner_return_by: to === 120 ? '2026-01-15' : null };
}

const movementSignature = '(uuid,smallint,smallint,smallint,smallint,text,uuid,smallint,text,smallint,smallint,timestamptz,jsonb,uuid,smallint,date,text,text)';
async function rawMovement(client, input, privateFunction = false) {
  const fn = privateFunction ? 'applymovement_custody_private' : 'applymovement';
  return client.query(`SELECT * FROM itam.${fn}($1::uuid,$2::smallint,$3::smallint,$4::smallint,
    $5::smallint,$6::text,$7::uuid,$8::smallint,$9::text,$10::smallint,$11::smallint,
    $12::timestamptz,$13::jsonb,$14::uuid,$15::smallint,$16::date,$17::text,$18::text)`,
  [input.asset_id, input.from_state_code, input.to_state_code, input.action_code, input.custodian_kind_code,
    input.custodian_person_id, input.custodian_location_id, input.actor_kind_code, input.actor_id,
    input.origin_system_code, input.movement_kind_code, input.event_at, input.attribute_delta,
    null, null, input.loaner_return_by, null, null]);
}

const confirmedFields = { cpu: 'Synthetic CPU', ram: 'Synthetic RAM', disk: null, os: null,
  model: 'Synthetic compatibility model', os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
function captureOperation(target, actor, expected, { date = '2026-01-03', corrected = null, serial = target.serial, prefix } = {}) {
  const key = randomUUID(), audit = randomUUID();
  let capture = randomUUID();
  if (prefix) capture = prefix + capture.slice(8);
  const fact = { capture_id: capture, confirmation_key: key, asset_id: target.id, confirmed_by_actor_id: actor,
    is_reversal: false, corrects_capture_id: null, serial_number: serial, source_code: codes.source,
    config_source_code: codes.config, vendor_system_code: null, enrichment_status_code: codes.outcome,
    raw_vendor_response: null, confirmed_fields: { ...confirmedFields }, captured_on: date,
    event_at: `${date}T00:00:00+05:30`, event_time_is_date_only: true };
  const reversal = corrected ? { capture_id: randomUUID(), confirmation_key: key, asset_id: target.id,
    confirmed_by_actor_id: actor, is_reversal: true, corrects_capture_id: corrected,
    serial_number: null, source_code: null, config_source_code: null, vendor_system_code: null,
    enrichment_status_code: null, raw_vendor_response: null, confirmed_fields: null, captured_on: null,
    event_at: stamp, event_time_is_date_only: false } : null;
  return { key, audit, actor, target, expected: { ...expected }, fact, reversal,
    // Minimum persisted SQL envelope, not the future coordinator's canonical input.
    request: { operation: corrected ? 'correct_capture' : 'recapture', serial_number: serial,
      ...(corrected ? { corrects_capture_id: corrected, correction_reason: 'Synthetic hardware correction' } : {}) } };
}

async function expectedVersion(client, target) {
  return (await client.query(`SELECT a.serial_number AS expected_serial,a.current_capture_id AS expected_capture_id,
    s.as_of_movement_id AS expected_movement_id FROM itam.asset a LEFT JOIN itam.asset_current_state s USING(asset_id)
    WHERE a.asset_id=$1`, [target.id])).rows[0];
}

async function fullAsset(client, target) {
  return (await client.query(`SELECT to_jsonb(a) AS asset,to_jsonb(s) AS custody FROM itam.asset a
    LEFT JOIN itam.asset_current_state s USING(asset_id) WHERE a.asset_id=$1`, [target.id])).rows[0];
}

async function insertAudit(client, operation) {
  await client.query(`INSERT INTO itam.audit_event(event_id,actor_kind_code,actor_person_id,action_code,
    entity_type_code,entity_id,event_at,recorded_at,delta,intake_confirmation_key)
    VALUES ($1,10,$2,140,30,$3,now(),now(),'{}',$4)`, [operation.audit, operation.actor, operation.target.id, operation.key]);
}

async function writeOperation(client, operation, { failAfter, receiptChange, proposedSerial = operation.fact.serial_number } = {}) {
  const adapter = intake.createIntakeTxAdapter({ query: (sql, values) => client.query(sql, values) });
  // Intended asset identity can differ from a nonwinning historical replacement's serial.
  await adapter.lockAsset({ asset_id: operation.target.id, ...operation.expected, proposed_serial: proposedSerial });
  if (operation.reversal) await adapter.insertCapture(operation.reversal);
  await adapter.insertCapture(operation.fact);
  if (failAfter === 'capture') await client.query('SELECT 1 / 0');
  const projected = await adapter.projectCapture({ confirmation_key: operation.key, ...operation.expected });
  if (failAfter === 'projection') await client.query('SELECT 1 / 0');
  await insertAudit(client, operation);
  if (failAfter === 'audit') await client.query('SELECT 1 / 0');
  operation.receipt = { idempotency_key: operation.key, asset_id: operation.target.id,
    capture_id: operation.fact.capture_id, reversal_capture_id: operation.reversal?.capture_id ?? null,
    movement_ids: projected.movement_id ? [projected.movement_id] : [], coverage_ids: [],
    document_links: [], audit_event_ids: [operation.audit] };
  receiptChange?.(operation.receipt);
  await client.query(`INSERT INTO itam.intake_confirmation(idempotency_key,asset_id,confirmed_by_actor_id,request_payload,receipt)
    VALUES ($1,$2,$3,$4,$5)`, [operation.key, operation.target.id, operation.actor,
    JSON.stringify(operation.request), JSON.stringify(operation.receipt)]);
  if (failAfter === 'receipt') await client.query('SELECT 1 / 0');
  return projected;
}

async function intakeChecks(owner, app, fixture) {
  const target = await transaction(owner, () => newAsset(owner));
  const movements = spine.createMovementDb({ query: (sql, values) => app.query(sql, values) });
  let loan;
  await transaction(app, async () => {
    await movements.applyMovement(movementInput(target, fixture.actor));
    loan = await movements.applyMovement(movementInput(target, fixture.actor, 110, 120));
  });
  const loanBefore = (await owner.query('SELECT to_jsonb(m) AS row FROM itam.movement m WHERE movement_id=$1', [loan.movement_id])).rows[0].row;
  const custodyBefore = (await fullAsset(owner, target)).custody;
  let current = await expectedVersion(app, target), freshResult;
  const fresh = captureOperation(target, fixture.actor, current, { prefix: '11111111' });
  await check('actual app-role intake adapter changes config while preserving exact loan and custody rows', async () => {
    freshResult = await transaction(app, () => writeOperation(app, fresh));
    assert.equal(freshResult.capture_id, fresh.fact.capture_id);
    assert.equal(freshResult.current_capture_id, fresh.fact.capture_id);
    assert.ok(freshResult.movement_id);
    const after = await fullAsset(owner, target);
    assert.deepEqual(after.custody, custodyBefore);
    assert.equal(after.asset.current_capture_id, fresh.fact.capture_id);
    assert.equal(after.asset.cpu, confirmedFields.cpu);
    assert.deepEqual((await owner.query('SELECT to_jsonb(m) AS row FROM itam.movement m WHERE movement_id=$1', [loan.movement_id])).rows[0].row, loanBefore);
    const attribute = (await owner.query('SELECT * FROM itam.movement WHERE movement_id=$1', [freshResult.movement_id])).rows[0];
    assert.equal(attribute.intake_confirmation_key, fresh.key);
    assert.equal(attribute.actor_id, fixture.actor);
    assert.equal(attribute.actor_kind_code, 10);
    assert.equal(attribute.action_code, 140);
    assert.equal(attribute.movement_kind_code, 30);
    assert.equal(attribute.origin_system_code, 10);
    assert.equal(attribute.from_state_code, 120);
    assert.equal(attribute.to_state_code, 120);
    assert.equal(attribute.custodian_person_id, fixture.actor);
    assert.equal(attribute.loaner_return_by, null);
    assert.deepEqual(attribute.event_at, attribute.recorded_at);
    assert.notDeepEqual(attribute.attribute_delta.before, attribute.attribute_delta.after);
    assert.deepEqual(attribute.attribute_delta.after.confirmed_fields, confirmedFields);
    assert.deepEqual(fresh.receipt.movement_ids, [attribute.movement_id]);
  });
  current = await expectedVersion(app, target);
  await check('backdated capture commits history without config or movement change', async () => {
    const before = await fullAsset(owner, target), beforeCount = await counts(owner);
    const old = captureOperation(target, fixture.actor, current, { date: '2026-01-02' });
    old.fact.confirmed_fields.model = 'Synthetic old observation';
    const projected = await transaction(app, () => writeOperation(app, old));
    assert.equal(projected.current_capture_id, fresh.fact.capture_id);
    assert.equal(projected.movement_id, null);
    assert.deepEqual(await fullAsset(owner, target), before);
    assert.equal((await counts(owner)).movements, beforeCount.movements);
  });
  const identical = captureOperation(target, fixture.actor, current, { prefix: 'eeeeeeee' });
  await check('identical winning snapshot advances only its capture provenance pointer', async () => {
    const before = await counts(owner);
    const projected = await transaction(app, () => writeOperation(app, identical));
    assert.equal(projected.current_capture_id, identical.fact.capture_id);
    assert.equal(projected.movement_id, null);
    assert.equal((await counts(owner)).movements, before.movements);
    assert.deepEqual((await fullAsset(owner, target)).custody, custodyBefore);
  });
  current = await expectedVersion(app, target);
  const sourceChange = captureOperation(target, fixture.actor, current, { prefix: 'ffffffff' });
  sourceChange.fact.source_code = codes.vendor;
  await check('source-only winning snapshot change is recorded in attribute history', async () => {
    const projected = await transaction(app, () => writeOperation(app, sourceChange));
    assert.ok(projected.movement_id);
    const { attribute_delta: delta } = (await owner.query('SELECT attribute_delta FROM itam.movement WHERE movement_id=$1', [projected.movement_id])).rows[0];
    assert.equal(delta.before.source_code, codes.source);
    assert.equal(delta.after.source_code, codes.vendor);
    assert.deepEqual(delta.before.confirmed_fields, delta.after.confirmed_fields);
    assert.equal(delta.before.captured_on, delta.after.captured_on);
  });
  current = await expectedVersion(app, target);
  const corrected = captureOperation(target, fixture.actor, current, { date: '2026-01-01', corrected: sourceChange.fact.capture_id });
  await check('correction recomputes an older unreversed winner instead of forcing its replacement current', async () => {
    const projected = await transaction(app, () => writeOperation(app, corrected));
    assert.equal(projected.current_capture_id, identical.fact.capture_id);
    assert.notEqual(projected.current_capture_id, corrected.fact.capture_id);
    assert.ok(projected.movement_id);
    const row = (await owner.query('SELECT action_code,movement_kind_code FROM itam.movement WHERE movement_id=$1', [projected.movement_id])).rows[0];
    assert.deepEqual(row, { action_code: 90, movement_kind_code: 40 });
    assert.deepEqual((await fullAsset(owner, target)).custody, custodyBefore);
    assert.deepEqual((await owner.query('SELECT receipt FROM itam.intake_confirmation WHERE idempotency_key=$1', [fresh.key])).rows[0].receipt, fresh.receipt);
  });
  current = await expectedVersion(app, target);
  const newSerial = `REPAIRED${randomUUID().replaceAll('-', '').toUpperCase()}`;
  const repair = captureOperation(target, fixture.actor, current, { date: '2026-01-05', corrected: identical.fact.capture_id, serial: newSerial });
  await check('serial repair replaces the current winning fact on the same asset', async () => {
    const projected = await transaction(app, () => writeOperation(app, repair));
    assert.equal(projected.current_capture_id, repair.fact.capture_id);
    assert.equal((await fullAsset(owner, target)).asset.serial_number, newSerial);
    assert.deepEqual((await fullAsset(owner, target)).custody, custodyBefore);
  });
  target.serial = newSerial;
  current = await expectedVersion(app, target);
  await refuses(app, 'serial-changing backdated replacement cannot lose the winning projection', async () => {
    const operation = captureOperation(target, fixture.actor, current, { date: '2025-12-01', corrected: repair.fact.capture_id,
      serial: `REJECTED${randomUUID().replaceAll('-', '').toUpperCase()}` });
    await writeOperation(app, operation);
  }, { constraint: 'intake_serial_correction' });
  await refuses(app, 'ordinary recapture cannot rewrite serial', async () => {
    await writeOperation(app, captureOperation(target, fixture.actor, current, { date: '2026-01-06', serial: 'UNAUTHORIZEDSERIAL' }));
  }, { constraint: 'intake_serial_correction' });
  const adapter = intake.createIntakeTxAdapter({ query: (sql, values) => app.query(sql, values) });
  for (const patch of [{ expected_serial: 'STALESERIAL' }, { expected_capture_id: randomUUID() },
    { expected_capture_id: null }, { expected_movement_id: freshResult.movement_id }, { expected_movement_id: null }]) {
    await refuses(app, `stale explicit version refuses: ${Object.keys(patch)[0]}=${Object.values(patch)[0]}`, async () => {
      await adapter.lockAsset({ asset_id: target.id, ...current, ...patch, proposed_serial: target.serial });
    }, { constraint: 'intake_expected_version' });
  }
  const duplicate = await transaction(owner, () => newAsset(owner));
  await refuses(app, 'proposed serial collision reports the existing named uniqueness refusal', async () => {
    await adapter.lockAsset({ asset_id: target.id, ...current, proposed_serial: duplicate.serial });
  }, { code: '23505', constraint: 'asset_serial_uq' });
  await refuses(app, 'projection without a persisted operation fact refuses', async () => {
    await adapter.projectCapture({ confirmation_key: randomUUID(), ...current });
  }, { constraint: 'intake_project_operation' });
  await refuses(app, 'capture cannot project without prior permitted custody', async () => {
    await writeOperation(app, captureOperation(duplicate, fixture.actor, await expectedVersion(app, duplicate)));
  }, { constraint: 'intake_custody_context' });
  await refuses(app, 'correction target cannot belong to another asset', async () => {
    await movements.applyMovement(movementInput(duplicate, fixture.actor));
    await writeOperation(app, captureOperation(duplicate, fixture.actor, await expectedVersion(app, duplicate),
      { corrected: fresh.fact.capture_id }));
  }, { constraint: 'intake_correction_target' });

  await refuses(owner, 'current custody pointer cannot name an attribute event', async () => {
    await owner.query('UPDATE itam.asset_current_state SET as_of_movement_id=$2 WHERE asset_id=$1', [target.id, freshResult.movement_id]);
  }, { constraint: 'intake_custody_pointer' });
  await refuses(owner, 'replay checkpoint cannot name an attribute event', async () => {
    await owner.query(`INSERT INTO itam.projection_replay_checkpoint(checkpoint_id,as_of_movement_id) VALUES (true,$1)
      ON CONFLICT(checkpoint_id) DO UPDATE SET as_of_movement_id=EXCLUDED.as_of_movement_id`, [freshResult.movement_id]);
  }, { constraint: 'intake_custody_pointer' });
  await refuses(app, 'attribute movement must appear in its operation receipt', async () => {
    await writeOperation(app, captureOperation(target, fixture.actor, current, { date: '2026-01-06' }),
      { receiptChange: receipt => { receipt.movement_ids = []; } });
  }, { constraint: 'intake_attribute_receipt', commit: true });
  await refuses(app, 'receipt cannot claim another operation attribute event', async () => {
    await writeOperation(app, captureOperation(target, fixture.actor, current, { date: '2026-01-04' }),
      { receiptChange: receipt => { receipt.movement_ids = [freshResult.movement_id]; } });
  }, { constraint: 'intake_attribute_receipt', commit: true });
  for (const stage of ['capture', 'projection', 'audit', 'receipt']) {
    const before = await fullAsset(owner, target);
    await refuses(app, `failure after ${stage} rolls back actual intake participants and projection`, async () => {
      await writeOperation(app, captureOperation(target, fixture.actor, current, { date: '2026-01-06' }), { failAfter: stage });
    }, { code: '22012' });
    assert.deepEqual(await fullAsset(owner, target), before);
  }
  await historicalCorrectionChecks(owner, app, fixture);
  await privilegedChecks(owner, app, fixture, target, current);
  await concurrencyChecks(owner, fixture, target, current);
}

async function historicalCorrectionChecks(owner, app, fixture) {
  await check('nonwinning historical correction retains OLD evidence after another asset registers OLD', async () => {
    const target = await transaction(owner, () => newAsset(owner));
    const oldSerial = target.serial;
    await transaction(app, async () => {
      await rawMovement(app, movementInput(target, fixture.actor));
      await rawMovement(app, movementInput(target, fixture.actor, 110, 120));
    });
    const old = captureOperation(target, fixture.actor, await expectedVersion(app, target), { date: '2026-01-01' });
    await transaction(app, () => writeOperation(app, old));
    const next = captureOperation(target, fixture.actor, await expectedVersion(app, target), { date: '2026-01-02' });
    await transaction(app, () => writeOperation(app, next));
    const newSerial = `REPAIRED${randomUUID().replaceAll('-', '').toUpperCase()}`;
    const repaired = captureOperation(target, fixture.actor, await expectedVersion(app, target),
      { date: '2026-01-03', corrected: next.fact.capture_id, serial: newSerial });
    await transaction(app, () => writeOperation(app, repaired));
    target.serial = newSerial;

    const registered = { id: randomUUID(), serial: oldSerial };
    await transaction(app, () => app.query(`INSERT INTO itam.asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES ($1,$2,10,true,false,true)`, [registered.id, registered.serial]));
    const before = await fullAsset(owner, target), registeredBefore = await fullAsset(owner, registered);
    const beforeCounts = await counts(owner);
    const historical = captureOperation(target, fixture.actor, await expectedVersion(app, target),
      { date: '2026-01-01', corrected: old.fact.capture_id, serial: oldSerial });
    historical.fact.confirmed_fields.model = 'Synthetic corrected historical observation';
    const projected = await transaction(app, () => writeOperation(app, historical, { proposedSerial: newSerial }));
    assert.equal(projected.capture_id, historical.fact.capture_id);
    assert.equal(projected.current_capture_id, repaired.fact.capture_id);
    assert.equal(projected.movement_id, null);
    assert.deepEqual(await fullAsset(owner, target), before, 'Historical correction must not alter current asset or custody');
    assert.deepEqual(await fullAsset(owner, registered), registeredBefore, 'Reused OLD serial belongs to the other asset');
    assert.deepEqual(historical.receipt.movement_ids, []);
    assert.deepEqual((await owner.query('SELECT receipt FROM itam.intake_confirmation WHERE idempotency_key=$1', [historical.key])).rows[0].receipt, historical.receipt);
    assert.deepEqual((await owner.query('SELECT receipt FROM itam.intake_confirmation WHERE idempotency_key=$1', [old.key])).rows[0].receipt, old.receipt);
    assert.equal((await owner.query('SELECT serial_number FROM itam.intake_capture WHERE capture_id=$1', [historical.fact.capture_id])).rows[0].serial_number, oldSerial);
    assert.deepEqual(await counts(owner), { ...beforeCounts, captures: beforeCounts.captures + 2,
      operations: beforeCounts.operations + 1, audits: beforeCounts.audits + 1 });
  });
}

async function privilegedChecks(owner, app, fixture, target, current) {
  await check('private prior custody function has no app execution grant and definer paths put pg_temp last', async () => {
    const permission = (await app.query('SELECT has_function_privilege(current_user,$1,\'EXECUTE\') AS allowed',
      [`itam.applymovement_custody_private${movementSignature}`])).rows[0];
    assert.equal(permission.allowed, false);
    const rows = (await owner.query(`SELECT proname,proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='itam' AND proname IN ('applymovement','applymovement_custody_private','intake_lock_asset','intake_project_capture')`)).rows;
    assert.equal(rows.length, 4);
    for (const row of rows) assert.ok(row.proconfig?.includes('search_path=pg_catalog, itam, pg_temp'), `${row.proname}: unsafe definer search path`);
  });
  await refuses(app, 'private prior custody function refuses a direct app call', async () => {
    await rawMovement(app, movementInput(target, fixture.actor), true);
  }, { code: '42501' });
  await refuses(app, 'direct app asset config UPDATE is unavailable', async () => {
    await app.query('UPDATE itam.asset SET cpu=$2 WHERE asset_id=$1', [target.id, 'Unauthorized config']);
  }, { code: '42501' });
  await refuses(app, 'direct app movement INSERT is unavailable', async () => {
    await app.query(`INSERT INTO itam.movement(movement_id,asset_id,to_state_code,action_code,custodian_kind_code,
      custodian_person_id,actor_kind_code,actor_id,origin_system_code,movement_kind_code,event_at)
      VALUES ($1,$2,110,140,10,$3,10,$3,10,30,now())`, [randomUUID(), target.id, fixture.actor]);
  }, { code: '42501' });
  await refuses(app, 'wrapped SQL custody writer refuses repeated birth', async () => {
    await rawMovement(app, movementInput(target, fixture.actor));
  }, { code: 'P0001' });

  await check('pg_temp asset shadow cannot redirect the intake definer lock helper', async () => {
    await transaction(app, async () => {
      await app.query('CREATE TEMP TABLE asset ON COMMIT DROP AS SELECT * FROM itam.asset WHERE asset_id=$1', [target.id]);
      await app.query("UPDATE pg_temp.asset SET serial_number='SHADOWSERIAL'");
      await app.query('SET LOCAL search_path = pg_temp, itam, pg_catalog');
      await intake.createIntakeTxAdapter({ query: (sql, values) => app.query(sql, values) })
        .lockAsset({ asset_id: target.id, ...current, proposed_serial: target.serial });
      assert.equal((await app.query('SELECT serial_number FROM itam.asset WHERE asset_id=$1', [target.id])).rows[0].serial_number, target.serial);
      assert.equal((await app.query('SELECT serial_number FROM pg_temp.asset')).rows[0].serial_number, 'SHADOWSERIAL');
    });
  });
  const shadowTarget = await transaction(owner, () => newAsset(owner));
  await refuses(app, 'pg_temp fake employee cannot authorize custody through the wrapped private writer', async () => {
    const fakePerson = `temp-only-${randomUUID()}`;
    await app.query('CREATE TEMP TABLE people_employee(person_id text,status text) ON COMMIT DROP');
    await app.query("INSERT INTO pg_temp.people_employee VALUES ($1,'active')", [fakePerson]);
    await app.query('SET LOCAL search_path = pg_temp, itam, pg_catalog');
    await rawMovement(app, { ...movementInput(shadowTarget, fixture.actor), custodian_person_id: fakePerson });
  }, { code: 'P0001' });
}

async function concurrencyChecks(observer, fixture, target, current) {
  const first = await connect(true), second = await connect(true);
  const firstPid = (await first.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const secondPid = (await second.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  assert.notEqual(firstPid, secondPid);
  async function race(name, leader, contender, validate, afterBlocked = async () => {}) {
    activeCheck = name;
    let pending, settled = false, leadResult;
    await first.query('BEGIN');
    await second.query('BEGIN');
    try {
      leadResult = await leader();
      pending = contender().then(() => { settled = true; return null; }, error => { settled = true; return error; });
      const deadline = Date.now() + 5000;
      let blocked = false;
      while (!settled && Date.now() < deadline) {
        blocked = (await observer.query('SELECT $1::integer = ANY(pg_blocking_pids($2::integer)) AS blocked', [firstPid, secondPid])).rows[0].blocked;
        if (blocked) break;
      }
      assert.ok(blocked, `${name}: contender must block on the leader's actual PostgreSQL connection`);
      await afterBlocked();
      await first.query('COMMIT');
      const error = await pending;
      assert.ok(error, `${name}: contender unexpectedly succeeded`);
      validate(error);
      await second.query('ROLLBACK');
      results.push({ name, pass: true, sqlstate: error.code, constraint: error.constraint ?? null,
        synchronization: 'separate pg connections; pg_blocking_pids; no sleeps' });
      return leadResult;
    } finally {
      await first.query('ROLLBACK');
      if (pending) await pending;
      await second.query('ROLLBACK');
    }
  }
  const born = await transaction(observer, () => newAsset(observer));
  const birth = movementInput(born, fixture.actor);
  await race('concurrent direct SQL births serialize and commit only one custody birth',
    () => rawMovement(first, birth), () => rawMovement(second, birth), error => {
      assert.equal(error.code, 'P0001');
      assert.equal(error.message, 'IllegalTransitionRefusedError');
    });
  assert.equal((await observer.query('SELECT count(*)::int AS n FROM itam.movement WHERE asset_id=$1', [born.id])).rows[0].n, 1);
  const before = await counts(observer);
  const returned = await race('direct custody SQL and intake share advisory ordering and recheck stale versions after waiting',
    () => rawMovement(first, movementInput(target, fixture.actor, 120, 190)),
    () => intake.createIntakeTxAdapter({ query: (sql, values) => second.query(sql, values) })
      .lockAsset({ asset_id: target.id, ...current, proposed_serial: target.serial }), error => {
      assert.equal(error.code, '23514');
      assert.equal(error.constraint, 'intake_expected_version');
    });
  assert.equal((await fullAsset(observer, target)).custody.as_of_movement_id, returned.rows[0].movement_id);
  assert.equal((await counts(observer)).captures, before.captures);

  const correctedTarget = await transaction(observer, () => newAsset(observer));
  await transaction(first, () => rawMovement(first, movementInput(correctedTarget, fixture.actor)));
  const original = captureOperation(correctedTarget, fixture.actor, await expectedVersion(first, correctedTarget), { date: '2026-01-01' });
  await transaction(first, () => writeOperation(first, original));
  const expected = await expectedVersion(first, correctedTarget);
  const proposed = `CONTENDED${randomUUID().replaceAll('-', '').toUpperCase()}`;
  const repair = captureOperation(correctedTarget, fixture.actor, expected,
    { date: '2026-01-02', corrected: original.fact.capture_id, serial: proposed });
  const registrationId = randomUUID();
  const beforeRace = await counts(observer), beforeCustody = (await fullAsset(observer, correctedTarget)).custody;
  let projected;
  await race('registration waits before unique-index insertion while serial correction commits without deadlock',
    () => intake.createIntakeTxAdapter({ query: (sql, values) => first.query(sql, values) })
      .lockAsset({ asset_id: correctedTarget.id, ...expected, proposed_serial: proposed }),
    () => second.query(`INSERT INTO itam.asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
      VALUES ($1,$2,10,true,false,true)`, [registrationId, proposed]), error => {
      assert.equal(error.code, '23505');
      assert.equal(error.constraint, 'asset_serial_uq');
    }, async () => {
      const waiting = (await observer.query('SELECT wait_event_type,wait_event FROM pg_stat_activity WHERE pid=$1', [secondPid])).rows[0];
      assert.deepEqual(waiting, { wait_event_type: 'Lock', wait_event: 'advisory' });
      assert.equal((await observer.query("SELECT count(*)::int AS n FROM pg_locks WHERE pid=$1 AND locktype='advisory' AND NOT granted", [secondPid])).rows[0].n, 1);
      projected = await writeOperation(first, repair);
    });
  assert.equal(projected.current_capture_id, repair.fact.capture_id);
  assert.ok(projected.movement_id);
  const afterRace = await fullAsset(observer, correctedTarget);
  assert.equal(afterRace.asset.serial_number, proposed);
  assert.deepEqual(afterRace.custody, beforeCustody);
  assert.equal((await observer.query('SELECT count(*)::int AS n FROM itam.asset WHERE asset_id=$1', [registrationId])).rows[0].n, 0);
  assert.deepEqual((await observer.query('SELECT receipt FROM itam.intake_confirmation WHERE idempotency_key=$1', [repair.key])).rows[0].receipt, repair.receipt);
  assert.deepEqual(await counts(observer), { ...beforeRace, captures: beforeRace.captures + 2,
    operations: beforeRace.operations + 1, audits: beforeRace.audits + 1, movements: beforeRace.movements + 1 });
}

async function run() {
  const { values } = parseArgs({ options: { 'database-url': { type: 'string' }, 'seed-legacy': { type: 'string' }, legacy: { type: 'string' } } });
  connectionString = values['database-url'];
  assert.ok(!!values['seed-legacy'] !== !!values.legacy, 'Choose exactly one of --seed-legacy <JSON-file> or --legacy <JSON-file>');
  const owner = await connect();
  if (values['seed-legacy']) await seedLegacy(owner, values['seed-legacy']);
  else {
    const fixture = JSON.parse(await readFile(values.legacy, 'utf8'));
    assert.equal(fixture.format, 'itam-c13b-synthetic-legacy-v1');
    assert.equal(fixture.database, owner.connectionParameters.database, 'Legacy fixture belongs to another database');
    assert.equal((await owner.query('SELECT count(*)::int AS count FROM migration WHERE number=23')).rows[0].count, 1, 'Apply M23 after legacy seeding');
    [finance, intake, spine, evidence] = await Promise.all([
      import('../../dist/db/adapters/money-adapters.js'), import('../../dist/db/adapters/intake-adapters.js'),
      import('../../dist/db/adapters/spine-adapters.js'), import('../../dist/services/finance-facts.js'),
    ]);
    const app = await connect(true);
    await evidenceChecks(owner, app, fixture);
    await intakeChecks(owner, app, fixture);
  }
  console.log(JSON.stringify({ rehearsal: 'PASS', mode: values['seed-legacy'] ? 'seed-legacy' : 'compatibility',
    checks: results.length, results, coordinator: 'UNRUN — public confirmation absent',
    authentication: 'UNRUN — synthetic explicit actors', receipt_authority: 'UNRUN — no receipt/ownership source exercised' }));
}

try { await run(); }
catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', activeCheck, checks: results.length, results,
    failure: error?.code === 'ERR_ASSERTION' || /^[0-9A-Z]{5}$/.test(error?.code ?? '') ? error.message : 'Compatibility rehearsal failed; no connection details logged',
    sqlstate: error?.code ?? null, constraint: error?.constraint ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled(clients.map(client => client.end())); }
