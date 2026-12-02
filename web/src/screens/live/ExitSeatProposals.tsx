import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError, object, instant, uuid, failureText } from './workflow-api'
import { estateWhen } from './estate-read'

/** prd.md:403: a leaver signal only proposes a seat reclaim. This is the human confirm: IT role 10 confirms one open proposal, which runs the
 * Software portal's own reclaim for that seat. Nothing here calls a provider; the server re-decides every fact on the write. */
export type SeatProposal = { proposal_event_id: string; leaver_signal_id: string; product_id: string; product_name: string | null; admin_api_capability: string | null;
  person_id: string; vendor_seat_external_id: string; proposed_at: string; proposal_expires_at: string; lapsed: boolean; signal_open: boolean; reversed: boolean;
  seat_assigned: boolean; confirmation_event_id: string | null; confirmed_at: string | null; confirmation_reversed: boolean; confirmable: boolean }
export type ConfirmReceipt = SeatProposal & { idempotency_key: string; audit_event_id: string; reclaim_audit_event_id: string; reclaim_state_code: number | null;
  outstanding_steps: string[]; seat_remaining: boolean; provider_operation_id: string | null; provider_state_code: number | null }
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const optional = (value: unknown) => value === null || text(value)
const code = (value: unknown) => value === null || typeof value === 'number' && Number.isSafeInteger(value) && value > 0
function proposal(value: unknown): SeatProposal {
  const row = object(value), flags = [row.lapsed, row.signal_open, row.reversed, row.seat_assigned, row.confirmation_reversed, row.confirmable]
  const confirmed = row.confirmation_event_id !== null
  if (!uuid(row.proposal_event_id) || !uuid(row.leaver_signal_id) || !text(row.product_id) || !optional(row.product_name) || !optional(row.admin_api_capability) || !text(row.person_id)
    || !text(row.vendor_seat_external_id) || !instant(row.proposed_at) || !instant(row.proposal_expires_at) || flags.some(flag => typeof flag !== 'boolean')
    || !(row.confirmation_event_id === null || uuid(row.confirmation_event_id)) || confirmed !== (row.confirmed_at !== null) || confirmed && !instant(row.confirmed_at) || row.confirmation_reversed && !confirmed
    // confirmable is the server's verdict, but it can never contradict the facts beside it.
    || row.confirmable !== (!row.lapsed && row.signal_open && !row.reversed && row.seat_assigned && !confirmed)) throw Error('Seat reclaim proposals could not be confirmed.')
  return row as unknown as SeatProposal
}
export function parseSeatProposals(payload: unknown, eventId: string): SeatProposal[] {
  const page = object(payload), ids = new Set<string>()
  if (page.event_id !== eventId || !Array.isArray(page.seat_proposals)) throw Error('Seat reclaim proposals could not be confirmed.')
  return page.seat_proposals.map(value => { const row = proposal(value)
    if (row.leaver_signal_id !== eventId || ids.has(row.proposal_event_id)) throw Error('Seat reclaim proposals could not be confirmed.')
    ids.add(row.proposal_event_id); return row })
}
export function parseConfirmReceipt(payload: unknown, proposalId: string, key: string): ConfirmReceipt {
  const row = object(payload), base = proposal(payload)
  if (base.proposal_event_id !== proposalId || row.idempotency_key !== key || base.confirmation_event_id === null || !uuid(row.audit_event_id) || !uuid(row.reclaim_audit_event_id)
    || !code(row.reclaim_state_code) || !Array.isArray(row.outstanding_steps) || row.outstanding_steps.some(step => !text(step)) || typeof row.seat_remaining !== 'boolean'
    || !(row.provider_operation_id === null || uuid(row.provider_operation_id)) || !code(row.provider_state_code)
    || (row.provider_operation_id === null) !== (row.provider_state_code === null)) throw Error('The confirmation response could not be confirmed. Retry the same attempt or reload.')
  return row as unknown as ConfirmReceipt
}
export function confirmBody(values: FormValues, key: string): string {
  const evidence = String(values.evidence_ref ?? '').trim()
  if (!uuid(key)) throw Error('Reload before trying again.')
  if (!evidence || evidence.length > 2000) throw Error('Enter the evidence for this reclaim, in 2000 characters or fewer.')
  return JSON.stringify({ idempotency_key: key, evidence_ref: evidence })
}
const path = (row: SeatProposal) => row.admin_api_capability === null ? 'Product record unavailable'
  : row.admin_api_capability === 'none' ? 'No admin API: the confirm records the manual reclaim you evidence here.'
  : row.admin_api_capability === 'google_workspace' ? 'Google Workspace: reclaim is refused until the completion rule is decided by its owner.'
  : row.admin_api_capability === 'unprobed' ? 'Unprobed: reclaim is refused until the deprovisioning probe is recorded.'
  : `${row.admin_api_capability}: the confirm queues one durable provider reclaim. No provider is called from this screen.`
