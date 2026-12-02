import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseAssetSection, startAssetSectionRead, type AssetSection } from '../asset-related-read'

const ID = '00000000-0000-0000-0000-000000000001'
const OTHER = '00000000-0000-0000-0000-000000000002'
const RECORD = 'aaaaaaaa-0000-0000-0000-000000000003'
const ACTOR = '00000000-0000-0000-0000-000000000004'
const INSTANT = '2026-09-01T00:00:00.000Z'
const history = () => ({ event_id: RECORD, asset_id: ID, event_type_code: 2101,
  event_at: INSTANT, recorded_at: INSTANT, actor_id: ACTOR, vendor_name: null,
  description: null, cost_paise: null, currency: 'INR', document_id: null,
  ticket_id: null, corrects_event_id: null })
const coverage = () => ({ coverage_id: RECORD, asset_id: ID, coverage_type_code: 2201,
  source_code: 2301, confirmed_by_actor_id: ACTOR, confirmed_by_person_id: null, recorded_at: INSTANT,
  provider_name: null, policy_or_contract_number: null, scope_note: null,
  cost_paise: null, currency: 'INR', document_id: null, starts_on: null,
  coverage_until: '2027-09-01', fx_rate: null, fx_date: null, valid_from: INSTANT,
  valid_to: null })
const coveragePayload = (rows: unknown[] = [coverage()]) => ({ in_coverage_today: rows.length > 0, coverages: rows })
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
afterEach(() => vi.unstubAllGlobals())

