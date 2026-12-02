import * as React from 'react'
import RecordContent from './RecordContent'
import { action } from './workflow-content'
import { workflowJson, object, instant } from './workflow-api'
import { estateWhen } from './estate-read'
import ExitSeatProposals from './ExitSeatProposals'

type Cursor = { detected_at: string; event_id: string }
type Proposal = Cursor & { person_id: string; display_name: string; source: string | null; current_status: string;
  current_exit_date: string | null; source_exit_date: string | null; held_asset_count: number; recovery_movement_count: number;
  human_confirmation_required: boolean; executable: false; deadline: string | null; assigned_seat_count: number; open_seat_proposal_count: number; expired_seat_proposal_count: number; confirmed_seat_proposal_count: number }
type Availability = 'published' | 'unavailable'
type Page = { proposals: Proposal[]; next_cursor: Cursor | null; deadline_status: Availability; deadline_days: number | null; deadline_unavailable_reason: string | null;
  seat_proposal_status: Availability; seat_proposal_unavailable_reason: string | null }
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
const date = (value: unknown) => value === null || typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
export function parseExitProposals(payload: unknown): Page {
  const page = object(payload)
  // A published status carries no refusal; an unavailable one names its missing policy value and carries no deadline at all.
  const reasoned = (status: unknown, reason: unknown) => status === 'published' ? reason === null : status === 'unavailable' && typeof reason === 'string' && reason.trim().length > 0
  if (!Array.isArray(page.proposals) || !reasoned(page.deadline_status, page.deadline_unavailable_reason) || !reasoned(page.seat_proposal_status, page.seat_proposal_unavailable_reason)
    || (page.deadline_status === 'published' ? !count(page.deadline_days) || page.deadline_days === 0 : page.deadline_days !== null)) throw Error('Exit proposals could not be confirmed.')
  const ids = new Set<string>()
  for (const value of page.proposals) {
    const row = object(value)
    if (!uuid(row.event_id) || ids.has(row.event_id) || !instant(row.detected_at) || typeof row.person_id !== 'string' || !row.person_id.trim()
      || typeof row.display_name !== 'string' || typeof row.current_status !== 'string' || !(row.source === null || typeof row.source === 'string')
      || !date(row.current_exit_date) || !date(row.source_exit_date) || !count(row.held_asset_count) || !count(row.recovery_movement_count)
      || row.human_confirmation_required !== (row.source !== 'hrms') || row.executable !== false || !date(row.deadline) || (page.deadline_status === 'unavailable' && row.deadline !== null)
      || !count(row.assigned_seat_count) || !count(row.open_seat_proposal_count) || !count(row.expired_seat_proposal_count) || !count(row.confirmed_seat_proposal_count)) throw Error('Exit proposals could not be confirmed.')
    ids.add(row.event_id)
  }
  if (page.next_cursor !== null) {
    const cursor = object(page.next_cursor), last = page.proposals.at(-1)
    if (!last || !uuid(cursor.event_id) || !instant(cursor.detected_at) || cursor.event_id !== last.event_id || cursor.detected_at !== last.detected_at) throw Error('Exit proposal pagination could not be confirmed.')
  }
  return page as unknown as Page
}
const sourceLabel = (row: Proposal) => row.source === 'hrms' ? 'HR exit record' : row.source === 'absence' ? 'Absent from HR feed — confirmation needed' : 'Unproven exit source — review needed'

