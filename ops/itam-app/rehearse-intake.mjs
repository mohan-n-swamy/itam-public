// C13a PostgreSQL constraints only. C13b coordination and receipt authority are UNRUN.
// Synthetic rows remain in the explicitly named scratch database for inspection.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';

const results = [];
const clients = [];
let connectionString;
const localHost = host => ['localhost', '127.0.0.1', '::1'].includes(host) || isAbsolute(host ?? '');

function guardedClient() {
  assert.ok(connectionString, 'Explicit --database-url is required; no environment URL is accepted');
  const url = new URL(connectionString);
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol), 'Only a PostgreSQL URL is accepted');
  assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_[a-z0-9_]+$/, 'Only itam_rehearsal_* databases are accepted');
  assert.ok([...url.searchParams.keys()].every(key => key === 'host'), 'Database URL query overrides are refused except a local Unix-socket host');
  if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')), 'Query host must name an absolute local Unix-socket directory');
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  assert.ok(localHost(client.connectionParameters.host), 'Only localhost or a local Unix socket is accepted');
  assert.equal(client.connectionParameters.database, decodeURIComponent(url.pathname.slice(1)), 'Resolved database must match the explicitly named rehearsal database');
  return client;
}

async function connect() {
  const client = guardedClient();
  clients.push(client);
  await client.connect();
  await client.query("SET search_path = itam, pg_catalog; SET statement_timeout = '8s'; SET lock_timeout = '8s'");
  const identity = (await client.query('SELECT current_database() AS database')).rows[0];
  assert.equal(identity.database, client.connectionParameters.database, 'Connected database must be the guarded scratch database');
  return client;
}

async function transaction(client, work) {
  await client.query('BEGIN');
  try {
    const result = await work();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

async function refuses(client, name, work, { code = '23514', constraint, commit = false, write = false, message } = {}) {
  let phase = 'write', caught;
  await client.query('BEGIN');
  try {
    await work();
    phase = 'commit';
    await client.query('COMMIT');
  } catch (error) { caught = error; }
  finally { await client.query('ROLLBACK'); }
  assert.ok(caught, `${name}: PostgreSQL accepted the invalid transaction`);
  assert.ok((Array.isArray(code) ? code : [code]).includes(caught.code), `${name}: unexpected SQLSTATE ${caught.code}`);
  if (constraint) assert.equal(caught.constraint, constraint, `${name}: wrong constraint rejected the write`);
  if (commit) assert.equal(phase, 'commit', `${name}: must reach the deferred commit constraint`);
  if (write) assert.equal(phase, 'write', `${name}: malformed row must fail before an orphan-operation commit check`);
  if (message) assert.match(caught.message, message, `${name}: wrong trigger rejected the statement`);
  results.push({ name, pass: true, sqlstate: caught.code, ...(caught.constraint ? { constraint: caught.constraint } : {}) });
}

async function blockedBy(observer, blockedPid, blockerPid, settled) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && !settled()) {
    const { rows } = await observer.query('SELECT $1::integer = ANY(pg_blocking_pids($2::integer)) AS blocked', [blockerPid, blockedPid]);
    if (rows[0].blocked) return;
  }
  assert.fail('Concurrent write must demonstrably block on the first PostgreSQL connection');
}

const fields = { cpu: 'Synthetic CPU', ram: 'Synthetic RAM', disk: null, os: null, model: 'Synthetic intake model',
  os_name: null, os_version: null, cpu_family: null, is_intel_mac: null };
// These sentinels exercise SMALLINT storage only; no production mapping is asserted.
const codes = { source: 30001, config: 30002, vendor: 30003, enrichment: 30004 };

async function seed(owner) {
  const run = randomUUID().replaceAll('-', '');
  const actors = [`intake-rehearsal-human-${run}`, `intake-rehearsal-other-${run}`];
  for (const [index, actor] of actors.entries()) await owner.query(`INSERT INTO people_employee
    (person_id, hrms_employee_id, first_name, last_name, company_email, status)
    VALUES ($1,$1,'Synthetic intake human','Fixture',$2,'active')`, [actor, `intake-${index}-${run}@example.invalid`]);
  await owner.query('CREATE TEMP TABLE fixture_intake_audit (audit_id UUID PRIMARY KEY, confirmation_key UUID NOT NULL)');
  return { run, actors };
}

async function asset(client, serial = `REHEARSAL${randomUUID().replaceAll('-', '').toUpperCase()}`) {
  const id = randomUUID();
  await client.query(`INSERT INTO asset (asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES ($1,$2,10,true,false,true)`, [id, serial]);
  return { id, serial };
}