describe('asset related-record contracts', () => {
  it('labels workbook assignments as reported and binds them to the requested asset', () => {
    const source = { asset_id: ID, current_holder: null, source_rows: [{
      sheet_tab: 'BLR-MACBOOK', sheet_row_number: 4, status_raw: 'In Use', site_raw: 'Bangalore',
      assigned_to: 'Recorded person', employee_id: 'EMP-1', issues: ['conflicting_model'],
    }] }
    const section = parseAssetSection('source', source, ID)
    expect(section.facts?.[0]?.v).toContain('Reported holder: Recorded person')
    expect(section.facts?.at(-1)?.v).toContain('Physical custody is confirmed separately')
    expect(() => parseAssetSection('source', source, OTHER)).toThrow()
    expect(() => parseAssetSection('source', { ...source, current_holder: { person_name: 42 } }, ID)).toThrow()
  })
  it('distinguishes successfully empty history and current coverage', () => {
    expect(parseAssetSection('history', [], ID)).toEqual({ status: 'ready', items: [] })
    expect(parseAssetSection('coverage', coveragePayload([]), ID)).toEqual({
      status: 'ready', facts: [{ k: 'Recorded coverage', v: 'No current coverage recorded.' }],
    })
    for (const payload of [null, {}, { coverages: [] }, { in_coverage_today: true, coverages: [] },
      { in_coverage_today: false, coverages: [coverage()] }]) {
      expect(() => parseAssetSection('coverage', payload, ID)).toThrow()
    }
    expect(() => parseAssetSection('history', { events: [] }, ID)).toThrow()
  })

  it.each(['9007199254740993', '-9007199254740993', '0'])('preserves exact decimal paise %s in both sections', amount => {
    const event = { ...history(), cost_paise: amount }
    const covered = { ...coverage(), cost_paise: amount }
    expect(parseAssetSection('history', [event], ID).items?.[0]?.detail).toContain(`Cost: ${amount} paise (INR)`)
    expect(parseAssetSection('coverage', coveragePayload([covered]), ID).facts)
      .toContainEqual({ k: 'Recorded cost', v: `${amount} paise (INR)` })
  })

  it('keeps missing values unavailable and exposes recorded provenance without inventing people', () => {
    const event = parseAssetSection('history', [history()], ID).items![0]!
    expect(event.detail).toBe('Description: Unavailable · Vendor: Unavailable · Cost: Unavailable')
    expect(event.meta).toContain(`Actor: ${ACTOR}`)
    expect(event.meta).toContain(`Event: ${RECORD}`)
    const facts = parseAssetSection('coverage', coveragePayload(), ID).facts!
    expect(facts).toContainEqual({ k: 'Provider', v: 'Unavailable' })
    expect(facts).toContainEqual({ k: 'Recorded cost', v: 'Unavailable' })
    expect(facts.find(fact => fact.k === 'Record provenance')?.v).toContain(`Legacy actor UUID: ${ACTOR}`)
  })

  it.each(['EMP-opaque-001', ACTOR])('preserves explicit human person %s without UUID conversion', person => {
    const row = { ...coverage(), confirmed_by_actor_id: null, confirmed_by_person_id: person }
    const facts = parseAssetSection('coverage', coveragePayload([row]), ID).facts!
    const provenance = facts.find(fact => fact.k === 'Record provenance')!.v
    expect(provenance).toContain(`Confirmed by person: ${person}`)
    expect(provenance).not.toContain('Legacy actor UUID:')
  })

  it.each([
    { confirmed_by_actor_id: ACTOR, confirmed_by_person_id: 'EMP-1' },
    { confirmed_by_actor_id: null, confirmed_by_person_id: null },
    { confirmed_by_actor_id: undefined, confirmed_by_person_id: 'EMP-1' },
    { confirmed_by_actor_id: ACTOR, confirmed_by_person_id: undefined },
    { confirmed_by_actor_id: 'EMP-1', confirmed_by_person_id: null },
    { confirmed_by_actor_id: null, confirmed_by_person_id: '' },
    { confirmed_by_actor_id: null, confirmed_by_person_id: ' \t\n' },
    { confirmed_by_actor_id: null, confirmed_by_person_id: 42 },
  ])('refuses ambiguous or malformed evidence actor pair: %j', pair => {
    expect(() => parseAssetSection('coverage', coveragePayload([{ ...coverage(), ...pair }]), ID)).toThrow('Invalid coverage record')
  })

  it('retains distinct simultaneous coverage records', () => {
    const facts = parseAssetSection('coverage', coveragePayload([coverage(), {
      ...coverage(), coverage_id: OTHER, provider_name: 'Recorded insurer',
    }]), ID).facts!
    expect(facts).toContainEqual({ k: 'Record 1 · Provider', v: 'Unavailable' })
    expect(facts).toContainEqual({ k: 'Record 2 · Provider', v: 'Recorded insurer' })
    expect(facts.filter(fact => fact.k.endsWith('Record provenance'))).toHaveLength(2)
  })

  it.each([
    ['foreign asset', { asset_id: OTHER }], ['missing asset', { asset_id: undefined }],
    ['malformed record time', { recorded_at: 'yesterday' }], ['numeric cost', { cost_paise: 42 }],
    ['fractional cost', { cost_paise: '1.5' }], ['exponential cost', { cost_paise: '1e5' }],
    ['empty currency', { currency: '  ' }], ['bad document ID', { document_id: 'document' }],
  ])('rejects %s in either section', (_name, patch) => {
    expect(() => parseAssetSection('history', [{ ...history(), ...patch }], ID)).toThrow()
    expect(() => parseAssetSection('coverage', coveragePayload([{ ...coverage(), ...patch }]), ID)).toThrow()
  })

  it.each([
    { event_id: 'event' }, { event_type_code: '2101' }, { event_type_code: 1.5 },
    { event_type_code: 32768 }, { event_at: 'not-a-date' }, { actor_id: null },
    { vendor_name: 1 }, { description: {} }, { ticket_id: 'ticket' }, { corrects_event_id: 'event' },
  ])('rejects malformed service event fields: %j', patch => {
    expect(() => parseAssetSection('history', [{ ...history(), ...patch }], ID)).toThrow()
  })

  it.each([
    { coverage_id: 'coverage' }, { coverage_type_code: '2201' }, { source_code: 1.5 },
    { confirmed_by_actor_id: null }, { provider_name: 1 }, { policy_or_contract_number: 1 },
    { scope_note: {} }, { starts_on: '2026-02-30' }, { coverage_until: null },
    { coverage_until: '2027-02-29' }, { fx_date: '2026-13-01' }, { fx_rate: 1 },
    { valid_from: 'bad' }, { valid_to: 'bad' },
  ])('rejects malformed coverage fields: %j', patch => {
    expect(() => parseAssetSection('coverage', { in_coverage_today: true, coverages: [{ ...coverage(), ...patch }] }, ID)).toThrow()
  })

  it('rejects duplicates case-insensitively and refuses the whole result when one row is malformed', () => {
    expect(() => parseAssetSection('history', [history(), { ...history(), event_id: RECORD.toUpperCase() }], ID)).toThrow()
    expect(() => parseAssetSection('coverage', coveragePayload([coverage(), { ...coverage(), coverage_id: RECORD.toUpperCase() }]), ID)).toThrow()
    expect(() => parseAssetSection('history', [history(), null], ID)).toThrow()
    expect(() => parseAssetSection('coverage', { in_coverage_today: true, coverages: [coverage(), null] }, ID)).toThrow()
    expect(() => parseAssetSection('history', [], '../other')).toThrow()
  })
})

