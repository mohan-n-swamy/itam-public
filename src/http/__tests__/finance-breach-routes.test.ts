import {authorizeRoute} from '../../services/access-policy.js';
import { describe,it,expect,vi } from 'vitest';
import Fastify from 'fastify';
import { registerFinanceBreachRoutes } from '../routes/finance-breach-routes.js';
import { FinanceBreachRefusedError } from '../../services/finance-breach.js';
import { RequestAccessError } from '../../services/request-workflow.js';
const id='00000000-0000-4000-8000-000000000001',url=`/api/requests/${id}/finance-breach`;
const receipt={evaluation_id:id,request_id:id,leg_event_id:'42',outcome_code:5130,missing_inputs:['Finance-published SKU-to-category mapping'],publication_id:null,fy:2026,quarter:2,category_code:null,location:null,
 budget_line_id:null,sku_code:3,unit_price_paise:'9007199254740993',budget_paise:null,actual_paise:null,committed_paise:null,remaining_before_paise:null,remaining_after_paise:null,currency:'INR',actor_person_id:'fin',audit_event_id:id,evaluated_at:'2026-09-20T00:00:00.000Z'};
describe('finance breach route boundary',()=>{
 it('binds authenticated actor, passes unexpected fields to the service refusal, never caches',async()=>{
   const app=Fastify(),evaluate=vi.fn().mockRejectedValue(new FinanceBreachRefusedError('forged input',400));
   registerFinanceBreachRoutes(app,{resolvePerson:async()=> 'actual-finance',breaches:{read:vi.fn(),evaluate}});
   const response=await app.inject({method:'POST',url,payload:{actor_person_id:'forged',category_code:7}});
   expect(response.statusCode).toBe(400);expect(response.headers['cache-control']).toBe('no-store');
   expect(evaluate).toHaveBeenCalledWith(id,{actor_person_id:'forged',category_code:7},'actual-finance');await app.close();
 });
 it('serves every receipt field unchanged: nulls stay null, paise beyond 2^53 stay exact text',async()=>{
   const app=Fastify();registerFinanceBreachRoutes(app,{resolvePerson:async()=> 'fin',breaches:{read:vi.fn().mockResolvedValue({request_id:id,request_state_code:240,leg_event_id:'42',can_evaluate:true,evaluations:[receipt]}),evaluate:vi.fn().mockResolvedValue(receipt)}});
   const read=await app.inject(url),write=await app.inject({method:'POST',url,payload:{idempotency_key:id,expected_leg_event_id:'42'}});
   expect(read.statusCode).toBe(200);expect(read.json().evaluations[0]).toEqual(receipt);expect(write.json()).toEqual(receipt);expect(read.headers['cache-control']).toBe('no-store');await app.close();
 });
 it('rejects unauthenticated caller before reading and a malformed request id before the service',async()=>{
   const read=vi.fn(),app=Fastify();registerFinanceBreachRoutes(app,{resolvePerson:async()=>{throw Error('no session');},breaches:{read,evaluate:vi.fn()}});
   expect((await app.inject(url)).statusCode).toBe(401);expect((await app.inject('/api/requests/not-a-uuid/finance-breach')).statusCode).toBe(400);expect(read).not.toHaveBeenCalled();await app.close();
 });
 it.each([[new RequestAccessError('outside scope'),403],[new FinanceBreachRefusedError('not at leg',409),409],[Object.assign(Error('dup'),{code:'23505'}),409],[Error('boom'),500]] as const)('maps %s to %i without leaking internals',async(error,status)=>{
   const app=Fastify();registerFinanceBreachRoutes(app,{resolvePerson:async()=> 'fin',breaches:{read:vi.fn(),evaluate:vi.fn().mockRejectedValue(error)}});
   const response=await app.inject({method:'POST',url,payload:{}});expect(response.statusCode).toBe(status);if(status===500)expect(response.json()).toEqual({error:'internal_server_error'});await app.close();
 });
});
it('central policy lets any signed-in person reach the service, which resolves Finance, IT and approver scope',async()=>{
 const db={query:async()=>({rows:[]})};
 for(const method of ['GET','POST'])expect(await authorizeRoute(db as never,{personId:'ORG-TEXT-1',roles:[40],company_email:'finance@ops.example.org'},{method,routeOptions:{url:'/api/requests/:requestId/finance-breach'}} as never)).toBe(true)
})
