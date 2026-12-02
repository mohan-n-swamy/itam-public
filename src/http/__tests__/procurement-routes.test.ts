import Fastify from 'fastify';
import { describe,it,expect,vi } from 'vitest';
import { registerProcurementRoutes } from '../routes/procurement-routes.js';
import { parseProcurementCommand,ProcurementRefusedError } from '../../services/procurement-portal.js';

const id='00000000-0000-4000-8000-000000000001';
const line={request_id:null,sku_code:1,asset_class_code:10,quantity:2,unit_price_paise:'922337203685477580',ownership_mode_code:10,contract_period_id:null,return_by:null};
const order={operation:'order_create',idempotency_key:id,reference:'PO-EXACT',vendor_id:id,document_id:id,demand_reason:'Approved team demand',location_id:id,ordered_on:'2026-09-07',currency:'INR',lines:[line]};
const fields={cpu:'CPU',ram:'16GB',disk:'512GB',os:'OS',model:'Model',os_name:null,os_version:null,cpu_family:null,is_intel_mac:null};
const receive={operation:'receive',idempotency_key:id,order_id:id,line_id:id,serial_number:' A-123 ',captured_on:'2026-09-07',observed_at:'2026-09-07T10:00:00+05:30',confirmed_fields:fields,document_id:id,location_id:id,physically_present:true};
describe('procurement boundary',()=>{
  it('preserves exact paise and normalized observation facts',()=>{
    expect(parseProcurementCommand(order).lines[0].unit_price_paise).toBe(line.unit_price_paise);
    expect(parseProcurementCommand(receive)).toMatchObject({serial_number:'A123',observed_at:'2026-09-07T04:30:00Z',confirmed_fields:fields});
  });
  it.each([
    {...order,actor_person_id:'forged'}, {...order,currency:'USD'}, {...order,ordered_on:'2026-02-30'},
    {...order,lines:[{...line,unit_price_paise:100}]}, {...order,lines:[{...line,unit_price_paise:'1.50'}]},
    {...order,lines:[{...line,unit_price_paise:'9223372036854775807'}]}, {...order,lines:[{...line,ownership_mode_code:20}]},
    {...order,lines:[{...line,request_id:id}]}, {...order,lines:[{...line,asset_class_code:20}]},
    {...receive,physically_present:false}, {...receive,observed_at:null}, {...receive,captured_on:'2026-09-06'},
  ])('refuses invented authority, impossible dates and money: %#',input=>expect(()=>parseProcurementCommand(input)).toThrow());
  it('vendor amendments cannot smuggle name, state or actor changes into the owner workflow',()=>{
    const amendment={operation:'vendor_amend',idempotency_key:id,vendor_id:id,expected_event_id:id,category:'Hardware',contact:'Updated contact',escalation_contact:'Escalation',payment_terms:'30 days',service_terms:'Agreed SLA',warranty_counterparty:true,owner_person_id:'owner',reason:'Confirmed contact'};
    expect(parseProcurementCommand(amendment).contact).toBe('Updated contact');
    for(const injected of [{legal_name:'Renamed'},{state_code:1020},{actor_person_id:'forged'}]) expect(()=>parseProcurementCommand({...amendment,...injected})).toThrow();
    expect(parseProcurementCommand({operation:'order_cancel',idempotency_key:id,order_id:id,evidence_document_id:id,reason:'Supplier cancellation'}).operation).toBe('order_cancel');
  });
  it('binds session actor and path, rejecting an actor or order override before service',async()=>{
    const execute=vi.fn(async(input,actor)=>{parseProcurementCommand(input);return {actor};});
    const app=Fastify();registerProcurementRoutes(app,{resolvePerson:async()=> 'actual-human',procurement:{execute,list:vi.fn(),readOrder:vi.fn(),units:vi.fn()}});
    const {operation:_,order_id:__,...body}=receive;
    try {
      const response=await app.inject({method:'POST',url:`/api/procurement/orders/${id}/receive`,payload:body});
      expect(response.statusCode).toBe(200);expect(response.json()).toEqual({actor:'actual-human'});expect(response.headers['cache-control']).toBe('no-store');
      expect(execute).toHaveBeenCalledWith({...body,operation:'receive',order_id:id},'actual-human');
      const forged=await app.inject({method:'POST',url:`/api/procurement/orders/${id}/receive`,payload:{...body,order_id:id}});
      expect(forged.statusCode).toBe(400);expect(execute).toHaveBeenCalledTimes(1);
      const actor=await app.inject({method:'POST',url:`/api/procurement/orders/${id}/receive`,payload:{...body,actor_person_id:'foreign'}});
      expect(actor.statusCode).toBe(400);
      execute.mockRejectedValueOnce(new Error('private database password'));
      const failed=await app.inject({method:'POST',url:`/api/procurement/orders/${id}/receive`,payload:body});
      expect(failed.statusCode).toBe(500);expect(failed.body).not.toContain('password');
    } finally {await app.close();}
  });
  it('refuses unauthenticated reads and maps exact service refusals',async()=>{
    const list=vi.fn(async()=>{throw new ProcurementRefusedError('ProcurementAccessRefused',403);});let auth=false;
    const app=Fastify();registerProcurementRoutes(app,{resolvePerson:async()=>{if(!auth)throw Error('session');return 'employee';},procurement:{execute:vi.fn(),list,readOrder:vi.fn(),units:vi.fn()}});
    try {expect((await app.inject('/api/procurement/vendors')).statusCode).toBe(401);expect(list).not.toHaveBeenCalled();auth=true;
      expect((await app.inject('/api/procurement/vendors')).statusCode).toBe(403);
    } finally {await app.close();}
  });
});
