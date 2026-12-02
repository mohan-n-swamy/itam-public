import { describe, it, expect } from 'vitest'
import { canOfferLoaner, captureBody, faultFailure, linkBody, parseFaultAssets, parseFaultPage, parseFaultReport, reportFacts } from '../fault-content'
import { WorkflowError } from '../workflow-api'
import { parseFaultCapture, parseFaultTicketLink } from '../../../../../src/services/fault-report'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const at = '2026-09-19T10:00:00.000Z', capabilities = { external_submission_available: false, classification_available: false }
const withheld = { loaner_view_available: false, asset_custody: null, linked_loans: [], swap_back_due: false, loaner_pool_in_reporter_city: null }
const none = { ...capabilities, ...withheld }
const summary = { report_id: id(1), asset_id: id(2), reporter_person_id: 'ORG-1', description: 'Keyboard fault', asset_snapshot: { asset_id: id(2), serial_number: 'S1', ram: '8 GB' },
  service_event_id: id(3), audit_event_id: id(4), recorded_at: at }
const link = { link_id: id(5), service_event_id: id(6), actor_person_id: 'ORG-IT', recorded_at: at, evidence_sha256: 'a'.repeat(64), source_system: 'osticket',
  source_base_url: 'https://tickets.example.invalid/support', ticket_no: '000045-A' }
const assets = [{ asset_id: id(2), asset_tag: null, serial_number: 'S1', asset_class_code: 10, model: null }]

