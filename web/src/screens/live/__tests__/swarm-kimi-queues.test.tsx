// swarm-kimi-queues — focused web tests for the S8 live controller (swarm lane
// kimi-queues, 2026-09-08): strict payload parsing, the entry→Row mapping
// against the approved contract, the freshness honesty line, and the
// loading/ready/error read lifecycle with cancellation.
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  parseS8Payload,
  partitionS8Entries,
  s8Freshness,
  startS8Read,
  toS8Row,
  type S8Entry,
  type S8Payload,
  type S8ReadState,
} from '../S8ExceptionQueues'

const entry = (overrides: Partial<S8Entry> = {}): S8Entry => ({
  id: '11111111-1111-4111-8111-111111111111',
  queue: 'overdue',
  exception_type_code: 808,
  first_due_at: '2026-09-01',
  is_overdue: true,
  days_overdue: 7,
  ladder_rung: 0,
  last_chase_at: null,
  last_chased_actor: null,
  snooze_until: null,
  snooze_reason_code: null,
  cleared: false,
  holder: { person_id: 'EMP-9', display_name: 'A B', person_status: 'active', date_of_exit: null },
  asset: {
    asset_id: '22222222-2222-4222-8222-222222222222',
    serial_number: 'SN-1',
    asset_tag: 'ORG-0001',
    model: 'MacBook Air',
    purchase_date: '2024-02-01',
    ram: '16 GB',
    disk: '512 GB',
  },
  detail: null,
  ...overrides,
})

const payload = (overrides: Partial<S8Payload> = {}): S8Payload => ({
  queues: { syncs: [], overdue: [entry()], retrieval: [], seats: [], wipe: [], security: [] },
  unsourced: ['security'],
  people_feed_trusted: true,
  read_at: '2026-09-08T06:00:00.000Z',
  ...overrides,
})

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('parseS8Payload', () => {
  it('accepts a well-formed payload', () => {
    expect(parseS8Payload(payload()).queues.overdue).toHaveLength(1)
  })

  it.each([
    null,
    {},
    { ...payload(), queues: {} },
    { ...payload(), unsourced: 'security' },
    { ...payload(), read_at: 'not-a-date' },
    { ...payload(), people_feed_trusted: 'yes' },
    { ...payload(), queues: { ...payload().queues, overdue: [{ id: 1 }] } },
    { ...payload(), queues: { ...payload().queues, seats: 'none' } },
  ])('rejects a malformed payload %j wholesale', (value) => {
    expect(() => parseS8Payload(value)).toThrow()
  })
})

describe('toS8Row — facts only, nothing interpolated', () => {
  it('maps an overdue loaner with holder, asset, identity line and the day measure', () => {
    const row = toS8Row(entry())
    expect(row.id).toBe(entry().id)
    expect(row.a1).toBe('A B')
    expect(row.a2).toBe('Return by 2026-09-01')
    expect(row.b1).toBe('ORG-0001')
    expect(row.b2).toBe('MacBook Air')
    expect(row.identity).toBe('SN SN-1 · Bought 2024 · 16 GB · 512 GB')
    expect(row.num).toBe('7')
    expect(row.unit).toBe('days')
    expect(row.word).toBe('past the return-by date')
    expect(row.sev).toBe('red')
    expect(row.ladder).toBeNull()
  })

  it('omits the identity line when no config part was ever captured', () => {
    const bare = entry({
      asset: { asset_id: 'a', serial_number: null, asset_tag: null, model: null, purchase_date: null, ram: null, disk: null },
    })
    const row = toS8Row(bare)
    expect(row).not.toHaveProperty('identity')
    expect(row).not.toHaveProperty('b1')
  })

  it('falls back to the person id, never an invented name, when display_name is null', () => {
    const row = toS8Row(entry({ holder: { person_id: 'EMP-9', display_name: null } }))
    expect(row.a1).toBe('EMP-9')
  })

  it('shows the ladder only when a chase was actually recorded', () => {
    const chased = toS8Row(entry({ ladder_rung: 2, last_chase_at: '2026-09-07T10:00:00.000Z' }))
    expect(chased.ladder).toBe(2)
    expect(chased.ladderWord).toBe('Reminded 2 times')
    expect(chased.ladderSub).toBe('Last chase on 2026-09-07')
  })

  it('marks a snoozed row blocked with its return date, not cleared', () => {
    const row = toS8Row(entry({ snooze_until: '2026-09-20', snooze_reason_code: 5 }))
    expect(row.blockedWhy).toBe('SnoozeD until 2026-09-20'.replace('SnoozeD', 'Snoozed'))
    expect(row.sev).toBe('red')
  })

  it('a cleared row is grey, not red', () => {
    expect(toS8Row(entry({ cleared: true })).sev).toBe('grey')
  })

  it('sync rows lead with the source code and carry no day measure', () => {
    const syncEntry = entry({
      id: 'sync:hrms.employee_master', queue: 'syncs', exception_type_code: 807,
      first_due_at: null, days_overdue: null, holder: null, asset: null,
      detail: 'hrms.employee_master: breaker open',
    })
    const row = toS8Row(syncEntry)
    expect(row.a1).toBe('hrms.employee_master')
    expect(row.a2).toBe('hrms.employee_master: breaker open')
    expect(row).not.toHaveProperty('num')
    expect(row.word).toBe('sync failing')
  })
})

