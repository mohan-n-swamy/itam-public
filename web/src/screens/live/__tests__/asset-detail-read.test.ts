import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseAssetRecord, startAssetDetailRead, type AssetDetailRead } from '../asset-detail-read'

const ID = '00000000-0000-0000-0000-000000000001'
const OTHER = '00000000-0000-0000-0000-000000000002'
const record = () => ({ asset_id: ID, serial_number: null, asset_tag: null, asset_class_code: 201,
  person_issuable: true, location_bound: false, data_bearing: true, vendor_or_seller: null,
  invoice_number: null, po_reference: null, purchase_date: null, warranty_until: null,
  applecare_until: null, insurance_until: null, cpu: null, ram: null, disk: null, os: null,
  model: null, config_source_code: null, config_captured_at: null, merged_into_id: null,
  active: true, created_at: '2026-09-01T00:00:00.000Z', state_code: null, state_alias: null,
  as_of_movement_id: null })
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
afterEach(() => vi.unstubAllGlobals())

describe('asset detail source contract', () => {
  it('retains missing evidence and accepts a recorded inactive merge without inventing a redirect', () => {
    const source = { ...record(), active: false, merged_into_id: OTHER }
    expect(parseAssetRecord(source, ID)).toEqual(source)
  })
  it('rejects another asset and incomplete or malformed source records', () => {
    expect(() => parseAssetRecord(record(), OTHER)).toThrow()
    expect(() => parseAssetRecord({ asset_id: ID }, ID)).toThrow()
    expect(() => parseAssetRecord({ ...record(), active: 'false' }, ID)).toThrow()
    expect(() => parseAssetRecord({ ...record(), purchase_date: '2026-02-30' }, ID)).toThrow()
    expect(() => parseAssetRecord({ ...record(), state_code: '0101' }, ID)).toThrow()
  })
})

describe('asset detail requests', () => {
  it.each([404, 403, 500, 401])('keeps HTTP %i distinct and expires only unauthorized sessions', async status => {
    const fetcher = vi.fn().mockResolvedValue(new Response('{}', { status }))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetDetailRead[] = []; const expired = vi.fn()
    const stop = startAssetDetailRead(ID, state => states.push(state), expired); await settle(); stop()
    expect(states.map(state => state.status)).toEqual(['loading', status === 404 ? 'not-found' : 'error'])
    expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
    expect(fetcher.mock.calls[0]![0]).toBe('/api/assets/' + ID)
  })
  it('makes a real retry and validates the successful record', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(record())))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetDetailRead[] = []
    const first = startAssetDetailRead(ID, state => states.push(state)); await settle(); first()
    const retry = startAssetDetailRead(ID, state => states.push(state)); await settle(); retry()
    expect(states.map(state => state.status)).toEqual(['loading', 'error', 'loading', 'ready'])
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(states.at(-1)?.asset?.asset_id).toBe(ID)
  })
  it('does not fetch an invalid ID or publish a different record', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(record())))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetDetailRead[] = []
    startAssetDetailRead('../other', state => states.push(state)); await settle()
    expect(fetcher).not.toHaveBeenCalled()
    const stop = startAssetDetailRead(OTHER, state => states.push(state)); await settle(); stop()
    expect(states.map(state => state.status)).toEqual(['loading', 'error', 'loading', 'error'])
  })
  it('ignores an old response after a newer selection starts', async () => {
    let finish!: (response: Response) => void
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...record(), asset_id: OTHER }))))
    const states: AssetDetailRead[] = []
    const old = startAssetDetailRead(ID, state => states.push(state)); old()
    const current = startAssetDetailRead(OTHER, state => states.push(state)); await settle()
    finish(new Response(JSON.stringify(record()))); await settle(); current()
    expect(states.map(state => state.status)).toEqual(['loading', 'loading', 'ready'])
    expect(states.at(-1)?.asset?.asset_id).toBe(OTHER)
  })
  it('ignores late JSON after the detail is unmounted', async () => {
    let decode!: (payload: unknown) => void
    const json = new Promise(resolve => { decode = resolve })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200, ok: true, json: () => json }))
    const states: AssetDetailRead[] = []
    const stop = startAssetDetailRead(ID, state => states.push(state)); await settle(); stop()
    decode(record()); await settle()
    expect(states.map(state => state.status)).toEqual(['loading'])
  })
})