describe('fault report presentation contract', () => {
  it('emits exactly the bodies the service accepts', () => {
    expect(parseFaultCapture(JSON.parse(captureBody({ asset_id: id(2), description: '  Keyboard fault ', classification: 'hardware' }, assets, id(9)))))
      .toEqual({ idempotency_key: id(9), asset_id: id(2), description: 'Keyboard fault' })
    expect(parseFaultTicketLink(JSON.parse(linkBody({ source_base_url: 'https://tickets.example.invalid/support/', ticket_no: ' 000045-A ', ticket_status: 'open' }, id(7), id(9)))))
      .toEqual({ idempotency_key: id(9), source_system: 'osticket', source_base_url: 'https://tickets.example.invalid/support', ticket_no: '000045-A', evidence_document_id: id(7) })
  })
  it('refuses a device that was not offered, an empty description, insecure ticket sources and missing evidence', () => {
    expect(captureBody({ asset_id: id(2), description: 'x' }, assets, id(9))).toContain(id(2))
    expect(() => captureBody({ asset_id: id(8), description: 'x' }, assets, id(9))).toThrow('Choose the device')
    expect(() => captureBody({ asset_id: id(2), description: ' ' }, assets, id(9))).toThrow('Describe the fault')
    expect(linkBody({ source_base_url: 'https://t.example.invalid', ticket_no: '1' }, id(7), id(9))).toContain('"ticket_no":"1"')
    for (const source_base_url of ['http://t.example.invalid', 'https://u:p@t.example.invalid', 'https://t.example.invalid/?k=1', 'tickets'])
      expect(() => linkBody({ source_base_url, ticket_no: '1' }, id(7), id(9))).toThrow('ticket system address')
    expect(() => linkBody({ source_base_url: 'https://t.example.invalid', ticket_no: '1' }, '', id(9))).toThrow('evidence')
  })
  it('accepts only ISO instants, the declared absent capabilities and a cursor that is the last row', () => {
    expect(parseFaultReport({ ...summary, external_references: [link], ...none }, id(1)).external_references[0]!.ticket_no).toBe('000045-A')
    expect(parseFaultPage({ reports: [summary], next_before: id(1), ...none }).next_before).toBe(id(1))
    expect(parseFaultPage({ reports: [], next_before: null, ...none }).reports).toEqual([])
    for (const bad of [{ ...summary, recorded_at: 'Sat Sep 19 2026 10:00:00' }, { ...summary, recorded_at: 0 }, { ...summary, asset_snapshot: { asset_id: id(8) } }])
      expect(() => parseFaultReport({ ...bad, external_references: [], ...none })).toThrow('could not be confirmed')
    expect(() => parseFaultReport({ ...summary, external_references: [], ...none }, id(8))).toThrow('could not be confirmed')
    expect(() => parseFaultReport({ ...summary, external_references: [], ...none, classification_available: true })).toThrow('capabilities')
    expect(() => parseFaultReport({ ...summary, external_references: [{ ...link, source_system: 'facilities' }], ...none })).toThrow('External ticket reference')
    expect(() => parseFaultPage({ reports: [summary], next_before: id(8), ...none })).toThrow('pagination')
    expect(() => parseFaultPage({ reports: [summary, summary], next_before: null, ...none })).toThrow('pagination')
    expect(parseFaultAssets({ assets })).toEqual(assets)
    expect(() => parseFaultAssets({ assets: [{ ...assets[0], asset_class_code: 20 }] })).toThrow('devices')
  })
  it('confirms the operator loaner view, offers a loaner only from returned stock with no open loan, and flags swap-back without a new date', () => {
    const loan = { kind: 'fault_report', id: id(1), basis_landed_at: null, swap_back_due: false, open: true, movement_id: id(10), loaner_asset_id: id(11),
      loaner_serial_number: 'LOANER1', borrower_person_id: 'ORG-1', issued_at: at, loaner_return_by: '2026-10-01' }
    const view = { loaner_view_available: true, asset_custody: { state_code: 150, state_alias: 'In repair', movement_at: at }, linked_loans: [] as unknown[], swap_back_due: false, loaner_pool_in_reporter_city: 2 }
    const parse = (extra: object) => parseFaultReport({ ...summary, external_references: [], ...capabilities, ...view, ...extra })
    expect(canOfferLoaner(parse({}))).toBe(true)
    expect(canOfferLoaner(parse({ linked_loans: [loan] }))).toBe(false)
    expect(canOfferLoaner(parse({ loaner_pool_in_reporter_city: 0 }))).toBe(false)
    expect(canOfferLoaner(parse({ loaner_pool_in_reporter_city: null }))).toBe(false)
    expect(canOfferLoaner(parseFaultReport({ ...summary, external_references: [], ...none }))).toBe(false)
    const due = parse({ linked_loans: [{ ...loan, basis_landed_at: at, swap_back_due: true }], swap_back_due: true })
    const facts = Object.fromEntries(reportFacts(due).map(fact => [fact.label, fact.value]))
    expect(facts['Faulted device custody now']).toContain('0150 · In repair')
    expect(facts['Loaner 1 status']).toContain('Due for swap-back'); expect(facts['Loaner 1 status']).toContain('Return by 2026-10-01 is unchanged')
    expect(Object.fromEntries(reportFacts(parse({ loaner_pool_in_reporter_city: null })).map(fact => [fact.label, fact.value]))['Loaner pool in the reporter\u2019s city']).toContain('HR records no office city')
    expect(reportFacts(parseFaultReport({ ...summary, external_references: [], ...none })).some(fact => fact.label.startsWith('Loaner'))).toBe(false)
    for (const bad of [{ swap_back_due: true }, { linked_loans: [{ ...loan, id: id(8) }] }, { linked_loans: [{ ...loan, swap_back_due: true }] }, { linked_loans: [{ ...loan, issued_at: 'yesterday' }] },
      { linked_loans: [loan, loan] }, { loaner_pool_in_reporter_city: -1 }, { asset_custody: { state_code: 'repair', state_alias: 'In repair', movement_at: at } }, { asset_custody: undefined },
      { loaner_view_available: false }]) expect(() => parse(bad)).toThrow('Loaner linkage')
  })
  it('states the gaps instead of a classification, a ticket status or a missing configuration value', () => {
    const facts = Object.fromEntries(reportFacts({ ...summary, external_references: [] }).map(fact => [fact.label, fact.value]))
    expect(facts.Classification).toMatch(/^Unavailable/); expect(facts['Ticket system submission']).toMatch(/^Unavailable/)
    expect(facts['External ticket']).toContain('never read'); expect(facts['Recorded CPU at report time']).toBe('Not recorded'); expect(facts['Recorded RAM at report time']).toBe('8 GB')
    expect(Object.keys(facts).some(label => /status|priority|deadline|cost/i.test(label))).toBe(false)
  })
  it('words known refusals and keeps the status wording for unknown ones', () => {
    expect(faultFailure(new WorkflowError(403, 'FaultAssetNotHeld', 'You cannot perform this action.'))).toContain('not currently assigned to you')
    expect(faultFailure(new WorkflowError(422, 'InvalidFaultInput', 'The information could not be accepted.'))).toBe('The information could not be accepted.')
  })
})
