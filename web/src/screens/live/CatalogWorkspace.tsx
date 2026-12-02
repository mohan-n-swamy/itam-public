import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import {
  CATALOG_COLUMNS, CATALOG_LABELS, catalogBody, catalogFailure, catalogForm, catalogPath, parseCatalogDetail, parseCatalogPage,
  parseCatalogReceipt, type CatalogOperation, type CatalogSku,
} from './catalog-content'

type Props = { roleCodes: readonly number[]; csrfToken: string; onSessionExpired?: () => void }
type Mode = 'list' | 'detail' | 'form' | 'receipt'
type State = {
  mode: Mode; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string
  rows: CatalogSku[]; nextCursor: string | null; computedAt: string | null
  sku: ReturnType<typeof parseCatalogDetail> | null; operation: CatalogOperation | null; values: FormValues
  receipt: ReturnType<typeof parseCatalogReceipt> | null; needsRefresh: boolean
}
type Attempt = { path: string; key: string; body: string; operation: CatalogOperation; skuCode: number }

function CatalogSurface({ roleCodes, csrfToken, onSessionExpired }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({
    mode: 'list', status: 'loading', message: '', rows: [], nextCursor: null, computedAt: null, sku: null,
    operation: null, values: {}, receipt: null, needsRefresh: false,
  })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: catalogFailure(error) }) }
  const softwareSkuOwner = roleCodes.includes(100)

  const readList = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', rows: [], sku: null, operation: null, receipt: null, needsRefresh: false })
    try {
      const p = parseCatalogPage(await workflowJson('/api/catalog/skus?limit=4', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ rows: p.items, nextCursor: p.nextCursor, computedAt: p.computedAt, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const readSku = async (code: number) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', sku: null, operation: null, receipt: null, needsRefresh: false })
    try {
      const sku = parseCatalogDetail(await workflowJson(`/api/catalog/skus/${code}`, c.signal, onSessionExpired), code)
      c.signal.throwIfAborted(); update({ sku, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseCatalogReceipt(await workflowJson(attempt.path, c.signal, onSessionExpired, { csrfToken, body: attempt.body }),
        attempt.operation, attempt.key, attempt.skuCode, attempt.body)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. Reload the SKU for its current state.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: [403, 409, 422, 503].includes(error.status) }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh || pending.current) { if (pending.current) void write(pending.current); return }
    if (!s.operation || !s.sku) return
    try {
      const key = crypto.randomUUID()
      const body = catalogBody(s.operation, s.values, s.sku.sku_code, key)
      void write({ operation: s.operation, key, body, skuCode: s.sku.sku_code, path: catalogPath(s.operation, s.sku.sku_code) })
    } catch (error) { update({ status: 'error', message: catalogFailure(error) }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return } if (pending.current) return
    if (id === 'reload' && s.sku) { void readSku(s.sku.sku_code); return }
    if (id === 'retry-read') { if (s.mode === 'detail' && s.sku) void readSku(s.sku.sku_code); else void readList(); return }
  }
  const s = state; const sku = s.sku
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh || s.mode === 'receipt') actions.push(action('reload', 'Reload current SKU', true))
  else if (s.mode === 'form' && s.operation) actions.push(action('submit', CATALOG_LABELS[s.operation], true))
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))
  const facts = s.mode === 'receipt' ? s.receipt?.facts ?? [] : s.mode === 'detail' && sku ? [
    ...sku.facts,
    { label: 'Hardware catalogue writes', value: 'Refused. ACCESS-POLICY SKU owner (role 100) authorises software SKUs. N101 does not name a hardware authoriser.' },
    { label: 'Software SKU owner role present', value: softwareSkuOwner ? 'Yes. It does not authorise hardware catalogue writes.' : 'No' },
    ...sku.versions.flatMap((v, i) => [
      { label: `Version ${i + 1}`, value: `${String(v.sku_alias)} · ${String(v.effective_from)}` },
      { label: `Version ${i + 1} published price`, value: v.unit_price_paise === null ? 'NEEDS_LIVE_WIRE' : `${String(v.unit_price_paise)} integer paise` },
      { label: `Version ${i + 1} superseded on`, value: v.superseded_on === null ? 'Current' : String(v.superseded_on) },
    ]),
    ...sku.upgradeability.map((v, i) => ({ label: `Upgradeability ${i + 1}`, value: `${String(v.effective_from)} · memory ${String(v.memory_upgradeable)} · storage ${String(v.storage_upgradeable)}` })),
    ...sku.gradeRules.map((v, i) => ({ label: `Grade rule ${i + 1}`, value: `${String(v.grade_code)} → SKU ${String(v.resolved_sku_code)} · reason ${String(v.resolution_reason_code)}` })),
    ...(s.computedAt ? [{ label: 'Computed at', value: estateWhen(s.computedAt) }] : []),
  ] : s.mode === 'list' && s.computedAt ? [{ label: 'Computed at', value: estateWhen(s.computedAt) }] : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'form' ? 'form' : 'detail',
    title: s.mode === 'receipt' ? 'Saved catalogue operation' : s.mode === 'form' && s.operation ? CATALOG_LABELS[s.operation]
      : s.mode === 'detail' && sku ? sku.title : 'SKU catalogue',
    subtitle: s.mode === 'list' ? (s.status === 'ready' ? `${s.rows.length} SKU rows. Codes 1–4 are permanent.` : '') : '',
    status: s.status, message: s.message, columns: CATALOG_COLUMNS, openText: 'Open SKU',
    emptyMessage: 'No catalogue SKU rows were returned.',
    rows: s.rows.map(r => ({ id: String(r.sku_code), cells: r.cells })), facts,
    events: [], sections: s.mode === 'form' && s.operation ? catalogForm(s.operation, s.values) : [], actions, onAction,
    onOpenRecord: id => { const code = Number(id); if (code >= 1 && code <= 4) void readSku(code) },
    onFieldChange: pending.current || s.needsRefresh || s.status === 'loading' ? undefined : (id, value) => {
      if (saving.current || pending.current || current.current.needsRefresh) return
      update({ values: { ...current.current.values, [id]: value }, message: '' })
    },
    onSubmit: s.mode === 'form' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if ((s.mode === 'form' || s.mode === 'receipt') && sku) void readSku(sku.sku_code); else void readList()
    } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList() } : s.mode === 'detail' && sku ? () => { void readSku(sku.sku_code) } : undefined,
  })
}
export default function CatalogWorkspace(props: Props): React.ReactElement {
  return React.createElement(CatalogSurface, props)
}
