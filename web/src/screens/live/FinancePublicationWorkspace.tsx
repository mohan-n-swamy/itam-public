import * as React from 'react'
import RecordContent from './RecordContent'
import DocumentPicker from './DocumentPicker'
import FinanceSpendWorkspace from './FinanceSpendWorkspace'
import FinanceSkuCategoryWorkspace from './FinanceSkuCategoryWorkspace'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import { financeFailure, financeOperationBody, financePublicationForm, parseFinancePublication, financeBudgetEvidenceFacts, financeBudgetEvidenceSource, financeReceiptFacts,
  type FinanceBudgetLine, type FinanceOperation, type FinancePublicationPage, type FinanceSource } from './finance-content'

type Props = { csrfToken: string; roleCodes: readonly number[]; budget: FinanceBudgetLine | null; onBack(): void; onSessionExpired?: () => void }
type State = { mode: 'home' | 'sources' | FinanceOperation | 'picker' | 'receipt' | 'spend' | 'sku_categories'; status: 'loading' | 'ready' | 'saving' | 'error' | 'success'; message: string;
  page: FinancePublicationPage | null; values: FormValues; source: FinanceSource | null; document: {id:string;name:string;sha256:string}|null;
  cursors:(string|null)[]; pageIndex:number; receipt: Record<string,unknown>|null; needsReload:boolean; pickerScope:{id:string;label:string}|null; pickerReadOnly:boolean }
type Attempt = {operation:FinanceOperation;body:string}