describe('asset related-record requests', () => {
  it('retries only the failed section while preserving successful coverage', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(coveragePayload([]))))
      .mockResolvedValueOnce(new Response(JSON.stringify([history()])))
    vi.stubGlobal('fetch', fetcher)
    const events: AssetSection[] = []; const coverages: AssetSection[] = []
    const first = startAssetSectionRead('history', ID, state => events.push(state))
    const second = startAssetSectionRead('coverage', ID, state => coverages.push(state))
    await settle(); first()
    const retry = startAssetSectionRead('history', ID, state => events.push(state))
    await settle(); retry(); second()
    expect(events.map(state => state.status)).toEqual(['loading', 'error', 'loading', 'ready'])
    expect(coverages.map(state => state.status)).toEqual(['loading', 'ready'])
    expect(fetcher.mock.calls.map(call => call[0])).toEqual([
      `/api/assets/${ID}/history`, `/api/assets/${ID}/coverage`, `/api/assets/${ID}/history`,
    ])
    expect(fetcher.mock.calls[0]![1]).toMatchObject({ cache: 'no-store', headers: { accept: 'application/json' } })
  })

  it.each([401, 403, 404, 500, 501])('keeps HTTP %i as an error and expires only 401 sessions', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })))
    const states: AssetSection[] = []; const expired = vi.fn()
    const stop = startAssetSectionRead('coverage', ID, state => states.push(state), expired)
    await settle(); stop()
    expect(states).toEqual([{ status: 'loading' }, { status: 'error', errorText: 'Recorded coverage did not load.' }])
    expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
  })

  it.each(['network', 'json', 'foreign asset'])('never turns %s failure into empty history', async failure => {
    const fetcher = failure === 'network' ? vi.fn().mockRejectedValue(new Error('offline'))
      : vi.fn().mockResolvedValue(new Response(failure === 'json' ? '{' : JSON.stringify([{ ...history(), asset_id: OTHER }])))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetSection[] = []
    const stop = startAssetSectionRead('history', ID, state => states.push(state))
    await settle(); stop()
    expect(states).toEqual([{ status: 'loading' }, { status: 'error', errorText: 'Service history did not load.' }])
  })

  it('does not fetch invalid asset references', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher)
    const states: AssetSection[] = []
    const stop = startAssetSectionRead('history', '../other', state => states.push(state))
    await settle(); stop()
    expect(fetcher).not.toHaveBeenCalled()
    expect(states.map(state => state.status)).toEqual(['loading', 'error'])
  })

  it('cancels an old request without expiring the current session or overwriting a new read', async () => {
    let finish!: (response: Response) => void
    const fetcher = vi.fn().mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve }))
      .mockResolvedValueOnce(new Response(JSON.stringify([])))
    vi.stubGlobal('fetch', fetcher)
    const states: AssetSection[] = []; const expired = vi.fn()
    const old = startAssetSectionRead('history', ID, state => states.push(state), expired)
    old()
    expect((fetcher.mock.calls[0]![1] as RequestInit).signal?.aborted).toBe(true)
    const current = startAssetSectionRead('history', OTHER, state => states.push(state), expired)
    await settle(); finish(new Response('{}', { status: 401 })); await settle(); current()
    expect(states.map(state => state.status)).toEqual(['loading', 'loading', 'ready'])
    expect(expired).not.toHaveBeenCalled()
  })

  it('ignores JSON that finishes decoding after unmount', async () => {
    let decode!: (payload: unknown) => void
    const json = new Promise(resolve => { decode = resolve })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200, ok: true, json: () => json }))
    const states: AssetSection[] = []
    const stop = startAssetSectionRead('coverage', ID, state => states.push(state))
    await settle(); stop(); decode(coveragePayload()); await settle()
    expect(states).toEqual([{ status: 'loading' }])
  })
})


