// C59 Finance spend: source-backed actual and committed figures on the existing RecordContent surface.
// A missing or stale manifest renders the server's refusal, never a zero.
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError, uuid, instant } from './workflow-api'
import { financeFailure } from './finance-content'
import { parseFinanceSpend, financeSpendRows, financeSpendRowId, financeSpendRowFacts, financeSpendFacts, financeSpendSourceFacts, financeSpendReceiptFacts, financeSpendForm, financeSpendBody,
  FINANCE_SPEND_COLUMNS, type FinanceSpendPage } from './finance-spend-content'

type Props = { csrfToken: string; source: { source_id: string; title: string } | null; document: { id: string; name: string } | null; onBack(): void; onSessionExpired?: () => void }
type State = { mode: 'home' | 'row' | 'publish' | 'receipt'; status: 'loading' | 'ready' | 'saving' | 'error' | 'success'; message: string; page: FinanceSpendPage | null;
  values: FormValues; rowId: string | null; receipt: Record<string, unknown> | null; needsReload: boolean }

export default function FinanceSpendWorkspace({ csrfToken, source, document, onBack, onSessionExpired }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'home', status: 'loading', message: '', page: null, values: {}, rowId: null, receipt: null, needsReload: false })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null), pending = React.useRef<string | null>(null), busy = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const failure = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: financeFailure(error) + (pending.current ? ' The result is uncertain. Retry the same attempt; its fields are locked.' : '') }) }
  const read = async () => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'home', rowId: null })
    try { const page = parseFinanceSpend(await workflowJson('/api/finance-portal/spend', c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ page, status: 'ready', needsReload: false, receipt: null, values: {} }) }
    catch (error) { failure(error, c) }
  }
  React.useEffect(() => { void read(); return () => active.current?.abort() }, [])
  const write = async (body: string) => {
    if (busy.current) return
    busy.current = true; pending.current = body; const c = begin('saving')
    try {
      const result = await workflowJson('/api/finance-portal/spend-manifests', c.signal, onSessionExpired, { csrfToken, body })
      c.signal.throwIfAborted()
      const receipt = result && typeof result === 'object' && !Array.isArray(result) ? result as Record<string, unknown> : {}
      if (receipt.operation !== 'publish_spend_manifest' || !uuid(receipt.manifest_id) || !uuid(receipt.audit_event_id) || !instant(receipt.recorded_at)) throw Error('The Finance spend receipt could not be confirmed.')
      pending.current = null
      update({ mode: 'receipt', status: 'success', receipt, values: {}, message: 'The manifest was recorded. Reload current data before another action.' })
    } catch (error) {
      if (error instanceof WorkflowError && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) { pending.current = null; if (error.status === 409) update({ needsReload: true }) }
      failure(error, c)
    } finally { busy.current = false }
  }
  const submit = () => {
    if (busy.current || current.current.status === 'loading') return
    if (pending.current) { void write(pending.current); return }
    const s = current.current
    if (!s.page || s.needsReload || s.mode !== 'publish') return
    try { void write(financeSpendBody(s.values, crypto.randomUUID(), s.page, source?.source_id ?? null, document?.id ?? null)) }
    catch (error) { update({ status: 'error', message: financeFailure(error) }) }
  }
  const s = state, editing = s.mode === 'publish', row = s.mode === 'row' ? s.page?.rollup?.find(r => financeSpendRowId(r) === s.rowId) ?? null : null
  const actions = pending.current ? [action('retry', 'Retry the same attempt', true)] : s.needsReload || s.mode === 'receipt' ? [action('reload', 'Reload current data', true)] : editing ? [action('submit', 'Record manifest', true)] : [
    ...(s.mode === 'home' && s.page?.can_publish ? [action('publish', 'Publish spend manifest', true)] : []), ...(s.status === 'error' ? [action('reload', 'Retry read')] : [])]
  const sections = editing ? financeSpendForm(s.values) : []
  if (pending.current || s.needsReload) sections.forEach(section => section.fields.forEach(field => { field.readOnly = true }))
  const facts = s.mode === 'receipt' && s.receipt ? financeSpendReceiptFacts(s.receipt) : row ? financeSpendRowFacts(row) : !s.page ? [] : editing ? [
    { label: 'Selected source', value: source ? `${source.title} · ${source.source_id}` : 'Go back and choose a Finance source.' }, { label: 'Selected Approval file', value: document ? `${document.name} · ${document.id}` : 'Go back and choose its Approval document.' },
    { label: 'Expected current manifest', value: s.page.manifest?.manifest_id ?? 'None: this publishes the first manifest.' }, ...financeSpendSourceFacts(s.page)] : [...financeSpendFacts(s.page),
    ...(!s.page.can_publish ? [{ label: 'Access', value: 'Read only. Publication requires the designated Finance authority.' }] : [])]
  return React.createElement(RecordContent, { view: editing ? 'form' : s.mode === 'home' ? 'list' : 'detail', title: s.mode === 'receipt' ? 'Finance spend receipt' : editing ? 'Publish Finance spend manifest' : row ? 'Spend for one budget key' : 'Actual and committed spend',
    subtitle: 'Invoice actuals and approved-order commitments from the current Finance manifest', status: s.status, message: s.message, columns: FINANCE_SPEND_COLUMNS, openText: 'Open spend row',
    emptyMessage: s.page?.refusal ?? 'The current manifest attributes no invoice or order.', rows: s.mode === 'home' && s.page ? financeSpendRows(s.page) : [], facts, sections, actions,
    onOpenRecord: id => { if (!busy.current && !pending.current && s.status !== 'loading') update({ mode: 'row', rowId: id, status: 'ready', message: '' }) },
    onFieldChange: pending.current || s.needsReload ? undefined : (id, value) => { if (!busy.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: editing ? submit : undefined,
    onAction: id => {
      if (busy.current || current.current.status === 'loading') return
      if (id === 'retry' || id === 'submit') { submit(); return } if (pending.current) return
      if (id === 'reload') { void read(); return } if (s.needsReload) return
      if (id === 'publish' && s.page?.can_publish) {
        if (!source || !document) update({ status: 'error', message: 'Go back, choose a Finance source, then choose its Approval document.' })
        else update({ mode: 'publish', values: {}, status: 'ready', message: '' })
      }
    },
    onBack: pending.current || busy.current ? undefined : () => { if (s.mode === 'home') onBack(); else if (s.mode === 'receipt') void read(); else update({ mode: 'home', rowId: null, status: 'ready', message: '' }) },
    onRefresh: s.mode === 'home' && !pending.current ? () => { void read() } : undefined,
  })
}
