import { afterEach, expect, it, vi } from 'vitest'
import { pendingRequestId, rememberRequestId, clearPendingRequest } from '../request-link'
const id = 'f7e7e7da-e945-4b58-a228-ecf910a7f012'
afterEach(() => vi.unstubAllGlobals())
it('retains only a validated request id across the same-tab OAuth round trip', () => {
  const entries = new Map<string, string>()
  const location = { search: '?request_id=' + id }
  vi.stubGlobal('window', { location })
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value), removeItem: (key: string) => entries.delete(key) })
  rememberRequestId(); location.search = ''
  expect(pendingRequestId()).toBe(id)
  clearPendingRequest(); expect(pendingRequestId()).toBeNull()
  for (const search of ['?request_id=https://example.test', '?request_id=' + id + '&request_id=' + id]) {
    location.search = search; rememberRequestId(); location.search = ''; expect(pendingRequestId()).toBeNull()
  }
})
it('does not block login when browser storage is denied', () => {
  vi.stubGlobal('window', { location: { search: '' } })
  vi.stubGlobal('sessionStorage', { getItem: () => { throw Error('denied') }, removeItem: () => { throw Error('denied') } })
  expect(pendingRequestId()).toBeNull(); expect(() => rememberRequestId()).not.toThrow()
})
