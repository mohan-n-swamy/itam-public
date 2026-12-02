import * as React from 'react'
import {beforeEach,expect,it,vi} from 'vitest'
import FinancePublicationWorkspace from '../FinancePublicationWorkspace'
import {WorkflowError,workflowJson} from '../workflow-api'

vi.mock('react',async original=>({...await original<typeof React>(),useState:vi.fn(),useRef:vi.fn(),useEffect:vi.fn()}))
vi.mock('../workflow-api',async original=>({...await original<typeof import('../workflow-api')>(),workflowJson:vi.fn()}))
const id='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222', at='2026-09-19T00:00:00Z'
const page={publication:null,sources:[],next_cursor:null,budget_evidence:null,actor_person_id:id,allowed_operations:['prepare_source','publish_categories','load_budget_line'],location_options:[]}
const settle=async()=>{await new Promise(resolve=>setTimeout(resolve,0))}
function mount(roleCodes:readonly number[]=[40]){
  let state:unknown;let index=0;const refs:{current:unknown}[]=[]
  vi.mocked(React.useEffect).mockImplementationOnce(effect=>{effect()})
  vi.mocked(React.useState).mockImplementation((initial?:unknown)=>{state??=initial;return[state,(next:unknown)=>{state=next}] as ReturnType<typeof React.useState>})
  vi.mocked(React.useRef).mockImplementation((initial:unknown)=>refs[index++]??(refs[index-1]={current:initial}))
  const back=vi.fn()
  return{back,render:()=>{index=0;return FinancePublicationWorkspace({csrfToken:'csrf',roleCodes,budget:null,onBack:back}).props as {
    onAction(id:string):void;onFieldChange?: (id:string,value:string)=>void;onSubmit?:()=>void;onOpenRecord(id:string):void;onBack?:()=>void;
    actions:{id:string}[];sections:{fields:{readOnly:boolean}[]}[];message:string
  }}}
}
beforeEach(()=>{vi.resetAllMocks();vi.mocked(workflowJson).mockResolvedValue(page)})
it('keeps the exact attempt body and UUID after ambiguous failure and blocks edits/navigation',async()=>{
  const {render}=mount();render();await settle();render().onAction('prepare_source')
  render().onFieldChange!('title','Original source');render().onFieldChange!('reason','Actual approval')
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(503,'Unavailable','Uncertain outcome'))
  render().onSubmit!();await settle()
  const first=vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body
  expect(render().actions.map(v=>v.id)).toEqual(['retry']);expect(render().onFieldChange).toBeUndefined();expect(render().onBack).toBeUndefined()
  expect(render().sections.flatMap(s=>s.fields).every(f=>f.readOnly)).toBe(true)
  vi.mocked(workflowJson).mockResolvedValueOnce({operation:'prepare_source',source_id:id,audit_event_id:other,recorded_at:at})
  render().onAction('retry');await settle()
  expect(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body).toBe(first)
  expect(JSON.parse(first).title).toBe('Original source')
})
it('generates a fresh UUID after a definitive refusal, including unchanged form text',async()=>{
  const {render}=mount();render();await settle();render().onAction('prepare_source');render().onFieldChange!('title','Source');render().onFieldChange!('reason','Approval')
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(422,'FinanceBudgetRefusedError','Rejected'))
  render().onSubmit!();await settle();const first=JSON.parse(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body)
  expect(render().onFieldChange).toBeTypeOf('function')
  vi.mocked(workflowJson).mockResolvedValueOnce({operation:'prepare_source',source_id:id,audit_event_id:other,recorded_at:at})
  render().onSubmit!();await settle();const second=JSON.parse(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body)
  expect(second.title).toBe(first.title);expect(second.idempotency_key).not.toBe(first.idempotency_key)
})
it('preserves an attempt when a successful HTTP response has a malformed receipt',async()=>{
  const {render}=mount();render();await settle();render().onAction('prepare_source');render().onFieldChange!('title','Source');render().onFieldChange!('reason','Approval')
  vi.mocked(workflowJson).mockResolvedValueOnce({operation:'prepare_source'})
  render().onSubmit!();await settle();expect(render().actions.map(v=>v.id)).toEqual(['retry'])
})
it('hides mutation actions based on server authority regardless of Finance navigation visibility',async()=>{
  vi.mocked(workflowJson).mockResolvedValue({...page,allowed_operations:[]})
  const {render}=mount();render();await settle();expect(render().actions.map(v=>v.id)).toEqual(['sources','spend','sku_categories'])
  render().onAction('prepare_source');expect(render().sections).toEqual([])
})
it('uses server source cursors and preserves selected source across paging',async()=>{
  vi.mocked(workflowJson).mockResolvedValue({...page,next_cursor:other,sources:[{source_id:id,title:'Source',created_by_person_id:other,created_at:at}]})
  const {render}=mount();render();await settle();render().onOpenRecord(id);render().onAction('next');await settle()
  expect(vi.mocked(workflowJson).mock.calls.at(-1)![0]).toBe(`/api/finance-portal/publication?after=${other}`)
  expect(render().actions.map(v=>v.id)).toContain('document')
})
it.each([[70,true],[60,false]])('source originals for role %i follow existing document access',async(role,allowed)=>{
  vi.mocked(workflowJson).mockResolvedValue({...page,allowed_operations:[],sources:[{source_id:id,title:'Source',created_by_person_id:'ORG-123',created_at:at}]})
  const {render}=mount([Number(role)]);render();await settle();render().onOpenRecord(id)
  expect(render().actions.some(v=>v.id==='document')).toBe(allowed)
})