function fixtureOperation(target, actor, corrected = null, date = '2026-01-02') {
  const key = randomUUID(), capture = randomUUID(), reversal = corrected ? randomUUID() : null, audit = randomUUID();
  return { key, target, actor, audit,
    fact: { capture_id: capture, confirmation_key: key, asset_id: target.id, confirmed_by_actor_id: actor,
      is_reversal: false, corrects_capture_id: null, serial_number: target.serial, source_code: codes.source,
      config_source_code: codes.config, vendor_system_code: null, enrichment_status_code: codes.enrichment,
      raw_vendor_response: null, confirmed_fields: { ...fields }, captured_on: date,
      event_at: `${date}T00:00:00+05:30`, event_time_is_date_only: true },
    reversal: corrected ? { capture_id: reversal, confirmation_key: key, asset_id: target.id, confirmed_by_actor_id: actor,
      is_reversal: true, corrects_capture_id: corrected, serial_number: null, source_code: null,
      config_source_code: null, vendor_system_code: null, enrichment_status_code: null, raw_vendor_response: null,
      confirmed_fields: null, captured_on: null, event_at: '2026-01-05T00:00:00Z', event_time_is_date_only: false } : null,
    request: { operation: corrected ? 'correct_capture' : 'recapture', serial_number: target.serial,
      ...(corrected ? { corrects_capture_id: corrected, correction_reason: 'Synthetic hardware observation correction' } : {}) },
    receipt: { idempotency_key: key, asset_id: target.id, capture_id: capture, reversal_capture_id: reversal,
      movement_ids: [], coverage_ids: [], document_links: [], audit_event_ids: [audit] } };
}

async function insertCapture(client, row) {
  const columns = ['capture_id', 'confirmation_key', 'asset_id', 'confirmed_by_actor_id', 'is_reversal',
    'corrects_capture_id', 'serial_number', 'source_code', 'config_source_code', 'vendor_system_code',
    'enrichment_status_code', 'raw_vendor_response', 'confirmed_fields', 'captured_on', 'event_at', 'event_time_is_date_only'];
  if ('recorded_at' in row) columns.push('recorded_at');
  const values = columns.map(key => ['raw_vendor_response', 'confirmed_fields'].includes(key) && row[key] !== null ? JSON.stringify(row[key]) : row[key]);
  await client.query(`INSERT INTO intake_capture (${columns.join(',')}) VALUES (${columns.map((_, index) => `$${index + 1}`).join(',')})`, values);
}

async function insertAudit(client, operation, overrides = {}) {
  // M20 seeds action 140 = Intake and audit entity_type 30 = asset.
  await client.query(`INSERT INTO audit_event
    (event_id,actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id,event_at,recorded_at,delta,intake_confirmation_key)
    VALUES ($1,$2,$3,$4,140,30,$5,'2026-01-05T00:00:00Z',now(),'{}',$6)`,
  [overrides.id ?? operation.audit, overrides.kind ?? 10, 'actor' in overrides ? overrides.actor : operation.actor,
    overrides.service ?? null, overrides.entity ?? operation.target.id, 'key' in overrides ? overrides.key : operation.key]);
}

async function insertOperation(client, operation) {
  await client.query(`INSERT INTO intake_confirmation (idempotency_key,asset_id,confirmed_by_actor_id,request_payload,receipt,recorded_at)
    VALUES ($1,$2,$3,$4,$5,$6)`, [operation.key, operation.target.id, operation.actor,
    JSON.stringify(operation.request), JSON.stringify(operation.receipt), operation.recorded_at ?? '1900-01-01T00:00:00Z']);
}

async function project(client, operation) {
  const row = operation.fact;
  await client.query(`UPDATE asset SET current_capture_id=$2,serial_number=$3,cpu=$4,ram=$5,disk=$6,os=$7,model=$8,
    config_source_code=$9,config_captured_at=$10::date::timestamp AT TIME ZONE 'Asia/Kolkata' WHERE asset_id=$1`,
  [operation.target.id, row.capture_id, row.serial_number, row.confirmed_fields.cpu, row.confirmed_fields.ram,
    row.confirmed_fields.disk, row.confirmed_fields.os, row.confirmed_fields.model, row.config_source_code, row.captured_on]);
}

async function writeFixture(client, operation, { audit = true, projection = true } = {}) {
  if (operation.reversal) await insertCapture(client, operation.reversal);
  await insertCapture(client, operation.fact);
  if (projection) await project(client, operation);
  if (audit) await insertAudit(client, operation);
  await insertOperation(client, operation);
}

async function counts(client) {
  return (await client.query(`SELECT (SELECT count(*)::int FROM asset) AS assets,
    (SELECT count(*)::int FROM intake_capture) AS captures,
    (SELECT count(*)::int FROM intake_confirmation) AS operations,
    (SELECT count(*)::int FROM audit_event) AS audits,
    (SELECT count(*)::int FROM fixture_intake_audit) AS fixture_audits`)).rows[0];
}

