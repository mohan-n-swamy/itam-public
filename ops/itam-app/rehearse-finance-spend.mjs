// Actual private files, composed HTTP and itam_app PostgreSQL transactions; synthetic identities, invoices and orders in a disposable local database only.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createFinanceBudgetPublication } from '../../dist/services/finance-budget-publication.js';
import { createFinanceSpendPublication } from '../../dist/services/finance-spend-publication.js';
import { createApp } from '../../dist/http/app.js';
import { createBudgetAdapter } from '../../dist/db/adapters/money-adapters.js';
import { getBudgetPosition } from '../../dist/services/budget.js';
import { authorizeRoute } from '../../dist/services/access-policy.js';

const { values } = parseArgs({ options: { 'database-url': { type: 'string' } } });
assert.ok(values['database-url'], 'Explicit disposable local database URL required');
const url = new URL(values['database-url']), database = decodeURIComponent(url.pathname.slice(1));
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.match(database, /^itam_rehearsal_finance_spend[a-z0-9_]*$/);
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key => key === 'host'));
if (url.searchParams.has('host')) assert.ok(isAbsolute(url.searchParams.get('host')));
const owner = new pg.Client({ connectionString: url.href, options: '-c search_path=itam' });
const pool=createDbHandle(url.href),actor=`finance-${randomUUID()}`,other=`finance-other-${randomUUID()}`,it=`finance-it-${randomUUID()}`,results=[];
let stage='setup',http;const storageRoot=await mkdtemp(join(tmpdir(),'itam-finance-spend-proof-'));
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=','base64');
function handle(intercept){return {...pool,transaction:work=>pool.transaction(async tx=>{
 await tx.query("SET LOCAL ROLE itam_app; SET LOCAL search_path=itam; SET LOCAL lock_timeout='10s'");
 return work(intercept?{query:async(sql,values)=>{await intercept(sql,values);return tx.query(sql,values);}}:tx);
})};}
const app=handle(),budget=createFinanceBudgetPublication(app),spend=createFinanceSpendPublication(app),documents=createDocumentPortal(app,{storageRoot}),portal=createProcurementPortal(app);
async function check(name,fn){stage=name;await fn();results.push({name,result:'PASS'});}
async function counts(){return (await owner.query(`SELECT (SELECT count(*)::int FROM finance_spend_manifest) manifests,(SELECT count(*)::int FROM finance_spend_attribution) attributions,
 (SELECT count(*)::int FROM finance_invoice_settlement) settlements,(SELECT count(*)::int FROM audit_event WHERE action_code=620) audits`)).rows[0];}
const site=randomUUID(),otherSite=randomUUID(),vendorOwner=`finance-vendor-${randomUUID()}`,LOCATION='Synthetic Finance location';
const upload=(type,tag,by,extra={})=>documents.upload({idempotency_key:randomUUID(),file_name:`synthetic-${randomUUID()}.png`,content_type:'image/png',content_base64:PNG.toString('base64'),document_type_code:type,
 vendor_name:'Synthetic supplier',invoice_number:null,invoice_date:null,vendor_gstin:null,financial:null,tags:[tag],...extra},by);
