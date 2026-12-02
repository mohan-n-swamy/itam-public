// rigor: small — continuation of the already-governed claude-finance swarm
// lane (root-feedback.md, 2026-09-08, Astra rejection: "Use existing
// approved RecordContent list/detail/form for actual budget records...
// Implement meaningful actual rows/figures and filters with exact missing
// -source states." Supersedes the earlier S13Finance-subclass approach,
// which root rejected for leaking S13's baked sample content — the S13
// generated screen is not touched by this file at all now.)
//
// Parse/serialize layer for FinanceWorkspace.tsx, over
// GET/POST /api/finance-portal/budget-lines (finance-portal-routes.ts) —
// money.md's "Budget lines listing" read contract, rendered through
// RecordContent's generic five-column list/detail/form surface, the same
// pattern procurement-content.ts uses for ProcurementWorkspace.tsx.
//
// category_code has no seeded vocabulary anywhere (money.md § "budget":
// "The category_code vocabulary also needs its alias table populated from
// finance's own chart, not invented here"; confirmed absent from every
// migrations/*.sql file). A row therefore renders its raw integer code,
// never a guessed category name.

import { WorkflowError, object } from './workflow-api'
import { estateWhen } from './estate-read'
import { field, type ContentSection, type FormValues } from './workflow-content'

export type FinanceBudgetLine = Readonly<{
  budget_line_id: string
  fy: number
  quarter: number
  category_code: number
  location: string
  budget_paise: string
  currency: string
  loaded_by_actor_id: string
  valid_from: string
  valid_to: string | null
}>

const nonblank = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const smallint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 32767
const paise = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v)
const instant = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v))

function parseFinanceBudgetLine(value: unknown): FinanceBudgetLine {
  const r = object(value)
  if (!nonblank(r.budget_line_id) || !smallint(r.fy) || !(smallint(r.quarter) && r.quarter >= 1 && r.quarter <= 4) ||
      !smallint(r.category_code) || !nonblank(r.location) || !paise(r.budget_paise) || !nonblank(r.currency) ||
      !nonblank(r.loaded_by_actor_id) || !instant(r.valid_from) || !(r.valid_to === null || instant(r.valid_to))) {
    throw new Error('Invalid budget line')
  }
  return {
    budget_line_id: r.budget_line_id, fy: r.fy, quarter: r.quarter, category_code: r.category_code,
    location: r.location, budget_paise: r.budget_paise, currency: r.currency,
    loaded_by_actor_id: r.loaded_by_actor_id, valid_from: r.valid_from, valid_to: r.valid_to as string | null,
  }
}

export function parseFinanceBudgetLines(payload: unknown): readonly FinanceBudgetLine[] {
  if (!Array.isArray(payload)) throw new Error('Invalid budget lines response')
  return payload.map(parseFinanceBudgetLine)
}

/** Integer paise -> rupee display. The value is already integer paise, so there is nothing to round. */
export function paiseToRupees(value: string): string {
  const n = BigInt(value)
  const rupees = n / 100n
  const cents = (n % 100n).toString().padStart(2, '0')
  return `₹${rupees.toLocaleString('en-IN')}.${cents}`
}

/** Foreign amounts retain their recorded currency and raw minor units: no INR assumption. */
export function financeMoney(value: string, currency: string): string {
  return currency === 'INR' ? paiseToRupees(value) : `${currency} · ${BigInt(value).toLocaleString('en-US')} minor units`
}

const recordOrEmpty=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{}
const namedFacts=(row:Record<string,unknown>,labels:Record<string,string>)=>Object.entries(labels).flatMap(([key,label])=>
  typeof row[key]==='string'||typeof row[key]==='number'?[{label,value:String(row[key])}]:[])