async function schemaChecks(owner, fixture) {
  const [human, otherHuman] = fixture.actors;
  const actorTypes = (await owner.query(`SELECT table_name, data_type FROM information_schema.columns
    WHERE table_schema='itam' AND table_name IN ('intake_confirmation','intake_capture')
      AND column_name='confirmed_by_actor_id' ORDER BY table_name`)).rows;
  assert.deepEqual(actorTypes.map(row => row.data_type), ['text', 'text']);
  const before = await counts(owner);
  let target, original;
  await transaction(owner, async () => {
    target = await asset(owner);
    original = fixtureOperation(target, human);
    original.request.operation = 'first_receipt';
    original.fact.recorded_at = '1900-01-01T00:00:00Z';
    await writeFixture(owner, original);
  });
  const after = await counts(owner);
  assert.deepEqual(after, { assets: before.assets + 1, captures: before.captures + 1,
    operations: before.operations + 1, audits: before.audits + 1, fixture_audits: before.fixture_audits });
  const committed = (await owner.query(`SELECT o.receipt, o.confirmed_by_actor_id,
    c.recorded_at = o.recorded_at AS same_recorded_time,
    o.recorded_at <> '1900-01-01T00:00:00Z'::timestamptz AS server_recorded_time,
    a.current_capture_id FROM intake_confirmation o JOIN intake_capture c ON c.confirmation_key=o.idempotency_key
    JOIN asset a ON a.asset_id=o.asset_id WHERE o.idempotency_key=$1`, [original.key])).rows[0];
  assert.deepEqual(committed.receipt, original.receipt);
  assert.equal(committed.confirmed_by_actor_id, human);
  assert.equal(committed.current_capture_id, original.fact.capture_id);
  assert.ok(committed.same_recorded_time && committed.server_recorded_time);
  results.push({ name: 'committed capture, operation, current projection and actual TEXT-human audit; server recorded_at', pass: true });

  // These are database envelope checks. Full canonical request/replay semantics belong to C13b.
  await incompleteChecks(owner, target, original, human);
  await fieldChecks(owner, target, human);
  await envelopeChecks(owner, target, original, human, otherHuman);
  await referenceChecks(owner, target, human);

  await refuses(owner, 'nonexistent TEXT human cannot confirm', async () => {
    const operation = fixtureOperation(target, `absent-human-${fixture.run}`);
    await insertCapture(owner, operation.fact);
  }, { code: '23503', write: true });
  await refuses(owner, 'capture actor must match its operation actor', async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    operation.fact.confirmed_by_actor_id = otherHuman;
    await writeFixture(owner, operation);
  }, { code: '23503', constraint: 'intake_operation_actor_fk', commit: true });
  await refuses(owner, 'capture asset must match its operation asset', async () => {
    const foreign = await asset(owner);
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    operation.fact.asset_id = foreign.id;
    await insertCapture(owner, operation.fact);
    await insertAudit(owner, operation);
    await insertOperation(owner, operation);
  }, { code: ['23503', '23514'], commit: true });

  const correction = fixtureOperation(target, human, original.fact.capture_id, '2026-01-04');
  correction.fact.confirmed_fields.cpu = 'Synthetic corrected CPU';
  await transaction(owner, () => writeFixture(owner, correction));
  const correctionRows = (await owner.query(`SELECT capture_id, is_reversal, corrects_capture_id,
    event_at = recorded_at AS server_event FROM intake_capture WHERE confirmation_key=$1 ORDER BY is_reversal`, [correction.key])).rows;
  assert.equal(correctionRows.length, 2);
  assert.equal(correctionRows[1].corrects_capture_id, original.fact.capture_id);
  assert.ok(correctionRows[1].server_event);
  assert.deepEqual((await owner.query('SELECT receipt FROM intake_confirmation WHERE idempotency_key=$1', [original.key])).rows[0].receipt, original.receipt);
  results.push({ name: 'same-asset correction commits a reversal and replacement; original immutable receipt stays intact', pass: true });

  await refuses(owner, 'a fact cannot be reversed twice', async () => {
    await writeFixture(owner, fixtureOperation(target, human, original.fact.capture_id, '2026-01-05'));
  }, { code: '23505', write: true, constraint: 'intake_capture_corrects_capture_id_key' });
  await refuses(owner, 'a reversal cannot itself be reversed', async () => {
    await writeFixture(owner, fixtureOperation(target, human, correction.reversal.capture_id, '2026-01-05'));
  }, { constraint: 'intake_correction_target', commit: true });
  await refuses(owner, 'correction cannot target a different asset', async () => {
    const foreign = await asset(owner);
    await writeFixture(owner, fixtureOperation(foreign, human, correction.fact.capture_id, '2026-01-05'));
  }, { code: ['23503', '23514'], commit: true });
  await refuses(owner, 'correction cannot target its own replacement', async () => {
    const operation = fixtureOperation(target, human, randomUUID(), '2026-01-05');
    operation.reversal.corrects_capture_id = operation.fact.capture_id;
    operation.request.corrects_capture_id = operation.fact.capture_id;
    await writeFixture(owner, operation);
  }, { constraint: 'intake_correction_target', commit: true });
  await refuses(owner, 'one operation cannot contain two facts', async () => {
    const operation = fixtureOperation(target, human);
    await insertCapture(owner, operation.fact);
    await insertCapture(owner, { ...operation.fact, capture_id: randomUUID() });
  }, { code: '23505', constraint: 'intake_capture_confirmation_key_is_reversal_key', write: true });

  await projectionChecks(owner, human, correction);
  await immutabilityChecks(owner, correction);
  await rollbackCheck(owner, human);
  await concurrencyChecks(owner, human);
}

async function incompleteChecks(owner, target, original, human) {
  await refuses(owner, 'operation without capture cannot commit', async () => {
    const operation = fixtureOperation(target, human);
    await insertAudit(owner, operation);
    await insertOperation(owner, operation);
  }, { constraint: 'intake_complete_operation', commit: true });
  await refuses(owner, 'orphan capture cannot commit', async () => {
    await insertCapture(owner, fixtureOperation(target, human).fact);
  }, { code: ['23503', '23514'], commit: true });
  await refuses(owner, 'orphan correlated audit cannot commit', async () => {
    await insertAudit(owner, fixtureOperation(target, human));
  }, { code: ['23503', '23514'], commit: true });
  for (const missing of ['reversal', 'replacement']) {
    await refuses(owner, `correction without ${missing} cannot commit`, async () => {
      const operation = fixtureOperation(target, human, original.fact.capture_id, '2026-01-03');
      if (missing === 'reversal') {
        await insertCapture(owner, operation.fact);
        await project(owner, operation);
      } else await insertCapture(owner, operation.reversal);
      await insertAudit(owner, operation);
      await insertOperation(owner, operation);
    }, { constraint: 'intake_complete_operation', commit: true });
  }
  await refuses(owner, 'ordinary operation cannot contain a reversal', async () => {
    const operation = fixtureOperation(target, human, original.fact.capture_id, '2026-01-03');
    operation.request = { operation: 'recapture', serial_number: target.serial };
    await writeFixture(owner, operation);
  }, { constraint: 'intake_complete_operation', commit: true });
  await refuses(owner, 'capture and receipt without actual correlated audit cannot commit', async () => {
    await writeFixture(owner, fixtureOperation(target, human, null, '2026-01-03'), { audit: false });
  }, { constraint: 'intake_correlated_audit', commit: true });
}

