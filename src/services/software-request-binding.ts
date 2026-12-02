import type { DbHandle, Queryable } from '../db/pool.js';
import { requestPortalTx } from '../db/adapters/door-adapters.js';
import { createSoftwareLicenceDb, proposedSoftwareLicenceCodes, SOFTWARE_H_STATE } from '../db/adapters/software-adapters.js';
import { resolveManagerLeg } from './approval-router.js';
import { assertProvisionalInput, type ProvisionalPersonInput } from './provisional-person.js';
import { readPortalRequest, submitRequest, transition, isRequestOperator, RequestAccessError, RequestConflictError, RequestInputError, DuplicateIdempotencyKeyError } from './request-workflow.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function text(value:unknown,max:number,multiline=false):string {
 if(typeof value!=='string'||!value.trim()||value.length>max||(multiline?/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(value))throw new RequestInputError('Provide nonblank bounded request fields');return value.trim();
}
function uuid(value:unknown):string {const id=text(value,36);if(!UUID.test(id))throw new RequestInputError('A recorded request UUID is required');return id.toLowerCase();}
export type SoftwareRequestInput={idempotency_key:string;software_product_id:string;request_reason:string;beneficiary?:ProvisionalPersonInput;beneficiary_provisional_id?:string};
export function parseSoftwareRequest(input:unknown):SoftwareRequestInput {
 if(!input||typeof input!=='object'||Array.isArray(input))throw new RequestInputError('Provide a software request');
 const v=input as Record<string,unknown>;
 if(Object.keys(v).some(k=>!['idempotency_key','software_product_id','request_reason','beneficiary','beneficiary_provisional_id','policy_exception_requested'].includes(k)))throw new RequestInputError('Unexpected software request fields');
 if(v.policy_exception_requested!==undefined && v.policy_exception_requested!==false)throw new RequestInputError('NEEDS_LIVE_WIRE: software policy-exception eligibility is not published; the exception cannot be approved silently');
 if(v.beneficiary!==undefined&&v.beneficiary_provisional_id!==undefined)throw new RequestInputError('Choose one provisional beneficiary');
 const result:SoftwareRequestInput={idempotency_key:text(v.idempotency_key,200),software_product_id:text(v.software_product_id,64),request_reason:text(v.request_reason,2000,true)};
 if(v.beneficiary!==undefined){
  if(!v.beneficiary||typeof v.beneficiary!=='object'||Array.isArray(v.beneficiary))throw new RequestInputError('Beneficiary must be an object');
  try{assertProvisionalInput(v.beneficiary as ProvisionalPersonInput);}catch(error){throw new RequestInputError(error instanceof Error?error.message:'Beneficiary is invalid');}
  result.beneficiary=v.beneficiary as ProvisionalPersonInput;}
 if(v.beneficiary_provisional_id!==undefined)result.beneficiary_provisional_id=uuid(v.beneficiary_provisional_id);
 return result;
}
async function product(q:Queryable,id:string):Promise<Record<string,unknown>> {
 await q.query("SELECT pg_advisory_xact_lock(hashtextextended('software-product:' || $1,0))",[id]);
 const row=(await q.query('SELECT * FROM itam.software_product_current WHERE product_id=$1',[id])).rows[0];
 if(!row||row.state_code!==SOFTWARE_H_STATE.active||row.record_status_code!==20||!String(row.security_review_outcome??'').trim())throw new RequestConflictError('Product must be active with its recorded security review before a seat request can proceed');
 return row as Record<string,unknown>;
}
export type ApprovedSoftwareBinding=Readonly<{request_id:string;requester_employee_id:string;recipient_person_id:string;product_id:string;request_state_code:250;approval_event_ids:string[]}>;
/** Request -> product advisory locks precede recipient rows. No caller may reverse this order. */
async function authorizedBinding(q:Queryable,requestId:string,states:readonly number[]) {
 const id=uuid(requestId),tx=requestPortalTx(q);await tx.workflow.lockRequest(id);
 const request=await tx.workflow.findRequest(id);
 if(!request?.software_product_id||request.trigger_code!==null)throw new RequestConflictError('Request does not contain an immutable software product binding');
 await product(q,request.software_product_id);
 const context=(await q.query('SELECT * FROM itam.software_request_context WHERE request_id=$1 AND product_id=$2',[id,request.software_product_id])).rows[0];
 if(!context)throw new RequestConflictError('Software request source context is missing');
 const all=await tx.workflow.listRequestEvents(id),corrected=new Set(all.filter(e=>e.corrects_event_id!==null).map(e=>String(e.corrects_event_id)));
 const effective=all.filter(e=>!corrected.has(String(e.event_id))&&e.event_kind!=='reversal');
 const state=effective.filter(e=>e.event_kind==='transition'&&e.to_state_code!==null).at(-1)?.to_state_code;
 const projection=await tx.workflow.findRequestCurrent(id);
 if(state==null||!states.includes(state)||projection?.request_state_code!==state)throw new RequestConflictError('Software request is not in the required effective state');
 const managers:unknown=context.policy_snapshot.required_manager_person_ids;
 if(!Array.isArray(managers)||!managers.length||!managers.every(m=>typeof m==='string'&&m!==request.requester_employee_id))throw new RequestConflictError('Required need-approval policy is missing');
 const approvals=effective.filter(e=>e.event_kind==='approval'&&e.actor_employee_id!==request.requester_employee_id&&e.delta.software_product_id===request.software_product_id&&e.delta.required_actor_person_id===e.actor_employee_id);
 const used=managers.map(m=>approvals.find(e=>e.approval_leg==='manager'&&e.actor_employee_id===m&&e.delta.software_approval_policy==='source-manager'));
 if(used.some(e=>!e))throw new RequestConflictError('Every source-bound need approval must remain effective');
 if(effective.some(e=>e.to_state_code===225)){
   const security=approvals.find(e=>e.approval_leg==='security'&&e.delta.software_approval_policy==='security-exception');
   if(!security)throw new RequestConflictError('Effective policy-exception approval is missing');used.push(security);
 }
 if(effective.some(e=>e.to_state_code===240)&&state!==240){
   const financeEntry=effective.filter(e=>e.to_state_code===240).at(-1)!;
   const finance=approvals.find(e=>e.approval_leg==='finance'&&e.event_id>financeEntry.event_id&&e.delta.software_approval_policy==='named-FinanceLead-finance');
   if(!finance)throw new RequestConflictError('Effective named Finance approval is missing');used.push(finance);
 }
 await tx.getPerson(request.requester_employee_id,true);
 let recipient=request.requester_employee_id;
 if(request.beneficiary_provisional_id){
   const provisional=await tx.getProvisional!(request.beneficiary_provisional_id);
   if(!provisional?.reconciled_person_id)throw new RequestConflictError('Human-confirmed employee-ID reconciliation is required before software fulfilment');recipient=provisional.reconciled_person_id;
 }
 if(!await tx.getEligibleBeneficiary!(recipient))throw new RequestConflictError('Software recipient is no longer eligible');
 return {request_id:id,requester_employee_id:request.requester_employee_id,recipient_person_id:recipient,product_id:request.software_product_id,
  request_state_code:state,approval_event_ids:used.map(e=>String(e!.event_id)).sort((a,b)=>BigInt(a)<BigInt(b)?-1:1)};
}
export async function readApprovedSoftwareBinding(q:Queryable,requestId:string):Promise<ApprovedSoftwareBinding> {
 const binding=await authorizedBinding(q,requestId,[250]);return {...binding,request_state_code:250};
}
export function createSoftwareRequests(db:DbHandle){
 return {
  products:async(actor:string)=>db.transaction(async q=>{
   await requestPortalTx(q).getPerson(actor,true);
   const rows=(await q.query(`SELECT product_id,product_name,vendor_name,last_event_id FROM itam.software_product_current
     WHERE state_code=1240 AND record_status_code=20 AND NULLIF(btrim(security_review_outcome),'') IS NOT NULL ORDER BY product_name,product_id LIMIT 201`)).rows;
   return {items:rows.slice(0,200),truncated:rows.length>200};
  }),
  submit:async(input:unknown,actor:string)=>{
   const command=parseSoftwareRequest(input);return db.transaction(async q=>{
    const tx=requestPortalTx(q);await tx.workflow.lockSubmission(command.idempotency_key);const viewer=await tx.getPerson(actor,true);
    const previous=await tx.workflow.findRequestByIdempotencyKey(command.idempotency_key);
    if(previous){
     const stored=(await q.query('SELECT request_payload=$2::jsonb AS same FROM itam.software_request_context WHERE request_id=$1',[previous.request_id,JSON.stringify(command)])).rows[0];
     if(previous.requester_employee_id!==actor||previous.software_product_id!==command.software_product_id||stored?.same!==true)throw new DuplicateIdempotencyKeyError('Idempotency key belongs to a different software request');
     return readPortalRequest({transaction:work=>work(tx)},previous.request_id,actor);
    }
    const snapshot=await product(q,command.software_product_id);
    let provisionalId=command.beneficiary_provisional_id,requiredHiring:string|undefined;
    if(command.beneficiary){
     const manager=await tx.getPerson(command.beneficiary.hiring_manager_person_id,true);
     if(!isRequestOperator(viewer)&&(manager.person_id!==actor||!await tx.isCurrentManager?.(actor)))throw new RequestAccessError('Only IT or the exact hiring manager may request for a joiner');
     provisionalId=(await tx.createProvisional!(command.beneficiary,actor,new Date())).provisional_id;
     if(isRequestOperator(viewer))requiredHiring=manager.person_id;
    }else if(provisionalId){
     const provisional=await tx.getProvisional!(provisionalId);
     if(!provisional||(!isRequestOperator(viewer)&&provisional.hiring_manager_person_id!==actor))throw new RequestAccessError('Provisional beneficiary is outside your scope');
     if(isRequestOperator(viewer))requiredHiring=provisional.hiring_manager_person_id;
    }
    const manager=await resolveManagerLeg(tx.approval,actor),required=[...new Set([manager.person_id,...(requiredHiring?[requiredHiring]:[])])];
    if(required.includes(actor))throw new RequestAccessError('A requester cannot approve their own software need');
    const now=new Date(),ref={actor_employee_id:actor,actor_role:'requester',actor_role_code:await tx.getActorRoleCode('Employee'),origin_system_code:10};
    const result=await submitRequest(tx.workflow,{idempotency_key:command.idempotency_key,requester_employee_id:actor,trigger_code:null,software_product_id:command.software_product_id,
     sku_code:null,platform_choice:null,beneficiary_provisional_id:provisionalId,required_manager_person_id:requiredHiring,actor:ref,now,
     request_context:{request_kind:'software',product_id:command.software_product_id,reason:command.request_reason,product_snapshot:snapshot}});
    const policy={required_manager_person_ids:required,manager_person_id:manager.person_id,leg_rule:manager.leg_rule,policy_exception:false,finance_policy:'named-FinanceLead-every-purchase'};
    await q.query(`INSERT INTO itam.software_request_context(request_id,product_id,product_event_id,product_snapshot,policy_snapshot,request_payload,recorded_at)
     VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7)`,[result.request.request_id,command.software_product_id,snapshot.last_event_id,JSON.stringify(snapshot),JSON.stringify(policy),JSON.stringify(command),now]);
    await transition(tx.workflow,{}, {request_id:result.request.request_id,to_state_code:220,actor:{...ref,actor_role:'system'},now,delta:{version:1,routing:policy,request_kind:'software'}});
    return readPortalRequest({transaction:work=>work(tx)},result.request.request_id,actor);
   });
  },
  checkPool:async(requestId:string,actor:string)=>db.transaction(async q=>{
   const id=uuid(requestId),tx=requestPortalTx(q);await tx.workflow.lockRequest(id);
   const viewer=await tx.getPerson(actor,true);if(!isRequestOperator(viewer))throw new RequestAccessError('IT records software fulfilment');
   const binding=await authorizedBinding(q,id,[230]);
   const licences=createSoftwareLicenceDb({query:q.query,transaction:work=>work(q),end:async()=>{}},proposedSoftwareLicenceCodes());
   await licences.lockPool(binding.product_id);const pool=await licences.getFreePool(binding.product_id);
   if(!Number.isInteger(pool.seats_owned)||!Number.isInteger(pool.seats_assigned)||pool.seats_owned<0||pool.seats_assigned<0)throw new RequestConflictError('Recorded entitlement pool is inconsistent');
   await tx.getPerson(actor,true);
   await transition(tx.workflow,{}, {request_id:id,to_state_code:pool.seats_free>0?250:240,actor:{actor_employee_id:actor,actor_role:'system',actor_role_code:await tx.getActorRoleCode('IT'),origin_system_code:10},
    delta:{version:1,software_pool_check:pool,purchase_required:pool.seats_free<=0,approval_event_ids:binding.approval_event_ids}});
   return readPortalRequest({transaction:work=>work(tx)},id,actor);
  }),
 };
}
