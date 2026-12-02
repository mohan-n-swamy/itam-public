import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ProviderAssignmentRefused, strictObject, uuid, refuse } from '../../services/provider-assignment-execution.js';
import type { createProviderAssignmentStore } from '../../db/adapters/provider-assignment-sql.js';
import { NoticeWindowAllocationError } from '../../services/licence-engine.js';
import { RequestAccessError, RequestConflictError, RequestInputError } from '../../services/request-workflow.js';

type Store=Pick<ReturnType<typeof createProviderAssignmentStore>,'read'|'publishMapping'|'reserve'|'resolve'>;
const text={type:'string'},nullableText={type:['string','null']},code={type:'integer'};
// Every field is declared: the serializer drops undeclared keys and coerces a bare integer null to 0.
const view={type:'object',additionalProperties:false,required:['request_id','product_id','person_id','provider_capability','dispatch_enabled','head_mapping_id','mapping','source_documents','operation','resolution_mappings','resolution','attempts'],properties:{
  request_id:text,product_id:text,person_id:text,provider_capability:nullableText,dispatch_enabled:{type:'boolean'},head_mapping_id:nullableText,
  mapping:{type:['object','null'],additionalProperties:false,properties:{mapping_id:text,previous_mapping_id:nullableText,target:{type:'object',additionalProperties:true},
    expected_identity:text,source_document_id:text,source_sha256:text,reason:text,actor_person_id:text,recorded_at:nullableText}},
  source_documents:{type:'array',items:{type:'object',additionalProperties:false,properties:{document_id:text,file_name:text,sha256:text}}},
  operation:{type:['object','null'],additionalProperties:false,properties:{operation_id:text,mapping_id:text,state_code:code,state_alias:nullableText,attempt_count:code,
    reserved_by_person_id:text,lease_until:nullableText,next_attempt_at:nullableText,created_at:nullableText,updated_at:nullableText}},
  resolution_mappings:{type:'array',items:{type:'object',additionalProperties:false,properties:{mapping_id:text,expected_identity:text}}},
  resolution:{type:['object','null'],additionalProperties:false,properties:{resolution_id:text,resolution_code:code,mapping_id:text,evidence_document_id:text,
    evidence_sha256:text,seat_event_id:text,reason:text,actor_person_id:text,recorded_at:nullableText}},
  attempts:{type:'array',items:{type:'object',additionalProperties:false,properties:{attempt_id:text,attempt_number:code,state_code:code,state_alias:nullableText,
    observation:{type:'object',additionalProperties:true},recorded_at:nullableText}}}}};

/** Operator mount for C57. Nothing here dispatches to a provider: publish and reserve are local,
 * source-bound writes; execution belongs to the separately gated provider-assignment-run job.
 * A reservation holds a seat and locks the request until that job settles it, so while the job's gate is
 * off (dispatchEnabled false) reserve is refused; a mapping holds nothing and stays publishable. */
export function registerProviderAssignmentRoutes(app:FastifyInstance,deps:{resolvePerson(request:FastifyRequest):Promise<string>;assignments:Store;dispatchEnabled:boolean}):void {
  const read=async(actor:string,requestId:string)=>({...await deps.assignments.read(actor,requestId),dispatch_enabled:deps.dispatchEnabled});
  const run=async(request:FastifyRequest,reply:FastifyReply,work:(actor:string)=>Promise<unknown>)=>{
    reply.header('Cache-Control','no-store');let actor:string;
    try{actor=await deps.resolvePerson(request);}catch{return reply.code(401).send({error:'unauthenticated'});}
    try{return await work(actor);}catch(error){
      const status=error instanceof ProviderAssignmentRefused?error.statusCode:error instanceof RequestAccessError?403:error instanceof RequestConflictError?409:
        error instanceof RequestInputError||error instanceof NoticeWindowAllocationError?422:null;
      if(status)return reply.code(status).send({error:(error as Error).constructor.name,message:(error as Error).message});
      if((error as {code?:string})?.code==='23505')return reply.code(409).send({error:'ProviderAssignmentConflict'});
      return reply.code(500).send({error:'internal_server_error'});
    }
  };
  const params={type:'object',required:['requestId'],properties:{requestId:{type:'string',format:'uuid'}}},body={type:'object',additionalProperties:true};
  const response={200:view};
  app.get<{Params:{requestId:string}}>('/api/requests/:requestId/provider-assignment',{schema:{params,response}},(r,p)=>run(r,p,a=>read(a,r.params.requestId)));
  // The mapping id is the idempotency key: the same command replays, a changed command is refused.
  app.post<{Params:{requestId:string}}>('/api/requests/:requestId/provider-mapping',{schema:{params,body,response}},(r,p)=>run(r,p,async a=>{
    const c=strictObject(r.body,['idempotency_key','expected_mapping_id','document_id','target','reason']);
    await deps.assignments.publishMapping(a,{...c,request_id:r.params.requestId});return read(a,r.params.requestId);
  }));
  // One operation per request, ever: the request is the key. Same mapping and actor replay; anything else is refused.
  app.post<{Params:{requestId:string}}>('/api/requests/:requestId/provider-assignment',{schema:{params,body,response}},(r,p)=>run(r,p,async a=>{
    const c=strictObject(r.body,['mapping_id','expected_state_code']);
    if(c.expected_state_code!==250)return refuse('APPROVED_STATE_250_REQUIRED',400);
    // The read authorizes the operator first (403 before 422); an existing reservation still replays.
    if(!deps.dispatchEnabled&&!(await deps.assignments.read(a,r.params.requestId)).operation)return refuse('PROVIDER_DISPATCH_DISABLED');
    await deps.assignments.reserve(a,r.params.requestId,uuid(c.mapping_id));return read(a,r.params.requestId);
  }));
  // C66: the resolution id is the idempotency key. A local evidence-bound write; it never reads or writes a provider,
  // so it stays open while the dispatcher gate is off. The store validates every field and re-decides authority.
  app.post<{Params:{requestId:string}}>('/api/requests/:requestId/provider-assignment/resolution',{schema:{params,body,response}},(r,p)=>run(r,p,async a=>{
    const c=strictObject(r.body,['idempotency_key','operation_id','expected_state_code','resolution_code','mapping_id','document_id','reason']);
    await deps.assignments.resolve(a,{...c,request_id:r.params.requestId});return read(a,r.params.requestId);
  }));
}
