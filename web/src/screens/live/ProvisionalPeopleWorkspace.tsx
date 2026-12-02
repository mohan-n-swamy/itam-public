// R24/R26 S28 confirm queue. IT (role 10) sees every pending row; a named
// hiring manager sees only rows naming them (server-scoped, r24-contract.md
// section 2) -- no client-side role gating narrows that further.
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { UNRECONCILED_COMPANY_EMAIL } from './request-read'
import {
  confirmBody, confirmForm, parseProvisionalQueue, parseReconciliationReceipt, provisionalFailure,
  type ProvisionalQueueRow, type ReconciliationReceipt,
} from './provisional-people-content'

type Mode = 'list' | 'confirm' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: ProvisionalQueueRow[]; record: ProvisionalQueueRow | null; values: FormValues; receipt: ReconciliationReceipt | null }
type Attempt = { key: string; body: string; provisionalId: string }
const when = (value: string) => new Date(value).toLocaleString()
const shown = (value: string | null | undefined) => value || 'Not recorded'
const factsFor = (p: ProvisionalQueueRow) => [
  { label: 'Full name', value: p.full_name }, { label: 'Start date', value: p.start_date },
  { label: 'Role', value: shown(p.role_text) }, { label: 'Level', value: shown(p.level_text) },
  { label: 'Location', value: shown(p.location_text) },
  { label: 'Hiring manager', value: p.hiring_manager_person_id },
  { label: 'Raised by', value: p.created_by_person_id },
  { label: 'Beneficiary contact', value: UNRECONCILED_COMPANY_EMAIL },
]

export default function ProvisionalPeopleWorkspace({ csrfToken, onSessionExpired, onBack }: {
  csrfToken: string; onSessionExpired?: () => void; onBack?: () => void
}): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], record: null, values: {}, receipt: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: provisionalFailure(error) }) }

  const readList = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', record: null, receipt: null, values: {} })
    try { const rows = parseProvisionalQueue(await workflowJson('/api/provisional-people/queue', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ rows, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const openConfirm = (row: ProvisionalQueueRow) => {
    if (saving.current || pending.current) return
    active.current?.abort()
    update({ mode: 'confirm', record: row, receipt: null, values: {}, status: 'ready', message: '' })
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseReconciliationReceipt(
        await workflowJson(`/api/provisional-people/${encodeURIComponent(attempt.provisionalId)}/confirm`, c.signal, onSessionExpired, { csrfToken, body: attempt.body }),
        attempt.provisionalId)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed confirmation.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) pending.current = null
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || !s.record) return
    if (pending.current) { void write(pending.current); return }
    try {
      const key = crypto.randomUUID()
      const body = confirmBody(s.values, key)
      void write({ key, body, provisionalId: s.record.provisional_id })
    } catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the confirmation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload') { void readList(); return }
    if (id === 'retry-read') { void readList(); return }
  }
  const s = state; const record = s.record
  const actions: ContentAction[] = pending.current ? [action('retry-write', 'Retry the same attempt', true)]
    : s.mode === 'receipt' ? [action('reload', 'Reload the queue', true)]
    : s.mode === 'confirm' ? [action('submit', 'Confirm HR match', true)]
    : []
  if (s.status === 'error' && !pending.current && s.mode === 'list') actions.push(action('retry-read', 'Retry read'))
  const sections: ContentSection[] = s.mode === 'confirm' ? confirmForm(s.values) : []
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Provisional ID', value: receipt.provisional_id }, { label: 'Reconciled person', value: receipt.reconciled_person_id },
    { label: 'Confirmed by', value: receipt.confirmed_by_person_id }, { label: 'Confirmed at', value: when(receipt.confirmed_at) },
    { label: 'hrms employee id', value: receipt.confirmed_hrms_employee_id },
    { label: 'Audit event ID', value: receipt.audit_event_id },
    { label: 'Replayed', value: receipt.replayed ? 'Yes — this repeats an earlier confirmation' : 'No — first confirmation' },
  ] : record && s.mode === 'confirm' ? factsFor(record) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'confirm' ? 'form' : 'detail',
    title: s.mode === 'confirm' ? 'Confirm the HR match' : s.mode === 'receipt' ? 'Saved confirmation' : 'Provisional joiners',
    subtitle: s.mode === 'list' ? `Joiners raised on-behalf, not yet reconciled to an HR record. ${UNRECONCILED_COMPANY_EMAIL}.` : '',
    status: s.status, message: s.message, columns: ['Name', 'Start date', 'Role', 'Hiring manager', 'Raised by'], openText: 'Confirm HR match',
    emptyMessage: 'No provisional joiners are visible to your account.',
    rows: s.rows.map(row => ({ id: row.provisional_id, cells: [row.full_name, row.start_date, shown(row.role_text), row.hiring_manager_person_id, row.created_by_person_id] as const })),
    facts, sections, actions,
    onOpenRecord: id => { const row = current.current.rows.find(r => r.provisional_id === id); if (row) openConfirm(row) },
    onAction,
    onFieldChange: pending.current ? undefined : (id, value) => {
      if (!saving.current && !pending.current) update({ values: { ...current.current.values, [id]: value }, message: '' })
    },
    onSubmit: s.mode === 'confirm' ? submit : undefined,
    onBack: pending.current || saving.current ? undefined
      : s.mode === 'confirm' || s.mode === 'receipt' ? () => { void readList() }
      : onBack,
    onRefresh: s.mode === 'list' ? () => { void readList() } : undefined,
  })
}
