import * as React from 'react'
import S9Live from '../S9AssetRegister'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { assetPageCsv, parseAssetPage, startS9Read, BoundAssetRegister, type AssetReadState } from '../S9AssetRegister'

// Exercise the actual component's paging callbacks with controlled hook state;
// no browser DOM or production-only test helper is needed.
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useState: vi.fn(), useReducer: vi.fn(), useEffect: vi.fn() }
})

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const row = (n = 1) => ({ asset_id: id(n), serial_number: null, asset_tag: null, asset_class_code: 10,
  person_issuable: true, location_bound: false, data_bearing: true, vendor_or_seller: null,
  invoice_number: null, po_reference: null, purchase_date: null, warranty_until: null,
  applecare_until: null, insurance_until: null, cpu: null, ram: null, disk: null, os: null,
  model: null, config_source_code: null, config_captured_at: null, merged_into_id: null,
  active: true, created_at: '2026-09-06T00:00:00.000Z', state_code: null, state_alias: null, as_of_movement_id: null })
const page = () => ({ rows: [row()], next_cursor: null })
const settle = async () => { await new Promise<void>((resolve) => setTimeout(resolve, 0)) }
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('S9 asset page contract', () => {
  it('keeps provisional receipts, physical scans and policy-free purchase years explicit', () => {
    const payload = { rows: [{ ...row(), register_facts: { holder: null, holder_kind: null, movement_at: null,
      movement_actor: null, verified_custody: false, inspection_at: null, scan_at: null, procurement_state: 'pending' } }], next_cursor: null,
      filter_groups: [{ id: 'age', label: 'Purchase year', options: [{ value: 'purchase_year:unknown', label: 'Purchase date unrecorded' }] }] }
    expect(parseAssetPage(payload).rows[0]).toMatchObject({ state: 'Provisional; awaiting receipt' })
    expect(parseAssetPage(payload).rows[0]!.scanVerifiedOn).toBeUndefined()
    expect(parseAssetPage(payload).filterGroups?.[0]?.options[0]?.value).toBe('purchase_year:unknown')
    expect(() => parseAssetPage({ ...payload, rows: [{ ...payload.rows[0], state_code: 110 }] })).toThrow()
    expect(() => parseAssetPage({ ...payload, filter_groups: [{ id: 'age', label: 'Age', options: [{ value: 'purchase_year:guess', label: 'Guess' }] }] })).toThrow()
  })
  it('accepts declared nulls and never invents unavailable facts', () => {
    const mapped = parseAssetPage(page()).rows[0]!
    expect(mapped).toEqual({ id: id(1), tag: undefined, model: undefined, sn: undefined, year: undefined, ram: undefined, storage: undefined, state: undefined, configCapturedOn: undefined })
    expect(mapped).not.toHaveProperty('stateVerdict')
    expect(mapped).not.toHaveProperty('holder')
    expect(mapped).not.toHaveProperty('scanVerifiedOn')
  })
  it('maps only captured source facts and accepts mutable aliases', () => {
    const mapped = parseAssetPage({ rows: [{ ...row(), asset_tag: 'tag-1', serial_number: 'serial-1', model: 'model', purchase_date: '2024-02-29', ram: '16 GB', disk: '512 GB', state_code: 110, state_alias: 'Renamed by policy', config_captured_at: '2026-09-01T10:00:00.000Z' }], next_cursor: null }).rows[0]!
    expect(mapped).toMatchObject({ tag: 'tag-1', sn: 'serial-1', year: '2024', ram: '16 GB', storage: '512 GB', state: 'Renamed by policy', configCapturedOn: '2026-09-01T10:00:00.000Z' })
    expect(parseAssetPage({ rows: [{ ...row(), state_code: 110 }], next_cursor: null }).rows[0]!.state).toBe('0110')
  })
  it.each([null, {}, { rows: [], next_cursor: 'invalid' }, { rows: [{}], next_cursor: null }, { rows: [row(), row()], next_cursor: null }, { rows: [row(2), row(1)], next_cursor: null }, { rows: [{ ...row(), ram: 16 }], next_cursor: null }, { rows: [{ ...row(), purchase_date: '2025-02-30' }], next_cursor: null }, { rows: [{ ...row(), state_code: '110' }], next_cursor: null }, { rows: [{ ...row(), active: false }], next_cursor: null }, { rows: [row()], next_cursor: id(1) }])('rejects whole invalid page %j', (value) => {
    expect(() => parseAssetPage(value)).toThrow()
  })
  it('validates forward cursor and strict page boundary, rejecting cycles', () => {
    const rows = Array.from({ length: 50 }, (_, i) => row(i + 1))
    expect(parseAssetPage({ rows, next_cursor: id(50) }).nextCursor).toBe(id(50))
    expect(() => parseAssetPage({ rows, next_cursor: id(49) })).toThrow()
    expect(() => parseAssetPage(page(), id(1))).toThrow()
    expect(parseAssetPage({ rows: [row(51)], next_cursor: null }, id(50)).rows[0]!.id).toBe(id(51))
    expect(parseAssetPage({ rows: [], next_cursor: null })).toEqual({ rows: [], nextCursor: null })
  })
})

