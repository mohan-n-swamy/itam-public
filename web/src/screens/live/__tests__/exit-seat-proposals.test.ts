import { describe, expect, it } from 'vitest'
import { confirmBody, parseConfirmReceipt, parseSeatProposals, proposalStatus } from '../ExitSeatProposals'

const signal = '11111111-1111-4111-8111-111111111111', id = '22222222-2222-4222-8222-222222222222', key = '33333333-3333-4333-8333-333333333333'
const row = { proposal_event_id: id, leaver_signal_id: signal, product_id: 'product', product_name: null, admin_api_capability: 'microsoft_365', person_id: 'ORG-7', vendor_seat_external_id: 'seat-1',
  proposed_at: '2026-09-21T01:00:00.123456Z', proposal_expires_at: '2026-09-28T01:00:00.123456Z', lapsed: false, signal_open: true, reversed: false, seat_assigned: true,
  confirmation_event_id: null, confirmed_at: null, confirmation_reversed: false, confirmable: true }
const receipt = { ...row, confirmable: false, confirmation_event_id: '44444444-4444-4444-8444-444444444444', confirmed_at: '2026-09-21T02:00:00.000001Z', idempotency_key: key,
  audit_event_id: '55555555-5555-4555-8555-555555555555', reclaim_audit_event_id: '66666666-6666-4666-8666-666666666666', reclaim_state_code: 10, outstanding_steps: ['reclaim_seat'],
  seat_remaining: true, provider_operation_id: '77777777-7777-4777-8777-777777777777', provider_state_code: 1510 }
describe('exit seat reclaim proposal presentation boundary', () => {
  it('accepts the server page for its own signal and names each status from the facts', () => {
    expect(parseSeatProposals({ event_id: signal, seat_proposals: [row] }, signal)[0].confirmable).toBe(true)
    expect(proposalStatus(row)).toBe('Open: awaiting confirmation')
    expect(proposalStatus({ ...row, lapsed: true, confirmable: false })).toBe('Lapsed: cannot be confirmed')
    // A reversed confirmation is never read as a live one.
    const undone = { ...row, confirmable: false, confirmation_event_id: receipt.confirmation_event_id, confirmed_at: receipt.confirmed_at, confirmation_reversed: true }
    expect(proposalStatus(parseSeatProposals({ event_id: signal, seat_proposals: [undone] }, signal)[0])).toBe('Confirmation reversed: cannot be confirmed again')
  })
  it.each([{ confirmable: false }, { lapsed: true }, { signal_open: false }, { seat_assigned: false }, { reversed: true }, { confirmed_at: '2026-09-21T02:00:00Z' }, { proposed_at: '2026-09-21' },
    { leaver_signal_id: id }, { lapsed: 0 }, { confirmation_reversed: true }, { confirmation_reversed: undefined }, { product_id: '' }])('refuses a row whose verdict contradicts its facts or whose shape is wrong: %j', change => {
    expect(() => parseSeatProposals({ event_id: signal, seat_proposals: [{ ...row, ...change }] }, signal)).toThrow()
  })
  it('refuses another signal, a duplicate row and a non-list', () => {
    expect(() => parseSeatProposals({ event_id: id, seat_proposals: [] }, signal)).toThrow()
    expect(() => parseSeatProposals({ event_id: signal, seat_proposals: [row, row] }, signal)).toThrow()
    expect(() => parseSeatProposals({ event_id: signal, seat_proposals: null }, signal)).toThrow()
  })
  it('accepts a receipt only for this proposal and key, confirmed, with a provider operation and its state together', () => {
    expect(parseConfirmReceipt(receipt, id, key).provider_state_code).toBe(1510)
    expect(parseConfirmReceipt({ ...receipt, seat_assigned: false, reclaim_state_code: 30, outstanding_steps: [], seat_remaining: false, provider_operation_id: null, provider_state_code: null }, id, key).provider_operation_id).toBeNull()
    for (const change of [{ idempotency_key: id }, { proposal_event_id: signal }, { provider_state_code: null }, { provider_operation_id: null }, { reclaim_state_code: 0 }, { outstanding_steps: [''] }, { audit_event_id: 'x' },
      { confirmation_event_id: null, confirmed_at: null, confirmable: true }]) expect(() => parseConfirmReceipt({ ...receipt, ...change }, id, key)).toThrow()
  })
  it('sends only the key and trimmed evidence', () => {
    expect(JSON.parse(confirmBody({ evidence_ref: ' HR exit confirmation ', person_id: 'ORG-1' }, key))).toEqual({ idempotency_key: key, evidence_ref: 'HR exit confirmation' })
    for (const values of [{}, { evidence_ref: ' ' }, { evidence_ref: 'a'.repeat(2001) }] as Record<string, string>[]) expect(() => confirmBody(values, key)).toThrow()
    expect(() => confirmBody({ evidence_ref: 'x' }, 'key')).toThrow()
  })
})