describe('partitionS8Entries', () => {
  it('routes entries to their queue buckets and leaves the rest empty', () => {
    const grouped = partitionS8Entries([entry(), entry({ id: 'x', queue: 'wipe', exception_type_code: 811 })])
    expect(grouped.overdue).toHaveLength(1)
    expect(grouped.wipe).toHaveLength(1)
    expect(grouped.security).toEqual([])
  })
})

describe('s8Freshness — the honesty line', () => {
  it('names the read instant, the gate state and every unsourced queue', () => {
    const line = s8Freshness(payload({ people_feed_trusted: false, unsourced: ['seats', 'security'] }))
    expect(line).toContain('Read 2026-09-08 06:00 UTC')
    expect(line).toContain('people feed stale')
    expect(line).toContain('not wired: seats, security')
  })

  it('says unknown, never green, when the people-feed source is unmounted', () => {
    expect(s8Freshness(payload({ people_feed_trusted: null }))).toContain('people feed status unknown')
  })
})

describe('startS8Read — the read lifecycle', () => {
  const stubFetch = (impl: (typeof fetch)) => vi.stubGlobal('fetch', vi.fn(impl))
  const settle = async () => { await new Promise<void>((resolve) => setTimeout(resolve, 0)) }

  it('publishes loading then ready with mapped queues and freshness', async () => {
    stubFetch(async () => new Response(JSON.stringify(payload()), { status: 200 }))
    const states: S8ReadState[] = []
    startS8Read((state) => states.push(state))
    await settle()
    expect(states[0].status).toBe('loading')
    const ready = states[states.length - 1]
    expect(ready.status).toBe('ready')
    expect(ready.queues.overdue).toHaveLength(1)
    expect(ready.freshness).toContain('not wired: security')
  })

  it('a refused read becomes the designed error state, never a drained queue', async () => {
    stubFetch(async () => new Response('nope', { status: 501 }))
    const states: S8ReadState[] = []
    startS8Read((state) => states.push(state))
    await settle()
    const last = states[states.length - 1]
    expect(last.status).toBe('error')
    expect(last.queues.overdue).toEqual([])
  })

  it('a malformed payload fails the whole read rather than rendering partial truth', async () => {
    stubFetch(async () => new Response(JSON.stringify({ queues: {} }), { status: 200 }))
    const states: S8ReadState[] = []
    startS8Read((state) => states.push(state))
    await settle()
    expect(states[states.length - 1].status).toBe('error')
  })

  it('a 401 raises the session-expired callback and still lands in error', async () => {
    stubFetch(async () => new Response('', { status: 401 }))
    const expired = vi.fn()
    const states: S8ReadState[] = []
    startS8Read((state) => states.push(state), expired)
    await settle()
    expect(expired).toHaveBeenCalledOnce()
    expect(states[states.length - 1].status).toBe('error')
  })

  it('an aborted attempt never publishes', async () => {
    stubFetch(async () => new Response(JSON.stringify(payload()), { status: 200 }))
    const states: S8ReadState[] = []
    const abort = startS8Read((state) => states.push(state))
    abort()
    await settle()
    expect(states).toHaveLength(1)
    expect(states[0].status).toBe('loading')
  })
})
