// Pure parsing and command building for the C72 Finance SKU-to-category surface. No category is suggested or inferred here:
// a missing or stale mapping renders the server's refusal, and every row Finance publishes is typed from Finance's own artifact.
import { object, uuid, instant } from './workflow-api'
import { estateWhen } from './estate-read'
import { field, type ContentSection, type FormValues } from './workflow-content'

type Fact = { label: string; value: string }
export type FinanceSkuCategoryRow = Readonly<{ sku_code: number; category_code: number }>
export type FinanceSkuCategoryMapping = Readonly<{ mapping_id: string; mapping_number: string; previous_mapping_id: string | null; publication_id: string; source_id: string; document_id: string;
  source_sha256: string; actor_person_id: string; audit_event_id: string; recorded_at: string; mappings: readonly FinanceSkuCategoryRow[] }>
export type FinanceSkuCategoryPage = Readonly<{ mapping: FinanceSkuCategoryMapping | null; refusal: string | null; publication_id: string | null;
  categories: readonly Readonly<{ category_code: number; source_account_code: string; label: string }>[]; skus: readonly Readonly<{ sku_code: number; active: boolean; spec_text: string }>[];
  unmapped_sku_codes: readonly number[]; can_publish: boolean; max_rows: number }>

const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const code = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= -32768 && v <= 32767
const invalid = (): never => { throw Error('Invalid Finance SKU category response') }

export function parseFinanceSkuCategory(payload: unknown): FinanceSkuCategoryPage {
  const row = object(payload)
  if (!Array.isArray(row.allowed_operations) || !code(row.max_rows) || row.max_rows < 1 || !(row.refusal === null || text(row.refusal)) || !Array.isArray(row.skus) || !Array.isArray(row.unmapped_sku_codes) || !row.unmapped_sku_codes.every(code)) return invalid()
  let mapping: FinanceSkuCategoryMapping | null = null
  if (row.mapping !== null) {
    const m = object(row.mapping)
    if (![m.mapping_id, m.publication_id, m.source_id, m.document_id, m.audit_event_id].every(uuid) || !(m.previous_mapping_id === null || uuid(m.previous_mapping_id)) || !instant(m.recorded_at) ||
        ![m.mapping_number, m.source_sha256, m.actor_person_id].every(text) || !Array.isArray(m.mappings) || !m.mappings.length) return invalid()
    const mappings = m.mappings.map(value => { const r = object(value); if (!code(r.sku_code) || !code(r.category_code)) return invalid(); return { sku_code: r.sku_code, category_code: r.category_code } })
    if (new Set(mappings.map(r => r.sku_code)).size !== mappings.length) return invalid()
    mapping = { mapping_id: m.mapping_id as string, mapping_number: m.mapping_number as string, previous_mapping_id: m.previous_mapping_id as string | null, publication_id: m.publication_id as string, source_id: m.source_id as string,
      document_id: m.document_id as string, source_sha256: m.source_sha256 as string, actor_person_id: m.actor_person_id as string, audit_event_id: m.audit_event_id as string, recorded_at: m.recorded_at, mappings }
  }
  // No mapping with no refusal would read as "nothing to map": the server always names that gap, so refuse the response.
  if (!mapping && row.refusal === null) return invalid()
  const publication = row.publication === null ? null : object(row.publication)
  if (publication && (!uuid(publication.publication_id) || !Array.isArray(publication.categories))) return invalid()
  const categories = publication ? (publication.categories as unknown[]).map(value => { const c = object(value)
    if (!code(c.category_code) || !text(c.source_account_code) || !text(c.label)) return invalid()
    return { category_code: c.category_code, source_account_code: c.source_account_code, label: c.label } }) : []
  // A mapping served without a refusal must be bound to the publication shown beside it.
  if (mapping && row.refusal === null && mapping.publication_id !== publication?.publication_id) return invalid()
  const skus = row.skus.map(value => { const s = object(value); if (!code(s.sku_code) || typeof s.active !== 'boolean' || typeof s.spec_text !== 'string') return invalid()
    return { sku_code: s.sku_code, active: s.active, spec_text: s.spec_text } })
  return { mapping, refusal: row.refusal as string | null, publication_id: publication ? publication.publication_id as string : null, categories, skus, unmapped_sku_codes: row.unmapped_sku_codes as number[],
    can_publish: row.allowed_operations.includes('publish_sku_category_mapping'), max_rows: row.max_rows }
}

