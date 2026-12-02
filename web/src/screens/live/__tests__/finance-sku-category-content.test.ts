import { describe, expect, it } from 'vitest'
import { parseFinanceSkuCategory, financeSkuCategoryBody, financeSkuCategoryRows, financeSkuCategoryRowFacts, financeSkuCategoryFacts, financeSkuCategoryReferenceFacts, financeSkuCategoryReceiptFacts,
  type FinanceSkuCategoryPage } from '../finance-sku-category-content'

const id = (n: number) => `${String(n).repeat(8)}-${String(n).repeat(4)}-4${String(n).repeat(3)}-8${String(n).repeat(3)}-${String(n).repeat(12)}`
const mapping = { mapping_id: id(1), mapping_number: '2', previous_mapping_id: null, publication_id: id(2), source_id: id(3), document_id: id(4), source_sha256: 'a'.repeat(64), actor_person_id: 'ORG-1',
  audit_event_id: id(5), recorded_at: '2026-09-21T10:00:00.000Z', mappings: [{ sku_code: 3, category_code: 7 }] }
const publication = { publication_id: id(2), categories: [{ category_code: 7, source_account_code: 'SYN-7', label: 'Synthetic category' }] }
const skus = [{ sku_code: 3, active: true, spec_text: 'Synthetic SKU' }, { sku_code: 4, active: false, spec_text: 'Synthetic second SKU' }]
const payload = (extra: Record<string, unknown> = {}) => ({ mapping, refusal: null, publication, skus, unmapped_sku_codes: [4], actor_person_id: 'ORG-1', allowed_operations: ['publish_sku_category_mapping'], max_rows: 1000, ...extra })
const page = (extra: Record<string, unknown> = {}): FinanceSkuCategoryPage => parseFinanceSkuCategory(payload(extra))
const values = { reason: 'Finance approval', mappings: '3\t7\n4\t7' }

describe('finance-sku-category-content: response boundary', () => {
  it('lists the current mapping with the catalogue and published names, and names the SKUs Finance left out', () => {
    expect(financeSkuCategoryRows(page())).toEqual([{ id: '3', cells: ['SKU 3', 'Synthetic SKU', 'Category 7', 'Synthetic category', 'SYN-7'] }])
    expect(financeSkuCategoryRowFacts(page(), '3').slice(-2)).toEqual([{ label: 'Mapping', value: id(1) }, { label: 'Category publication', value: id(2) }])
    expect(financeSkuCategoryRowFacts(page(), '9')).toEqual([])
    expect(financeSkuCategoryFacts(page()).at(-1)!.value).toMatch(/^SKU 4\. A budget evaluation/)
  })
  it('shows a missing or stale mapping as the server refusal and serves no row from it', () => {
    const gap = page({ mapping: null, unmapped_sku_codes: [], refusal: 'NEEDS_LIVE_WIRE: no Finance SKU-to-category mapping has been published.' })
    expect(financeSkuCategoryRows(gap)).toEqual([]); expect(financeSkuCategoryFacts(gap)).toEqual([{ label: 'SKU-to-category mapping', value: gap.refusal }])
    const stale = page({ publication: { ...publication, publication_id: id(9) }, unmapped_sku_codes: [], refusal: 'The Finance category publication changed after this mapping.' })
    expect(financeSkuCategoryRows(stale)).toEqual([]); expect(financeSkuCategoryFacts(stale).map(f => f.label).slice(0, 2)).toEqual(['SKU-to-category mapping', 'Last mapping (not served)'])
  })
  it.each([{ mapping: null }, { publication: { ...publication, publication_id: id(9) } }, { publication: null }, { mapping: { ...mapping, mappings: [] } }, { mapping: { ...mapping, mappings: [{ sku_code: '3', category_code: 7 }] } },
    { mapping: { ...mapping, mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 3, category_code: 7 }] } }, { mapping: { ...mapping, recorded_at: '2026-09-21 10:00:00' } }, { mapping: { ...mapping, recorded_at: 1789000000000 } },
    { max_rows: undefined }, { refusal: '' }, { unmapped_sku_codes: ['4'] }, { skus: [{ sku_code: 3, active: 'yes', spec_text: 'x' }] }])(
    'refuses a contradictory or malformed response %#', extra => expect(() => page(extra)).toThrow(/Invalid Finance SKU category response/))
  it('offers codes to copy, never a pairing', () =>
    expect(financeSkuCategoryReferenceFacts(page())).toEqual([{ label: 'Published category · Synthetic category · SYN-7', value: '7' }, { label: 'Catalogue SKU · Synthetic SKU', value: '3' }, { label: 'Catalogue SKU · Synthetic second SKU · inactive', value: '4' }]))
  it('renders only confirmed receipt fields and a server ISO instant', () => {
    const facts = financeSkuCategoryReceiptFacts({ mapping_id: id(1), previous_mapping_id: null, mapping_count: 2, mappings: [], recorded_at: '2026-09-21T10:00:00.000Z' })
    expect(facts.map(f => f.label)).toEqual(['Mapping ID', 'SKUs mapped', 'Recorded at'])
    expect(financeSkuCategoryReceiptFacts({ recorded_at: '2026-09-21 10:00:00' })).toEqual([])
  })
})

describe('finance-sku-category-content: command', () => {
  it('builds exactly the closed server command against the head mapping and publication', () =>
    expect(JSON.parse(financeSkuCategoryBody(values, id(6), page(), id(3), id(4)))).toEqual({ idempotency_key: id(6), reason: 'Finance approval', source_id: id(3), document_id: id(4), publication_id: id(2),
      expected_mapping_id: id(1), mappings: [{ sku_code: 3, category_code: 7 }, { sku_code: 4, category_code: 7 }] }))
  it('expects no head for the first mapping', () => {
    const first = page({ mapping: null, unmapped_sku_codes: [], refusal: 'NEEDS_LIVE_WIRE: none published.' })
    expect(JSON.parse(financeSkuCategoryBody(values, id(6), first, id(3), id(4))).expected_mapping_id).toBeNull()
  })
  it.each([[{ ...values, mappings: '' }, /each row requires 2/], [{ ...values, mappings: '3 7' }, /each row requires 2/], [{ ...values, mappings: '3\t7\t1' }, /each row requires 2/], [{ ...values, mappings: '3\tseven' }, /whole number/],
    [{ ...values, mappings: '5\t7' }, /SKU 5 is not in the catalogue/], [{ ...values, mappings: '3\t8' }, /Category 8 is not in the published/], [{ ...values, mappings: '3\t7\n3\t7' }, /more than once/], [{ ...values, reason: ' ' }, /Enter a reason/]])(
    'refuses before sending %#', (entered, message) => expect(() => financeSkuCategoryBody(entered, id(6), page(), id(3), id(4))).toThrow(message))
  it('refuses without authority, source, document or a category publication', () => {
    expect(() => financeSkuCategoryBody(values, id(6), page({ allowed_operations: [] }), id(3), id(4))).toThrow(/authority/)
    expect(() => financeSkuCategoryBody(values, id(6), page(), null, id(4))).toThrow(/Choose a Finance source/)
    expect(() => financeSkuCategoryBody(values, id(6), page({ mapping: null, publication: null, unmapped_sku_codes: [], refusal: 'NEEDS_LIVE_WIRE: none.' }), id(3), id(4))).toThrow(/Publish the source-backed categories/)
  })
})
