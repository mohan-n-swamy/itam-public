// Disposable PostgreSQL only: audited label reprint requests for assets that already carry a tag (C74 / M64).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { isAbsolute } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createAssetTagReprints } from '../../dist/services/asset-tag-reprint.js';
import { createAuditDb } from '../../dist/db/adapters/spine-adapters.js';
import { recordAuditEvent } from '../../dist/services/audit-log.js';
// Measured, not asserted by constant: every HTTP client entry point refuses and is counted. pg's own socket is not HTTP.
const outbound = [];
const refuseOutbound = kind => (...args) => { outbound.push(`${kind} ${String(args[0]?.href ?? args[0]?.url ?? args[0]?.host ?? args[0])}`); throw new Error('OutboundCallRefused'); };
globalThis.fetch = async (...args) => refuseOutbound('fetch')(...args);
for (const [name, client] of [['http', http], ['https', https]]) { client.request = refuseOutbound(`${name}.request`); client.get = refuseOutbound(`${name}.get`); }
syncBuiltinESMExports();
const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit local rehearsal URL required');
const url = new URL(values['database-url']);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_r3_asset_tag_qr_label_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const reprints = createAssetTagReprints(db);
const key = randomUUID(), hex = key.replaceAll('-', '').toUpperCase();
const operator = `reprint-it-${key}`, security = `reprint-sec-${key}`, employee = `reprint-emp-${key}`;
// Synthetic tags: no prefix or sequence is implied (N51 is open); the service only ever copies what the asset carries.
const tagged = randomUUID(), untagged = randomUUID(), otherTagged = randomUUID(), tag = `SYNTHETIC-TAG-${hex}`, otherTag = `SYNTHETIC-OTHER-${hex}`;
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM asset_tag_reprint) reprints,
 (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM movement) movements,
 (SELECT count(*)::int FROM asset WHERE asset_tag IS NOT NULL) tagged,(SELECT md5(string_agg(asset_id::text||coalesce(asset_tag,'~'),',' ORDER BY asset_id)) FROM asset) tags,
 (SELECT last_value::text||is_called::text FROM asset_tag_seq) seq`)).rows[0];
// A forged receipt under the bare INSERT grant, with a real human audit event so only the named binding differs.
const forge = (asset, carried, actor, auditActor, action = 700) => db.transaction(async q => {
 const id = randomUUID(), at = new Date();
 const audit = await recordAuditEvent(createAuditDb(q), { kind: 'human', person_id: auditActor }, action, 700, id, { after: { reprint_id: id } }, undefined, at.toISOString(), at);
 await q.query(`INSERT INTO itam.asset_tag_reprint(reprint_id,idempotency_key,asset_id,asset_tag,actor_person_id,request_payload,audit_event_id,recorded_at)
  VALUES($1,$2,$3,$4,$5,'{}',$6,clock_timestamp())`, [id, randomUUID(), asset, carried, actor, audit]);
});
try {
 await owner.connect();
 // M52–M54, M58 and M63 are unused, so a contiguous count would be wrong: require this wave by number.
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number=64')).rows[0].n, 1, 'Real M64 required');
 for (const id of [operator, security, employee]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10),($2,50)', [operator, security]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 for (const [id, carried] of [[tagged, tag], [untagged, null], [otherTagged, otherTag]]) await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_tag,asset_class_code,person_issuable,location_bound,data_bearing)
  VALUES($1,$2,$3,10,true,false,false)`, [id, `RPR${id.replaceAll('-', '').toUpperCase()}`, carried]);
 const original = await counts(), command = { idempotency_key: randomUUID() };
 let receipt;
 await check('outbound instrument counts and refuses every HTTP client entry point', async () => {
  await assert.rejects(fetch('https://labels.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => https.request('https://labels.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => http.get('http://labels.example.invalid/'), /OutboundCallRefused/);
  assert.equal(outbound.length, 3); outbound.length = 0;
 });
 await check('concurrent request has one immutable receipt and one human audit 700/700; tag, sequence and custody untouched', async () => {
  const [a, b] = await Promise.all([reprints.request(tagged, command, operator), reprints.request(tagged, command, operator)]);
  assert.equal(a.reprint_id, b.reprint_id); receipt = a;
  assert.equal(a.asset_tag, tag); assert.equal(a.asset_id, tagged); assert.equal(a.actor_person_id, operator);
  assert.equal(a.print_evidence_recorded, false); assert.equal(a.tag_issuance_available, false);
  const after = await counts();
  assert.deepEqual(after, { ...original, reprints: original.reprints + 1, audits: original.audits + 1 });
  const audit = (await owner.query('SELECT actor_kind_code,actor_person_id,service_identity_code,action_code,entity_type_code,entity_id FROM audit_event WHERE event_id=$1', [a.audit_event_id])).rows[0];
  assert.deepEqual(audit, { actor_kind_code: 10, actor_person_id: operator, service_identity_code: null, action_code: 700, entity_type_code: 700, entity_id: a.reprint_id });
 });
 await check('same key replays the receipt; another asset or another person on that key conflicts; nothing is written', async () => {
  const before = await counts();
  assert.deepEqual(await reprints.request(tagged, command, operator), receipt);
  await assert.rejects(reprints.request(otherTagged, command, operator), /ReprintIdempotencyConflict/);
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [employee]);
  await assert.rejects(reprints.request(tagged, command, employee), /ReprintIdempotencyConflict/);
  await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10 AND revoked_at IS NULL', [employee]);
  assert.deepEqual(await counts(), before);
 });
 await check('an untagged, inactive or unknown asset refuses by name and issues no tag', async () => {
  const before = await counts();
  assert.equal((await reprints.request(tagged, { idempotency_key: randomUUID() }, operator)).asset_tag, tag); // positive control: a fresh key on the tagged asset records
  await assert.rejects(reprints.request(untagged, { idempotency_key: randomUUID() }, operator), /AssetTagNotIssued/);
  await assert.rejects(reprints.request(randomUUID(), { idempotency_key: randomUUID() }, operator), /ReprintAssetUnavailable/);
  await owner.query('UPDATE asset SET active=false WHERE asset_id=$1', [otherTagged]);
  await assert.rejects(reprints.request(otherTagged, { idempotency_key: randomUUID() }, operator), /ReprintAssetUnavailable/);
  await owner.query('UPDATE asset SET active=true WHERE asset_id=$1', [otherTagged]);
  assert.equal((await reprints.request(otherTagged, { idempotency_key: randomUUID() }, operator)).asset_tag, otherTag);
  assert.deepEqual(await counts(), { ...before, reprints: before.reprints + 2, audits: before.audits + 2 });
  assert.equal((await owner.query('SELECT asset_tag FROM asset WHERE asset_id=$1', [untagged])).rows[0].asset_tag, null);
 });
 await check('only IT role 10 requests; Security role 50 reads but cannot request; an employee and an exited operator do neither', async () => {
  const before = await counts();
  const page = await reprints.list(tagged, operator); // positive control
  assert.equal(page.asset_tag, tag); assert.equal(page.reprints.length, 2); assert.equal(page.reprints.at(-1).reprint_id, receipt.reprint_id);
  assert.equal(page.print_evidence_recorded, false); assert.equal(page.tag_issuance_available, false);
  assert.deepEqual(await reprints.list(tagged, security), page);
  assert.deepEqual(await reprints.list(untagged, security), { asset_id: untagged, asset_tag: null, reprints: [], print_evidence_recorded: false, tag_issuance_available: false });
  await assert.rejects(reprints.request(tagged, { idempotency_key: randomUUID() }, security), /ReprintOperatorRequired/);
  await assert.rejects(reprints.request(tagged, { idempotency_key: randomUUID() }, employee), /ReprintOperatorRequired/);
  await assert.rejects(reprints.list(tagged, employee), /ReprintOperatorRequired/);
  await assert.rejects(reprints.list(randomUUID(), operator), /ReprintAssetUnavailable/);
  await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1", [operator]);
  await assert.rejects(reprints.request(tagged, { idempotency_key: randomUUID() }, operator), /ReprintIdentityUnavailable/);
  await assert.rejects(reprints.request(tagged, command, operator), /ReprintIdentityUnavailable/, 'a replay is re-authorized too');
  await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1", [operator]);
  assert.deepEqual(await counts(), before);
 });
 await check('the database refuses a forged receipt under the app role: wrong tag, untagged asset, borrowed or mistyped audit event', async () => {
  const before = await counts();
  await forge(tagged, tag, operator, operator); // positive control: the exact binding commits under the bare grant
  await assert.rejects(forge(tagged, otherTag, operator, operator), /AssetTagReprintTagBindingRequired/);
  await assert.rejects(forge(tagged, 'SYNTHETIC-INVENTED', operator, operator), /AssetTagReprintTagBindingRequired/);
  await assert.rejects(forge(untagged, tag, operator, operator), /AssetTagReprintTagBindingRequired/);
  await assert.rejects(forge(tagged, tag, security, operator), /AssetTagReprintAuditBindingRequired/);
  await assert.rejects(forge(tagged, tag, operator, operator, 600), /AssetTagReprintAuditBindingRequired/);
  assert.deepEqual(await counts(), { ...before, reprints: before.reprints + 1, audits: before.audits + 1 }, 'every refused forgery rolled its audit event back');
 });
 await check('an asset deactivated between the service read and the insert refuses by name as a 409 and rolls its audit event back', async () => {
  // The owner write lands after the service has read the tag and before it inserts: the clock read sits between the two.
  let armed = false;
  const raced = createAssetTagReprints({ ...db, transaction: work => db.transaction(q => work({ query: async (sql, params) => {
   if (armed && /clock_timestamp\(\) AS now/.test(String(sql))) await owner.query('UPDATE asset SET active=false WHERE asset_id=$1', [otherTagged]);
   return q.query(sql, params);
  } })) });
  assert.equal((await raced.request(otherTagged, { idempotency_key: randomUUID() }, operator)).asset_tag, otherTag); // positive control: the same wrapper records when nothing races
  const before = await counts(); armed = true;
  await assert.rejects(raced.request(otherTagged, { idempotency_key: randomUUID() }, operator), error => error.message === 'ReprintAssetChanged' && error.status === 409);
  armed = false;
  assert.equal((await owner.query('SELECT active FROM asset WHERE asset_id=$1', [otherTagged])).rows[0].active, false, 'the race really happened');
  await owner.query('UPDATE asset SET active=true WHERE asset_id=$1', [otherTagged]);
  assert.deepEqual(await counts(), before, 'the refused request left no receipt and no audit event');
 });
 await check('receipts refuse UPDATE DELETE and TRUNCATE even as owner; the app role cannot change a tag', async () => {
  assert.ok((await owner.query('SELECT count(*)::int n FROM itam.asset_tag_reprint')).rows[0].n > 0);
  await assert.rejects(owner.query('UPDATE itam.asset_tag_reprint SET recorded_at=recorded_at'), /append.only/i);
  await assert.rejects(owner.query('DELETE FROM itam.asset_tag_reprint'), /append.only/i);
  await assert.rejects(owner.query('TRUNCATE itam.asset_tag_reprint CASCADE'), /append.only/i);
  await assert.rejects(db.transaction(q => q.query('DELETE FROM itam.asset_tag_reprint')), /permission denied/);
  await assert.rejects(db.transaction(q => q.query('UPDATE itam.asset_tag_reprint SET asset_tag=asset_tag')), /permission denied/);
  assert.equal((await db.transaction(q => q.query('SELECT asset_tag FROM itam.asset WHERE asset_id=$1', [tagged]))).rows[0].asset_tag, tag); // positive control: the app role reads the tag
  await assert.rejects(db.transaction(q => q.query("UPDATE itam.asset SET asset_tag='SYNTHETIC-INVENTED' WHERE asset_id=$1", [untagged])), /permission denied/);
 });
 await check('stale HR feed refuses requests and reads rather than answering', async () => {
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  await assert.rejects(reprints.request(tagged, { idempotency_key: randomUUID() }, operator), /ReprintIdentityUnavailable/);
  await assert.rejects(reprints.list(tagged, operator), /ReprintIdentityUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  assert.equal((await reprints.list(tagged, operator)).reprints.length, 3);
 });
 const final = await counts();
 assert.equal(final.tags, original.tags, 'no asset tag changed'); assert.equal(final.seq, original.seq, 'the tag sequence was never drawn from');
 assert.equal(final.movements, original.movements, 'no custody movement was written');
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({ checks: results.length, passed: results.length, external_calls: outbound.length, results }, null, 2));
} catch (error) { console.error(JSON.stringify({ failed_check: current, message: String(error) })); process.exitCode = 1; }
finally { await owner.end(); await pool.end(); }
