import { describe,it,expect,vi } from 'vitest';
import Fastify from 'fastify';
import { authorizeRoute } from '../../services/access-policy.js';
import { registerProviderAssignmentRoutes } from '../routes/provider-assignment-routes.js';
import { ProviderAssignmentRefused } from '../../services/provider-assignment-execution.js';
import { RequestConflictError } from '../../services/request-workflow.js';
const id='00000000-0000-4000-8000-000000000001',mappingId='00000000-0000-4000-8000-000000000002';
const empty={request_id:id,product_id:'p',person_id:'ORG-1',provider_capability:null,head_mapping_id:null,mapping:null,source_documents:[],operation:null,resolution_mappings:[],resolution:null,attempts:[]};
const full={...empty,provider_capability:'google_workspace',head_mapping_id:mappingId,
  mapping:{mapping_id:mappingId,previous_mapping_id:null,target:{provider:'google_workspace',tenant_id:'t',user_id:'u',product_id:'gp',sku_id:'s'},expected_identity:'u/gp/s',
    source_document_id:id,source_sha256:'a'.repeat(64),reason:'source',actor_person_id:'it',recorded_at:'2026-09-20T00:00:00.000Z'},
  source_documents:[{document_id:id,file_name:'approval.pdf',sha256:'a'.repeat(64)}],
  operation:{operation_id:id,mapping_id:mappingId,state_code:1510,state_alias:'reserved',attempt_count:0,reserved_by_person_id:'it',lease_until:null,next_attempt_at:null,
    created_at:'2026-09-20T00:00:00.000Z',updated_at:'2026-09-20T00:00:00.000Z'},
  attempts:[{attempt_id:id,attempt_number:0,state_code:1510,state_alias:null,observation:{mapping_id:mappingId,nested:{kept:true}},recorded_at:'2026-09-20T00:00:00.000Z'}]};