export default function FinancePublicationWorkspace({csrfToken,roleCodes,budget,onBack,onSessionExpired}:Props):React.ReactElement {
  const [state,setState]=React.useState<State>({mode:'home',status:'loading',message:'',page:null,values:{},source:null,document:null,cursors:[null],pageIndex:0,receipt:null,needsReload:false,pickerScope:null,pickerReadOnly:true})
  const current=React.useRef(state), active=React.useRef<AbortController|null>(null), pending=React.useRef<Attempt|null>(null), busy=React.useRef(false)
  const update=(patch:Partial<State>)=>{current.current={...current.current,...patch};setState(current.current)}
  const begin=(status:State['status'])=>{active.current?.abort();const c=new AbortController();active.current=c;update({status,message:''});return c}
  const failure=(error:unknown,c:AbortController)=>{if(!c.signal.aborted)update({status:'error',message:financeFailure(error)+(pending.current?' The result is uncertain. Retry the same attempt; its fields are locked.':'')})}
  const read=async(index=0,cursors:(string|null)[]=[null],mode:'home'|'sources'='home')=>{
    if(busy.current||pending.current)return
    const c=begin('loading');update({mode,pageIndex:index,cursors})
    const q=new URLSearchParams();if(cursors[index])q.set('after',cursors[index]!);if(budget)q.set('budget_line_id',budget.budget_line_id)
    try{const page=parseFinancePublication(await workflowJson(`/api/finance-portal/publication${q.size?`?${q}`:''}`,c.signal,onSessionExpired));c.signal.throwIfAborted();update({page,status:'ready',needsReload:false})}
    catch(error){failure(error,c)}
  }
  React.useEffect(()=>{void read();return()=>active.current?.abort()},[])
  const write=async(attempt:Attempt)=>{
    if(busy.current)return
    busy.current=true;pending.current=attempt;const c=begin('saving')
    try{
      const result=await workflowJson('/api/finance-portal/operations',c.signal,onSessionExpired,{csrfToken,body:attempt.body})
      c.signal.throwIfAborted()
      if(!result||typeof result!=='object'||Array.isArray(result))throw Error('The Finance receipt could not be confirmed.')
      const receipt=result as Record<string,unknown>, expected=attempt.operation==='prepare_source'?'source_id':attempt.operation==='publish_categories'?'publication_id':'budget_line_id'
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if(receipt.operation!==attempt.operation||!uuid.test(String(receipt[expected]))||!uuid.test(String(receipt.audit_event_id))||typeof receipt.recorded_at!=='string'||!Number.isFinite(Date.parse(receipt.recorded_at)))throw Error('The Finance receipt could not be confirmed.')
      pending.current=null
      const command=JSON.parse(attempt.body)
      const source=attempt.operation==='prepare_source'?{source_id:String(receipt.source_id),title:command.title,created_by_person_id:current.current.page!.actor_person_id,created_at:String(receipt.recorded_at)}:current.current.source
      update({mode:'receipt',status:'success',receipt,source,values:{},message:'The operation was recorded. Reload current data before another action.'})
    }catch(error){
      if(error instanceof WorkflowError&&error.status>=400&&error.status<500&&![408,429].includes(error.status)){
        pending.current=null;if(error.status===409)update({needsReload:true})
      }
      failure(error,c)
    }finally{busy.current=false}
  }
  const submit=()=>{
    if(busy.current||current.current.status==='loading')return
    if(pending.current){void write(pending.current);return}
    const s=current.current
    if(!s.page||s.needsReload||!['prepare_source','publish_categories','load_budget_line'].includes(s.mode))return
    try{const operation=s.mode as FinanceOperation;const body=financeOperationBody(operation,s.values,crypto.randomUUID(),s.page,s.source,s.document?.id??null,budget);void write({operation,body})}
    catch(error){update({status:'error',message:financeFailure(error)})}
  }
  const openForm=(operation:FinanceOperation)=>{
    const s=current.current;if(!s.page?.allowed_operations.includes(operation))return
    if(operation!=='prepare_source'&&(!s.source||!s.document)){update({message:'Choose a source below, then choose its Approval document.',status:'error'});return}
    if(operation==='load_budget_line'&&(!s.page.publication||budget?.valid_to)){update({message:'Loading requires a published mapping and an open line for superseding.',status:'error'});return}
    const values:FormValues=operation==='load_budget_line'&&budget?{fy:String(budget.fy),quarter:String(budget.quarter),category_code:String(budget.category_code),location:budget.location,currency:budget.currency,budget_paise:''}:{}
    update({mode:operation,values,status:'ready',message:''})
  }
  const s=state
  const canReadDocuments=roleCodes.some(role=>[40,70].includes(role))
  const budgetSource=financeBudgetEvidenceSource(s.page?.budget_evidence??null)
  if(s.mode==='picker'&&s.pickerScope)return React.createElement(DocumentPicker,{scope:{entityType:70,entityId:s.pickerScope.id,label:s.pickerScope.label},types:[40],csrfToken,onSessionExpired,readOnly:s.pickerReadOnly,
    onBack:()=>update({mode:'home',status:'ready'}),onChoose:d=>{if(s.pickerReadOnly)return;if(d.document_type_code!==40||!d.blob||d.financial)throw Error('Choose an uploaded nonfinancial Approval document.');update({document:{id:d.document_id,name:d.blob.file_name,sha256:d.blob.sha256},mode:'home',status:'ready',message:'Approval document selected for this source.'})}})
  if(s.mode==='sku_categories')return React.createElement(FinanceSkuCategoryWorkspace,{csrfToken,source:s.source,document:s.document,onSessionExpired,onBack:()=>update({mode:'home',status:'ready',message:''})})
  if(s.mode==='spend')return React.createElement(FinanceSpendWorkspace,{csrfToken,source:s.source,document:s.document,onSessionExpired,onBack:()=>update({mode:'home',status:'ready',message:''})})
  const editing=['prepare_source','publish_categories','load_budget_line'].includes(s.mode)
  const actions=pending.current?[action('retry','Retry the same attempt',true)]:s.needsReload?[action('reload','Reload changed data',true)]:s.mode==='receipt'?[action('reload','Reload current data',true)]:editing?[action('submit','Record operation',true)]:[
    ...(s.mode==='home'?[action('sources','Choose Finance source')]:[]),
    ...(s.mode==='home'&&s.page?[action('spend','Actual and committed spend'),action('sku_categories','SKU-to-category mapping')]:[]),
    ...(s.page?.allowed_operations.includes('prepare_source')?[action('prepare_source','Prepare Finance source',true)]:[]),
    ...(s.source&&canReadDocuments?[action('document',s.page?.allowed_operations.length?'Choose Approval document':'View source documents')]:[]),
    ...(s.page?.publication&&canReadDocuments?[action('publication-documents','View publication source documents')]:[]),
    ...(budgetSource&&canReadDocuments?[action('budget-documents','View budget source documents')]:[]),
    ...(s.page?.allowed_operations.includes('publish_categories')?[action('publish_categories','Publish categories and locations')]:[]),
    ...(s.page?.allowed_operations.includes('load_budget_line')&&s.page.publication&&(!budget||budget.valid_to===null)?[action('load_budget_line',budget?'Supersede selected budget line':'Load new budget line')]:[]),
    ...(s.mode==='sources'&&s.pageIndex>0?[action('previous','Previous sources')]:[]),...(s.mode==='sources'&&s.page?.next_cursor?[action('next','Next sources')]:[]),
    ...(s.status==='error'?[action('reload','Retry read')]:[]),
  ]
  const sections=editing&&s.page?financePublicationForm(s.mode as FinanceOperation,s.values,s.page,budget):[]
  if(pending.current||s.needsReload)sections.forEach(section=>section.fields.forEach(field=>field.readOnly=true))
  const publication=s.page?.publication
  const facts=[
    ...(budget?[{label:'Selected budget line',value:budget.budget_line_id},{label:'Budget state',value:budget.valid_to?'Superseded — read only':'Current open line'}]:[]),
    {label:'Selected source',value:s.source?`${s.source.title} · ${s.source.source_id}`:'Choose a source from the list'},
    ...(s.document?[{label:'Selected Approval file',value:s.document.name},{label:'Document ID',value:s.document.id},{label:'File SHA-256',value:s.document.sha256}]:[]),
    ...(publication?[{label:'Current publication',value:publication.publication_id},{label:'Published at',value:estateWhen(publication.published_at)},
      {label:'Publication source',value:publication.source_id},{label:'Publication document',value:publication.document_id},{label:'Publication SHA-256',value:publication.source_sha256},
      {label:'Published categories',value:publication.categories.map(c=>`${c.category_code}: ${c.label} (${c.source_account_code})`).join('; ')},
      {label:'Published locations',value:publication.locations.map(l=>`${l.location}: ${l.location_ids.join(', ')}`).join('; ')}]:[{label:'Publication',value:'No source-backed category and location mapping has been published.'}]),
    ...(s.mode==='publish_categories'?(s.page?.location_options??[]).map(l=>({label:`Actual location · ${l.name}${l.city?` · ${l.city}`:''}`,value:l.location_id})):[]),
    ...(budget?financeBudgetEvidenceFacts(s.page?.budget_evidence??null):[]),
    ...(s.receipt&&s.mode==='receipt'?financeReceiptFacts(s.receipt):[]),
    ...(s.page&&!s.page.allowed_operations.length?[{label:'Access',value:'Read only. Publication and loading require the designated Finance authority.'}]:[]),
  ]
  return React.createElement(RecordContent,{view:editing?'form':s.mode==='sources'?'list':'detail',title:s.mode==='receipt'?'Finance operation receipt':editing?sections[0]?.title??'Finance operation':'Finance sources and publication',
    subtitle:'Source-backed category, location and budget records',status:s.status,message:s.message,columns:['Source','Created by','Created at','Source ID',''],rows:s.mode==='sources'?(s.page?.sources??[]).map(source=>({id:source.source_id,cells:[source.title,source.created_by_person_id,estateWhen(source.created_at),source.source_id,''] as const})):[],
    openText:'Choose source',emptyMessage:'No Finance source records were returned on this page.',facts,sections,actions,
    onOpenRecord:id=>{if(busy.current||pending.current||s.status==='loading')return;const source=current.current.page?.sources.find(v=>v.source_id===id);if(source)update({mode:'home',source,document:null,message:'Source selected. Choose its Approval document.',status:'ready'})},
    onFieldChange:pending.current||s.needsReload?undefined:(id,value)=>{if(!busy.current)update({values:{...current.current.values,[id]:value},message:''})},
    onSubmit:editing?submit:undefined,
    onAction:id=>{
      if(busy.current||current.current.status==='loading')return
      if(id==='retry'||id==='submit'){submit();return}if(pending.current)return
      if(id==='reload'){if(s.needsReload&&s.mode==='load_budget_line')onBack();else void read();return}if(s.needsReload)return
      if(id==='document'&&s.source&&canReadDocuments)update({mode:'picker',status:'ready',pickerScope:{id:s.source.source_id,label:s.source.title},pickerReadOnly:!s.page?.allowed_operations.length})
      else if(id==='publication-documents'&&s.page?.publication&&canReadDocuments)update({mode:'picker',status:'ready',pickerScope:{id:s.page.publication.source_id,label:'Published Finance source'},pickerReadOnly:true})
      else if(id==='budget-documents'&&budgetSource&&canReadDocuments)update({mode:'picker',status:'ready',pickerScope:{id:budgetSource,label:'Budget line source'},pickerReadOnly:true})
      else if(id==='sources')void read(0,[null],'sources')
      else if(id==='sku_categories'&&s.page){active.current?.abort();update({mode:'sku_categories',status:'ready',message:''})}
      else if(id==='spend'&&s.page){active.current?.abort();update({mode:'spend',status:'ready',message:''})}
      else if(['prepare_source','publish_categories','load_budget_line'].includes(id))openForm(id as FinanceOperation)
      else if(id==='previous'&&s.pageIndex>0)void read(s.pageIndex-1,s.cursors,'sources')
      else if(id==='next'&&s.page?.next_cursor)void read(s.pageIndex+1,[...s.cursors.slice(0,s.pageIndex+1),s.page.next_cursor],'sources')
    },
    onBack:pending.current||busy.current?undefined:()=>{if(s.mode==='home')onBack();else void read(s.pageIndex,s.cursors)},
    onRefresh:s.mode==='home'&&!pending.current?()=>{void read(s.pageIndex,s.cursors)}:undefined,
  })
}