export function financeReceiptFacts(receipt:Record<string,unknown>):{label:string;value:string}[]{
  return namedFacts(receipt,{operation:'Operation',source_id:'Source ID',publication_id:'Publication ID',budget_line_id:'Budget line ID',superseded_budget_line_id:'Previous budget line',document_id:'Approval document',source_sha256:'Source SHA-256',recorded_at:'Recorded at',audit_event_id:'Audit event'})
}
export function financeBudgetEvidenceFacts(evidence:Record<string,unknown>|null):{label:string;value:string}[]{
  if(!evidence)return[{label:'Budget source evidence',value:'No linked source evidence was returned for this legacy budget line.'}]
  const command=recordOrEmpty(evidence.request_payload),receipt=recordOrEmpty(evidence.receipt)
  return [...namedFacts(evidence,{operation_id:'Load operation',actor_person_id:'Recorded loader',recorded_at:'Load recorded at',category_document_id:'Mapping Approval document',category_source_sha256:'Mapping source SHA-256'}),
    ...namedFacts(command,{source_id:'Budget source ID',document_id:'Budget Approval document',publication_id:'Mapping publication',fy:'Source financial year',quarter:'Source quarter',category_code:'Source category',location:'Source location',budget_paise:'Source amount in minor units',currency:'Source currency',reason:'Recorded reason',expected_budget_line_id:'Previous budget line'}),
    ...namedFacts(receipt,{source_sha256:'Budget source SHA-256',audit_event_id:'Load audit event'})]
}
export function financeBudgetEvidenceSource(evidence:Record<string,unknown>|null):string|null {
  const id=recordOrEmpty(evidence?.request_payload).source_id
  return isUuid(id)?id:null
}

export type FinanceOperation = 'prepare_source' | 'publish_categories' | 'load_budget_line'
export type FinanceSource = { source_id: string; title: string; created_at: string; created_by_person_id: string }
export type FinancePublication = { publication_id: string; source_id: string; document_id: string; source_sha256: string; published_at: string;
  categories: { category_code: number; source_account_code: string; label: string }[]; locations: { location: string; location_ids: string[] }[] }
export type FinancePublicationPage = { publication: FinancePublication | null; sources: FinanceSource[]; next_cursor: string | null;
  budget_evidence: Record<string, unknown> | null; actor_person_id: string; allowed_operations: FinanceOperation[];
  location_options: { location_id: string; name: string; city: string }[] }
const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
function identifier(value: unknown): string { if (!isUuid(value)) throw Error('Choose a valid recorded identity.'); return value }
const inputText = (value: unknown, label: string, max = 2000): string => {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) throw Error(`Enter ${label}.`)
  return value.trim()
}

export function parseFinancePublication(payload: unknown): FinancePublicationPage {
  const row = object(payload)
  if (!Array.isArray(row.sources) || !Array.isArray(row.allowed_operations) || !Array.isArray(row.location_options) ||
      !(row.next_cursor === null || isUuid(row.next_cursor)) || !nonblank(row.actor_person_id)) throw Error('Invalid Finance publication response')
  let publication: FinancePublication | null = null
  if (row.publication !== null) {
    const p = object(row.publication)
    if (!Array.isArray(p.categories) || !Array.isArray(p.locations) || !instant(p.published_at) || typeof p.source_sha256 !== 'string') throw Error('Invalid Finance publication')
    publication = { publication_id: identifier(p.publication_id), source_id: identifier(p.source_id), document_id: identifier(p.document_id), source_sha256: p.source_sha256, published_at: p.published_at,
      categories: p.categories.map(value => { const c = object(value); if (typeof c.category_code !== 'number' || !Number.isInteger(c.category_code)) throw Error('Invalid published category');
        return {category_code: c.category_code, source_account_code: inputText(c.source_account_code, 'source account'), label: inputText(c.label, 'category label')} }),
      locations: p.locations.map(value => { const l = object(value); if (!Array.isArray(l.location_ids)) throw Error('Invalid published location');
        return {location: inputText(l.location, 'location'), location_ids: l.location_ids.map(identifier)} }),
    }
  }
  return { publication, sources: row.sources.map(value => { const s = object(value); if (!instant(s.created_at)) throw Error('Invalid Finance source');
    return { source_id: identifier(s.source_id), title: inputText(s.title, 'source title'), created_at: s.created_at, created_by_person_id: inputText(s.created_by_person_id,'source creator',200) } }),
    next_cursor: row.next_cursor, actor_person_id: inputText(row.actor_person_id,'actor identity',200),
    budget_evidence: row.budget_evidence === null ? null : object(row.budget_evidence),
    allowed_operations: row.allowed_operations.filter((v): v is FinanceOperation => ['prepare_source','publish_categories','load_budget_line'].includes(String(v))),
    location_options: row.location_options.map(value => { const l = object(value); return {location_id: identifier(l.location_id), name: inputText(l.name, 'location name'), city: typeof l.city === 'string' ? l.city : ''} }),
  }
}