async function fieldChecks(owner, target, human) {
  const malformed = [
    ['SQL-null confirmed fields', row => { row.confirmed_fields = null; }],
    ['array confirmed fields', row => { row.confirmed_fields = []; }],
    ['missing confirmed key', row => { delete row.confirmed_fields.os_name; }],
    ['extra confirmed key', row => { row.confirmed_fields.unapproved = null; }],
    ['blank confirmed text', row => { row.confirmed_fields.cpu = ' \t\n'; }],
    ['numeric confirmed text', row => { row.confirmed_fields.ram = 16; }],
    ['string boolean field', row => { row.confirmed_fields.is_intel_mac = 'false'; }],
    ['empty serial', row => { row.serial_number = ''; }],
    ['unnormalized serial', row => { row.serial_number = ' ab-c 12 '; }],
    ['serial over 100 characters', row => { row.serial_number = 'A'.repeat(101); }],
    ['null serial', row => { row.serial_number = null; }],
    ['null source code', row => { row.source_code = null; }],
    ['null config source code', row => { row.config_source_code = null; }],
    ['null enrichment code', row => { row.enrichment_status_code = null; }],
    ['null capture date', row => { row.captured_on = null; }],
    ['event on different IST date', row => { row.event_at = '2026-01-03T00:00:00+05:30'; }],
    ['date-only event away from IST midnight', row => { row.event_at = '2026-01-02T12:00:00+05:30'; }],
    ['raw vendor response without vendor code', row => { row.raw_vendor_response = {}; }],
    ['raw vendor array', row => { row.vendor_system_code = codes.vendor; row.raw_vendor_response = []; }],
    ['normal fact with correction target', row => { row.corrects_capture_id = randomUUID(); }],
  ];
  for (const [name, mutate] of malformed) await refuses(owner, name, async () => {
    const { fact } = fixtureOperation(target, human);
    mutate(fact);
    await insertCapture(owner, fact);
  }, { constraint: 'intake_capture_shape', write: true });
  for (const infinity of ['infinity', '-infinity']) {
    for (const affected of [['captured_on'], ['event_at'], ['captured_on', 'event_at']]) {
      await refuses(owner, `${affected.join(' and ')} cannot be ${infinity}`, async () => {
        const { fact } = fixtureOperation(target, human);
        for (const column of affected) fact[column] = infinity;
        await insertCapture(owner, fact);
      }, { constraint: 'intake_capture_shape', write: true });
    }
  }
  for (const column of ['event_at', 'event_time_is_date_only', 'is_reversal', 'confirmed_by_actor_id', 'confirmation_key']) {
    await refuses(owner, `null ${column}`, async () => {
      const { fact } = fixtureOperation(target, human);
      fact[column] = null;
      await insertCapture(owner, fact);
    }, { code: '23502', write: true });
  }
  await refuses(owner, 'invalid calendar date', async () => {
    const { fact } = fixtureOperation(target, human);
    fact.captured_on = '2026-02-30';
    await insertCapture(owner, fact);
  }, { code: '22008', write: true });
  for (const [name, mutate] of [
    ['reversal carrying new fact fields', row => { row.serial_number = target.serial; }],
    ['reversal with date-only precision', row => { row.event_time_is_date_only = true; }],
    ['self reversal', row => { row.corrects_capture_id = row.capture_id; }],
  ]) await refuses(owner, name, async () => {
    const { reversal } = fixtureOperation(target, human, randomUUID());
    mutate(reversal);
    await insertCapture(owner, reversal);
  }, { constraint: 'intake_capture_shape', write: true });

  await transaction(owner, async () => {
    const boundary = await asset(owner, 'Z'.repeat(68) + randomUUID().replaceAll('-', '').toUpperCase());
    const operation = fixtureOperation(boundary, human);
    operation.fact.confirmed_fields.is_intel_mac = false;
    // M63 intake_vendor_evidence: a raw vendor object commits only with a PRD 168 vendor and config_source 30; the outcome stays this fixture's made-up code.
    Object.assign(operation.fact, { vendor_system_code: 10, config_source_code: 30 });
    operation.fact.raw_vendor_response = { synthetic: true };
    operation.fact.event_time_is_date_only = false;
    operation.fact.event_at = '2026-01-02T12:34:00+05:30';
    await writeFixture(owner, operation);
  });
  results.push({ name: '100-character normalized serial, boolean false, raw vendor object and timed event commit', pass: true });
}

