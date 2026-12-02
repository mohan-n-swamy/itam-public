// Actual PostgreSQL application-role receipt, replay, race and rollback acceptance.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp } from 'node:fs/promises';
import pg from 'pg';
import { createDbHandle } from '../../dist/db/pool.js';
import { createProcurementPortal } from '../../dist/services/procurement-portal.js';
import { createEstatePortal } from '../../dist/services/estate-portal.js';
import { birth } from '../../dist/services/movement.js';
import { createAssetRegistryDb,createMovementDb } from '../../dist/db/adapters/spine-adapters.js';
import { listAssets } from '../../dist/services/asset-registry.js';
import { createDocumentPortal } from '../../dist/services/document-portal.js';
import { createRequestPortalDb } from '../../dist/db/adapters/door-adapters.js';
import { decidePortalRequest,executePortalRequest,readPortalRequest } from '../../dist/services/request-workflow.js';

const {values}=parseArgs({options:{'database-url':{type:'string'}}});
assert.ok(values['database-url'],'Explicit local rehearsal URL required');
const url=new URL(values['database-url']);
assert.ok(['postgres:','postgresql:'].includes(url.protocol));
assert.match(decodeURIComponent(url.pathname.slice(1)),/^itam_rehearsal_[a-z0-9_]+$/);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
assert.ok([...url.searchParams.keys()].every(key=>key==='host'));
if(url.searchParams.has('host'))assert.ok(isAbsolute(url.searchParams.get('host')));
const owner=new pg.Client({connectionString:url.href,options:'-c search_path=itam'}),db=createDbHandle(url.href);
const restricted={...db,transaction:work=>db.transaction(async tx=>{await tx.query("SET LOCAL ROLE itam_app; SET LOCAL statement_timeout='10s'");return work(tx);})};
const portal=createProcurementPortal(restricted),suffix=randomUUID(),results=[];
const actors={it:`procurement-it-${suffix}`,finance:`procurement-finance-${suffix}`,vendor:`procurement-vendor-${suffix}`,other:`procurement-other-${suffix}`};
const documents=[],artifacts=new Map(),locationId=randomUUID();
const storageRoot=await mkdtemp(join(tmpdir(),'itam-procurement-files-'));
const documentPortal=createDocumentPortal(restricted,{storageRoot});
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4AWP4DwQACfsD/c8LaHIAAAAASUVORK5CYII=';
const fields={cpu:'Acceptance CPU',ram:'16 GB',disk:'512 GB',os:'Acceptance OS',model:'Acceptance model',os_name:null,os_version:null,cpu_family:null,is_intel_mac:null};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const command=(operation,rest)=>({operation,idempotency_key:randomUUID(),...rest});
const tables=['procurement_operation','procurement_order','procurement_order_line','procurement_approval','procurement_receipt','procurement_provisional','procurement_cancellation','procurement_contract_cancellation','asset','movement','audit_event','intake_confirmation','intake_capture'];
let active='setup',vendorId,orderId,lineId,firstReceipt;
async function check(name,work){active=name;await work();results.push({name,result:'PASS'});}
async function counts(){const r={};for(const t of tables)r[t]=Number((await owner.query(`SELECT count(*) AS n FROM itam.${t}`)).rows[0].n);return r;}
const receive=(serial,line=lineId,order=orderId)=>command('receive',{order_id:order,line_id:line,serial_number:serial,
  captured_on:today(),observed_at:new Date().toISOString(),confirmed_fields:fields,document_id:artifacts.get(order).receipt,location_id:locationId,physically_present:true});
const line=(quantity=1)=>({request_id:null,sku_code:1,asset_class_code:10,quantity,unit_price_paise:'9900000',ownership_mode_code:10,contract_period_id:null,return_by:null});
async function upload(type,entityType,entityId){return documentPortal.upload({idempotency_key:randomUUID(),file_name:`synthetic-${randomUUID()}.png`,
  content_type:'image/png',content_base64:png,document_type_code:type,vendor_name:'Synthetic supplier',invoice_number:null,invoice_date:null,vendor_gstin:null,
  financial:[10,20,30].includes(type)?{total_paise:'9900000',currency:'INR',taxable_value_paise:null,cgst_paise:null,sgst_paise:null,igst_paise:null,other_tax_paise:null,fx_rate:null,fx_date:null}:null,
  tags:[{entity_type_code:entityType,entity_id:entityId}]},actors.finance);}
