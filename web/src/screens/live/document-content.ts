import type { DocumentMetadata, DocumentUpload } from '../../../../src/services/document-portal'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'

export type { DocumentMetadata }
export type DocumentScope = { entityType: 10 | 40 | 50 | 60 | 70 | 80; entityId: string; label: string }
export type SelectedDocumentFile = { name: string; contentType: string; bytes: number; base64: string; sha256: string }
export const DOCUMENT_TYPES: Record<number, string> = { 10: 'Invoice', 20: 'Quote', 30: 'Purchase order', 40: 'Approval', 50: 'Contract', 60: 'Receipt proof', 70: 'Security evidence' }
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
const parts = ['taxable_value_paise', 'cgst_paise', 'sgst_paise', 'igst_paise', 'other_tax_paise'] as const
const paise = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v) && BigInt(v) <= 9223372036854775807n
const text = (v: unknown): v is string => typeof v === 'string' && Boolean(v.trim())
const nullableText = (v: unknown) => v === null || text(v)
const financialType = (type: number) => [10, 20, 30].includes(type)

export function parseDocument(value: unknown, scope: DocumentScope): DocumentMetadata {
  const d = object(value)
  if (!uuid(d.document_id) || !Number.isInteger(d.document_type_code) || !Object.hasOwn(DOCUMENT_TYPES, Number(d.document_type_code)) ||
    !text(d.document_type_alias) || typeof d.is_financial !== 'boolean' || d.is_financial !== financialType(Number(d.document_type_code)) ||
    !text(d.vendor_name) || !nullableText(d.invoice_number) || !(d.invoice_date === null || calendarDate(d.invoice_date)) || !nullableText(d.vendor_gstin) ||
    !nullableText(d.uploaded_by_person_id) || !instant(d.recorded_at) || !Array.isArray(d.tags)) throw Error('Invalid document record')
  const tags = d.tags.map(value => { const tag = object(value)
    if (!Number.isInteger(tag.entity_type_code) || ![10, 20, 30, 40, 50, 60, 70, 80].includes(Number(tag.entity_type_code)) || !uuid(tag.entity_id) || !text(tag.entity_type_alias)) throw Error('Invalid document link')
    return tag })
  if (!tags.some(t => t.entity_type_code === scope.entityType && t.entity_id === scope.entityId) ||
    new Set(tags.map(t => `${t.entity_type_code}:${t.entity_id}`)).size !== tags.length) throw Error('Document scope mismatch')
  if (d.is_financial) {
    const f = object(d.financial)
    if (!paise(f.total_paise) || typeof f.currency !== 'string' || !/^[A-Z]{3}$/.test(f.currency) || !parts.every(k => f[k] === null || paise(f[k])) ||
      !(f.fx_rate === null || typeof f.fx_rate === 'string' && /^(?:[1-9][0-9]*|0)(?:\.[0-9]{1,18})?$/.test(f.fx_rate) && /[1-9]/.test(f.fx_rate)) ||
      !(f.fx_date === null || calendarDate(f.fx_date)) || (f.fx_rate === null) !== (f.fx_date === null)) throw Error('Invalid document money')
  } else if (d.financial !== null) throw Error('Unexpected document money')
  if (d.blob !== null) {
    const b = object(d.blob)
    if (typeof b.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(b.sha256) || !Number.isSafeInteger(b.byte_length) || Number(b.byte_length) <= 0 || Number(b.byte_length) > MAX_DOCUMENT_BYTES ||
      !['application/pdf', 'image/png', 'image/jpeg'].includes(String(b.content_type)) || !text(b.file_name) || /[/\\\u0000-\u001f]/.test(b.file_name) || !uuid(b.audit_event_id)) throw Error('Invalid stored document')
  }
  return d as DocumentMetadata
}
export function parseDocumentPage(value: unknown, scope: DocumentScope, after?: string): { rows: DocumentMetadata[]; nextCursor: string | null } {
  const p = object(value)
  if (!Array.isArray(p.rows) || !(p.next_cursor === null || uuid(p.next_cursor)) || p.next_cursor === after) throw Error('Invalid document page')
  const rows = p.rows.map(v => parseDocument(v, scope))
  if (new Set(rows.map(r => r.document_id)).size !== rows.length || (p.next_cursor !== null && !rows.length)) throw Error('Invalid document pagination')
  return { rows, nextCursor: p.next_cursor as string | null }
}
export function documentUsable(document: DocumentMetadata, types: readonly number[]): boolean {
  return types.includes(document.document_type_code) && document.blob !== null
}
export async function readDocumentFile(file: File): Promise<SelectedDocumentFile> {
  if (!file.size || file.size > MAX_DOCUMENT_BYTES) throw Error('Choose a non-empty file of at most 5 MiB.')
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type) || /[/\\\u0000-\u001f]/.test(file.name) || file.name.length > 180) throw Error('Choose a PDF, PNG or JPEG with a valid file name.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''; for (let at = 0; at < bytes.length; at += 16384) binary += String.fromCharCode(...bytes.subarray(at, at + 16384))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return { name: file.name, contentType: file.type, bytes: file.size, base64: btoa(binary), sha256: Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') }
}
export function documentUploadBody(scope: DocumentScope, types: readonly number[], file: SelectedDocumentFile, values: FormValues, key: string): string {
  const required = (id: string, label: string) => { const v = values[id]; if (typeof v !== 'string' || !v.trim()) throw Error(`Enter ${label}.`); return v.trim() }
  const optional = (id: string) => typeof values[id] === 'string' && values[id].trim() ? values[id].trim() : null
  const type = Number(values.document_type_code)
  if (!uuid(key) || !uuid(scope.entityId) || !types.includes(type)) throw Error('Choose the required document type.')
  const invoiceDate = optional('invoice_date'); if (invoiceDate !== null && !calendarDate(invoiceDate)) throw Error('Enter a valid document date.')
  let financial: DocumentUpload['financial'] = null
  if (financialType(type)) {
    const total = required('total_paise', 'the total as integer paise'); const currency = required('currency', 'the currency')
    if (!paise(total) || !/^[A-Z]{3}$/.test(currency)) throw Error('Use integer paise and a three-letter uppercase currency code.')
    const tax = Object.fromEntries(parts.map(k => [k, optional(k)])) as Record<typeof parts[number], string | null>
    if (!parts.every(k => tax[k] === null || paise(tax[k]))) throw Error('Tax amounts must be integer paise; leave an unrecorded component blank.')
    const fxRate = optional('fx_rate'); const fxDate = optional('fx_date')
    if ((fxRate === null) !== (fxDate === null) || fxDate !== null && !calendarDate(fxDate) || fxRate !== null && (!/^(?:[1-9][0-9]*|0)(?:\.[0-9]{1,18})?$/.test(fxRate) || !/[1-9]/.test(fxRate))) throw Error('Record both a positive FX rate and its date, or leave both blank.')
    financial = { total_paise: total, currency, ...tax, fx_rate: fxRate, fx_date: fxDate }
  }
  const body: DocumentUpload = { idempotency_key: key, file_name: file.name, content_type: file.contentType, content_base64: file.base64,
    document_type_code: type, vendor_name: required('vendor_name', 'the actual issuer or vendor'), invoice_number: optional('invoice_number'), invoice_date: invoiceDate,
    vendor_gstin: optional('vendor_gstin'), financial, tags: [{ entity_type_code: scope.entityType, entity_id: scope.entityId }] }
  return JSON.stringify(body)
}
export function parseUploadedDocument(value: unknown, scope: DocumentScope, body: string, file: SelectedDocumentFile): DocumentMetadata {
  const d = parseDocument(value, scope); const expected = JSON.parse(body) as DocumentUpload
  if (!d.blob || d.blob.sha256 !== file.sha256 || d.blob.byte_length !== file.bytes || d.blob.file_name !== file.name || d.blob.content_type !== file.contentType ||
    d.document_type_code !== expected.document_type_code || d.vendor_name !== expected.vendor_name || d.invoice_number !== expected.invoice_number || d.invoice_date !== expected.invoice_date ||
    d.vendor_gstin !== expected.vendor_gstin || (expected.financial === null ? d.financial !== null : !d.financial || Object.entries(expected.financial).some(([k, v]) => d.financial![k as keyof typeof d.financial] !== v)))
    throw Error('The upload receipt did not match the selected file and metadata. Retry the same attempt.')
  return d
}
export function documentForm(values: FormValues, types: readonly number[]): ContentSection[] {
  const result: ContentSection[] = [{ id: 'document-metadata', title: 'Document metadata', description: 'Choose the actual file, then transcribe its issuer and any recorded document details.', fields: [
    field(values, 'document_type_code', 'Document type', 'select', { required: true, options: [{ value: '', label: 'Choose document type' }, ...types.map(t => ({ value: String(t), label: DOCUMENT_TYPES[t]! }))] }),
    field(values, 'vendor_name', 'Issuer or vendor', 'text', { required: true }), field(values, 'invoice_number', 'Document number'),
    field(values, 'invoice_date', 'Document date', 'date'), field(values, 'vendor_gstin', 'Vendor GSTIN'),
  ] }]
  if (financialType(Number(values.document_type_code))) result.push({ id: 'document-money', title: 'Amounts recorded on the document', description: 'Enter exact integer paise. Blank tax fields remain unrecorded.', fields: [
    field(values, 'total_paise', 'Total (integer paise)', 'text', { required: true }), field(values, 'currency', 'Currency', 'text', { required: true }),
    ...parts.map(k => field(values, k, ({ taxable_value_paise: 'Taxable value', cgst_paise: 'CGST', sgst_paise: 'SGST', igst_paise: 'IGST', other_tax_paise: 'Other tax' })[k] + ' (integer paise)')),
    field(values, 'fx_rate', 'Recorded FX rate'), field(values, 'fx_date', 'FX rate date', 'date'),
  ] })
  return result
}
export function documentFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      DocumentScopeRefused: 'You cannot access documents for this record.', DocumentAccessRefused: 'Your current role cannot perform this document action.',
      DocumentBytesRefused: 'The file contents could not be validated. Choose a valid PDF, PNG or JPEG.', DocumentMediaRefused: 'Choose a valid PDF, PNG or JPEG.',
      DocumentSizeRefused: 'The selected file exceeds the 5 MiB limit.', DocumentGstRefused: 'The recorded GST components do not match the document total.',
      DocumentEntityUnavailable: 'This record is no longer available for document links. Reload it before uploading.',
      DocumentIdempotencyConflict: 'This attempt key belongs to different file data. Reload the record before starting a new upload.',
      DocumentStorageOrDatabaseUnavailable: 'The upload result is uncertain. Retry the same attempt to confirm the stored document.',
    }
    return messages[error.code] ?? (error.status === 413 ? 'The selected file exceeds the upload limit.' : error.status === 415 ? 'The file contents are not a supported PDF, PNG or JPEG.' : failureText(error))
  }
  return error instanceof Error ? error.message : 'The document action failed. Retry the same attempt if the upload result is uncertain.'
}
