import { describe, expect, it } from 'vitest'
import { parseFinanceSpend, financeSpendBody, financeSpendRows, financeSpendFacts, financeSpendSourceFacts, financeSpendReceiptFacts, type FinanceSpendPage } from '../finance-spend-content'

const id = (n: number) => `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`
const manifest = { manifest_id: id(1), manifest_number: '2', publication_id: id(2), source_id: id(3), document_id: id(4), source_sha256: 'a'.repeat(64), source_digest: 'b'.repeat(64),
  external_manifest_reference: 'Synthetic extract', completeness_statement: 'Synthetic statement', exclusions: [{}], actor_person_id: 'ORG-1', audit_event_id: id(5), recorded_at: '2026-09-20T10:00:00.000Z' }
const row = { fy: 2026, quarter: 1, category_code: 7, location: 'Synthetic location', currency: 'INR', actual_paise: '9007199254740993', committed_paise: '0', invoice_count: 1, order_count: 0 }
const sources = { truncated: false, invoices: [{ document_id: id(6), invoice_number: 'SYN-1', invoice_date: '2026-04-01', vendor_name: 'Synthetic supplier', total_paise: '100', currency: 'INR' }],
  orders: [{ order_id: id(7), reference: 'PO-1', location_id: id(8), total_paise: '250000', currency: 'INR' }] }
const payload = (extra: Record<string, unknown> = {}) => ({ manifest, refusal: null, rollup: [row], publication: { publication_id: id(2) }, allowed_operations: ['publish_spend_manifest'], max_rows: 2000, sources, ...extra })
const page = (extra: Record<string, unknown> = {}): FinanceSpendPage => parseFinanceSpend(payload(extra))
const values = { reason: 'Finance approval', external_manifest_reference: 'Ledger extract', completeness_statement: 'Covers the extract', invoices: `INV-1\t${id(6)}\t7\tSynthetic location`,
  commitments: '', settlements: `${id(6)}\t${id(7)}`, exclusions: '' }

