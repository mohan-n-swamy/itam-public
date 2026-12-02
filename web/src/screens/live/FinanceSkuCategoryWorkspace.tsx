// C72 Finance SKU-to-category mapping on the existing RecordContent surface.
// A missing or stale mapping renders the server's refusal, never an empty or guessed mapping.
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError, uuid, instant } from './workflow-api'
import { financeFailure } from './finance-content'
import { parseFinanceSkuCategory, financeSkuCategoryRows, financeSkuCategoryRowFacts, financeSkuCategoryFacts, financeSkuCategoryReferenceFacts, financeSkuCategoryReceiptFacts, financeSkuCategoryForm, financeSkuCategoryBody,
  FINANCE_SKU_CATEGORY_COLUMNS, type FinanceSkuCategoryPage } from './finance-sku-category-content'

type Props = { csrfToken: string; source: { source_id: string; title: string } | null; document: { id: string; name: string } | null; onBack(): void; onSessionExpired?: () => void }
type State = { mode: 'home' | 'row' | 'publish' | 'receipt'; status: 'loading' | 'ready' | 'saving' | 'error' | 'success'; message: string; page: FinanceSkuCategoryPage | null;
  values: FormValues; rowId: string | null; receipt: Record<string, unknown> | null; needsReload: boolean }

export default function FinanceSkuCategoryWorkspace({ csrfToken, source, document, onBack, onSessionExpired }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'home', status: 'loading', message: '', page: null, values: {}, rowId: null, receipt: null, needsReload: false })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null), pending = React.useRef<string | null>(null), busy = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status']) => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const failure = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: financeFailure(error) + (pending.current ? ' The result is uncertain. Retry the same attempt; its fields are locked.' : '') }) }
  const read = async () => {
    if (busy.current || pending.current) return
    const c = begin('loading'); update({ mode: 'home', rowId: null })
    try { const page = parseFinanceSkuCategory(await workflowJson('/api/finance-portal/sku-categories', c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ page, status: 'ready', needsReload: false, receipt: null, values: {} }) }
    catch (error) { failure(error, c) }
  }
  React.useEffect(() => { void read(); return () => active.current?.abort() }, [])
  const write = async (body: string) => {
    if (busy.current) return
    busy.current = true; pending.current = body; const c = begin('saving')
    try {
      const result = await workflowJson('/api/finance-portal/sku-category-mappings', c.signal, onSessionExpired, { csrfToken, body })
      c.signal.throwIfAborted()
      const receipt = result && typeof result === 'object' && !Array.isArray(result) ? result as Record<string, unknown> : {}
      if (receipt.operation !== 'publish_sku_category_mapping' || !uuid(receipt.mapping_id) || !uuid(receipt.audit_event_id) || !instant(receipt.recorded_at)) throw Error('The Finance mapping receipt could not be confirmed.')
      pending.current = null
      update({ mode: 'receipt', status: 'success', receipt, values: {}, message: 'The mapping was recorded. Reload current data before another action.' })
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
    try { void write(financeSkuCategoryBody(s.values, crypto.randomUUID(), s.page, source?.source_id ?? null, document?.id ?? null)) }
    catch (error) { update({ status: 'error', message: financeFailure(error) }) }
  }
  const s = state, editing = s.mode === 'publish', rowFacts = s.mode === 'row' && s.page && s.rowId ? financeSkuCategoryRowFacts(s.page, s.rowId) : null
  const actions = pending.current ? [action('retry', 'Retry the same attempt', true)] : s.needsReload || s.mode === 'receipt' ? [action('reload', 'Reload current data', true)] : editing ? [action('submit', 'Record mapping', true)] : [
    ...(s.mode === 'home' && s.page?.can_publish ? [action('publish', 'Publish SKU-to-category mapping', true)] : []), ...(s.status === 'error' ? [action('reload', 'Retry read')] : [])]
  const sections = editing ? financeSkuCategoryForm(s.values) : []
  if (pending.current || s.needsReload) sections.forEach(section => section.fields.forEach(field => { field.readOnly = true }))
  const facts = s.mode === 'receipt' && s.receipt ? financeSkuCategoryReceiptFacts(s.receipt) : rowFacts ? rowFacts : !s.page ? [] : editing ? [
    { label: 'Selected source', value: source ? `${source.title} · ${source.source_id}` : 'Go back and choose a Finance source.' }, { label: 'Selected Approval file', value: document ? `${document.name} · ${document.id}` : 'Go back and choose its Approval document.' },
    { label: 'Expected current mapping', value: s.page.mapping?.mapping_id ?? 'None: this publishes the first mapping.' }, ...financeSkuCategoryReferenceFacts(s.page)] : [...financeSkuCategoryFacts(s.page),
    ...(!s.page.can_publish ? [{ label: 'Access', value: 'Read only. Publication requires the designated Finance authority.' }] : [])]
  return React.createElement(RecordContent, { view: editing ? 'form' : s.mode === 'home' ? 'list' : 'detail', title: s.mode === 'receipt' ? 'Finance mapping receipt' : editing ? 'Publish Finance SKU-to-category mapping' : rowFacts ? 'Category for one SKU' : 'SKU-to-category mapping',
    subtitle: 'The Finance category each catalogue SKU is budgeted under, from the current Finance mapping', status: s.status, message: s.message, columns: FINANCE_SKU_CATEGORY_COLUMNS, openText: 'Open mapping row',
    emptyMessage: s.page?.refusal ?? 'The current mapping has no row.', rows: s.mode === 'home' && s.page ? financeSkuCategoryRows(s.page) : [], facts, sections, actions,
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
