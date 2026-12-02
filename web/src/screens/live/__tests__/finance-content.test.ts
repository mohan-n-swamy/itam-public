// rigor: small — continuation of the already-governed claude-finance swarm
// lane. Colocated with finance-content.ts per this directory's own
// convention (document-content.test.ts, procurement-content.test.ts, etc.
// each test their sibling *-content.ts). Rewritten for the RecordContent-
// based API (root-feedback.md, 2026-09-08: the S13-subclass approach and
// its financeBudgetTable helper are superseded).

import { describe, expect, it } from 'vitest'
// rigor: small
import { parseFinanceBudgetLines, financeBudgetRecord, financeMoney, financeOperationBody, financePublicationForm, parseFinancePublication, financeBudgetEvidenceFacts, financeBudgetEvidenceSource, type FinancePublicationPage, paiseToRupees, indiaFyForCalendarDate, indiaCalendarDateFromInstant, financeListPath, type FinanceBudgetLine } from '../finance-content'

const line = (overrides: Partial<FinanceBudgetLine> = {}): FinanceBudgetLine => ({
  budget_line_id: 'BL-1', fy: 2026, quarter: 2, category_code: 5, location: 'Bengaluru HQ',
  budget_paise: '420000000', currency: 'INR', loaded_by_actor_id: 'meera',
  valid_from: '2026-04-01T00:00:00.000Z', valid_to: null, ...overrides,
})

const source={source_id:'11111111-1111-4111-8111-111111111111',title:'Signed budget',created_by_person_id:'22222222-2222-4222-8222-222222222222',created_at:'2026-09-19T00:00:00Z'}
const documentId='33333333-3333-4333-8333-333333333333', key='44444444-4444-4444-8444-444444444444', locationId='55555555-5555-4555-8555-555555555555'
const publicationPage:FinancePublicationPage={publication:{publication_id:'66666666-6666-4666-8666-666666666666',source_id:source.source_id,document_id:documentId,source_sha256:'a'.repeat(64),published_at:source.created_at,
  categories:[{category_code:5,source_account_code:'ACC-5',label:'Approved category'}],locations:[{location:'Bengaluru HQ',location_ids:[locationId]}]},sources:[source],next_cursor:null,budget_evidence:null,actor_person_id:source.created_by_person_id,
  allowed_operations:['prepare_source','publish_categories','load_budget_line'],location_options:[{location_id:locationId,name:'Actual office',city:'Bengaluru'}]}
const values={fy:'2026',quarter:'2',category_code:'5',location:'Bengaluru HQ',budget_paise:'0',currency:'INR',reason:'Approved source total'}

describe('source-backed Finance commands',()=>{
  it('accepts zero budget, preserves explicit attempt UUID and requires no current head for a new key',()=>{
    const body=JSON.parse(financeOperationBody('load_budget_line',values,key,publicationPage,source,documentId,null))
    expect(body).toMatchObject({operation:'load_budget_line',idempotency_key:key,budget_paise:'0',expected_budget_line_id:null,publication_id:publicationPage.publication!.publication_id,document_id:documentId})
  })
  it('uses the exact selected open predecessor and prevents changing its key or currency',()=>{
    const selected=line({budget_line_id:key})
    expect(JSON.parse(financeOperationBody('load_budget_line',values,key,publicationPage,source,documentId,selected)).expected_budget_line_id).toBe(key)
    expect(()=>financeOperationBody('load_budget_line',{...values,currency:'USD'},key,publicationPage,source,documentId,selected)).toThrow(/retain/)
    expect(()=>financeOperationBody('load_budget_line',values,key,publicationPage,source,documentId,line({valid_to:source.created_at}))).toThrow(/open/)
  })
  it('requires source evidence, published options and server permission',()=>{
    expect(()=>financeOperationBody('load_budget_line',values,key,publicationPage,source,null,null)).toThrow(/Approval/)
    expect(()=>financeOperationBody('load_budget_line',{...values,category_code:'99'},key,publicationPage,source,documentId,null)).toThrow(/published/)
    expect(()=>financeOperationBody('prepare_source',{title:'T',reason:'R'},key,{...publicationPage,allowed_operations:[]},null,null,null)).toThrow(/authority/)
  })
  it('publishes only explicit source rows with actual unique location identities',()=>{
    const form={categories:'5\tACC-5\tApproved category',locations:`Bengaluru HQ\t${locationId}`,reason:'Approved mapping'}
    const body=JSON.parse(financeOperationBody('publish_categories',form,key,publicationPage,source,documentId,null))
    expect(body.categories).toEqual(publicationPage.publication!.categories)
    expect(body.locations).toEqual(publicationPage.publication!.locations)
    expect(()=>financeOperationBody('publish_categories',{...form,locations:`Unknown\t${key}`},key,publicationPage,source,documentId,null)).toThrow(/actual location/)
  })
  it('renders source-backed category and location selectors and locks superseded identity fields',()=>{
    const fields=financePublicationForm('load_budget_line',values,publicationPage,line())[0].fields
    expect(fields.find(f=>f.id==='category_code')?.options[1]).toEqual({value:'5',label:'Approved category (ACC-5)'})
    expect(fields.find(f=>f.id==='location')?.readOnly).toBe(true)
    expect(fields.find(f=>f.id==='budget_paise')?.readOnly).toBe(false)
  })
  it('rejects malformed publication responses instead of treating them as an empty chart',()=>{
    expect(parseFinancePublication(publicationPage).publication?.categories).toHaveLength(1)
    expect(()=>parseFinancePublication({...publicationPage,publication:{}})).toThrow()
  })
  it('accepts actual non-UUID hrms actor and source creator identities',()=>{
    const result=parseFinancePublication({...publicationPage,actor_person_id:'ORG-EMP-123',sources:[{...source,created_by_person_id:'ORG-EMP-123'}]})
    expect(result.actor_person_id).toBe('ORG-EMP-123');expect(result.sources[0].created_by_person_id).toBe('ORG-EMP-123')
  })
  it('never adds a rupee symbol to foreign-currency amounts',()=>{
    expect(financeMoney('123','USD')).toBe('USD · 123 minor units')
    expect(financeBudgetRecord(line({currency:'USD'})).cells[3]).not.toContain('₹')
  })
  it('renders meaningful source evidence facts and resolves the budget original source independently',()=>{
    const evidence={actor_person_id:'ORG-123',request_payload:{source_id:source.source_id,document_id:documentId,reason:'Approved revision',budget_paise:'100',currency:'USD'},receipt:{audit_event_id:key,source_sha256:'a'.repeat(64)}}
    expect(financeBudgetEvidenceSource(evidence)).toBe(source.source_id)
    expect(financeBudgetEvidenceFacts(evidence)).toContainEqual({label:'Recorded reason',value:'Approved revision'})
    expect(financeBudgetEvidenceFacts(evidence).some(f=>f.value.includes('request_payload'))).toBe(false)
  })
})