describe('S9 read attempts', () => {
  it('preserves literal search and combined filters in the server request', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(page())))
    vi.stubGlobal('fetch', fetcher)
    const stop = startS9Read(undefined, () => {}, undefined, { q: 'Serial + 10%', asset_class_code: 10, state_code: 110 })
    await settle()
    const query = new URL(String(fetcher.mock.calls[0]![0]), 'https://itam.test').searchParams
    expect(Object.fromEntries(query)).toEqual({ limit: '50', q: 'Serial + 10%', asset_class_code: '10', state_code: '110' })
    stop()
  })
  it('retries current cursor with a real request, without publishing partial data', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 500 })).mockResolvedValueOnce(new Response(JSON.stringify({ rows: [row(2)], next_cursor: null })))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetReadState[] = []
    const cancel = startS9Read(id(1), (s) => states.push(s)); await settle(); cancel()
    const stop = startS9Read(id(1), (s) => states.push(s)); await settle()
    expect(states.map((s) => s.status)).toEqual(['loading', 'error', 'loading', 'ready'])
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[1]![0]).toBe('/api/assets?limit=50&after=' + id(1)); stop()
  })
  it.each([401, 403])('refuses HTTP %i and expires only on 401', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    const states: AssetReadState[] = []; const expired = vi.fn()
    const stop = startS9Read(undefined, (s) => states.push(s), expired); await settle()
    expect(states.map((s) => s.status)).toEqual(['loading', 'error'])
    expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0); stop()
  })
  it('suppresses stale cursor response after a newer page starts', async () => {
    let finish!: (r: Response) => void
    const old = new Promise<Response>((resolve) => { finish = resolve })
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(old).mockResolvedValueOnce(new Response(JSON.stringify({ rows: [row(2)], next_cursor: null }))))
    const states: AssetReadState[] = []
    const stopOld = startS9Read(undefined, (s) => states.push(s)); stopOld()
    const stopNew = startS9Read(id(1), (s) => states.push(s)); await settle()
    finish(new Response(JSON.stringify(page()))); await settle()
    expect(states.map((s) => s.status)).toEqual(['loading', 'loading', 'ready'])
    expect(states.at(-1)!.rows[0]!.id).toBe(id(2)); stopNew()
  })
  it('suppresses late JSON after unmount', async () => {
    let decode!: (v: unknown) => void
    const json = new Promise((resolve) => { decode = resolve })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => json }))
    const states: AssetReadState[] = []
    const stop = startS9Read(undefined, (s) => states.push(s)); await settle(); stop(); decode(page()); await settle()
    expect(states.map((s) => s.status)).toEqual(['loading'])
  })
})

describe('S9 page export', () => {
  it('quotes actual facts, neutralizes spreadsheet formulas and leaves unknowns empty', () => {
    const csv = assetPageCsv([{ id: id(1), tag: '=1+1', model: 'Model "A",\nsecond line', state: 'Workbook; unverified' }], '2026-09-07T08:00:00.000Z', { q: 'model' })
    expect(csv.startsWith('\uFEFF"Downloaded at"')).toBe(true)
    expect(csv).toContain("\"'=1+1\"")
    expect(csv).toContain('"Model ""A"",\nsecond line"')
    expect(csv).toContain('"Workbook; unverified","","","","","","",""\r\n')
    expect(csv).not.toContain('undefined')
    expect(csv).not.toContain('null')
  })
})

