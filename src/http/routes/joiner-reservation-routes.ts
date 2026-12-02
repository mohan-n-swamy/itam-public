import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ReservationRefusedError, type createJoinerReservation } from '../../services/joiner-reservation.js';
import { RequestAccessError, RequestConflictError, RequestInputError } from '../../services/request-workflow.js';

export function registerJoinerReservationRoutes(app:FastifyInstance,deps:{resolvePerson(request:FastifyRequest):Promise<string>;reservations:ReturnType<typeof createJoinerReservation>}):void {
  const run=async(request:FastifyRequest,reply:FastifyReply,work:(actor:string)=>Promise<unknown>)=>{
    reply.header('Cache-Control','no-store');let actor:string;
    try{actor=await deps.resolvePerson(request);}catch{return reply.code(401).send({error:'unauthenticated'});}
    try{return await work(actor);}catch(error){
      const status=error instanceof ReservationRefusedError?error.statusCode:error instanceof RequestAccessError?403:error instanceof RequestConflictError?409:error instanceof RequestInputError?422:null;
      if(status)return reply.code(status).send({error:(error as Error).constructor.name,message:(error as Error).message});
      if((error as {code?:string})?.code==='23505')return reply.code(409).send({error:'ReservationConflict'});
      return reply.code(500).send({error:'internal_server_error'});
    }
  };
  const schema={params:{type:'object',required:['requestId'],properties:{requestId:{type:'string',format:'uuid'}}}};
  // Every field is declared with its nullable type: fast-json-stringify drops undeclared keys and turns a bare-integer null into 0.
  const uuid={type:'string',format:'uuid'},str={type:'string'},optional={type:['string','null']},flag={type:'boolean'};
  const stale={type:'object',properties:{as_of_date:str,truncated:flag,reservations:{type:'array',items:{type:'object',properties:{reservation_id:uuid,request_id:uuid,request_ref:optional,
    request_state_code:{type:'integer'},asset_id:uuid,serial_number:optional,asset_tag:optional,model:optional,location_name:optional,beneficiary_provisional_id:uuid,beneficiary_name:str,
    start_date:str,reserved_at:str,reserve_movement_current:flag,request_closed:flag,start_date_passed_unreconciled:flag}}}}};
  // A query key is refused, not dropped: a misspelt filter must never look like an unfiltered success.
  app.get('/api/joiner-reservations/stale',{schema:{response:{200:stale}}},(r,p)=>Object.keys(r.query as object).length?(p as FastifyReply).header('Cache-Control','no-store').code(400).send({error:'InvalidStaleReservationInput'}):run(r,p,a=>deps.reservations.stale(a)));
  app.get<{Params:{requestId:string}}>('/api/requests/:requestId/reservation',{schema},(r,p)=>run(r,p,a=>deps.reservations.read(r.params.requestId,a)));
  app.post<{Params:{requestId:string}}>('/api/requests/:requestId/reservation',{schema:{...schema,body:{type:'object',additionalProperties:true}}},(r,p)=>run(r,p,a=>deps.reservations.reserve(r.params.requestId,r.body,a)));
}
