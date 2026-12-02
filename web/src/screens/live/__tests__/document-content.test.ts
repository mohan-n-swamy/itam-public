import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { parseDocumentUpload } from '../../../../../src/services/document-portal'
import { documentForm, documentUploadBody, documentUsable, parseDocument, parseDocumentPage, parseUploadedDocument, readDocumentFile, MAX_DOCUMENT_BYTES,
  type DocumentMetadata, type SelectedDocumentFile } from '../document-content'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const scope = { entityType: 40 as const, entityId: id(1), label: 'Synthetic vendor' }
const prefix = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n'
const bytes = Buffer.from(`${prefix}xref\n0 3\n0000000000 65535 f \n0000000009 00000 n \n${String(prefix.indexOf('2 0 obj')).padStart(10, '0')} 00000 n \ntrailer\n<< /Size 3 /Root 1 0 R >>\nstartxref\n${prefix.length}\n%%EOF\n`)
const file: SelectedDocumentFile = { name: 'actual.pdf', contentType: 'application/pdf', bytes: bytes.length, base64: bytes.toString('base64'), sha256: createHash('sha256').update(bytes).digest('hex') }
const money = { total_paise: '9007199254740993', currency: 'INR', taxable_value_paise: null, cgst_paise: null, sgst_paise: null, igst_paise: null, other_tax_paise: null, fx_rate: null, fx_date: null }
const values = { document_type_code: '30', vendor_name: 'Actual issuer', invoice_number: '', invoice_date: '', vendor_gstin: '', total_paise: money.total_paise, currency: money.currency }
const metadata: DocumentMetadata = { document_id: id(2), document_type_code: 30, document_type_alias: 'Purchase order', is_financial: true,
  vendor_name: values.vendor_name, invoice_number: null, invoice_date: null, vendor_gstin: null, financial: money, uploaded_by_person_id: 'human-text', recorded_at: '2026-09-06T00:00:00Z',
  tags: [{ entity_type_code: 40, entity_id: id(1), entity_type_alias: 'Vendor' }],
  blob: { sha256: file.sha256, byte_length: file.bytes, file_name: file.name, content_type: file.contentType, audit_event_id: id(3) } }

describe('document byte and evidence bindings', () => {
  it.each([10, 20, 30, 40, 50, 60, 70])('builds exact type %i upload metadata accepted by the actual service parser', type => {
    const body = JSON.parse(documentUploadBody(scope, [type], file, { ...values, document_type_code: String(type) }, id(4)))
    expect(() => parseDocumentUpload(body)).not.toThrow()
    expect(body.content_base64).toBe(file.base64); expect(body.content_base64).not.toContain('data:')
    expect(body).not.toHaveProperty('uploaded_by_person_id'); expect(body).not.toHaveProperty('actor'); expect(body).not.toHaveProperty('storage_path')
    expect(body.financial).toEqual([10, 20, 30].includes(type) ? money : null)
    expect(body.tags).toEqual([{ entity_type_code: 40, entity_id: id(1) }])
  })
  it('reads actual selected bytes and refuses empty, oversized and unsupported files before upload', async () => {
    const selected = await readDocumentFile(new File([Buffer.from(file.base64, 'base64')], file.name, { type: file.contentType }))
    expect(selected.base64).toBe(file.base64); expect(selected.bytes).toBe(file.bytes); expect(selected.sha256).toMatch(/^[a-f0-9]{64}$/)
    await expect(readDocumentFile(new File([], 'empty.pdf', { type: file.contentType }))).rejects.toThrow('non-empty')
    await expect(readDocumentFile(new File([new Uint8Array(MAX_DOCUMENT_BYTES + 1)], 'large.pdf', { type: file.contentType }))).rejects.toThrow('5 MiB')
    await expect(readDocumentFile(new File(['text'], 'script.html', { type: 'text/html' }))).rejects.toThrow('PDF')
  })
  it('correlates stored file hash, actual metadata, scope and type before linking its ID', () => {
    const body = documentUploadBody(scope, [30], file, values, id(4))
    expect(parseUploadedDocument(metadata, scope, body, file).document_id).toBe(id(2))
    for (const patch of [{ vendor_name: 'Different issuer' }, { blob: { ...metadata.blob!, sha256: 'b'.repeat(64) } },
      { blob: { ...metadata.blob!, byte_length: 8 } }, { financial: { ...money, total_paise: '9007199254740992' } }])
      expect(() => parseUploadedDocument({ ...metadata, ...patch }, scope, body, file)).toThrow()
    expect(() => parseDocument({ ...metadata, tags: [{ entity_type_code: 40, entity_id: id(90), entity_type_alias: 'Vendor' }] }, scope)).toThrow('scope')
  })
  it('allows metadata-only historical records to be viewed but never used as file evidence', () => {
    const legacy = parseDocument({ ...metadata, blob: null, uploaded_by_person_id: null }, scope)
    expect(documentUsable(legacy, [30])).toBe(false)
    expect(documentUsable(metadata, [50])).toBe(false)
    expect(documentUsable(metadata, [30])).toBe(true)
  })
  it('leaves unknown tax and FX facts null and rejects fractional/unsafe money', () => {
    expect(() => documentUploadBody(scope, [30], file, { ...values, total_paise: '12.01' }, id(4))).toThrow('integer paise')
    expect(() => documentUploadBody(scope, [30], file, { ...values, total_paise: '9223372036854775808' }, id(4))).toThrow('integer paise')
    expect(() => documentUploadBody(scope, [30], file, { ...values, fx_rate: '1.23' }, id(4))).toThrow('both')
    expect(documentForm({ document_type_code: '40' }, [40]).flatMap(s => s.fields).some(f => f.id === 'total_paise')).toBe(false)
  })
  it('refuses duplicate pages and a malformed declared financial classification', () => {
    expect(() => parseDocumentPage({ rows: [metadata, metadata], next_cursor: null }, scope)).toThrow('pagination')
    expect(() => parseDocumentPage({ rows: [metadata], next_cursor: id(2) }, scope, id(2))).toThrow('page')
    expect(() => parseDocument({ ...metadata, is_financial: false }, scope)).toThrow('record')
  })
})
