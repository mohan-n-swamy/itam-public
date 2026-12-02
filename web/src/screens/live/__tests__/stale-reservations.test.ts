import { describe, expect, it } from 'vitest'
import { parseStaleReservations, staleReason } from '../StaleReservationWorkspace'

const id = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`
const row = { reservation_id: id(1), request_id: id(2), request_ref: null, request_state_code: 250, asset_id: id(3), serial_number: 'SYN123', asset_tag: null, model: null,
  location_name: null, beneficiary_provisional_id: id(4), beneficiary_name: 'Synthetic Joiner', start_date: '2026-09-01', reserved_at: '2026-08-20T10:00:00.123Z',
  reserve_movement_current: true, request_closed: false, start_date_passed_unreconciled: true }
const page = { as_of_date: '2026-09-21', truncated: false, reservations: [row] }
describe('stale joiner reservation presentation boundary', () => {
  it('states the recorded facts with integer state codes and no age or deadline', () => {
    expect(staleReason(parseStaleReservations(page).reservations[0])).toBe('Start date passed, joiner not reconciled to HR')
    const closed = { ...row, request_state_code: 285, request_closed: true }
    expect(staleReason(parseStaleReservations({ ...page, reservations: [closed] }).reservations[0])).toBe('Request closed at 0285; Start date passed, joiner not reconciled to HR')
    expect(parseStaleReservations({ ...page, reservations: [] }).reservations).toEqual([])
  })
  it.each([{ request_closed: true }, { request_state_code: 285 }, { start_date_passed_unreconciled: false }, { start_date: '2026-09-21' }, { start_date: '2026-09-31' },
    { reserved_at: '2026-08-20 10:00:00' }, { request_state_code: null }, { beneficiary_name: ' ' }, { reserve_movement_current: undefined }, { asset_id: 'x' }, { model: 7 }])('refuses a row whose flags disagree with its facts %j', change => {
    expect(() => parseStaleReservations({ ...page, reservations: [{ ...row, ...change }] })).toThrow('could not be confirmed')
  })
  it('refuses a duplicate reservation, a missing comparison date and an unstated truncation', () => {
    expect(() => parseStaleReservations({ ...page, reservations: [row, row] })).toThrow('could not be confirmed')
    expect(() => parseStaleReservations({ ...page, as_of_date: null })).toThrow('could not be confirmed')
    expect(() => parseStaleReservations({ as_of_date: page.as_of_date, reservations: [] })).toThrow('could not be confirmed')
  })
})