export const proposalStatus = (row: SeatProposal) => row.confirmation_reversed ? 'Confirmation reversed: cannot be confirmed again' : row.confirmed_at ? `Confirmed ${estateWhen(row.confirmed_at)}` : row.reversed ? 'Reversed' : !row.signal_open ? 'Closed: the exit proposal is no longer open'
  : row.lapsed ? 'Lapsed: cannot be confirmed' : !row.seat_assigned ? 'Seat no longer assigned' : 'Open: awaiting confirmation'
export function proposalFacts(row: SeatProposal, receipt: ConfirmReceipt | null): { label: string; value: string }[] {
  return [{ label: 'Product', value: row.product_name ?? row.product_id }, { label: 'Employee ID', value: row.person_id }, { label: 'Vendor seat', value: row.vendor_seat_external_id },
    { label: 'Status', value: proposalStatus(row) }, { label: 'Proposed', value: estateWhen(row.proposed_at) }, { label: 'Proposal expires', value: estateWhen(row.proposal_expires_at) },
    { label: 'Reclaim path', value: path(row) }, { label: 'Proposal', value: row.proposal_event_id },
    ...(receipt ? [{ label: 'Reclaim state', value: receipt.reclaim_state_code === null ? 'Not reported' : String(receipt.reclaim_state_code).padStart(4, '0') },
      { label: 'Seat still recorded', value: receipt.seat_remaining ? 'Yes. The seat stays until the provider reclaim verifies.' : 'No. The seat returned to the pool.' },
      { label: 'Provider operation', value: receipt.provider_operation_id ? `${receipt.provider_operation_id} · state ${receipt.provider_state_code}` : 'None. No provider operation was queued.' },
      { label: 'Outstanding steps', value: receipt.outstanding_steps.length ? receipt.outstanding_steps.join(', ') : 'None' }, { label: 'Audit record', value: receipt.audit_event_id }] : [])]
}
export const confirmForm = (values: FormValues, locked: boolean): ContentSection[] => [{ id: 'confirm-seat-reclaim', title: 'Confirm seat reclaim',
  description: 'Confirming runs the Software reclaim for this seat under your name. The HR exit signal alone never reclaims a seat.',
  fields: [field(values, 'evidence_ref', 'Evidence reference', 'textarea', { required: true, readOnly: locked, help: 'What shows this seat should be reclaimed, such as the HR exit confirmation or the vendor console record. Do not include passwords.' })] }]
