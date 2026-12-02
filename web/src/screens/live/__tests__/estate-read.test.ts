import { describe, expect, it } from 'vitest'
import { parseEstateLocation, parseEstatePage, parseEstateRecord, parseEstateSummary } from '../estate-read'
import { parseSourceReconciliationPage } from '../reconciliation-content'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const at = '2026-09-07T00:00:00.000001Z'
const page = (items: unknown[], extra = {}) => ({ items, total: items.length, next_cursor: null, computed_at: at, people_feed_as_of: at, ...extra })
const person = { person_id: 'employee-1', employee_id: 'HR-1', name: 'Test employee', company_email: 'employee@example.test', status: 'active',
  department: null, designation: null, city: null, date_of_joining: null, date_of_exit: null }
const source = { staging_row_id: id(3), file_digest: 'a'.repeat(64), sheet_tab: 'Asset source', sheet_row_number: 2,
  status_reported: 'Reported assignment', location_reported: 'Reported place', issue_count: 1, imported_at: at }
const asset = { kind: 'asset', asset_id: id(1), asset_tag: 'TEST-1', serial_number: null, asset_class_code: 10, asset_class_alias: 'Test class',
  model: null, active: true, state_code: null, custody_movement_id: null, custody_observed_at: null, custody_recorded_at: null,
  held_by_person: false, verified_custody: false, workbook_reported_assignment: true, loaner_return_by: null, source_links: [source] }
const holdingPage = (items: unknown[]) => page(items, { source_assignment_match: 'exact_employee_id', software_basis: 'recorded_seats_only' })
const audit = { event_id: id(10), actor_kind_code: 10, actor_person_id: 'employee-1', actor_name: 'Test employee', service_identity_code: null,
  service_identity_alias: null, action_code: 10, action_alias: 'Recorded', entity_type_code: 10, entity_type_alias: 'Asset', entity_id: id(1), request_id: null,
  event_at: at, recorded_at: at, changed_fields: ['cpu'] }
const summary = { register_basis: 'active_registered_assets', active_registered_assets: 2, verified_custody_assets: 1, unverified_custody_assets: 1,
  asset_breakdown: [{ asset_class_code: 10, state_code: 110, verified_custody: true, count: 1 }, { asset_class_code: 10, state_code: null, verified_custody: false, count: 1 }],
  people_by_status: [{ status: 'active', count: 1 }], requests_by_state: [],
  workbook_evidence: { source_rows: 3, linked_rows: 3, linked_assets: 2, flagged_rows: 1 }, computed_at: at, people_feed_as_of: at }

