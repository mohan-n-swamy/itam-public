// Pure parsing and command building for the C59 Finance spend surface. No amount is typed here:
// invoice totals and order line totals are read by the server from recorded evidence.
import { object, uuid, instant } from './workflow-api'
import { estateWhen } from './estate-read'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { financeMoney } from './finance-content'

type Fact = { label: string; value: string }
export type FinanceSpendRollupRow = Readonly<{ fy: number; quarter: number; category_code: number; location: string; currency: string;
  actual_paise: string; committed_paise: string; invoice_count: number; order_count: number }>
export type FinanceSpendManifest = Readonly<{ manifest_id: string; manifest_number: string; publication_id: string; source_id: string; document_id: string; source_sha256: string;
  source_digest: string; external_manifest_reference: string; completeness_statement: string; exclusion_count: number; actor_person_id: string; audit_event_id: string; recorded_at: string }>
export type FinanceSpendInvoice = Readonly<{ document_id: string; invoice_number: string | null; invoice_date: string | null; vendor_name: string; total_paise: string; currency: string }>
export type FinanceSpendOrder = Readonly<{ order_id: string; reference: string; location_id: string; total_paise: string | null; currency: string }>
export type FinanceSpendPage = Readonly<{ manifest: FinanceSpendManifest | null; refusal: string | null; rollup: readonly FinanceSpendRollupRow[] | null; publication_id: string | null;
  can_publish: boolean; max_rows: number; sources: Readonly<{ invoices: readonly FinanceSpendInvoice[]; orders: readonly FinanceSpendOrder[]; truncated: boolean }> | null }>

const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const paise = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v)
const whole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const invalid = (): never => { throw Error('Invalid Finance spend response') }
const nullableText = (v: unknown): string | null => v === null ? null : text(v) ? v : invalid()

export function parseFinanceSpend(payload: unknown): FinanceSpendPage {
  const row = object(payload)
  if (!Array.isArray(row.allowed_operations) || !whole(row.max_rows, 1, 100000) || !(row.refusal === null || text(row.refusal))) return invalid()
  let manifest: FinanceSpendManifest | null = null
  if (row.manifest !== null) {
    const m = object(row.manifest)
    if (![m.manifest_id, m.publication_id, m.source_id, m.document_id, m.audit_event_id].every(uuid) || !instant(m.recorded_at) || !Array.isArray(m.exclusions) ||
        ![m.manifest_number, m.source_sha256, m.source_digest, m.external_manifest_reference, m.completeness_statement, m.actor_person_id].every(text)) return invalid()
    manifest = { manifest_id: m.manifest_id as string, manifest_number: m.manifest_number as string, publication_id: m.publication_id as string, source_id: m.source_id as string, document_id: m.document_id as string,
      source_sha256: m.source_sha256 as string, source_digest: m.source_digest as string, external_manifest_reference: m.external_manifest_reference as string, completeness_statement: m.completeness_statement as string,
      exclusion_count: m.exclusions.length, actor_person_id: m.actor_person_id as string, audit_event_id: m.audit_event_id as string, recorded_at: m.recorded_at }
  }
  // A rollup without its manifest, or alongside a refusal, would present unsourced money: refuse the whole response.
  if (row.rollup !== null && (!Array.isArray(row.rollup) || !manifest || row.refusal !== null)) return invalid()
  if (row.rollup === null && row.refusal === null) return invalid()
  const rollup = row.rollup === null ? null : (row.rollup as unknown[]).map(value => { const r = object(value)
    if (!whole(r.fy, 2000, 2100) || !whole(r.quarter, 1, 4) || !whole(r.category_code, -32768, 32767) || !text(r.location) || r.currency !== 'INR' || !paise(r.actual_paise) || !paise(r.committed_paise) ||
        !whole(r.invoice_count, 0, 1e9) || !whole(r.order_count, 0, 1e9)) return invalid()
    return { fy: r.fy, quarter: r.quarter, category_code: r.category_code, location: r.location, currency: r.currency, actual_paise: r.actual_paise, committed_paise: r.committed_paise, invoice_count: r.invoice_count, order_count: r.order_count } })
  let sources: FinanceSpendPage['sources'] = null
  if (row.sources !== null) {
    const s = object(row.sources)
    if (!Array.isArray(s.invoices) || !Array.isArray(s.orders) || typeof s.truncated !== 'boolean') return invalid()
    sources = { truncated: s.truncated, invoices: s.invoices.map(value => { const v = object(value)
        if (!uuid(v.document_id) || !text(v.vendor_name) || !paise(v.total_paise) || !text(v.currency)) return invalid()
        return { document_id: v.document_id, invoice_number: nullableText(v.invoice_number), invoice_date: nullableText(v.invoice_date), vendor_name: v.vendor_name, total_paise: v.total_paise, currency: v.currency } }),
      orders: s.orders.map(value => { const v = object(value)
        if (!uuid(v.order_id) || !uuid(v.location_id) || !text(v.reference) || !text(v.currency) || !(v.total_paise === null || paise(v.total_paise))) return invalid()
        return { order_id: v.order_id, reference: v.reference, location_id: v.location_id, total_paise: v.total_paise, currency: v.currency } }) }
  }
  const publication = row.publication === null ? null : object(row.publication)
  if (publication && !uuid(publication.publication_id)) return invalid()
  return { manifest, refusal: row.refusal as string | null, rollup, publication_id: publication ? publication.publication_id as string : null,
    can_publish: row.allowed_operations.includes('publish_spend_manifest'), max_rows: row.max_rows, sources }
}

