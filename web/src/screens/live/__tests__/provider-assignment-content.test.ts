import {describe,it,expect} from 'vitest'
import {mappingBody,reserveBody,resolveBody,parseProviderView,refusalText,type ProviderView} from '../ProviderAssignmentWorkspace'
import {WorkflowError} from '../workflow-api'
import {parseProviderTarget} from '../../../../../src/services/provider-assignment-execution'
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,at='2026-09-20T00:00:00.000Z'
const base:ProviderView={request_id:id(1),product_id:'product',person_id:'ORG-1',provider_capability:'google_workspace',dispatch_enabled:true,head_mapping_id:null,mapping:null,source_documents:[{document_id:id(2),file_name:'approval.pdf',sha256:'a'.repeat(64)}],operation:null,resolution_mappings:[],resolution:null,attempts:[]}
const google={document_id:id(2),tenant_id:'C0synthetic',user_id:'1001',vendor_product_id:'Google-Apps',sku_id:'1010020020',reason:'Stated in the approval document',source_confirmed:true}
const mapping={mapping_id:id(3),previous_mapping_id:null,target:{provider:'google_workspace',tenant_id:'C0synthetic',user_id:'1001',product_id:'Google-Apps',sku_id:'1010020020'},expected_identity:'1001/Google-Apps/1010020020',source_document_id:id(2),source_sha256:'a'.repeat(64),reason:'r',actor_person_id:'it',recorded_at:at}
describe('provider assignment presentation contract',()=>{
 it('emits a backend-accepted target whose provider comes from the recorded capability, never the form',()=>{
  const body=mappingBody(base,{...google,provider:'adobe',request_id:id(9)},id(4));expect(parseProviderTarget(body.target)).toEqual(body.target);expect(body.target.provider).toBe('google_workspace');expect(body.expected_mapping_id).toBeNull();expect(Object.keys(body).sort()).toEqual(['document_id','expected_mapping_id','idempotency_key','reason','target'])
  const m365=mappingBody({...base,provider_capability:'microsoft_365',mapping},{document_id:id(2),tenant_id:id(5).toUpperCase(),user_id:id(6),sku_id:id(7),disabled_plans:`${id(9)}, ${id(8)}`,reason:'Source',source_confirmed:true},id(4))
  expect(parseProviderTarget(m365.target)).toEqual(m365.target);expect(m365.expected_mapping_id).toBe(id(3));expect((m365.target as {disabled_plans:string[]}).disabled_plans).toEqual([id(8),id(9)])
 })
 it('refuses an untagged document, unconfirmed source, blank or slashed identifiers, Adobe, no capability and an existing operation',()=>{
  expect(mappingBody(base,google,id(4))).toBeTruthy()
  for(const v of [{...google,document_id:id(9)},{...google,source_confirmed:false},{...google,tenant_id:' '},{...google,user_id:'a/b'},{...google,reason:''}])expect(()=>mappingBody(base,v,id(4))).toThrow()
  for(const view of [{...base,provider_capability:'adobe'},{...base,provider_capability:null},{...base,provider_capability:'none'},{...base,operation:{operation_id:id(5),mapping_id:id(3),state_code:1510,state_alias:'reserved',attempt_count:0,reserved_by_person_id:'it',lease_until:null,next_attempt_at:null,created_at:at,updated_at:at}}])expect(()=>mappingBody(view,google,id(4))).toThrow(/Reload/)
 })
 it('reserves only the published head under a matching capability after explicit confirmation',()=>{
  expect(reserveBody({...base,mapping},{mapping_confirmed:true})).toEqual({mapping_id:id(3),expected_state_code:250})
  expect(()=>reserveBody({...base,mapping},{})).toThrow(/Confirm/)
  // A reservation with no dispatcher has no exit: the body is refused before any write is built.
  expect(()=>reserveBody({...base,mapping,dispatch_enabled:false},{mapping_confirmed:true})).toThrow(/worker is disabled/)
  for(const view of [base,{...base,mapping,provider_capability:'microsoft_365'},{...base,provider_capability:'adobe',mapping:{...mapping,target:{...mapping.target,provider:'adobe'}}}])expect(()=>reserveBody(view,{mapping_confirmed:true})).toThrow(/Reload/)
 })
 it('rejects a response for another request, word states, non-ISO instants and attempts without an operation',()=>{
  expect(parseProviderView({...base,mapping},id(1)).mapping?.mapping_id).toBe(id(3))
  const operation={operation_id:id(5),mapping_id:id(3),state_code:1530,state_alias:'retry',attempt_count:1,reserved_by_person_id:'it',lease_until:null,next_attempt_at:at,created_at:at,updated_at:at}
  const attempt={attempt_id:id(6),attempt_number:1,state_code:1530,state_alias:'retry',observation:{status:'pending'},recorded_at:at}
  expect(parseProviderView({...base,mapping,operation,attempts:[attempt]},id(1)).attempts).toHaveLength(1)
  for(const bad of [{...base,request_id:id(9)},{...base,dispatch_enabled:undefined},{...base,dispatch_enabled:'true'},{...base,head_mapping_id:'head'},{...base,head_mapping_id:undefined},{...base,mapping,operation:{...operation,state_code:'retry'}},{...base,mapping,operation:{...operation,state_code:0}},{...base,mapping,operation:{...operation,updated_at:'2026-09-20 00:00:00'}},{...base,attempts:[attempt]},{...base,mapping:{...mapping,recorded_at:1758326400000}}])expect(()=>parseProviderView(bad,id(1))).toThrow(/could not be confirmed/)
 })
 it('builds a resolution only for a 1540 operation from an offered identity, a tagged document and explicit confirmation',()=>{
  const operation={operation_id:id(5),mapping_id:id(3),state_code:1540,state_alias:'reconciliation',attempt_count:2,reserved_by_person_id:'it',lease_until:null,next_attempt_at:null,created_at:at,updated_at:at}
  const held:ProviderView={...base,mapping,head_mapping_id:id(7),operation,resolution_mappings:[{mapping_id:id(3),expected_identity:'1001/Google-Apps/1010020020'},{mapping_id:id(7),expected_identity:'1002/Google-Apps/1010020020'}]}
  const values={document_id:id(2),mapping_id:id(7),reason:'Admin console export shows the licence',evidence_confirmed:true,expected_identity:'forged',resolution_code:'20'}
  expect(resolveBody(held,values,id(4))).toEqual({idempotency_key:id(4),operation_id:id(5),expected_state_code:1540,resolution_code:10,mapping_id:id(7),document_id:id(2),reason:'Admin console export shows the licence'})
  for(const v of [{...values,document_id:id(9)},{...values,mapping_id:id(9)},{...values,evidence_confirmed:false},{...values,reason:' '}])expect(()=>resolveBody(held,v,id(4))).toThrow()
  const resolution={resolution_id:id(4),resolution_code:10,mapping_id:id(7),evidence_document_id:id(2),evidence_sha256:'a'.repeat(64),seat_event_id:id(8),reason:'r',actor_person_id:'it',recorded_at:at}
  for(const view of [base,{...held,operation:{...operation,state_code:1530}},{...held,operation:{...operation,state_code:1560},resolution}])expect(()=>resolveBody(view,values,id(4))).toThrow(/Reload/)
  expect(()=>resolveBody(held,values,'not-a-key')).toThrow(/Reload/)
  // The read is confirmed field by field: 1560 and a resolution parse; a word code, a resolution or offer without an operation do not.
  expect(parseProviderView({...held,operation:{...operation,state_code:1560,state_alias:'reconciled_assigned'},resolution_mappings:[],resolution},id(1)).resolution?.seat_event_id).toBe(id(8))
  for(const bad of [{...held,resolution:{...resolution,resolution_code:'accepted'}},{...held,resolution:{...resolution,recorded_at:'yesterday'}},{...held,resolution_mappings:[{mapping_id:id(3),expected_identity:''}]},{...held,resolution_mappings:undefined},{...base,resolution},{...base,resolution_mappings:held.resolution_mappings}])
   expect(()=>parseProviderView(bad,id(1))).toThrow(/could not be confirmed/)
  expect(refusalText(new WorkflowError(422,'ProviderAssignmentRefused','RESOLUTION_EVIDENCE_PREDATES_RECONCILIATION'))).toMatch(/before this operation was held/)
 })
 it('explains known refusal codes and never echoes free text as a code',()=>{
  expect(refusalText(new WorkflowError(422,'ProviderAssignmentRefused','SOURCE_TERM_REQUIRED'))).toMatch(/Contract document/)
  expect(refusalText(new WorkflowError(422,'ProviderAssignmentRefused','PROVIDER_DISPATCH_DISABLED'))).toMatch(/worker is disabled/)
  expect(refusalText(new WorkflowError(422,'ProviderAssignmentRefused','NEW_CODE'))).toBe('Refused: NEW_CODE')
  expect(refusalText(new WorkflowError(409,'RequestConflictError','Approved state required'))).toBe('Approved state required')
 })
})
