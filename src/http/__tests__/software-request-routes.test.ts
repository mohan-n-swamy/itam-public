import {describe,it,expect,vi} from 'vitest';
import Fastify from 'fastify';
import {registerSoftwareRequestRoutes} from '../routes/software-request-routes.js';
import type {createSoftwareRequests} from '../../services/software-request-binding.js';
describe('software request route serialization',()=>{
 it('retains typed product and nullable hardware trigger while converting event bigint',async()=>{
  const now=new Date('2026-09-19T01:00:00Z'),id='00000000-0000-4000-8000-000000000001';
  const result={request:{request_id:id,idempotency_key:id,request_ref:'REQ-2026-00001',requester_employee_id:'employee',software_product_id:'product',trigger_code:null,sku_code:null,platform_choice:null,created_at:now},
   stamp:{request_id:id,request_ref:'REQ-2026-00001',request_state_code:220,submitted_at:now,last_transition_at:now,terminal_outcome:null},allowed_actions:[],events:[{event_id:9007199254740993n,corrects_event_id:null,event_at:now}]};
  const submit=vi.fn().mockResolvedValue(result),app=Fastify();
  registerSoftwareRequestRoutes(app,{resolvePerson:async()=> 'employee',softwareRequests:{submit,products:vi.fn(),checkPool:vi.fn()} as ReturnType<typeof createSoftwareRequests>});
  const response=await app.inject({method:'POST',url:'/api/requests/software',payload:{software_product_id:'product'}});
  expect(response.statusCode).toBe(200);expect(response.json().request.trigger_code).toBeNull();expect(response.json().request.software_product_id).toBe('product');expect(response.json().events[0].event_id).toBe('9007199254740993');
  expect(response.headers['cache-control']).toBe('no-store');await app.close();
 });
});
