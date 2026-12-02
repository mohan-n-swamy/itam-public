// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateWhen, parseEstatePage } from './estate-read'
import {
  parseConnectionPage, parseConnectionView, parseConnectionReceipt, connectionBody, connectionFailure,
  connectionForm, connectionOperation, connectionState, holderLabel, CONNECTION_LABELS,
  type ConnectionOperation, type ConnectionOptions, type ConnectionReceipt, type ConnectionView,
} from './connection-content'
import { parseGovernancePage } from './location-content' // rigor: small — lane slice

type Mode = 'list' | 'detail' | 'operation' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: ConnectionView[]; nextCursor: string | null; record: ConnectionView | null; operation: ConnectionOperation | null;
  values: FormValues; options: ConnectionOptions; peopleCursor: string | null; peopleQuery: string;
  locationsCursor: string | null; locationsQuery: string; receipt: ConnectionReceipt | null; needsRefresh: boolean }
type Attempt = { operation: ConnectionOperation; key: string; body: string; target: ConnectionView | null }
const money = (paise: string, currency: string): string => {
  const value = BigInt(paise)
  const whole = value / 100n, frac = (value % 100n).toString().padStart(2, '0')
  return `${currency} ${whole}.${frac}`
}
const factsFor = (c: ConnectionView) => [
  { label: 'Provider reference', value: c.provider_ref }, { label: 'Provider identifier', value: c.provider_identifier },
  { label: 'Plan', value: c.plan_name }, { label: 'Service class code', value: String(c.service_class_code) },
  { label: 'Holder', value: holderLabel(c) },
  { label: 'Asset reference', value: c.asset_ref ?? 'None' }, { label: 'Bill stream key', value: c.bill_stream_key },
  { label: 'Contract reference (read-only)', value: c.contract_ref ?? 'None' },
  { label: 'Renewal date', value: c.renewal_date }, { label: 'Monthly cost', value: money(c.monthly_cost_paise, c.currency) },
  { label: 'Current ICCID', value: c.current_iccid ?? 'Not cellular / not recorded' },
  { label: 'State', value: connectionState(c.state_code, c.state_alias) },
  { label: 'SIM swaps recorded', value: String(c.sim_swap_count) }, { label: 'Rate changes recorded', value: String(c.rate_change_count) },
  { label: 'Recorded at', value: estateWhen(c.recorded_at) },
]
// N88: no S state vocabulary is seeded, so this offers every non-terminal
// operation on every unlabeled connection rather than guessing a state
// machine from an unnamed code; the service is the actual gate.
const operationsFor = (c: ConnectionView): ConnectionOperation[] =>
  c.state_alias === 'Archived' ? [] : ['assign', 'sim_swap', 'rate_change', 'terminate']

function ConnectionSurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], nextCursor: null,
    record: null, operation: null, values: {}, options: { people: [], locations: [] }, peopleCursor: null, peopleQuery: '',
    locationsCursor: null, locationsQuery: '', receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: connectionFailure(error) }) }

  const readList = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', rows: [], nextCursor: null, record: null, receipt: null, operation: null, needsRefresh: false })
    try { const page = parseConnectionPage(await workflowJson('/api/connections?limit=50', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ rows: page.rows, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDetail = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', record: null, receipt: null, operation: null, values: {}, needsRefresh: false })
    try { const record = parseConnectionView(await workflowJson(`/api/connections/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const needsHolderPicker = () => current.current.values.holder_kind === 'person' || current.current.values.holder_kind === 'org'
  const people = async (more = false) => {
    if (saving.current || pending.current || !needsHolderPicker()) return
    const before = current.current; const search = more ? before.peopleQuery : String(before.values.holder_search ?? '').trim()
    const cursor = more ? before.peopleCursor : null
    const c = begin(); if (!more) update({ options: { ...before.options, people: [] } })
    const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search); if (cursor) query.set('after', cursor)
    try {
      const page = parseEstatePage(await workflowJson(`/api/people?${query}`, c.signal, onSessionExpired), 'people', cursor ?? undefined)
      const entries = page.items.map(person => ({ value: person.id, label: `${person.title} · ${person.cells[1]} · ${person.cells[4]}` }))
      const options = more ? [...before.options.people, ...entries] : entries
      if (new Set(options.map(option => option.value)).size !== options.length) throw Error('Duplicate holder options')
      c.signal.throwIfAborted(); update({ options: { ...before.options, people: options }, peopleCursor: page.nextCursor, peopleQuery: search, status: 'ready',
        message: options.length ? '' : 'No active people matched this search.' })
    } catch (error) { fail(error, c) }
  }
  const locations = async (more = false) => {
    if (saving.current || pending.current || current.current.values.holder_kind !== 'location') return
    const before = current.current; const search = more ? before.locationsQuery : String(before.values.holder_search ?? '').trim()
    const cursor = more ? before.locationsCursor : null
    const c = begin(); if (!more) update({ options: { ...before.options, locations: [] } })
    const query = new URLSearchParams({ limit: '25' }); if (search) query.set('q', search); if (cursor) query.set('after', cursor)
    try {
      // rigor: small — lane slice. Strictly parsed, like every other read in
      // this codebase, rather than trusting the raw response shape.
      const page = parseGovernancePage(await workflowJson(`/api/locations/governance?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      const entries = page.rows.map(row => ({ value: row.location_id, label: `${row.name} · ${row.city}` }))
      const options = more ? [...before.options.locations, ...entries] : entries
      if (new Set(options.map(option => option.value)).size !== options.length) throw Error('Duplicate location options')
      c.signal.throwIfAborted(); update({ options: { ...before.options, locations: options }, locationsCursor: page.nextCursor, locationsQuery: search, status: 'ready',
        message: options.length ? '' : 'No locations matched this search.' })
    } catch (error) { fail(error, c) }
  }
  const refreshHolderPicker = () => {
    if (current.current.values.holder_kind === 'location') void locations()
    else if (needsHolderPicker()) void people()
  }
  const openOperation = (operation: ConnectionOperation) => {
    const record = current.current.record
    if (saving.current || pending.current || (operation !== 'provision' && !record)) return
    if (record && !operationsFor(record).includes(operation) && operation !== 'provision') return
    active.current?.abort()
    update({ mode: 'operation', operation, values: {}, options: { people: [], locations: [] },
      peopleCursor: null, peopleQuery: '', locationsCursor: null, locationsQuery: '', status: 'ready', message: '', needsRefresh: false })
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseConnectionReceipt(await workflowJson('/api/connections/commands', c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.operation, attempt.key)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt; reload the connection for its current state.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh || !s.operation) return
    if (s.operation !== 'provision' && !s.record) return
    if (pending.current) { void write(pending.current); return }
    try { const key = crypto.randomUUID()
      const body = connectionBody(s.operation, s.values, key, s.record, s.options)
      void write({ operation: s.operation, key, body, target: s.record }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the operation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && s.record) { void readDetail(s.record.connection_id); return }
    if (id === 'retry-read') { if (s.mode === 'operation' && s.operation) void openOperation(s.operation)
      else if (s.mode === 'detail' && s.record) void readDetail(s.record.connection_id)
      else void readList(); return }
    if (id === 'find-holder') { refreshHolderPicker(); return }
    if (id === 'more-holders' && (s.peopleCursor || s.locationsCursor)) { if (s.values.holder_kind === 'location') void locations(true); else void people(true); return }
    if (id === 'next' && s.nextCursor) { void readList(); return }
    if (id === 'provision') { active.current?.abort(); update({ mode: 'operation', operation: 'provision', record: null, values: {}, status: 'ready', message: '', needsRefresh: false }); return }
    if (connectionOperation(id)) void openOperation(id)
  }
  const s = state; const record = s.record
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && record) actions.push(action('reload', 'Reload current record', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current record', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', 'Confirm operation', true))
    if (s.values.holder_kind === 'location') { actions.push(action('find-holder', 'Find location')); if (s.locationsCursor) actions.push(action('more-holders', 'Load more locations')) }
    else if (needsHolderPicker()) { actions.push(action('find-holder', 'Find holder')); if (s.peopleCursor) actions.push(action('more-holders', 'Load more people')) }
    if (s.status === 'error') actions.push(action('reload', 'Reload current record'))
  } else if (s.mode === 'detail' && record) actions.push(...operationsFor(record).map(op => action(op, CONNECTION_LABELS[op])))
  else if (s.mode === 'list') { actions.push(action('provision', CONNECTION_LABELS.provision)); if (s.nextCursor) actions.push(action('next', 'Refresh list')) }
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'operation' && s.operation ? connectionForm(s.operation, s.values, s.options) : []
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Connection ID', value: receipt.connection_id },
    { label: 'Recorded operation', value: CONNECTION_LABELS[receipt.operation] },
    { label: 'State at completion', value: String(receipt.state_code) }, { label: 'Audit event ID', value: receipt.audit_event_id },
  ] : record && (s.mode === 'detail' || s.mode === 'operation') ? factsFor(record) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'operation' ? 'form' : 'detail',
    title: s.mode === 'operation' && s.operation ? CONNECTION_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved connection operation'
      : s.mode === 'detail' && record ? record.plan_name : 'Connections and services',
    subtitle: s.mode === 'list' ? `Entity S: telecom, cellular and service lines. ${s.status === 'ready' ? `${s.rows.length} records on this page.` : ''}` : '',
    status: s.status, message: s.message, columns: ['Plan', 'Provider identifier', 'Holder', 'State', 'Monthly cost'], openText: 'Open connection',
    emptyMessage: 'No connections are recorded. Provision one against a holder and a bill stream.',
    rows: s.rows.map(row => ({ id: row.connection_id, cells: [row.plan_name, row.provider_identifier, holderLabel(row),
      connectionState(row.state_code, row.state_alias), money(row.monthly_cost_paise, row.currency)] as const })),
    facts, sections, actions, onOpenRecord: id => { void readDetail(id) }, onAction,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh) {
        const next = { ...current.current.values, [id]: value }
        update({ values: next, message: '' })
        if (id === 'holder_kind') { if (value === 'location') void locations(); else if (value === 'person' || value === 'org') void people() }
      } },
    onSubmit: s.mode === 'operation' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if (current.current.mode === 'operation' && current.current.record) void readDetail(current.current.record.connection_id)
      else void readList() } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList() }
      : s.mode === 'detail' && record ? () => { void readDetail(record.connection_id) } : undefined,
  })
}
// rigor: small — glm-places lane slice (see file header).
export default function ConnectionWorkspace(props: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(ConnectionSurface, { ...props, key: 'connections' })
}
