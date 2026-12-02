// Disposable PostgreSQL only: local capture, source evidence and transactional receipts.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createFaultReports } from '../../dist/services/fault-report.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { createFulfilmentResolverDeps } from '../../dist/db/adapters/door-adapters.js';
import { createFinanceFactsTxAdapter } from '../../dist/db/adapters/money-adapters.js';
import { appendServiceEvent } from '../../dist/services/finance-facts.js';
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
assert.match(decodeURIComponent(url.pathname.slice(1)), /^itam_rehearsal_fault_capture_[a-z0-9_]+$/);
assert.ok([...url.searchParams.keys()].every(k => k === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool = createDbHandle(url.href);
const db = { ...pool, transaction: work => pool.transaction(async q => {
 await q.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'; SET LOCAL lock_timeout='10s'");
 assert.equal((await q.query('SELECT current_user AS role')).rows[0].role, 'itam_app');
 return work(q);
}) };
const faults = createFaultReports(db), storageRoot = await mkdtemp(join(tmpdir(), 'itam-fault-proof-'));
const documents = createDocumentPortal(db, { storageRoot });
const key = randomUUID(), employee = `fault-employee-${key}`, operator = `fault-it-${key}`, other = `fault-other-${key}`;
const repairHistory = () => db.transaction(q => createFulfilmentResolverDeps(q).getRepairHistory(employee));
const serviceEvent = (type, extra) => db.transaction(q => appendServiceEvent(createFinanceFactsTxAdapter(q), { event_id: randomUUID(), asset_id: asset,
 actor: { actor_kind: 'human', actor_id: operator }, event_type_code: type, event_at: new Date(), recorded_at: new Date(), vendor_name: null, cost_paise: null,
 currency: 'INR', description: 'Synthetic forged event', ticket_id: null, document_id: null, corrects_event_id: null, ...extra }));
const asset = randomUUID(), location = randomUUID(), serial = `FAULT${key.replaceAll('-', '').toUpperCase()}`;
const results = []; let current = 'setup';
const check = async (name, run) => { current = name; await run(); results.push({ name, result: 'PASS' }); };
const counts = async () => (await owner.query(`SELECT (SELECT count(*)::int FROM fault_report) reports,
 (SELECT count(*)::int FROM fault_ticket_link) links,(SELECT count(*)::int FROM service_event) services,
 (SELECT count(*)::int FROM audit_event) audits,(SELECT count(*)::int FROM movement) movements,
 (SELECT count(*)::int FROM known_issue) known_issues`)).rows[0];
const move = (from, to, person) => db.transaction(q => createMovementDb(q).applyMovement({ asset_id: asset,
 from_state_code: from, to_state_code: to, action_code: from === null ? 140 : 10,
 custodian_kind_code: person ? 10 : 20, custodian_person_id: person,
 custodian_location_id: person ? null : location, actor_kind_code: 10, actor_id: operator,
 origin_system_code: 10, movement_kind_code: from === null ? 30 : 10, event_at: new Date(), attribute_delta: null }));
try {
 await owner.connect();
 assert.equal((await owner.query('SELECT count(*)::int n FROM migration WHERE number BETWEEN 1 AND 49')).rows[0].n, 49, 'Real ordered M1–M49 required');
 for (const id of [employee, operator, other]) await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic',$2,'active','Bengaluru')`, [id, `${id}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)', [operator]);
 // A named sysadmin request operator (role 70, no role 10): may read every report, may not write evidence or link.
 let sysadmin = (await owner.query("SELECT person_id FROM people_employee WHERE lower(company_email)='staff2@ops.example.org'")).rows[0]?.person_id;
 if (!sysadmin) { sysadmin = `fault-sysadmin-${key}`; await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status,office_city)
  VALUES($1,$1,'Synthetic','staff2@ops.example.org','active','Bengaluru')`, [sysadmin]); }
 await owner.query("UPDATE people_employee SET status='active',date_of_exit=NULL WHERE person_id=$1", [sysadmin]);
 await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1 AND role_code=10 AND revoked_at IS NULL', [sysadmin]);
 if (!(await owner.query('SELECT 1 FROM auth_role_member WHERE person_id=$1 AND role_code=70 AND revoked_at IS NULL', [sysadmin])).rows.length)
  await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,70)', [sysadmin]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok')
  ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)', [location, `Fault ${key}`, 'Bengaluru']);
 await owner.query(`INSERT INTO asset(asset_id,serial_number,asset_class_code,person_issuable,location_bound,data_bearing,invoice_number)
 VALUES($1,$2,10,true,false,false,'redact-this')`, [asset, serial]);
 await move(null, 110, null); await move(110, 120, employee);
 const original = await counts(), command = { idempotency_key: randomUUID(), asset_id: asset, description: 'Synthetic intermittent keyboard fault' };
 let report;
 await check('outbound instrument counts and refuses every HTTP client entry point', async () => {
  await assert.rejects(fetch('https://tickets.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => https.request('https://tickets.example.invalid/'), /OutboundCallRefused/);
  assert.throws(() => http.get('http://tickets.example.invalid/'), /OutboundCallRefused/);
  assert.equal(outbound.length, 3); outbound.length = 0;
 });
 assert.equal(await repairHistory(), null, 'an asset with no repair event has no repair history');
 await check('concurrent capture has one immutable receipt, service event and audit; no custody or known issue mutation', async () => {
  const [a,b] = await Promise.all([faults.capture(command, employee), faults.capture(command, employee)]);
  assert.equal(a.report_id,b.report_id); report = a;
  const after = await counts(); assert.equal(after.reports,original.reports+1); assert.equal(after.services,original.services+1);
  assert.equal(after.audits,original.audits+1); assert.equal(after.movements,original.movements); assert.equal(after.known_issues,original.known_issues);
  assert.equal(a.asset_snapshot.serial_number,serial); assert.equal(a.asset_snapshot.ram ?? null,null); assert.equal(a.asset_snapshot.asset_id,asset); assert.equal(a.asset_snapshot.invoice_number,undefined);
  assert.equal(a.external_submission_available,false); assert.equal(a.classification_available,false);
  // C58 STOP: a fault report is not a repair. Rung 3 must still read no repair history for this holder.
  assert.equal(await repairHistory(), null);
 });
 await check('wrong holder, changed retry and inactive identity refuse without writes', async () => {
  const before = await counts();
  await assert.rejects(faults.capture({...command,idempotency_key:randomUUID()},other),/FaultAssetNotHeld/);
  await assert.rejects(faults.capture({...command,description:'Changed'},employee),/FaultIdempotencyConflict/);
  await owner.query("UPDATE people_employee SET status='exited' WHERE person_id=$1",[employee]);
  await assert.rejects(faults.capture({...command,idempotency_key:randomUUID()},employee),/FaultIdentityUnavailable/);
  await owner.query("UPDATE people_employee SET status='active' WHERE person_id=$1",[employee]);
  assert.deepEqual(await counts(),before);
 });
 await check('employee reads own history only; IT reads report and stable pagination', async () => {
  await assert.rejects(faults.read(report.report_id,other),/FaultReportUnavailable/);
  assert.equal((await faults.read(report.report_id,operator)).report_id,report.report_id);
  assert.equal((await faults.list(other)).reports.length,0);
  const second=await faults.capture({...command,idempotency_key:randomUUID()},employee);
  const longest=await faults.capture({...command,idempotency_key:randomUUID(),description:'x'.repeat(4000)},employee);
  assert.equal(longest.description.length,4000); assert.match(longest.recorded_at,/^\d{4}-\d{2}-\d{2}T.*Z$/);
  assert.deepEqual((await faults.reportableAssets(employee)).assets.map(a=>a.asset_id),[asset]);
  assert.deepEqual((await faults.reportableAssets(other)).assets,[]);
  const firstPage=await faults.list(employee,{limit:1}); assert.equal(firstPage.reports[0].report_id,longest.report_id);
  const secondPage=await faults.list(employee,{limit:1,before:firstPage.next_before}); assert.equal(secondPage.reports[0].report_id,second.report_id);
  assert.equal((await faults.list(employee,{limit:1,before:secondPage.next_before})).reports[0].report_id,report.report_id);
  assert.equal((await faults.list(operator,{limit:100})).reports.filter(r=>r.reporter_person_id===employee).length,3);
  assert.equal((await faults.list(operator,{own:true})).reports.length,0); assert.equal((await faults.list(other,{own:false})).reports.length,0);
 });
 await check('audit failure rolls back incident and local receipt atomically', async () => {
  const before=await counts();
  await owner.query(`CREATE FUNCTION itam.fault_test_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN
   IF NEW.action_code=600 THEN RAISE EXCEPTION 'SyntheticAuditFailure'; END IF; RETURN NEW; END$$;
   CREATE TRIGGER fault_test_audit_fail BEFORE INSERT ON itam.audit_event FOR EACH ROW EXECUTE FUNCTION itam.fault_test_audit_fail()`);
  try { await assert.rejects(faults.capture({...command,idempotency_key:randomUUID()},employee),/SyntheticAuditFailure/); }
  finally { await owner.query('DROP TRIGGER fault_test_audit_fail ON itam.audit_event; DROP FUNCTION itam.fault_test_audit_fail()'); }
  assert.deepEqual(await counts(),before);
 });
 const evidenceUpload = { file_name:'proof.png',content_type:'image/png',
  content_base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=',
  document_type_code:40,vendor_name:'Synthetic external support proof',invoice_number:null,invoice_date:null,vendor_gstin:null,financial:null,
  tags:[{entity_type_code:80,entity_id:report.report_id}] };
 const doc=await documents.upload({...evidenceUpload,idempotency_key:randomUUID()},operator);
 const link={idempotency_key:randomUUID(),source_system:'osticket',source_base_url:'https://tickets.example.invalid/support',ticket_no:'000045-A',evidence_document_id:doc.document_id};
 await check('only current IT links matching uploaded evidence; ticket number remains text',async()=>{
  const before=await counts();
  const [a,b]=await Promise.all([faults.linkExternal(report.report_id,link,operator),faults.linkExternal(report.report_id,link,operator)]);
  assert.equal(a.external_references.length,1); assert.deepEqual(a.external_references,b.external_references);
  assert.equal(a.external_references[0].ticket_no,'000045-A'); assert.equal(a.external_references[0].evidence_sha256,doc.blob.sha256);
  const after=await counts(); assert.equal(after.links,before.links+1); assert.equal(after.services,before.services+1); assert.equal(after.audits,before.audits+1);
  const service=(await owner.query('SELECT ticket_id,description FROM service_event WHERE event_id=$1',[report.service_event_id])).rows[0];
  assert.equal(service.ticket_id,null); assert.equal(JSON.parse(service.description).description,command.description);
  const linked=await counts();
  await assert.rejects(faults.linkExternal(report.report_id,{...link,idempotency_key:randomUUID(),ticket_no:'000046-B'},employee),/FaultOperatorRequired/);
  // One rule on both halves of the operation: the sysadmin operator reads the report, and is refused the evidence write and the link alike.
  assert.equal((await faults.read(report.report_id,sysadmin)).report_id,report.report_id);
  await assert.rejects(documents.upload({...evidenceUpload,idempotency_key:randomUUID()},sysadmin),/DocumentScopeRefused/);
  await assert.rejects(faults.linkExternal(report.report_id,{...link,idempotency_key:randomUUID(),ticket_no:'000046-B'},sysadmin),/FaultOperatorRequired/);
  await assert.rejects(faults.linkExternal(report.report_id,{...link,idempotency_key:randomUUID(),ticket_no:'000046-B',evidence_document_id:randomUUID()},operator),/FaultTicketEvidenceRequired/);
  await assert.rejects(faults.linkExternal(report.report_id,{...link,idempotency_key:randomUUID()},operator),/FaultTicketAlreadyLinked/);
  assert.deepEqual(await counts(),linked);
  assert.equal((await faults.read(report.report_id,employee)).external_references[0].ticket_no,'000045-A');
 });
 await check('fault and link events never become the repair rung 3 reads; a real repair still is', async () => {
  assert.equal(await repairHistory(), null, 'report50 and link60 events are on the asset and must not read as a repair');
  // M59 refuses a cost on a Repair received30 event: a repair cost enters only through the C67 warranty gate, whose rehearsal proves the costed read.
  await serviceEvent(30, { vendor_name: 'Synthetic repair vendor', event_at: new Date(Date.now() - 60000) });
  assert.deepEqual(await repairHistory(), { asset_id: asset, repair_cost_paise: null });
  await faults.capture({...command,idempotency_key:randomUUID(),description:'Fault filed after a repair'},employee);
  assert.deepEqual(await repairHistory(), { asset_id: asset, repair_cost_paise: null }, 'a later fault report must not mask the repair');
 });
 await check('database refuses forged link events and unbound receipt or link rows under itam_app', async () => {
  const before=await counts();
  const real=(await owner.query('SELECT l.*,e.asset_id FROM fault_ticket_link l JOIN service_event e ON e.event_id=l.service_event_id WHERE l.report_id=$1',[report.report_id])).rows[0];
  assert.ok(real, 'positive control: the legitimate link and its type-60 event committed');
  await serviceEvent(10, { description: 'Positive control: itam_app may append an ordinary service event' });
  await assert.rejects(serviceEvent(60,{ticket_id:randomUUID(),document_id:doc.document_id}),/ExternalTicketLinkProofRequired/);
  await assert.rejects(serviceEvent(60,{ticket_id:real.ticket_id,document_id:randomUUID()}),/ExternalTicketLinkProofRequired/);
  await assert.rejects(serviceEvent(60,{ticket_id:real.ticket_id,document_id:doc.document_id,actor:{actor_kind:'human',actor_id:other}}),/ExternalTicketLinkProofRequired/);
  await assert.rejects(serviceEvent(50,{ticket_id:real.ticket_id}),/LocalFaultHasNoExternalTicket/);
  const audit=report.audit_event_id, forgedLink=(eventId,sha,ticket)=>db.transaction(async q=>{
   await q.query("INSERT INTO itam.external_ticket_reference(ticket_id,source_system,source_base_url,ticket_no,recorded_at) VALUES($1,'osticket','https://forged.example.invalid',$2,clock_timestamp())",[ticket,`forged-${ticket}`]);
   await q.query(`INSERT INTO itam.fault_ticket_link(link_id,idempotency_key,report_id,ticket_id,actor_person_id,evidence_document_id,evidence_sha256,request_payload,service_event_id,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,'{}',$8,$9,clock_timestamp())`,[randomUUID(),randomUUID(),report.report_id,ticket,operator,doc.document_id,sha,eventId,audit]); });
  // A link row pointing at the report's own type-50 event; then a fully proved link event whose digest is not the blob's.
  await assert.rejects(forgedLink(report.service_event_id,doc.blob.sha256,randomUUID()),/FaultTicketLinkBindingRequired/);
  const ticket=randomUUID(), eventId=randomUUID();
  await assert.rejects(db.transaction(async q=>{
   await q.query("INSERT INTO itam.external_ticket_reference(ticket_id,source_system,source_base_url,ticket_no,recorded_at) VALUES($1,'osticket','https://forged.example.invalid',$2,clock_timestamp())",[ticket,`forged-${ticket}`]);
   await q.query(`INSERT INTO itam.fault_ticket_link(link_id,idempotency_key,report_id,ticket_id,actor_person_id,evidence_document_id,evidence_sha256,request_payload,service_event_id,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,'{}',$8,$9,clock_timestamp())`,[randomUUID(),randomUUID(),report.report_id,ticket,operator,doc.document_id,'0'.repeat(64),eventId,audit]);
   // The event proof passes (a matching link row exists); only the digest differs from the stored blob.
   await appendServiceEvent(createFinanceFactsTxAdapter(q),{event_id:eventId,asset_id:asset,actor:{actor_kind:'human',actor_id:operator},event_type_code:60,event_at:new Date(),recorded_at:new Date(),
    vendor_name:null,cost_paise:null,currency:'INR',description:'Synthetic',ticket_id:ticket,document_id:doc.document_id,corrects_event_id:null});
  }),/FaultTicketLinkBindingRequired/);
  const forgedReport=(eventId,person)=>db.transaction(q=>q.query(`INSERT INTO itam.fault_report(report_id,idempotency_key,asset_id,reporter_person_id,description,asset_snapshot,request_payload,service_event_id,audit_event_id,recorded_at)
   VALUES($1,$2,$3,$4,'Forged','{}','{}',$5,$6,clock_timestamp())`,[randomUUID(),randomUUID(),asset,person,eventId,audit]));
  // A receipt row bound to the link's type-60 event, and one bound to a real type-50 event filed by someone else.
  await assert.rejects(forgedReport(real.service_event_id,operator),/FaultReportEventBindingRequired/);
  const spare=randomUUID();
  await assert.rejects(db.transaction(async q=>{ await appendServiceEvent(createFinanceFactsTxAdapter(q),{event_id:spare,asset_id:asset,actor:{actor_kind:'human',actor_id:employee},
   event_type_code:50,event_at:new Date(),recorded_at:new Date(),vendor_name:null,cost_paise:null,currency:'INR',description:'Synthetic',ticket_id:null,document_id:null,corrects_event_id:null});
   await q.query(`INSERT INTO itam.fault_report(report_id,idempotency_key,asset_id,reporter_person_id,description,asset_snapshot,request_payload,service_event_id,audit_event_id,recorded_at)
    VALUES($1,$2,$3,$4,'Forged','{}','{}',$5,$6,clock_timestamp())`,[randomUUID(),randomUUID(),asset,other,spare,audit]); }),/FaultReportEventBindingRequired/);
  const after=await counts(); assert.deepEqual({...after,services:after.services-1},before,'only the positive-control inspection event was written');
 });
 await check('new evidence cannot reuse a retry key and wrong report evidence cannot link',async()=>{
  await assert.rejects(faults.linkExternal(report.report_id,{...link,ticket_no:'other'},operator),/FaultIdempotencyConflict/);
  const second=(await faults.list(employee,{limit:1})).reports[0]; assert.notEqual(second.report_id,report.report_id);
  await assert.rejects(faults.linkExternal(second.report_id,{...link,idempotency_key:randomUUID()},operator),/FaultTicketEvidenceRequired/);
 });
 await check('immutable receipt, link and source tables refuse UPDATE DELETE and TRUNCATE even as owner',async()=>{
  for(const table of ['fault_report','fault_ticket_link','external_ticket_reference']) {
   assert.ok((await owner.query(`SELECT count(*)::int n FROM itam.${table}`)).rows[0].n>0);
   await assert.rejects(owner.query(`UPDATE itam.${table} SET recorded_at=recorded_at`),/append.only/i);
   await assert.rejects(owner.query(`DELETE FROM itam.${table}`),/append.only/i);
   await assert.rejects(db.transaction(q=>q.query(`DELETE FROM itam.${table}`)),/permission denied/);
   await assert.rejects(owner.query(`TRUNCATE itam.${table} CASCADE`),/append.only/i);
  }
 });
 await check('stale feed refuses reads and captures without false empty response',async()=>{
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '2 days' WHERE source='hrms.employee_master'");
  await assert.rejects(faults.list(employee),/FaultIdentityUnavailable/);
  await assert.rejects(faults.capture({...command,idempotency_key:randomUUID()},employee),/FaultIdentityUnavailable/);
  await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
  assert.equal((await faults.list(employee)).reports.length,4);
 });
 assert.deepEqual(outbound, [], 'no service path may reach an HTTP client');
 console.log(JSON.stringify({checks:results.length,passed:results.length,external_calls:outbound.length,results},null,2));
} catch(error) { console.error(JSON.stringify({failed_check:current,message:String(error)}));process.exitCode=1; }
finally { await owner.end(); await pool.end(); await rm(storageRoot,{recursive:true,force:true}); }
