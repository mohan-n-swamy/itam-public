import * as React from 'react'
import RecordContent from './RecordContent'
import {action,field,type FormValues} from './workflow-content'
import {object,uuid,instant,workflowJson,WorkflowError,failureText} from './workflow-api'
import {parseCustodyContext,type CustodyContext} from './custody-content'
import {parseRequest,type RequestRecord} from './request-read'
import {normaliseSerial} from '../../../../src/services/asset-registry'

type Receipt={reservation_id:string;request_id:string;asset_id:string;beneficiary_provisional_id:string;movement_id:string;audit_event_id:string;recorded_at:string}
export function parseReservationReceipt(value:unknown,requestId:string,assetId?:string):Receipt {
 const r=object(value)
 if(!['reservation_id','request_id','asset_id','beneficiary_provisional_id','movement_id','audit_event_id'].every(k=>uuid(r[k]))||r.request_id!==requestId||assetId&&r.asset_id!==assetId||!instant(r.recorded_at))throw Error('Reservation receipt could not be confirmed.')
 return r as Receipt
}
export function selectedJoinerAsset(record:RequestRecord):string|null {
 const pool=[...record.events].reverse().find(e=>e.delta.pool_check)?.delta.pool_check
 if(!pool||typeof pool!=='object')return null
 const value=pool as Record<string,unknown>
 return value.selected_rung===4&&uuid(value.asset_id)?value.asset_id:null
}
export function reservationBody(record:RequestRecord,context:CustodyContext,values:FormValues,key:string){
 const serial=normaliseSerial(String(values.serial_number??'')),reason=String(values.reason??'').trim(),evidence=String(values.sku_match_evidence_ref??'').trim()
 if(record.request.trigger_code!==30||!record.beneficiary?.provisional_id||record.stamp.request_state_code!==250||!record.allowed_actions.includes('execute')||selectedJoinerAsset(record)!==context.asset_id||context.state_code!==110||context.blockers.length||!context.person_issuable||!uuid(key))throw Error('Reload the approved request and available stock before reserving.')
 if(!serial||serial!==normaliseSerial(context.serial_number??'')||values.physically_available!==true||values.sku_matches_confirmed!==true||!reason||reason.length>2000||/[\u0000-\u001f\u007f]/.test(reason)||!evidence||evidence.length>500||record.request.sku_code===null)throw Error('Confirm the physical serial, availability, approved SKU comparison and reason.')
 return {idempotency_key:key,asset_id:context.asset_id,expected_movement_id:context.expected_movement_id,expected_state_code:250,serial_number:serial,physically_available:true,sku_code:record.request.sku_code,sku_matches_confirmed:true,sku_match_evidence_ref:evidence,reason}
}
export default function JoinerReservationWorkspace({requestId,csrfToken,onSessionExpired,onBack}:{requestId:string;csrfToken:string;onSessionExpired?:()=>void;onBack:()=>void}){
 const [status,setStatus]=React.useState<'loading'|'ready'|'saving'|'error'|'success'>('loading'),[message,setMessage]=React.useState(''),[record,setRecord]=React.useState<RequestRecord|null>(null),[context,setContext]=React.useState<CustodyContext|null>(null),[receipt,setReceipt]=React.useState<Receipt|null>(null),[values,setValues]=React.useState<FormValues>({}),[spec,setSpec]=React.useState('')
 const pending=React.useRef<string|null>(null),busy=React.useRef(false),active=React.useRef<AbortController|null>(null)
 const read=async()=>{if(pending.current||busy.current)return;active.current?.abort();const c=new AbortController();active.current=c;setStatus('loading');setMessage('');setContext(null);setReceipt(null)
  try{const r=parseRequest(await workflowJson(`/api/requests/${requestId}`,c.signal,onSessionExpired),requestId);const saved=object(await workflowJson(`/api/requests/${requestId}/reservation`,c.signal,onSessionExpired));if(saved.request_id!==requestId)throw Error('Reservation response does not match this request.')
   let prior:Receipt|null=null;if(saved.reservation!==null){const binding=object(saved.reservation);prior=parseReservationReceipt(binding.receipt,requestId);if(binding.request_id!==requestId||binding.asset_id!==prior.asset_id||binding.beneficiary_provisional_id!==r.beneficiary?.provisional_id||prior.beneficiary_provisional_id!==binding.beneficiary_provisional_id)throw Error('Reservation binding could not be confirmed.')}
   const asset=prior?.asset_id??selectedJoinerAsset(r);let current:CustodyContext|null=null;if(asset&&r.allowed_actions.includes('execute'))current=parseCustodyContext(await workflowJson(`/api/assets/${asset}/custody-context`,c.signal,onSessionExpired),asset)
   let description='';if(!prior&&r.request.sku_code!==null&&r.allowed_actions.includes('execute')){const sku=object(await workflowJson(`/api/catalog/skus/${r.request.sku_code}/current`,c.signal,onSessionExpired));if(sku.sku_code!==r.request.sku_code||sku.active!==true||typeof sku.spec_text!=='string')throw Error('Approved SKU specification could not be confirmed.');description=sku.spec_text}
   c.signal.throwIfAborted();setRecord(r);setReceipt(prior);setContext(current);setSpec(description);setValues({});setStatus('ready')
  }catch(e){if(!c.signal.aborted){setMessage(failureText(e));setStatus('error')}}
 }
 React.useEffect(()=>{void read();return()=>active.current?.abort()},[])
 const save=async()=>{if(busy.current)return;let body=pending.current
  try{if(!body){if(!record||!context)throw Error('Reload current stock first.');body=JSON.stringify(reservationBody(record,context,values,crypto.randomUUID()));pending.current=body}busy.current=true;setStatus('saving');setMessage('');const c=new AbortController();active.current=c
   const saved=parseReservationReceipt(await workflowJson(`/api/requests/${requestId}/reservation`,c.signal,onSessionExpired,{csrfToken,body}),requestId,context?.asset_id);c.signal.throwIfAborted();if(saved.beneficiary_provisional_id!==record?.beneficiary?.provisional_id)throw Error('Reservation beneficiary could not be confirmed.');setReceipt(saved);pending.current=null;setStatus('success');setMessage('Reservation recorded. Physical custody remains at the recorded location.')
  }catch(e){if(e instanceof WorkflowError&&[400,401,403,404,409,422].includes(e.status)){pending.current=null;setContext(null)}setMessage(failureText(e));setStatus('error')}finally{busy.current=false}
 }
 const canReserve=!receipt&&record?.allowed_actions.includes('execute')&&record.stamp.request_state_code===250&&context?.state_code===110&&context.blockers.length===0
 return <RecordContent columns={["Asset","State","Location","Beneficiary","Recorded"]} openText="Open reservation" emptyMessage="No reservation recorded." view={canReserve?'form':'detail'} title="Joiner stock reservation" subtitle="Reserve approved stock for the named joiner. Issue requires reconciliation to the employee record." status={status} message={message}
  facts={[{label:'Request',value:record?.request.request_ref??requestId},{label:'Provisional beneficiary',value:record?.beneficiary?.provisional_id??'Not recorded'},
   ...(context?[{label:'Selected asset',value:context.asset_id},{label:'Registered serial',value:context.serial_number??'Not recorded'},{label:'Current custody state',value:`${String(context.state_code).padStart(4,'0')} · ${context.state_alias}`},{label:'Recorded location',value:context.location_name??context.custodian_location_id??'Not recorded'},{label:'Model',value:context.model??'Not recorded'},{label:'Current blockers',value:context.blockers.join(', ')||'None returned by this read'}]:[]),
   ...(receipt?[{label:'Historical reservation',value:receipt.reservation_id},{label:'Reserved asset',value:receipt.asset_id},{label:'Reservation movement',value:receipt.movement_id},{label:'Recorded at',value:receipt.recorded_at},{label:'Binding status',value:'This receipt records the reservation event. It does not prove current reservation or physical custody.'}]:[{label:'Approved SKU',value:record?.request.sku_code?.toString()??'Not confirmed'},{label:'Approved specification',value:spec||'Not loaded'}])]} 
  sections={canReserve?[{id:'reservation',title:'Physical stock confirmation',description:'Compare the physical unit with the approved specification before confirming.',fields:[field(values,'serial_number','Observed serial number','text',{required:true}),field(values,'physically_available','I physically checked this unit is available','checkbox',{required:true}),field(values,'sku_matches_confirmed','The physical unit matches the approved SKU','checkbox',{required:true}),field(values,'sku_match_evidence_ref','SKU comparison evidence reference','text',{required:true}),field(values,'reason','Reservation reason','text',{required:true})].map(f=>({...f,readOnly:!!pending.current}))}]:[]}
  actions={pending.current?[action('retry','Retry the same reservation',true)]:[...(canReserve?[action('save','Confirm stock reservation',true)]:[]),action('reload','Reload reservation')]}
  onAction={id=>{if(id==='save'||id==='retry')void save();else void read()}} onSubmit={canReserve?()=>{void save()}:undefined}
  onFieldChange={(id,value)=>{if(!pending.current&&!busy.current)setValues(v=>({...v,[id]:value}))}} onBack={!pending.current&&!busy.current?onBack:undefined}/>
}
