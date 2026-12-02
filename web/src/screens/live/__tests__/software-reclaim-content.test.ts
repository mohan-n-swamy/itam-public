import { describe, expect, it } from 'vitest'
import { parseSoftwareRecord, reclaimFacts, softwareFailure } from '../software-content'
import { dialValueText, parsePolicyRead, policyPublishBody, policyValueText, type PolicyDial } from '../policy-content'
import { WorkflowError } from '../workflow-api'

const at = '2026-09-21T04:05:06.123456Z'
const seat = { kind: 'seat', product_id: 'p-1', person_id: 'HR-1', vendor_seat_external_id: 'user/sku', assigned_at: at, assignment_source_code: 10,
  seat_state_code: 1340, reclaim_state_code: 20, last_event_id: 'e-1', product_name: 'Workspace' }
const operation = { operation_id: '11111111-1111-4111-8111-111111111111', mapping_id: 'm', state_code: 1540, state_alias: 'reconciliation', attempt_count: 2,
  requested_by_person_id: 'IT-1', lease_until: null, next_attempt_at: null, created_at: at, updated_at: at,
  outstanding_steps: ['downstream_sso_sessions'], attempts: [
    { attempt_id: 'a1', attempt_number: 0, state_code: 1510, code: null, stale_lease: false, recorded_at: at },
    { attempt_id: 'a2', attempt_number: 2, state_code: 1540, code: 'DOWNSTREAM_SSO_SESSIONS_UNVERIFIED', stale_lease: false, recorded_at: at }] }

describe('seat detail shows the durable reclaim', () => {
  it('names the state as an integer, the attempts and what is still owed; 1540 is never worded as reclaimed', () => {
    const record = parseSoftwareRecord({ ...seat, provider_reclaim: operation }, 'seats')
    const facts = Object.fromEntries(record.facts.map(f => [f.label, f.value]))
    expect(facts['Operation state']).toBe('1540 · reconciliation')
    expect(facts.Attempts).toBe('2')
    expect(facts['Outstanding steps']).toContain('not covered')
    expect(record.facts.some(f => f.label.startsWith('Attempt 2') && f.value === '1540 · DOWNSTREAM_SSO_SESSIONS_UNVERIFIED')).toBe(true)
    expect(JSON.stringify(record.facts).toLowerCase()).not.toMatch(/reclaimed|complete/)
  })
  it('a seat with no operation gains nothing, and a malformed operation throws instead of rendering a guess', () => {
    expect(reclaimFacts({ ...seat, reclaim_state_code: null, provider_reclaim: null })).toEqual([])
    for (const bad of [{ ...operation, state_code: 'verified' }, { ...operation, attempts: [{ attempt_number: 1 }] }, { ...operation, outstanding_steps: 'none' }, { ...operation, updated_at: 'yesterday' }])
      expect(() => reclaimFacts({ ...seat, provider_reclaim: bad })).toThrow('Invalid seat reclaim operation')
  })
  it('words each enqueue refusal', () => {
    for (const code of ['PROVIDER_DISPATCH_DISABLED', 'MAPPING_REQUIRED', 'REVOCATION_CLIENT_LIST_UNPUBLISHED', 'RECLAIM_OBLIGATION_EXISTS', 'ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE', 'GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED'])
      expect(softwareFailure(new WorkflowError(422, code, code))).not.toContain(code)
    // An API product has no evidence completion: the message names what unblocks it.
    const mapping = softwareFailure(new WorkflowError(422, 'MAPPING_REQUIRED', 'MAPPING_REQUIRED'))
    expect(mapping).toContain('Publish the provider mapping'); expect(mapping).not.toContain('evidence path')
  })
})

describe('policy screen shows the revocation client list', () => {
  const dial: PolicyDial = { key: 'software.google_revocation_client_ids', label: 'Google OAuth client IDs revoked on reclaim', owner_role: 70, kind: 'string_list', gates: 'Google seat reclaim', can_edit: true }
  const version = { version_id: '11111111-1111-4111-8111-111111111111', publication_number: 3, previous_version_id: null, effective_on: '2026-09-21', effective_at: at,
    published_at: at, published_by: 'A-1', reason: 'r', audit_event_id: '11111111-1111-4111-8111-111111111111', idempotency_key: '11111111-1111-4111-8111-111111111111' }
  it('reads a published list, shows its value and its unset state', () => {
    const read = parsePolicyRead({ current: { ...version, values: { [dial.key]: ['a.apps', 'b.apps'] } }, head: null, dials: [dial] })
    expect(dialValueText(dial, read.current!.values)).toBe('2 published: a.apps, b.apps')
    expect(dialValueText(dial, {})).toBe('Unset')
    expect(policyValueText(null)).toBe('Unset')
    expect(() => parsePolicyRead({ current: { ...version, values: { [dial.key]: [1] } }, head: null, dials: [dial] })).toThrow('Invalid policy version')
  })
  it('publishes one identifier per line, refuses duplicates and leaves an untouched list out', () => {
    const head = { ...version, values: {} } as never, form = { effective_on: '2999-01-01', reason: 'Approved list' }
    expect(JSON.parse(policyPublishBody({ ...form, [dial.key]: ' a.apps \n\nb.apps\n' }, [dial], {}, head, version.idempotency_key)).changes).toEqual({ [dial.key]: ['a.apps', 'b.apps'] })
    expect(() => policyPublishBody({ ...form, [dial.key]: 'a\na' }, [dial], {}, head, version.idempotency_key)).toThrow('distinct')
    expect(() => policyPublishBody(form, [dial], {}, head, version.idempotency_key)).toThrow('Change at least one dial')
  })
})
