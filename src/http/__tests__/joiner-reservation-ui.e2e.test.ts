import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium,type Browser} from 'playwright-core';
import type {FastifyInstance} from 'fastify';
import {createDbHandle} from '../../db/pool.js';
import {createApp} from '../app.js';
import {needsLiveWireAuthGuard} from '../server.js';
import {registerStaticSite} from '../static-site.js';
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const id=(n:number)=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`,at='2026-09-19T00:00:00Z';
const record={request:{request_id:id(1),request_ref:'REQ-JOINER',requester_employee_id:'ORG-IT',trigger_code:30,sku_code:1,platform_choice:false,created_at:at},stamp:{request_id:id(1),request_state_code:250,submitted_at:at,last_transition_at:at,terminal_outcome:null},requester:{person_id:'ORG-IT',name:'IT',company_email:'it@example.test',office_city:'Synthetic',date_of_joining:null},approvers:[],allowed_actions:['execute'],events:[{event_id:'1',request_id:id(1),event_kind:'execution_attempt',event_at:at,actor_employee_id:'ORG-IT',delta:{pool_check:{selected_rung:4,asset_id:id(3)}}}],pending_reason:null,beneficiary:{provisional_id:id(2),full_name:'Synthetic Joiner',start_date:'2026-09-20',role_text:null,level_text:null,location_text:'Synthetic',hiring_manager_person_id:'ORG-MANAGER',reconciled_person_id:null,company_email:'Company email: issued on day one'}};
const context={asset_id:id(3),serial_number:'SERIAL-1',model:'Synthetic laptop',state_code:110,state_alias:'Available',expected_movement_id:id(4),movement_at:at,movement_kind_code:30,custodian_person_id:null,custodian_location_id:id(8),custodian_name:null,location_name:'Synthetic office',person_issuable:true,data_bearing:false,loaner_return_by:null,returned_at:null,evidence_epoch_at:at,inspection_grade:'A',transfer:null,blockers:[],backup_confirmed:true,wipe_attested:true,wipe_verified:true,allowed_operations:[]};
const receipt={reservation_id:id(5),request_id:id(1),asset_id:id(3),beneficiary_provisional_id:id(2),movement_id:id(6),audit_event_id:id(7),recorded_at:at};
describe.skipIf(!existsSync(chrome)||!existsSync(resolve('web/dist/index.html')))('built joiner reservation',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());registerStaticSite(app);await app.listen({host:'127.0.0.1',port:0});const a=app.server.address();base=`http://127.0.0.1:${typeof a==='object'&&a?a.port:0}`;browser=await chromium.launch({executablePath:chrome});},60000);
 afterAll(async()=>{await browser?.close();await app?.close();});
 it.each([375,1440])('physical evidence and exact ambiguous retry at %i',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}}),bodies:string[]=[];let saved=false;page.setDefaultTimeout(5000);
  try{
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'ORG-IT',roles:[10],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.test'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[record]}}));
   await page.route(`${base}/api/requests/${id(1)}`,r=>r.fulfill({json:record}));
   await page.route(`${base}/api/assets/${id(3)}/custody-context`,r=>r.fulfill({json:context}));
   await page.route(`${base}/api/catalog/skus/1/current`,r=>r.fulfill({json:{sku_code:1,active:true,spec_text:'16GB physical specification'}}));
   await page.route(`${base}/api/requests/${id(1)}/reservation`,r=>{if(r.request().method()==='GET')return r.fulfill({json:{request_id:id(1),reservation:saved?{request_id:id(1),asset_id:id(3),beneficiary_provisional_id:id(2),receipt}:null}});bodies.push(r.request().postData()!);if(bodies.length===1)return r.fulfill({status:500,json:{error:'internal_server_error'}});saved=true;return r.fulfill({json:receipt});});
   await page.goto(base,{waitUntil:'networkidle'});await page.getByRole('button',{name:'Open request REQ-JOINER',exact:true}).click();await page.getByRole('button',{name:'Joiner reservation',exact:true}).click();await page.getByText('16GB physical specification',{exact:true}).waitFor();
   await page.getByLabel('Observed serial number').fill('SERIAL-1');await page.getByLabel('I physically checked this unit is available').check();await page.getByLabel('The physical unit matches the approved SKU').check();await page.getByLabel('SKU comparison evidence reference').fill('comparison/reference');await page.getByLabel('Reservation reason').fill('Prepared for named joiner');await page.getByRole('button',{name:'Confirm stock reservation',exact:true}).click();await page.getByRole('button',{name:'Retry the same reservation',exact:true}).waitFor();expect(await page.getByLabel('Observed serial number').isEditable()).toBe(false);await page.getByRole('button',{name:'Retry the same reservation',exact:true}).click();await page.getByText('This receipt records the reservation event. It does not prove current reservation or physical custody.',{exact:true}).waitFor();
   expect(bodies.length).toBe(2);expect(bodies[1]).toBe(bodies[0]);expect(JSON.parse(bodies[0])).toMatchObject({asset_id:id(3),expected_movement_id:id(4),sku_code:1,physically_available:true,sku_matches_confirmed:true});expect(await page.getByRole('button',{name:'Confirm stock reservation',exact:true}).count()).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  }finally{await page.close();}
 },30000);
});