async function envelopeChecks(owner, target, original, human, otherHuman) {
  const malformedRequests = [
    ['JSON-null request', operation => { operation.request = null; }],
    ['array request', operation => { operation.request = []; }],
    ['missing operation', operation => { delete operation.request.operation; }],
    ['unknown operation', operation => { operation.request.operation = 'invented'; }],
    ['non-string request serial', operation => { operation.request.serial_number = 123; }],
    ['ordinary request with correction reason', operation => { operation.request.correction_reason = 'Wrong envelope'; }],
    ['correction without reason', operation => { operation.request = { operation: 'correct_capture', serial_number: target.serial, corrects_capture_id: original.fact.capture_id }; }],
    ['correction with blank reason', operation => { operation.request = { operation: 'correct_capture', serial_number: target.serial, corrects_capture_id: original.fact.capture_id, correction_reason: ' \t' }; }],
    ['correction reason over 240 characters', operation => { operation.request = { operation: 'correct_capture', serial_number: target.serial, corrects_capture_id: original.fact.capture_id, correction_reason: 'x'.repeat(241) }; }],
    ['correction with malformed target', operation => { operation.request = { operation: 'correct_capture', serial_number: target.serial, corrects_capture_id: 'not-a-uuid', correction_reason: 'Synthetic reason' }; }],
  ];
  for (const [name, mutate] of malformedRequests) await refuses(owner, name, async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    mutate(operation);
    await writeFixture(owner, operation);
  }, { constraint: 'intake_request_shape', write: true });
  for (const column of ['request', 'receipt']) await refuses(owner, `SQL-null ${column}`, async () => {
    const operation = fixtureOperation(target, human);
    operation[column] = undefined;
    await insertOperation(owner, operation);
  }, { code: '23502', write: true });

  const malformedReceipts = [
    ['JSON-null receipt', operation => { operation.receipt = null; }],
    ['missing receipt key', operation => { delete operation.receipt.reversal_capture_id; }],
    ['extra receipt key', operation => { operation.receipt.unapproved = []; }],
    ['receipt bound to wrong request key', operation => { operation.receipt.idempotency_key = randomUUID(); }],
    ['receipt bound to wrong asset', operation => { operation.receipt.asset_id = randomUUID(); }],
    ['non-array movement references', operation => { operation.receipt.movement_ids = {}; }],
    ['invalid coverage UUID', operation => { operation.receipt.coverage_ids = ['not-a-uuid']; }],
    ['duplicate audit references', operation => { operation.receipt.audit_event_ids.push(operation.audit); }],
    ['non-array document links', operation => { operation.receipt.document_links = {}; }],
  ];
  for (const [name, mutate] of malformedReceipts) await refuses(owner, name, async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    mutate(operation);
    await writeFixture(owner, operation);
  }, { constraint: 'intake_receipt_shape', write: true });
  for (const [name, mutate] of [
    ['receipt names another capture', operation => { operation.receipt.capture_id = original.fact.capture_id; }],
    ['receipt uses string null for ordinary reversal', operation => { operation.receipt.reversal_capture_id = 'null'; }],
    ['request serial differs from confirmed serial', operation => { operation.request.serial_number = 'DIFFERENT'; }],
  ]) await refuses(owner, name, async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    mutate(operation);
    await writeFixture(owner, operation);
  }, { constraint: 'intake_complete_operation', commit: true });

  for (const [name, mutate, auditOverrides] of [
    ['receipt omits correlated audit', operation => { operation.receipt.audit_event_ids = []; }, {}],
    ['receipt names a different operation audit', operation => { operation.receipt.audit_event_ids = [original.audit]; }, {}],
    ['audit belongs to a different human', () => {}, { actor: otherHuman }],
    ['service audit cannot satisfy human confirmation', () => {}, { kind: 20, actor: null, service: codes.source }],
    ['uncorrelated audit cannot satisfy receipt', () => {}, { key: null }],
  ]) await refuses(owner, name, async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    mutate(operation);
    await writeFixture(owner, operation, { audit: false });
    await insertAudit(owner, operation, auditOverrides);
  }, { constraint: 'intake_correlated_audit', commit: true });
  await refuses(owner, 'extra correlated audit must appear in immutable receipt', async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    await writeFixture(owner, operation);
    await insertAudit(owner, operation, { id: randomUUID() });
  }, { constraint: 'intake_correlated_audit', commit: true });
  await refuses(owner, 'asset-typed audit must name the operation asset', async () => {
    const foreign = await asset(owner);
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    await writeFixture(owner, operation, { audit: false });
    await insertAudit(owner, operation, { entity: foreign.id });
  }, { constraint: 'intake_correlated_audit', commit: true });

  for (const [name, mutate] of [
    ['nonexistent movement reference', operation => { operation.receipt.movement_ids = [randomUUID()]; }],
    ['nonexistent coverage reference', operation => { operation.receipt.coverage_ids = [randomUUID()]; }],
    ['document link missing C10 tuple keys', operation => { operation.receipt.document_links = [{ document_id: randomUUID() }]; }],
    ['nonexistent document-link tuple', operation => { operation.receipt.document_links = [{ document_id: randomUUID(), entity_type_code: codes.source, entity_id: target.id, tag_role_code: codes.config, recorded_at: '2026-01-02T00:00:00Z' }]; }],
  ]) await refuses(owner, name, async () => {
    const operation = fixtureOperation(target, human, null, '2026-01-03');
    mutate(operation);
    await writeFixture(owner, operation);
  }, { constraint: 'intake_receipt_reference', commit: true });
}

