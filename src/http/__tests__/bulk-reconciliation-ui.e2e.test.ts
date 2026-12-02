// Built shell contracts. Actual scanner authorization and atomic writes use the PostgreSQL rehearsal.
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
describe.skipIf(!runnable)('built bulk reconciliation scan',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());
  expect(registerStaticSite(app)).toBe(true);await app.listen({host:'127.0.0.1',port:0});const address=app.server.address();
  base=`http://127.0.0.1:${typeof address==='object'&&address?address.port:0}`;browser=await chromium.launch({executablePath:chrome});},60000);
 afterAll(async()=>{await browser?.close();await app?.close()});
 it.each([375,1440])('selects real cycle/site and advances exact observation payload through execution at %ipx',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}});page.setDefaultTimeout(10000);
  const posted:{path:string;body:any}[]=[],bar={status:'published',bar_percent:20,policy_version_id:id(9)};
  let job:any=null,stage='upload';
  const data={operation:'scan',idempotency_key:id(7),reason:'Actual scan reference',cycle_id:id(1),location_id:id(2),serial_number:'SN123',
   custodian_person_id:null,observed_at:at,physically_present:true,custodian_checked:true};
  const rows=[{natural_key_value:'SN123',data}];
  const cycle={cycle_id:id(1),scope:{sites:[id(2)],asset_filter:{schema_version:1,asset_ids:[id(3)],scanner_person_ids:['it-person'],
   site_names:{[id(2)]:'Actual site'},site_cities:{[id(2)]:'Bengaluru'}}},window_start:at,window_end:'2026-09-20T00:00:00Z',opened_at:at,
   opened_by_person_id:'it-person',closed_at:null,checklist_count:1,excluded_from_accuracy:0,matched_count:0,in_scope_count:1,covered_count:0,
   coverage_percent:0,allowed_operations:[],publication_blockers:['ReconciliationCoveragePolicyUnavailable'],
   accuracy:{status:'policy_unavailable',policy:null,accuracy_percent:null,report_id:null,computed_at:null},
   walks:[{location_id:id(2),name:'Actual site',started:true,completed:false,observations:0,allowed_operations:['scan','walk_complete']}],
   observation_count:0,observations_truncated:false,open_discrepancy_count:0};
  try{
   await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:new URL(r.request().url()).searchParams.get('family')?.startsWith('Montserrat')?`@import url("${base}/vendor/montserrat/montserrat.css");`:''}));
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'it-person',roles:[10],csrf_token:'w'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.invalid'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));await page.route(`${base}/api/queues/due`,r=>r.fulfill({json:[]}));
   await page.route(`${base}/api/intake/locations`,r=>r.fulfill({json:{locations:[{location_id:id(2),name:'Actual site',city:'Bengaluru'}]}}));
   await page.route(`${base}/api/reconciliation/cycles?*`,r=>r.fulfill({json:{rows:[cycle,{...cycle,cycle_id:id(4),closed_at:at,walks:[{...cycle.walks[0],allowed_operations:[]}]}],next_cursor:null}}));
   await page.route(`${base}/api/bulk/bar`,r=>r.fulfill({json:{bar}}));
   await page.route(`${base}/api/bulk/jobs**`,r=>{
    const url=new URL(r.request().url()),path=url.pathname;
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
   await page.getByLabel('Operation type').selectOption('Reconciliation scan results');
   await page.getByLabel('Reconciliation cycle').selectOption(id(1));
   expect(await page.getByLabel('Reconciliation cycle').locator(`option[value="${id(4)}"]`).count()).toBe(0);
   expect(await page.getByLabel('Transfer direction').count()).toBe(0);
   await page.getByLabel('Site').selectOption(id(2));await page.getByLabel('Job ID').fill('BJ-SCANS');await page.getByLabel('File digest').fill('synthetic-digest');
   await page.locator('[data-ui-action="submit-upload"]').click();await page.locator('[data-ui-action="stage:parse"]').waitFor();
   expect(posted[0].body).toMatchObject({operation_type:'Reconciliation scan results',natural_key_column:'serial_number',declared_scope:JSON.stringify({cycle_id:id(1),location_id:id(2)})});
   for(const next of ['parse','validate','dry_run','confirm','execute']){
    await page.locator(`[data-ui-action="stage:${next}"]`).click();
    if(next==='parse')await page.getByLabel('Column mapping (JSON object)').fill('{"serial_number":"serial_number"}');
    else if(next==='confirm'){await page.getByLabel('Dry run').selectOption(id(8));await page.getByLabel('Written reason').fill('Reviewed actual scan evidence');}
    else await page.getByLabel('Rows (JSON array)').fill(JSON.stringify(rows));
    await page.locator('[data-ui-action="submit-stage"]').click();await page.getByRole('heading',{name:'BJ-SCANS',exact:true}).waitFor();
   }
   expect(posted.find(p=>p.path.endsWith('/parse'))?.body.natural_key_column).toBe('serial_number');
   expect(posted.find(p=>p.path.endsWith('/execute'))?.body).toEqual({rows});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await page.close()}
 },30000);
});
