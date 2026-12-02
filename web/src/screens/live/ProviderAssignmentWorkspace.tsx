import * as React from 'react'
import RecordContent from './RecordContent'
import {action,field,type FormValues} from './workflow-content'
import {object,uuid,instant,workflowJson,WorkflowError,failureText} from './workflow-api'

type Target=Record<string,unknown>&{provider:string;tenant_id:string;user_id:string}
type Attempt={attempt_id:string;attempt_number:number;state_code:number;state_alias:string|null;observation:Record<string,unknown>;recorded_at:string}
export type ProviderView={request_id:string;product_id:string;person_id:string;provider_capability:string|null;dispatch_enabled:boolean;head_mapping_id:string|null
 mapping:{mapping_id:string;previous_mapping_id:string|null;target:Target;expected_identity:string;source_document_id:string;source_sha256:string;reason:string;actor_person_id:string;recorded_at:string}|null
 source_documents:{document_id:string;file_name:string;sha256:string}[]
 operation:{operation_id:string;mapping_id:string;state_code:number;state_alias:string|null;attempt_count:number;reserved_by_person_id:string;lease_until:string|null;next_attempt_at:string|null;created_at:string;updated_at:string}|null
 resolution_mappings:{mapping_id:string;expected_identity:string}[]
 resolution:{resolution_id:string;resolution_code:number;mapping_id:string;evidence_document_id:string;evidence_sha256:string;seat_event_id:string;reason:string;actor_person_id:string;recorded_at:string}|null
 attempts:Attempt[]}
