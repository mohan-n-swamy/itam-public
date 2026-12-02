import { describe, expect, it } from 'vitest'
import { CUSTODY_OPERATIONS, parseCustodyCommand } from '../../../../../src/services/custody-portal'
import { custodyBody, custodyForm, parseCustodyContext, parseCustodyPage, parseCustodyReceipt, type CustodyContext, type CustodyOperation } from '../custody-content'
import type { FormValues } from '../workflow-content'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-06T00:00:00.000001Z'
const context: CustodyContext = { asset_id: id(1), serial_number: 'SYNTHETIC-1', model: null, state_code: 110, state_alias: 'Available',
  expected_movement_id: id(2), movement_at: at, movement_kind_code: 10, custodian_person_id: null, custodian_location_id: id(3),
  custodian_name: null, location_name: 'Synthetic source', person_issuable: true, data_bearing: true, loaner_return_by: null,
  returned_at: null, evidence_epoch_at: at, inspection_grade: 'A', transfer: null, blockers: [], backup_confirmed: true, wipe_attested: true, wipe_verified: false,
  allowed_operations: CUSTODY_OPERATIONS }
const common: FormValues = { observed_at: '2026-09-06T12:30', evidence_ref: 'SYNTHETIC-EVIDENCE' }
const options = { locations: [{ value: id(3), label: 'Synthetic source' }, { value: id(4), label: 'Synthetic destination' }], people: [{ value: 'employee-text-key', label: 'Synthetic borrower' }] }
const extras: Record<CustodyOperation, FormValues> = {
  transfer_dispatch: { destination_location_id: id(4), carrier: 'Synthetic carrier', courier_reference: 'SYNTHETIC-WAYBILL' },
  transfer_receive: { serial_number: ' synthetic-1 ', physically_present: true },
  loaner_pool_entry: { recovered_machine: true, ready_for_loan: true },
  loan_issue: { borrower_person_id: 'employee-text-key', loan_reason: 'Synthetic repair cover', basis_return_on: '2026-09-09' },
  loan_return: { location_id: id(4) }, asset_return: { location_id: id(4) }, repair_return: { location_id: id(4) },
  inspection_record: { inspection_grade: 'A', inspection_note: 'Synthetic inspection' },
  inspection_repair: { inspection_grade: 'B', inspection_note: 'Synthetic inspection', vendor_name: 'Synthetic repairer', repair_reference: 'SYNTHETIC-REPAIR' },
  inspection_stock: { inspection_grade: 'A', inspection_note: 'Synthetic inspection', ready_for_issue: true },
  backup_confirm: { backup_confirmed: true }, wipe_attest: { method: 'Synthetic method', wipe_completed: true }, wipe_verify: { wipe_verified: true },
}
const receipt = { idempotency_key: id(6), asset_id: id(1), operation: 'backup_confirm', movement_id: null, audit_event_id: id(7),
  service_event_ids: [], gate_event_ids: [id(8)], state_code: 110, loaner_return_by: null }