const REFUSALS: Record<string, string> = {
  ExitSeatConfirmAccessRefused: 'Only current IT operators can confirm a seat reclaim. Nothing was recorded.',
  ExitSeatProposalNotFound: 'This proposal was not found. Reload the list.', ExitProposalNotFound: 'This HR exit signal was not found. Reload the list.',
  ExitSeatProposalLapsed: 'The proposal expired and cannot be confirmed. Nothing raises it again; review the seat with the Software group.',
  ExitSeatProposalClosed: 'The exit proposal is no longer open, so this seat proposal cannot be confirmed. Nothing was reclaimed.',
  ExitSeatProposalAlreadyConfirmed: 'This proposal was already confirmed. Reload to see its record.', ExitSeatProposalReversed: 'This proposal was reversed and cannot be confirmed.',
  ExitSeatConfirmationReversed: 'This proposal was confirmed and the confirmation was reversed. It cannot be confirmed again; reclaim the seat in Software.',
  ExitSeatNotAssigned: 'The seat is no longer assigned to this person. Nothing was reclaimed.',
  ExitSeatConfirmIdempotencyConflict: 'This attempt conflicts with an earlier one. Reload before trying again.', SoftwareIdempotencyConflict: 'This attempt conflicts with an earlier one. Reload before trying again.',
  InvalidExitSeatConfirmInput: 'Enter the evidence for this reclaim, in 2000 characters or fewer.',
  PROVIDER_DISPATCH_DISABLED: 'Provider dispatch is disabled. No reclaim was queued, the proposal stays unconfirmed and the seat is unchanged.',
  GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED: 'A Google reclaim cannot be recorded complete yet: its completion rule awaits an owner decision. Nothing was queued and the proposal stays unconfirmed.',
  MAPPING_REQUIRED: 'No provider mapping is published for this person and product. Publish it in Software, then confirm again. Nothing was queued.',
  MAPPING_IDENTITY_NOT_THE_RECORDED_SEAT: 'The published provider mapping does not name this recorded seat. Nothing was queued.',
  RECLAIM_OBLIGATION_EXISTS: 'A provider reclaim is already outstanding for this seat. Nothing was queued.',
  ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE: 'An Adobe reclaim cannot be verified yet. Nothing was queued.',
  ActiveHolderRefusedError: 'HR now reports this person active. Nothing was reclaimed.', StaleFeedRefusedError: 'The HR feed is not healthy enough to reclaim a seat. Nothing was reclaimed.',
  SoftwareSnapshotAgeUnavailableError: 'The people-feed maximum snapshot age is not published, so no reclaim runs. Nothing was reclaimed.',
  AbsentVendorAdapterError: 'Deprovisioning for this product is unprobed. Nothing was reclaimed.', SoftwarePeopleFeedRefusedError: 'The HR feed is not fresh enough to authorize this action. Nothing was recorded.',
}
export const seatFailure = (error: unknown): string => error instanceof WorkflowError ? REFUSALS[error.code] ?? error.message : error instanceof Error ? error.message : failureText(error)

