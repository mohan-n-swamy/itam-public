import * as React from 'react'
import {beforeEach,expect,it,vi} from 'vitest'
import DocumentPicker from '../DocumentPicker'
import {workflowJson} from '../workflow-api'
vi.mock('react',async original=>({...await original<typeof React>(),useState:vi.fn(),useRef:vi.fn(),useEffect:vi.fn()}))
vi.mock('../workflow-api',async original=>({...await original<typeof import('../workflow-api')>(),workflowJson:vi.fn()}))
const id='11111111-1111-4111-8111-111111111111', docId='22222222-2222-4222-8222-222222222222'
const doc={document_id:docId,document_type_code:40,document_type_alias:'Approval',is_financial:false,vendor_name:'Finance',invoice_number:null,invoice_date:null,vendor_gstin:null,uploaded_by_person_id:'ORG-1',recorded_at:'2026-09-19T00:00:00Z',financial:null,
  tags:[{entity_type_code:70,entity_id:id,entity_type_alias:'Finance source'}],blob:{file_name:'approval.pdf',byte_length:10,content_type:'application/pdf',sha256:'a'.repeat(64),audit_event_id:id}}
const settle=async()=>{await new Promise(resolve=>setTimeout(resolve,0))}
function mount(readOnly?:boolean){let state:unknown;let index=0;const refs:{current:unknown}[]=[];const choose=vi.fn()
  vi.mocked(React.useEffect).mockImplementationOnce(effect=>{effect()})
  vi.mocked(React.useState).mockImplementation((initial?:unknown)=>{state??=initial;return[state,(next:unknown)=>{state=next}] as ReturnType<typeof React.useState>})
  vi.mocked(React.useRef).mockImplementation((initial:unknown)=>refs[index++]??(refs[index-1]={current:initial}))
  return{choose,render:()=>{index=0;return DocumentPicker({scope:{entityType:70,entityId:id,label:'Source'},types:[40],csrfToken:'csrf',onChoose:choose,onBack:()=>undefined,readOnly}).props as {actions:{id:string}[];onAction(id:string):void;onOpenRecord(id:string):void}}}
}
beforeEach(()=>{vi.resetAllMocks();vi.mocked(workflowJson).mockResolvedValue({rows:[doc],next_cursor:null})})
it('read-only viewer permits inspection/download but never upload or command selection',async()=>{
  const {render,choose}=mount(true);render();await settle();expect(render().actions).toEqual([])
  render().onAction('new');expect(render().actions).toEqual([])
  render().onOpenRecord(docId);expect(render().actions.map(v=>v.id)).toEqual(['download'])
  render().onAction('use');expect(choose).not.toHaveBeenCalled()
})
it('default picker retains upload and use actions',async()=>{
  const {render,choose}=mount();render();await settle();expect(render().actions.map(v=>v.id)).toContain('new')
  render().onOpenRecord(docId);expect(render().actions.map(v=>v.id)).toEqual(['use','download'])
  render().onAction('use');expect(choose).toHaveBeenCalledWith(doc)
})
