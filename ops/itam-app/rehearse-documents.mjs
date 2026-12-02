// Actual private files, authenticated HTTP and itam_app PostgreSQL transactions on disposable local data only.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import Fastify from 'fastify';
import { createDbHandle } from '../../dist/db/pool.js';
import { createFinanceFactsTxAdapter } from '../../dist/db/adapters/money-adapters.js';
import { uploadDocument } from '../../dist/services/finance-facts.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { registerDocumentRoutes } from '../../dist/http/routes/document-routes.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit disposable local database URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href), results = [], suffix = randomUUID();
const people = Object.fromEntries(['it', 'it2', 'finance', 'security', 'outside'].map(key => [key, `documents-${key}-${suffix}`]));
const asset = randomUUID(), location = randomUUID(), vendor = randomUUID();
const storageRoot = await mkdtemp(join(tmpdir(), 'itam-document-rehearsal-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=', 'base64');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const pathFor = bytes => join(storageRoot, 'sha256', sha(bytes).slice(0, 2), sha(bytes));
let stage = 'startup', http;
function handle(intercept) {
  return { ...pool, transaction: work => pool.transaction(async tx => {
    await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
    assert.equal((await tx.query('SELECT current_user AS actor_role')).rows[0].actor_role, 'itam_app');
    return work(intercept ? { query: async (sql, params) => {
      const out = await tx.query(sql, params); await intercept(sql, params, tx); return out;
    } } : tx);
  }) };
}
const app = handle(), portal = createDocumentPortal(app, { storageRoot });
const monetary = (total = '9007199254740993') => ({ total_paise: total, currency: 'INR', taxable_value_paise: null,
  cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null });
const input = (extra = {}) => ({ idempotency_key: randomUUID(), file_name: 'Synthetic receipt.png', content_type: 'image/png',
  content_base64: PNG.toString('base64'), document_type_code: 60, vendor_name: 'Synthetic issuer', invoice_number: null,
  invoice_date: null, vendor_gstin: null, financial: null, tags: [{ entity_type_code: 10, entity_id: asset }], ...extra });
async function check(name, work) { stage = name; await work(); results.push({ name, pass: true }); }
async function count(key) {
  return (await owner.query(`SELECT count(*)::int AS n FROM document_blob WHERE upload_key=$1`, [key])).rows[0].n;
}
async function actorCounts() {
  return (await owner.query(`SELECT (SELECT count(*)::int FROM document WHERE uploaded_by_person_id=$1) AS documents,
    (SELECT count(*)::int FROM audit_event WHERE actor_person_id=$1 AND action_code=380) AS audits,
    (SELECT count(*)::int FROM document_tag t JOIN document d USING(document_id) WHERE d.uploaded_by_person_id=$1) AS tags`, [people.it])).rows[0];
}
async function waiter() {
  for (let n = 0; n < 100; n++) {
    if ((await owner.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event='advisory'")).rows[0].n > 0) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Competing document transaction never waited on the PostgreSQL advisory lock');
}
function pdf(note) {
  const start = `%PDF-1.4\n% ${note}\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n`;
  const one = start.indexOf('1 0 obj'), two = start.indexOf('2 0 obj');
  return Buffer.from(`${start}xref\n0 3\n0000000000 65535 f \n${String(one).padStart(10,'0')} 00000 n \n${String(two).padStart(10,'0')} 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n${Buffer.byteLength(start)}\n%%EOF\n`);
}
try {
  await owner.connect();
  assert.equal((await owner.query('SELECT current_database() AS name')).rows[0].name, database);
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM migration WHERE number=27')).rows[0].n, 1, 'C38/M27 required');
  for (const [key, person] of Object.entries(people)) {
    await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
      VALUES($1,$1,'Synthetic documents',$2,$3,'active','Bengaluru')`, [person, key, `${person}@example.invalid`]);
  }
  for (const [person, role] of [[people.it,10],[people.it2,10],[people.finance,40],[people.security,50]]) {
    await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)', [person, role]);
  }
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
    ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
  await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing)
    VALUES($1,$2,10,true,false,true)`, [asset, `DOC${suffix.replaceAll('-', '').toUpperCase()}`]);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, `Synthetic document location ${suffix}`, 'Bengaluru']);
  await owner.query(`INSERT INTO procurement_vendor_event(event_id,vendor_id,previous_event_id,state_code,legal_name,trading_name,
    category,contact,escalation_contact,payment_terms,service_terms,warranty_counterparty,owner_person_id,reason,actor_person_id)
    VALUES($1,$2,NULL,1010,'Synthetic document vendor',NULL,'Hardware','Synthetic contact','Synthetic escalation','Actual terms',
      'Actual service terms',false,$3,'Rehearsal only',$3)`, [randomUUID(), vendor, people.it]);

  await check('real PNG bytes, two real tags and one correlated human audit commit atomically', async () => {
    const command = input({ tags: [{ entity_type_code: 10, entity_id: asset }, { entity_type_code: 20, entity_id: location }] });
    const result = await portal.upload(command, people.it), download = await portal.download(result.document_id, people.it);
    assert.deepEqual(download.bytes, PNG); assert.equal(result.financial, null); assert.equal(result.is_financial, false);
    assert.equal(result.tags.length, 2); assert.equal(result.blob.sha256, sha(PNG));
    assert.equal((await stat(pathFor(PNG))).mode & 0o777, 0o600);
    const evidence = (await owner.query(`SELECT d.total_paise,d.currency,d.uploaded_by_person_id,a.actor_person_id,a.entity_id
      FROM document d JOIN document_blob b USING(document_id) JOIN audit_event a ON a.event_id=b.audit_event_id WHERE d.document_id=$1`, [result.document_id])).rows[0];
    assert.equal(evidence.total_paise, null); assert.equal(evidence.currency, null); assert.equal(evidence.uploaded_by_person_id, people.it);
    assert.equal(evidence.actor_person_id, people.it); assert.equal(evidence.entity_id, result.document_id);
    assert.ok((await portal.list({ entity_type_code: 10, entity_id: asset }, people.it)).rows.some(row => row.document_id === result.document_id));
  });
  await check('BIGINT financial facts retain every paisa and invalid GST is refused by service and PostgreSQL', async () => {
    const command = input({ document_type_code: 10, financial: { ...monetary(), taxable_value_paise: '9007199254740992',
      cgst_paise: '0', sgst_paise: '0', igst_paise: '0', other_tax_paise: '0' } });
    const result = await portal.upload(command, people.finance);
    assert.equal(result.financial.total_paise, '9007199254740993');
    assert.equal((await owner.query('SELECT total_paise::text AS amount FROM document WHERE document_id=$1', [result.document_id])).rows[0].amount, '9007199254740993');
    await assert.rejects(() => portal.upload({ ...command, idempotency_key: randomUUID(), financial: { ...command.financial, total_paise: '9007199254740995' } }, people.finance), /DocumentGstRefused/);
    await assert.rejects(() => app.transaction(tx => tx.query(`INSERT INTO document(document_id,document_type_code,vendor_name,
      taxable_value_paise,cgst_paise,sgst_paise,igst_paise,other_tax_paise,total_paise,currency,uploaded_by_person_id,recorded_at)
      VALUES($1,10,'Synthetic invalid invoice',100,9,9,0,0,121,'INR',$2,clock_timestamp())`, [randomUUID(), people.it])), error => error.code === '23514' && error.constraint === 'document_gst_components_sum');
  });
  await check('every actual tag is resolved and Security cannot fetch financial or cross-scope evidence', async () => {
    const allowed = await portal.upload(input({ document_type_code: 70 }), people.security);
    assert.deepEqual((await portal.download(allowed.document_id, people.security)).bytes, PNG);
    const mixed = await portal.upload(input({ document_type_code: 70, tags: [{ entity_type_code: 10, entity_id: asset }, { entity_type_code: 40, entity_id: vendor }] }), people.it);
    await assert.rejects(() => portal.download(mixed.document_id, people.security), /DocumentScopeRefused/);
    await assert.rejects(() => portal.download(allowed.document_id, people.outside), /DocumentScopeRefused/);
    await assert.rejects(() => portal.upload(input({ document_type_code: 10, financial: monetary() }), people.security), /DocumentScopeRefused/);
    await assert.rejects(() => portal.upload(input({ tags: [{ entity_type_code: 10, entity_id: randomUUID() }] }), people.it), /DocumentEntityUnavailable/);
    const securityList = await portal.list({ entity_type_code: 10, entity_id: asset }, people.security);
    assert.ok(securityList.rows.some(row => row.document_id === allowed.document_id));
    assert.ok(!securityList.rows.some(row => row.document_id === mixed.document_id));
  });
  await check('identical replay preserves the document while changed content or actor refuses', async () => {
    const command = input(), result = await portal.upload(command, people.it), before = await actorCounts();
    assert.deepEqual(await portal.upload(command, people.it), result); assert.deepEqual(await actorCounts(), before);
    await assert.rejects(() => portal.upload({ ...command, vendor_name: 'Changed source' }, people.it), /DocumentIdempotencyConflict/);
    await assert.rejects(() => portal.upload(command, people.it2), /DocumentIdempotencyConflict/); assert.equal(await count(command.idempotency_key), 1);
  });
  await check('legacy metadata remains visible as file-unavailable and never becomes byte evidence', async () => {
    const doc = await app.transaction(tx => uploadDocument(createFinanceFactsTxAdapter(tx), { actor: { kind: 'human', person_id: people.it },
      document: { document_type_code: 10, vendor_name: 'Synthetic legacy metadata', invoice_number: null, invoice_date: null, vendor_gstin: null,
        total_paise: 100n, currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null,
        other_tax_paise: null, fx_rate: null, fx_date: null, recorded_at: new Date() },
      tags: [{ entity_type_code: 10, entity_id: asset, tag_role_code: 10, recorded_at: new Date() }] }));
    assert.equal((await portal.readMetadata(doc.document_id, people.it)).blob, null);
    await assert.rejects(() => portal.download(doc.document_id, people.it), /DocumentFileUnavailable/);
  });
  await check('audit failure rolls back all database evidence but retains the recoverable private object', async () => {
    const file = pdf(`rollback ${suffix}`), command = input({ file_name: 'Rollback.pdf', content_type: 'application/pdf', content_base64: file.toString('base64') });
    const before = await actorCounts();
    const failing = createDocumentPortal(handle(async sql => { if (/INSERT INTO\s+(?:itam\.)?audit_event\b/i.test(sql)) throw new Error('Injected audit failure'); }), { storageRoot });
    await assert.rejects(() => failing.upload(command, people.it), /Injected audit failure/);
    assert.deepEqual(await actorCounts(), before); assert.equal(await count(command.idempotency_key), 0);
    assert.deepEqual(await readFile(pathFor(file)), file);
    const retried = await portal.upload(command, people.it); assert.deepEqual((await portal.download(retried.document_id, people.it)).bytes, file);
  });
  await check('a lost response after actual commit leaves bytes intact and exact replay returns the committed document', async () => {
    const file = pdf(`lost response ${suffix}`), command = input({ file_name: 'Commit.pdf', content_type: 'application/pdf', content_base64: file.toString('base64') });
    let committed;
    const lost = createDocumentPortal({ ...app, transaction: async work => {
      committed = await app.transaction(work); throw new Error('Injected lost COMMIT response');
    } }, { storageRoot });
    await assert.rejects(() => lost.upload(command, people.it), /Injected lost COMMIT response/);
    assert.equal(await count(command.idempotency_key), 1); assert.deepEqual(await portal.upload(command, people.it), committed);
    assert.deepEqual(await readFile(pathFor(file)), file);
  });
  await check('two PostgreSQL transactions actually contend for one upload key and create one document', async () => {
    const command = input(); let release, entered;
    const held = new Promise(resolve => { release = resolve; }), ready = new Promise(resolve => { entered = resolve; });
    const holding = createDocumentPortal(handle(async sql => { if (sql.includes('pg_advisory_xact_lock')) { entered(); await held; } }), { storageRoot });
    const first = holding.upload(command, people.it); await ready;
    const second = portal.upload(command, people.it); await waiter(); release();
    const [a, b] = await Promise.all([first, second]); assert.equal(a.document_id, b.document_id); assert.equal(await count(command.idempotency_key), 1);
  });
  await check('role revocation during a real lock wait is rechecked before file or document creation', async () => {
    const command = input(); await owner.query('BEGIN');
    await owner.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`document-upload:${command.idempotency_key}`]);
    const pending = portal.upload(command, people.it2); const rejected = assert.rejects(() => pending, /DocumentScopeRefused/);
    await waiter(); await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10 AND revoked_at IS NULL', [people.it2]);
    await owner.query('COMMIT'); await rejected; assert.equal(await count(command.idempotency_key), 0);
  });
  await check('exit day stays active, passed dates/status-exited and stale or future HR snapshots refuse', async () => {
    await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date WHERE person_id=$1", [people.it]);
    assert.ok((await portal.upload(input(), people.it)).document_id);
    try {
      await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1", [people.it]);
      await assert.rejects(() => portal.upload(input(), people.it), /DocumentScopeRefused/);
      await owner.query("UPDATE people_employee SET date_of_exit=NULL,status='exited' WHERE person_id=$1", [people.it]);
      await assert.rejects(() => portal.upload(input(), people.it), /DocumentScopeRefused/);
      await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1", [people.it]);
      for (const interval of ["-interval '25 hours'", "+interval '1 hour'"]) {
        await owner.query(`UPDATE sync_state SET last_synced_at=clock_timestamp()${interval} WHERE source='hrms.employee_master'`);
        await assert.rejects(() => portal.upload(input(), people.it), /DocumentScopeRefused/);
      }
    } finally {
      await owner.query("UPDATE people_employee SET date_of_exit=NULL,status='active' WHERE person_id=$1", [people.it]);
      await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp(),status='ok' WHERE source='hrms.employee_master'");
    }
  });
  await check('authenticated HTTP uploads and downloads the actual bytes with private attachment headers', async () => {
    http = Fastify(); registerDocumentRoutes(http, { ...portal, resolvePerson: async request => {
      const value = request.headers['x-synthetic-person'];
      if (typeof value !== 'string' || !Object.values(people).includes(value)) throw new Error('Synthetic authenticated session required');
      return value;
    } });
    const headers = { 'x-synthetic-person': people.it };
    assert.equal((await http.inject({ method: 'POST', url: '/api/documents/upload', payload: input() })).statusCode, 401);
    const response = await http.inject({ method: 'POST', url: '/api/documents/upload', headers, payload: input() });
    assert.equal(response.statusCode, 201, response.body); const id = response.json().document_id;
    const download = await http.inject({ url: `/api/documents/${id}/download`, headers });
    assert.equal(download.statusCode, 200); assert.deepEqual(download.rawPayload, PNG);
    assert.match(download.headers['content-disposition'], /^attachment;/); assert.equal(download.headers['x-content-type-options'], 'nosniff');
    assert.equal(download.headers['cache-control'], 'no-store'); assert.match(download.headers['content-security-policy'], /sandbox/);
    assert.equal((await http.inject({ url: `/api/documents/${id}/download`, headers: { 'x-synthetic-person': people.outside } })).statusCode, 403);
    assert.equal((await http.inject({ url: '/api/documents/%2e%2e%2fprivate/download', headers })).statusCode, 400);
    assert.equal((await http.inject({ method: 'POST', url: '/api/documents/upload', headers, payload: { ...input(), actor_id: people.finance } })).statusCode, 400);
  });
  await check('stored corruption blocks download and replay, and append-only file metadata refuses mutation', async () => {
    const command = input(), result = await portal.upload(command, people.it);
    await writeFile(pathFor(PNG), Buffer.alloc(PNG.length));
    try {
      await assert.rejects(() => portal.download(result.document_id, people.it), /DocumentStorageIntegrityRefused/);
      await assert.rejects(() => portal.upload(command, people.it), /DocumentStorageIntegrityRefused/);
    } finally { await writeFile(pathFor(PNG), PNG); }
    for (const sql of ['UPDATE document_blob SET file_name=file_name', 'DELETE FROM document_blob', 'TRUNCATE document_blob']) {
      await assert.rejects(() => app.transaction(tx => tx.query(sql)), error => error.code === '42501' || /append-only/.test(error.message));
    }
  });
  process.stdout.write(`${JSON.stringify({ rehearsal: 'PASS', scope: 'private document files plus authenticated HTTP and itam_app PostgreSQL', checks: results.length, storage_root: storageRoot, results })}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ rehearsal: 'FAIL', active_check: stage, checks: results.length, storage_root: storageRoot, results,
    failure: error instanceof Error ? error.message : String(error), sqlstate: error?.code ?? null, constraint: error?.constraint ?? null })}\n`);
  process.exitCode = 1;
} finally { await http?.close(); await pool.end(); await owner.end(); }