describe('asset movement timeline', () => {
  const movement = (patch: Record<string, unknown> = {}) => ({ movement_id: RECORD, asset_id: ID,
    from_state_code: null, to_state_code: 110, action_code: 10, custodian_kind_code: 10,
    custodian_person_id: 'EMP-1', custodian_location_id: null, actor_kind_code: 10,
    actor_id: 'EMP-operator', origin_system_code: 10, movement_kind_code: 10,
    event_at: INSTANT, recorded_at: INSTANT, corrects_movement_id: null,
    attribute_delta: null, loaner_return_by: null, trigger_code: null, ...patch })
  it('renders full recorded and corrected history without inventing imported event dates', () => {
    const rows = [movement(), movement({ movement_id: OTHER, event_at: '2026-09-02T00:00:00.000Z', corrects_movement_id: RECORD }),
      movement({ movement_id: ACTOR, origin_system_code: 40, event_at: null, attribute_delta: { ram: '16 GB' } })]
    const section = parseAssetSection('movements', { asset_id: ID, movements: rows }, ID)
    expect(section.items).toHaveLength(3)
    expect(section.items![0]!.meta).toContain(`Corrected by: ${OTHER}`)
    expect(section.items![1]!.meta).toContain(`Corrects: ${RECORD}`)
    expect(section.items![2]!.when).toBe('Event time unavailable')
    expect(section.items![2]!.meta).toContain(`Recorded: ${INSTANT}`)
    expect(section.items![2]!.detail).toContain('16 GB')
    expect(section.items![0]!.meta).toContain('Actor: EMP-operator')
    expect(parseAssetSection('movements', { asset_id: ID, movements: [] }, ID).items).toEqual([])
  })
  it.each([
    { asset_id: OTHER }, { movement_id: 'invalid' }, { actor_id: '' },
    { event_at: null }, { recorded_at: 'invalid' }, { from_state_code: '0110' },
    { custodian_person_id: null }, { custodian_location_id: OTHER },
  ])('refuses malformed or foreign movement %j', patch => {
    expect(() => parseAssetSection('movements', { asset_id: ID, movements: [movement(patch)] }, ID)).toThrow()
  })
  it('preserves imported JSON deltas and correction references outside this asset history', () => {
    const section = parseAssetSection('movements', { asset_id: ID, movements: [movement({ attribute_delta: ['recorded value'], corrects_movement_id: OTHER })] }, ID)
    expect(section.items![0]!.detail).toContain('["recorded value"]')
    expect(section.items![0]!.meta).toContain(`Corrects: ${OTHER}`)
  })
  it('refuses foreign envelope and duplicate IDs', () => {
    expect(() => parseAssetSection('movements', { asset_id: OTHER, movements: [] }, ID)).toThrow()
    expect(() => parseAssetSection('movements', { asset_id: ID, movements: [movement(), movement()] }, ID)).toThrow()
  })
  it('preserves database ordering when submillisecond times serialize to the same instant', () => {
    const section = parseAssetSection('movements', { asset_id: ID, movements: [movement(), movement({ movement_id: OTHER })] }, ID)
    expect(section.items![0]!.meta).toContain(`Movement: ${RECORD}`)
    expect(section.items![1]!.meta).toContain(`Movement: ${OTHER}`)
  })
  it('keeps movement read errors explicit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })))
    const states: AssetSection[] = []; const stop = startAssetSectionRead('movements', ID, s => states.push(s))
    await settle(); stop()
    expect(states).toEqual([{ status: 'loading' }, { status: 'error', errorText: 'Movement history did not load.' }])
  })
})
