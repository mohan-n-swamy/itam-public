import { describe, it, expect } from 'vitest'
import { checkBody, checkForm, costBlocker, costBody, parseRepairDetail, parseRepairPage, parseWarrantyCheck, repairFacts, repairFailure, rupeesToPaise, verdictLabel } from '../repair-content'
import { WorkflowError } from '../workflow-api'
import { parseRepairCost, parseWarrantyCheck as parseCheckCommand } from '../../../../../src/services/warranty-repair'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const at = '2026-09-21T10:00:00.000Z'
const repair = { repair_event_id: id(1), asset_id: id(2), event_at: at, vendor_name: 'Synthetic Repairs', description: null, sent_by_person_id: 'ORG-IT', asset_tag: null, serial_number: 'S1', model: null }
const check = { check_id: id(3), asset_id: id(2), repair_event_id: id(1), checked_at: at, verdict_code: 5920, coverage_in_force_codes: [], actor_person_id: 'ORG-IT',
  override_reason: null, override_actor_person_id: null, audit_event_id: id(4) }
const cost = { record_id: id(5), asset_id: id(2), repair_event_id: id(1), check_id: id(3), vendor_name: 'Synthetic Repairs', cost_paise: 125050, currency: 'INR', evidence_document_id: id(6),
  evidence_sha256: 'a'.repeat(64), actor_person_id: 'ORG-IT', service_event_id: id(7), audit_event_id: id(8), recorded_at: at }
const detail = (extra: Record<string, unknown> = {}) => ({ ...repair, derived_verdict_code: 5920, coverage_today: [], checks: [check], costs: [cost], ...extra })
const covered = { ...check, verdict_code: 5910, coverage_in_force_codes: [10] }, overridden = { ...covered, override_reason: 'Vendor declined', override_actor_person_id: 'ORG-IT' }
const unknown = { ...check, verdict_code: 5930 }

