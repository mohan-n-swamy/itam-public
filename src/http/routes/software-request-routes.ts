import { serializeRequestRead } from './request-routes.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { createSoftwareRequests } from '../../services/software-request-binding.js';
import { ChainUnresolvableError,ApproverEmailMissingError,StaleSubstrateRefusedError } from '../../services/approval-router.js';
import { RequestAccessError,RequestConflictError,RequestInputError,DuplicateIdempotencyKeyError } from '../../services/request-workflow.js';
export function registerSoftwareRequestRoutes(app:FastifyInstance,deps:{resolvePerson(request:FastifyRequest):Promise<string>;softwareRequests:ReturnType<typeof createSoftwareRequests>}):void {
 const run=async(r:FastifyRequest,p:FastifyReply,work:(actor:string)=>Promise<unknown>)=>{
  p.header('Cache-Control','no-store');let actor:string;try{actor=await deps.resolvePerson(r);}catch{return p.code(401).send({error:'unauthenticated'});}
  try{return await work(actor);}catch(error){const status=error instanceof RequestAccessError?403:error instanceof RequestInputError||error instanceof ChainUnresolvableError||error instanceof ApproverEmailMissingError||error instanceof StaleSubstrateRefusedError?422:error instanceof RequestConflictError||error instanceof DuplicateIdempotencyKeyError?409:500;
   return p.code(status).send({error:status===500?'internal_server_error':(error as Error).constructor.name,...(status!==500?{message:(error as Error).message}:{})});}
 };
 app.get('/api/requests/software-products',(r,p)=>run(r,p,a=>deps.softwareRequests.products(a)));
 app.post('/api/requests/software',{schema:{body:{type:'object',additionalProperties:true}}},(r,p)=>run(r,p,async a=>{const result=await deps.softwareRequests.submit(r.body,a);if(!result)throw new RequestConflictError('Software request is unavailable');return serializeRequestRead(result);}));
 app.post<{Params:{requestId:string}}>('/api/requests/:requestId/software-pool',{schema:{params:{type:'object',required:['requestId'],properties:{requestId:{type:'string',format:'uuid'}}},body:{type:'object',additionalProperties:true}}},(r,p)=>run(r,p,async a=>{
  if(!r.body||typeof r.body!=='object'||Object.keys(r.body).length)throw new RequestInputError('Pool facts are read from the recorded entitlement, never supplied by the caller');
  const result=await deps.softwareRequests.checkPool(r.params.requestId,a);if(!result)throw new RequestConflictError('Software request is unavailable');return serializeRequestRead(result);
 }));
}
