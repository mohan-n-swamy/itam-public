// Built shell and browser; all identity, document and Finance spend HTTP fixtures synthetic.
import {afterAll,beforeAll,describe,expect,it} from 'vitest'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium,type Browser} from 'playwright-core'
import type {FastifyInstance} from 'fastify'
import {createDbHandle} from '../../../../../src/db/pool.js'
import {createApp} from '../../../../../src/http/app.js'
import {needsLiveWireAuthGuard} from '../../../../../src/http/server.js'
import {registerStaticSite} from '../../../../../src/http/static-site.js'

const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable=existsSync(chrome)&&existsSync(resolve('web/dist/index.html'))
const ids={source:'11111111-1111-4111-8111-111111111111',person:'22222222-2222-4222-8222-222222222222',document:'33333333-3333-4333-8333-333333333333',audit:'44444444-4444-4444-8444-444444444444',
  publication:'66666666-6666-4666-8666-666666666666',manifest:'77777777-7777-4777-8777-777777777777',invoice:'88888888-8888-4888-8888-888888888888',order:'99999999-9999-4999-8999-999999999999',site:'55555555-5555-4555-8555-555555555555'}
const at='2026-09-20T00:00:00.000Z'
describe.skipIf(!runnable)('built Finance spend journey',()=>{
  let app:FastifyInstance,browser:Browser,base:string
  beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());expect(registerStaticSite(app)).toBe(true)
    await app.listen({host:'127.0.0.1',port:0});const address=app.server.address();base=`http://127.0.0.1:${typeof address==='object'&&address?address.port:0}`;browser=await chromium.launch({executablePath:chrome})},60000)
  afterAll(async()=>{await browser?.close();await app?.close()})
  it.each([375,1440])('shows the unpublished gap, publishes a source-row manifest and reads its rollup at %ipx',async width=>{
    const page=await browser.newPage({viewport:{width,height:1000}}),commands:Record<string,unknown>[]=[]
    let manifest:Record<string,unknown>|null=null
    try{
      await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:ids.person,roles:[40],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'Finance',company_email:'fixture@example.test'}}))
      await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}))
      await page.route(`${base}/api/finance-portal/budget-lines?*`,r=>r.fulfill({json:[]}))
      await page.route(`${base}/api/finance-portal/publication*`,r=>r.fulfill({json:{publication:null,sources:[{source_id:ids.source,title:'Synthetic ledger source',created_by_person_id:ids.person,created_at:at}],next_cursor:null,budget_evidence:null,
        actor_person_id:ids.person,allowed_operations:['prepare_source','publish_categories','load_budget_line'],location_options:[]}}))
      await page.route(`${base}/api/finance-portal/spend`,r=>r.fulfill({json:{manifest,refusal:manifest?null:'NEEDS_LIVE_WIRE: no Finance spend manifest has been published. Actual and committed spend are unavailable, not zero.',
        rollup:manifest?[{fy:2026,quarter:1,category_code:5,location:'Synthetic region',currency:'INR',actual_paise:'9007199254740993',committed_paise:'0',invoice_count:1,order_count:0}]:null,
        publication:{publication_id:ids.publication},actor_person_id:ids.person,allowed_operations:['publish_spend_manifest'],max_rows:2000,source_digest:'b'.repeat(64),
        sources:{truncated:false,invoices:[{document_id:ids.invoice,invoice_number:'SYN-1',invoice_date:'2026-04-01',vendor_name:'Synthetic supplier',total_paise:'9007199254740993',currency:'INR'}],
          orders:[{order_id:ids.order,reference:'PO-SYN',location_id:ids.site,total_paise:'250000',currency:'INR'}]}}}))
      await page.route(`${base}/api/finance-portal/spend-manifests`,async r=>{
        const command=r.request().postDataJSON();commands.push(command)
        manifest={manifest_id:ids.manifest,manifest_number:'1',publication_id:ids.publication,source_id:ids.source,document_id:ids.document,source_sha256:'a'.repeat(64),source_digest:'b'.repeat(64),
          external_manifest_reference:command.external_manifest_reference,completeness_statement:command.completeness_statement,exclusions:command.exclusions,actor_person_id:ids.person,audit_event_id:ids.audit,recorded_at:at}
        await r.fulfill({json:{operation:'publish_spend_manifest',manifest_id:ids.manifest,audit_event_id:ids.audit,recorded_at:at,actual_paise:'9007199254740993',committed_paise:'0',invoice_count:1}})
      })
      await page.route(`${base}/api/documents?*`,r=>r.fulfill({json:{rows:[{document_id:ids.document,document_type_code:40,document_type_alias:'Approval',is_financial:false,vendor_name:'Synthetic Finance',invoice_number:null,invoice_date:null,vendor_gstin:null,
        uploaded_by_person_id:ids.person,recorded_at:at,tags:[{entity_type_code:70,entity_id:ids.source,entity_type_alias:'Finance source'}],financial:null,
        blob:{file_name:'synthetic-approval.pdf',content_type:'application/pdf',byte_length:100,sha256:'a'.repeat(64),audit_event_id:ids.audit}}],next_cursor:null}}))
      await page.goto(base,{waitUntil:'domcontentloaded'})
      if(width<=720)await page.locator('[data-ui-mobile-toggle]').click()
      await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="finance"]`).click()
      await page.getByRole('button',{name:'Finance sources and publication',exact:true}).click()
      await page.getByRole('button',{name:'Choose Finance source',exact:true}).click()
      await page.getByRole('button',{name:'Choose source Synthetic ledger source',exact:true}).click()
      await page.getByRole('button',{name:'Choose Approval document',exact:true}).click()
      await page.getByRole('button',{name:'Open document synthetic-approval.pdf',exact:true}).click()
      await page.getByRole('button',{name:'Use document',exact:true}).click()
      await page.getByRole('button',{name:'Actual and committed spend',exact:true}).click()
      await page.getByRole('heading',{name:'Actual and committed spend',exact:true}).waitFor()
      await page.getByText(/NEEDS_LIVE_WIRE: no Finance spend manifest has been published/).first().waitFor()
      expect(await page.getByText('₹',{exact:false}).count()).toBe(0)
      await page.getByRole('button',{name:'Publish spend manifest',exact:true}).click()
      await page.getByText(ids.invoice).first().waitFor()
      await page.getByLabel('External manifest reference').fill('Synthetic ledger extract')
      await page.getByLabel('Finance completeness statement').fill('Synthetic statement')
      await page.getByLabel('Invoices (tab-separated)').fill(`EXT-1\t${ids.invoice}\t5\tSynthetic region`)
      await page.getByLabel('Excluded records (tab-separated)').fill(`${ids.order}\tSynthetic out-of-scope order`)
      await page.getByLabel('Reason').fill('Synthetic acceptance manifest')
      await page.getByRole('button',{name:'Record manifest',exact:true}).click()
      await page.getByRole('heading',{name:'Finance spend receipt',exact:true}).waitFor()
      expect(commands).toHaveLength(1)
      expect(commands[0]).toMatchObject({source_id:ids.source,document_id:ids.document,publication_id:ids.publication,expected_manifest_id:null,commitments:[],settlements:[],
        invoices:[{external_record_id:'EXT-1',invoice_document_id:ids.invoice,category_code:5,location:'Synthetic region'}],exclusions:[{invoice_document_id:null,order_id:ids.order,reason:'Synthetic out-of-scope order'}]})
      expect(JSON.stringify(commands[0])).not.toContain('paise')
      await page.getByRole('button',{name:'Reload current data',exact:true}).click()
      await page.getByText('₹9,00,71,99,25,47,409.93').first().waitFor()
      expect(await page.getByText(/NEEDS_LIVE_WIRE/).count()).toBe(0)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
    }finally{await page.close()}
  },60000)
})
