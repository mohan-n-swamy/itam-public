import { describe, expect, it } from 'vitest'
import { softwareOperations, vendorReconcileFacts, type SoftwareRecord } from '../software-content'

const at = '2026-09-21T04:05:06.123456Z', id = '11111111-1111-4111-8111-111111111111'
const seatRow = { event_id: id, vendor_code: 'microsoft_365', person_id: 'HR-1', vendor_seat_external_id: 'user/sku', kind_code: 7310, detected_at: at,
  detail: { kind_code: 7310, observed: 'absent', holder: 'active', proposal: { filed_as: 'exception' } } }
const poolRow = { ...seatRow, person_id: null, vendor_seat_external_id: null, kind_code: 7320, detail: { vendor_reported_free: 1, local_free_before_reservations: 3 } }
const count = { count_id: id, observed_assigned_count: 5, local_assigned_count: 4, evidence_document_id: id, evidence_sha256: 'a'.repeat(64), drift_event_id: id, actor_person_id: 'IT-1', recorded_at: at }
const block = (open_drift: unknown[], last_console_count: unknown = null) => ({ basis: 'vendor_reported_not_pool_truth', open_drift, last_console_count })

describe('vendor reconcile on the product detail', () => {
  it('shows open drift and the console count beside the not-pool-truth note; a proposal is worded as proposed only', () => {
    const { facts, notes } = vendorReconcileFacts(block([seatRow, poolRow], count))
    expect(facts).toHaveLength(3)
    expect(facts[0]!.value).toContain('holder HR-1'); expect(facts[0]!.value).toContain('reclaim proposed only, not executed')
    expect(facts[1]!.value).toContain('vendor free 1, local free before reservations 3')
    expect(facts[2]!.value).toContain('Console 5, local 4')
    expect(notes).toEqual([expect.stringContaining('Vendor-reported, not pool truth')])
    expect(JSON.stringify(facts).toLowerCase()).not.toMatch(/reclaimed|freed the seat/)
  })
  it('an absent or empty block adds nothing, and a malformed one throws instead of rendering a guess', () => {
    expect(vendorReconcileFacts(undefined)).toEqual({ facts: [], notes: [] })
    expect(vendorReconcileFacts(block([]))).toEqual({ facts: [], notes: [] })
    for (const bad of [{ ...block([]), basis: 'pool_truth' }, block([{ ...seatRow, detected_at: 'yesterday' }]), block([{ ...seatRow, kind_code: 'absent' }]),
      block([], { ...count, observed_assigned_count: '5' })]) expect(() => vendorReconcileFacts(bad)).toThrow('Invalid vendor reconcile block')
  })
  it('offers the count to IT on a no-API product only', () => {
    const record = (capability: string) => ({ kind: 'product', id: 'p-1', raw: { admin_api_capability: capability, state_code: 1240 } }) as unknown as SoftwareRecord
    expect(softwareOperations(record('none'), [10])).toContain('record_console_count')
    expect(softwareOperations(record('microsoft_365'), [10])).not.toContain('record_console_count')
    expect(softwareOperations(record('none'), [50])).not.toContain('record_console_count')
  })
})