const money=(total,fx={})=>({total_paise:total,currency:'INR',taxable_value_paise:null,cgst_paise:null,sgst_paise:null,igst_paise:null,other_tax_paise:null,fx_rate:null,fx_date:null,...fx});
// Synthetic invoice: real private bytes through the document service, never a receipt presumed to be an invoice.
const invoice=async(number,date,total,extra={})=>(await upload(10,{entity_type_code:20,entity_id:site},other,{invoice_number:number,invoice_date:date,vendor_gstin:'29SYNTHETIC0000',financial:money(total),...extra})).document_id;
const command=(operation,rest)=>({operation,idempotency_key:randomUUID(),...rest}),approvals=new Map();
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
// Orders pass through the owning procurement commands, so approval carries its real provisional-unit and evidence guards.
async function order(lines,{location=site,approved=true}={}){
 const o=await portal.execute(command('order_create',{reference:`PO-${randomUUID()}`,vendor_id:vendorId,document_id:quote,demand_reason:'Synthetic demand',location_id:location,ordered_on:today,currency:'INR',
  lines:lines.map(([quantity,unit_price_paise])=>({request_id:null,sku_code:1,asset_class_code:10,quantity,unit_price_paise,ownership_mode_code:10,contract_period_id:null,return_by:null}))}),it);
 approvals.set(o.order_id,(await upload(40,{entity_type_code:60,entity_id:o.order_id},other)).document_id);
 if(approved)await portal.execute(command('order_approve',{order_id:o.order_id,evidence_document_id:approvals.get(o.order_id)}),other);
 return o.order_id;
}
const cancel=id=>portal.execute(command('order_cancel',{order_id:id,evidence_document_id:approvals.get(id),reason:'Synthetic cancellation'}),other);
let source,doc,pub,first,vendorId,quote;
const manifest=(fields={})=>({idempotency_key:randomUUID(),reason:'Synthetic Finance spend approval only',source_id:source.source_id,document_id:doc.document_id,publication_id:pub.publication_id,
 expected_manifest_id:null,external_manifest_reference:'Synthetic ledger extract',completeness_statement:'Synthetic statement: covers the synthetic fixture only',invoices:[],commitments:[],settlements:[],exclusions:[],...fields});
