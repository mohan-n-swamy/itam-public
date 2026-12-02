import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountRoleLabels, canReadQueues, identityInitials, identityName, logoutSession, parseSession, queueRoleLabel, readSession } from '../auth'
import { ACCESS_ROLE } from '../../../../src/services/access-policy'

const session = { person_id: 'person-1', roles: [10], csrf_token: 'a'.repeat(43) }
const identity = { first_name: 'Asha', last_name: 'Rao', company_email: 'asha.rao@example.test' }
afterEach(() => vi.unstubAllGlobals())
describe('session contract', () => {
  it('retains actual identity and explicit numeric roles only', () => {
    expect(parseSession({ ...session, name: 'ignored' })).toEqual(session)
    expect(queueRoleLabel({ ...session, roles: [40, 50, 50, 999] })).toBe('Security')
  })
  it.each([null, [], {}, { ...session, person_id: '' }, { ...session, roles: ['10'] }, { ...session, roles: [1.5] }, { ...session, csrf_token: '' }])('rejects malformed session %j', (value) => {
    expect(parseSession(value)).toBeNull()
  })
  it('uses explicit queue memberships without inheritance', () => {
    for (const role of [10, 50, 70, 80]) expect(canReadQueues({ ...session, roles: [role] })).toBe(true)
    for (const roles of [[], [40], [60], [90], [100], [110], [120], [999]]) expect(canReadQueues({ ...session, roles })).toBe(false)
  })
  it('retains validated profile fields separately from the authenticated principal', () => {
    expect(parseSession({ ...session, ...identity, display_name: 'Invented', picture: 'ignored' }))
      .toEqual({ ...session, identity })
  })
  it('accepts a missing surname without inventing any name or initials', () => {
    const singleName = { ...identity, last_name: null }
    expect(parseSession({ ...session, ...singleName })).toEqual({ ...session, identity: singleName })
    expect(identityName(singleName)).toBe('Asha')
    expect(identityInitials(singleName)).toBe('A')
    expect(identityName(identity)).toBe('Asha Rao')
    expect(identityInitials(identity)).toBe('AR')
  })
  it('uses actual names with whitespace and Unicode characters', () => {
    const profile = { ...identity, first_name: '  Éva  ', last_name: '  Das  ' }
    expect(parseSession({ ...session, ...profile })?.identity).toEqual({ ...profile, first_name: 'Éva', last_name: 'Das' })
    expect(identityName(profile)).toBe('Éva Das')
    expect(identityInitials(profile)).toBe('ÉD')
    expect(identityInitials({ ...identity, first_name: '𐐨na', last_name: null })).toBe('𐐀')
  })
  it.each([
    {}, { first_name: 'Asha' }, { ...identity, first_name: undefined }, { ...identity, first_name: null },
    { ...identity, first_name: '' }, { ...identity, first_name: '  ' },
    { ...identity, last_name: undefined }, { ...identity, last_name: 3 }, { ...identity, last_name: '' },
    { ...identity, company_email: null }, { ...identity, company_email: '' },
    { ...identity, company_email: 'not-an-email' }, { ...identity, company_email: 'asha @example.test' },
    { ...identity, company_email: 'asha@@example.test' },
  ])('preserves authentication while omitting an absent or malformed profile %j', (profile) => {
    const parsed = parseSession({ ...session, ...profile })
    expect(parsed).toEqual(session)
    expect(canReadQueues(parsed!)).toBe(true)
  })
  it('labels every actual access role, preserving mixed memberships and explicit unknown codes', () => {
    expect(accountRoleLabels({ ...session, roles: Object.values(ACCESS_ROLE) })).toEqual([
      'IT', 'Finance', 'Security', 'Leadership', 'Sysadmin', 'Asset approver',
      'Vendor owner', 'SKU owner', 'Loaner owner', 'Expired request owner',
    ])
    expect(accountRoleLabels({ ...session, roles: [40, 10, 40, 999, 999] })).toEqual(['Finance', 'IT', 'Role 999'])
    expect(accountRoleLabels({ ...session, roles: [] })).toEqual([])
    expect(canReadQueues({ ...session, roles: [40, 60, 90, 100, 110, 120, 999] })).toBe(false)
  })
  it('separates no session from unavailable or malformed endpoint', async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response('{}'))
      .mockResolvedValueOnce(new Response(JSON.stringify(session)))
      .mockRejectedValueOnce(new Error('offline'))
    vi.stubGlobal('fetch', request)
    const signal = new AbortController().signal
    expect(await readSession(signal)).toEqual({ kind: 'signed-out' })
    expect(await readSession(signal)).toEqual({ kind: 'error' })
    expect(await readSession(signal)).toEqual({ kind: 'error' })
    expect(await readSession(signal)).toEqual({ kind: 'signed-in', session })
    expect(await readSession(signal)).toEqual({ kind: 'error' })
    expect(request).toHaveBeenCalledWith('/auth/whoami', { headers: { accept: 'application/json' }, signal, cache: 'no-store' })
  })
  it('keeps endpoint profile failure separate from session authentication', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...session, ...identity, company_email: null })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...session, ...identity, last_name: null }))))
    const signal = new AbortController().signal
    expect(await readSession(signal)).toEqual({ kind: 'signed-in', session })
    expect(await readSession(signal)).toEqual({ kind: 'signed-in', session: { ...session, identity: { ...identity, last_name: null } } })
  })
})

describe('logout request', () => {
  it('posts the current CSRF token with same-origin browser cookies and accepts only 204', async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', request)
    const current = { ...session, csrf_token: 'b'.repeat(43) }
    expect(await logoutSession(current)).toEqual({ kind: 'signed-out' })
    expect(request).toHaveBeenCalledExactlyOnceWith('/auth/logout', {
      method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': current.csrf_token }, cache: 'no-store',
    })
  })
  it('distinguishes an expired session from a completed logout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    expect(await logoutSession(session)).toEqual({ kind: 'expired' })
  })
  it.each([200, 202, 400, 403, 404, 500, 503])('does not claim success for HTTP %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    expect(await logoutSession(session)).toEqual({ kind: 'error', status })
  })
  it('keeps network failure distinct from an HTTP refusal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await logoutSession(session)).toEqual({ kind: 'error' })
  })
})
