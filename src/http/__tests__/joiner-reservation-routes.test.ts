import {authorizeRoute} from '../../services/access-policy.js';
import { describe,it,expect,vi } from 'vitest';
import Fastify from 'fastify';
import { registerJoinerReservationRoutes } from '../routes/joiner-reservation-routes.js';
import { ReservationRefusedError } from '../../services/joiner-reservation.js';
const id='00000000-0000-4000-8000-000000000001';
describe('reservation route boundary',()=>{
 it('binds authenticated actor, keeps unexpected fields for service refusal, never caches',async()=>{
   const app=Fastify(),reserve=vi.fn().mockRejectedValue(new ReservationRefusedError('forged input',400));
   registerJoinerReservationRoutes(app,{resolvePerson:async()=> 'actual-it',reservations:{read:vi.fn(),stale:vi.fn(),reserve}});
   const response=await app.inject({method:'POST',url:`/api/requests/${id}/reservation`,payload:{actor_person_id:'forged'}});
   expect(response.statusCode).toBe(400);expect(response.headers['cache-control']).toBe('no-store');
   expect(reserve).toHaveBeenCalledWith(id,{actor_person_id:'forged'},'actual-it');await app.close();
 });
 it('rejects unauthenticated caller before reading',async()=>{
   const app=Fastify(),read=vi.fn();registerJoinerReservationRoutes(app,{resolvePerson:async()=>{throw Error('no session');},reservations:{read,stale:vi.fn(),reserve:vi.fn()}});
   expect((await app.inject(`/api/requests/${id}/reservation`)).statusCode).toBe(401);expect(read).not.toHaveBeenCalled();await app.close();
 });
});

it('central reservation write policy preserves exact named sysadmin authority',async()=>{
 const db={query:async()=>({rows:[]})};
 for(const [roles,email,allowed] of [[[10],'it@ops.example.org',true],[[70],'staff2@ops.example.org',true],[[70],'operator@ops.example.org',true],[[70],'other@ops.example.org',false],[[60],'employee@ops.example.org',false]] as const){
  expect(await authorizeRoute(db as never,{personId:'ORG-TEXT-1',roles,company_email:email},{method:'POST',routeOptions:{url:'/api/requests/:requestId/reservation'}} as never)).toBe(allowed)
 }
})

describe('stale reservation read boundary',()=>{
 const row={reservation_id:id,request_id:id,request_ref:null,request_state_code:250,asset_id:id,serial_number:null,asset_tag:null,model:null,location_name:null,beneficiary_provisional_id:id,
  beneficiary_name:'Synthetic Joiner',start_date:'2026-09-01',reserved_at:'2026-08-20T10:00:00.000Z',reserve_movement_current:true,request_closed:false,start_date_passed_unreconciled:true};
 it('keeps every declared field with nulls as null, binds the authenticated actor and never caches',async()=>{
   const app=Fastify(),stale=vi.fn().mockResolvedValue({as_of_date:'2026-09-21',truncated:false,reservations:[{...row,undeclared:'dropped'}]});
   registerJoinerReservationRoutes(app,{resolvePerson:async()=>'actual-it',reservations:{read:vi.fn(),stale,reserve:vi.fn()}});
   const response=await app.inject('/api/joiner-reservations/stale');
   expect(response.statusCode).toBe(200);expect(response.headers['cache-control']).toBe('no-store');expect(stale).toHaveBeenCalledWith('actual-it');
   expect(response.json()).toEqual({as_of_date:'2026-09-21',truncated:false,reservations:[row]});await app.close();
 });
 it('refuses any query key as 400 and an unauthenticated caller as 401 before reading; a service refusal keeps its status',async()=>{
   const stale=vi.fn().mockRejectedValue(new ReservationRefusedError('Stale reservations require active IT authority',403));
   const app=Fastify();registerJoinerReservationRoutes(app,{resolvePerson:async()=>'employee',reservations:{read:vi.fn(),stale,reserve:vi.fn()}});
   const bad=await app.inject('/api/joiner-reservations/stale?release=true');expect(bad.statusCode).toBe(400);expect(bad.headers['cache-control']).toBe('no-store');expect(stale).not.toHaveBeenCalled();
   expect((await app.inject('/api/joiner-reservations/stale')).statusCode).toBe(403);await app.close();
   const anonymous=Fastify(),unread=vi.fn();registerJoinerReservationRoutes(anonymous,{resolvePerson:async()=>{throw Error('no session');},reservations:{read:vi.fn(),stale:unread,reserve:vi.fn()}});
   expect((await anonymous.inject('/api/joiner-reservations/stale')).statusCode).toBe(401);expect(unread).not.toHaveBeenCalled();await anonymous.close();
 });
 it('central policy admits only request operators and exposes no release route',async()=>{
  const db={query:async()=>({rows:[]})};
  for(const [roles,email,allowed] of [[[10],'it@ops.example.org',true],[[70],'staff2@ops.example.org',true],[[70],'other@ops.example.org',false],[[40],'finance@ops.example.org',false],[[60],'employee@ops.example.org',false]] as const)
   expect(await authorizeRoute(db as never,{personId:'ORG-TEXT-1',roles,company_email:email},{method:'GET',routeOptions:{url:'/api/joiner-reservations/stale'}} as never)).toBe(allowed);
  for(const url of ['/api/joiner-reservations/release','/api/requests/:requestId/reservation/release'])
   expect(await authorizeRoute(db as never,{personId:'ORG-TEXT-1',roles:[10],company_email:'it@ops.example.org'},{method:'POST',routeOptions:{url}} as never)).toBe(false);
 });
});
