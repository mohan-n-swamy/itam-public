// Built UI with synthetic HTTP fixtures; PostgreSQL rehearsal proves authority and writes.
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
const dryId='00000000-0000-4000-8000-000000000038',at='2026-09-10T00:00:00Z';
describe.skipIf(!runnable)('built named bulk approval',()=>{
 let app:FastifyInstance,browser:Browser,base:string;
 beforeAll(async()=>{
  app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());
  expect(registerStaticSite(app)).toBe(true); await app.listen({host:'127.0.0.1',port:0});
  const addr=app.server.address(); base=`http://127.0.0.1:${typeof addr==='object'&&addr?addr.port:0}`;
  browser=await chromium.launch({executablePath:chrome});
 },60000);
 afterAll(async()=>{await browser?.close();await app?.close()});
 it.each([375,1440])('shows exact diff and separate FinanceLead approval at %ipx',async width=>{
  const page=await browser.newPage({viewport:{width,height:1000}}); page.setDefaultTimeout(10000);
  const posted:unknown[]=[]; let approved=false;
  const bar={status:'published',bar_percent:20,policy_version_id:dryId};
  const job={job_id:'BJ-APPROVAL',operation_type:'Asset transfer between sites',natural_key_column:'asset_id',actor:'it-person',
   declared_scope:'Synthetic source site',file_digest:'synthetic',created_at:at,recorded_at:at};
  try{
   await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'named-FinanceLead',roles:[40],csrf_token:'w'.repeat(43),first_name:'FinanceLead',last_name:'Synthetic',company_email:'staff1@ops.example.org'}}));
   await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));
   await page.route(`${base}/api/queues/due`,r=>r.fulfill({json:[]}));
   await page.route(`${base}/api/bulk/bar`,r=>r.fulfill({json:{bar}}));
   await page.route(`${base}/api/bulk/jobs?*`,r=>r.fulfill({json:{jobs:[job],next_cursor:null}}));
   await page.route(`${base}/api/bulk/jobs/BJ-APPROVAL`,r=>r.fulfill({json:{job,can_approve_override:true,bar,
    stages:[{from_stage:'validate',to_stage:'dry_run',actor:'it-person',stamped_at:at,recorded_at:at}],
    dry_runs:[{dry_run_id:dryId,n_created:0,n_updated:1,n_unchanged:0,n_skipped:0,n_rejected:0,blast_radius_count:1,addressed_scope_count:2,
     scope_as_at:at,computed_at:at,recorded_at:at,blast_radius_share:{numerator:1,denominator:2},
     row_diff:[{natural_key_value:'SYNTHETIC-ASSET',outcome:'updated',before:{state_code:110},after:{state_code:170},reason:null}]}],
    overrides:approved?[{override_id:dryId,dry_run_id:dryId,actor:'named-FinanceLead',reason:'Reviewed source and individual evidence',recorded_at:at}]:[]}}));
   await page.route(`${base}/api/bulk/jobs/BJ-APPROVAL/override`,r=>{posted.push(r.request().postDataJSON());approved=true;return r.fulfill({json:{override_id:dryId}})});
   await page.goto(base,{waitUntil:'networkidle'});
   if(width<=720){await page.locator('[data-ui-mobile-toggle]').click();await page.locator('[data-ui-mobile-dialog]').waitFor()}
   await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="bulk-jobs"]`).click();
   await page.locator('[data-ui-open="BJ-APPROVAL"]').click();
   await page.getByText(/SYNTHETIC-ASSET/).first().waitFor();
   expect(await page.locator('[data-ui-action="stage:confirm"]').count()).toBe(0);
   await page.locator('[data-ui-action="approve-override"]').click();
   await page.getByLabel('Approval reason').fill('Reviewed source and individual evidence');
   await page.locator('[data-ui-action="submit-override"]').click();
   await page.getByText(/named-FinanceLead: Reviewed source/).waitFor();
   expect(posted).toEqual([{dry_run_id:dryId,reason:'Reviewed source and individual evidence'}]);
   expect(await page.locator('[data-ui-action="stage:execute"]').count()).toBe(0);
  }finally{await page.close()}
 },30000);
});