const DISPATCH_OFF='Reservation is unavailable: the provider assignment worker is disabled, so a reservation could not be dispatched or released.'
const STATES=[1510,1520,1530,1540,1550,1560],DISPATCHABLE=['google_workspace','microsoft_365']
const words=(v:unknown):v is string=>typeof v==='string'&&v.length>0
const when=(v:unknown):v is string|null=>v===null||instant(v)
const state=(v:unknown):v is number=>STATES.includes(v as number)
export function parseProviderView(value:unknown,requestId:string):ProviderView {
 const r=object(value),fail=():never=>{throw Error('Provider assignment response could not be confirmed.')}
 if(r.request_id!==requestId||!words(r.product_id)||!words(r.person_id)||!(r.provider_capability===null||words(r.provider_capability))||typeof r.dispatch_enabled!=='boolean'||!(r.head_mapping_id===null||uuid(r.head_mapping_id))||!Array.isArray(r.source_documents)||!Array.isArray(r.resolution_mappings)||!Array.isArray(r.attempts))fail()
 for(const d of r.source_documents as unknown[]){const o=object(d);if(!uuid(o.document_id)||!words(o.file_name)||!words(o.sha256))fail()}
 if(r.mapping!==null){const m=object(r.mapping),t=object(m.target);if(!uuid(m.mapping_id)||!(m.previous_mapping_id===null||uuid(m.previous_mapping_id))||!words(t.provider)||!words(t.tenant_id)||!words(t.user_id)||!words(m.expected_identity)||!uuid(m.source_document_id)||!words(m.source_sha256)||!words(m.reason)||!words(m.actor_person_id)||!instant(m.recorded_at))fail()}
 if(r.operation!==null){const o=object(r.operation);if(!uuid(o.operation_id)||!uuid(o.mapping_id)||!state(o.state_code)||!(o.state_alias===null||words(o.state_alias))||!Number.isInteger(o.attempt_count)||!words(o.reserved_by_person_id)||!when(o.lease_until)||!when(o.next_attempt_at)||!instant(o.created_at)||!instant(o.updated_at))fail()}
 else if((r.attempts as unknown[]).length||(r.resolution_mappings as unknown[]).length||r.resolution!==null)fail()
 for(const x of r.resolution_mappings as unknown[]){const o=object(x);if(!uuid(o.mapping_id)||!words(o.expected_identity))fail()}
 if(r.resolution!==null){const o=object(r.resolution);if(!uuid(o.resolution_id)||o.resolution_code!==10||!uuid(o.mapping_id)||!uuid(o.evidence_document_id)||!words(o.evidence_sha256)||!uuid(o.seat_event_id)||!words(o.reason)||!words(o.actor_person_id)||!instant(o.recorded_at))fail()}
 for(const a of r.attempts as unknown[]){const o=object(a);object(o.observation);if(!uuid(o.attempt_id)||!Number.isInteger(o.attempt_number)||!state(o.state_code)||!(o.state_alias===null||words(o.state_alias))||!instant(o.recorded_at))fail()}
 return r as ProviderView
}
const clean=(v:unknown,max=500)=>{const s=String(v??'').trim();if(!s||s.length>max||/[\u0000-\u001f]/.test(s))throw Error('Complete every mapping field from the source document.');return s}
const external=(v:unknown)=>{const s=clean(v);if(s.includes('/'))throw Error('External identifiers cannot contain a slash.');return s}
const recorded=(v:unknown)=>{const s=clean(v,36).toLowerCase();if(!uuid(s))throw Error('Microsoft identifiers must be the recorded UUIDs.');return s}
/** The provider comes from the recorded product capability, never from the form. */
export function mappingBody(view:ProviderView,values:FormValues,key:string){
 const provider=view.provider_capability
 if(view.operation||!provider||!DISPATCHABLE.includes(provider)||!uuid(key))throw Error('Reload the provider assignment before publishing a mapping.')
 const document=String(values.document_id??'')
 if(!view.source_documents.some(d=>d.document_id===document))throw Error('Choose the uploaded approval document that states this mapping.')
 if(values.source_confirmed!==true)throw Error('Confirm the identifiers against the source document.')
 const plans=String(values.disabled_plans??'').split(',').map(p=>p.trim()).filter(Boolean).map(recorded).sort()
 if(new Set(plans).size!==plans.length)throw Error('A disabled plan is listed twice.')
 const target=provider==='google_workspace'?{provider,tenant_id:external(values.tenant_id),user_id:external(values.user_id),product_id:external(values.vendor_product_id),sku_id:external(values.sku_id)}
  :{provider,tenant_id:recorded(values.tenant_id),user_id:recorded(values.user_id),sku_id:recorded(values.sku_id),disabled_plans:plans}
 return {idempotency_key:key,expected_mapping_id:view.mapping?.mapping_id??null,document_id:document,target,reason:clean(values.reason,2000)}
}
export function reserveBody(view:ProviderView,values:FormValues){
 if(!view.dispatch_enabled)throw Error(DISPATCH_OFF)
 if(view.operation||!view.mapping||view.mapping.target.provider!==view.provider_capability||!DISPATCHABLE.includes(view.mapping.target.provider))throw Error('Reload the provider assignment before reserving.')
 if(values.mapping_confirmed!==true)throw Error('Confirm the published mapping before reserving capacity.')
 return {mapping_id:view.mapping.mapping_id,expected_state_code:250}
}
/** C66: the one outcome is 10 accepted as assigned. The identity comes from an offered recorded mapping, never from the form. */
export function resolveBody(view:ProviderView,values:FormValues,key:string){
 const op=view.operation
 if(!op||op.state_code!==1540||view.resolution||!uuid(key))throw Error('Reload the provider assignment before resolving.')
 const document=String(values.document_id??''),mapping=String(values.mapping_id??'')
 if(!view.source_documents.some(d=>d.document_id===document))throw Error('Choose the uploaded evidence document that shows the seat at the provider.')
 if(!view.resolution_mappings.some(m=>m.mapping_id===mapping))throw Error('Choose the recorded provider identity the evidence shows.')
 if(values.evidence_confirmed!==true)throw Error('Confirm that the evidence shows this seat assigned at the provider.')
 return {idempotency_key:key,operation_id:op.operation_id,expected_state_code:1540,resolution_code:10,mapping_id:mapping,document_id:document,reason:clean(values.reason,2000)}
}
const REFUSALS:Record<string,string>={ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE:'Adobe assignment stays refused: automatic-assignment-off verification is unavailable.',SOURCE_TERM_REQUIRED:'Exactly one effective contract term backed by an uploaded Contract document is required.',
 SOFTWARE_CAPACITY_REQUIRES_FINANCE:'No free seat remains. Additional capacity needs Finance.',REQUEST_MAPPING_SOURCE_REQUIRED:'The mapping source must be an uploaded non-financial Approval document tagged to this request.',
 MAPPING_HEAD_CHANGED:'The mapping changed. Reload before publishing.',MAPPING_BINDING_CHANGED:'The mapping no longer matches this approved request. Reload.',MAPPING_IDEMPOTENCY_CONFLICT:'This key belongs to a different mapping attempt.',
 EXTERNAL_IDENTITY_ALREADY_BOUND:'That external identity is already mapped to another person.',PRODUCT_PROVIDER_MISMATCH:'The product capability changed. Reload.',ASSIGNMENT_CONFLICT:'This request was already reserved with a different mapping or by another operator.',
 ASSIGNMENT_OBLIGATION_EXISTS:'This person already has an unresolved assignment for the product.',SEAT_ALREADY_ASSIGNED:'This person already holds a recorded seat for the product.',REQUEST_OPERATOR_REQUIRED:'Provider assignment requires current request-operator authority.',PROVIDER_DISPATCH_DISABLED:DISPATCH_OFF,
 OPERATION_NOT_IN_RECONCILIATION:'This operation is no longer held for reconciliation. Reload.',APPROVED_BINDING_REQUIRED:'The request is no longer the approval this operation was reserved on. A seat cannot be recorded without it.',
 RESOLUTION_MAPPING_NOT_OFFERED:'That provider identity is no longer offered for this operation. Reload.',
 REQUEST_RESOLUTION_EVIDENCE_REQUIRED:'The evidence must be an uploaded non-financial Approval document tagged to this request.',RESOLUTION_EVIDENCE_PREDATES_RECONCILIATION:'That document was recorded before this operation was held. Upload evidence observed after it.',
 RESOLUTION_IDEMPOTENCY_CONFLICT:'This key belongs to a different resolution attempt.'}
