// Live controller for the approved content-only S8 design. No fixture props or
// generated methods are used. Reads GET /api/queues/s8 (swarm lane
// kimi-queues, 2026-09-08): the six queues with real source facts. A failed
// read must never become a drained queue, and a queue with no lawful producer
// is named on the freshness line, never rendered as all-clear (lld-ui.md: "a
// drained queue is not automatically an honest queue").
//
// Actions: none are wired here. S8 owns no writes (SCREEN-LIST.md: "nothing.
// Every action routes to the owning screen"), the snooze reason picker is
// host-owned per the generated screen's contract and no designed picker exists
// yet, and sync-alert snooze is sync-health's own unwired write. Absent
// callbacks render as disabled controls — the design's own honest posture.
import * as React from 'react'
import S8Generated from '../generated/S8ExceptionQueues'

export type S8Entry = Readonly<{
  id: string
  queue: 'syncs' | 'overdue' | 'retrieval' | 'seats' | 'wipe' | 'security'
  exception_type_code: number
  first_due_at: string | null
  is_overdue: boolean
  days_overdue: number | null
  ladder_rung: number
  last_chase_at: string | null
  last_chased_actor: string | null
  snooze_until: string | null
  snooze_reason_code: number | null
  cleared: boolean
  holder: Readonly<{ person_id: string; display_name: string | null; person_status?: string; date_of_exit?: string | null }> | null
  asset: Readonly<{
    asset_id: string
    serial_number: string | null
    asset_tag: string | null
    model: string | null
    purchase_date: string | null
    ram: string | null
    disk: string | null
  }> | null
  detail: string | null
}>

export type S8Payload = Readonly<{
  queues: Record<S8Entry['queue'], S8Entry[]>
  unsourced: string[]
  people_feed_trusted: boolean | null
  read_at: string
}>

export type LoadState = 'loading' | 'ready' | 'error'
export type S8ReadState = { status: LoadState; queues: Record<string, unknown[]>; freshness: string }
export type S8LiveProps = { onSessionExpired?: () => void }

const QUEUE_IDS = ['syncs', 'overdue', 'retrieval', 'seats', 'wipe', 'security'] as const

const QUEUE_WORD: Readonly<Record<S8Entry['queue'], string>> = {
  syncs: 'sync failing',
  overdue: 'past the return-by date',
  retrieval: 'days pending retrieval',
  seats: 'orphan seat',
  wipe: 'days awaiting wipe',
  security: 'security replacement',
}

function isEntry(value: unknown): value is S8Entry {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.queue === 'string' &&
    (QUEUE_IDS as readonly string[]).includes(v.queue) &&
    typeof v.exception_type_code === 'number' &&
    (typeof v.first_due_at === 'string' || v.first_due_at === null) &&
    typeof v.is_overdue === 'boolean' &&
    (typeof v.days_overdue === 'number' || v.days_overdue === null) &&
    typeof v.ladder_rung === 'number' &&
    typeof v.cleared === 'boolean'
  )
}

/** Strict payload validation, the parseAssetPage posture: one malformed row
 * fails the whole read into the designed error state rather than rendering a
 * partial truth. */
export function parseS8Payload(payload: unknown): S8Payload {
  if (typeof payload !== 'object' || payload === null) throw new Error('Queue payload malformed')
  const p = payload as Record<string, unknown>
  if (typeof p.queues !== 'object' || p.queues === null) throw new Error('Queue payload malformed')
  if (!Array.isArray(p.unsourced) || !p.unsourced.every((u) => typeof u === 'string')) {
    throw new Error('Queue payload malformed')
  }
  if (typeof p.read_at !== 'string' || Number.isNaN(Date.parse(p.read_at))) throw new Error('Queue payload malformed')
  if (typeof p.people_feed_trusted !== 'boolean' && p.people_feed_trusted !== null) {
    throw new Error('Queue payload malformed')
  }
  const queues = p.queues as Record<string, unknown>
  for (const id of QUEUE_IDS) {
    const rows = queues[id]
    if (!Array.isArray(rows) || !rows.every(isEntry)) throw new Error('Queue payload malformed')
  }
  return payload as S8Payload
}

/** The machine identity line, only from captured parts — the approved Row
 * contract's "SN x · Bought yyyy · n GB RAM · n GB SSD". No part, no line. */
function identityLine(asset: NonNullable<S8Entry['asset']>): string | undefined {
  const parts: string[] = []
  if (asset.serial_number) parts.push(`SN ${asset.serial_number}`)
  if (asset.purchase_date && /^\d{4}/.test(asset.purchase_date)) parts.push(`Bought ${asset.purchase_date.slice(0, 4)}`)
  if (asset.ram) parts.push(asset.ram)
  if (asset.disk) parts.push(asset.disk)
  return parts.length > 0 ? parts.join(' · ') : undefined
}

function holderLine(entry: S8Entry): string | undefined {
  if (entry.holder) return entry.holder.display_name ?? entry.holder.person_id
  if (entry.queue === 'syncs' && entry.id.startsWith('sync:')) return entry.id.slice('sync:'.length)
  if (entry.asset) return entry.asset.asset_tag ?? entry.asset.serial_number ?? undefined
  return undefined
}

function secondaryLine(entry: S8Entry): string | undefined {
  switch (entry.queue) {
    case 'overdue':
      return entry.first_due_at ? `Return by ${entry.first_due_at}` : undefined
    case 'retrieval':
      return entry.holder?.date_of_exit
        ? `Exit ${entry.holder.date_of_exit}`
        : entry.first_due_at
          ? `Since ${entry.first_due_at}`
          : undefined
    case 'wipe':
      return entry.first_due_at ? `Pending inspection since ${entry.first_due_at}` : undefined
    default:
      return entry.detail ?? undefined
  }
}