export default function ExitProposalsWorkspace({ csrfToken = '', canConfirm = false, onSessionExpired }: { csrfToken?: string; canConfirm?: boolean; onSessionExpired?: () => void }): React.ReactElement {
  // prd.md:403: the seat proposals of one signal and their human confirm live in their own screen; this one still executes nothing.
  const [seats, setSeats] = React.useState(false)
  const [state, setState] = React.useState<{ status: 'loading'|'ready'|'error'; message: string; page: Page|null; selected: Proposal|null; cursors: (Cursor|null)[]; index: number }>({ status: 'loading', message: '', page: null, selected: null, cursors: [null], index: 0 })
  const active = React.useRef<AbortController|null>(null)
  const read = async (index = 0, cursors: (Cursor|null)[] = [null]) => {
    active.current?.abort(); const c = new AbortController(); active.current = c
    setState({ status: 'loading', message: '', page: null, selected: null, cursors, index })
    const query = new URLSearchParams({ limit: '50' }), cursor = cursors[index]
    if (cursor) { query.set('after_detected_at', cursor.detected_at); query.set('after_event_id', cursor.event_id) }
    try {
      const page = parseExitProposals(await workflowJson(`/api/people/exit-proposals?${query}`, c.signal, onSessionExpired)); c.signal.throwIfAborted()
      setState({ status: 'ready', message: '', page, selected: null, cursors, index })
    } catch (error) { if (!c.signal.aborted) setState(s => ({ ...s, status: 'error', message: error instanceof Error ? error.message : 'Exit proposals did not load.' })) }
  }
  React.useEffect(() => { void read(); return () => active.current?.abort() }, [])
  const row = state.selected
  if (row && seats) return React.createElement(ExitSeatProposals, { eventId: row.event_id, employee: row.display_name || row.person_id, csrfToken, canConfirm, onSessionExpired,
    onClose: () => { setSeats(false); void read(state.index, state.cursors) } })
  return React.createElement(RecordContent, {
    view: row ? 'detail' : 'list', title: row ? 'HR exit proposal' : 'HR exit proposals',
    subtitle: 'Recorded HR signals and recovery progress. Absence from the feed does not establish an exit.',
    status: state.status, message: state.message, columns: ['Employee', 'Source', 'Current HR status', 'Assets held', 'Detected'],
    rows: (state.page?.proposals ?? []).map(p => ({ id: p.event_id, cells: [p.display_name || p.person_id, sourceLabel(p), p.current_status, String(p.held_asset_count), estateWhen(p.detected_at)] as const })),
    openText: 'Review exit proposal', emptyMessage: 'No open consumed exit proposals were returned on this page. This does not prove all source events have been processed.',
    facts: row ? [
      { label: 'Employee', value: row.display_name || row.person_id }, { label: 'Employee ID', value: row.person_id },
      { label: 'Source', value: sourceLabel(row) }, { label: 'Current HR status', value: row.current_status },
      { label: 'Current HR exit date', value: row.current_exit_date ?? 'Not recorded' }, { label: 'Source exit date', value: row.source_exit_date ?? 'Not recorded' },
      { label: 'Detected', value: estateWhen(row.detected_at) }, { label: 'Assets currently held', value: String(row.held_asset_count) },
      { label: 'Recorded recovery movements', value: String(row.recovery_movement_count) },
      { label: 'Follow-up', value: row.human_confirmation_required ? 'Confirm the employee status with HR. This proposal does not authorize custody or access changes.' : 'Review current holdings and recovery records. An HR exit record does not confirm physical return.' },
      { label: 'Recovery deadline', value: row.deadline ?? (state.page?.deadline_unavailable_reason ? `Unavailable. ${state.page.deadline_unavailable_reason}.` : 'Unavailable. No HR exit date is recorded for this signal, so no deadline is derived.') },
      { label: 'Software seats assigned', value: String(row.assigned_seat_count) },
      { label: 'Open seat reclaim proposals', value: state.page?.seat_proposal_unavailable_reason && !row.open_seat_proposal_count ? `None. ${state.page.seat_proposal_unavailable_reason}.` : `${row.open_seat_proposal_count}. A proposal reclaims nothing; no provider has been called.` },
      { label: 'Lapsed seat reclaim proposals', value: row.expired_seat_proposal_count ? `${row.expired_seat_proposal_count}. The proposal expired and the seat is still assigned. Nothing raises it again; review the seat with the Software group.` : '0' },
      { label: 'Confirmed seat reclaim proposals', value: row.confirmed_seat_proposal_count ? `${row.confirmed_seat_proposal_count}. An IT operator confirmed the reclaim; its record is under Review seat reclaim proposals.` : '0' },
      { label: 'Source event', value: row.event_id },
    ] : [{ label: 'Recovery deadline policy', value: state.page?.deadline_status === 'published' ? `HR exit date plus ${state.page.deadline_days} days, from the published policy.` : `Unavailable. ${state.page?.deadline_unavailable_reason ?? 'No due date or overdue status is inferred'}.` },
      { label: 'Seat reclaim proposals', value: state.page?.seat_proposal_status === 'published' ? 'Written for each assigned seat on a verified HR exit. Nothing is reclaimed by a proposal.' : `Unavailable. ${state.page?.seat_proposal_unavailable_reason ?? 'No proposal is written'}.` }],
    actions: row ? (row.open_seat_proposal_count + row.expired_seat_proposal_count + row.confirmed_seat_proposal_count > 0 ? [action('seat-proposals', 'Review seat reclaim proposals', true)] : []) : [action('reload', 'Refresh'), ...(state.index > 0 ? [action('previous', 'Previous page')] : []), ...(state.page?.next_cursor ? [action('next', 'Next page')] : [])],
    onOpenRecord: id => { const selected = state.page?.proposals.find(p => p.event_id === id); if (selected) setState(s => ({ ...s, selected })) },
    onAction: id => { if (state.status === 'loading') return; if (id === 'seat-proposals' && row) setSeats(true); else if (id === 'reload') void read(state.index, state.cursors); else if (id === 'previous' && state.index > 0) void read(state.index - 1, state.cursors); else if (id === 'next' && state.page?.next_cursor) void read(state.index + 1, [...state.cursors.slice(0, state.index + 1), state.page.next_cursor]) },
    onBack: row ? () => setState(s => ({ ...s, selected: null })) : undefined,
    onRefresh: () => { void read(state.index, state.cursors) },
  })
}
