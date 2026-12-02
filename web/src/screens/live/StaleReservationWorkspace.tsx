import * as React from 'react'
import RecordContent from './RecordContent'
import { action } from './workflow-content'
import { workflowJson, object, uuid, instant, calendarDate, failureText } from './workflow-api'
import { estateWhen } from './estate-read'

// C55 read only: recorded facts about a unit still Reserved. No age, deadline or release is shown or offered.
type Stale = { reservation_id: string; request_id: string; request_ref: string | null; request_state_code: number; asset_id: string; serial_number: string | null;
  asset_tag: string | null; model: string | null; location_name: string | null; beneficiary_provisional_id: string; beneficiary_name: string; start_date: string;
  reserved_at: string; reserve_movement_current: boolean; request_closed: boolean; start_date_passed_unreconciled: boolean }
type Page = { as_of_date: string; truncated: boolean; reservations: Stale[] }
const optional = (value: unknown) => value === null || typeof value === 'string'
export function parseStaleReservations(payload: unknown): Page {
  const page = object(payload), ids = new Set<string>()
  if (!calendarDate(page.as_of_date) || typeof page.truncated !== 'boolean' || !Array.isArray(page.reservations)) throw Error('Stale reservations could not be confirmed.')
  for (const value of page.reservations) {
    const row = object(value)
    if (![row.reservation_id, row.request_id, row.asset_id, row.beneficiary_provisional_id].every(uuid) || ids.has(row.reservation_id as string)
      || ![row.request_ref, row.serial_number, row.asset_tag, row.model, row.location_name].every(optional)
      || !Number.isInteger(row.request_state_code) || typeof row.beneficiary_name !== 'string' || !row.beneficiary_name.trim() || !calendarDate(row.start_date) || !instant(row.reserved_at)
      || typeof row.reserve_movement_current !== 'boolean' || typeof row.request_closed !== 'boolean' || typeof row.start_date_passed_unreconciled !== 'boolean'
      // The server lists a row only for one of two recorded facts, and each flag must agree with the facts beside it.
      || (!row.request_closed && !row.start_date_passed_unreconciled) || row.request_closed !== [280, 285, 290].includes(row.request_state_code as number)
      || (row.start_date_passed_unreconciled && !(row.start_date < page.as_of_date))) throw Error('Stale reservations could not be confirmed.')
    ids.add(row.reservation_id as string)
  }
  return page as unknown as Page
}
const code = (value: number) => String(value).padStart(4, '0')
export const staleReason = (row: Stale): string => [
  ...(row.request_closed ? [`Request closed at ${code(row.request_state_code)}`] : []),
  ...(row.start_date_passed_unreconciled ? ['Start date passed, joiner not reconciled to HR'] : [])].join('; ')

export default function StaleReservationWorkspace({ onSessionExpired }: { onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<{ status: 'loading' | 'ready' | 'error'; message: string; page: Page | null; selected: Stale | null }>({ status: 'loading', message: '', page: null, selected: null })
  const active = React.useRef<AbortController | null>(null)
  const read = async () => {
    active.current?.abort(); const c = new AbortController(); active.current = c
    setState({ status: 'loading', message: '', page: null, selected: null })
    try {
      const page = parseStaleReservations(await workflowJson('/api/joiner-reservations/stale', c.signal, onSessionExpired)); c.signal.throwIfAborted()
      setState({ status: 'ready', message: page.truncated ? 'More stale reservations exist than this page shows. The oldest are listed first.' : '', page, selected: null })
    } catch (error) { if (!c.signal.aborted) setState(s => ({ ...s, status: 'error', message: failureText(error) })) }
  }
  React.useEffect(() => { void read(); return () => active.current?.abort() }, [])
  const row = state.selected
  return React.createElement(RecordContent, {
    view: row ? 'detail' : 'list', title: row ? 'Stale joiner reservation' : 'Stale joiner reservations',
    subtitle: 'Units still Reserved whose request closed, or whose joiner start date passed without HR reconciliation. This read releases nothing.',
    status: state.status, message: state.message, columns: ['Unit', 'Joiner', 'Start date', 'Recorded fact', 'Reserved'],
    rows: (state.page?.reservations ?? []).map(r => ({ id: r.reservation_id, cells: [r.asset_tag ?? r.serial_number ?? r.asset_id, r.beneficiary_name, r.start_date, staleReason(r), estateWhen(r.reserved_at)] as const })),
    openText: 'Open stale reservation', emptyMessage: 'No stale reservation was returned. A Reserved unit with an open request and a future or reconciled joiner is not listed.',
    facts: row ? [
      { label: 'Recorded fact', value: staleReason(row) }, { label: 'Request', value: row.request_ref ?? row.request_id },
      { label: 'Request state', value: code(row.request_state_code) }, { label: 'Provisional joiner', value: row.beneficiary_name },
      { label: 'Provisional joiner ID', value: row.beneficiary_provisional_id }, { label: 'Joiner start date', value: row.start_date },
      { label: 'Asset', value: row.asset_id }, { label: 'Asset tag', value: row.asset_tag ?? 'Not recorded' }, { label: 'Registered serial', value: row.serial_number ?? 'Not recorded' },
      { label: 'Model', value: row.model ?? 'Not recorded' }, { label: 'Recorded location', value: row.location_name ?? 'Not recorded' },
      { label: 'Reserved', value: estateWhen(row.reserved_at) }, { label: 'Reservation', value: row.reservation_id },
      { label: 'Custody since reservation', value: row.reserve_movement_current ? 'The reservation is the latest recorded movement.' : 'A later movement is recorded on this unit while it stayed Reserved.' },
      { label: 'Release', value: 'Unavailable. No release or no-show policy is decided, so this unit stays Reserved and out of free stock.' },
    ] : [{ label: 'Compared against', value: state.page ? `India calendar date ${state.page.as_of_date}` : 'Not loaded' },
      { label: 'Release', value: 'Unavailable. No release or no-show policy is decided; nothing here changes custody.' }],
    actions: row ? [] : [action('reload', 'Refresh')],
    onOpenRecord: id => { const selected = state.page?.reservations.find(r => r.reservation_id === id); if (selected) setState(s => ({ ...s, selected })) },
    onAction: id => { if (id === 'reload' && state.status !== 'loading') void read() },
    onBack: row ? () => setState(s => ({ ...s, selected: null })) : undefined,
    onRefresh: () => { void read() },
  })
}
