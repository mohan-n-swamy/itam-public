// Actual private files, composed HTTP and itam_app PostgreSQL transactions; synthetic identities and disposable local data only.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createFinanceBudgetPublication } from '../../dist/services/finance-budget-publication.js';
import { createApp } from '../../dist/http/app.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit disposable local database URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(database, /^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool=createDbHandle(url.href),actor=`finance-${randomUUID()}`,other=`finance-other-${randomUUID()}`,results=[];
let stage='setup',http;const storageRoot=await mkdtemp(join(tmpdir(),'itam-finance-proof-'));
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=','base64');
function handle(intercept){return {...pool,transaction:work=>pool.transaction(async tx=>{
 await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL lock_timeout='10s'");
 return work(intercept?{query:async(sql,values)=>{await intercept(sql,values);return tx.query(sql,values);}}:tx);
})};}
const app=handle(),finance=createFinanceBudgetPublication(app),documents=createDocumentPortal(app,{storageRoot});
const command=(operation,fields={})=>({operation,idempotency_key:randomUUID(),reason:'Synthetic Finance approval only',...fields});
async function check(name,fn){stage=name;await fn();results.push({name,result:'PASS'});}
async function counts(){return (await owner.query(`SELECT (SELECT count(*)::int FROM budget_line) lines,(SELECT count(*)::int FROM finance_budget_operation) receipts,
 (SELECT count(*)::int FROM audit_event WHERE action_code IN(540,550)) audits`)).rows[0];}
