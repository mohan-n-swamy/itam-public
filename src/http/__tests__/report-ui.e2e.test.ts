// Built non-generated UI over synthetic HTTP replies. PostgreSQL source correctness
// is tested separately by rehearse-swarm-kimi-reports.mjs, not by these mocks.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import type { FastifyInstance } from 'fastify';
import { createDbHandle } from '../../db/pool.js';
import { createApp } from '../app.js';
import { needsLiveWireAuthGuard } from '../server.js';
import { registerStaticSite } from '../static-site.js';
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const runnable=existsSync(chrome)&&existsSync(resolve('web/dist/index.html'));
describe.skipIf(!runnable)('built source-backed report UI',()=>{
  let app:FastifyInstance, browser:Browser, base:string;
  beforeAll(async()=>{
    app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());
    expect(registerStaticSite(app)).toBe(true); await app.listen({host:'127.0.0.1',port:0});
    const address=app.server.address(); base=`http://127.0.0.1:${typeof address==='object'&&address?address.port:0}`;
    browser=await chromium.launch({executablePath:chrome});
  },60000);
  afterAll(async()=>{await browser?.close();await app?.close();});
  it.each([375,1440])('preserves inline scope and renders metric/evidence at %ipx',async width=>{
    const page=await browser.newPage({viewport:{width,height:1000}});
    const calls: {url:string;body:Record<string,unknown>}[]=[];
    const key='["Current HR department","Lab","fulfilled cycle","265"]';
    try {
      await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:'it',roles:[10],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'IT',company_email:'it@example.test'}}));
      await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}));
      await page.route(`${base}/api/reports/catalogue`,r=>r.fulfill({json:{reports:[{report_code:'R19',question:'Request cycle time',native_slices:['time','department'],availability:'computable',omission_reason:null}]}}));
      await page.route(`${base}/api/reports/slices`,r=>r.fulfill({json:{slices:[{saved_slice_id:'saved-lab',name:'Lab saved',created_at:'2026-09-19T00:00:00Z'}]}}));
      await page.route(`${base}/api/reports/run`,async r=>{
        const body=r.request().postDataJSON(); calls.push({url:'run',body});
        await r.fulfill({json:{report_code:'R19',as_of:body.as_of,computed_at:'2026-09-19T00:00:00Z',slice:{dimensions:[{dimension:'department',value:'Lab'}]},figures:[{key,count:1,metric:{value:40,unit:'seconds',label:'Mean duration per request'},computed_at:'2026-09-19T00:00:00Z',evidence_refs:['drilldown:R19:test']}],omissions:[]}});
      });
      await page.route(`${base}/api/reports/drilldown`,async r=>{
        calls.push({url:'drill',body:r.request().postDataJSON()});
        await r.fulfill({json:{total:1,truncated:false,members:[],evidence_rows:[{id:'request:outcome',kind:'request_stage',fields:{request_ref:'REQ-2026-00001',seconds:40,stage_code:265}}]}});
      });
      await page.route(`${base}/api/reports/export.csv`,async r=>{calls.push({url:'csv',body:r.request().postDataJSON()});await r.fulfill({contentType:'text/csv',body:'evidence_id,evidence_kind\nrequest:outcome,request_stage\n'});});
      await page.goto(base,{waitUntil:'networkidle'});
      if(width<=720)await page.locator('[data-ui-mobile-toggle]').click();
      await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="reports"]`).click();
      await page.getByRole('button',{name:/Open report R19/}).click();
      await page.getByLabel('Filters (JSON array)',{exact:true}).fill('[{"dimension":"department","value":"Lab"}]');
      if(width===1440){
        await page.getByLabel('Filters (JSON array)',{exact:true}).fill('malformed hidden JSON');
        await page.getByLabel('Saved slice',{exact:true}).selectOption('saved-lab');
      }
      await page.getByRole('button',{name:'Run report',exact:true}).click();
      await page.getByText(/40 seconds/).waitFor();
      const downloadPromise=page.waitForEvent('download');
      await page.getByRole('button',{name:'Export PNG',exact:true}).click();
      const download=await downloadPromise;expect(download.suggestedFilename()).toMatch(/^R19-.*\.png$/);
      const stream=await download.createReadStream(),chunks:Buffer[]=[];for await(const chunk of stream!)chunks.push(Buffer.from(chunk));
      const png=Buffer.concat(chunks);expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(png.readUInt32BE(16)).toBe(1200);expect(png.readUInt32BE(20)).toBeGreaterThan(200);
      await page.getByRole('button',{name:'Export CSV',exact:true}).click();
      await page.getByRole('button',{name:/^Members:/}).click();
      await page.getByText('REQ-2026-00001',{exact:true}).waitFor();
      expect(calls.map(c=>c.url)).toEqual(['run','run','csv','drill']);
      for(const call of calls) {
        if(width===1440){expect(call.body.saved_slice_id).toBe('saved-lab');expect(call.body.dimensions).toBeUndefined();}
        else expect(call.body.dimensions).toEqual([{dimension:'department',value:'Lab'}]);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
    } finally {await page.close();}
  },30000);
});