const period = (r: { fy: number; quarter: number }) => `FY ${r.fy}-${String((r.fy + 1) % 100).padStart(2, '0')} Q${r.quarter}`
export const FINANCE_SPEND_COLUMNS = ['Period', 'Category code', 'Location', 'Actual (invoices)', 'Committed (approved orders)'] as const
export const financeSpendRowId = (r: FinanceSpendRollupRow) => JSON.stringify([r.fy, r.quarter, r.category_code, r.location])
export function financeSpendRows(page: FinanceSpendPage): { id: string; cells: readonly [string, string, string, string, string] }[] {
  return (page.rollup ?? []).map(r => ({ id: financeSpendRowId(r), cells: [period(r), `Category ${r.category_code}`, r.location, financeMoney(r.actual_paise, r.currency), financeMoney(r.committed_paise, r.currency)] as const }))
}
export function financeSpendRowFacts(r: FinanceSpendRollupRow): Fact[] {
  return [{ label: 'Period', value: period(r) }, { label: 'Category code', value: `Category ${r.category_code}` }, { label: 'Location', value: r.location },
    { label: 'Actual from invoices', value: `${financeMoney(r.actual_paise, r.currency)} · ${r.invoice_count} invoice(s) · ${r.actual_paise} paise` },
    { label: 'Committed from approved orders not settled by an invoice', value: `${financeMoney(r.committed_paise, r.currency)} · ${r.order_count} order(s) · ${r.committed_paise} paise` }]
}
export function financeSpendFacts(page: FinanceSpendPage): Fact[] {
  const m = page.manifest
  return [
    ...(page.refusal ? [{ label: 'Actual and committed spend', value: page.refusal }] : page.rollup?.length === 0 ? [{ label: 'Actual and committed spend', value: 'The current manifest attributes no invoice or order. This zero is published by Finance, not assumed.' }] : []),
    ...(m ? [{ label: 'Current manifest', value: `${m.manifest_number} · ${m.manifest_id}` }, { label: 'Published at', value: estateWhen(m.recorded_at) }, { label: 'Published by', value: m.actor_person_id },
      { label: 'External manifest reference', value: m.external_manifest_reference }, { label: 'Finance completeness statement', value: m.completeness_statement },
      { label: 'Excluded records', value: String(m.exclusion_count) }, { label: 'Approval document', value: m.document_id }, { label: 'Approval SHA-256', value: m.source_sha256 },
      { label: 'Source fingerprint', value: m.source_digest }, { label: 'Mapping publication', value: m.publication_id }, { label: 'Audit event', value: m.audit_event_id }] : []),
    ...(page.sources?.truncated ? [{ label: 'Recorded sources', value: `More than ${page.max_rows} recorded sources exist; one manifest cannot cover them.` }] : []),
  ]
}
/** Recorded evidence Finance attributes: identifiers to copy, with the amounts the server will use. */
export function financeSpendSourceFacts(page: FinanceSpendPage): Fact[] {
  if (!page.sources) return []
  return [...page.sources.invoices.map(v => ({ label: `Recorded invoice · ${v.invoice_number ?? 'no invoice number'} · ${v.invoice_date ?? 'no invoice date'} · ${v.vendor_name} · ${financeMoney(v.total_paise, v.currency)}`, value: v.document_id })),
    ...page.sources.orders.map(v => ({ label: `Approved order · ${v.reference} · ${v.total_paise === null ? 'no recorded line total' : financeMoney(v.total_paise, v.currency)} · site ${v.location_id}`, value: v.order_id }))]
}
export function financeSpendReceiptFacts(receipt: Record<string, unknown>): Fact[] {
  const labels: Record<string, string> = { manifest_id: 'Manifest ID', previous_manifest_id: 'Previous manifest', publication_id: 'Mapping publication', document_id: 'Approval document', source_sha256: 'Approval SHA-256',
    source_digest: 'Source fingerprint', invoice_count: 'Invoices attributed', commitment_count: 'Orders committed', settlement_count: 'Orders settled by an invoice', exclusion_count: 'Records excluded',
    actual_paise: 'Actual, paise', committed_paise: 'Committed, paise', audit_event_id: 'Audit event' }
  return [...Object.entries(labels).flatMap(([key, label]) => typeof receipt[key] === 'string' || typeof receipt[key] === 'number' ? [{ label, value: String(receipt[key]) }] : []),
    ...(instant(receipt.recorded_at) ? [{ label: 'Recorded at', value: estateWhen(receipt.recorded_at) }] : [])]
}

