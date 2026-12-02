import { afterEach, describe, expect, it, vi } from 'vitest'
import { startIntakeScanRead, type IntakeScanRead } from '../intake-scan-read'

const ID = '00000000-0000-0000-0000-000000000001'
const record = (serial = 'SN-001') => ({ asset_id: ID, serial_number: serial, asset_tag: null, asset_class_code: 201,
  person_issuable: true, location_bound: false, data_bearing: true, vendor_or_seller: null,
  invoice_number: null, po_reference: null, purchase_date: null, warranty_until: null,
  applecare_until: null, insurance_until: null, cpu: null, ram: null, disk: null, os: null,
  model: null, config_source_code: null, config_captured_at: null, merged_into_id: null,
  active: true, created_at: '2026-09-01T00:00:00.000Z', state_code: null, state_alias: null,
  as_of_movement_id: null })
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
afterEach(() => vi.unstubAllGlobals())

describe('intake serial lookup', () => {
  it('normalizes both serials, fetches the existing route and retains the complete recorded asset', async () => {
    const source = record('sn /0.01')
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(source)))
    vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []
    const stop = startIntakeScanRead(' sn-0_01 ', state => states.push(state)); await settle()
    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher).toHaveBeenCalledWith('/api/assets/by-serial/SN001', {
      headers: { accept: 'application/json' }, signal: expect.any(AbortSignal), cache: 'no-store',
    })
    expect(states).toEqual([{ status: 'loading', checkedSerial: 'SN001', asset: null },
      { status: 'ready', checkedSerial: 'SN001', asset: source }])
    stop()
    expect(fetcher.mock.calls[0]![1].signal.aborted).toBe(true)
  })

  it.each(['', ' \t ', ' -- /._ ', 'A'.repeat(101)])('rejects invalid input %j before fetching', async rawSerial => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []
    const stop = startIntakeScanRead(rawSerial, state => states.push(state)); await settle(); stop()
    expect(fetcher).not.toHaveBeenCalled()
    expect(states).toEqual([{ status: 'invalid', checkedSerial: null, asset: null }])
  })

  it('accepts the existing router limit after normalization and reports explicit missing records', async () => {
    const serial = 'A'.repeat(100)
    const fetcher = vi.fn().mockResolvedValue(new Response('{"error":"not_found"}', { status: 404 }))
    vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []
    const stop = startIntakeScanRead(` ${serial.toLowerCase()} --- `, state => states.push(state)); await settle(); stop()
    expect(fetcher.mock.calls[0]![0]).toBe('/api/assets/by-serial/' + serial)
    expect(states).toEqual([{ status: 'loading', checkedSerial: serial, asset: null },
      { status: 'not-found', checkedSerial: serial, asset: null }])
  })

  it.each([null, {}, [], { asset_id: ID }, { ...record(), serial_number: 'SN-002' },
    { ...record(), serial_number: null }, { ...record(), serial_number: ' -- ' },
    { ...record(), serial_number: 123 }, { ...record(), asset_id: '../foreign' },
    { ...record(), active: 'true' }, { ...record(), created_at: null },
    { ...record(), purchase_date: '2026-02-30' }])('rejects foreign or malformed source records %j', async payload => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))))
    const states: IntakeScanRead[] = []
    const stop = startIntakeScanRead('SN001', state => states.push(state)); await settle(); stop()
    expect(states).toEqual([{ status: 'loading', checkedSerial: 'SN001', asset: null },
      { status: 'error', checkedSerial: 'SN001', asset: null }])
  })

  it.each([401, 403, 404, 414, 500, 501])('keeps HTTP %i failures truthful and expires only unauthorized sessions', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"route_or_source_unavailable"}', { status })))
    const states: IntakeScanRead[] = []; const expired = vi.fn()
    const stop = startIntakeScanRead('SN001', state => states.push(state), expired); await settle(); stop()
    expect(states).toEqual([{ status: 'loading', checkedSerial: 'SN001', asset: null },
      { status: 'error', checkedSerial: 'SN001', asset: null }])
    expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
  })

  it('reports malformed JSON and a network rejection as errors, then makes a real retry', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('not JSON'))
      .mockRejectedValueOnce(new Error('Synthetic network failure'))
      .mockResolvedValueOnce(new Response(JSON.stringify(record())))
    vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []
    for (let i = 0; i < 3; i++) {
      const stop = startIntakeScanRead('SN001', state => states.push(state)); await settle(); stop()
    }
    expect(states.map(state => state.status)).toEqual(['loading', 'error', 'loading', 'error', 'loading', 'ready'])
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
})

describe('intake lookup cancellation', () => {
  it.each([200, 401])('ignores a late HTTP %i response before reading its body or expiring the session', async status => {
    let finish!: (response: unknown) => void
    const fetcher = vi.fn().mockReturnValue(new Promise(resolve => { finish = resolve }))
    vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []; const expired = vi.fn(); const json = vi.fn()
    const stop = startIntakeScanRead('SN001', state => states.push(state), expired); stop()
    finish({ status, ok: status === 200, json }); await settle()
    expect(fetcher.mock.calls[0]![1].signal.aborted).toBe(true)
    expect(states.map(state => state.status)).toEqual(['loading'])
    expect(json).not.toHaveBeenCalled()
    expect(expired).not.toHaveBeenCalled()
  })

  it.each([200, 404])('ignores a late HTTP %i JSON result after cancellation', async status => {
    let decode!: (payload: unknown) => void
    const json = new Promise(resolve => { decode = resolve })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status, ok: status === 200, json: () => json }))
    const states: IntakeScanRead[] = []
    const stop = startIntakeScanRead('SN001', state => states.push(state)); await settle(); stop()
    decode(status === 404 ? { error: 'not_found' } : record()); await settle()
    expect(states.map(state => state.status)).toEqual(['loading'])
  })

  it('ignores a cancelled rejection and an older scan after a newer scan completes', async () => {
    let reject!: (error: unknown) => void; let finish!: (response: Response) => void
    const fetcher = vi.fn().mockReturnValueOnce(new Promise((_resolve, fail) => { reject = fail }))
      .mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve }))
      .mockResolvedValueOnce(new Response(JSON.stringify(record('SN002'))))
    vi.stubGlobal('fetch', fetcher)
    const states: IntakeScanRead[] = []
    const cancelled = startIntakeScanRead('SN000', state => states.push(state)); cancelled()
    reject(new DOMException('Synthetic abort', 'AbortError')); await settle()
    const old = startIntakeScanRead('SN001', state => states.push(state)); old()
    const current = startIntakeScanRead('SN002', state => states.push(state)); await settle()
    finish(new Response(JSON.stringify(record()))); await settle(); current()
    expect(states.map(state => [state.status, state.checkedSerial])).toEqual([
      ['loading', 'SN000'], ['loading', 'SN001'], ['loading', 'SN002'], ['ready', 'SN002'],
    ])
    expect(states.at(-1)?.asset?.serial_number).toBe('SN002')
  })
})
