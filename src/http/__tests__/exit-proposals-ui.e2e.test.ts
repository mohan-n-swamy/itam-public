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
const row={event_id:'aaaaaaaa-1111-4111-8111-111111111111',person_id:'ORG-TEXT-EMPLOYEE-007',display_name:'Synthetic employee',detected_at:'2026-09-19T01:02:03.123456Z',source:'absence',current_status:'missing',current_exit_date:null,source_exit_date:null,held_asset_count:1,recovery_movement_count:0,human_confirmation_required:true,executable:false,deadline:null,assigned_seat_count:2,open_seat_proposal_count:0,expired_seat_proposal_count:0,confirmed_seat_proposal_count:0};
const unavailable={deadline_status:'unavailable',deadline_days:null,deadline_unavailable_reason:'Policy value exit_recovery.deadline_days is not published; nothing is assumed',seat_proposal_status:'unavailable',seat_proposal_unavailable_reason:'Policy value seat_reclaim.proposal_expiry_days is not published; nothing is assumed'};
describe.skipIf(!existsSync(chrome)||!existsSync(resolve('web/dist/index.html')))('built exit proposals',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());registerStaticSite(app);await app.listen({host:'127.0.0.1',port:0});const a=app.server.address();base=`http://127.0.0.1:${typeof a==='object'&&a?a.port:0}`;browser=await chromium.launch({executablePath:chrome});},60000);
 afterAll(async()=>{await browser?.close();await app?.close();});
 it.each([375,1440])('review-only, exact cursor, errors and back/refresh at %i',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}});let fail=false;const cursors:string[]=[];
  try{
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'it',roles:[width===375?10:70],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.test'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));
   await page.route(`${base}/api/people/exit-proposals?*`,r=>{const u=new URL(r.request().url());cursors.push(u.searchParams.get('after_detected_at')??'');return fail?r.fulfill({status:403,json:{error:'ExitProposalAccessRefused'}}):r.fulfill({json:u.searchParams.has('after_event_id')?{proposals:[],next_cursor:null,...unavailable}:{proposals:[row],next_cursor:{event_id:row.event_id,detected_at:row.detected_at},...unavailable}});});
   await page.goto(base,{waitUntil:'networkidle'});if(width<=720)await page.locator('[data-ui-mobile-toggle]').click();await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="exit-proposals"]`).click();
   await page.getByRole('button',{name:/Review exit proposal/}).click();await page.getByText(row.person_id,{exact:true}).waitFor();
   expect(await page.getByText('Confirm the employee status with HR. This proposal does not authorize custody or access changes.',{exact:true}).count()).toBe(1);
   expect(await page.getByText('Unavailable. Policy value exit_recovery.deadline_days is not published; nothing is assumed.',{exact:true}).count()).toBe(1);
   expect(await page.getByText('None. Policy value seat_reclaim.proposal_expiry_days is not published; nothing is assumed.',{exact:true}).count()).toBe(1);
   expect(await page.getByRole('button',{name:/execute|approve|confirm return|mark.*retrieval/i}).count()).toBe(0);
   await page.getByRole('button',{name:/Back/}).click();await page.getByRole('button',{name:'Next page',exact:true}).click();await page.getByText(/No open consumed exit proposals/).waitFor();expect(cursors.at(-1)).toBe(row.detected_at);
   await page.getByRole('button',{name:'Previous page',exact:true}).click();await page.getByRole('button',{name:/Review exit proposal/}).waitFor();fail=true;await page.locator('[data-ui-action="reload"]').click();await page.getByText('You cannot perform this action. Reload to see your current access.',{exact:true}).waitFor();expect(await page.getByText(/No open consumed exit proposals/).count()).toBe(0);
   fail=false;await page.locator('[data-ui-action="reload"]').click();await page.getByRole('button',{name:/Review exit proposal/}).waitFor();expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  }finally{await page.close();}
 },30000);
});