export const FINANCE_SKU_CATEGORY_COLUMNS = ['SKU code', 'Catalogue specification', 'Category code', 'Finance category', 'Finance account'] as const
/** Rows are served only while the mapping is current; a stale mapping's rows are history, not categories. */
export function financeSkuCategoryRows(page: FinanceSkuCategoryPage): { id: string; cells: readonly [string, string, string, string, string] }[] {
  if (!page.mapping || page.refusal) return []
  return page.mapping.mappings.map(r => { const sku = page.skus.find(s => s.sku_code === r.sku_code), category = page.categories.find(c => c.category_code === r.category_code)
    return { id: String(r.sku_code), cells: [`SKU ${r.sku_code}`, sku ? sku.spec_text + (sku.active ? '' : ' · inactive') : 'Not in the catalogue read', `Category ${r.category_code}`,
      category?.label ?? 'Not in the published categories', category?.source_account_code ?? 'Not in the published categories'] as const } })
}
export function financeSkuCategoryRowFacts(page: FinanceSkuCategoryPage, id: string): Fact[] {
  const row = financeSkuCategoryRows(page).find(r => r.id === id)
  return row ? [...FINANCE_SKU_CATEGORY_COLUMNS.map((label, i) => ({ label, value: row.cells[i]! })), { label: 'Mapping', value: page.mapping!.mapping_id }, { label: 'Category publication', value: page.mapping!.publication_id }] : []
}
export function financeSkuCategoryFacts(page: FinanceSkuCategoryPage): Fact[] {
  const m = page.mapping
  return [
    ...(page.refusal ? [{ label: 'SKU-to-category mapping', value: page.refusal }] : []),
    ...(m ? [{ label: page.refusal ? 'Last mapping (not served)' : 'Current mapping', value: `${m.mapping_number} · ${m.mapping_id}` }, { label: 'Published at', value: estateWhen(m.recorded_at) }, { label: 'Published by', value: m.actor_person_id },
      { label: 'SKUs mapped', value: String(m.mappings.length) }, { label: 'Category publication', value: m.publication_id }, { label: 'Finance source', value: m.source_id }, { label: 'Approval document', value: m.document_id },
      { label: 'Approval SHA-256', value: m.source_sha256 }, { label: 'Audit event', value: m.audit_event_id }] : []),
    ...(!page.refusal && page.unmapped_sku_codes.length ? [{ label: 'Catalogue SKUs Finance has not mapped', value: `${page.unmapped_sku_codes.map(c => `SKU ${c}`).join(', ')}. A budget evaluation for one of these records the category as unavailable.` }] : []),
  ]
}
/** Codes to copy while typing Finance's rows: what the catalogue and the head publication carry, never a pairing. */
export function financeSkuCategoryReferenceFacts(page: FinanceSkuCategoryPage): Fact[] {
  return [...page.categories.map(c => ({ label: `Published category · ${c.label} · ${c.source_account_code}`, value: String(c.category_code) })),
    ...page.skus.map(s => ({ label: `Catalogue SKU · ${s.spec_text}${s.active ? '' : ' · inactive'}`, value: String(s.sku_code) }))]
}
export function financeSkuCategoryReceiptFacts(receipt: Record<string, unknown>): Fact[] {
  const labels: Record<string, string> = { mapping_id: 'Mapping ID', previous_mapping_id: 'Previous mapping', publication_id: 'Category publication', source_id: 'Finance source', document_id: 'Approval document',
    source_sha256: 'Approval SHA-256', mapping_count: 'SKUs mapped', audit_event_id: 'Audit event' }
  return [...Object.entries(labels).flatMap(([key, label]) => typeof receipt[key] === 'string' || typeof receipt[key] === 'number' ? [{ label, value: String(receipt[key]) }] : []),
    ...(instant(receipt.recorded_at) ? [{ label: 'Recorded at', value: estateWhen(receipt.recorded_at) }] : [])]
}

export function financeSkuCategoryForm(values: FormValues): ContentSection[] {
  return [{ id: 'sku-category-mapping', title: 'Publish Finance SKU-to-category mapping', description: 'Paste Finance’s actual rows. Each publication restates the whole mapping; a SKU left out is recorded as not mapped by Finance.',
    fields: [field(values, 'mappings', 'SKU to category (tab-separated)', 'textarea', { required: true, help: 'One row per SKU: catalogue SKU code, published category code.' }),
      field(values, 'reason', 'Reason', 'textarea', { required: true })] }]
}
const id = (value: string, label: string): string => { if (!uuid(value)) throw Error(`${label} must be a recorded identifier.`); return value.toLowerCase() }
const integer = (value: string, label: string): number => { if (!/^-?\d+$/.test(value) || Number(value) < -32768 || Number(value) > 32767) throw Error(`${label} must be a whole number from Finance’s source.`); return Number(value) }

/** Called once per new intent; the caller retains the returned bytes for an uncertain outcome. */
export function financeSkuCategoryBody(values: FormValues, key: string, page: FinanceSkuCategoryPage, sourceId: string | null, documentId: string | null): string {
  if (!page.can_publish) throw Error('Your current Finance authority does not allow this action.')
  if (!sourceId || !documentId) throw Error('Choose a Finance source and its uploaded Approval document first.')
  if (!page.publication_id) throw Error('Publish the source-backed categories and locations before publishing the SKU mapping.')
  const reason = values.reason
  if (typeof reason !== 'string' || !reason.trim()) throw Error('Enter a reason.')
  if (reason.length > 2000 || /\p{Cs}/u.test(reason) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reason)) throw Error('Shorten the reason to at most 2000 characters without control characters.')
  const lines = typeof values.mappings === 'string' && values.mappings.trim() ? values.mappings.trim().split(/\r?\n/).map(line => line.split('\t').map(cell => cell.trim())) : []
  if (!lines.length || lines.length > page.max_rows || lines.some(row => row.length !== 2 || row.some(cell => !cell))) throw Error(`SKU to category: each row requires 2 tab-separated values, 1 to ${page.max_rows} rows.`)
  const mappings = lines.map(([sku, category]) => ({ sku_code: integer(sku, 'SKU code'), category_code: integer(category, 'Category code') }))
  for (const m of mappings) {
    if (!page.skus.some(s => s.sku_code === m.sku_code)) throw Error(`SKU ${m.sku_code} is not in the catalogue.`)
    if (!page.categories.some(c => c.category_code === m.category_code)) throw Error(`Category ${m.category_code} is not in the published Finance categories.`)
  }
  if (new Set(mappings.map(m => m.sku_code)).size !== mappings.length) throw Error('A SKU appears more than once.')
  return JSON.stringify({ idempotency_key: id(key, 'Attempt key'), reason: reason.trim(), source_id: id(sourceId, 'Finance source'), document_id: id(documentId, 'Approval document'),
    publication_id: page.publication_id, expected_mapping_id: page.mapping?.mapping_id ?? null, mappings })
}