async function referenceChecks(owner, otherTarget, human) {
  // This fixture runs after M23: new evidence uses its explicit human TEXT
  // field. The migration rehearsal seeds historical UUID rows before M23.
  const movement = randomUUID(), coverage = randomUUID(), document = randomUUID();
  const recorded = '2026-01-02T00:00:00.000Z';
  let target, linked;
  await transaction(owner, async () => {
    target = await asset(owner);
    await owner.query(`INSERT INTO movement (movement_id,asset_id,to_state_code,action_code,
      custodian_kind_code,custodian_person_id,actor_kind_code,actor_id,origin_system_code,movement_kind_code,event_at)
      VALUES ($1,$2,101,140,10,$3,10,$3,$4,$5,$6)`, [movement, target.id, human, codes.source, codes.config, recorded]);
    await owner.query(`INSERT INTO document (document_id,document_type_code,vendor_name,total_paise,uploaded_by_actor_id,uploaded_by_person_id,recorded_at)
      VALUES ($1,$2,'Synthetic reference fixture',0,NULL,$3,$4)`, [document, codes.source, human, recorded]);
    await owner.query(`INSERT INTO document_tag (document_id,entity_type_code,entity_id,tag_role_code,recorded_at)
      VALUES ($1,$2,$3,$4,$5)`, [document, codes.source, target.id, codes.config, recorded]);
    await owner.query(`INSERT INTO coverage (coverage_id,asset_id,coverage_type_code,coverage_until,document_id,
      source_code,confirmed_by_actor_id,confirmed_by_person_id,recorded_at,valid_from)
      VALUES ($1,$2,$3,'2027-01-02',$4,$5,NULL,$6,$7,$7)`, [coverage, target.id, codes.source, document, codes.config, human, recorded]);
    linked = fixtureOperation(target, human);
    linked.receipt.movement_ids = [movement];
    linked.receipt.coverage_ids = [coverage];
    linked.receipt.document_links = [{ document_id: document, entity_type_code: codes.source,
      entity_id: target.id, tag_role_code: codes.config, recorded_at: recorded }];
    await writeFixture(owner, linked);
  });
  assert.deepEqual((await owner.query('SELECT receipt FROM intake_confirmation WHERE idempotency_key=$1', [linked.key])).rows[0].receipt, linked.receipt);
  results.push({ name: 'receipt commits existing same-asset movement, coverage and exact C10 document-tag tuple', pass: true });

  for (const key of ['movement_ids', 'coverage_ids', 'document_links']) {
    await refuses(owner, `receipt cannot borrow existing ${key} from another asset`, async () => {
      const operation = fixtureOperation(otherTarget, human, null, '2026-01-03');
      operation.receipt[key] = structuredClone(linked.receipt[key]);
      await writeFixture(owner, operation);
    }, { constraint: 'intake_receipt_reference', commit: true });
  }
  // The document exists and is linked to this asset: each tuple component still
  // matters. Matching only document_id/entity_id must not accept another tag.
  for (const [key, value] of [['document_id', randomUUID()], ['entity_type_code', codes.vendor],
    ['tag_role_code', codes.vendor], ['recorded_at', '2026-01-03T00:00:00.000Z']]) {
    await refuses(owner, `document-link ${key} must match the stored C10 tuple`, async () => {
      const operation = fixtureOperation(target, human, null, '2026-01-03');
      operation.receipt.document_links = structuredClone(linked.receipt.document_links);
      operation.receipt.document_links[0][key] = value;
      await writeFixture(owner, operation);
    }, { constraint: 'intake_receipt_reference', commit: true });
  }
}

