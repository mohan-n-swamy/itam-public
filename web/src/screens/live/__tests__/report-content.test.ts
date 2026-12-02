/** Focused tests for the slice-dimension input parsing shared by the
 * ReportWorkspace run and save-slice forms. A malformed filter must throw at
 * the form, never reach the service to be silently ignored. */

import { describe, expect, it } from 'vitest'
import { figureLabel, parseSliceDimensions } from '../report-content'

describe('parseSliceDimensions', () => {
  it('treats empty input as the stated no-dimension slice', () => {
    expect(parseSliceDimensions('')).toEqual([])
    expect(parseSliceDimensions('   ')).toEqual([])
    expect(parseSliceDimensions('[]')).toEqual([])
  })

  it('parses a valid dimension array, trimming values', () => {
    expect(parseSliceDimensions('[{"dimension":"city","value":" Bengaluru "}]'))
      .toEqual([{ dimension: 'city', value: 'Bengaluru' }])
    expect(parseSliceDimensions('[{"dimension":"city","value":"Bengaluru"},{"dimension":"status","value":"Available"}]'))
      .toEqual([{ dimension: 'city', value: 'Bengaluru' }, { dimension: 'status', value: 'Available' }])
  })

  it.each([
    'not json',
    '{}',
    '[1]',
    '[null]',
    '[{"dimension":"moon","value":"x"}]',
    '[{"dimension":"city","value":""}]',
    '[{"dimension":"city"}]',
    '[{"value":"Bengaluru"}]',
  ])('refuses malformed input %j', (raw) => {
    expect(() => parseSliceDimensions(raw)).toThrow()
  })
})

describe('figureLabel', () => {
  it('renders opaque JSON-array keys as readable group labels', () => {
    expect(figureLabel('["10","MacBook Pro | 14-inch","0-1"]'))
      .toBe('10 · MacBook Pro | 14-inch · 0-1')
  })

  it.each(['loc-1|110', 'not json', '{}', '[]', '["one",2]'])('preserves legacy or malformed key %j', (key) => {
    expect(figureLabel(key)).toBe(key)
  })
})

import { figureValue, parseDrilldown, parseReportResult } from '../report-content'
describe('domain report metrics and evidence', () => {
  it('shows measured units rather than presenting duration as a count', () => {
    const result = parseReportResult({ report_code: 'R19', as_of: '2026-09-19', figures: [{ key: 'stage', count: 2, metric: { value: 60, unit: 'seconds', label: 'Mean duration' }, computed_at: '2026-09-19T00:00:00Z', evidence_refs: [] }], omissions: [] })
    expect(figureValue(result.figures[0])).toContain('60 seconds')
    expect(figureValue(result.figures[0])).toContain('2 observations')
  })
  it('refuses unknown metric units and nested evidence values', () => {
    expect(() => parseReportResult({ report_code: 'R17', as_of: '2026-09-19', figures: [{ metric: { value: 5, unit: 'guessed', label: 'x' } }] })).toThrow()
    expect(() => parseDrilldown({ evidence_rows: [{ id: 'e', kind: 'audit_event', fields: { raw_delta: {} } }] })).toThrow()
  })
  it('preserves safe immutable evidence fields through drill parsing', () => {
    const evidence = { id: 'event', kind: 'audit_event', fields: { actor_person_id: 'actor', seconds: 12, request_id: null } }
    expect(parseDrilldown({ total: 1, members: [], evidence_rows: [evidence] }).evidence_rows).toEqual([evidence])
  })
  it('accepts R20 failure evidence and refuses a kind the server never declared', () => {
    const evidence = { id: 'event', kind: 'service_failure_event', fields: { event_type_code: 50, report_id: 'r', event_at: '2026-09-01T05:00:00.000Z', asset_tag: null } }
    expect(parseDrilldown({ total: 1, members: [], evidence_rows: [evidence] }).evidence_rows).toEqual([evidence])
    expect(() => parseDrilldown({ evidence_rows: [{ ...evidence, kind: 'guessed_kind' }] })).toThrow('Invalid report evidence')
  })
})