describe('estate reads preserve evidence and refuse broken responses', () => {
  it('preserves workbook sheet and row order for ItOpsLead source review', () => {
    const digest = 'b'.repeat(64)
    const page = parseSourceReconciliationPage({ total: 2, next_cursor: null, items: [
      { staging_row_id: id(4), sheet_tab: 'BLR-MACBOOK', sheet_row_number: 4, asset_id: id(1), asset_tag: 'A-1', serial_number: 'S-1', vendor: 'Vendor 1', assigned_to: 'Person 1', employee_id: 'E-1', location: 'SITE-1', asset_status: 'In Use', issues: [], source_file_digest: digest },
      { staging_row_id: id(5), sheet_tab: 'BLR-MACBOOK', sheet_row_number: 5, asset_id: null, asset_tag: null, serial_number: null, vendor: null, assigned_to: null, employee_id: null, location: 'SITE-1', asset_status: 'STORE', issues: ['missing serial'], source_file_digest: digest },
    ] })
    expect(page.rows.map(row => `${row.sheet_tab}:${row.sheet_row_number}`)).toEqual(['BLR-MACBOOK:4', 'BLR-MACBOOK:5'])
    expect(() => parseSourceReconciliationPage({ total: 1, next_cursor: null, items: [{ ...page.rows[0], sheet_row_number: 0 }] })).toThrow()
  })
  it('keeps unknown HR facts as unknown and preserves the supplied read instants', () => {
    const result = parseEstatePage(page([person]), 'people')
    expect(result.items[0]?.cells).toEqual(['Test employee', 'employee@example.test', 'Not recorded', 'active', 'Not recorded'])
    expect(result.computedAt).toBe(at); expect(result.peopleFeedAsOf).toBe(at)
    expect(() => parseEstatePage(page([{ ...person, date_of_joining: '2026-02-30' }]), 'people')).toThrow()
  })

  it('does not promote a workbook report to custody and retains source-row evidence', () => {
    const result = parseEstatePage(holdingPage([asset]), 'holdings').items[0]!
    expect(result.cells[4]).toBe('Workbook report only')
    expect(result.facts).toContainEqual({ label: 'Verified custody for this selection', value: 'No' })
    expect(result.events[0]?.label).toBe('Workbook source · Asset source, row 2')
    expect(result.events[0]?.detail).toContain('Import issues: 1')
    expect(() => parseEstatePage(holdingPage([{ ...asset, verified_custody: true }]), 'holdings')).toThrow()
  })

  it('preserves nullable company email and legacy licence actor/product metadata', () => {
    expect(parseEstateRecord({ ...person, company_email: null }, 'people').cells[1]).toBe('Not recorded')
    const history = parseEstateRecord({ kind: 'licence', event_id: id(5), product_id: null, event_kind_code: 10, event_at: at,
      recorded_at: at, request_id: null, actor_kind_code: null, actor_id: null, corrects_event_id: null }, 'history')
    expect(history.cells.slice(3)).toEqual(['Not recorded', 'Not recorded'])
    expect(history.facts).toContainEqual({ label: 'Actor kind code', value: 'Not recorded' })
  })

  it('requires the named person/place plus an observed movement before displaying verified custody', () => {
    const observed = { ...asset, held_by_person: true, verified_custody: true, state_code: 120,
      custody_movement_id: id(2), custody_observed_at: at, custody_recorded_at: at }
    expect(parseEstateRecord(observed, 'holdings').cells[4]).toBe('Verified custody')
    expect(() => parseEstateRecord({ ...observed, held_by_person: false }, 'holdings')).toThrow()
    expect(parseEstateRecord({ ...observed, recorded_at_location: true, workbook_reported_at_location: false }, 'stock').cells[4]).toBe('Verified custody')
    expect(() => parseEstateRecord({ ...observed, recorded_at_location: false, workbook_reported_at_location: true }, 'stock')).toThrow()
  })

  it('keeps ambiguous source matches and unknown software coverage explicit', () => {
    const parsed = parseEstatePage(page([], { source_assignment_match: 'ambiguous_employee_id', software_basis: 'recorded_seats_only' }), 'holdings')
    expect(parsed.notes.join(' ')).toContain('ambiguous'); expect(parsed.notes.join(' ')).toContain('recorded seats only')
    expect(() => parseEstatePage(page([], { source_assignment_match: 'guessed_name', software_basis: 'recorded_seats_only' }), 'holdings')).toThrow()
  })

  it('preserves opaque text product keys for both licence holdings and history', () => {
    const key = 'estate-product-reader'
    const seat = parseEstateRecord({ kind: 'licence', product_id: key, vendor_seat_external_id: 'external-seat-1', assigned_at: at,
      seat_state_code: 10, assignment_source_code: 10, last_event_id: id(5), basis: 'licence_seat_ledger' }, 'holdings')
    expect(seat.cells[1]).toBe(key)
    const history = parseEstateRecord({ kind: 'licence', event_id: id(5), product_id: key, event_kind_code: 10, event_at: at,
      recorded_at: at, request_id: null, actor_kind_code: 10, actor_id: 'employee-1', corrects_event_id: null }, 'history')
    expect(history.cells[3]).toBe(key)
  })

  it('preserves a legacy human UUID without turning it into a service or another person', () => {
    const human = parseEstateRecord({ ...audit, actor_person_id: id(30), actor_name: null }, 'audit')
    expect(human.cells[1]).toBe(`Human · ${id(30)}`)
    const service = parseEstateRecord({ ...audit, actor_kind_code: 20, actor_person_id: null, actor_name: null,
      service_identity_code: 10, service_identity_alias: 'Recorded sync service' }, 'audit')
    expect(service.cells[1]).toBe('Service · 0010 · Recorded sync service')
  })

  it.each([{ actor_person_id: null }, { service_identity_code: 10 }, { actor_kind_code: 20 }, { actor_kind_code: 30 }])('refuses malformed audit actor pair %j', patch => {
    expect(() => parseEstateRecord({ ...audit, ...patch }, 'audit')).toThrow()
  })

  it('retains unknown sync facts and a negative measured clock age without fake health', () => {
    const record = parseEstateRecord({ source: 'unconfigured-source', status: 'error', freshness: 'unknown', last_synced_at: null,
      has_error: true, records_synced: null, age_seconds: -4, maximum_age_seconds: null }, 'sync')
    expect(record.cells).toEqual(['unconfigured-source', 'error', 'unknown', 'Not recorded', 'Not recorded'])
    expect(record.facts).toContainEqual({ label: 'Age in seconds', value: '-4' })
  })

  it('refuses duplicate/looping/invalid pages before any rows render', () => {
    expect(() => parseEstatePage(page([person, person]), 'people')).toThrow()
    expect(() => parseEstatePage(page([person], { total: 0 }), 'people')).toThrow()
    expect(() => parseEstatePage(page([], { next_cursor: 'more' }), 'people')).toThrow()
    expect(() => parseEstatePage(page([person], { next_cursor: 'same' }), 'people', 'same')).toThrow()
    expect(() => parseEstatePage(page([person], { people_feed_as_of: null }), 'people')).toThrow()
  })

  it('rejects a foreign location and distinguishes verified and unverified counts', () => {
    const location = { location_id: id(9), name: 'Test stock room', city: 'Test city', active: true,
      state_counts: [{ state_code: 110, verified_asset_count: 2, unverified_ledger_count: 1 }], workbook_reported_rows: 4, workbook_reported_assets: 3,
      computed_at: at, people_feed_as_of: at }
    expect(() => parseEstateLocation(location, id(8))).toThrow()
    expect(parseEstateLocation(location, id(9)).facts).toContainEqual({ label: '0110 · unverified ledger entries', value: '1' })
  })

  it('requires count basis and reconciled totals before displaying portfolio counts', () => {
    expect(parseEstateSummary(summary).facts).toContainEqual({ label: 'Active registered assets', value: '2' })
    expect(() => parseEstateSummary({ ...summary, active_registered_assets: 3 })).toThrow()
    expect(() => parseEstateSummary({ ...summary, register_basis: 'full_estate' })).toThrow()
    expect(() => parseEstateSummary({ ...summary, workbook_evidence: { ...summary.workbook_evidence, linked_rows: 4 } })).toThrow()
  })

  it('shows optional laptop configuration and custody/location aggregates when supplied', () => {
    const result = parseEstateSummary({ ...summary,
      configuration_breakdown: [{ asset_class_code: 10, cpu: 'Intel i5', ram: '16 GB', disk: '512 GB', os: 'Windows', count: 2 }],
      custody_breakdown: [{ custody_kind: 'location', location_name: 'Central Lab 1', city: 'Bangalore', count: 1 }, { custody_kind: 'unassigned', location_name: null, city: null, count: 1 }],
    })
    expect(result.facts).toContainEqual({ label: 'Configuration · class 0010 · Intel i5 · 16 GB · 512 GB · Windows', value: '2' })
    expect(result.facts).toContainEqual({ label: 'Custody · location · Central Lab 1, Bangalore', value: '1' })
    expect(result.facts).toContainEqual({ label: 'Custody · unassigned', value: '1' })
  })

  it('binds precise portfolio and location filters without widening unknown custody state', () => {
    const links = parseEstateSummary(summary).drilldowns!
    expect(links.find(d => d.id === 'split-0')!.filters).toEqual({ asset_class_code: 10, verified_custody: true, state_code: 110 })
    expect(links.find(d => d.id === 'split-1')!.filters).toEqual({ asset_class_code: 10, verified_custody: false, custody_state_missing: true })
    expect(parseEstateRecord(asset, 'holdings').assetId).toBe(id(1))
    const place = parseEstateLocation({ location_id: id(6), name: 'Recorded place', city: 'Recorded city', active: true, workbook_reported_rows: 1, workbook_reported_assets: 1,
      state_counts: [{ state_code: 110, verified_asset_count: 1, unverified_ledger_count: 0 }], computed_at: at, people_feed_as_of: at }, id(6))
    expect(place.drilldowns?.find(d => d.id === 'location-110-verified')!.filters).toEqual({ location_id: id(6), state_code: 110, verified_custody: true })
  })
})