let source,doc,pub,first;const site=randomUUID(),it=`finance-it-${randomUUID()}`;
try{
 await owner.connect();
 for(const person of [actor,other]){await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status)
 VALUES($1,$1,'Synthetic finance',$2,'active')`,[person,person===actor?'staff1@ops.example.org':`${person}@example.invalid`]);await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,40)',[person]);}
 await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,'Synthetic IT',$2,'active')",[it,`${it}@example.invalid`]);
 await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,10)',[it]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[site,'Synthetic Finance site','Synthetic city']);
 process.env.ITAM_DOCUMENT_ROOT=storageRoot;
 const fixturePerson=request=>{const name=request.headers['x-finance-fixture'];const person={publisher:actor,finance:other,it}[name];if(!person)throw Error('Synthetic session absent');return person;};
 http=createApp(app,{
   resolvePerson:async()=>{throw Error('Synthetic request identity required');},resolveRequest:async request=>fixturePerson(request),
   install:server=>server.addHook('preHandler',async(request,reply)=>{
     if(!request.url.startsWith('/api/'))return;
     let personId;try{personId=fixturePerson(request);}catch{return reply.code(401).send({error:'unauthenticated'});}
     const roles=(await owner.query('SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL',[personId])).rows.map(r=>Number(r.role_code));
     if(!await authorizeRoute(app,{personId,roles},request))return reply.code(403).send({error:'forbidden'});
   }),
 });
 await check('composed application routes enforce session, current read roles and named publisher',async()=>{
   assert.equal((await http.inject('/api/finance-portal/publication')).statusCode,401);
   assert.equal((await http.inject({url:'/api/finance-portal/publication',headers:{'x-finance-fixture':'it'}})).statusCode,403);
   const read=await http.inject({url:'/api/finance-portal/publication',headers:{'x-finance-fixture':'finance'}});
   assert.equal(read.statusCode,200);assert.deepEqual(read.json().allowed_operations,[]);
   const body=command('prepare_source',{title:'Composed HTTP source'});
   assert.equal((await http.inject({method:'POST',url:'/api/finance-portal/operations',headers:{'x-finance-fixture':'finance'},payload:body})).statusCode,403);
   const created=await http.inject({method:'POST',url:'/api/finance-portal/operations',headers:{'x-finance-fixture':'publisher'},payload:body});
   assert.equal(created.statusCode,200,created.body);assert.ok(created.json().source_id);assert.equal(created.headers['cache-control'],'no-store');
   const replay=await http.inject({method:'POST',url:'/api/finance-portal/operations',headers:{'x-finance-fixture':'publisher'},payload:body});
   assert.deepEqual(replay.json(),created.json());
   assert.equal((await http.inject({method:'POST',url:'/api/finance-portal/operations',headers:{'x-finance-fixture':'publisher'},payload:{...body,actor_person_id:other}})).statusCode,400);
 });
 await check('real corporate source, private uploaded bytes and named permissions without fake entity tags',async()=>{
   await assert.rejects(()=>finance.execute(command('prepare_source',{title:'Denied'}),other),/Only active FinanceLead/);
   source=await finance.execute(command('prepare_source',{title:'Synthetic corporate Finance evidence'}),actor);
   const upload={idempotency_key:randomUUID(),file_name:'Finance approval.png',content_type:'image/png',content_base64:PNG.toString('base64'),document_type_code:40,
    vendor_name:'Synthetic Finance issuer',invoice_number:null,invoice_date:null,vendor_gstin:null,financial:null,tags:[{entity_type_code:70,entity_id:source.source_id}]};
   await assert.rejects(()=>documents.upload(upload,other),/DocumentScopeRefused/);
   doc=await documents.upload(upload,actor);assert.equal(doc.is_financial,false);assert.deepEqual((await documents.download(doc.document_id,actor)).bytes,PNG);
   await assert.rejects(()=>documents.readMetadata(doc.document_id,it),/DocumentScopeRefused/);
   assert.equal((await documents.readMetadata(doc.document_id,other)).document_id,doc.document_id);
   assert.equal(doc.tags[0].entity_type_code,70);assert.equal(doc.tags[0].entity_id,source.source_id);
   await assert.rejects(()=>documents.upload({...upload,idempotency_key:randomUUID(),tags:[{entity_type_code:70,entity_id:randomUUID()}]},actor),/DocumentEntityUnavailable/);
 });
 const publish=command('publish_categories',{source_id:source.source_id,document_id:doc.document_id,expected_publication_id:null,locations:[{location:'Synthetic Finance location',location_ids:[site]}],categories:[{category_code:7,source_account_code:'SYNTHETIC-ACCOUNT',label:'Synthetic Finance category'}]});
 await check('publication derives immutable file digest and refuses unrelated evidence or reassigned categories',async()=>{
   await assert.rejects(()=>finance.execute({...publish,source_id:randomUUID()},actor),/requires an uploaded/);
   pub=await finance.execute(publish,actor);assert.equal(pub.source_sha256,createHash('sha256').update(PNG).digest('hex'));
   assert.deepEqual(await finance.execute(publish,actor),pub);
   await assert.rejects(()=>finance.execute({...publish,idempotency_key:randomUUID(),expected_publication_id:pub.publication_id,locations:[{location:'Other',location_ids:[randomUUID()]}]},actor),/unavailable sites/);
   await assert.rejects(()=>finance.execute({...publish,idempotency_key:randomUUID(),expected_publication_id:pub.publication_id,categories:[{category_code:7,source_account_code:'DIFFERENT',label:'Changed'}]},actor),/cannot be reassigned/);
 });
 const load=command('load_budget_line',{source_id:source.source_id,document_id:doc.document_id,publication_id:pub.publication_id,expected_budget_line_id:null,
  fy:2026,quarter:2,category_code:7,location:'Synthetic Finance location',budget_paise:'9007199254740993',currency:'INR'});
 await check('atomic load stores actual non-UUID actor and exact integer paise, receipt and audit',async()=>{
   first=await finance.execute(load,actor);
   const line=(await owner.query('SELECT * FROM budget_line WHERE budget_line_id=$1',[first.budget_line_id])).rows[0];
   assert.equal(line.loaded_by_actor_id,actor);assert.equal(line.budget_paise,'9007199254740993');assert.equal(line.valid_to,null);
   assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1',[first.audit_event_id])).rows[0].actor_person_id,actor);
   assert.equal((await finance.read(actor,{budget_line_id:first.budget_line_id})).budget_evidence.category_document_id,doc.document_id);
 });
 await check('new deliberate A-B-A revisions supersede once; original attempt replays original receipt',async()=>{
   const b=await finance.execute({...load,idempotency_key:randomUUID(),expected_budget_line_id:first.budget_line_id,budget_paise:'10000'},actor);
   const a=await finance.execute({...load,idempotency_key:randomUUID(),expected_budget_line_id:b.budget_line_id},actor);
   assert.notEqual(a.budget_line_id,first.budget_line_id);const before=await counts();assert.deepEqual(await finance.execute(load,actor),first);assert.deepEqual(await counts(),before);
   await assert.rejects(()=>finance.execute({...load,reason:'Different'},actor),/idempotency conflict/);
   await assert.rejects(()=>finance.execute({...load,idempotency_key:randomUUID()},actor),/Budget line changed/);
 });
 await check('concurrent identical attempts return one receipt and supersede once',async()=>{
   const current=(await owner.query('SELECT budget_line_id FROM budget_line WHERE fy=2026 AND category_code=7 AND valid_to IS NULL')).rows[0].budget_line_id;
   const input={...load,idempotency_key:randomUUID(),expected_budget_line_id:current,budget_paise:'20000'},before=await counts();
   const [a,b]=await Promise.all([finance.execute(input,actor),finance.execute(input,actor)]);assert.deepEqual(a,b);const after=await counts();
   assert.equal(after.lines,before.lines+1);assert.equal(after.receipts,before.receipts+1);assert.equal(after.audits,before.audits+1);
 });
 await check('competing revisions have one winner and current-role check occurs after an actual lock wait',async()=>{
   const current=(await owner.query('SELECT budget_line_id FROM budget_line WHERE fy=2026 AND category_code=7 AND valid_to IS NULL')).rows[0].budget_line_id;
   const a={...load,idempotency_key:randomUUID(),expected_budget_line_id:current,budget_paise:'31000'};
   const b={...a,idempotency_key:randomUUID(),budget_paise:'32000'},before=await counts();
   const result=await Promise.allSettled([finance.execute(a,actor),finance.execute(b,actor)]);
   assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.match(result.find(r=>r.status==='rejected').reason.message,/Budget line changed/);
   assert.equal((await counts()).lines,before.lines+1);
   const blocked=command('prepare_source',{title:'Must refuse after role changes'});
   await owner.query('BEGIN');await owner.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`finance-budget-operation:${blocked.idempotency_key}`]);
   const pending=finance.execute(blocked,actor).then(value=>({value}),error=>({error}));
   let waiting=false;
   try{
     for(let n=0;n<100;n++){
       if((await owner.query("SELECT count(*)::int n FROM pg_stat_activity WHERE datname=current_database() AND wait_event='advisory'")).rows[0].n>0){waiting=true;break;}
       await new Promise(r=>setTimeout(r,10));
     }
     assert.equal(waiting,true);await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1',[actor]);
   }finally{await owner.query('COMMIT');}
   const refused=await pending;assert.match(refused.error?.message??'',/Only active FinanceLead/);
   await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1',[actor]);
   assert.equal((await owner.query('SELECT count(*)::int n FROM finance_budget_operation WHERE operation_id=$1',[blocked.idempotency_key])).rows[0].n,0);
 });
 await check('audit failure rolls supersession, insertion and receipt back together',async()=>{
   const current=(await owner.query('SELECT budget_line_id FROM budget_line WHERE fy=2026 AND category_code=7 AND valid_to IS NULL')).rows[0].budget_line_id;
   const broken=createFinanceBudgetPublication(handle(async sql=>{if(/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql))throw Error('Synthetic audit failure');})),before=await counts();
   await assert.rejects(()=>broken.execute({...load,idempotency_key:randomUUID(),expected_budget_line_id:current},actor),/Synthetic audit failure/);
   assert.deepEqual(await counts(),before);assert.equal((await owner.query('SELECT valid_to FROM budget_line WHERE budget_line_id=$1',[current])).rows[0].valid_to,null);
 });
 await check('explicit zero budget is stored; unpublished or changed location scopes refuse',async()=>{
   const zero=await finance.execute({...load,idempotency_key:randomUUID(),fy:2027,budget_paise:'0'},actor);
   assert.equal((await owner.query('SELECT budget_paise FROM budget_line WHERE budget_line_id=$1',[zero.budget_line_id])).rows[0].budget_paise,'0');
   await assert.rejects(()=>finance.execute({...load,idempotency_key:randomUUID(),location:'Invented site'},actor),/absent from/);
   const otherSite=randomUUID();await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[otherSite,'Another synthetic site','Synthetic city']);
   await assert.rejects(()=>finance.execute({...publish,idempotency_key:randomUUID(),expected_publication_id:pub.publication_id,locations:[{location:'Synthetic Finance location',location_ids:[otherSite]}]},actor),/cannot be reassigned/);
   const evidence=(await owner.query('SELECT delta FROM audit_event WHERE event_id=$1',[zero.audit_event_id])).rows[0].delta;
   assert.equal(evidence.after.command.budget_paise,'0');assert.equal(evidence.after.command.fy,2027);
 });
 await check('published head, category, role and feed are revalidated while immutable evidence cannot change',async()=>{
   await assert.rejects(()=>finance.execute({...load,idempotency_key:randomUUID(),category_code:99},actor),/absent from/);
   const newer=await finance.execute({...publish,idempotency_key:randomUUID(),expected_publication_id:pub.publication_id},actor);
   await assert.rejects(()=>finance.execute({...load,idempotency_key:randomUUID()},actor),/publication changed/);
   assert.deepEqual(await finance.execute(publish,actor),pub);
   await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1',[actor]);await assert.rejects(()=>finance.execute(load,actor),/Only active FinanceLead/);
   await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1',[actor]);
   await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");await assert.rejects(()=>finance.read(actor),/Finance read access/);
   await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");
   for(const table of ['finance_source','finance_source_publication','finance_budget_operation'])await assert.rejects(()=>app.transaction(tx=>tx.query(`DELETE FROM itam.${table}`)),/permission denied|append-only/);
   assert.equal((await finance.read(actor)).publication.publication_id,newer.publication_id);
   assert.deepEqual((await finance.read(other)).allowed_operations,[]);
 });
 console.log(JSON.stringify({result:'PASS',database,checks:results.length,results},null,2));
}catch(error){console.error(JSON.stringify({result:'FAIL',stage,error:error.message,stack:error.stack},null,2));process.exitCode=1;}
finally{await http?.close();await pool.end();await owner.end();}