export const refusalText=(e:unknown)=>e instanceof WorkflowError&&e.code==='ProviderAssignmentRefused'&&/^[A-Z][A-Z0-9_]*$/.test(e.message)?REFUSALS[e.message]??`Refused: ${e.message}`:failureText(e)
const coded=(code:number,alias:string|null)=>`${code} · ${alias??'Alias not recorded'}`
const observed=(o:Record<string,unknown>)=>['status','code','resolution_id','evidence_document_id','verified_identity','verified_tenant_id','verified_at','retry_after_seconds','stale_lease'].filter(k=>o[k]!==undefined&&o[k]!==null).map(k=>`${k}: ${String(o[k])}`).join(' · ')||'Recorded without provider facts'

export default function ProviderAssignmentWorkspace({requestId,csrfToken,onSessionExpired,onBack}:{requestId:string;csrfToken:string;onSessionExpired?:()=>void;onBack:()=>void}){
 const [status,setStatus]=React.useState<'loading'|'ready'|'saving'|'error'|'success'>('loading'),[message,setMessage]=React.useState(''),[view,setView]=React.useState<ProviderView|null>(null),[values,setValues]=React.useState<FormValues>({}),[revising,setRevising]=React.useState(false)
 const pending=React.useRef<{path:string;body:string}|null>(null),busy=React.useRef(false),active=React.useRef<AbortController|null>(null)
 const read=async()=>{if(pending.current||busy.current)return;active.current?.abort();const c=new AbortController();active.current=c;setStatus('loading');setMessage('');setView(null)
  try{const v=parseProviderView(await workflowJson(`/api/requests/${requestId}/provider-assignment`,c.signal,onSessionExpired),requestId);c.signal.throwIfAborted();setView(v);setValues({});setRevising(false);setStatus('ready')}
  catch(e){if(!c.signal.aborted){setMessage(refusalText(e));setStatus('error')}}
 }
 React.useEffect(()=>{void read();return()=>active.current?.abort()},[])
 const dispatchable=!!view?.provider_capability&&DISPATCHABLE.includes(view.provider_capability)
 const resolvable=view?.operation?.state_code===1540&&!view.resolution
 const mode=resolvable?'resolve':!view||view.operation||!dispatchable?'detail':!view.mapping||revising||view.mapping.target.provider!==view.provider_capability?'mapping':view.dispatch_enabled?'reserve':'detail'
 const parked=!!view&&!view.operation&&dispatchable&&mode==='detail'
 const save=async()=>{if(busy.current)return;let write=pending.current
  try{if(!write){if(!view||mode==='detail')throw Error('Reload the provider assignment first.')
    write=mode==='resolve'?{path:`/api/requests/${requestId}/provider-assignment/resolution`,body:JSON.stringify(resolveBody(view,values,crypto.randomUUID()))}
     :mode==='mapping'?{path:`/api/requests/${requestId}/provider-mapping`,body:JSON.stringify(mappingBody(view,values,crypto.randomUUID()))}:{path:`/api/requests/${requestId}/provider-assignment`,body:JSON.stringify(reserveBody(view,values))};pending.current=write}
   busy.current=true;setStatus('saving');setMessage('');const c=new AbortController();active.current=c
   const saved=parseProviderView(await workflowJson(write.path,c.signal,onSessionExpired,{csrfToken,body:write.body}),requestId);c.signal.throwIfAborted()
   pending.current=null;setView(saved);setValues({});setRevising(false);setStatus('success')
   setMessage(saved.resolution?'Seat recorded from the uploaded evidence. The operation is closed and no longer holds a reservation. Nothing was sent to the provider.':saved.operation?'Capacity reserved. Nothing was sent to the provider; access exists only after a verified provider read.':'Mapping published. No capacity is reserved yet.')
  }catch(e){if(e instanceof WorkflowError&&[400,401,403,404,409,422].includes(e.status))pending.current=null;setMessage(refusalText(e));setStatus('error')}finally{busy.current=false}
 }
 const m=view?.mapping,op=view?.operation,done=view?.resolution,google=view?.provider_capability==='google_workspace'
 const gap=!view?'':resolvable?(view.source_documents.length?'':'No uploaded Approval document is tagged to this request. Upload evidence of the seat at the provider, observed after this operation was held, before resolving.'):view.provider_capability==='adobe'?REFUSALS.ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE!:!dispatchable?'No provider administration capability is recorded for this product. Use the existing manual seat evidence entry.'
  :mode==='mapping'&&!view.source_documents.length?'No uploaded Approval document is tagged to this request. Upload the mapping source before publishing.':''
 return <RecordContent columns={["Operation","State","Attempts","Mapping","Updated"]} openText="Open provider assignment" emptyMessage="No provider assignment recorded." view={mode==='detail'||gap?'detail':'form'}
  title="Provider assignment" subtitle="Publish the source-backed provider mapping, then reserve capacity. A reservation is not access: a seat is recorded only after a verified provider read." status={status} message={message}
  facts={view?[{label:'Request',value:view.request_id},{label:'Software product',value:view.product_id},{label:'Recipient',value:view.person_id},{label:'Recorded provider capability',value:view.provider_capability??'Not recorded'},
   ...(gap?[{label:'Unavailable',value:gap}]:[]),...(parked?[{label:'Reservation unavailable',value:DISPATCH_OFF}]:[]),
   ...(m?[{label:op?'Mapping this operation was reserved on':'Published mapping',value:m.mapping_id},{label:'Provider tenant',value:m.target.tenant_id},{label:'Provider user',value:m.target.user_id},{label:'Expected provider identity',value:m.expected_identity},{label:'Mapping source document',value:m.source_document_id},{label:'Source SHA-256',value:m.source_sha256},{label:'Mapping reason',value:m.reason},{label:'Published by',value:m.actor_person_id},{label:'Published at',value:m.recorded_at},
    ...(view.head_mapping_id&&view.head_mapping_id!==m.mapping_id?[{label:'Later corrected mapping (not used by this operation)',value:view.head_mapping_id}]:[])]:[{label:'Published mapping',value:'None. No tenant, user or product identity is inferred.'}]),
   ...(op?[{label:'Operation',value:op.operation_id},{label:'Execution state',value:coded(op.state_code,op.state_alias)},{label:'Attempts',value:String(op.attempt_count)},{label:'Reserved by',value:op.reserved_by_person_id},{label:'Reserved at',value:op.created_at},{label:'Next attempt',value:op.next_attempt_at??'Not scheduled'},{label:'Lease until',value:op.lease_until??'No live lease'},
    {label:'Execution',value:op.state_code===1550?'Verified by provider read; the seat is recorded.':op.state_code===1560?'Closed by an operator from uploaded evidence; the seat is recorded. ITAM made no verified provider read.':op.state_code===1540?'Held for explicit reconciliation. The capacity obligation is retained.':view.dispatch_enabled?'Reserved capacity only. Access exists only after the provider worker records a verified read.':'Reserved capacity only. The provider worker is disabled; nothing will be dispatched until it is enabled with credentials.'}]:[]),
   ...(done?[{label:'Resolution',value:`${done.resolution_code} · accepted as assigned`},{label:'Seat identity mapping',value:done.mapping_id},{label:'Evidence document',value:done.evidence_document_id},{label:'Evidence SHA-256',value:done.evidence_sha256},{label:'Seat event',value:done.seat_event_id},{label:'Resolution reason',value:done.reason},{label:'Resolved by',value:done.actor_person_id},{label:'Resolved at',value:done.recorded_at}]:[])]:[]}
  events={view?.attempts.map(a=>({id:a.attempt_id,label:`Attempt ${a.attempt_number} · ${coded(a.state_code,a.state_alias)}`,detail:observed(a.observation),at:a.recorded_at}))}
  sections={!view||gap||mode==='detail'?[]:(mode==='resolve'?[{id:'resolve',title:'Record the seat the evidence shows',description:'Use this only when uploaded evidence, observed after this operation was held, shows the seat assigned at the provider. It records the seat, completes the request and closes the operation. If the seat is absent or the approval changed, this operation stays held; releasing it is not available.',fields:[
    field(values,'document_id','Evidence document','select',{required:true,options:view.source_documents.map(d=>({value:d.document_id,label:`${d.file_name} · ${d.sha256.slice(0,12)}`}))}),
    field(values,'mapping_id','Provider identity the evidence shows','select',{required:true,options:view.resolution_mappings.map(x=>({value:x.mapping_id,label:`${x.expected_identity} · ${x.mapping_id===op?.mapping_id?'reserved mapping':'corrected mapping'}`}))}),
    field(values,'reason','What the evidence shows','textarea',{required:true}),field(values,'evidence_confirmed','The evidence shows this seat assigned to this recipient at the provider','checkbox',{required:true})]}]
   :mode==='mapping'?[{id:'mapping',title:m?'Publish a corrected mapping':'Publish provider mapping',description:'Enter identifiers exactly as the uploaded approval document states them. Credentials are never entered here.',fields:[
    field(values,'document_id','Mapping source document','select',{required:true,options:view.source_documents.map(d=>({value:d.document_id,label:`${d.file_name} · ${d.sha256.slice(0,12)}`}))}),
    field(values,'tenant_id',google?'Google customer ID':'Microsoft tenant ID','text',{required:true}),field(values,'user_id',google?'Google immutable user ID':'Microsoft user object ID','text',{required:true}),
    ...(google?[field(values,'vendor_product_id','Google licensing product ID','text',{required:true})]:[]),field(values,'sku_id',google?'Google SKU ID':'Microsoft SKU ID','text',{required:true}),
    ...(google?[]:[field(values,'disabled_plans','Disabled service plan IDs (comma separated, optional)','text')]),
    field(values,'reason','Mapping reason','textarea',{required:true}),field(values,'source_confirmed','I compared every identifier with the source document','checkbox',{required:true})]}]
   :[{id:'reserve',title:'Reserve assignment capacity',description:'Reserves one owned seat for this approved request under the published mapping. Nothing is sent to the provider.',fields:[field(values,'mapping_confirmed','The published mapping above is correct for this recipient','checkbox',{required:true})]}])
   .map(s=>({...s,fields:s.fields.map(f=>({...f,readOnly:!!pending.current}))}))}
  actions={pending.current?[action('retry','Retry the same attempt',true)]:[...(!gap&&mode==='resolve'?[action('save','Record seat as assigned',true)]:[]),...(!gap&&mode==='mapping'?[action('save','Publish mapping',true)]:[]),...(mode==='reserve'?[action('save','Reserve assignment',true),action('revise','Publish a corrected mapping')]:[]),...(parked?[action('revise','Publish a corrected mapping')]:[]),action('reload','Reload provider assignment')]}
  onAction={id=>{if(id==='save'||id==='retry')void save();else if(id==='revise'&&!busy.current){setValues({});setRevising(true)}else void read()}} onSubmit={!gap&&mode!=='detail'?()=>{void save()}:undefined}
  onFieldChange={(id,value)=>{if(!pending.current&&!busy.current)setValues(v=>({...v,[id]:value}))}} onBack={!pending.current&&!busy.current?onBack:undefined}/>
}
