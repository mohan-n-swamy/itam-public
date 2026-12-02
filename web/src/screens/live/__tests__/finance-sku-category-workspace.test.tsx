import * as React from 'react'
import {beforeEach,expect,it,vi} from 'vitest'
import FinanceSkuCategoryWorkspace from '../FinanceSkuCategoryWorkspace'
import {WorkflowError,workflowJson} from '../workflow-api'

vi.mock('react',async original=>({...await original<typeof React>(),useState:vi.fn(),useRef:vi.fn(),useEffect:vi.fn()}))
vi.mock('../workflow-api',async original=>({...await original<typeof import('../workflow-api')>(),workflowJson:vi.fn()}))
const id='11111111-1111-4111-8111-111111111111', other='22222222-2222-4222-8222-222222222222'
const gap={mapping:null,refusal:'NEEDS_LIVE_WIRE: no Finance SKU-to-category mapping has been published.',publication:{publication_id:id,categories:[{category_code:7,source_account_code:'SYN-7',label:'Synthetic category'}]},
  skus:[{sku_code:3,active:true,spec_text:'Synthetic SKU'}],unmapped_sku_codes:[],actor_person_id:'ORG-1',allowed_operations:['publish_sku_category_mapping'],max_rows:1000}
const current={...gap,refusal:null,mapping:{mapping_id:other,mapping_number:'1',previous_mapping_id:null,publication_id:id,source_id:id,document_id:other,source_sha256:'a'.repeat(64),actor_person_id:'ORG-1',
  audit_event_id:other,recorded_at:'2026-09-21T10:00:00.000Z',mappings:[{sku_code:3,category_code:7}]}}
const settle=async()=>{await new Promise(resolve=>setTimeout(resolve,0))}
function mount(chosen=true){
  let state:unknown;let index=0;const refs:{current:unknown}[]=[]
  vi.mocked(React.useEffect).mockImplementationOnce(effect=>{effect()})
  vi.mocked(React.useState).mockImplementation((initial?:unknown)=>{state??=initial;return[state,(next:unknown)=>{state=next}] as ReturnType<typeof React.useState>})
  vi.mocked(React.useRef).mockImplementation((initial:unknown)=>refs[index++]??(refs[index-1]={current:initial}))
  return()=>{index=0;return FinanceSkuCategoryWorkspace({csrfToken:'csrf',source:chosen?{source_id:id,title:'Source'}:null,document:chosen?{id:other,name:'Approval.pdf'}:null,onBack:vi.fn()}).props as {
    onAction(id:string):void;onOpenRecord(id:string):void;onFieldChange?: (id:string,value:string)=>void;onSubmit?:()=>void;onBack?:()=>void;view:string;emptyMessage:string;rows:{id:string}[];
    actions:{id:string}[];facts:{label:string;value:string}[];sections:{fields:{readOnly:boolean}[]}[];message:string}}
}
const fill=(render:ReturnType<typeof mount>)=>{render().onAction('publish');render().onFieldChange!('reason','Approval');render().onFieldChange!('mappings','3\t7')}
beforeEach(()=>{vi.resetAllMocks();vi.mocked(workflowJson).mockResolvedValue(gap)})
it('renders the unpublished gap as a refusal with no rows, and hides publication from readers',async()=>{
  const render=mount();render();await settle()
  expect(render().rows).toEqual([]);expect(render().emptyMessage).toMatch(/^NEEDS_LIVE_WIRE/);expect(render().facts[0].value).toMatch(/^NEEDS_LIVE_WIRE/);expect(render().actions.map(v=>v.id)).toEqual(['publish'])
  vi.mocked(workflowJson).mockResolvedValue({...gap,allowed_operations:[]})
  const reader=mount();reader();await settle();expect(reader().actions).toEqual([]);reader().onAction('publish');expect(reader().view).toBe('list')
})
it('lists the current mapping and opens one row',async()=>{
  vi.mocked(workflowJson).mockResolvedValue(current)
  const render=mount();render();await settle();expect(render().rows.map(v=>v.id)).toEqual(['3'])
  render().onOpenRecord('3');expect(render().view).toBe('detail');expect(render().facts[0]).toEqual({label:'SKU code',value:'SKU 3'})
})
it('requires the chosen source and Approval document before the form opens',async()=>{
  const render=mount(false);render();await settle();render().onAction('publish')
  expect(render().view).toBe('list');expect(render().message).toMatch(/choose a Finance source/)
})
it('keeps the exact attempt after an uncertain outcome, locks fields and blocks navigation',async()=>{
  const render=mount();render();await settle();fill(render)
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(503,'Unavailable','Uncertain outcome'))
  render().onSubmit!();await settle()
  const first=vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body
  expect(JSON.parse(String(first))).toMatchObject({source_id:id,document_id:other,publication_id:id,expected_mapping_id:null,mappings:[{sku_code:3,category_code:7}]})
  expect(render().actions.map(v=>v.id)).toEqual(['retry']);expect(render().onFieldChange).toBeUndefined();expect(render().onBack).toBeUndefined()
  expect(render().sections[0].fields.every(v=>v.readOnly)).toBe(true)
  vi.mocked(workflowJson).mockResolvedValueOnce({operation:'publish_sku_category_mapping',mapping_id:id,audit_event_id:other,recorded_at:'2026-09-21T10:00:00.000Z'})
  render().onAction('retry');await settle()
  expect(vi.mocked(workflowJson).mock.calls.at(-1)![3]!.body).toBe(first);expect(render().actions.map(v=>v.id)).toEqual(['reload'])
})
it('treats a malformed receipt instant as unconfirmed and a 409 as reload-only',async()=>{
  const render=mount();render();await settle();fill(render)
  vi.mocked(workflowJson).mockResolvedValueOnce({operation:'publish_sku_category_mapping',mapping_id:id,audit_event_id:other,recorded_at:'2026-09-21 10:00:00'})
  render().onSubmit!();await settle();expect(render().actions.map(v=>v.id)).toEqual(['retry'])
  const stale=mount();stale();await settle();fill(stale)
  vi.mocked(workflowJson).mockRejectedValueOnce(new WorkflowError(409,'FinanceSkuCategoryRefusedError','Finance SKU-to-category mapping changed; reload before publishing'))
  stale().onSubmit!();await settle();expect(stale().actions.map(v=>v.id)).toEqual(['reload']);expect(stale().onFieldChange).toBeUndefined()
})