describe('repair and warranty presentation contract', () => {
  it('emits exactly the bodies the service accepts and never a verdict', () => {
    expect(parseCheckCommand(JSON.parse(checkBody(repair, { verdict_code: '5920' }, id(9))))).toEqual({ idempotency_key: id(9), asset_id: id(2), repair_event_id: id(1), override_reason: null })
    expect(parseCheckCommand(JSON.parse(checkBody(repair, { override: true, override_reason: ' Vendor declined ' }, id(9)))).override_reason).toBe('Vendor declined')
    expect(JSON.parse(checkBody(repair, { override: false, override_reason: 'typed but not ticked' }, id(9))).override_reason).toBeNull()
    expect(parseRepairCost(JSON.parse(costBody(parseRepairDetail(detail()), { vendor_name: ' Synthetic Repairs ', cost_rupees: '1,250.5' }, id(6), id(9)))))
      .toEqual({ idempotency_key: id(9), vendor_name: 'Synthetic Repairs', cost_paise: 125050, evidence_document_id: id(6) })
  })
  it('turns rupees into integer paise by digits alone', () => {
    expect([rupeesToPaise('0'), rupeesToPaise('1250'), rupeesToPaise('1250.5'), rupeesToPaise('0.07'), rupeesToPaise('19999999.99')]).toEqual([0, 125000, 125050, 7, 1999999999])
    for (const bad of ['', '-1', '1.005', '12 rupees', '1e3', '100000000']) expect(() => rupeesToPaise(bad)).toThrow('Enter the cost in rupees')
  })
  it('refuses an override without its reason, missing evidence, and a paid cost on a covered asset before the server does', () => {
    expect(() => checkBody(repair, { override: true, override_reason: ' ' }, id(9))).toThrow('needs its reason')
    expect(() => costBody(parseRepairDetail(detail()), { vendor_name: 'V', cost_rupees: '1' }, '', id(9))).toThrow('invoice or receipt proof')
    expect(() => costBody(parseRepairDetail(detail()), { vendor_name: ' ', cost_rupees: '1' }, id(6), id(9))).toThrow('repair vendor')
    expect(costBody(parseRepairDetail(detail()), { cost_rupees: '1' }, id(6), id(9))).toContain('"vendor_name":"Synthetic Repairs"') // untouched field keeps the dispatch vendor
    const free = parseRepairDetail(detail({ checks: [covered], costs: [], derived_verdict_code: 5910 }))
    expect(costBody(free, { vendor_name: 'V', cost_rupees: '0' }, id(6), id(9))).toContain('"cost_paise":0')
    expect(() => costBody(free, { vendor_name: 'V', cost_rupees: '1' }, id(6), id(9))).toThrow('human override')
    expect(costBody(parseRepairDetail(detail({ checks: [overridden, covered], costs: [] })), { vendor_name: 'V', cost_rupees: '1' }, id(6), id(9))).toContain('"cost_paise":100')
  })
  it('names why a cost cannot be recorded yet: no check, or unknown without an override; unknown is never shown as not covered', () => {
    expect(costBlocker(parseRepairDetail(detail({ checks: [], costs: [] })))).toContain('warranty check')
    expect(costBlocker(parseRepairDetail(detail({ checks: [unknown], costs: [] })))).toContain('Unknown is not "not covered"')
    expect(costBlocker(parseRepairDetail(detail({ checks: [{ ...unknown, override_reason: 'No documents exist', override_actor_person_id: 'ORG-IT' }], costs: [] })))).toBeNull()
    expect(costBlocker(parseRepairDetail(detail()))).toBeNull()
    expect([verdictLabel(null, null), verdictLabel(5930, false), verdictLabel(5910, true)]).toEqual(['No warranty check yet', 'Unknown', 'Covered · human override'])
    const facts = repairFacts(parseRepairDetail(detail({ checks: [], costs: [], derived_verdict_code: 5930 })))
    expect(facts.find(fact => fact.label === 'Coverage clocks')!.value).toContain('Unknown, never as Not covered')
    expect(repairFacts(parseRepairDetail(detail())).find(fact => fact.label === 'Repair cost 1')!.value).toBe('₹1,250.50 · Synthetic Repairs')
    // A not-covered reading offers no override at all; covered and unknown do.
    expect(checkForm({}, 5920, false)[0]!.fields).toEqual([]); expect(checkForm({}, 5910, false)[0]!.fields.map(f => f.id)).toEqual(['override', 'override_reason'])
  })
  it('accepts only ISO instants, seeded verdicts, paired overrides and a cursor that is the last row', () => {
    expect(parseRepairDetail(detail(), id(1)).costs[0]!.cost_paise).toBe(125050)
    expect(parseWarrantyCheck(overridden).override_actor_person_id).toBe('ORG-IT')
    for (const bad of [{ ...check, verdict_code: 20 }, { ...check, verdict_code: 0 }, { ...check, checked_at: 'Mon Sep 21 2026' }, { ...check, override_reason: 'reason' },
      { ...check, override_actor_person_id: 'ORG-IT' }, { ...check, override_reason: 'x', override_actor_person_id: 'ORG-IT' }]) expect(() => parseWarrantyCheck(bad)).toThrow('could not be confirmed')
    expect(() => parseRepairDetail(detail(), id(9))).toThrow('could not be confirmed')
    expect(() => parseRepairDetail(detail({ checks: [{ ...check, repair_event_id: id(9) }] }))).toThrow('Warranty check')
    expect(() => parseRepairDetail(detail({ costs: [{ ...cost, check_id: id(9) }] }))).toThrow('Repair cost')
    expect(() => parseRepairDetail(detail({ costs: [{ ...cost, cost_paise: 12.5 }] }))).toThrow('Repair cost')
    expect(() => parseRepairDetail(detail({ coverage_today: [{ coverage_id: id(5), coverage_type_code: 10, provider_name: null, starts_on: null, coverage_until: '2027-01-01T00:00:00Z', in_force: true }] }))).toThrow('Coverage clock')
    const row = { ...repair, latest_verdict_code: null, latest_overridden: null, cost_count: 0, cost_total_paise: 0 }
    expect(parseRepairPage({ repairs: [row], next_before: id(1) }).next_before).toBe(id(1))
    expect(() => parseRepairPage({ repairs: [{ ...row, latest_verdict_code: 0, latest_overridden: false }], next_before: null })).toThrow('could not be confirmed')
    expect(() => parseRepairPage({ repairs: [row], next_before: id(8) })).toThrow('pagination')
    expect(() => parseRepairPage({ repairs: [row, row], next_before: null })).toThrow('pagination')
  })
  it('words each gate refusal and leaves an unknown code as the server sent it', () => {
    expect(repairFailure(new WorkflowError(422, 'CoveredRepairNeedsOverride', 'x'))).toContain('vendor may owe this repair free')
    expect(repairFailure(new WorkflowError(422, 'WarrantyVerdictUnknown', 'x'))).toContain('Unknown is not "not covered"')
    expect(repairFailure(new WorkflowError(422, 'WarrantyCheckStale', 'x'))).toContain('Record a new warranty check')
    expect(repairFailure(new WorkflowError(422, 'NoWarrantyCheckPerformed', 'x'))).toContain('No warranty check exists')
    expect(repairFailure(new WorkflowError(500, 'internal_server_error', 'Server said so'))).toBe('Server said so')
  })
})