async function projectionChecks(owner, human, foreignOperation) {
  let target, older, newer;
  await transaction(owner, async () => {
    target = await asset(owner);
    older = fixtureOperation(target, human, null, '2026-01-03');
    older.fact.capture_id = `11111111${older.fact.capture_id.slice(8)}`;
    older.receipt.capture_id = older.fact.capture_id;
    older.fact.confirmed_fields.model = 'Synthetic older unreversed model';
    await writeFixture(owner, older);
  });
  await transaction(owner, async () => {
    newer = fixtureOperation(target, human, null, '2026-01-04');
    newer.fact.confirmed_fields.model = 'Synthetic newer reversed model';
    await writeFixture(owner, newer);
  });
  const correction = fixtureOperation(target, human, newer.fact.capture_id, '2026-01-02');
  await transaction(owner, async () => {
    await writeFixture(owner, correction, { projection: false });
    await project(owner, older);
  });
  assert.equal((await owner.query('SELECT current_capture_id FROM asset WHERE asset_id=$1', [target.id])).rows[0].current_capture_id, older.fact.capture_id);
  results.push({ name: 'latest(event_at,capture_id) excludes reversed fact and may keep an older fact over the replacement', pass: true });

  for (const [name, id] of [['reversed fact', newer.fact.capture_id], ['nonwinning replacement', correction.fact.capture_id]]) {
    await refuses(owner, `current pointer cannot select ${name}`, async () => {
      await owner.query('UPDATE asset SET current_capture_id=$2 WHERE asset_id=$1', [target.id, id]);
    }, { constraint: 'intake_current_projection', commit: true });
  }
  await refuses(owner, 'current pointer cannot reference a capture on another asset', async () => {
    await owner.query('UPDATE asset SET current_capture_id=$2 WHERE asset_id=$1', [target.id, foreignOperation.fact.capture_id]);
  }, { code: ['23503', '23514'], commit: true });
  await refuses(owner, 'current pointer cannot reference a missing capture', async () => {
    await owner.query('UPDATE asset SET current_capture_id=$2 WHERE asset_id=$1', [target.id, randomUUID()]);
  }, { code: ['23503', '23514'], commit: true });
  for (const [column, value] of [['current_capture_id', null], ['serial_number', `STALE${randomUUID().replaceAll('-', '').toUpperCase()}`],
    ['cpu', 'Stale CPU'], ['ram', 'Stale RAM'], ['disk', 'Stale disk'], ['os', 'Stale OS'], ['model', 'Stale model'],
    ['config_source_code', codes.vendor], ['config_captured_at', '2026-01-04T00:00:00+05:30']]) {
    await refuses(owner, `current ${column} must match the winning fact`, async () => {
      await owner.query(`UPDATE asset SET ${column}=$2 WHERE asset_id=$1`, [target.id, value]);
    }, { constraint: 'intake_current_projection', commit: true });
  }
  await refuses(owner, 'new winning capture requires its projection in the same transaction', async () => {
    await writeFixture(owner, fixtureOperation(target, human, null, '2026-01-05'), { projection: false });
  }, { constraint: 'intake_current_projection', commit: true });

  const tied = fixtureOperation(target, human, null, '2026-01-03');
  tied.fact.capture_id = `ffffffff${tied.fact.capture_id.slice(8)}`;
  tied.receipt.capture_id = tied.fact.capture_id;
  await transaction(owner, () => writeFixture(owner, tied));
  assert.equal((await owner.query('SELECT current_capture_id FROM asset WHERE asset_id=$1', [target.id])).rows[0].current_capture_id, tied.fact.capture_id);
  results.push({ name: 'equal event_at chooses greatest capture_id', pass: true });

  const cleared = fixtureOperation(target, human, null, '2026-01-06');
  cleared.fact.confirmed_fields = Object.fromEntries(Object.keys(fields).map(key => [key, null]));
  await transaction(owner, () => writeFixture(owner, cleared));
  assert.deepEqual((await owner.query('SELECT cpu,ram,disk,os,model FROM asset WHERE asset_id=$1', [target.id])).rows[0],
    { cpu: null, ram: null, disk: null, os: null, model: null });
  results.push({ name: 'explicit null snapshot clears earlier configuration without coalescing stale fields', pass: true });

  for (const isolation of ['REPEATABLE READ', 'SERIALIZABLE']) {
    await refuses(owner, `${isolation} capture writes are refused`, async () => {
      await owner.query(`SET TRANSACTION ISOLATION LEVEL ${isolation}`);
      await insertCapture(owner, fixtureOperation(target, human).fact);
    }, { constraint: 'intake_transaction_isolation', write: true });
  }
  await refuses(owner, 'REPEATABLE READ asset-only update cannot bypass capture isolation guard', async () => {
    await owner.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await owner.query('UPDATE asset SET model=model WHERE asset_id=$1', [target.id]);
  }, { constraint: 'intake_transaction_isolation', commit: true });
}

async function immutabilityChecks(owner, operation) {
  for (const table of ['intake_capture', 'intake_confirmation']) {
    const column = table === 'intake_capture' ? 'capture_id' : 'idempotency_key';
    const id = table === 'intake_capture' ? operation.fact.capture_id : operation.key;
    for (const command of ['UPDATE', 'DELETE', 'TRUNCATE']) await refuses(owner, `${table} ${command} refused even as table owner`, async () => {
      if (command === 'UPDATE') await owner.query(`UPDATE ${table} SET recorded_at=recorded_at WHERE ${column}=$1`, [id]);
      if (command === 'DELETE') await owner.query(`DELETE FROM ${table} WHERE ${column}=$1`, [id]);
      if (command === 'TRUNCATE') await owner.query(`TRUNCATE ${table} CASCADE`);
    }, { constraint: 'intake_append_only', write: true, message: new RegExp(`^${table} is append-only`) });
  }
  await refuses(owner, 'actual correlated audit cannot be truncated even as table owner', async () => {
    // Reach the audit immutability trigger even after M27 adds a referencing
    // document FK; without CASCADE PostgreSQL rejects earlier with SQLSTATE0A000.
    await owner.query('TRUNCATE audit_event CASCADE');
  }, { constraint: 'intake_append_only', write: true, message: /^audit_event is append-only/ });
  await refuses(owner, 'duplicate operation key cannot mutate the existing receipt', async () => {
    await insertOperation(owner, operation);
  }, { code: '23505', constraint: 'intake_confirmation_pkey', write: true });
  assert.deepEqual((await owner.query('SELECT receipt FROM intake_confirmation WHERE idempotency_key=$1', [operation.key])).rows[0].receipt, operation.receipt);
}

async function rollbackCheck(owner, human) {
  const before = await counts(owner);
  await assert.rejects(transaction(owner, async () => {
    const operation = fixtureOperation(await asset(owner), human);
    await writeFixture(owner, operation);
    await owner.query('INSERT INTO fixture_intake_audit VALUES ($1,$2)', [randomUUID(), operation.key]);
    const pending = await counts(owner);
    assert.deepEqual(pending, { assets: before.assets + 1, captures: before.captures + 1,
      operations: before.operations + 1, audits: before.audits + 1, fixture_audits: before.fixture_audits + 1 });
    await owner.query('SELECT 1 / 0');
  }), { code: '22012' });
  assert.deepEqual(await counts(owner), before);
  results.push({ name: 'injected error rolls back asset, capture, operation, actual audit and temporary fixture audit', pass: true });
}

