import * as React from 'react'
import RecordContent from './RecordContent'
import DocumentPicker from './DocumentPicker'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import type { LoanEntry } from './custody-content'
import { canOfferLoaner, captureBody, captureForm, deviceLabel, faultFailure, linkBody, linkForm, parseFaultAssets, parseFaultPage, parseFaultReport, reportFacts,
  type FaultAsset, type FaultPage, type FaultReport } from './fault-content'

/** C58. 'report-a-fault' is every employee's own reports and capture; 'fault-reports' is the operator read of all reports
 * plus, for IT role 10 only (canLink — the one role that may upload the evidence), linking an evidenced ticket that
 * already exists elsewhere. The server re-decides scope on every call. */
export type FaultDestination = 'report-a-fault' | 'fault-reports'
// onIssueLoaner (operators who may run custody commands): opens the existing loan_issue command bound to this report. Nothing is issued here.
type Props = { destination: FaultDestination; csrfToken: string; canLink?: boolean; onSessionExpired?: () => void; onIssueLoaner?: (entry: LoanEntry) => void }
type State = { mode: 'list' | 'detail' | 'capture' | 'picker' | 'link'; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string;
  page: FaultPage | null; cursors: (string | null)[]; index: number; report: FaultReport | null; assets: FaultAsset[]; values: FormValues;
  evidence: { document_id: string; sha256: string; file_name: string } | null }