async function newOrder(lines=[line()]){
  const o=await portal.execute(command('order_create',{reference:`PO-${randomUUID()}`,vendor_id:vendorId,document_id:documents[0],demand_reason:'Synthetic approved test demand',location_id:locationId,ordered_on:today(),currency:'INR',lines}),actors.it);
  artifacts.set(o.order_id,{approval:(await upload(40,60,o.order_id)).document_id,receipt:(await upload(60,60,o.order_id)).document_id});return o;
}
async function approve(id){return portal.execute(command('order_approve',{order_id:id,evidence_document_id:artifacts.get(id).approval}),actors.finance);}
async function approvedRequest(){
    const request=randomUUID();
    await owner.query(`INSERT INTO request(request_id,idempotency_key,requester_employee_id,trigger_code,sku_code,created_at)
      VALUES($1::uuid,$1::text,$2,40,1,clock_timestamp()-interval '1 hour')`,[request,actors.other]);
    for(const [from,to,person,role] of [[205,210,actors.other,20],[210,220,actors.it,10],[220,230,actors.vendor,30],[230,240,actors.it,10],[240,250,actors.finance,40]])
      await owner.query(`INSERT INTO request_event(request_id,event_kind,from_state_code,to_state_code,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
        VALUES($1,'transition',$2,$3,$4,$5,10,clock_timestamp()-interval '30 minutes','{}')`,[request,from,to,person,role]);
    await owner.query(`INSERT INTO request_event(request_id,event_kind,approval_leg,actor_employee_id,actor_role_code,origin_system_code,event_at,delta)
      VALUES($1,'approval','finance',$2,40,10,clock_timestamp()-interval '30 minutes','{}')`,[request,actors.finance]);
    await owner.query(`INSERT INTO request_current(request_id,request_state_code,submitted_at,last_transition_at)
      VALUES($1,250,clock_timestamp()-interval '1 hour',clock_timestamp()-interval '30 minutes')`,[request]);
    return request;
}
try {
  await owner.connect();
  for(const [name,id] of Object.entries(actors))await owner.query(`INSERT INTO people_employee(person_id,hrms_employee_id,first_name,last_name,company_email,status,office_city)
    VALUES($1,$1,$2,'Acceptance',$3,'active','Procurement city')`,[id,name,`${name}-${suffix}@example.invalid`]);
  for(const [name,role] of [['it',10],['finance',40],['finance',10],['vendor',90]])await owner.query('INSERT INTO auth_role_member(person_id,role_code) VALUES($1,$2)',[actors[name],role]);
  await owner.query(`INSERT INTO sync_state(source,last_synced_at,status) VALUES('hrms.employee_master',clock_timestamp(),'ok') ON CONFLICT(source) DO UPDATE SET last_synced_at=clock_timestamp(),status='ok'`);
  await owner.query(`INSERT INTO catalog_sku(sku_code,spec_text,platform_choice_allowed) VALUES(1,'Synthetic receipt test SKU',false) ON CONFLICT(sku_code) DO NOTHING`);
  await owner.query('INSERT INTO asset_location(location_id,name,city) VALUES($1,$2,$3)',[locationId,`Procurement store ${suffix}`,'Procurement city']);

  await check('receipt-binding SECURITY DEFINER function denies PUBLIC execute and grants only the application role',async()=>{
    const privilege=await owner.query(`SELECT
      EXISTS (
        SELECT 1
        FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) a
        WHERE p.oid='itam.procurement_bind_receipt(uuid,text)'::regprocedure
          AND a.grantee=0 AND a.privilege_type='EXECUTE'
      ) AS public_execute,
      has_function_privilege('itam_app','itam.procurement_bind_receipt(uuid,text)','EXECUTE') AS application_execute`);
    assert.equal(privilege.rows[0].public_execute,false);
    assert.equal(privilege.rows[0].application_execute,true);
  });

  await check('vendor needs actual onboarding approval; IT cannot self-activate',async()=>{
    const created=await portal.execute(command('vendor_create',{legal_name:'Synthetic supplier',trading_name:null,category:'Hardware',contact:'Test contact',escalation_contact:'Test escalation',payment_terms:'Synthetic agreed terms',service_terms:'Synthetic SLA',warranty_counterparty:true,owner_person_id:actors.vendor,reason:'Synthetic onboarding'}),actors.it);
    vendorId=created.vendor_id;assert.equal(created.state_code,1010);
    const activate=command('vendor_transition',{vendor_id:vendorId,expected_event_id:created.event_id,state_code:1020,reason:'Verified synthetic source'});
    await assert.rejects(portal.execute(activate,actors.it),/ProcurementAccessRefused/);
    assert.equal((await portal.execute(activate,actors.vendor)).state_code,1020);
    documents.push((await upload(20,40,vendorId)).document_id,(await upload(50,40,vendorId)).document_id);
  });
  await check('vendor amendments preserve identity and history; stale version and wrong owner role refuse',async()=>{
    const current=(await portal.list('vendors',{q:'Synthetic supplier',limit:'100'},actors.vendor)).items.find(v=>v.vendor_id===vendorId);
    const amendment=command('vendor_amend',{vendor_id:vendorId,expected_event_id:current.event_id,category:current.category,
      contact:'Updated synthetic contact',escalation_contact:current.escalation_contact,payment_terms:current.payment_terms,
      service_terms:current.service_terms,warranty_counterparty:current.warranty_counterparty,owner_person_id:current.owner_person_id,reason:'Verified contact change'});
    await assert.rejects(portal.execute(amendment,actors.it),/ProcurementAccessRefused/);
    const receipt=await portal.execute(amendment,actors.vendor);assert.equal(receipt.state_code,1020);
    await assert.rejects(portal.execute({...amendment,idempotency_key:randomUUID()},actors.vendor),/ProcurementVendorVersionConflict/);
    const latest=(await owner.query('SELECT * FROM procurement_vendor_event WHERE event_id=$1',[receipt.event_id])).rows[0];
    assert.equal(latest.legal_name,current.legal_name);assert.equal(latest.previous_event_id,current.event_id);assert.equal(latest.contact,amendment.contact);
    const owners=await portal.list('owners',{q:actors.finance,limit:'25'},actors.finance);
    assert.ok(owners.items.some(p=>p.person_id===actors.finance));assert.deepEqual(Object.keys(owners.items[0]).sort(),['first_name','last_name','person_id']);
  });
  await check('draft order and exact Finance approval retain immutable paise and quantities',async()=>{
    const created=await newOrder([line(2)]);orderId=created.order_id;lineId=created.line_ids[0];assert.equal(created.state_code,910);
    await assert.rejects(portal.execute(receive(`PR-${randomUUID()}`),actors.it),/ProcurementReceiptAuthorityUnavailable/);
    const beforeApproval=await counts();const approved=await approve(orderId);assert.equal(approved.state_code,920);
    const afterApproval=await counts();assert.equal(afterApproval.asset-beforeApproval.asset,2);assert.equal(afterApproval.movement,beforeApproval.movement);
    const provisional=(await owner.query(`SELECT a.serial_number,a.asset_tag,a.current_capture_id FROM procurement_provisional p JOIN procurement_order_line l USING(line_id) JOIN asset a USING(asset_id) WHERE l.order_id=$1`,[orderId])).rows;
    assert.equal(provisional.length,2);assert.ok(provisional.every(a=>a.serial_number===null&&a.asset_tag===null&&a.current_capture_id===null));
    const firstPage=await portal.units(orderId,{limit:'1'},actors.it);assert.equal(firstPage.items.length,1);assert.ok(firstPage.next_cursor);
    const nextPage=await portal.units(orderId,{limit:'1',after:firstPage.next_cursor},actors.it);assert.equal(nextPage.items.length,1);assert.notEqual(firstPage.items[0].asset_id,nextPage.items[0].asset_id);assert.equal(nextPage.next_cursor,null);
    assert.deepEqual(approved.provisionals,[{line_id:lineId,created_quantity:2}]);
    await assert.rejects(restricted.transaction(tx=>birth(createMovementDb(tx),{asset_id:firstPage.items[0].asset_id,action_code:140,custodian_kind_code:20,
      custodian_person_id:null,custodian_location_id:locationId,actor_kind_code:10,actor_id:actors.it,origin_system_code:10,movement_kind_code:30,event_at:new Date().toISOString(),attribute_delta:{synthetic:true}})),/ProcurementProvisionalCustodyRefused/);
    assert.equal((await counts()).movement,beforeApproval.movement);
    const read=await portal.readOrder(orderId,actors.finance);assert.equal(read.total_paise,'19800000');assert.equal(read.lines[0].quantity,2);
    await assert.rejects(owner.query(`INSERT INTO procurement_order_line(line_id,order_id,sku_code,asset_class_code,quantity,unit_price_paise,ownership_mode_code)
      VALUES($1,$2,1,10,1,1,10)`,[randomUUID(),orderId]),/ProcurementApprovedLinesImmutable/);
  });
  await check('sole purchase approver cannot receive; actual distinct human commits first capture and stock',async()=>{
    await assert.rejects(portal.execute(receive(`PR-SOD-${suffix}`),actors.finance),/ProcurementReceiptSeparationRefused/);
    const beforeReceipt=await counts();const input=receive(`PR-FIRST-${suffix}`);firstReceipt=await portal.execute(input,actors.it);
    const current=(await owner.query(`SELECT a.current_capture_id,a.serial_number,s.state_code,s.custodian_location_id,c.confirmed_by_actor_id
      FROM asset a JOIN asset_current_state s USING(asset_id) JOIN intake_confirmation c USING(asset_id) WHERE a.asset_id=$1`,[firstReceipt.asset_id])).rows[0];
    assert.equal(current.state_code,110);assert.equal(current.current_capture_id,firstReceipt.capture_id);assert.equal(current.custodian_location_id,locationId);assert.equal(current.confirmed_by_actor_id,actors.it);
    assert.equal((await counts()).asset,beforeReceipt.asset);assert.equal(firstReceipt.movement_ids.length,2);assert.equal(firstReceipt.ownership_mode_code,10);
    const before=await counts();assert.deepEqual(await portal.execute(input,actors.it),firstReceipt);assert.deepEqual(await counts(),before);
    await assert.rejects(portal.execute({...input,serial_number:'CHANGED'},actors.it),/ProcurementIdempotencyConflict/);
    await assert.rejects(portal.execute(input,actors.finance),/ProcurementIdempotencyConflict/);
  });
  await check('document type and exact order tag are required; another order artifact cannot authorize this receipt',async()=>{
    const o=await newOrder();await approve(o.order_id);const before=await counts();
    await assert.rejects(portal.execute({...receive(`PR-WRONG-SCOPE-${suffix}`,o.line_ids[0],o.order_id),document_id:artifacts.get(orderId).receipt},actors.it),/ProcurementDocumentUnavailable/);
    await assert.rejects(portal.execute({...receive(`PR-WRONG-TYPE-${suffix}`,o.line_ids[0],o.order_id),document_id:artifacts.get(o.order_id).approval},actors.it),/ProcurementDocumentUnavailable/);
    assert.deepEqual(await counts(),before);
  });
  await check('two simultaneous different serials compete for exactly one remaining unit',async()=>{
    const before=await counts();const responses=await Promise.allSettled([portal.execute(receive(`PR-RACE-A-${suffix}`),actors.it),portal.execute(receive(`PR-RACE-B-${suffix}`),actors.it)]);
    assert.equal(responses.filter(r=>r.status==='fulfilled').length,1);assert.equal(responses.filter(r=>r.status==='rejected').length,1);
    const after=await counts();assert.equal(after.procurement_receipt-before.procurement_receipt,1);assert.equal(after.asset-before.asset,0);
    assert.equal((await portal.readOrder(orderId,actors.it)).state_code,930);
  });
  await check('duplicate normalized serial consumes no order quantity',async()=>{
    const o=await newOrder();await approve(o.order_id);const before=await counts();
    await assert.rejects(portal.execute(receive(`PR-FIRST-${suffix}`,o.line_ids[0],o.order_id),actors.it));assert.deepEqual(await counts(),before);
  });
  await check('linked approved request waits in0270, resumes0250 on receipt and cannot cancel committed purchase',async()=>{
    // Explicit synthetic approved-demand history; the request service owns later transitions.
    const request=await approvedRequest();
    const o=await newOrder([{...line(),request_id:request}]);await approve(o.order_id);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[request])).rows[0].request_state_code,270);
    const requests=createRequestPortalDb(restricted);
    await assert.rejects(executePortalRequest(requests,{request_id:request,person_id:actors.it,expected_state_code:270}));
    await portal.execute(receive(`PR-LINKED-${suffix}`,o.line_ids[0],o.order_id),actors.it);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[request])).rows[0].request_state_code,250);
    const read=await readPortalRequest(requests,request,actors.it);assert.equal(read.allowed_actions.includes('cancel'),false);
    await assert.rejects(decidePortalRequest(requests,{request_id:request,person_id:actors.it,expected_state_code:250,action:'cancel'}));
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[request])).rows[0].request_state_code,250);
  });
  await check('outer audit failure rolls capture, asset, ownership, quantity and movements back together',async()=>{
    const o=await newOrder();await approve(o.order_id);const before=await counts();
    await owner.query(`CREATE FUNCTION itam.procurement_rehearsal_reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action_code=370 THEN RAISE EXCEPTION 'synthetic audit failure'; END IF; RETURN NEW; END $$`);
    await owner.query('CREATE TRIGGER procurement_rehearsal_reject_audit BEFORE INSERT ON itam.audit_event FOR EACH ROW EXECUTE FUNCTION itam.procurement_rehearsal_reject_audit()');
    try {await assert.rejects(portal.execute(receive(`PR-ROLLBACK-${suffix}`,o.line_ids[0],o.order_id),actors.it),/synthetic audit failure/);assert.deepEqual(await counts(),before);}
    finally {await owner.query('DROP TRIGGER procurement_rehearsal_reject_audit ON itam.audit_event');await owner.query('DROP FUNCTION itam.procurement_rehearsal_reject_audit()');}
  });
  await check('contract renewal is a separate period and rented receipt retains explicit return obligation',async()=>{
    const future=new Date(`${today()}T00:00:00Z`);future.setUTCFullYear(future.getUTCFullYear()+1);const end=future.toISOString().slice(0,10);
    const contract=await portal.execute(command('contract_create',{contract_id:null,previous_period_id:null,vendor_id:vendorId,reference:`RENT-${suffix}`,contract_type:'Rental',starts_on:today(),ends_on:end,notice_days:30,value_paise:'12000000',currency:'INR',auto_renew:false,owner_person_id:actors.it,document_id:documents[1],conditions:'Synthetic monthly price, fair wear, return, liability and early termination terms'}),actors.finance);
    const next=new Date(`${end}T00:00:00Z`);next.setUTCDate(next.getUTCDate()+1);const nextStart=next.toISOString().slice(0,10);next.setUTCFullYear(next.getUTCFullYear()+1);
    const renewed=await portal.execute(command('contract_create',{contract_id:contract.contract_id,previous_period_id:contract.period_id,vendor_id:vendorId,reference:`RENT-RENEW-${suffix}`,contract_type:'Rental',starts_on:nextStart,ends_on:next.toISOString().slice(0,10),notice_days:30,value_paise:'13000000',currency:'INR',auto_renew:false,owner_person_id:actors.it,document_id:documents[1],conditions:'Synthetic renewed contract'}),actors.finance);
    assert.equal(renewed.contract_id,contract.contract_id);assert.notEqual(renewed.period_id,contract.period_id);
    const rented={...line(),ownership_mode_code:20,contract_period_id:contract.period_id,return_by:end};const o=await newOrder([rented]);await approve(o.order_id);
    const r=await portal.execute(receive(`PR-RENT-${suffix}`,o.line_ids[0],o.order_id),actors.it);assert.equal(r.ownership_mode_code,20);
    const read=await portal.readOrder(o.order_id,actors.it);assert.equal(read.receipts[0].return_by,end);assert.equal(read.receipts[0].contract_period_id,contract.period_id);
    assert.equal((await owner.query('SELECT purchase_date FROM asset WHERE asset_id=$1',[r.asset_id])).rows[0].purchase_date,null);
  });
  await check('contract cancellation distinguishes notice windows, blocks open orders and preserves its history',async()=>{
    for(const [days,operation] of [[5,'contract_cancel_inside'],[60,'contract_cancel_outside']]){
      const endDate=new Date(`${today()}T00:00:00Z`);endDate.setUTCDate(endDate.getUTCDate()+days);const end=endDate.toISOString().slice(0,10);
      const source={contract_id:null,previous_period_id:null,vendor_id:vendorId,reference:`CANCEL-${randomUUID()}`,contract_type:'Support',starts_on:today(),ends_on:end,
        notice_days:30,value_paise:'12000',currency:'INR',auto_renew:false,owner_person_id:actors.it,document_id:documents[1],conditions:'Synthetic agreed cancellation terms'};
      const c=await portal.execute(command('contract_create',source),actors.finance);
      const evidence=(await upload(40,50,c.contract_id)).document_id;
      const cancel=command(operation,{period_id:c.period_id,cancelled_on:today(),evidence_document_id:evidence,reason:'Synthetic source cancellation'});
      await assert.rejects(portal.execute({...cancel,operation:operation==='contract_cancel_inside'?'contract_cancel_outside':'contract_cancel_inside'},actors.finance),/ProcurementContractNoticeWindowRefused/);
      await assert.rejects(portal.execute(cancel,actors.it),/ProcurementAccessRefused/);
      const o=await newOrder([{...line(),contract_period_id:c.period_id}]);
      await assert.rejects(portal.execute(cancel,actors.finance),/ProcurementContractHasOpenOrders/);
      await portal.execute(command('order_cancel',{order_id:o.order_id,evidence_document_id:artifacts.get(o.order_id).approval,reason:'Cancelling unreceived dependency'}),actors.finance);
      const receipt=await portal.execute(cancel,actors.finance);assert.equal(receipt.state_code,1150);assert.equal(receipt.notice_action_code,days===5?10:20);
      assert.deepEqual(await portal.execute(cancel,actors.finance),receipt);
      await assert.rejects(newOrder([{...line(),contract_period_id:c.period_id}]),/ProcurementContractUnavailable/);
      const next=new Date(`${end}T00:00:00Z`);next.setUTCDate(next.getUTCDate()+1);const nextDay=next.toISOString().slice(0,10);
      await assert.rejects(portal.execute(command('contract_create',{...source,contract_id:c.contract_id,previous_period_id:c.period_id,starts_on:nextDay,ends_on:nextDay}),actors.finance),/ProcurementContractRenewalRefused/);
      const listed=(await portal.list('contracts',{q:source.reference},actors.finance)).items[0];assert.equal(listed.state_code,1150);assert.equal(listed.cancellation.reason,cancel.reason);
    }
  });
  await check('unreceived provisional cancellation preserves history and refuses later receipt; direct binding has no arbitrary setter',async()=>{
    const o=await newOrder();await approve(o.order_id);
    const summaryBefore=await createEstatePortal(restricted).summary({},actors.it);
    const before=await counts();const cancel=command('order_cancel',{order_id:o.order_id,evidence_document_id:artifacts.get(o.order_id).approval,reason:'Synthetic supplier cancellation'});
    await assert.rejects(portal.execute(cancel,actors.it),/ProcurementAccessRefused/);
    const receipt=await portal.execute(cancel,actors.finance);assert.equal(receipt.state_code,940);assert.equal((await counts()).asset,before.asset);
    assert.equal((await portal.readOrder(o.order_id,actors.finance)).state_code,940);
    await assert.rejects(portal.execute(receive(`CANCELLED-${suffix}`,o.line_ids[0],o.order_id),actors.it),/ProcurementOrderCancelled/);
    await assert.rejects(portal.execute(command('order_cancel',{...cancel,order_id:orderId,idempotency_key:randomUUID()}),actors.finance),/ProcurementCancellationRefused/);
    await assert.rejects(restricted.transaction(tx=>tx.query('SELECT itam.procurement_bind_receipt($1,$2)',[randomUUID(),actors.it])),/ProcurementReceiptBindingRefused/);
    const asset=(await portal.units(o.order_id,{},actors.finance)).items[0].asset_id;
    const summaryAfter=await createEstatePortal(restricted).summary({},actors.it);assert.equal(summaryAfter.active_registered_assets,summaryBefore.active_registered_assets-1);
    const registry=createAssetRegistryDb({...restricted,query:(sql,params)=>restricted.transaction(tx=>tx.query(sql,params))});
    let after;const registered=[];do {const page=await listAssets(registry,{limit:100,...(after?{after}: {})});registered.push(...page.rows);after=page.next_cursor;}while(after);
    assert.ok(!registered.some(row=>row.asset_id===asset));
    await assert.rejects(restricted.transaction(tx=>tx.query('UPDATE itam.asset SET serial_number=$1 WHERE asset_id=$2',['ILLEGAL',asset])),/permission denied/);
  });
  await check('cancelled linked PO releases demand for a replacement order without assigning custody',async()=>{
    const request=await approvedRequest();const o=await newOrder([{...line(),request_id:request}]);await approve(o.order_id);
    await portal.execute(command('order_cancel',{order_id:o.order_id,evidence_document_id:artifacts.get(o.order_id).approval,reason:'Synthetic replacement procurement'}),actors.finance);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[request])).rows[0].request_state_code,250);
    const read=await readPortalRequest(createRequestPortalDb(restricted),request,actors.it);assert.equal(read.allowed_actions.includes('cancel'),true);
    const replacement=await newOrder([{...line(),request_id:request}]);await approve(replacement.order_id);
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[request])).rows[0].request_state_code,270);
    const read2=await readPortalRequest(createRequestPortalDb(restricted),request,actors.it);assert.equal(read2.allowed_actions.includes('cancel'),false);
    const withdraw=await approvedRequest(),withdrawOrder=await newOrder([{...line(),request_id:withdraw}]);await approve(withdrawOrder.order_id);
    await portal.execute(command('order_cancel',{order_id:withdrawOrder.order_id,evidence_document_id:artifacts.get(withdrawOrder.order_id).approval,reason:'Synthetic demand withdrawn'}),actors.finance);
    await decidePortalRequest(createRequestPortalDb(restricted),{request_id:withdraw,person_id:actors.it,expected_state_code:250,action:'cancel'});
    assert.equal((await owner.query('SELECT request_state_code FROM request_current WHERE request_id=$1',[withdraw])).rows[0].request_state_code,285);
  });
  await check('large order preview is bounded and all completed units remain reachable by pagination',async()=>{
    const o=await newOrder([line(101)]);const approved=await approve(o.order_id);assert.equal(approved.provisionals[0].created_quantity,101);
    for(let i=0;i<101;i++)await portal.execute(receive(`PR-PAGED-${suffix}-${i}`,o.line_ids[0],o.order_id),actors.it);
    const read=await portal.readOrder(o.order_id,actors.it);assert.equal(read.state_code,930);assert.equal(read.receipts.length,100);
    assert.equal(read.receipts_truncated,true);assert.equal(read.lines[0].received_quantity,101);assert.equal(read.lines[0].provisional_quantity,101);
    const first=await portal.units(o.order_id,{limit:'100'},actors.it),last=await portal.units(o.order_id,{limit:'100',after:first.next_cursor},actors.it);
    assert.equal(first.items.length,100);assert.equal(last.items.length,1);assert.equal(last.next_cursor,null);
    const all=[...first.items,...last.items];assert.equal(new Set(all.map(x=>x.asset_id)).size,101);assert.ok(all.every(x=>x.receipt!==null));
  });
  await check('stale HR, revoked roles and reached exit dates refuse actual application reads',async()=>{
    await assert.rejects(portal.list('vendors',{},actors.other),/ProcurementAccessRefused/);
    await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp()-interval '25 hours' WHERE source='hrms.employee_master'");
    try {await assert.rejects(portal.list('vendors',{},actors.it),/ProcurementAccessRefused/);}finally{await owner.query("UPDATE sync_state SET last_synced_at=clock_timestamp() WHERE source='hrms.employee_master'");}
    await owner.query("UPDATE people_employee SET date_of_exit=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-1 WHERE person_id=$1",[actors.it]);
    try {await assert.rejects(portal.readOrder(orderId,actors.it),/ProcurementAccessRefused/);}finally{await owner.query('UPDATE people_employee SET date_of_exit=NULL WHERE person_id=$1',[actors.it]);}
    await owner.query('UPDATE auth_role_member SET revoked_at=clock_timestamp() WHERE person_id=$1',[actors.it]);
    await assert.rejects(portal.list('vendors',{},actors.it),/ProcurementAccessRefused/);
  });
  process.stdout.write(`${JSON.stringify({result:'PASS',checks:results.length,results},null,2)}\n`);
} catch(error) {process.stderr.write(`${JSON.stringify({result:'FAIL',check:active,message:error.message,code:error.code,detail:error.detail,where:error.where},null,2)}\n`);process.exitCode=1;}
finally {await db.end();await owner.end();}