async function concurrencyChecks(observer, human) {
  const first = await connect(), second = await connect();
  const firstPid = (await first.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const secondPid = (await second.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  assert.notEqual(firstPid, secondPid);

  async function conflict(name, prepare, contend, constraint) {
    let pending, settled = false;
    await first.query('BEGIN');
    await second.query('BEGIN');
    try {
      await prepare();
      pending = contend().then(() => { settled = true; return null; }, error => { settled = true; return error; });
      await blockedBy(observer, secondPid, firstPid, () => settled);
      await first.query('COMMIT');
      const error = await pending;
      assert.equal(error?.code, '23505', `${name}: competing write must fail uniqueness after the first commit`);
      assert.equal(error.constraint, constraint);
      await second.query('ROLLBACK');
      results.push({ name, pass: true, sqlstate: error.code, constraint, synchronization: 'pg_blocking_pids; separate connections; no sleeps' });
    } finally {
      // Release the blocker before waiting for any pending contender on failure.
      await first.query('ROLLBACK');
      if (pending) await pending;
      await second.query('ROLLBACK');
    }
  }

  const target = await transaction(observer, () => asset(observer));
  const operation = fixtureOperation(target, human);
  await conflict('concurrent duplicate request key commits one immutable operation',
    () => writeFixture(first, operation), () => insertOperation(second, operation), 'intake_confirmation_pkey');
  assert.equal((await observer.query('SELECT count(*)::int AS count FROM intake_confirmation WHERE idempotency_key=$1', [operation.key])).rows[0].count, 1);
  assert.deepEqual((await observer.query('SELECT receipt FROM intake_confirmation WHERE idempotency_key=$1', [operation.key])).rows[0].receipt, operation.receipt);

  const correctionA = fixtureOperation(target, human, operation.fact.capture_id, '2026-01-03');
  const correctionB = fixtureOperation(target, human, operation.fact.capture_id, '2026-01-04');
  await conflict('concurrent double reversal commits one correction pair and refuses the contender',
    () => writeFixture(first, correctionA), () => insertCapture(second, correctionB.reversal), 'intake_capture_corrects_capture_id_key');
  const committed = (await observer.query(`SELECT
    (SELECT count(*)::int FROM intake_capture WHERE corrects_capture_id=$1) AS reversals,
    (SELECT count(*)::int FROM intake_capture WHERE confirmation_key=$2) AS winning_pair,
    (SELECT count(*)::int FROM intake_capture WHERE confirmation_key=$3) AS losing_captures,
    (SELECT count(*)::int FROM intake_confirmation WHERE idempotency_key=$3) AS losing_operations,
    (SELECT count(*)::int FROM audit_event WHERE intake_confirmation_key=$3) AS losing_audits`,
  [operation.fact.capture_id, correctionA.key, correctionB.key])).rows[0];
  assert.deepEqual(committed, { reversals: 1, winning_pair: 2, losing_captures: 0, losing_operations: 0, losing_audits: 0 });

  // Seed the RR snapshot before another connection commits a correction. The
  // second insert must fail the isolation guard, even with now-stale history.
  await second.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
  try {
    await second.query('SELECT capture_id FROM intake_capture WHERE asset_id=$1', [target.id]);
    const correction = fixtureOperation(target, human, correctionA.fact.capture_id, '2026-01-05');
    await transaction(first, () => writeFixture(first, correction));
    const stale = fixtureOperation(target, human, correctionA.fact.capture_id, '2026-01-06');
    await assert.rejects(insertCapture(second, stale.reversal), { code: '23514', constraint: 'intake_transaction_isolation' });
    results.push({ name: 'seeded stale REPEATABLE READ snapshot cannot correct history after another connection commits', pass: true });
  } finally { await second.query('ROLLBACK'); }
}

async function run() {
  const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
  connectionString = values['database-url'];
  const owner = await connect();
  const ownership = (await owner.query(`SELECT relname, pg_get_userbyid(relowner) = current_user AS owned
    FROM pg_class JOIN pg_namespace ON pg_namespace.oid = relnamespace
    WHERE nspname = 'itam' AND relname IN ('intake_confirmation','intake_capture')`)).rows;
  assert.equal(ownership.length, 2, 'Apply the settled M22 to this scratch database before rehearsal');
  assert.ok(ownership.every(row => row.owned), 'Connect as the actual owner of both intake tables to test owner-level immutability');
  const fixture = await seed(owner);
  await schemaChecks(owner, fixture);
  assert.ok(results.length > 0, 'No C13a assertions executed');
  console.log(JSON.stringify({ rehearsal: 'PASS', scope: 'C13a database constraints', checks: results.length, results,
    coordinator: 'UNRUN — C13b absent', authentication: 'UNRUN — C13b absent',
    receipt_authority: 'UNRUN — no receipt source or business coordinator exercised' }));
}

try { await run(); }
catch (error) {
  console.error(JSON.stringify({ rehearsal: 'FAIL', checks: results.length, results,
    failure: error?.code === 'ERR_ASSERTION' ? error.message : 'PostgreSQL rehearsal failed; no connection details logged',
    sqlstate: error?.code ?? null, constraint: error?.constraint ?? null }));
  process.exitCode = 1;
} finally { await Promise.allSettled(clients.map(client => client.end())); }
