// rigor: small — continuation of the already-governed claude-finance swarm
// lane (root-feedback.md, 2026-09-08, Astra rejection: "Use existing
// approved RecordContent list/detail/form for actual budget records as
// root-feedback already authorized. Do not ship S13 sample literals, no
// generated/design edits, no claimed regeneration prerequisite."). This
// supersedes the earlier S13Finance-subclass version, which root rejected:
// that approach could not reach S13's baked-JSX literals without editing
// or regenerating the design pack, and leaked every un-overridden
// renderVals() key as live-looking sample data. This file does not import
// or touch S13Finance at all.
//
// Built on ProcurementWorkspace.tsx's skeleton: a function component
// holding real state, real workflowJson() reads/writes, rendered through
// RecordContent — the same generic five-column list/detail/form surface
// every other live screen in this directory uses.

import * as React from 'react'
import RecordContent from './RecordContent'
import FinancePublicationWorkspace from './FinancePublicationWorkspace'
import { action, type FormValues } from './workflow-content'
import { workflowJson } from './workflow-api'
import { estateWhen } from './estate-read'
import { parseFinanceBudgetLines, financeBudgetRecord, financeFilterForm, financeListPath, financeFailure,
  indiaFyForCalendarDate, indiaCalendarDateFromInstant, FINANCE_COLUMNS, type FinanceRecord } from './finance-content'

type Props = { csrfToken: string; roleCodes: readonly number[]; onSessionExpired?: () => void }
type Filters = { fy: string; quarter: string; location: string }
type State = { mode: 'list' | 'detail' | 'publication'; status: 'loading' | 'ready' | 'error'; message: string;
  filters: Filters; filterValues: FormValues; rows: readonly FinanceRecord[]; record: FinanceRecord | null; computedAt: string | null }
const initialFilters = (): Filters => ({fy:String(indiaFyForCalendarDate(indiaCalendarDateFromInstant(new Date()))),quarter:'',location:''})

function FinanceSurface({csrfToken,roleCodes,onSessionExpired}:Props):React.ReactElement {
  const [state,setState]=React.useState<State>({mode:'list',status:'loading',message:'',filters:initialFilters(),filterValues:initialFilters(),rows:[],record:null,computedAt:null})
  const current=React.useRef(state), active=React.useRef<AbortController|null>(null)
  const update=(patch:Partial<State>)=>{current.current={...current.current,...patch};setState(current.current)}
  const read=async(filters=current.current.filters)=>{
    active.current?.abort();const c=new AbortController();active.current=c
    update({mode:'list',status:'loading',message:'',filters,rows:[],record:null,computedAt:null})
    try{const rows=parseFinanceBudgetLines(await workflowJson(financeListPath(filters),c.signal,onSessionExpired)).map(financeBudgetRecord)
      c.signal.throwIfAborted();update({rows,status:'ready',computedAt:new Date().toISOString()})}
    catch(error){if(!c.signal.aborted)update({status:'error',message:financeFailure(error)})}
  }
  React.useEffect(()=>{void read();return()=>active.current?.abort()},[])
  const s=state
  if(s.mode==='publication')return React.createElement(FinancePublicationWorkspace,{csrfToken,roleCodes,onSessionExpired,budget:s.record?.raw??null,onBack:()=>{void read()}})
  const apply=()=>{const v=current.current.filterValues;void read({fy:String(v.fy??''),quarter:String(v.quarter??''),location:String(v.location??'')})}
  return React.createElement(RecordContent,{view:s.mode==='list'?'list':'detail',listFilters:s.mode==='list',
    title:s.mode==='detail'&&s.record?s.record.title:'Budget lines',subtitle:s.mode==='list'?`Financial year ${s.filters.fy}. ${s.status==='ready'?`${s.rows.length} records.`:''}`:'',
    status:s.status,message:s.message,columns:FINANCE_COLUMNS,openText:'Open budget line',emptyMessage:'No budget lines were returned for this financial year. Unloaded periods are absent, not zero-value rows.',
    rows:s.mode==='list'?s.rows.map(r=>({id:r.id,cells:r.cells})):[],facts:s.mode==='detail'?s.record?.facts??[]:s.computedAt?[{label:'Read at',value:estateWhen(s.computedAt)}]:[],
    sections:s.mode==='list'?financeFilterForm(s.filterValues):[],
    actions:[action('publication',s.mode==='detail'?'Source evidence and superseding':'Finance sources and publication',true),
      ...(s.mode==='list'?[action('apply','Apply filters'),action('clear','Clear filters')]:[]),...(s.status==='error'?[action('retry','Retry read')]:[])],
    onAction:id=>{if(s.status==='loading')return
      if(id==='publication'){active.current?.abort();update({mode:'publication',message:''})}
      else if(id==='apply')apply()
      else if(id==='clear'){const filters=initialFilters();update({filterValues:filters});void read(filters)}
      else if(id==='retry')void read()
    },
    onOpenRecord:id=>{const record=current.current.rows.find(r=>r.id===id);if(record)update({mode:'detail',record,status:'ready',message:''})},
    onFieldChange:(id,value)=>update({filterValues:{...current.current.filterValues,[id]:value}}),onSubmit:s.mode==='list'?apply:undefined,
    onBack:s.mode==='detail'?()=>{void read()}:undefined,onRefresh:s.mode==='list'?()=>{void read()}:undefined,
  })
}
export default function FinanceWorkspace(props:Props):React.ReactElement{return React.createElement(FinanceSurface,props)}