const inv=(id,extra={})=>({external_record_id:`EXT-${id}`,invoice_document_id:id,category_code:7,location:LOCATION,...extra});
const com=(id,extra={})=>({external_record_id:`EXT-${id}`,order_id:id,category_code:7,location:LOCATION,fy:2026,quarter:3,...extra});
const head=async()=>(await owner.query('SELECT manifest_id,exclusions FROM finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1')).rows[0];
try{
 await owner.connect();
 for(const person of [actor,other])await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status)
  VALUES($1,$1,'Synthetic finance',$2,'active')`,[person,person===actor?'staff1@ops.example.org':`${person}@example.invalid`]);
 for(const person of [it,vendorOwner])await owner.query("INSERT INTO people_employee(person_id,hrms_employee_id,first_name,company_email,status) VALUES($1,$1,'Synthetic operator',$2,'active')",[person,`${person}@example.invalid`]);
 for(const [person,role] of [[actor,40],[other,40],[it,10],[vendorOwner,90]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[person,role]);
 await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=EXCLUDED.last_synced_at,status='ok'`);
 for(const [id,name] of [[site,'Synthetic Finance site'],[otherSite,'Synthetic unmapped site']])await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[id,name,'Synthetic city']);
 await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic spend test SKU',false) ON CONFLICT(sku_code) DO NOTHING`);
 process.env.ITAM_DOCUMENT_ROOT=storageRoot;
 const created=await portal.execute(command('vendor_create',{legal_name:'Synthetic supplier',trading_name:null,category:'Hardware',contact:'Synthetic',escalation_contact:'Synthetic',payment_terms:'Synthetic',service_terms:'Synthetic',warranty_counterparty:false,owner_person_id:vendorOwner,reason:'Synthetic onboarding'}),it);
 vendorId=created.vendor_id;await portal.execute(command('vendor_transition',{vendor_id:vendorId,expected_event_id:created.event_id,state_code:1020,reason:'Synthetic verification'}),vendorOwner);
 quote=(await upload(20,{entity_type_code:40,entity_id:vendorId},other,{financial:money('1')})).document_id;
 const mapping={reason:'Synthetic Finance approval only',locations:[{location:LOCATION,location_ids:[site]}],categories:[{category_code:7,source_account_code:'SYNTHETIC-ACCOUNT',label:'Synthetic Finance category'}]};
 source=await budget.execute({operation:'prepare_source',idempotency_key:randomUUID(),reason:mapping.reason,title:'Synthetic Finance spend evidence'},actor);
 doc=await upload(40,{entity_type_code:70,entity_id:source.source_id},actor);
 pub=await budget.execute({operation:'publish_categories',idempotency_key:randomUUID(),source_id:source.source_id,document_id:doc.document_id,expected_publication_id:null,...mapping},actor);
 const fixturePerson=request=>{const person={publisher:actor,finance:other,it}[request.headers['x-finance-fixture']];if(!person)throw Error('Synthetic session absent');return person;};
 http=createApp(app,{
   resolvePerson:async()=>{throw Error('Synthetic request identity required');},resolveRequest:async request=>fixturePerson(request),
   install:server=>server.addHook('preHandler',async(request,reply)=>{
     if(!request.url.startsWith('/api/'))return;
     let personId;try{personId=fixturePerson(request);}catch{return reply.code(401).send({error:'unauthenticated'});}
     const roles=(await owner.query('SELECT role_code FROM auth_role_member WHERE person_id=$1 AND revoked_at IS NULL',[personId])).rows.map(r=>Number(r.role_code));
     if(!await authorizeRoute(app,{personId,roles},request))return reply.code(403).send({error:'forbidden'});
   }),
 });
 const get=as=>http.inject({url:'/api/finance-portal/spend',headers:as?{'x-finance-fixture':as}:{}}),post=(as,payload)=>http.inject({method:'POST',url:'/api/finance-portal/spend-manifests',headers:{'x-finance-fixture':as},payload});
 await check('unpublished spend is an explicit gap, never zero; composed routes enforce session, role and named publisher',async()=>{
   assert.equal((await get()).statusCode,401);assert.equal((await get('it')).statusCode,403);
   const read=await get('finance');assert.equal(read.statusCode,200,read.body);assert.equal(read.headers['cache-control'],'no-store');
   assert.equal(read.json().manifest,null);assert.equal(read.json().rollup,null);assert.match(read.json().refusal,/^NEEDS_LIVE_WIRE/);assert.deepEqual(read.json().allowed_operations,[]);
   assert.deepEqual((await get('publisher')).json().allowed_operations,['publish_spend_manifest']);
   assert.equal((await post('it',manifest())).statusCode,403);assert.equal((await post('finance',manifest())).statusCode,403);
   assert.equal((await post('publisher',{...manifest(),actor_person_id:other})).statusCode,400);
   assert.equal((await post('publisher',manifest({invoices:[{...inv(randomUUID()),amount_paise:'1'}]}))).statusCode,400);
   assert.deepEqual(await counts(),{manifests:0,attributions:0,settlements:0,audits:0});
 });
 await check('explicit empty manifest publishes a sourced zero with private evidence, exact replay and payload conflict',async()=>{
   await assert.rejects(()=>spend.publish(manifest(),other),/Only active FinanceLead/);
   await assert.rejects(()=>spend.publish(manifest({source_id:randomUUID()}),actor),/requires an uploaded nonfinancial Approval/);
   const input=manifest(),created=await post('publisher',input);assert.equal(created.statusCode,200,created.body);first=created.json();
   assert.equal(first.source_sha256,createHash('sha256').update(PNG).digest('hex'));assert.equal(first.actual_paise,'0');assert.equal(first.committed_paise,'0');assert.equal(first.previous_manifest_id,null);
   assert.deepEqual((await documents.download(doc.document_id,actor)).bytes,PNG);
   const before=await counts();assert.deepEqual((await post('publisher',input)).json(),first);assert.deepEqual(await counts(),before);
   await assert.rejects(()=>spend.publish({...input,reason:'Different'},actor),/idempotency conflict/);
   assert.equal((await owner.query('SELECT actor_person_id FROM audit_event WHERE event_id=$1',[first.audit_event_id])).rows[0].actor_person_id,actor);
   const read=(await get('finance')).json();assert.equal(read.refusal,null);assert.deepEqual(read.rollup,[]);assert.equal(read.manifest.manifest_id,first.manifest_id);
   assert.match(read.manifest.recorded_at,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);assert.equal(read.manifest.recorded_at,first.recorded_at);
 });
 let invoiceA,invoiceB,duplicate,orderOpen,orderSettled,second,legacy;
 await check('a new recorded source refuses the current read; stale head and incomplete coverage refuse publication',async()=>{
   invoiceA=await invoice('SYN-001','2026-04-01','9007199254740993');
   const read=(await get('finance')).json();assert.equal(read.rollup,null);assert.match(read.refusal,/changed after this manifest/);assert.equal(read.sources.invoices.length,1);
   assert.equal((await get('publisher')).json().sources.invoices[0].total_paise,'9007199254740993');
   await assert.rejects(()=>spend.publish(manifest({invoices:[inv(invoiceA)]}),actor),/manifest changed; reload/);
   invoiceB=await invoice('SYN-002','2027-03-31','250000');orderOpen=await order([[2,'4500000'],[1,'1000000']]);orderSettled=await order([[1,'250000']]);
   const next={expected_manifest_id:first.manifest_id};
   await assert.rejects(()=>spend.publish(manifest({...next,invoices:[inv(invoiceA)]}),actor),/leaves 3 recorded source\(s\) unaccounted/);
   await assert.rejects(()=>spend.publish(manifest({...next,invoices:[inv(invoiceA),inv(invoiceB)],commitments:[com(orderOpen)]}),actor),/leaves 1 recorded source\(s\) unaccounted for: order/);
 });
 const complete=()=>manifest({expected_manifest_id:first.manifest_id,invoices:[inv(invoiceA),inv(invoiceB)],commitments:[com(orderOpen)],settlements:[{invoice_document_id:invoiceB,order_id:orderSettled}]});
 await check('source scope, canonical invoice identity and whole-order settlement refuse before any write',async()=>{
   const before=await counts(),good=complete(),skip=id=>({invoice_document_id:id,order_id:null,reason:'Synthetic exclusion'});
   await assert.rejects(()=>spend.publish({...good,invoices:[inv(invoiceA,{category_code:99}),inv(invoiceB)]},actor),/Category 99 is absent/);
   await assert.rejects(()=>spend.publish({...good,commitments:[com(orderOpen,{location:'Invented site'})]},actor),/Location Invented site is absent/);
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(randomUUID())]},actor),/is not an uploaded Invoice document/);
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(doc.document_id)]},actor),/is not an uploaded Invoice document/);
   await assert.rejects(()=>spend.publish({...good,settlements:[{invoice_document_id:invoiceA,order_id:orderSettled}]},actor),/does not settle order .* exactly; partial settlement/);
   const draft=await order([[1,'100']],{approved:false});
   await assert.rejects(()=>spend.publish({...good,commitments:[com(orderOpen),com(draft)]},actor),/not an approved, uncancelled procurement order/);
   const elsewhere=await order([[1,'700']],{location:otherSite});
   await assert.rejects(()=>spend.publish({...good,commitments:[com(orderOpen),com(elsewhere)]},actor),/outside the attributed Finance location/);
   await cancel(elsewhere);
   duplicate=await invoice('syn-001','2026-04-02','9007199254740993');
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(duplicate)]},actor),/recorded more than once; exclude the duplicate/);
   // The same invoice uploaded once with and once without its GSTIN is still one invoice.
   const unregistered=await invoice('SYN-001','2026-04-03','1',{vendor_gstin:null});
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(unregistered)]},actor),/recorded more than once; exclude the duplicate/);
   // A recorded typo date is refused by name, never by the period CHECK as a server error.
   const misdated=await invoice('SYN-OLD','1999-03-31','100');
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(misdated)]},actor),/outside the supported Finance years; exclude it/);
   const typo=await post('publisher',{...good,idempotency_key:randomUUID(),invoices:[...good.invoices,inv(misdated)]});assert.equal(typo.statusCode,422,typo.body);
   const malformed=await post('publisher',{...good,idempotency_key:randomUUID(),reason:'Synthetic \ud800 surrogate'});assert.equal(malformed.statusCode,400,malformed.body);
   const known=[skip(duplicate),skip(unregistered),skip(misdated)];
   const foreign=await invoice('SYN-USD','2026-05-01','100',{financial:money('100',{currency:'USD',fx_rate:'83.5',fx_date:'2026-05-01'})}),noDate=await invoice('SYN-NODATE',null,'100');
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(foreign)],exclusions:[...known,skip(noDate)]},actor),/not a plain INR invoice; FX/);
   await assert.rejects(()=>spend.publish({...good,invoices:[...good.invoices,inv(noDate)],exclusions:[...known,skip(foreign)]},actor),/no recorded invoice number and date/);
   await assert.rejects(()=>spend.publish({...good,exclusions:[...known,skip(foreign),skip(noDate),{invoice_document_id:null,order_id:randomUUID(),reason:'Synthetic'}]},actor),/is not a recorded source/);
   assert.deepEqual(await counts(),before);
   second=await spend.publish({...good,completeness_statement:'Synthetic statement: covers the synthetic fixture only\nSecond synthetic line',exclusions:[...known,skip(foreign),skip(noDate)]},actor);
 });
 await check('one shared snapshot: invoice date fixes India FY, exact paise survive, settled order is never committed',async()=>{
   assert.equal(second.actual_paise,'9007199254990993');assert.equal(second.committed_paise,'10000000');assert.equal(second.previous_manifest_id,first.manifest_id);assert.equal(second.exclusion_count,5);
   const read=(await get('finance')).json();assert.equal(read.refusal,null);
   assert.deepEqual(read.rollup,[{fy:2026,quarter:1,category_code:7,location:LOCATION,currency:'INR',actual_paise:'9007199254740993',committed_paise:'0',invoice_count:1,order_count:0},
    {fy:2026,quarter:3,category_code:7,location:LOCATION,currency:'INR',actual_paise:'0',committed_paise:'10000000',invoice_count:0,order_count:1},
    {fy:2026,quarter:4,category_code:7,location:LOCATION,currency:'INR',actual_paise:'250000',committed_paise:'0',invoice_count:1,order_count:0}]);
   assert.equal((await owner.query('SELECT count(*)::int n FROM finance_spend_attribution WHERE manifest_id=$1 AND order_id=$2',[second.manifest_id,orderSettled])).rows[0].n,0);
   assert.equal((await owner.query('SELECT count(*)::int n FROM finance_invoice_settlement WHERE manifest_id=$1 AND order_id=$2',[second.manifest_id,orderSettled])).rows[0].n,1);
   const evidence=(await owner.query('SELECT delta FROM audit_event WHERE event_id=$1',[second.audit_event_id])).rows[0].delta;
   assert.equal((await owner.query('SELECT completeness_statement FROM finance_spend_manifest WHERE manifest_id=$1',[second.manifest_id])).rows[0].completeness_statement.split('\n').length,2);
   assert.equal(evidence.after.command.invoices.length,2);assert.equal(evidence.after.source_digest,second.source_digest);
 });
 // slice finance-spend-budget-wire: the budget reader serves exactly the published attribution; the budget amount is synthetic.
 const position=(quarter)=>getBudgetPosition(createBudgetAdapter(app),2026,quarter,7,LOCATION);
 await check('budget position reads the published manifest: exact actual, approved-uninvoiced committed, settled order never committed',async()=>{
   for(const quarter of [1,3,4])await budget.execute({operation:'load_budget_line',idempotency_key:randomUUID(),reason:'Synthetic Finance approval only',source_id:source.source_id,document_id:doc.document_id,
     publication_id:pub.publication_id,expected_budget_line_id:null,fy:2026,quarter,category_code:7,location:LOCATION,budget_paise:'40000000',currency:'INR'},actor);
   const q1=await position(1),q3=await position(3),q4=await position(4);
   assert.deepEqual([q1.actual_paise,q1.committed_paise,q1.projected_overrun_paise],[9007199254740993n,0n,9007199214740993n]);
   assert.deepEqual([q3.actual_paise,q3.committed_paise,q3.burn_percent,q3.remaining_paise,q3.projected_overrun_paise],[0n,10000000n,25,30000000n,null]);
   assert.deepEqual([q4.actual_paise,q4.committed_paise],[250000n,0n]); // the settled order's 250000 is actual once, never also committed
 });
 await check('aggregate readers see the rollup without Finance working rows',async()=>{
   assert.ok((await spend.read(other)).sources);
   await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1',[it]);await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,60)',[it]);
   const read=await get('it');assert.equal(read.statusCode,200,read.body);assert.equal(read.json().sources,null);assert.equal(read.json().source_digest,null);assert.equal(read.json().rollup.length,3);
 });
 await check('concurrent identical attempts record once; competing publications have one winner',async()=>{
   const body={...complete(),expected_manifest_id:second.manifest_id,exclusions:(await head()).exclusions};
   const before=await counts(),[a,b]=await Promise.all([spend.publish(body,actor),spend.publish(body,actor)]);assert.deepEqual(a,b);
   const after=await counts();assert.equal(after.manifests,before.manifests+1);assert.equal(after.audits,before.audits+1);assert.equal(after.attributions,before.attributions+3);assert.equal(after.settlements,before.settlements+1);
   const next={...body,expected_manifest_id:a.manifest_id},race=await Promise.allSettled([spend.publish({...next,idempotency_key:randomUUID()},actor),spend.publish({...next,idempotency_key:randomUUID(),reason:'Competing synthetic publication'},actor)]);
   assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.match(race.find(r=>r.status==='rejected').reason.message,/manifest changed; reload/);
   assert.equal((await counts()).manifests,after.manifests+1);
 });
 const current=async()=>{const m=await head();return {...complete(),expected_manifest_id:m.manifest_id,exclusions:m.exclusions};};
 await check('audit or late write failure rolls everything back; current authority is rechecked after an actual lock wait',async()=>{
   const before=await counts(),body=await current();
   const sourceReads=[],broken=createFinanceSpendPublication(handle(async sql=>{if(/FROM itam\.(document d|procurement_order o)\b/.test(sql))sourceReads.push(sql);
     if(/INSERT INTO\s+(?:itam\.)?audit_event/i.test(sql))throw Error('Synthetic audit failure');}));
   await assert.rejects(()=>broken.publish(body,actor),/Synthetic audit failure/);assert.deepEqual(await counts(),before);
   // Invoices and orders are fingerprinted from one statement, so one READ COMMITTED snapshot.
   assert.equal(sourceReads.length,1);assert.match(sourceReads[0],/FROM itam\.document d\b[\s\S]*FROM itam\.procurement_order o\b/);
   const late=createFinanceSpendPublication(handle(async sql=>{if(/INSERT INTO itam\.finance_invoice_settlement/.test(sql))throw Error('Synthetic settlement failure');}));
   await assert.rejects(()=>late.publish(body,actor),/Synthetic settlement failure/);assert.deepEqual(await counts(),before);
   await owner.query('BEGIN');await owner.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['finance-spend-manifest']);
   const pending=spend.publish(body,actor).then(value=>({value}),error=>({error}));let waiting=false;
   try{
     for(let n=0;n<100;n++){
       if((await owner.query("SELECT count(*)::int n FROM pg_stat_activity WHERE datname=current_database() AND wait_event='advisory'")).rows[0].n>0){waiting=true;break;}
       await new Promise(r=>setTimeout(r,10));
     }
     assert.equal(waiting,true);await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1',[actor]);
   }finally{await owner.query('COMMIT');}
   assert.match((await pending).error?.message??'',/Only active FinanceLead/);assert.deepEqual(await counts(),before);
   await owner.query('UPDATE auth_role_member SET revoked_at=NULL WHERE person_id=$1',[actor]);
   assert.equal((await spend.publish(body,actor)).previous_manifest_id,body.expected_manifest_id);
 });
 await check('cancelled order, republished mapping and stale people feed each refuse; republishing restores the read',async()=>{
   assert.equal((await spend.read(other)).refusal,null);
   await cancel(orderOpen);
   assert.match((await spend.read(other)).refusal,/Recorded invoices or approved orders changed/);
   await assert.rejects(()=>position(3),/NEEDS_LIVE_WIRE: Recorded invoices or approved orders changed/); // the budget reader refuses with the manifest, never a zero
   await assert.rejects(async()=>spend.publish(await current(),actor),/not an approved, uncancelled procurement order/);
   const restored=await spend.publish({...(await current()),commitments:[]},actor);assert.equal(restored.committed_paise,'0');assert.equal((await spend.read(other)).refusal,null);
   assert.equal((await position(3)).committed_paise,0n);
   const newer=await budget.execute({operation:'publish_categories',idempotency_key:randomUUID(),source_id:source.source_id,document_id:doc.document_id,expected_publication_id:pub.publication_id,...mapping},actor);
   const stale=await spend.read(other);assert.equal(stale.rollup,null);assert.match(stale.refusal,/category and location publication changed/);
   await assert.rejects(async()=>spend.publish({...(await current()),commitments:[]},actor),/Finance publication changed or unavailable/);
   assert.equal((await spend.publish({...(await current()),commitments:[],publication_id:newer.publication_id},actor)).publication_id,newer.publication_id);assert.equal((await spend.read(other)).refusal,null);
   await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
   await assert.rejects(()=>spend.read(actor),/Finance spend read access unavailable/);
   await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");assert.equal((await spend.read(actor)).refusal,null);
 });
 await check('an invoice record without a stored file is a recorded source: unaccounted refuses, attribution refuses, exclusion publishes',async()=>{
   const publicationId=(await spend.read(actor)).publication.publication_id,body=async()=>({...(await current()),commitments:[],publication_id:publicationId});
   assert.equal((await spend.read(other)).refusal,null);legacy=randomUUID();
   await owner.query(`WITH d AS (INSERT INTO document(document_id,document_type_code,invoice_number,invoice_date,vendor_name,total_paise,currency,uploaded_by_person_id,recorded_at)
     VALUES($1,10,'SYN-LEGACY','2026-06-01','Synthetic legacy supplier',500,'INR',$2,clock_timestamp()) RETURNING document_id,recorded_at)
    INSERT INTO document_tag(document_id,entity_type_code,entity_id,tag_role_code,recorded_at) SELECT document_id,20,$3,10,recorded_at FROM d`,[legacy,other,site]);
   const read=await spend.read(other);assert.match(read.refusal,/Recorded invoices or approved orders changed/);assert.equal(read.sources.invoices.find(v=>v.document_id===legacy).sha256,null);
   const before=await counts(),draft=await body();
   await assert.rejects(()=>spend.publish(draft,actor),/leaves 1 recorded source\(s\) unaccounted for: invoice/);
   await assert.rejects(()=>spend.publish({...draft,invoices:[...draft.invoices,inv(legacy)]},actor),/has no stored file; exclude it with a reason/);
   assert.deepEqual(await counts(),before);
   const published=await spend.publish({...draft,exclusions:[...draft.exclusions,{invoice_document_id:legacy,order_id:null,reason:'Synthetic record without a stored file'}]},actor);
   assert.equal(published.exclusion_count,draft.exclusions.length+1);assert.equal((await spend.read(other)).refusal,null);
 });
 await check('published evidence is sealed: no later row, edit or deletion, under the application role or the owner',async()=>{
   const m=(await head()).manifest_id,before=await counts();
   const late=`INSERT INTO itam.finance_spend_attribution(manifest_id,external_record_id,order_id,category_code,location,fy,quarter,amount_paise,currency) VALUES($1,$2,$3,7,$4,2026,1,1,'INR')`;
   await assert.rejects(()=>app.transaction(tx=>tx.query(late,[m,`LATE-${randomUUID()}`,orderSettled,LOCATION])),/FinanceSpendManifestSealed/);
   await assert.rejects(()=>owner.query(late,[m,`LATE-${randomUUID()}`,orderSettled,LOCATION]),/FinanceSpendManifestSealed/);
   // Inside a recording transaction the guard still refuses one order both committed and settled, in either order of arrival.
   const synthetic=`INSERT INTO itam.finance_spend_manifest(manifest_id,idempotency_key,previous_manifest_id,publication_id,source_id,document_id,source_sha256,source_digest,external_manifest_reference,
     completeness_statement,exclusions,actor_person_id,recorded_at,audit_event_id,request_payload,receipt) SELECT $1::uuid,$2::uuid,manifest_id,publication_id,source_id,document_id,source_sha256,source_digest,
     external_manifest_reference,completeness_statement,'[]'::jsonb,actor_person_id,recorded_at,audit_event_id,'{}'::jsonb,'{}'::jsonb FROM itam.finance_spend_manifest ORDER BY manifest_number DESC LIMIT 1`;
   const attribute=(tx,id,column,value)=>tx.query(`INSERT INTO itam.finance_spend_attribution(manifest_id,external_record_id,${column},category_code,location,fy,quarter,amount_paise,currency)
     VALUES($1,$2,$3,7,$4,2026,1,1,'INR')`,[id,`PROBE-${randomUUID()}`,value,LOCATION]);
   const settle=(tx,id)=>tx.query('INSERT INTO itam.finance_invoice_settlement(manifest_id,invoice_document_id,order_id) VALUES($1,$2,$3)',[id,invoiceA,orderSettled]);
   const probe=steps=>app.transaction(async tx=>{const id=randomUUID();await tx.query(synthetic,[id,randomUUID()]);await attribute(tx,id,'invoice_document_id',invoiceA);
     for(const step of steps)await step(tx,id);throw Error('Synthetic probe rollback');});
   const commit=(tx,id)=>attribute(tx,id,'order_id',orderSettled);
   await assert.rejects(()=>probe([settle,(tx,id)=>attribute(tx,id,'order_id',orderOpen)]),/Synthetic probe rollback/);
   await assert.rejects(()=>probe([commit]),/Synthetic probe rollback/);
   await assert.rejects(()=>probe([commit,settle]),/FinanceSpendOrderCountedTwice/);
   await assert.rejects(()=>probe([settle,commit]),/FinanceSpendOrderCountedTwice/);
   for(const table of ['finance_spend_manifest','finance_spend_attribution','finance_invoice_settlement']){
     await assert.rejects(()=>app.transaction(tx=>tx.query(`DELETE FROM itam.${table}`)),/permission denied/);
     await assert.rejects(()=>app.transaction(tx=>tx.query(`UPDATE itam.${table} SET manifest_id=manifest_id`)),/permission denied/);
     await assert.rejects(()=>owner.query(`DELETE FROM ${table}`),/append-only/);
   }
   assert.deepEqual(await counts(),before);
 });
 console.log(JSON.stringify({result:'PASS',database,checks:results.length,results},null,2));
}catch(error){console.error(JSON.stringify({result:'FAIL',stage,error:error.message,stack:error.stack},null,2));process.exitCode=1;}
finally{await http?.close();await pool.end();await owner.end();}
