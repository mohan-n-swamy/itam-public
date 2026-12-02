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
const id=(n:number)=>`${String(n).repeat(8)}-1111-4111-8111-111111111111`;
const row={reservation_id:id(1),request_id:id(2),request_ref:'REQ-2026-00042',request_state_code:250,asset_id:id(3),serial_number:'SYNSTALE1',asset_tag:null,model:null,location_name:'Synthetic stock room',
 beneficiary_provisional_id:id(4),beneficiary_name:'Synthetic Joiner',start_date:'2026-09-01',reserved_at:'2026-08-20T10:00:00.123Z',reserve_movement_current:true,request_closed:false,start_date_passed_unreconciled:true};
describe.skipIf(!existsSync(chrome)||!existsSync(resolve('web/dist/index.html')))('built stale joiner reservations',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());registerStaticSite(app);await app.listen({host:'127.0.0.1',port:0});const a=app.server.address();base=`http://127.0.0.1:${typeof a==='object'&&a?a.port:0}`;browser=await chromium.launch({executablePath:chrome});},60000);
 afterAll(async()=>{await browser?.close();await app?.close();});
 it.each([375,1440])('facts only, no release control, refusal and recovery at %i',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}});let fail=false,empty=false;
  try{
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'it',roles:[10],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.test'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));
   await page.route(`${base}/api/joiner-reservations/stale`,r=>fail?r.fulfill({status:403,json:{error:'ReservationRefusedError'}}):r.fulfill({json:{as_of_date:'2026-09-21',truncated:false,reservations:empty?[]:[row]}}));
   await page.goto(base,{waitUntil:'networkidle'});if(width<=720)await page.locator('[data-ui-mobile-toggle]').click();await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="stale-reservations"]`).click();
   await page.getByText('Start date passed, joiner not reconciled to HR',{exact:true}).first().waitFor();
   await page.getByRole('button',{name:/Open stale reservation/}).click();await page.getByText('REQ-2026-00042',{exact:true}).waitFor();
   expect(await page.getByText('0250',{exact:true}).count()).toBe(1);
   expect(await page.getByText('Unavailable. No release or no-show policy is decided, so this unit stays Reserved and out of free stock.',{exact:true}).count()).toBe(1);
   expect(await page.getByRole('button',{name:/release|no.?show|cancel|return to stock/i}).count()).toBe(0);
   await page.getByRole('button',{name:/Back/}).click();fail=true;await page.locator('[data-ui-action="reload"]').click();await page.getByText(/You cannot perform this a/).waitFor();
   fail=false;empty=true;await page.locator('[data-ui-action="reload"]').click();await page.getByText(/No stale reservation was returned/).waitFor();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  }finally{await page.close();}
 },30000);
});
