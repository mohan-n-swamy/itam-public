import { describe, expect, it } from 'vitest'
import { confirmBody, parseProvisionalQueue, parseProvisionalQueueRow, parseReconciliationReceipt } from '../provisional-people-content'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const row = { provisional_id: id(1), full_name: 'New Joiner', start_date: '2026-09-15', role_text: 'Engineer',
  level_text: null, location_text: 'Bengaluru', hiring_manager_person_id: 'manager-one', created_by_person_id: 'raiser-one' }

describe('provisional-people-content: queue parsing and confirm body', () => {
  it('parses a queue row and refuses duplicate provisional ids in a page', () => {
    expect(parseProvisionalQueueRow(row)).toEqual(row)
    expect(() => parseProvisionalQueue({ queue: [row, row] })).toThrow()
    expect(parseProvisionalQueue({ queue: [row] })).toEqual([row])
  })
  it.each([
    { ...row, provisional_id: 'not-a-uuid' },
    { ...row, start_date: '15-09-2026' },
    { ...row, hiring_manager_person_id: '' },
  ])('refuses a malformed queue row', bad => {
    expect(() => parseProvisionalQueueRow(bad)).toThrow()
  })
  it('builds a confirm body only with an explicit human confirmation', () => {
    expect(JSON.parse(confirmBody({ hrms_employee_id: 'DB-100', confirmed: true }, id(2))))
      .toEqual({ hrms_employee_id: 'DB-100', idempotency_key: id(2) })
    expect(() => confirmBody({ hrms_employee_id: 'DB-100', confirmed: false }, id(2))).toThrow()
    expect(() => confirmBody({ hrms_employee_id: '', confirmed: true }, id(2))).toThrow()
  })
  it('matches a reconciliation receipt to the provisional id it was requested for', () => {
    const receipt = { provisional_id: id(1), reconciled_person_id: 'employee-one', confirmed_by_person_id: 'manager-one',
      confirmed_at: '2026-09-08T10:00:00Z', audit_event_id: 'audit-1', confirmed_hrms_employee_id: 'DB-100', replayed: false }
    expect(parseReconciliationReceipt(receipt, id(1))).toEqual(receipt)
    expect(() => parseReconciliationReceipt(receipt, id(2))).toThrow()
  })
})
