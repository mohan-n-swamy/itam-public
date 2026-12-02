import { describe, expect, it } from 'vitest'
import { digestFacts, digestRows, parseDigestDetail, parseDigestPage } from '../digest-content'

const id = '00000000-0000-4000-8000-000000000001', at = '2026-09-21T04:30:00.123456Z'
const run = { run_id: id, digest_kind_code: 10, digest_kind_alias: 'Weekly operations digest', period_key: '2026-W39', as_at: at, slice: 'All cities', outcome_code: 6610,
  outcome_alias: 'Rendered, not sent: no digest sender exists and delivery is off', failure_reason: null, audit_event_id: id, recorded_at: at }
describe('digest history content', () => {
  it('parses a page with microsecond ISO instants and lists the outcome as recorded', () => {
    const page = parseDigestPage({ runs: [run], next_before: null, delivery_available: false })
    expect(digestRows(page.runs)[0]!.cells.slice(0, 3)).toEqual(['Weekly operations digest', '2026-W39', run.outcome_alias])
  })
  it('refuses a page or run that claims delivery, a bare timestamp, or a blank failure reason', () => {
    expect(() => parseDigestPage({ runs: [run], next_before: null, delivery_available: true })).toThrow('Invalid digest history')
    expect(() => parseDigestPage({ runs: [{ ...run, recorded_at: '2026-09-21 04:30:00' }], next_before: null, delivery_available: false })).toThrow('Invalid digest run')
    expect(() => parseDigestDetail({ ...run, failure_reason: ' ', content: null, content_withheld_reason: null, delivery_available: false })).toThrow('Invalid digest run')
    expect(() => parseDigestDetail({ ...run, content: { rendered: 'one string' }, content_withheld_reason: null, delivery_available: false })).toThrow('Invalid digest content')
  })
  it('shows the rendered lines, says nobody was sent it, and shows a withheld or failed run as such', () => {
    const facts = digestFacts(parseDigestDetail({ ...run, content: { lines: [], rendered: ['*Weekly operations digest*', '*Breaching queues*: Overdue loaners: 3'] }, content_withheld_reason: null, delivery_available: false }))
    expect(facts.find(fact => fact.label === 'Sent to')!.value).toMatch(/^Nobody/)
    expect(facts.find(fact => fact.label === 'Line 1')!.value).toBe('*Breaching queues*: Overdue loaners: 3')
    const withheld = digestFacts(parseDigestDetail({ ...run, content: null, content_withheld_reason: 'Money roles only.', delivery_available: false }))
    expect(withheld.find(fact => fact.label === 'Content withheld')!.value).toBe('Money roles only.'); expect(withheld.some(fact => fact.label === 'Line 1')).toBe(false)
    const failed = digestFacts(parseDigestDetail({ ...run, outcome_code: 6690, outcome_alias: 'Build failed', failure_reason: 'reader exploded', content: null, content_withheld_reason: null, delivery_available: false }))
    expect(failed.find(fact => fact.label === 'Failure reason')!.value).toBe('reader exploded')
  })
})