function tsv(value: unknown, columns: number): string[][] {
  if (typeof value !== 'string' || !value.trim()) throw Error('Enter the source mapping rows, separated by tabs.')
  const rows = value.trim().split(/\r?\n/).map(line => line.split('\t').map(cell => cell.trim()))
  if (rows.length > 1000 || rows.some(row => row.length !== columns || row.some(cell => !cell))) throw Error(`Each mapping row requires ${columns} tab-separated values.`)
  return rows
}

/** Called once per new intent; caller retains returned bytes on uncertain outcomes. */
export function financeOperationBody(operation: FinanceOperation, values: FormValues, key: string, page: FinancePublicationPage,
  source: FinanceSource | null, documentId: string | null, budget: FinanceBudgetLine | null): string {
  if (!page.allowed_operations.includes(operation)) throw Error('Your current Finance authority does not allow this action.')
  const common = {operation, idempotency_key: identifier(key), reason: inputText(values.reason, 'a reason')}
  if (operation === 'prepare_source') return JSON.stringify({...common, title: inputText(values.title, 'a source title',180)})
  if (!source || !documentId) throw Error('Choose a Finance source and its uploaded Approval document first.')
  const proof = {source_id: identifier(source.source_id), document_id: identifier(documentId)}
  if (operation === 'publish_categories') {
    const categories = tsv(values.categories,3).map(([code,account,label]) => {
      if (!/^-?\d+$/.test(code) || Number(code) < -32768 || Number(code) > 32767) throw Error('Category codes must be small integers from Finance’s source.')
      return {category_code:Number(code),source_account_code:inputText(account,'source account',128),label:inputText(label,'category label',180)}
    })
    const locations = tsv(values.locations,2).map(([location,ids]) => ({location:inputText(location,'location label',180),location_ids:ids.split(',').map(v=>identifier(v.trim()))}))
    if (new Set(categories.map(v=>v.category_code)).size !== categories.length || new Set(categories.map(v=>v.source_account_code)).size !== categories.length) throw Error('Category codes and account mappings must be unique.')
    const ids = locations.flatMap(v=>v.location_ids)
    if (new Set(locations.map(v=>v.location)).size !== locations.length || new Set(ids).size !== ids.length || ids.some(id=>!page.location_options.some(option=>option.location_id===id))) throw Error('Use unique actual location IDs from the available locations.')
    return JSON.stringify({...common,...proof,expected_publication_id:page.publication?.publication_id??null,categories,locations})
  }
  const publication = page.publication
  if (!publication) throw Error('Publish the source-backed categories and locations before loading a budget.')
  if (budget?.valid_to !== null && budget !== null) throw Error('Only a current open budget line can be superseded.')
  const fy=Number(values.fy), quarter=Number(values.quarter), category_code=Number(values.category_code), location=String(values.location??'')
  if (!String(values.fy??'').trim() || !Number.isInteger(fy) || fy < 2000 || fy > 2100 || !Number.isInteger(quarter) || quarter<1 || quarter>4) throw Error('Enter a valid financial year and quarter.')
  if (!String(values.category_code??'').trim() || !publication.categories.some(c=>c.category_code===category_code) || !publication.locations.some(l=>l.location===location)) throw Error('Choose a published category and location.')
  const amount=String(values.budget_paise??'').trim(), currency=String(values.currency??'').trim()
  if (!/^(0|[1-9][0-9]*)$/.test(amount) || amount.length>19 || BigInt(amount)>9223372036854775807n) throw Error('Enter a nonnegative whole amount in minor units, within the supported integer range.')
  if (!/^[A-Z]{3}$/.test(currency)) throw Error('Enter the three-letter currency code from the source.')
  if (budget && (budget.fy!==fy || budget.quarter!==quarter || budget.category_code!==category_code || budget.location!==location || budget.currency!==currency)) throw Error('A superseding line must retain the selected period, category, location and currency.')
  return JSON.stringify({...common,...proof,publication_id:publication.publication_id,expected_budget_line_id:budget?.budget_line_id??null,fy,quarter,category_code,location,budget_paise:amount,currency})
}

