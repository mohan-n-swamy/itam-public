import { describe, expect, it } from 'vitest'
import { parseProcurementCommand } from '../../../../../src/services/procurement-portal'
import { parseProcurementOrder, parseProcurementPage, parseProcurementRecord, parseProcurementReceipt, parseProcurementUnits, parseOwners,
  procurementBody, procurementForm, procurementPath, type ProcurementOperation, type ProcurementOptions } from '../procurement-content'
import type { DocumentMetadata } from '../document-content'
import type { FormValues } from '../workflow-content'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-06T00:00:00.000001Z'
const vendor = { vendor_id: id(1), event_id: id(2), previous_event_id: null, state_code: 1020, state_alias: 'Active', legal_name: 'Synthetic vendor', trading_name: null,
  category: 'Hardware', contact: 'Recorded contact', escalation_contact: 'Escalation', payment_terms: 'Net 30', service_terms: 'Recorded terms', warranty_counterparty: false,
  owner_person_id: 'active-owner-text', reason: 'Approved', actor_person_id: 'human-text', recorded_at: at }
const contract = { period_id: id(3), contract_id: id(4), previous_period_id: null, vendor_id: id(1), vendor_event_id: id(2), reference: 'Synthetic contract', contract_type: 'Rental',
  starts_on: '2026-09-01', ends_on: '2027-08-31', notice_days: 30, value_paise: '9007199254740993', currency: 'INR', auto_renew: false, owner_person_id: 'active-owner-text',
  document_id: id(5), conditions: 'Actual recorded conditions', actor_person_id: 'human-text', recorded_at: at, state_code: 1110, state_alias: 'Active', cancellation: null }
const orderRecord = { order_id: id(7), reference: 'Synthetic PO', vendor_id: id(1), vendor_event_id: id(2), document_id: id(5), demand_reason: 'Recorded demand', location_id: id(6),
  ordered_on: '2026-09-01', currency: 'INR', actor_person_id: 'human-text', recorded_at: at, state_code: 920, state_alias: 'Approved' }
const orderRead = { ...orderRecord, approved_by: 'finance-person', approved_at: at, cancellation: null, total_paise: '9007199254740993', receipts: [], receipts_truncated: false,
  unit_page_url: `/api/procurement/orders/${id(7)}/units`, lines: [{ order_id: id(7), line_id: id(8), request_id: null, sku_code: 1, asset_class_code: 10, quantity: 1,
    unit_price_paise: '9007199254740993', ownership_mode_code: 10, contract_period_id: null, return_by: null, received_quantity: 0, provisional_quantity: 1 }] }
const options: ProcurementOptions = { vendors: [parseProcurementRecord(vendor, 'vendors')], contracts: [parseProcurementRecord(contract, 'contracts')],
  skus: [parseProcurementRecord({ sku_code: 1, sku_alias: 'Recorded SKU', active: true, spec_text: 'Recorded specification', unit_price_paise: null, effective_from: '2026-09-01' }, 'skus')],
  owners: [{ value: 'active-owner-text', label: 'Active owner' }], locations: [{ value: id(6), label: 'Actual location' }], requests: [{ value: id(20), label: 'Approved request' }] }
const doc = (type: number, entity = 40, entityId = id(1)): DocumentMetadata => ({ document_id: id(5), document_type_code: type, document_type_alias: 'Recorded type', is_financial: [10, 20, 30].includes(type),
  vendor_name: 'Synthetic issuer', invoice_number: null, invoice_date: null, vendor_gstin: null, financial: null, uploaded_by_person_id: 'human-text', recorded_at: at,
  tags: [{ entity_type_code: entity, entity_id: entityId, entity_type_alias: 'Recorded scope' }], blob: { sha256: 'a'.repeat(64), byte_length: 12, content_type: 'application/pdf', file_name: 'evidence.pdf', audit_event_id: id(9) } })
const vendorValues: FormValues = { legal_name: vendor.legal_name, trading_name: '', category: vendor.category, contact: vendor.contact, escalation_contact: vendor.escalation_contact,
  payment_terms: vendor.payment_terms, service_terms: vendor.service_terms, warranty_counterparty: false, owner_person_id: vendor.owner_person_id, reason: 'Actual reason' }
const contractValues: FormValues = { vendor_id: id(1), reference: 'Renewed contract', contract_type: 'Rental', starts_on: '2027-09-01', ends_on: '2028-08-31',
  notice_days: '30', value_paise: '9007199254740993', auto_renew: false, owner_person_id: 'active-owner-text', conditions: 'Actual conditions' }
const orderValues: FormValues = { reference: 'Synthetic new PO', vendor_id: id(1), demand_reason: 'Approved demand', location_id: id(6), ordered_on: '2026-09-01',
  line_0_request_id: '', line_0_sku_code: '1', line_0_asset_class_code: '10', line_0_quantity: '1', line_0_unit_price_paise: '9007199254740993',
  line_0_ownership_mode_code: '10', line_0_contract_period_id: '', line_0_return_by: '' }
const receiveValues: FormValues = { line_id: id(8), serial_number: 'ObservedSerial', captured_on: '2026-09-06', observed_at: '2026-09-06T12:30', physically_present: true, model: 'Observed model', is_intel_mac: '' }
const order = parseProcurementOrder(orderRead, id(7))

