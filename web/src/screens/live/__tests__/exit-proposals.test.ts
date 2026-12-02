import { describe, expect, it } from 'vitest'
import { parseExitProposals } from '../ExitProposalsWorkspace'

const row = { event_id: '11111111-1111-4111-8111-111111111111', person_id: 'ORG-4008', display_name: 'Synthetic employee',
  detected_at: '2026-09-19T01:00:00.123456Z', source: 'absence', current_status: 'active', current_exit_date: null, source_exit_date: null,
  held_asset_count: 1, recovery_movement_count: 0, human_confirmation_required: true, executable: false, deadline: null, assigned_seat_count: 2, open_seat_proposal_count: 0, expired_seat_proposal_count: 0, confirmed_seat_proposal_count: 0 }
const unavailable = { deadline_status: 'unavailable', deadline_days: null, deadline_unavailable_reason: 'Policy value exit_recovery.deadline_days is not published; nothing is assumed',
  seat_proposal_status: 'unavailable', seat_proposal_unavailable_reason: 'Policy value seat_reclaim.proposal_expiry_days is not published; nothing is assumed' }
const page = { proposals: [row], next_cursor: { event_id: row.event_id, detected_at: row.detected_at }, ...unavailable }
const published = { ...page, deadline_status: 'published', deadline_days: 7, deadline_unavailable_reason: null, seat_proposal_status: 'published', seat_proposal_unavailable_reason: null }
describe('HR exit proposal presentation boundary', () => {
  it('retains text employee identity and precise pagination without inventing deadline or authority', () => {
    const parsed = parseExitProposals(page)
    expect(parsed.proposals[0].person_id).toBe('ORG-4008')
    expect(parsed.next_cursor?.detected_at).toBe(row.detected_at)
    expect(parsed.proposals[0].executable).toBe(false)
    expect(parsed.proposals[0].deadline).toBeNull()
  })
  it.each([{ executable: true }, { deadline: '2026-09-22' }, { human_confirmation_required: false }, { held_asset_count: -1 }, { assigned_seat_count: -1 }, { open_seat_proposal_count: 1.5 }, { expired_seat_proposal_count: undefined }, { expired_seat_proposal_count: -1 }, { confirmed_seat_proposal_count: undefined }, { confirmed_seat_proposal_count: -1 }])('rejects unsupported exit claims %j', change => {
    expect(() => parseExitProposals({ ...page, proposals: [{ ...row, ...change }] })).toThrow()
  })
  it('refuses duplicate rows and foreign cursor instead of skipping records', () => {
    expect(() => parseExitProposals({ ...page, proposals: [row,row] })).toThrow()
    expect(() => parseExitProposals({ ...page, next_cursor: { ...page.next_cursor, detected_at: '2026-09-20T00:00:00Z' } })).toThrow()
    expect(parseExitProposals({ proposals: [], next_cursor: null, ...unavailable }).proposals).toEqual([])
  })
  it('accepts a policy-derived deadline only with its published days, and an unavailable one only with its named reason', () => {
    const exited = { ...row, source: 'hrms', human_confirmation_required: false, current_exit_date: '2026-09-15', source_exit_date: '2026-09-15', deadline: '2026-09-22', open_seat_proposal_count: 2 }
    expect(parseExitProposals({ ...published, proposals: [exited], next_cursor: null }).proposals[0].deadline).toBe('2026-09-22')
    expect(parseExitProposals({ ...published, next_cursor: null }).proposals[0].deadline).toBeNull() // no HR exit date, so no deadline even when published
    for (const change of [{ deadline_days: null }, { deadline_days: 0 }, { deadline_unavailable_reason: 'x' }, { seat_proposal_unavailable_reason: 'x' }])
      expect(() => parseExitProposals({ ...published, ...change })).toThrow()
    for (const change of [{ deadline_unavailable_reason: null }, { deadline_unavailable_reason: ' ' }, { deadline_days: 7 }, { seat_proposal_unavailable_reason: null }, { deadline_status: 'assumed' }])
      expect(() => parseExitProposals({ ...page, ...change })).toThrow()
    expect(() => parseExitProposals({ ...published, proposals: [{ ...exited, deadline: '22 Sep' }], next_cursor: null })).toThrow()
  })
})