/** Map one API entry to the approved Row prop shape. Facts only; a measure the
 * source does not carry stays absent rather than interpolated. */
export function toS8Row(entry: S8Entry): Record<string, unknown> {
  const row: Record<string, unknown> = { id: entry.id }
  const a1 = holderLine(entry)
  if (a1 !== undefined) row.a1 = a1
  const a2 = secondaryLine(entry)
  if (a2 !== undefined) row.a2 = a2
  if (entry.asset) {
    const b1 = entry.asset.asset_tag ?? entry.asset.serial_number
    if (b1) row.b1 = b1
    if (entry.asset.model) row.b2 = entry.asset.model
    const identity = identityLine(entry.asset)
    if (identity !== undefined) row.identity = identity
  }
  if (entry.days_overdue !== null) {
    row.num = String(entry.days_overdue)
    row.unit = entry.days_overdue === 1 ? 'day' : 'days'
  }
  row.word = QUEUE_WORD[entry.queue]
  // Red only when a rule is broken or a deadline passed — every entry on this
  // screen is past its rule by construction (overdue, failed, orphan, pending).
  row.sev = entry.is_overdue && !entry.cleared ? 'red' : 'grey'
  if (entry.ladder_rung > 0) {
    row.ladder = Math.min(entry.ladder_rung, 3)
    row.ladderWord = entry.ladder_rung === 1 ? 'Reminded once' : `Reminded ${entry.ladder_rung} times`
    if (entry.last_chase_at) row.ladderSub = `Last chase on ${entry.last_chase_at.slice(0, 10)}`
  } else {
    row.ladder = null
  }
  if (entry.snooze_until) row.blockedWhy = `Snoozed until ${entry.snooze_until}`
  return row
}

/** The host-supplied freshness line: the read instant plus every honesty
 * marker the API carried — unsourced queues named, people-feed gate state. */
export function s8Freshness(payload: S8Payload): string {
  const parts = [`Read ${payload.read_at.slice(0, 16).replace('T', ' ')} UTC`]
  if (payload.people_feed_trusted === false) parts.push('people feed stale — leaver chases suppressed')
  if (payload.people_feed_trusted === null) parts.push('people feed status unknown')
  if (payload.unsourced.length > 0) parts.push(`not wired: ${payload.unsourced.join(', ')}`)
  return parts.join(' · ')
}

/** Legacy contract kept verbatim for the committed four-source drift guard
 * (web/src/screens/live/__tests__/s8-queue-codes.test.ts): the raw QueueRow the
 * /api/queues/due projection returns, and the code-to-queue map on the codes
 * M21 minted for the six designed queues. 0801-0806 are the policy-owned
 * exception types (M15's meanings, per the approved sheet) and are never queue
 * keys — a row carrying one stays out of the view until N53 assigns it. */
export type QueueRow = Readonly<{
  exception_row_id: string
  exception_type_code: number
  first_due_at: string
  is_overdue: boolean
  ladder_rung: number
  last_chase_at: string | null
  last_chased_actor: string | null
  snooze_until: string | null
  snooze_reason_code: number | null
  cleared: boolean
}>

export const S8_QUEUE_BY_CODE: Readonly<Record<number, S8Entry['queue']>> = {
  807: 'syncs',
  808: 'overdue',
  809: 'retrieval',
  810: 'seats',
  811: 'wipe',
  812: 'security',
}

export function partitionS8Rows(rows: readonly QueueRow[]): Record<string, unknown[]> {
  const grouped: Record<string, unknown[]> = { syncs: [], overdue: [], retrieval: [], seats: [], wipe: [], security: [] }
  for (const row of rows) {
    const queue = S8_QUEUE_BY_CODE[row.exception_type_code]
    if (queue) grouped[queue]!.push(row)
  }
  return grouped
}

export function partitionS8Entries(entries: readonly S8Entry[]): Record<string, unknown[]> {
  const grouped: Record<string, unknown[]> = { syncs: [], overdue: [], retrieval: [], seats: [], wipe: [], security: [] }
  for (const entry of entries) {
    grouped[entry.queue]!.push(toS8Row(entry))
  }
  return grouped
}

/** Each attempt owns cancellation. A retry/unmount aborts the previous request,
 * and late responses cannot publish state even if the transport ignores abort. */
export function startS8Read(publish: (state: S8ReadState) => void, onSessionExpired?: () => void): () => void {
  const controller = new AbortController()
  const empty = () => partitionS8Entries([])
  publish({ status: 'loading', queues: empty(), freshness: '' })
  void (async () => {
    try {
      const response = await fetch('/api/queues/s8', {
        headers: { accept: 'application/json' }, signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (response.status === 401) onSessionExpired?.()
      if (!response.ok) throw new Error('Queue read refused')
      const payload = parseS8Payload(await response.json())
      if (controller.signal.aborted) return
      const entries = QUEUE_IDS.flatMap((id) => payload.queues[id])
      publish({ status: 'ready', queues: partitionS8Entries(entries), freshness: s8Freshness(payload) })
    } catch {
      if (!controller.signal.aborted) publish({ status: 'error', queues: empty(), freshness: '' })
    }
  })()
  return () => controller.abort()
}

export function S8Live({ onSessionExpired }: S8LiveProps): React.ReactElement {
  const [read, setRead] = React.useState<S8ReadState>(() => ({ status: 'loading', queues: partitionS8Entries([]), freshness: '' }))
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => startS8Read(setRead, onSessionExpired), [attempt, onSessionExpired])
  return React.createElement(S8Generated, { ...read, onRetry: retry })
}

export default S8Live
