import * as React from 'react'
import RecordContent from './RecordContent'
import DocumentPicker from './DocumentPicker'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import { checkBody, checkForm, costBlocker, costBody, costForm, deviceLabel, money, parseRepairDetail, parseRepairPage, parseWarrantyCheck, repairFacts, repairFailure, verdictLabel,
  type RepairDetail, type RepairPage } from './repair-content'

/** C67. Opened from Returns and disposal. IT reads repairs sent out, records a warranty check (the verdict is the server's reading of the
 * coverage clocks) and then a repair cost with stored evidence. The server re-decides role, verdict and gate on every call. */
type Props = { csrfToken: string; onBack: () => void; onSessionExpired?: () => void }
type State = { mode: 'list' | 'detail' | 'check' | 'picker' | 'cost'; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string;
  page: RepairPage | null; cursors: (string | null)[]; index: number; repair: RepairDetail | null; values: FormValues;
  evidence: { document_id: string; sha256: string; file_name: string } | null }

export default function RepairWorkspace({ csrfToken, onBack, onSessionExpired }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', page: null, cursors: [null], index: 0, repair: null, values: {}, evidence: null })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null), pending = React.useRef<{ path: string; body: string } | null>(null), busy = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: repairFailure(error) }) }
  const list = async (index = 0, cursors: (string | null)[] = [null]) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'list', page: null, repair: null, evidence: null, values: {}, index, cursors })
    const query = new URLSearchParams({ limit: '50' }); if (cursors[index]) query.set('before', cursors[index]!)
    try { const page = parseRepairPage(await workflowJson(`/api/repairs?${query}`, c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ page, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const read = async (id: string, c: AbortController) => parseRepairDetail(await workflowJson(`/api/repairs/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
  const open = async (id: string) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'detail', repair: null, evidence: null, values: {} })
    try { const repair = await read(id, c); c.signal.throwIfAborted(); update({ repair, status: 'ready' }) } catch (error) { fail(error, c) }
  }
  // The immutable body is kept for a same-attempt retry until the server gives a definite answer.
  const write = async () => {
    if (busy.current) return
    const s = current.current, repair = s.repair
    if (!repair || (s.mode !== 'check' && s.mode !== 'cost')) return
    try {
      if (!pending.current) pending.current = s.mode === 'check' ? { path: '/api/warranty-checks', body: checkBody(repair, s.values, crypto.randomUUID()) }
        : { path: `/api/repairs/${encodeURIComponent(repair.repair_event_id)}/costs`, body: costBody(repair, s.values, s.evidence?.document_id ?? '', crypto.randomUUID()) }
    } catch (error) { update({ status: 'error', message: repairFailure(error) }); return }
    busy.current = true; const c = begin('saving'), attempt = pending.current
    try {
      const saved = await workflowJson(attempt.path, c.signal, onSessionExpired, { csrfToken, body: attempt.body })
      const check = s.mode === 'check' ? parseWarrantyCheck(saved) : null
      const next = check ? await read(repair.repair_event_id, c) : parseRepairDetail(saved, repair.repair_event_id)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'detail', repair: next, evidence: null, values: {}, status: 'success', message: check
        ? `Warranty check recorded: ${verdictLabel(check.verdict_code, !!check.override_reason)}. No payment was approved or made.`
        : 'Repair cost recorded in this asset\'s service history with its evidence. No payment was approved or made.' })
    } catch (error) { if (error instanceof WorkflowError && [400, 401, 403, 404, 409, 422].includes(error.status)) pending.current = null; fail(error, c) }
    finally { busy.current = false }
  }
  React.useEffect(() => { void list(); return () => active.current?.abort() }, [])

  const s = state, locked = !!pending.current || s.status === 'saving', blocker = s.repair ? costBlocker(s.repair) : null
  if (s.mode === 'picker' && s.repair) return React.createElement(DocumentPicker, {
    scope: { entityType: 10, entityId: s.repair.asset_id, label: `Asset ${deviceLabel(s.repair)}` }, types: [10, 60], csrfToken, onSessionExpired,
    onBack: () => update({ mode: 'detail', status: 'ready', message: '' }),
    onChoose: document => { if (document.blob) update({ mode: 'cost', status: 'ready', message: '', values: {}, evidence: { document_id: document.document_id, sha256: document.blob.sha256, file_name: document.blob.file_name } }) },
  })
  const form = s.mode === 'check' || s.mode === 'cost'
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : form ? 'form' : 'detail',
    title: s.mode === 'check' ? 'Record warranty check' : s.mode === 'cost' ? 'Record repair cost' : s.mode === 'detail' ? 'Repair' : 'Repairs and warranty',
    subtitle: 'Devices sent for repair. A repair cost is recorded only after a warranty check for that repair. Nothing here approves or makes a payment.',
    status: s.status, message: s.mode === 'detail' && s.status === 'ready' && blocker ? blocker : s.message,
    columns: ['Device', 'Sent for repair', 'Vendor', 'Warranty check', 'Cost recorded'], openText: 'Open repair',
    emptyMessage: 'No device has been sent for repair on this page of results. A repair appears here after the inspection-to-repair custody operation.',
    rows: (s.page?.repairs ?? []).map(row => ({ id: row.repair_event_id, cells: [deviceLabel(row), estateWhen(row.event_at), row.vendor_name ?? 'Not recorded',
      verdictLabel(row.latest_verdict_code, row.latest_overridden), row.cost_count ? `${money(row.cost_total_paise)} in ${row.cost_count}` : 'None'] as const })),
    facts: s.mode === 'cost' && s.repair && s.evidence ? [{ label: 'Device', value: deviceLabel(s.repair) }, { label: 'Evidence document', value: s.evidence.document_id },
      { label: 'Evidence file', value: s.evidence.file_name }, { label: 'Evidence SHA-256', value: s.evidence.sha256 }]
      : (s.mode === 'detail' || s.mode === 'check') && s.repair ? repairFacts(s.repair) : [],
    sections: s.mode === 'check' && s.repair ? checkForm(s.values, s.repair.derived_verdict_code, locked) : s.mode === 'cost' && s.repair ? costForm(s.values, s.repair.vendor_name, locked) : [],
    actions: pending.current ? [action('retry', 'Retry the same attempt', true)]
      : s.mode === 'check' ? [action('save', 'Record warranty check', true)]
      : s.mode === 'cost' ? [action('save', 'Record repair cost', true)]
      : s.mode === 'detail' ? [...(s.repair ? [action('check', 'Record warranty check', !!blocker), action('evidence', 'Choose cost evidence', !blocker, !!blocker)] : []), action('reload', 'Reload repair')]
      : [action('reload', 'Refresh'), ...(s.index > 0 ? [action('previous', 'Previous page')] : []), ...(s.page?.next_before ? [action('next', 'Next page')] : [])],
    onOpenRecord: id => { void open(id) },
    onAction: id => {
      if (busy.current || s.status === 'loading') return
      if (id === 'save' || id === 'retry') void write()
      else if (pending.current) return
      else if (id === 'check' && s.repair) update({ mode: 'check', values: {}, status: 'ready', message: '' })
      else if (id === 'evidence' && s.repair && !blocker) update({ mode: 'picker', message: '' })
      else if (id === 'reload') { if (s.mode === 'detail' && s.repair) void open(s.repair.repair_event_id); else void list(s.index, s.cursors) }
      else if (id === 'previous' && s.index > 0) void list(s.index - 1, s.cursors)
      else if (id === 'next' && s.page?.next_before) void list(s.index + 1, [...s.cursors.slice(0, s.index + 1), s.page.next_before])
    },
    onFieldChange: locked ? undefined : (id, value) => { if (!busy.current && !pending.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: form ? () => { void write() } : undefined,
    onBack: locked ? undefined : s.mode === 'list' ? onBack : () => { if (form && s.repair) update({ mode: 'detail', evidence: null, values: {}, status: 'ready', message: '' }); else void list(s.index, s.cursors) },
    onRefresh: s.mode === 'list' ? () => { void list(s.index, s.cursors) } : undefined,
  })
}
