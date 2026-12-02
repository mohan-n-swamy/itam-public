import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { FinanceBreachRefusedError, type createFinanceBreach } from '../../services/finance-breach.js';
import { RequestAccessError, RequestConflictError, RequestInputError } from '../../services/request-workflow.js';

export function registerFinanceBreachRoutes(app:FastifyInstance,deps:{resolvePerson(request:FastifyRequest):Promise<string>;breaches:ReturnType<typeof createFinanceBreach>}):void {
  const run=async(request:FastifyRequest,reply:FastifyReply,work:(actor:string)=>Promise<unknown>)=>{
    reply.header('Cache-Control','no-store');let actor:string;
    try{actor=await deps.resolvePerson(request);}catch{return reply.code(401).send({error:'unauthenticated'});}
    try{return await work(actor);}catch(error){
      const status=error instanceof FinanceBreachRefusedError?error.statusCode:error instanceof RequestAccessError?403:error instanceof RequestConflictError?409:error instanceof RequestInputError?422:null;
      if(status)return reply.code(status).send({error:(error as Error).constructor.name,message:(error as Error).message});
      if((error as {code?:string})?.code==='23505')return reply.code(409).send({error:'FinanceBreachConflict'});
      return reply.code(500).send({error:'internal_server_error'});
    }
  };
  // No response schema on purpose: receipts carry nullable integers and paise as text, and a partial schema would drop or coerce them.
  const schema={params:{type:'object',required:['requestId'],properties:{requestId:{type:'string',format:'uuid'}}}};
  app.get<{Params:{requestId:string}}>('/api/requests/:requestId/finance-breach',{schema},(r,p)=>run(r,p,a=>deps.breaches.read(r.params.requestId,a)));
  app.post<{Params:{requestId:string}}>('/api/requests/:requestId/finance-breach',{schema:{...schema,body:{type:'object',additionalProperties:true}}},(r,p)=>run(r,p,a=>deps.breaches.evaluate(r.params.requestId,r.body,a)));
}
