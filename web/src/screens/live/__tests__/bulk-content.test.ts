import { describe, expect, it } from 'vitest'
import { BULK_COMMAND_TEMPLATES, commandScope, exceedsBar, OPERATION_TYPES, parseBar } from '../bulk-content'

describe('bulk command templates', () => {
  it('covers only known operation types and leaves PO intake, documents and budgets to their own slice', () => {
    expect(Object.keys(BULK_COMMAND_TEMPLATES).every(type => (OPERATION_TYPES as readonly string[]).includes(type))).toBe(true)
    for (const type of ['Asset intake against a PO', 'Invoice and document attachment', 'Budget lines for a quarter']) expect(BULK_COMMAND_TEMPLATES[type]).toBeUndefined()
  })
  it('declares one product with person_id as the natural key for both seat types', () => {
    for (const type of ['Seat assignment for a team', 'Seat reclaim after a restructure']) {
      expect(commandScope(type, ' product-1 ')).toEqual({ declaredScope: '{"product_id":"product-1"}', naturalKeyColumn: 'person_id' })
    }
  })
  it('derives the natural-key column from the chosen operation', () => {
    expect(commandScope('Sponsored non-HR people', 'register')).toEqual({ declaredScope: '{"operation":"register"}', naturalKeyColumn: 'idempotency_key' })
    expect(commandScope('Vendor and contract records', 'contract_create')?.naturalKeyColumn).toBe('reference')
    expect(commandScope('SKU and catalogue definitions', 'grade_rule')?.naturalKeyColumn).toBe('grade_code')
  })
  it('refuses an empty scope, an operation the type does not carry, inherited keys and unknown types', () => {
    expect(commandScope('Seat assignment for a team', '  ')).toBeNull()
    expect(commandScope('Vendor and contract records', 'order_create')).toBeNull()
    expect(commandScope('Vendor and contract records', 'constructor')).toBeNull()
    expect(commandScope('Asset transfer between sites', 'transfer_dispatch')).toBeNull()
  })

  it('offers the above-limit approval only against a real addressed scope', () => {
    const bar = parseBar({ bar: { bar_percent: 20, status: 'published', policy_version_id: 'policy-1' } })
    expect(exceedsBar({ blastRadiusCount: 2, addressedScopeCount: 5 }, bar)).toBe(true)
    expect(exceedsBar({ blastRadiusCount: 1, addressedScopeCount: 5 }, bar)).toBe(false)
    // Undecided population is retained as 0: no share exists, so no approval is offered.
    expect(exceedsBar({ blastRadiusCount: 3, addressedScopeCount: 0 }, bar)).toBe(false)
    expect(exceedsBar(undefined, bar)).toBe(false)
    expect(exceedsBar({ blastRadiusCount: 3, addressedScopeCount: 5 }, parseBar({ bar: { status: 'refused-unset', reason: 'NEEDS_LIVE_WIRE N58' } }))).toBe(false)
  })
})