describe('procurement live content contract', () => {
  it.each([
    ['vendor_create', vendorValues, null, null, null], ['vendor_amend', vendorValues, options.vendors[0], null, null],
    ['vendor_transition', { state_code: '1030', reason: 'Actual reason' }, options.vendors[0], null, null],
    ['contract_create', contractValues, options.contracts[0], null, doc(50)], ['order_create', orderValues, null, null, doc(30)],
    ['contract_cancel_inside', { cancelled_on: '2027-08-15', reason: 'Recorded notice' }, options.contracts[0], null, doc(40, 50, id(4))],
    ['contract_cancel_outside', { cancelled_on: '2026-09-06', reason: 'Recorded early cancellation' }, options.contracts[0], null, doc(40, 50, id(4))],
    ['order_approve', {}, order, order, doc(40, 60, id(7))], ['order_cancel', { reason: 'Actual cancellation reason' }, order, order, doc(40, 60, id(7))],
    ['receive', receiveValues, order, order, doc(60, 60, id(7))],
  ] as const)('emits exact %s HTTP fields accepted by the actual backend parser', (op, values, record, read, document) => {
    const body = JSON.parse(procurementBody(op, values, options, record ?? null, read, 1, document, id(10)))
    expect(body).not.toHaveProperty('actor'); expect(body).not.toHaveProperty('operation'); expect(body).not.toHaveProperty('order_id')
    if (op.startsWith('vendor_')) expect(body).not.toHaveProperty('vendor_id')
    const injected = op === 'vendor_amend' || op === 'vendor_transition' ? { vendor_id: id(1) } : ['order_approve', 'order_cancel', 'receive'].includes(op) ? { order_id: id(7) }
      : op === 'contract_cancel_inside' || op === 'contract_cancel_outside' ? { period_id: id(3) } : {}
    expect(() => parseProcurementCommand({ ...body, ...injected, operation: op })).not.toThrow()
    expect(procurementPath(op, record?.id ?? null)).toMatch(/^\/api\/procurement\//)
  })
  it('preserves integer-paise precision and supports multiple real lines without inventing price', () => {
    const second = Object.fromEntries(Object.entries(orderValues).filter(([k]) => k.startsWith('line_0_')).map(([k, v]) => [k.replace('line_0_', 'line_1_'), v]))
    const body = JSON.parse(procurementBody('order_create', { ...orderValues, ...second }, options, null, null, 2, doc(20), id(10)))
    expect(body.lines).toHaveLength(2); expect(body.lines[1].unit_price_paise).toBe('9007199254740993')
    expect(() => procurementBody('order_create', { ...orderValues, line_0_unit_price_paise: '' }, options, null, null, 1, doc(30), id(10))).toThrow('unit price paise')
    expect(options.skus[0]!.cells[3]).toBe('Price not recorded')
  })
  it('refuses a wrong-scoped, wrong-type or metadata-only document', () => {
    for (const document of [doc(50), doc(30, 40, id(90)), { ...doc(30), blob: null }]) expect(() => procurementBody('order_create', orderValues, options, null, null, 1, document, id(10))).toThrow('document')
  })
  it('requires actual options and explicit physical observation', () => {
    expect(() => procurementBody('vendor_create', { ...vendorValues, owner_person_id: 'invented' }, options, null, null, 1, null, id(10))).toThrow('current options')
    expect(() => procurementBody('receive', { ...receiveValues, physically_present: false }, options, order, order, 1, doc(60, 60, id(7)), id(10))).toThrow('Explicitly')
    const fields = procurementForm('receive', {}, options, order, order, 1).flatMap(s => s.fields)
    expect(fields.filter(f => ['observed_at', 'captured_on', 'serial_number'].includes(f.id)).every(f => f.value === '')).toBe(true)
    expect(fields.find(f => f.id === 'physically_present')!.checked).toBe(false)
  })
  it('preserves bounded receipt samples and provides separate provisional pages', () => {
    expect(order.lines[0]!.provisional_quantity).toBe(1)
    const unit = { asset_id: id(11), line_id: id(8), unit_number: 1, serial_number: null, receipt: null }
    expect(parseProcurementUnits({ items: [unit], next_cursor: null, computed_at: at }, order).items[0]!.serial_number).toBeNull()
    expect(() => parseProcurementUnits({ items: [{ ...unit, line_id: id(90) }], next_cursor: null, computed_at: at }, order)).toThrow()
    expect(() => parseProcurementOrder({ ...orderRead, receipts_truncated: true }, id(7))).toThrow()
    expect(() => parseProcurementOrder({ ...orderRead, total_paise: '9007199254740992' }, id(7))).toThrow()
  })
  it('accepts nullable catalogue fields and owner surnames, while rejecting looped pages', () => {
    expect(parseOwners({ items: [{ person_id: 'opaque-person', first_name: 'Actual', last_name: null }], next_cursor: null, computed_at: at }).items[0]!.value).toBe('opaque-person')
    expect(() => parseProcurementPage({ items: [vendor], next_cursor: id(1), computed_at: at }, 'vendors', id(1))).toThrow()
    expect(() => parseProcurementPage({ items: [vendor, vendor], next_cursor: null, computed_at: at }, 'vendors')).toThrow()
  })
  it('correlates response identity, operation result and immutable attempt key', () => {
    const body = procurementBody('order_approve', {}, options, order, order, 1, doc(40, 60, id(7)), id(10))
    const receipt = { idempotency_key: id(10), order_id: id(7), state_code: 920, approved_by: 'finance-text', audit_event_id: id(12) }
    expect(parseProcurementReceipt(receipt, 'order_approve', id(10), id(7), body).orderId).toBe(id(7))
    expect(() => parseProcurementReceipt({ ...receipt, order_id: id(90) }, 'order_approve', id(10), id(7), body)).toThrow()
    expect(() => parseProcurementReceipt({ ...receipt, idempotency_key: id(91) }, 'order_approve', id(10), id(7), body)).toThrow()
  })
})
