import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ProcurementRefusedError, type ProcurementPortal } from '../../services/procurement-portal.js';
import { IntakeRefusedError } from '../../services/intake.js';
import { DuplicateNormalisedSerialError } from '../../services/asset-registry.js';

type ProcurementHttp={
  execute(input:unknown,actor:string):Promise<unknown>;
  list(kind:unknown,input:unknown,actor:string):Promise<unknown>;
  readOrder(id:unknown,actor:string):Promise<unknown>;
  units(id:unknown,input:unknown,actor:string):Promise<unknown>;
  readVendor?(id:unknown,actor:string):Promise<unknown>;
  readContract?(id:unknown,actor:string):Promise<unknown>;
};
export type ProcurementRouteDeps={resolvePerson(request:FastifyRequest):Promise<string>;procurement:ProcurementHttp|ProcurementPortal};
export function registerProcurementRoutes(app:FastifyInstance,deps:ProcurementRouteDeps):void {
  const run=async(request:FastifyRequest,reply:FastifyReply,work:(actor:string)=>Promise<unknown>)=>{
    reply.header('Cache-Control','no-store');let actor:string;
    try { actor=await deps.resolvePerson(request); } catch { return reply.code(401).send({error:'unauthenticated'}); }
    try { return await work(actor); } catch(error) {
      if(error instanceof ProcurementRefusedError || error instanceof IntakeRefusedError) return reply.code(error.statusCode).send({error:error.name});
      if(error instanceof DuplicateNormalisedSerialError) return reply.code(409).send({error:'DuplicateSerialRefusedError'});
      const pg=error as {code?:string;message?:string};
      if(pg.code==='23505' || pg.code==='23P01') return reply.code(409).send({error:'ProcurementConflict'});
      return reply.code(500).send({error:'internal_server_error'});
    }
  };
  app.get('/api/procurement/:kind',(request,reply)=>run(request,reply,actor=>deps.procurement.list((request.params as Record<string,string>).kind,request.query,actor)));
  app.get('/api/procurement/orders/:orderId',(request,reply)=>run(request,reply,actor=>deps.procurement.readOrder((request.params as Record<string,string>).orderId,actor)));
  app.get('/api/procurement/orders/:orderId/units',(request,reply)=>run(request,reply,actor=>deps.procurement.units((request.params as Record<string,string>).orderId,request.query,actor)));
  app.get('/api/procurement/vendors/:vendorId',(request,reply)=>run(request,reply,actor=>{
    if(!deps.procurement.readVendor) throw new ProcurementRefusedError('ProcurementVendorReadUnavailable',501);
    return deps.procurement.readVendor((request.params as Record<string,string>).vendorId,actor);
  }));
  app.get('/api/procurement/contracts/:periodId',(request,reply)=>run(request,reply,actor=>{
    if(!deps.procurement.readContract) throw new ProcurementRefusedError('ProcurementContractReadUnavailable',501);
    return deps.procurement.readContract((request.params as Record<string,string>).periodId,actor);
  }));
  for(const [path,operation] of [
    ['/api/procurement/vendors','vendor_create'],['/api/procurement/vendors/:vendorId/state','vendor_transition'],
    ['/api/procurement/vendors/:vendorId/amend','vendor_amend'],
    ['/api/procurement/contracts/:periodId/cancel-inside','contract_cancel_inside'],
    ['/api/procurement/contracts/:periodId/cancel-outside','contract_cancel_outside'],
    ['/api/procurement/contracts','contract_create'],['/api/procurement/orders','order_create'],
    ['/api/procurement/orders/:orderId/cancel','order_cancel'],
    ['/api/procurement/orders/:orderId/approve','order_approve'],['/api/procurement/orders/:orderId/receive','receive'],
  ] as const) app.post(path,{schema:{body:{type:'object',additionalProperties:true}}},(request,reply)=>run(request,reply,actor=>{
    const body=request.body as Record<string,unknown>,params=request.params as Record<string,string>;
    if(Object.hasOwn(body,'operation') || (params.orderId && Object.hasOwn(body,'order_id')) || (params.vendorId && Object.hasOwn(body,'vendor_id')) || (params.periodId && Object.hasOwn(body,'period_id'))) throw new ProcurementRefusedError('ProcurementInputRefused',400);
    return deps.procurement.execute({...body,operation,...(params.orderId?{order_id:params.orderId}:{}),...(params.vendorId?{vendor_id:params.vendorId}:{}),...(params.periodId?{period_id:params.periodId}:{})},actor);
  }));
}