function server(store:Partial<Record<'read'|'publishMapping'|'reserve'|'resolve',ReturnType<typeof vi.fn>>>,resolvePerson=async()=> 'actual-it',dispatchEnabled=true) {
  const app=Fastify(),assignments={read:vi.fn(),publishMapping:vi.fn(),reserve:vi.fn(),resolve:vi.fn(),...store};
  registerProviderAssignmentRoutes(app,{resolvePerson,assignments:assignments as never,dispatchEnabled});return {app,assignments};
}
describe('provider assignment route boundary',()=>{
  it('serializes every declared field, keeps nulls null and never caches',async()=>{
    for(const body of [empty,full]){
      const {app}=server({read:vi.fn().mockResolvedValue({...body,undeclared:'dropped'})});
      const response=await app.inject(`/api/requests/${id}/provider-assignment`);
      expect(response.statusCode).toBe(200);expect(response.headers['cache-control']).toBe('no-store');expect(response.json()).toEqual({...body,dispatch_enabled:true});await app.close();
    }
  });
  it('rejects an unauthenticated caller before any read or write',async()=>{
    const {app,assignments}=server({},async()=>{throw Error('no session');});
    expect((await app.inject(`/api/requests/${id}/provider-assignment`)).statusCode).toBe(401);
    expect((await app.inject({method:'POST',url:`/api/requests/${id}/provider-assignment`,payload:{mapping_id:mappingId,expected_state_code:250}})).statusCode).toBe(401);
    expect((await app.inject({method:'POST',url:`/api/requests/${id}/provider-mapping`,payload:{}})).statusCode).toBe(401);
    for(const fn of Object.values(assignments))expect(fn).not.toHaveBeenCalled();await app.close();
  });
  it('binds the authenticated actor and the path request; a forged request or actor in the body is refused',async()=>{
    const {app,assignments}=server({publishMapping:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue(full)});
    const command={idempotency_key:mappingId,expected_mapping_id:null,document_id:id,target:full.mapping.target,reason:'source'};
    const ok=await app.inject({method:'POST',url:`/api/requests/${id}/provider-mapping`,payload:command});
    expect(ok.statusCode).toBe(200);expect(assignments.publishMapping).toHaveBeenCalledWith('actual-it',{...command,request_id:id});
    for(const forged of [{...command,request_id:mappingId},{...command,actor_person_id:'forged'}]){
      const refused=await app.inject({method:'POST',url:`/api/requests/${id}/provider-mapping`,payload:forged});
      expect(refused.statusCode).toBe(400);expect(refused.json().message).toBe('INVALID_COMMAND');
    }
    expect(assignments.publishMapping).toHaveBeenCalledTimes(1);await app.close();
  });
  it('reserves only at approved state 250 with a recorded mapping id; bad input is 4xx, never 500',async()=>{
    const {app,assignments}=server({reserve:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue(full)});
    const post=(payload:unknown,url=`/api/requests/${id}/provider-assignment`)=>app.inject({method:'POST',url,payload:payload as object});
    expect((await post({mapping_id:mappingId,expected_state_code:250})).statusCode).toBe(200);
    expect(assignments.reserve).toHaveBeenCalledWith('actual-it',id,mappingId);
    for(const bad of [{mapping_id:mappingId,expected_state_code:260},{mapping_id:'not-a-uuid',expected_state_code:250},{mapping_id:mappingId},{mapping_id:mappingId,expected_state_code:250,operation:'software_assign'},[]])
      expect((await post(bad)).statusCode).toBe(400);
    expect((await post({mapping_id:mappingId,expected_state_code:250},'/api/requests/not-a-uuid/provider-assignment')).statusCode).toBe(400);
    expect(assignments.reserve).toHaveBeenCalledTimes(1);await app.close();
  });
  it('refuses a new reservation while the dispatcher gate is off, after authorization, and still replays an existing one',async()=>{
    const payload={mapping_id:mappingId,expected_state_code:250},url=`/api/requests/${id}/provider-assignment`;
    const on=server({reserve:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue({...full,operation:null,attempts:[]})});
    expect((await on.app.inject({method:'POST',url,payload})).statusCode).toBe(200);expect(on.assignments.reserve).toHaveBeenCalledTimes(1);await on.app.close();
    const off=server({reserve:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue({...full,operation:null,attempts:[]})},undefined,false);
    const refused=await off.app.inject({method:'POST',url,payload});
    expect(refused.statusCode).toBe(422);expect(refused.json().message).toBe('PROVIDER_DISPATCH_DISABLED');expect(off.assignments.reserve).not.toHaveBeenCalled();
    expect((await off.app.inject(url)).json().dispatch_enabled).toBe(false);
    expect((await off.app.inject({method:'POST',url:`/api/requests/${id}/provider-mapping`,payload:{idempotency_key:mappingId,expected_mapping_id:null,document_id:id,target:full.mapping.target,reason:'source'}})).statusCode).toBe(200);await off.app.close();
    const denied=server({read:vi.fn().mockRejectedValue(new ProviderAssignmentRefused('REQUEST_OPERATOR_REQUIRED',403))},undefined,false);
    expect((await denied.app.inject({method:'POST',url,payload})).statusCode).toBe(403);await denied.app.close();
    const replay=server({reserve:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue(full)},undefined,false);
    expect((await replay.app.inject({method:'POST',url,payload})).statusCode).toBe(200);expect(replay.assignments.reserve).toHaveBeenCalledTimes(1);await replay.app.close();
  });
  it('resolution binds actor and path request, declares every resolved field, stays open with dispatch off and keeps bad input 4xx',async()=>{
    const held={...full,operation:{...full.operation,state_code:1560,state_alias:'reconciled_assigned'},resolution_mappings:[{mapping_id:mappingId,expected_identity:'u/gp/s'}],
      resolution:{resolution_id:mappingId,resolution_code:10,mapping_id:mappingId,evidence_document_id:id,evidence_sha256:'b'.repeat(64),seat_event_id:id,reason:'console export',actor_person_id:'actual-it',recorded_at:'2026-09-21T00:00:00.000Z'}};
    const {app,assignments}=server({resolve:vi.fn().mockResolvedValue({}),read:vi.fn().mockResolvedValue({...held,undeclared:'dropped'})},undefined,false);
    const url=`/api/requests/${id}/provider-assignment/resolution`,command={idempotency_key:mappingId,operation_id:id,expected_state_code:1540,resolution_code:10,mapping_id:mappingId,document_id:id,reason:'console export'};
    const ok=await app.inject({method:'POST',url,payload:command});
    expect(ok.statusCode).toBe(200);expect(ok.headers['cache-control']).toBe('no-store');expect(ok.json()).toEqual({...held,dispatch_enabled:false});
    expect(assignments.resolve).toHaveBeenCalledWith('actual-it',{...command,request_id:id});
    for(const forged of [{...command,request_id:mappingId},{...command,actor_person_id:'forged'},{...command,seat_event_id:id},[]])
      expect((await app.inject({method:'POST',url,payload:forged as object})).statusCode).toBe(400);
    expect((await app.inject({method:'POST',url:'/api/requests/not-a-uuid/provider-assignment/resolution',payload:command})).statusCode).toBe(400);
    expect(assignments.resolve).toHaveBeenCalledTimes(1);await app.close();
    const anonymous=server({},async()=>{throw Error('no session');});
    expect((await anonymous.app.inject({method:'POST',url,payload:command})).statusCode).toBe(401);expect(anonymous.assignments.resolve).not.toHaveBeenCalled();await anonymous.app.close();
    for(const [error,status] of [[new ProviderAssignmentRefused('RESOLUTION_IDEMPOTENCY_CONFLICT',409),409],[new ProviderAssignmentRefused('RECONCILIATION_STATE_1540_REQUIRED',400),400],
      [new ProviderAssignmentRefused('REQUEST_OPERATOR_REQUIRED',403),403],[new ProviderAssignmentRefused('REQUEST_RESOLUTION_EVIDENCE_REQUIRED'),422],[Error('private row value'),500]] as const){
      const refused=server({resolve:vi.fn().mockRejectedValue(error)});const response=await refused.app.inject({method:'POST',url,payload:command});
      expect(response.statusCode).toBe(status);expect(response.body).not.toContain('private row value');await refused.app.close();
    }
  });
  it('maps refusals to their status and hides unexpected failures',async()=>{
    for(const [error,status] of [[new ProviderAssignmentRefused('ASSIGNMENT_CONFLICT',409),409],[new ProviderAssignmentRefused('ADOBE_AUTOASSIGNMENT_VERIFICATION_UNAVAILABLE'),422],
      [new ProviderAssignmentRefused('REQUEST_OPERATOR_REQUIRED',403),403],[new RequestConflictError('not approved'),409],[Object.assign(Error('dup'),{code:'23505'}),409],[Error('private row value'),500]] as const){
      const {app}=server({reserve:vi.fn().mockRejectedValue(error)});
      const response=await app.inject({method:'POST',url:`/api/requests/${id}/provider-assignment`,payload:{mapping_id:mappingId,expected_state_code:250}});
      expect(response.statusCode).toBe(status);expect(response.body).not.toContain('private row value');await app.close();
    }
  });
});
it('central policy keeps every provider route, the read included, to exact request operators',async()=>{
  const db={query:async()=>({rows:[]})};
  for(const [method,url] of [['GET','/api/requests/:requestId/provider-assignment'],['POST','/api/requests/:requestId/provider-assignment'],['POST','/api/requests/:requestId/provider-mapping'],['POST','/api/requests/:requestId/provider-assignment/resolution']] as const)
    for(const [roles,email,allowed] of [[[10],'it@ops.example.org',true],[[70],'staff2@ops.example.org',true],[[70],'other@ops.example.org',false],[[60],'employee@ops.example.org',false],[[50],'finance@ops.example.org',false]] as const)
      expect(await authorizeRoute(db as never,{personId:'ORG-TEXT-1',roles,company_email:email},{method,routeOptions:{url}} as never)).toBe(allowed);
});
