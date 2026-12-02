import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { object, workflowJson, WorkflowError } from './workflow-api'
import { estateWhen } from './estate-read'
import {
  SOFTWARE_COLUMNS, SOFTWARE_LABELS, parseSoftwarePage, parseSoftwareProduct, parseSoftwareRecord,
  softwareBody, softwareEmptyOptions, softwareFailure, softwareForm, softwareOperations, softwarePath,
  type SoftwareKind, type SoftwareOperation, type SoftwareOptions, type SoftwarePage, type SoftwareRecord,
} from './software-content'

export type SoftwareDestination = 'licence-pools' | 'products-onboarding'
type Mode = 'list' | 'filter' | 'detail' | 'form' | 'history' | 'receipt' | 'replay'
type State = {
  mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string; kind: SoftwareKind;
  query: string; rows: SoftwareRecord[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null;
  computedAt: string | null; notes: string[]; record: SoftwareRecord | null; operation: SoftwareOperation | null;
  values: FormValues; options: SoftwareOptions; receipt: Record<string, unknown> | null; events: { id: string; label: string; detail: string; at: string }[];
  needsRefresh: boolean;
}
type Attempt = { key: string; body: string; operation: SoftwareOperation }
const kinds: Record<SoftwareDestination, SoftwareKind> = { 'licence-pools': 'pools', 'products-onboarding': 'products' }
const titles: Record<SoftwareKind, string> = { pools: 'Licence pools and seats', products: 'Software product register and onboarding', seats: 'Seats' }

function SoftwareSurface({ destination, roleCodes, csrfToken, onSessionExpired }: {
  destination: SoftwareDestination; roleCodes: readonly number[]; csrfToken: string; onSessionExpired?: () => void
}): React.ReactElement {
  const [state, setState] = React.useState<State>({
    mode: 'list', status: 'loading', message: '', kind: kinds[destination], query: '', rows: [], cursors: [null], pageIndex: 0,
    nextCursor: null, computedAt: null, notes: [], record: null, operation: null, values: {}, options: softwareEmptyOptions(),
    receipt: null, events: [], needsRefresh: false,
  })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: softwareFailure(error) }) }

  const readList = async (kind = current.current.kind, query = current.current.query, index = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', kind, query, pageIndex: index, cursors, rows: [], nextCursor: null, record: null, receipt: null, events: [], notes: [], needsRefresh: false })
    try {
      const page: SoftwarePage = parseSoftwarePage(await workflowJson(softwarePath(kind, cursors[index] ?? null, query), c.signal, onSessionExpired), kind, cursors[index] ?? undefined)
      c.signal.throwIfAborted(); update({ rows: page.items, nextCursor: page.nextCursor, computedAt: page.computedAt, notes: page.notes, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const readDetail = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', record: null, receipt: null, events: [], needsRefresh: false })
    try {
      const record = parseSoftwareProduct(await workflowJson(`/api/software/products/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready', notes: record.notes })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      // C75: the console count has its own route, named by product; every other operation is a portal command.
      const path = attempt.operation === 'record_console_count' && current.current.record
        ? `/api/software/products/${encodeURIComponent(current.current.record.id)}/console-count` : '/api/software/operations'
      const receipt = object(await workflowJson(path, c.signal, onSessionExpired, { csrfToken, body: attempt.body }))
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. Reload the product to see current H/I/J state.', values: {} })
    } catch (error) {
      if (c.signal.aborted) return
      if (error instanceof WorkflowError && error.status >= 400 && error.status < 500) {
        pending.current = null
        update({ needsRefresh: error.status === 409 && current.current.record !== null })
      }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh) return
    if (pending.current) { void write(pending.current); return }
    if (!s.operation) return
    try {
      const key = crypto.randomUUID()
      void write({ key, operation: s.operation, body: softwareBody(s.operation, s.values, s.record, key) })
    } catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the required fields.' }) }
  }
  const openHistory = async () => {
    const record = current.current.record; if (!record || saving.current) return
    const c = begin(); update({ mode: 'history', events: [] })
    try {
      const page = await workflowJson(`/api/software/products/${encodeURIComponent(record.id)}/history`, c.signal, onSessionExpired) as { items: Record<string, unknown>[] }
      c.signal.throwIfAborted()
      update({
        events: (page.items ?? []).map((item) => ({
          id: String(item.event_id ?? ''), label: String(item.event_kind ?? 'event'),
          detail: JSON.stringify(item), at: typeof item.event_at === 'string' ? estateWhen(item.event_at) : 'Not recorded',
        })),
        status: 'ready',
      })
    } catch (error) { fail(error, c) }
  }
  const openReplay = async () => {
    const record = current.current.record; if (!record || saving.current) return
    const c = begin(); update({ mode: 'replay', receipt: null })
    try {
      const receipt = await workflowJson(`/api/software/products/${encodeURIComponent(record.id)}/replay`, c.signal, onSessionExpired) as Record<string, unknown>
      c.signal.throwIfAborted(); update({ receipt, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const loadVendors = async () => {
    const c = begin()
    try {
      const page = await workflowJson('/api/software/options?limit=100', c.signal, onSessionExpired) as { items: { vendor_id: string; legal_name: string }[] }
      c.signal.throwIfAborted()
      update({ options: { ...current.current.options, vendors: (page.items ?? []).map((item) => ({ value: item.vendor_id, label: item.legal_name })) }, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'seat-product' && s.record?.kind === 'seats') { void readDetail(String(s.record.raw.product_id)); return }
    if (id === 'retry-read') { if (s.record) void readDetail(s.record.id); else void readList(); return }
    if (id === 'reload' && s.record) { void readDetail(s.record.id); return }
    if (id === 'list') { void readList(); return }
    if (id === 'seats' && s.kind !== 'seats') { void readList('seats'); return }
    if (id === 'pools' && destination === 'licence-pools') { void readList('pools'); return }
    if (id === 'products') { void readList('products'); return }
    if (id === 'history') { void openHistory(); return }
    if (id === 'replay') { void openReplay(); return }
    if (id === 'filters') { update({ mode: 'filter', values: { q: s.query }, status: 'ready', message: '' }); return }
    if (id === 'apply') { void readList(s.kind, String(s.values.q ?? ''), 0, [null]); return }
    if (id === 'next' && s.nextCursor) { void readList(s.kind, s.query, s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.kind, s.query, s.pageIndex - 1, s.cursors); return }
    if (id === 'product_propose') {
      update({ mode: 'form', operation: 'product_propose', values: {}, record: null, status: 'ready', message: '' })
      void loadVendors(); return
    }
    if ((SOFTWARE_LABELS as Record<string, string>)[id] && s.record) {
      update({ mode: 'form', operation: id as SoftwareOperation, values: {}, status: 'ready', message: '' })
    }
  }

  const s = state
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && s.record) actions.push(action('reload', 'Reload product', true))
  else if (s.mode === 'receipt') actions.push(...(s.record ? [action('reload', 'Reload product', true)] : []), action('list', 'Back to list'))
  else if (s.mode === 'form') actions.push(action('submit', 'Confirm', true), ...(s.record ? [action('reload', 'Cancel')] : [action('list', 'Cancel')]))
  else if (s.mode === 'filter') actions.push(action('apply', 'Apply filters', true), action('list', 'Cancel'))
  else if (s.mode === 'detail' && s.record) {
    if (s.record.kind === 'seats') actions.push(action('seat-product', 'Open product', true))
    else {
      for (const op of softwareOperations(s.record, roleCodes)) actions.push(action(op, SOFTWARE_LABELS[op], op === 'assign_seat'))
      actions.push(action('history', 'Seat history'), action('replay', 'Replay projection'))
    }
  } else if (s.mode === 'list') {
    if (roleCodes.includes(10) && s.kind === 'products') actions.push(action('product_propose', 'Propose product', true))
    if (destination === 'licence-pools') actions.push(action('pools', 'Pools'), action('seats', 'Seats'), action('products', 'Products'))
    actions.push(action('filters', 'Filter'))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))

  let sections: ContentSection[] = []
  if (s.mode === 'filter') sections = [{ id: 'filters', title: 'Filter', description: 'Blank fields include all values.', fields: [field(s.values, 'q', 'Search')] }]
  if (s.mode === 'form' && s.operation) sections = softwareForm(s.operation, s.values, s.options)
  if (pending.current) sections = sections.map(section => ({ ...section, fields: section.fields.map(f => ({ ...f, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? Object.entries(receipt).slice(0, 16).map(([label, value]) => ({ label, value: typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value) }))
    : s.mode === 'replay' && receipt ? [
      { label: 'Alarm', value: String(receipt.alarm) }, { label: 'Current count', value: String(receipt.current_count) },
      { label: 'Replayed count', value: String(receipt.replayed_count) },
    ] : s.record && (s.mode === 'detail' || s.mode === 'form') ? s.record.facts : []
  const empty = s.kind === 'pools' ? 'The seat counts did not load, or no product matches these filters.'
    : s.kind === 'seats' ? 'No recorded seats were returned. Vendor consoles are not queried on this path.'
    : 'No software products were returned. Propose a product or change filters.'

  return React.createElement(RecordContent, {
    view: s.mode === 'list' || s.mode === 'history' ? (s.mode === 'history' ? 'detail' : 'list') : s.mode === 'form' || s.mode === 'filter' ? 'form' : 'detail',
    title: s.mode === 'form' && s.operation ? SOFTWARE_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved software operation'
      : s.mode === 'history' ? `History · ${s.record?.title ?? ''}` : s.mode === 'detail' && s.record ? s.record.title : titles[s.kind],
    subtitle: s.notes[0] ?? (s.computedAt ? `Computed at ${estateWhen(s.computedAt)}` : ''),
    status: s.status, message: s.message, columns: SOFTWARE_COLUMNS[s.kind], openText: s.kind === 'seats' ? 'Open seat' : 'Open product',
    emptyMessage: empty, rows: s.rows.map((row) => ({ id: row.id, cells: row.cells })), facts, events: s.events, sections, actions,
    onOpenRecord: (id) => {
      if (saving.current || pending.current) return
      const row = current.current.rows.find(row => row.id === id); if (!row) return
      if (row.kind === 'seats') { update({ mode: 'detail', record: row, status: 'ready', message: '', notes: row.notes }); return }
      void readDetail(row.id)
    },
    onFieldChange: (id, value) => { if (!saving.current && !pending.current) update({ values: { ...current.current.values, [id]: value } }) },
    onAction, onBack: s.mode === 'list' ? undefined : () => { if (s.record && s.record.kind !== 'seats') void readDetail(s.record.id); else void readList() },
    onRefresh: () => { if (s.record && s.record.kind !== 'seats') void readDetail(s.record.id); else void readList() },
    onSubmit: s.mode === 'filter' ? () => onAction('apply') : s.mode === 'form' ? submit : undefined,
  })
}

export default function SoftwareWorkspace(props: { destination: SoftwareDestination; roleCodes: readonly number[]; csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(SoftwareSurface, { ...props, key: props.destination })
}