describe('S9 failed-page recovery contract', () => {
  it('offers and executes previous-page recovery on error while next stays refused', () => {
    const history = [undefined, id(50)]
    const setRead = vi.fn(); const setHistory = vi.fn(); const retry = vi.fn()
    vi.mocked(React.useState).mockReturnValueOnce([{ status: 'error', rows: [], nextCursor: null }, setRead]).mockReturnValueOnce([history, setHistory]).mockReturnValueOnce([{}, vi.fn()])
    vi.mocked(React.useReducer).mockReturnValue([0, retry])
    vi.mocked(React.useEffect).mockImplementation(() => {})
    const element = S9Live({})
    const props = element.props as { hasPrev: boolean; hasNext: boolean; onPage: (direction: 'prev' | 'next') => void; onRetry: () => void }
    expect(props.hasPrev).toBe(true); expect(props.hasNext).toBe(false)
    props.onPage('next'); expect(setHistory).not.toHaveBeenCalled()
    props.onRetry(); expect(retry).toHaveBeenCalledOnce()
    expect(setHistory).not.toHaveBeenCalled() // retry retains failed cursor
    props.onPage('prev')
    expect(setRead.mock.calls[0]![0]({ status: 'error', rows: [], nextCursor: null })).toEqual({ status: 'loading', rows: [], nextCursor: null, filterGroups: undefined })
    expect(setHistory).toHaveBeenCalledOnce()
    expect(setHistory.mock.calls[0]![0](history)).toEqual([undefined])
  })
})


describe('S9 multi-select and pending controls', () => {
  it('serializes repeated values and keeps arrays in CSV provenance', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(page())))
    vi.stubGlobal('fetch', fetcher)
    const filters = { asset_class_code: [10, 30], purchase_year: ['2024', 'unknown'], verified_custody: [true, false] }
    const stop = startS9Read(undefined, () => {}, undefined, filters)
    await settle()
    const query = new URL(String(fetcher.mock.calls[0]![0]), 'https://itam.test').searchParams
    expect(query.getAll('asset_class_code')).toEqual(['10', '30'])
    expect(query.getAll('purchase_year')).toEqual(['2024', 'unknown'])
    expect(query.getAll('verified_custody')).toEqual(['true', 'false'])
    expect(assetPageCsv([{ id: id(1) }], 'now', filters)).toContain('""asset_class_code"":[10,30]')
    stop()
  })
  it.each(['loading', 'error'])('keeps controls but no false empty results during %s', status => {
    const component = new BoundAssetRegister({ status, rows: [], activeFilters: [{ group: 'spec', value: 'asset_class_code:10' }], onFilter: () => {} })
    const values = component.renderVals()
    expect(values.isReady).toBe(true)
    expect(values.isLoading).toBe(status === 'loading')
    expect(values.isError).toBe(status === 'error')
    expect(values.isFilteredEmpty).toBe(false)
    expect(values.isRegisterEmpty).toBe(false)
    expect(values.hasRows).toBe(false)
    expect(values.exportOff).toBe(true)
  })
  it('accumulates quick same-field and cross-field selections and removes only one', () => {
    let filters = {}
    const setFilters = vi.fn(update => { filters = typeof update === 'function' ? update(filters) : update })
    const read = { status: 'ready', rows: [], nextCursor: null, filterGroups: [{ id: 'spec', label: 'Specification', options: [
      { value: 'asset_class_code:10', label: 'Laptop' }, { value: 'asset_class_code:30', label: 'Desktop' }] }] }
    vi.mocked(React.useState).mockReset().mockReturnValueOnce([read, vi.fn()]).mockReturnValueOnce([[undefined], vi.fn()]).mockReturnValueOnce([{}, setFilters])
    vi.mocked(React.useReducer).mockReturnValue([0, vi.fn()])
    const props = S9Live({}).props as { onFilter: (group: string, value: string, on: boolean) => void }
    props.onFilter('spec', 'asset_class_code:10', true)
    props.onFilter('spec', 'asset_class_code:30', true)
    props.onFilter('scan', 'scan:missing', true)
    expect(filters).toEqual({ asset_class_code: [10, 30], scan: 'missing' })
    props.onFilter('spec', 'asset_class_code:10', false)
    expect(filters).toEqual({ asset_class_code: 30, scan: 'missing' })
    props.onFilter('spec', 'asset_class_code:30', false)
    expect(filters).toEqual({ scan: 'missing' })
  })
})