export function financePublicationForm(operation: FinanceOperation, values: FormValues, page: FinancePublicationPage, budget: FinanceBudgetLine | null): ContentSection[] {
  const reason=field(values,'reason','Reason','textarea',{required:true})
  if (operation==='prepare_source') return [{id:'source',title:'Prepare Finance source',description:'Create a source record, then attach its actual Approval file.',fields:[field(values,'title','Source title','text',{required:true}),reason]}]
  if (operation==='publish_categories') return [{id:'mapping',title:'Publish Finance mapping',description:'Paste the actual source rows. No category or location mapping is supplied by the application.',fields:[
    field(values,'categories','Categories (tab-separated)','textarea',{required:true,help:'One row per category: category code, source account code, label. Separate columns with tabs.'}),
    field(values,'locations','Locations (tab-separated)','textarea',{required:true,help:'One row: Finance location label, comma-separated actual location IDs. Separate the two columns with a tab.'}),reason]}]
  const locked=budget!==null
  return [{id:'budget',title:locked?'Supersede selected budget line':'Load new budget line',description:locked?'The selected open line is the expected predecessor. Its identity and currency stay fixed.':'A new line requires no existing open budget for this key. Open an existing line to supersede it.',fields:[
    field(values,'fy','Financial year','number',{required:true,readOnly:locked}),field(values,'quarter','Quarter (1-4)','number',{required:true,readOnly:locked}),
    field(values,'category_code','Published category','select',{required:true,readOnly:locked,options:[{value:'',label:'Choose category'},...(page.publication?.categories??[]).map(c=>({value:String(c.category_code),label:`${c.label} (${c.source_account_code})`}))]}),
    field(values,'location','Published location','select',{required:true,readOnly:locked,options:[{value:'',label:'Choose location'},...(page.publication?.locations??[]).map(l=>({value:l.location,label:l.location}))]}),
    field(values,'budget_paise','Amount, integer minor units','text',{required:true,help:'Use the source currency’s minor units. For INR, enter paise. Zero is permitted.'}),field(values,'currency','Currency code','text',{required:true,readOnly:locked}),reason]}]
}

/** Same rule as src/shared/india-time.ts's indiaFyForDate (server-only module, out of web/tsconfig.json's include; duplicated here rather than cross-imported to keep the client/server type boundary web/tsconfig.json states). India FY starts 1 April. */
export function indiaFyForCalendarDate(isoDate: string): number {
  const year = Number(isoDate.slice(0, 4))
  const month = Number(isoDate.slice(5, 7))
  return month >= 4 ? year : year - 1
}

