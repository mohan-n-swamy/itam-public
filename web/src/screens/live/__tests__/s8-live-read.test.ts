import { afterEach, describe, expect, it, vi } from 'vitest'
import { startS8Read, type S8ReadState } from '../S8ExceptionQueues'

afterEach(() => vi.unstubAllGlobals())
const settle = async () => { await new Promise<void>((resolve) => setTimeout(resolve, 0)) }
// The shape GET /api/queues/s8 returns with nothing due: six named empty queues, nothing unsourced.
const emptyPayload = () => JSON.stringify({ queues: { syncs: [], overdue: [], retrieval: [], seats: [], wipe: [], security: [] }, unsourced: [], read_at: '2026-09-08T04:00:00.000Z', people_feed_trusted: true })

describe('S8 live read', () => {
  it('shows failure for 501 and retries the actual request before allowing ready-empty', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 501 })).mockResolvedValueOnce(new Response(emptyPayload()))
    vi.stubGlobal('fetch', fetcher)
    const states: S8ReadState[] = []
    const cancel = startS8Read((s) => states.push(s))
    await settle()
    expect(states.map((s) => s.status)).toEqual(['loading', 'error'])
    cancel()
    const stop = startS8Read((s) => states.push(s))
    await settle()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(states.map((s) => s.status)).toEqual(['loading', 'error', 'loading', 'ready'])
    expect(Object.values(states.at(-1)!.queues).flat()).toEqual([])
    stop()
  })
  it.each([{}, null, [{ exception_type_code: 999 }], [{ exception_row_id: 'row-1', exception_type_code: 807 }], [{}]])('refuses malformed or unmappable result %j', async (payload) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(payload))))
    const states: S8ReadState[] = []
    const stop = startS8Read((s) => states.push(s))
    await settle()
    expect(states.map((s) => s.status)).toEqual(['loading', 'error'])
    stop()
  })
  it('ignores a late response after unmount/cancellation, even if fetch ignores abort', async () => {
    let finish!: (response: Response) => void
    const request = new Promise<Response>((resolve) => { finish = resolve })
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(request))
    const states: S8ReadState[] = []
    const expired = vi.fn()
    const stop = startS8Read((s) => states.push(s), expired)
    stop()
    finish(new Response('{}', { status: 401 }))
    await settle()
    expect(states.map((s) => s.status)).toEqual(['loading'])
    expect(expired).not.toHaveBeenCalled()
  })
  it('reports session expiry without rendering clearance', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    const states: S8ReadState[] = []
    const expired = vi.fn()
    const stop = startS8Read((s) => states.push(s), expired)
    await settle()
    expect(expired).toHaveBeenCalledOnce()
    expect(states.map((s) => s.status)).toEqual(['loading', 'error'])
    stop()
  })
  it('ignores late JSON decoding after cancellation', async () => {
    let decode!: (data: unknown) => void
    const decoded = new Promise((resolve) => { decode = resolve })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: () => decoded }))
    const states: S8ReadState[] = []
    const stop = startS8Read((s) => states.push(s))
    await settle(); stop(); decode([]); await settle()
    expect(states.map((s) => s.status)).toEqual(['loading'])
  })
})