describe('finance-content: parseFinanceBudgetLines', () => {
  it('rejects a non-array payload', () => {
    expect(() => parseFinanceBudgetLines({ not: 'an array' })).toThrow()
  })

  it('rejects a valid_to that is neither null nor an instant', () => {
    expect(() => parseFinanceBudgetLines([{ ...line(), valid_to: '2026-04-01' }])).toThrow()
  })

  it('accepts a well-formed open line and a well-formed superseded line', () => {
    const rows = [line({ budget_line_id: 'BL-1', valid_to: '2026-07-01T00:00:00.000Z' }), line({ budget_line_id: 'BL-2', valid_to: null })]
    const parsed = parseFinanceBudgetLines(rows)
    expect(parsed).toHaveLength(2)
    expect(parsed[1]?.valid_to).toBeNull()
  })
})

describe('finance-content: financeBudgetRecord — category_code renders as a raw code, never a guessed name', () => {
  it('never invents a category label — category_code has no seeded vocabulary (money.md)', () => {
    const record = financeBudgetRecord(line({ category_code: 5 }))
    expect(record.cells[1]).toBe('Category 5')
    expect(record.cells[1]).not.toMatch(/hardware|opex|capex/i)
  })

  it('renders an unloaded-vs-superseded row status explicitly, never blank', () => {
    const open = financeBudgetRecord(line({ budget_line_id: 'open', valid_to: null }))
    const closed = financeBudgetRecord(line({ budget_line_id: 'closed', valid_to: '2026-07-01T00:00:00.000Z' }))
    expect(open.cells[4]).toBe('In force')
    expect(closed.cells[4]).toMatch(/Superseded/)
  })

  it('produces five cells matching RecordContent\'s fixed column contract', () => {
    const record = financeBudgetRecord(line())
    expect(record.cells).toHaveLength(5)
  })
})

describe('finance-content: paiseToRupees', () => {
  it('renders integer paise as a rupee string with two decimal places', () => {
    expect(paiseToRupees('420000000')).toBe('₹42,00,000.00')
    expect(paiseToRupees('5')).toBe('₹0.05')
  })
})

describe('finance-content: indiaFyForCalendarDate', () => {
  it('treats January-March as the prior FY (India FY starts 1 April)', () => {
    expect(indiaFyForCalendarDate('2026-03-31')).toBe(2025)
    expect(indiaFyForCalendarDate('2026-04-01')).toBe(2026)
  })
})

// rigor: small — root-feedback.md (2026-09-08, third pass, "Root (Claude
// coordinator) review"): "FinanceWorkspace.tsx:48 default FY: derive the
// India calendar date with the existing India date helper, not
// new Date().toISOString().slice(0,10)... FY date uses UTC and is wrong
// first 5.5 hours April1India." A regression at exactly that IST
// early-morning boundary.
describe('finance-content: indiaCalendarDateFromInstant — the IST early-morning FY boundary', () => {
  it('resolves an instant just after IST midnight on April 1 to the correct IST calendar date, not the prior UTC date', () => {
    // 2026-03-31T19:00:00.000Z UTC = 2026-04-01T00:30:00 IST — already
    // April 1 in India, but new Date(instant).toISOString().slice(0, 10)
    // reads '2026-03-31', the day before.
    const instant = new Date('2026-03-31T19:00:00.000Z')
    expect(indiaCalendarDateFromInstant(instant)).toBe('2026-04-01')
  })

  it('the naive UTC-slice this helper replaces would have computed the wrong FY at exactly this boundary', () => {
    const instant = new Date('2026-03-31T19:00:00.000Z')
    // Correct: the IST calendar date resolves to FY 2026 (April 1 onward).
    expect(indiaFyForCalendarDate(indiaCalendarDateFromInstant(instant))).toBe(2026)
    // What the removed new Date().toISOString().slice(0, 10) approach would
    // have computed instead — the wrong FY, one year early.
    expect(indiaFyForCalendarDate(instant.toISOString().slice(0, 10))).toBe(2025)
  })
})

describe('finance-content: financeListPath', () => {
  it('requires a financial year', () => {
    expect(() => financeListPath({ fy: '', quarter: '', location: '' })).toThrow()
  })

  it('builds the query string with only the supplied filters', () => {
    expect(financeListPath({ fy: '2026', quarter: '', location: '' })).toBe('/api/finance-portal/budget-lines?fy=2026')
    expect(financeListPath({ fy: '2026', quarter: '2', location: 'Bengaluru HQ' })).toBe('/api/finance-portal/budget-lines?fy=2026&quarter=2&location=Bengaluru+HQ')
  })
})