// rigor: small — root-feedback.md (2026-09-08, third pass, "Root (Claude
// coordinator) review"): "FinanceWorkspace.tsx:48 default FY: derive the
// India calendar date with the existing India date helper, not
// new Date().toISOString().slice(0,10)." Same logic as
// src/shared/india-time.ts's indiaDateFromInstant (server-only module, out
// of web/tsconfig.json's include — duplicated for the same client/server
// boundary reason as indiaFyForCalendarDate above). A raw UTC slice reads
// the wrong calendar date for the first 5.5 hours of every IST day, which
// at the April 1 FY boundary computes the wrong financial year.
const INDIA_OFFSET_MINUTES = 330
export function indiaCalendarDateFromInstant(value: Date | string): string {
  const instant = value instanceof Date ? value : new Date(value)
  const india = new Date(instant.getTime() + INDIA_OFFSET_MINUTES * 60_000)
  const pad2 = (n: number) => String(n).padStart(2, '0')
  return `${india.getUTCFullYear()}-${pad2(india.getUTCMonth() + 1)}-${pad2(india.getUTCDate())}`
}

export type FinanceRecord = { id: string; title: string; cells: readonly [string, string, string, string, string]; facts: { label: string; value: string }[]; raw: FinanceBudgetLine }

const budgetLineStatus = (line: FinanceBudgetLine): string => line.valid_to === null ? 'In force' : `Superseded ${estateWhen(line.valid_to)}`

export function financeBudgetRecord(line: FinanceBudgetLine): FinanceRecord {
  return {
    id: line.budget_line_id,
    title: `FY ${line.fy}-${String((line.fy + 1) % 100).padStart(2, '0')} Q${line.quarter} · Category ${line.category_code} · ${line.location}`,
    cells: [
      `FY ${line.fy}-${String((line.fy + 1) % 100).padStart(2, '0')} Q${line.quarter}`,
      `Category ${line.category_code}`,
      line.location,
      financeMoney(line.budget_paise, line.currency),
      budgetLineStatus(line),
    ],
    facts: [
      { label: 'Budget line ID', value: line.budget_line_id },
      { label: 'Financial year', value: `${line.fy}-${String((line.fy + 1) % 100).padStart(2, '0')}` },
      { label: 'Quarter', value: `Q${line.quarter}` },
      { label: 'Category code', value: `Category ${line.category_code}` },
      { label: 'Location', value: line.location },
      { label: 'Amount', value: financeMoney(line.budget_paise, line.currency) },
      { label: 'Stored value', value: `${line.budget_paise} minor units (${line.currency})` },
      { label: 'Currency', value: line.currency },
      { label: 'Loaded by', value: line.loaded_by_actor_id },
      { label: 'Loaded at', value: estateWhen(line.valid_from) },
      { label: 'Row status', value: budgetLineStatus(line) },
    ],
    raw: line,
  }
}

export const FINANCE_COLUMNS = ['Period', 'Category code', 'Location', 'Amount', 'Status'] as const

export type LoadBudgetLineForm = Readonly<{
  fy: string; quarter: string; category_code: string; location: string; budget_paise: string; currency: string
}>

export type FinanceFilterForm = Readonly<{ fy: string; quarter: string; location: string }>

export function financeFilterForm(values: FormValues): ContentSection[] {
  return [{
    id: 'finance-filter', title: 'Filter budget lines', description: 'Financial year is required. Quarter and location narrow the same fy.',
    fields: [field(values, 'fy', 'Financial year'), field(values, 'quarter', 'Quarter (1-4)'), field(values, 'location', 'Location')],
  }]
}

// rigor: small — same governed slice.
export function financeListPath(filters: FinanceFilterForm): string {
  const fy = Number(filters.fy.trim())
  if (!filters.fy.trim() || !Number.isSafeInteger(fy)) throw new Error('Enter a financial year to search.')
  const q = new URLSearchParams({ fy: String(fy) })
  if (filters.quarter.trim()) q.set('quarter', filters.quarter.trim())
  if (filters.location.trim()) q.set('location', filters.location.trim())
  return `/api/finance-portal/budget-lines?${q}`
}

export function financeFailure(error: unknown): string {
  if (error instanceof WorkflowError) return error.message
  return error instanceof Error && error.message ? error.message : 'The response could not be confirmed. Retry the same attempt or reload to check the current state.'
}
