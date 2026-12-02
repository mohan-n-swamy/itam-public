// Built shell contracts. Receipt gates, the site population and atomic writes use the PostgreSQL rehearsal.
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium,type Browser } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const runnable=existsSync(chrome)&&existsSync(resolve(import.meta.dirname,'../../../web/dist/index.html'));
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`,at='2026-09-19T00:00:00Z';
describe.skipIf(!runnable)('built bulk PO intake',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());
  expect(registerStaticSite(app)).toBe(true);await app.listen({host:'127.0.0.1',port:0});const address=app.server.address();
  base=`http://127.0.0.1:${typeof address==='object'&&address?address.port:0}`;browser=await chromium.launch({executablePath:chrome});},60000);
 afterAll(async()=>{await browser?.close();await app?.close()});
 it.each([375,1440])('declares the order and site and advances the exact receipt payload through execution at %ipx',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}});page.setDefaultTimeout(10000);
  const posted:{path:string;body:any}[]=[],bar={status:'published',bar_percent:20,policy_version_id:id(9)};
  let job:any=null,stage='upload';
  const data={operation:'receive',idempotency_key:id(7),order_id:id(1),line_id:id(3),serial_number:'SN123',captured_on:'2026-09-19',observed_at:at,
   confirmed_fields:{cpu:'c',ram:'16 GB',disk:'512 GB',os:'o',model:'m',os_name:null,os_version:null,cpu_family:null,is_intel_mac:null},
   document_id:id(4),location_id:id(2),physically_present:true};
  const rows=[{natural_key_value:'SN123',data}];
  try{
   await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:new URL(r.request().url()).searchParams.get('family')?.startsWith('Montserrat')?`@import url("${base}/vendor/montserrat/montserrat.css");`:''}));
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'it-person',roles:[10],csrf_token:'w'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.invalid'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));await page.route(`${base}/api/queues/due`,r=>r.fulfill({json:[]}));
   await page.route(`${base}/api/intake/locations`,r=>r.fulfill({json:{locations:[{location_id:id(2),name:'Actual site',city:'Bengaluru'}]}}));
   await page.route(`${base}/api/bulk/bar`,r=>r.fulfill({json:{bar}}));
   await page.route(`${base}/api/bulk/jobs**`,r=>{
    const path=new URL(r.request().url()).pathname;
    if(r.request().method()==='POST'){
     const body=r.request().postDataJSON();posted.push({path,body});
     if(path==='/api/bulk/jobs')job={...body,actor:'it-person',created_at:at,recorded_at:at};else stage=path.split('/').at(-1)!.replace('-','_');
     return r.fulfill({json:{}});
    }
    if(path==='/api/bulk/jobs')return r.fulfill({json:{jobs:[],next_cursor:null}});
    return r.fulfill({json:{job,bar,stages:[{from_stage:null,to_stage:stage,actor:'it-person',stamped_at:at,recorded_at:at}],
     dry_runs:['dry_run','confirm','execute'].includes(stage)?[{dry_run_id:id(8),n_updated:1,n_created:0,n_unchanged:0,n_skipped:0,n_rejected:0,blast_radius_count:1,addressed_scope_count:5,scope_as_at:at,computed_at:at,recorded_at:at,row_diff:[]}]:[]}});
   });
   await page.goto(base,{waitUntil:'domcontentloaded'});
   if(width<=720){await page.locator('[data-ui-mobile-toggle]').click();await page.locator('[data-ui-mobile-dialog]').waitFor()}
   await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="bulk-jobs"]`).click();
   await page.locator('[data-ui-action="new-job"]').click();
   const options=await page.getByLabel('Operation type').locator('option').allTextContents();
   // Templates without a decided population are not offered as if they worked.
   expect(options).toContain('Asset intake against a PO');expect(options).not.toContain('Invoice and document attachment');expect(options).not.toContain('Budget lines for a quarter');
   await page.getByLabel('Operation type').selectOption('Asset intake against a PO');
   expect(await page.getByLabel('Transfer direction').count()).toBe(0);
   await page.getByLabel('Job ID').fill('BJ-INTAKE');await page.getByLabel('File digest').fill('synthetic-digest');
   await page.getByLabel('Purchase order ID').fill('not-an-order');await page.getByLabel('Site').selectOption(id(2));
   await page.locator('[data-ui-action="submit-upload"]').click();await page.getByText('Enter the approved purchase order ID').waitFor();
   expect(posted).toEqual([]);
   await page.getByLabel('Purchase order ID').fill(id(1));
   await page.locator('[data-ui-action="submit-upload"]').click();await page.locator('[data-ui-action="stage:parse"]').waitFor();
   expect(posted[0].body).toMatchObject({operation_type:'Asset intake against a PO',natural_key_column:'serial_number',declared_scope:JSON.stringify({order_id:id(1),location_id:id(2)})});
   for(const next of ['parse','validate','dry_run','confirm','execute']){
    await page.locator(`[data-ui-action="stage:${next}"]`).click();
    if(next==='parse')await page.getByLabel('Column mapping (JSON object)').fill('{"serial_number":"serial_number"}');
    else if(next==='confirm'){await page.getByLabel('Dry run').selectOption(id(8));await page.getByLabel('Written reason').fill('Reviewed each received unit');}
    else await page.getByLabel('Rows (JSON array)').fill(JSON.stringify(rows));
    await page.locator('[data-ui-action="submit-stage"]').click();await page.getByRole('heading',{name:'BJ-INTAKE',exact:true}).waitFor();
   }
   expect(posted.find(p=>p.path.endsWith('/execute'))?.body).toEqual({rows});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await page.close()}
 },30000);
});