type Props = { eventId: string; employee: string; csrfToken: string; canConfirm: boolean; onSessionExpired?: () => void; onClose: () => void }
type State = { mode: 'list' | 'detail' | 'form'; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string; rows: SeatProposal[]; selected: SeatProposal | null; receipt: ConfirmReceipt | null; values: FormValues }
export default function ExitSeatProposals({ eventId, employee, csrfToken, canConfirm, onSessionExpired, onClose }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], selected: null, receipt: null, values: {} })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null), pending = React.useRef<{ proposal: string; key: string; body: string } | null>(null), busy = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const list = async (keep?: string) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: keep ? 'detail' : 'list', rows: [], selected: null, receipt: null, values: {} })
    try {
      const rows = parseSeatProposals(await workflowJson(`/api/people/exit-proposals/${encodeURIComponent(eventId)}/seat-proposals`, c.signal, onSessionExpired), eventId); c.signal.throwIfAborted()
      const selected = keep ? rows.find(row => row.proposal_event_id === keep) ?? null : null
      update({ rows, selected, mode: selected ? 'detail' : 'list', status: 'ready' })
    } catch (error) { if (!c.signal.aborted) update({ status: 'error', message: seatFailure(error) }) }
  }
  // The immutable body is kept for a same-attempt retry until the server gives a definite answer.
  const write = async () => {
    const s = current.current
    if (busy.current || !s.selected || !canConfirm) return
    try { if (!pending.current) { const key = crypto.randomUUID(); pending.current = { proposal: s.selected.proposal_event_id, key, body: confirmBody(s.values, key) } } }
    catch (error) { update({ status: 'error', message: seatFailure(error) }); return }
    busy.current = true; const c = begin('saving'), attempt = pending.current
    try {
      const receipt = parseConfirmReceipt(await workflowJson(`/api/people/exit-seat-proposals/${encodeURIComponent(attempt.proposal)}/confirm`, c.signal, onSessionExpired, { csrfToken, body: attempt.body }), attempt.proposal, attempt.key)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'detail', selected: receipt, receipt, values: {}, status: 'success', rows: current.current.rows.map(row => row.proposal_event_id === receipt.proposal_event_id ? receipt : row),
        message: receipt.provider_operation_id ? 'Confirmed. One provider reclaim was queued; the seat stays recorded until it verifies. No provider was called from this screen.'
          : 'Confirmed. The manual reclaim was recorded and the seat returned to the pool.' })
    } catch (error) { if (error instanceof WorkflowError && [400, 401, 403, 404, 409, 422].includes(error.status)) pending.current = null; if (!c.signal.aborted) update({ status: 'error', message: seatFailure(error) }) }
    finally { busy.current = false }
  }
  React.useEffect(() => { void list(); return () => active.current?.abort() }, [eventId])
  const s = state, row = s.selected, locked = !!pending.current || s.status === 'saving'
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode, title: s.mode === 'form' ? 'Confirm seat reclaim' : row ? 'Seat reclaim proposal' : 'Seat reclaim proposals',
    subtitle: `${employee}. A proposal reclaims nothing until an IT operator confirms it; a lapsed proposal cannot be confirmed.`,
    status: s.status, message: s.message, columns: ['Product', 'Vendor seat', 'Status', 'Proposed', 'Expires'], openText: 'Open seat reclaim proposal',
    emptyMessage: 'No seat reclaim proposal was written for this HR exit signal.',
    rows: s.rows.map(item => ({ id: item.proposal_event_id, cells: [item.product_name ?? item.product_id, item.vendor_seat_external_id, proposalStatus(item), estateWhen(item.proposed_at), estateWhen(item.proposal_expires_at)] as const })),
    facts: row ? proposalFacts(row, s.mode === 'detail' ? s.receipt : null) : [], sections: s.mode === 'form' ? confirmForm(s.values, locked) : [],
    actions: pending.current ? [action('retry', 'Retry the same attempt', true)]
      : s.mode === 'form' ? [action('save', 'Confirm seat reclaim', true)]
      : s.mode === 'detail' && row ? [...(canConfirm && row.confirmable ? [action('confirm', 'Confirm this seat reclaim', true)] : []), action('reload', 'Reload proposal')]
      : [action('reload', 'Refresh')],
    onOpenRecord: id => { const selected = s.rows.find(item => item.proposal_event_id === id); if (selected && !busy.current && !pending.current) update({ mode: 'detail', selected, receipt: null, status: 'ready', message: '' }) },
    onAction: id => {
      if (busy.current || s.status === 'loading') return
      if (id === 'save' || id === 'retry') void write()
      else if (pending.current) return
      else if (id === 'confirm' && row?.confirmable && canConfirm) update({ mode: 'form', values: {}, status: 'ready', message: '' })
      else if (id === 'reload') void list(s.mode === 'detail' ? row?.proposal_event_id : undefined)
    },
    onFieldChange: locked ? undefined : (id, value) => { if (!busy.current && !pending.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'form' ? () => { void write() } : undefined,
    onBack: locked ? undefined : () => { if (s.mode === 'form') update({ mode: 'detail', values: {}, status: 'ready', message: '' }); else if (s.mode === 'detail') void list(); else { active.current?.abort(); onClose() } },
    onRefresh: s.mode === 'list' ? () => { void list() } : undefined,
  })
}