describe('finance-spend-content: response boundary', () => {
  it('keeps exact paise beyond JavaScript integer precision', () => expect(financeSpendRows(page())[0].cells[3]).toBe('₹9,00,71,99,25,47,409.93'))
  it('shows an unpublished or stale manifest as the server refusal, never as zero', () => {
    const gap = page({ manifest: null, rollup: null, refusal: 'NEEDS_LIVE_WIRE: no Finance spend manifest has been published.' })
    expect(financeSpendRows(gap)).toEqual([]); expect(financeSpendFacts(gap)[0].value).toMatch(/^NEEDS_LIVE_WIRE/)
    expect(financeSpendFacts(page({ rollup: null, refusal: 'Recorded invoices changed.' }))[0].value).toBe('Recorded invoices changed.')
    expect(financeSpendFacts(page({ rollup: [] }))[0].value).toMatch(/published by Finance, not assumed/)
  })
  it.each([{ rollup: null }, { manifest: null }, { refusal: 'Stale' }, { rollup: [{ ...row, actual_paise: 100 }] }, { rollup: [{ ...row, currency: 'USD' }] }, { rollup: [{ ...row, quarter: 5 }] },
    { manifest: { ...manifest, recorded_at: '2026-09-20 10:00:00' } }, { manifest: { ...manifest, recorded_at: 1789000000000 } }, { max_rows: undefined }, { sources: { ...sources, invoices: [{ ...sources.invoices[0], total_paise: '1.5' }] } }])(
    'refuses unsourced, contradictory or malformed money %#', extra => expect(() => page(extra)).toThrow(/Invalid Finance spend response/))
  it('hides working rows from aggregate readers and lists recorded identifiers for the publisher', () => {
    expect(financeSpendSourceFacts(page({ sources: null }))).toEqual([])
    expect(financeSpendSourceFacts(page()).map(f => f.value)).toEqual([id(6), id(7)])
  })
  it('renders only confirmed receipt fields and a server ISO instant', () => {
    const facts = financeSpendReceiptFacts({ manifest_id: id(1), actual_paise: '100', recorded_at: '2026-09-20T10:00:00.000Z', forged: 'x' })
    expect(facts.map(f => f.label)).toEqual(['Manifest ID', 'Actual, paise', 'Recorded at'])
    expect(financeSpendReceiptFacts({ recorded_at: 'yesterday' })).toEqual([])
  })
})
describe('finance-spend-content: manifest body', () => {
  it('builds the strict command from source rows, never an amount, and classifies exclusions from recorded sources', () => {
    const body = JSON.parse(financeSpendBody({ ...values, exclusions: '' }, id(9), page(), id(3), id(4)))
    expect(body).toEqual({ idempotency_key: id(9), reason: 'Finance approval', source_id: id(3), document_id: id(4), publication_id: id(2), expected_manifest_id: id(1), external_manifest_reference: 'Ledger extract',
      completeness_statement: 'Covers the extract', invoices: [{ external_record_id: 'INV-1', category_code: 7, location: 'Synthetic location', invoice_document_id: id(6) }], commitments: [],
      settlements: [{ invoice_document_id: id(6), order_id: id(7) }], exclusions: [] })
    expect(JSON.stringify(body)).not.toContain('paise')
    const excluded = JSON.parse(financeSpendBody({ ...values, invoices: '', settlements: '', exclusions: `${id(6)}\tDuplicate upload\n${id(7)}\tOut of scope` }, id(9), page({ manifest: null, rollup: null, refusal: 'NEEDS_LIVE_WIRE' }), id(3), id(4)))
    expect(excluded.expected_manifest_id).toBeNull()
    expect(excluded.exclusions).toEqual([{ invoice_document_id: id(6), order_id: null, reason: 'Duplicate upload' }, { invoice_document_id: null, order_id: id(7), reason: 'Out of scope' }])
  })
  it('requires an explicit commitment period', () => {
    const commitments = `PO-1\t${id(7)}\t7\tSynthetic location\t2026\t3`
    expect(JSON.parse(financeSpendBody({ ...values, settlements: '', commitments }, id(9), page(), id(3), id(4))).commitments[0]).toMatchObject({ order_id: id(7), fy: 2026, quarter: 3 })
    expect(() => financeSpendBody({ ...values, settlements: '', commitments: `PO-1\t${id(7)}\t7\tSynthetic location` }, id(9), page(), id(3), id(4))).toThrow(/6 tab-separated/)
    expect(() => financeSpendBody({ ...values, settlements: '', commitments: commitments.replace(/3$/, '5') }, id(9), page(), id(3), id(4))).toThrow(/Quarter/)
  })
  it.each([[{ reason: '' }, /a reason/], [{ completeness_statement: ' ' }, /completeness/], [{ invoices: 'INV-1\tnot-an-id\t7\tSite' }, /recorded identifier/], [{ exclusions: `${id(9)}\tUnknown` }, /not a recorded invoice/]])(
    'refuses incomplete source input %#', (extra, message) => expect(() => financeSpendBody({ ...values, ...extra }, id(9), page(), id(3), id(4))).toThrow(message))
  it('keeps line breaks in the pasted prose fields and names the single-line rule elsewhere', () => {
    const body = JSON.parse(financeSpendBody({ ...values, completeness_statement: 'Covers the extract\r\nand the ledger', reason: 'Line one\nLine two' }, id(9), page(), id(3), id(4)))
    expect(body.completeness_statement).toBe('Covers the extract\r\nand the ledger'); expect(body.reason).toBe('Line one\nLine two')
    expect(() => financeSpendBody({ ...values, external_manifest_reference: 'Ledger\nextract' }, id(9), page(), id(3), id(4))).toThrow(/single line without line breaks or tabs/)
    expect(() => financeSpendBody({ ...values, reason: 'Broken \ud800 text' }, id(9), page(), id(3), id(4))).toThrow(/unsupported control characters/)
    expect(() => financeSpendBody({ ...values, reason: 'x'.repeat(2001) }, id(9), page(), id(3), id(4))).toThrow(/at most 2000 characters/)
  })
  it('refuses without authority, chosen evidence, a mapping publication or complete recorded sources', () => {
    expect(() => financeSpendBody(values, id(9), page({ allowed_operations: [] }), id(3), id(4))).toThrow(/authority/)
    expect(() => financeSpendBody(values, id(9), page(), null, id(4))).toThrow(/Approval document first/)
    expect(() => financeSpendBody(values, id(9), page({ publication: null }), id(3), id(4))).toThrow(/categories and locations/)
    expect(() => financeSpendBody(values, id(9), page({ sources: { ...sources, truncated: true } }), id(3), id(4))).toThrow(/exceed one manifest/)
  })
})
