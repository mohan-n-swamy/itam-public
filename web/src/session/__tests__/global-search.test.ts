import { afterEach, describe, expect, it, vi } from 'vitest'
import { searchExact } from '../global-search'

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
afterEach(() => vi.unstubAllGlobals())

const stub = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })))

describe('global search exact-match helper', () => {
  it('returns the single asset result', async () => {
    stub({ results: [{ kind: 'asset', asset_id: id(1) }] })
    await expect(searchExact('TAG-1', new AbortController().signal)).resolves.toEqual({ kind: 'asset', id: id(1) })
  })
  it('returns the single request result', async () => {
    stub({ results: [{ kind: 'request', request_id: id(2) }] })
    await expect(searchExact('REQ-2', new AbortController().signal)).resolves.toEqual({ kind: 'request', id: id(2) })
  })
  it('reports no match on an empty result set', async () => {
    stub({ results: [] })
    await expect(searchExact('nothing', new AbortController().signal)).resolves.toEqual({ kind: 'none' })
  })
  it('reports ambiguity without picking a result, even across different kinds', async () => {
    stub({ results: [{ kind: 'asset', asset_id: id(1) }, { kind: 'request', request_id: id(2) }] })
    await expect(searchExact('dup', new AbortController().signal)).resolves.toEqual({ kind: 'ambiguous' })
  })
  it('never treats a malformed result kind as no-match', async () => {
    stub({ results: [{ kind: 'asset', asset_id: 'not-a-uuid' }] })
    await expect(searchExact('bad', new AbortController().signal)).rejects.toThrow()
  })
  it('never treats an unknown result shape as no-match', async () => {
    stub({ results: [{ kind: 'other', id: id(1) }] })
    await expect(searchExact('bad-kind', new AbortController().signal)).rejects.toThrow()
  })
  it('never treats a missing results array as no-match', async () => {
    stub({})
    await expect(searchExact('missing', new AbortController().signal)).rejects.toThrow()
  })
  it('surfaces a source failure distinctly from no match', async () => {
    stub({ error: 'unavailable' }, 500)
    await expect(searchExact('down', new AbortController().signal)).rejects.toThrow()
  })
})