describe('custody content binds the actual operation contract', () => {
  it.each(CUSTODY_OPERATIONS)('emits exact server-accepted %s shape without actor/state/asset authority', operation => {
    const body = JSON.parse(custodyBody(context, operation, { ...common, ...extras[operation], actor_id: 'forged', state_code: '999', asset_id: id(99),
      source_location_id: id(99), expected_movement_id: id(99), idempotency_key: id(99), loaner_return_by: '2099-01-01' }, id(6), options))
    expect(() => parseCustodyCommand({ ...body, asset_id: context.asset_id })).not.toThrow()
    expect(body).toMatchObject({ operation, idempotency_key: id(6), expected_movement_id: id(2), evidence_ref: 'SYNTHETIC-EVIDENCE' })
    for (const name of ['actor_id', 'state_code', 'asset_id', 'loaner_return_by']) expect(body).not.toHaveProperty(name)
    if (operation === 'transfer_dispatch') expect(body.source_location_id).toBe(id(3))
    if (operation === 'transfer_receive') expect(body.serial_number).toBe('SYNTHETIC1')
  })

  it.each(CUSTODY_OPERATIONS)('does not prefill an observed time or any physical attestation for %s', operation => {
    const fields = custodyForm(operation, {}, options).flatMap(section => section.fields)
    expect(fields.find(field => field.id === 'observed_at')?.value).toBe('')
    expect(fields.filter(field => field.kind === 'checkbox').every(field => field.checked === false)).toBe(true)
    expect(() => custodyBody(context, operation, extras[operation], id(6), options)).toThrow()
  })

  it('requires actual options and explicit physical confirmations', () => {
    expect(() => custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue, borrower_person_id: 'unread-person' }, id(6), options)).toThrow()
    // Fault-loaner linkage: the body names exactly one basis and only for the person on that record.
    const entry = { kind: 'fault_report' as const, id: id(40), borrowerPersonId: 'employee-text-key', label: 'Fault report' }
    expect(JSON.parse(custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue }, id(6), options, entry))).toMatchObject({ fault_report_id: id(40) })
    expect(JSON.parse(custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue }, id(6), options, { ...entry, kind: 'request' }))).toMatchObject({ request_id: id(40) })
    expect(JSON.parse(custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue }, id(6), options, { ...entry, kind: 'request' }))).not.toHaveProperty('fault_report_id')
    expect(() => custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue }, id(6), options, { ...entry, borrowerPersonId: 'someone-else' })).toThrow('linked record')
    expect(custodyForm('loan_issue', {}, options, entry)[0]!.fields.map(f => f.id)).not.toContain('borrower_search')
    expect(parseCustodyContext({ ...context, loan_link: { kind: 'request', id: id(40), basis_landed_at: null, swap_back_due: false } }).loan_link?.kind).toBe('request')
    expect(() => parseCustodyContext({ ...context, loan_link: { kind: 'request', id: id(40), basis_landed_at: null, swap_back_due: true } })).toThrow('loan link')
    expect(() => custodyBody(context, 'transfer_dispatch', { ...common, ...extras.transfer_dispatch, destination_location_id: id(99) }, id(6), options)).toThrow()
    expect(() => custodyBody(context, 'transfer_dispatch', { ...common, ...extras.transfer_dispatch, destination_location_id: id(3) }, id(6), options)).toThrow()
    expect(() => custodyBody(context, 'loaner_pool_entry', { ...common, ready_for_loan: true }, id(6), options)).toThrow()
    expect(() => custodyBody(context, 'wipe_verify', common, id(6), options)).toThrow()
    expect(() => custodyBody({ ...context, allowed_operations: ['backup_confirm'] }, 'wipe_verify', { ...common, ...extras.wipe_verify }, id(6), options)).toThrow()
  })

  it('requires real calendar dates and the actual underlying need date', () => {
    expect(() => custodyBody(context, 'backup_confirm', { ...common, observed_at: '2026-02-30T12:30', backup_confirmed: true }, id(6), options)).toThrow()
    expect(() => custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue, basis_return_on: '2026-02-30' }, id(6), options)).toThrow()
    const body = JSON.parse(custodyBody(context, 'loan_issue', { ...common, ...extras.loan_issue }, id(6), options))
    expect(body.basis_return_on).toBe('2026-09-09'); expect(body).not.toHaveProperty('loaner_return_by')
  })

  it('preserves context instants and only allows known, unique server operations', () => {
    expect(parseCustodyContext(context, id(1)).evidence_epoch_at).toBe(at)
    expect(() => parseCustodyContext(context, id(99))).toThrow()
    expect(() => parseCustodyContext({ ...context, allowed_operations: ['purge_asset'] })).toThrow()
    expect(() => parseCustodyContext({ ...context, allowed_operations: ['wipe_verify', 'wipe_verify'] })).toThrow()
    expect(() => parseCustodyContext({ ...context, evidence_epoch_at: null })).toThrow()
  })

  it('refuses duplicate, looping and foreign list cursors', () => {
    expect(parseCustodyPage({ rows: [context], next_cursor: id(1) }).nextCursor).toBe(id(1))
    expect(() => parseCustodyPage({ rows: [context, context], next_cursor: null })).toThrow()
    expect(() => parseCustodyPage({ rows: [context], next_cursor: id(1) }, id(1))).toThrow()
    expect(() => parseCustodyPage({ rows: [context], next_cursor: id(99) })).toThrow()
  })

  it('correlates immutable receipts without inventing a movement for evidence-only actions', () => {
    expect(parseCustodyReceipt(receipt, id(1), 'backup_confirm', id(6)).movement_id).toBeNull()
    expect(() => parseCustodyReceipt(receipt, id(2), 'backup_confirm', id(6))).toThrow()
    expect(() => parseCustodyReceipt(receipt, id(1), 'wipe_attest', id(6))).toThrow()
    expect(() => parseCustodyReceipt(receipt, id(1), 'backup_confirm', id(99))).toThrow()
    expect(() => parseCustodyReceipt({ ...receipt, gate_event_ids: [id(8), id(8)] }, id(1), 'backup_confirm', id(6))).toThrow()
  })
})
