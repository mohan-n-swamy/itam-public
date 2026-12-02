import * as React from 'react'
import RecordContent from './RecordContent'
import {action} from './workflow-content'
import {object,uuid,instant,workflowJson,WorkflowError,failureText} from './workflow-api'
import {paiseToRupees} from './finance-content'

// C60. The evaluation informs the Finance approver; it never decides. Absent figures render as the named gap, never zero.
const OUTCOME:Record<number,string>={5110:'Within budget',5120:'Breach',5130:'Budget unavailable'}
const PAISE=['unit_price_paise','budget_paise','actual_paise','committed_paise','remaining_before_paise','remaining_after_paise'] as const
export type BreachEvaluation={evaluation_id:string;request_id:string;leg_event_id:string;outcome_code:5110|5120|5130;missing_inputs:string[];fy:number;quarter:number;category_code:number|null;location:string|null;
 sku_code:number|null;currency:'INR';actor_person_id:string;audit_event_id:string;evaluated_at:string}&Record<typeof PAISE[number],string|null>
export type BreachView={request_id:string;request_state_code:number;leg_event_id:string|null;can_evaluate:boolean;evaluations:BreachEvaluation[]}
const leg=(value:unknown):value is string=>typeof value==='string'&&/^[1-9][0-9]{0,17}$/.test(value)
export function parseBreachEvaluation(value:unknown,requestId:string):BreachEvaluation {
 const r=object(value),decided=r.outcome_code===5110||r.outcome_code===5120
 const ok=uuid(r.evaluation_id)&&uuid(r.audit_event_id)&&r.request_id===requestId&&leg(r.leg_event_id)&&instant(r.evaluated_at)&&typeof r.actor_person_id==='string'&&!!r.actor_person_id&&r.currency==='INR'
  &&(decided||r.outcome_code===5130)&&Array.isArray(r.missing_inputs)&&r.missing_inputs.every(m=>typeof m==='string'&&!!m.trim())&&(r.missing_inputs.length===0)===decided
  &&Number.isInteger(r.fy)&&[1,2,3,4].includes(r.quarter as number)&&(r.category_code===null||Number.isInteger(r.category_code))&&(r.location===null||typeof r.location==='string')&&(r.sku_code===null||Number.isInteger(r.sku_code))
  &&PAISE.every(k=>r[k]===null||typeof r[k]==='string'&&/^-?(0|[1-9][0-9]{0,18})$/.test(r[k] as string))
 if(!ok)throw Error('Budget evaluation could not be confirmed.')
 if(decided){
  if(PAISE.some(k=>r[k]===null)||r.category_code===null||r.location===null)throw Error('Budget evaluation figures are incomplete.')
  const n=(k:typeof PAISE[number])=>BigInt(r[k] as string),before=n('budget_paise')-n('actual_paise')-n('committed_paise'),after=before-n('unit_price_paise')
  if(before!==n('remaining_before_paise')||after!==n('remaining_after_paise')||(after<0n)!==(r.outcome_code===5120))throw Error('Budget evaluation figures do not reconcile.')
 }
 return r as BreachEvaluation
}
export function parseBreachView(value:unknown,requestId:string):BreachView {
 const r=object(value)
 if(r.request_id!==requestId||!Number.isInteger(r.request_state_code)||!(r.leg_event_id===null||leg(r.leg_event_id))||typeof r.can_evaluate!=='boolean'||r.can_evaluate&&r.leg_event_id===null||!Array.isArray(r.evaluations))throw Error('Budget evaluation response does not match this request.')
 return {...(r as BreachView),evaluations:r.evaluations.map(e=>parseBreachEvaluation(e,requestId))}
}
const money=(value:string|null)=>value===null?'Not available':value.startsWith('-')?`-${paiseToRupees(value.slice(1))}`:paiseToRupees(value)
export function breachFacts(view:BreachView):{label:string;value:string}[] {
 const e=view.evaluations[0]
 if(!e)return [{label:'Budget evaluation',value:view.leg_event_id?'No evaluation is recorded for this request.':'The request is not at the Finance approval leg and has no recorded evaluation.'}]
 return [{label:'Outcome',value:`${e.outcome_code} · ${OUTCOME[e.outcome_code]}`},
  {label:'Evaluated for this Finance leg',value:view.leg_event_id===null?'The Finance leg is closed':e.leg_event_id===view.leg_event_id?'Yes':'No. Recorded for an earlier Finance leg'},
  {label:'Budget period',value:`FY${e.fy} Q${e.quarter}`},{label:'Finance category',value:e.category_code===null?'Not available':String(e.category_code)},{label:'Finance location',value:e.location??'Not available'},
  ...e.missing_inputs.map((value,i)=>({label:`Missing input ${i+1}`,value})),
  {label:'Unit price',value:money(e.unit_price_paise)},{label:'Budget',value:money(e.budget_paise)},{label:'Invoiced actual',value:money(e.actual_paise)},{label:'Committed',value:money(e.committed_paise)},
  {label:'Remaining before this request',value:money(e.remaining_before_paise)},{label:'Remaining after this request',value:money(e.remaining_after_paise)},
  {label:'Evaluated by',value:e.actor_person_id},{label:'Evaluated at',value:e.evaluated_at},{label:'Decision',value:'This record informs the Finance approver. It does not approve, reject or block the request.'}]
}
export default function FinanceBreachWorkspace({requestId,csrfToken,onSessionExpired,onBack}:{requestId:string;csrfToken:string;onSessionExpired?:()=>void;onBack:()=>void}){
 const [status,setStatus]=React.useState<'loading'|'ready'|'saving'|'error'|'success'>('loading'),[message,setMessage]=React.useState(''),[view,setView]=React.useState<BreachView|null>(null)
 const pending=React.useRef<string|null>(null),busy=React.useRef(false),active=React.useRef<AbortController|null>(null)
 const read=async()=>{if(pending.current||busy.current)return;active.current?.abort();const c=new AbortController();active.current=c;setStatus('loading');setMessage('');setView(null)
  try{const next=parseBreachView(await workflowJson(`/api/requests/${requestId}/finance-breach`,c.signal,onSessionExpired),requestId);c.signal.throwIfAborted();setView(next);setStatus('ready')
  }catch(e){if(!c.signal.aborted){setMessage(failureText(e));setStatus('error')}}
 }
 React.useEffect(()=>{void read();return()=>active.current?.abort()},[])
 const save=async()=>{if(busy.current)return;let body=pending.current
  try{if(!body){if(!view?.can_evaluate||!view.leg_event_id)throw Error('Reload the request before evaluating.');body=JSON.stringify({idempotency_key:crypto.randomUUID(),expected_leg_event_id:view.leg_event_id});pending.current=body}
   busy.current=true;setStatus('saving');setMessage('');const c=new AbortController();active.current=c
   const saved=parseBreachEvaluation(await workflowJson(`/api/requests/${requestId}/finance-breach`,c.signal,onSessionExpired,{csrfToken,body}),requestId);c.signal.throwIfAborted()
   pending.current=null;setView(v=>v&&{...v,evaluations:[saved,...v.evaluations.filter(e=>e.evaluation_id!==saved.evaluation_id)]});setStatus('success');setMessage('Budget evaluation recorded. The approval decision remains with Finance.')
  }catch(e){if(e instanceof WorkflowError&&[400,401,403,404,409,422].includes(e.status)){pending.current=null;setView(null)}setMessage(failureText(e));setStatus('error')}finally{busy.current=false}
 }
 return <RecordContent columns={["Outcome","Period","Category","Location","Recorded"]} openText="Open evaluation" emptyMessage="No evaluation recorded." view="detail" title="Budget breach evaluation"
  subtitle="Published budget against this request at the Finance approval leg. Missing source inputs are named, never estimated." status={status} message={message}
  facts={view?breachFacts(view):[]}
  events={view?.evaluations.slice(1).map(e=>({id:e.evaluation_id,label:`${e.outcome_code} · ${OUTCOME[e.outcome_code]}`,detail:e.missing_inputs.join('; ')||`Remaining after this request ${money(e.remaining_after_paise)}`,at:e.evaluated_at}))}
  actions={pending.current?[action('retry','Retry the same evaluation',true)]:[...(view?.can_evaluate?[action('save',view.evaluations.length?'Evaluate again':'Evaluate against published budget',true)]:[]),action('reload','Reload evaluation')]}
  onAction={id=>{if(id==='save'||id==='retry')void save();else void read()}} onBack={!pending.current&&!busy.current?onBack:undefined}/>
}