export default function FaultWorkspace({ destination, csrfToken, canLink = false, onSessionExpired, onIssueLoaner }: Props): React.ReactElement {
  const employee = destination === 'report-a-fault'
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', page: null, cursors: [null], index: 0, report: null, assets: [], values: {}, evidence: null })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null), pending = React.useRef<{ path: string; body: string } | null>(null), busy = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: faultFailure(error) }) }
  const list = async (index = 0, cursors: (string | null)[] = [null]) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'list', page: null, report: null, evidence: null, values: {}, index, cursors })
    const query = new URLSearchParams({ limit: '50', ...(employee ? { own: 'true' } : {}) }); if (cursors[index]) query.set('before', cursors[index]!)
    try { const page = parseFaultPage(await workflowJson(`/api/faults?${query}`, c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ page, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const open = async (id: string) => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'detail', report: null, evidence: null, values: {} })
    try { const report = parseFaultReport(await workflowJson(`/api/faults/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id); c.signal.throwIfAborted(); update({ report, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const startCapture = async () => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'capture', assets: [], values: {} })
    try {
      const assets = parseFaultAssets(await workflowJson('/api/faults/assets', c.signal, onSessionExpired)); c.signal.throwIfAborted()
      update({ assets, values: { asset_id: assets.length === 1 ? assets[0]!.asset_id : '' }, status: 'ready',
        message: assets.length ? '' : 'No laptop or desktop is currently assigned to you. Ask IT to correct the assignment before reporting a fault.' })
    } catch (error) { fail(error, c) }
  }
  // The immutable body is kept for a same-attempt retry until the server gives a definite answer.
  const write = async () => {
    if (busy.current) return
    const s = current.current
    try {
      if (!pending.current) pending.current = s.mode === 'capture'
        ? { path: '/api/faults', body: captureBody(s.values, s.assets, crypto.randomUUID()) }
        : { path: `/api/faults/${encodeURIComponent(s.report!.report_id)}/external-ticket`, body: linkBody(s.values, s.evidence?.document_id ?? '', crypto.randomUUID()) }
    } catch (error) { update({ status: 'error', message: faultFailure(error) }); return }
    busy.current = true; const c = begin('saving'), attempt = pending.current
    try {
      const report = parseFaultReport(await workflowJson(attempt.path, c.signal, onSessionExpired, { csrfToken, body: attempt.body }), s.mode === 'link' ? s.report!.report_id : undefined)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'detail', report, evidence: null, values: {}, status: 'success', message: s.mode === 'capture'
        ? 'Fault recorded against your device. It was not sent to the IT ticket system; IT reads it here.' : 'External ticket reference recorded with its evidence. No ticket was created, read or changed.' })
    } catch (error) { if (error instanceof WorkflowError && [400, 401, 403, 404, 409, 422].includes(error.status)) pending.current = null; fail(error, c) }
    finally { busy.current = false }
  }
  React.useEffect(() => { void list(); return () => active.current?.abort() }, [])

  const s = state, locked = !!pending.current || s.status === 'saving'
  if (s.mode === 'picker' && s.report) return React.createElement(DocumentPicker, {
    scope: { entityType: 80, entityId: s.report.report_id, label: `Fault report ${s.report.report_id}` }, types: [40], csrfToken, onSessionExpired,
    onBack: () => update({ mode: 'detail', status: 'ready', message: '' }),
    onChoose: document => { if (document.blob) update({ mode: 'link', status: 'ready', message: '', values: {}, evidence: { document_id: document.document_id, sha256: document.blob.sha256, file_name: document.blob.file_name } }) },
  })
  const form = s.mode === 'capture' || s.mode === 'link'
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : form ? 'form' : 'detail',
    title: s.mode === 'capture' ? 'Report a fault' : s.mode === 'link' ? 'Link an external ticket' : s.mode === 'detail' ? 'Fault report' : employee ? 'My fault reports' : 'Fault reports',
    subtitle: employee ? 'Faults you reported on devices assigned to you. A report here is not a ticket in the IT ticket system.'
      : 'Faults employees reported on their assigned devices. No classification, ticket status, custody or spend is recorded here.',
    status: s.status, message: s.message, columns: ['Device', 'Fault', 'Reported by', 'Model', 'Recorded'], openText: 'Open fault report',
    emptyMessage: employee ? 'You have not reported a fault on this page of results.' : 'No fault reports were returned on this page.',
    rows: (s.page?.reports ?? []).map(report => ({ id: report.report_id, cells: [deviceLabel({ ...report.asset_snapshot, model: null }),
      report.description.length > 80 ? `${report.description.slice(0, 79)}…` : report.description, report.reporter_person_id,
      typeof report.asset_snapshot.model === 'string' && report.asset_snapshot.model ? report.asset_snapshot.model : 'Not recorded', estateWhen(report.recorded_at)] as const })),
    facts: s.mode === 'link' && s.report && s.evidence ? [{ label: 'Report', value: s.report.report_id }, { label: 'Device', value: deviceLabel(s.report.asset_snapshot) },
      { label: 'Evidence document', value: s.evidence.document_id }, { label: 'Evidence file', value: s.evidence.file_name }, { label: 'Evidence SHA-256', value: s.evidence.sha256 }]
      : s.mode === 'detail' && s.report ? reportFacts(s.report) : [],
    sections: s.mode === 'capture' ? captureForm(s.values, s.assets, locked) : s.mode === 'link' ? linkForm(s.values, locked) : [],
    actions: pending.current ? [action('retry', 'Retry the same attempt', true)]
      : s.mode === 'capture' ? [action('save', 'Record fault report', true, !s.assets.length || s.status === 'loading')]
      : s.mode === 'link' ? [action('save', 'Record external ticket reference', true)]
      : s.mode === 'detail' ? [...(!employee && canLink && s.report ? [action('evidence', 'Choose ticket evidence', true)] : []),
        ...(!employee && onIssueLoaner && s.report && canOfferLoaner(s.report) ? [action('issue-loaner', 'Issue a loaner for this fault')] : []), action('reload', 'Reload report')]
      : [...(employee ? [action('new', 'Report a new fault', true)] : []), action('reload', 'Refresh'), ...(s.index > 0 ? [action('previous', 'Previous page')] : []), ...(s.page?.next_before ? [action('next', 'Next page')] : [])],
    onOpenRecord: id => { void open(id) },
    onAction: id => {
      if (busy.current || s.status === 'loading') return
      if (id === 'save' || id === 'retry') void write()
      else if (pending.current) return
      else if (id === 'new') void startCapture()
      else if (id === 'evidence' && s.report && !employee && canLink) update({ mode: 'picker', message: '' })
      else if (id === 'issue-loaner' && s.report && !employee && onIssueLoaner && canOfferLoaner(s.report)) { active.current?.abort()
        onIssueLoaner({ kind: 'fault_report', id: s.report.report_id, borrowerPersonId: s.report.reporter_person_id, label: `Fault report ${s.report.report_id} · ${deviceLabel(s.report.asset_snapshot)}` }) }
      else if (id === 'reload') { if (s.mode === 'detail' && s.report) void open(s.report.report_id); else void list(s.index, s.cursors) }
      else if (id === 'previous' && s.index > 0) void list(s.index - 1, s.cursors)
      else if (id === 'next' && s.page?.next_before) void list(s.index + 1, [...s.cursors.slice(0, s.index + 1), s.page.next_before])
    },
    onFieldChange: locked ? undefined : (id, value) => { if (!busy.current && !pending.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: form ? () => { void write() } : undefined,
    onBack: locked || s.mode === 'list' ? undefined : () => { if (s.mode === 'link' && s.report) update({ mode: 'detail', evidence: null, values: {}, status: 'ready', message: '' }); else void list(s.index, s.cursors) },
    onRefresh: s.mode === 'list' ? () => { void list(s.index, s.cursors) } : undefined,
  })
}
