// Built shell and browser; all identity, document and Finance HTTP fixtures synthetic.
import {afterAll,beforeAll,describe,expect,it} from 'vitest'
import {existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium,type Browser} from 'playwright-core'
import type {FastifyInstance} from 'fastify'
import {createDbHandle} from '../../../../../src/db/pool.js'
import {createApp} from '../../../../../src/http/app.js'
import {needsLiveWireAuthGuard} from '../../../../../src/http/server.js'
import {registerStaticSite} from '../../../../../src/http/static-site.js'

const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const runnable=existsSync(chrome)&&existsSync(resolve('web/dist/index.html'))
const ids={source:'11111111-1111-4111-8111-111111111111',person:'22222222-2222-4222-8222-222222222222',document:'33333333-3333-4333-8333-333333333333',audit:'44444444-4444-4444-8444-444444444444',location:'55555555-5555-4555-8555-555555555555',publication:'66666666-6666-4666-8666-666666666666',budget:'77777777-7777-4777-8777-777777777777'}
const at='2026-09-19T00:00:00Z'
describe.skipIf(!runnable)('built Finance publication journey',()=>{
  let app:FastifyInstance,browser:Browser,base:string
  beforeAll(async()=>{app=createApp(createDbHandle('postgres://unused@127.0.0.1:1/unused'),needsLiveWireAuthGuard());expect(registerStaticSite(app)).toBe(true)
    await app.listen({host:'127.0.0.1',port:0});const address=app.server.address();base=`http://127.0.0.1:${typeof address==='object'&&address?address.port:0}`;browser=await chromium.launch({executablePath:chrome})},60000)
  afterAll(async()=>{await browser?.close();await app?.close()})
  it.each([375,1440])('publishes source mappings and loads/supersedes exact budget at %ipx',async width=>{
    const page=await browser.newPage({viewport:{width,height:1000}})
    let publication:Record<string,unknown>|null=null
    const sources:Record<string,unknown>[]=[],budgets:Record<string,unknown>[]=[],commands:Record<string,unknown>[]=[]
    try{
      await page.route(`${base}/auth/whoami`,r=>r.fulfill({json:{person_id:ids.person,roles:[40],csrf_token:'s'.repeat(43),first_name:'Synthetic',last_name:'Finance',company_email:'fixture@example.test'}}))
      await page.route(`${base}/api/requests`,r=>r.fulfill({json:{requests:[]}}))
      await page.route(`${base}/api/finance-portal/budget-lines?*`,r=>r.fulfill({json:budgets}))
      await page.route(`${base}/api/finance-portal/publication*`,r=>r.fulfill({json:{publication,sources,next_cursor:null,budget_evidence:budgets.length?{operation_id:ids.audit,source_id:ids.source,document_id:ids.document}:null,
        actor_person_id:ids.person,allowed_operations:['prepare_source','publish_categories','load_budget_line'],location_options:[{location_id:ids.location,name:'Synthetic office',city:'Test city'}]}}))
      await page.route(`${base}/api/finance-portal/operations`,async r=>{
        const command=r.request().postDataJSON();commands.push(command)
        const receipt={operation:command.operation,source_id:ids.source,audit_event_id:ids.audit,recorded_at:at}
        if(command.operation==='prepare_source'){sources.push({source_id:ids.source,title:command.title,created_by_person_id:ids.person,created_at:at});await r.fulfill({json:receipt})}
        else if(command.operation==='publish_categories'){publication={publication_id:ids.publication,source_id:ids.source,document_id:ids.document,source_sha256:'a'.repeat(64),published_at:at,categories:command.categories,locations:command.locations};await r.fulfill({json:{...receipt,publication_id:ids.publication}})}
        else{budgets.splice(0,budgets.length,{budget_line_id:ids.budget,fy:command.fy,quarter:command.quarter,category_code:command.category_code,location:command.location,budget_paise:command.budget_paise,currency:command.currency,loaded_by_actor_id:ids.person,valid_from:at,valid_to:null});await r.fulfill({json:{...receipt,budget_line_id:ids.budget}})}
      })
      await page.route(`${base}/api/documents?*`,r=>r.fulfill({json:{rows:[{document_id:ids.document,document_type_code:40,document_type_alias:'Approval',is_financial:false,vendor_name:'Synthetic Finance',invoice_number:null,invoice_date:null,vendor_gstin:null,
        uploaded_by_person_id:ids.person,recorded_at:at,tags:[{entity_type_code:70,entity_id:ids.source,entity_type_alias:'Finance source'}],financial:null,
        blob:{file_name:'synthetic-approval.pdf',content_type:'application/pdf',byte_length:100,sha256:'a'.repeat(64),audit_event_id:ids.audit}}],next_cursor:null}}))
      await page.goto(base,{waitUntil:'domcontentloaded'})
      if(width<=720)await page.locator('[data-ui-mobile-toggle]').click()
      await page.locator(`[data-ui-${width<=720?'mobile':'nav'}-item="finance"]`).click()
      await page.getByRole('heading',{name:'Budget lines',exact:true}).waitFor()
      await page.getByRole('button',{name:'Finance sources and publication',exact:true}).click()
      await page.getByRole('button',{name:'Prepare Finance source',exact:true}).click()
      await page.getByLabel('Source title').fill('Synthetic signed budget')
      await page.getByLabel('Reason').fill('Synthetic acceptance source')
      await page.getByRole('button',{name:'Record operation',exact:true}).click()
      await page.getByRole('button',{name:'Reload current data',exact:true}).click()
      const chooseProof=async()=>{
        await page.getByRole('button',{name:'Choose Finance source',exact:true}).click()
        await page.getByRole('button',{name:'Choose source Synthetic signed budget',exact:true}).click()
        await page.getByRole('button',{name:'Choose Approval document',exact:true}).click()
        await page.getByRole('button',{name:'Open document synthetic-approval.pdf',exact:true}).click()
        await page.getByRole('button',{name:'Use document',exact:true}).click()
      }
      await chooseProof()
      await page.getByRole('button',{name:'Publish categories and locations',exact:true}).click()
      await page.getByLabel('Categories (tab-separated)').fill('5\tSYN-5\tSynthetic category')
      await page.getByLabel('Locations (tab-separated)').fill(`Synthetic region\t${ids.location}`)
      await page.getByLabel('Reason').fill('Source-approved mapping fixture')
      await page.getByRole('button',{name:'Record operation',exact:true}).click()
      await page.getByRole('button',{name:'Reload current data',exact:true}).click()
      await page.getByRole('button',{name:'Load new budget line',exact:true}).click()
      await page.getByLabel('Financial year').fill('2026');await page.getByLabel('Quarter (1-4)').fill('2')
      await page.getByLabel('Published category').selectOption('5');await page.getByLabel('Published location').selectOption('Synthetic region')
      await page.getByLabel('Amount, integer minor units').fill('0');await page.getByLabel('Currency code').fill('USD')
      await page.getByLabel('Reason').fill('Synthetic zero budget')
      await page.getByRole('button',{name:'Record operation',exact:true}).click()
      await page.getByRole('heading',{name:'Finance operation receipt',exact:true}).waitFor()
      expect(commands.at(-1)?.expected_budget_line_id).toBeNull()
      mkdirSync('/tmp/itam-finance-ui-proof',{recursive:true});await page.screenshot({path:`/tmp/itam-finance-ui-proof/receipt-${width}.png`,fullPage:true})
      await page.getByRole('button',{name:'Reload current data',exact:true}).click()
      await page.getByRole('button',{name:'Back',exact:true}).click()
      await page.getByRole('button',{name:/^Open budget line FY/}).click()
      await page.getByText('USD · 0 minor units',{exact:true}).waitFor()
      await page.getByRole('button',{name:'Source evidence and superseding',exact:true}).click()
      await chooseProof()
      await page.getByRole('button',{name:'Supersede selected budget line',exact:true}).click()
      expect(await page.getByLabel('Currency code').isEditable()).toBe(false)
      await page.getByLabel('Amount, integer minor units').fill('100');await page.getByLabel('Reason').fill('Synthetic approved revision')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false)
      await page.screenshot({path:`/tmp/itam-finance-ui-proof/supersede-${width}.png`,fullPage:true})
      await page.getByRole('button',{name:'Record operation',exact:true}).click()
      await page.getByRole('heading',{name:'Finance operation receipt',exact:true}).waitFor()
      expect(commands.at(-1)?.expected_budget_line_id).toBe(ids.budget)
      expect(new Set(commands.map(c=>c.idempotency_key)).size).toBe(commands.length)
    }catch(error){mkdirSync('/tmp/itam-finance-ui-proof',{recursive:true});await page.screenshot({path:`/tmp/itam-finance-ui-proof/failure-${width}.png`,fullPage:true});throw error}finally{await page.close()}
  },45000)
})