export function financeSpendForm(values: FormValues): ContentSection[] {
  const rows = (id: string, label: string, help: string) => field(values, id, label, 'textarea', { help })
  return [{ id: 'spend-manifest', title: 'Publish Finance spend manifest', description: 'Paste Finance’s actual source rows. Amounts are never entered: the recorded invoice total and approved order lines are used. Every recorded invoice and approved order must be attributed, settled or excluded.',
    fields: [field(values, 'external_manifest_reference', 'External manifest reference', 'text', { required: true }), field(values, 'completeness_statement', 'Finance completeness statement', 'textarea', { required: true }),
      rows('invoices', 'Invoices (tab-separated)', 'One row per invoice: external record ID, invoice document ID, published category code, published location. The invoice date fixes the period.'),
      rows('commitments', 'Approved orders not yet invoiced (tab-separated)', 'One row per order: external record ID, order ID, published category code, published location, financial year, quarter.'),
      rows('settlements', 'Orders settled in full by an invoice (tab-separated)', 'One row: invoice document ID, order ID. Totals must match exactly.'),
      rows('exclusions', 'Excluded records (tab-separated)', 'One row: invoice document ID or order ID, Finance’s reason.'),
      field(values, 'reason', 'Reason', 'textarea', { required: true })] }]
}
function tsv(value: unknown, columns: number, label: string, max: number): string[][] {
  if (typeof value !== 'string' || !value.trim()) return []
  const rows = value.trim().split(/\r?\n/).map(line => line.split('\t').map(cell => cell.trim()))
  if (rows.length > max || rows.some(row => row.length !== columns || row.some(cell => !cell))) throw Error(`${label}: each row requires ${columns} tab-separated values, at most ${max} rows.`)
  return rows
}
// Mirrors the server boundary: prose keeps its line breaks, every other value is one line, and the message says which rule failed.
const entered = (value: unknown, label: string, max = 2000, prose = false): string => {
  if (typeof value !== 'string' || !value.trim()) throw Error(`Enter ${label}.`)
  if (value.length > max) throw Error(`Shorten ${label} to at most ${max} characters.`)
  if (/\p{Cs}/u.test(value) || (prose ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(value))
    throw Error(prose ? `Remove the unsupported control characters from ${label}.` : `Enter ${label} as a single line without line breaks or tabs.`)
  return value.trim()
}
const id = (value: string, label: string): string => { if (!uuid(value)) throw Error(`${label} must be a recorded identifier.`); return value.toLowerCase() }
const integer = (value: string, min: number, max: number, label: string): number => { if (!/^-?\d+$/.test(value) || Number(value) < min || Number(value) > max) throw Error(`${label} must be a whole number from Finance’s source.`); return Number(value) }

/** Called once per new intent; the caller retains the returned bytes for an uncertain outcome. */
export function financeSpendBody(values: FormValues, key: string, page: FinanceSpendPage, sourceId: string | null, documentId: string | null): string {
  if (!page.can_publish) throw Error('Your current Finance authority does not allow this action.')
  if (!sourceId || !documentId) throw Error('Choose a Finance source and its uploaded Approval document first.')
  if (!page.publication_id) throw Error('Publish the source-backed categories and locations before publishing spend.')
  if (!page.sources || page.sources.truncated) throw Error('Recorded sources are unavailable or exceed one manifest.')
  const invoiceIds = new Set(page.sources.invoices.map(v => v.document_id)), orderIds = new Set(page.sources.orders.map(v => v.order_id))
  const scope = (record: string, category: string, location: string) => ({ external_record_id: entered(record, 'the external record ID', 200), category_code: integer(category, -32768, 32767, 'Category code'), location: entered(location, 'the published location', 180) })
  const invoices = tsv(values.invoices, 4, 'Invoices', page.max_rows).map(([record, document, category, location]) => ({ ...scope(record, category, location), invoice_document_id: id(document, 'Invoice document ID') }))
  const commitments = tsv(values.commitments, 6, 'Approved orders', page.max_rows).map(([record, order, category, location, fy, quarter]) =>
    ({ ...scope(record, category, location), order_id: id(order, 'Order ID'), fy: integer(fy, 2000, 2100, 'Financial year'), quarter: integer(quarter, 1, 4, 'Quarter') }))
  const settlements = tsv(values.settlements, 2, 'Settlements', page.max_rows).map(([document, order]) => ({ invoice_document_id: id(document, 'Invoice document ID'), order_id: id(order, 'Order ID') }))
  const exclusions = tsv(values.exclusions, 2, 'Exclusions', page.max_rows).map(([record, reason]) => { const recorded = id(record, 'Excluded record')
    if (!invoiceIds.has(recorded) && !orderIds.has(recorded)) throw Error(`Excluded record ${recorded} is not a recorded invoice or approved order.`)
    return { invoice_document_id: invoiceIds.has(recorded) ? recorded : null, order_id: invoiceIds.has(recorded) ? null : recorded, reason: entered(reason, 'Finance’s exclusion reason') } })
  return JSON.stringify({ idempotency_key: id(key, 'Attempt key'), reason: entered(values.reason, 'a reason', 2000, true), source_id: id(sourceId, 'Finance source'), document_id: id(documentId, 'Approval document'),
    publication_id: page.publication_id, expected_manifest_id: page.manifest?.manifest_id ?? null, external_manifest_reference: entered(values.external_manifest_reference, 'the external manifest reference', 500),
    completeness_statement: entered(values.completeness_statement, 'Finance’s completeness statement', 2000, true), invoices, commitments, settlements, exclusions })
}
