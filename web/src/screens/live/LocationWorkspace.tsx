// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateShown, estateWhen, parseEstatePage } from './estate-read'
import {
  parseGovernancePage, parseLocationGovernance, parseLocationReceipt, locationBody, locationFailure,
  locationForm, locationOperation, LOCATION_LABELS, type LocationGovernance, type LocationOperation,
  type LocationOptions, type LocationReceipt,
} from './location-content'

type Mode = 'list' | 'detail' | 'operation' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: LocationGovernance[]; nextCursor: string | null; record: LocationGovernance | null; operation: LocationOperation | null;
  values: FormValues; options: LocationOptions; peopleCursor: string | null; peopleQuery: string;
  receipt: LocationReceipt | null; needsRefresh: boolean }
type Attempt = { operation: LocationOperation; key: string; body: string; target: LocationGovernance }
const lifecycle = (code: number | null, alias: string | null): string => code === null
  ? 'No governance lifecycle event recorded' : [String(code).padStart(4, '0'), alias ?? 'unlabeled code'].join(' · ')
const factsFor = (l: LocationGovernance) => [
  { label: 'Location ID', value: l.location_id }, { label: 'Name', value: l.name }, { label: 'City', value: l.city },
  { label: 'Active (intake/custody boolean)', value: estateShown(l.active) },
  { label: 'Accountable owner', value: l.accountable_person_name || l.accountable_person_id || 'No accountable owner recorded' },
  { label: 'Governance lifecycle', value: lifecycle(l.lifecycle_state_code, l.lifecycle_state_alias) },
  { label: 'Lifecycle since', value: l.lifecycle_since ? estateWhen(l.lifecycle_since) : 'Not recorded' },
  { label: 'Current governance event', value: l.latest_event_id ?? 'None recorded yet' }, // rigor: small — lane slice
  { label: 'Active recorded holdings', value: l.active_hold_assets.length ? `${l.active_hold_assets.length} asset(s): ${l.active_hold_assets.join(', ')}` : 'None' },
]
// rigor: small — lane slice. SCREEN-LIST § S30: 10 Provisional → 20 Active
// ↔ 30 Inactive → 50 Archived on closure — close is reachable from 30 only.
const operationsFor = (l: LocationGovernance): LocationOperation[] => {
  const code = l.lifecycle_state_code
  if (code === 50) return []
  if (code === 20) return ['set_accountable_owner', 'deactivate']
  if (code === 30) return ['set_accountable_owner', 'activate', 'close']
  return ['set_accountable_owner', 'activate']
}

function LocationSurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], nextCursor: null,
    record: null, operation: null, values: {}, options: { people: [] }, peopleCursor: null, peopleQuery: '', receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: locationFailure(error) }) }

  const readList = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', rows: [], nextCursor: null, record: null, receipt: null, operation: null, needsRefresh: false })
    try { const page = parseGovernancePage(await workflowJson('/api/locations/governance?limit=50', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ rows: page.rows, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDetail = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', record: null, receipt: null, operation: null, values: {}, needsRefresh: false })
    try { const record = parseLocationGovernance(await workflowJson(`/api/locations/${encodeURIComponent(id)}/governance`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const people = async (more = false) => {
    if (saving.current || pending.current || current.current.operation !== 'set_accountable_owner') return
    const before = current.current; const search = more ? before.peopleQuery : String(before.values.owner_search ?? '').trim()
    const cursor = more ? before.peopleCursor : null
    const c = begin(); if (!more) update({ values: { ...before.values, accountable_person_id: '' }, options: { people: [] } })
    const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search); if (cursor) query.set('after', cursor)
    try {
      const page = parseEstatePage(await workflowJson(`/api/people?${query}`, c.signal, onSessionExpired), 'people', cursor ?? undefined)
      const entries = page.items.map(person => ({ value: person.id, label: `${person.title} · ${person.cells[1]} · ${person.cells[4]}` }))
      const options = more ? [...before.options.people, ...entries] : entries
      if (new Set(options.map(option => option.value)).size !== options.length) throw Error('Duplicate owner options')
      c.signal.throwIfAborted(); update({ options: { people: options }, peopleCursor: page.nextCursor, peopleQuery: search, status: 'ready',
        message: options.length ? '' : 'No active people matched this search.' })
    } catch (error) { fail(error, c) }
  }
  const openOperation = (operation: LocationOperation) => {
    const record = current.current.record
    if (saving.current || pending.current || !record || !operationsFor(record).includes(operation)) return
    active.current?.abort()
    update({ mode: 'operation', operation, values: {}, options: { people: [] }, peopleCursor: null, peopleQuery: '', status: 'ready', message: '', needsRefresh: false })
    if (operation === 'set_accountable_owner') void people()
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseLocationReceipt(await workflowJson('/api/locations/commands', c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.operation, attempt.key)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt; reload the location for its current governance.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh || !s.operation || !s.record) return
    if (pending.current) { void write(pending.current); return }
    try { const key = crypto.randomUUID()
      const body = locationBody(s.operation, s.values, key, s.record, s.options)
      void write({ operation: s.operation, key, body, target: s.record }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the operation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && s.record) { void readDetail(s.record.location_id); return }
    if (id === 'retry-read') { if (s.mode === 'operation' && s.operation) void openOperation(s.operation)
      else if (s.mode === 'detail' && s.record) void readDetail(s.record.location_id)
      else void readList(); return }
    if (id === 'find-owner') { void people(); return }
    if (id === 'more-owners' && s.peopleCursor) { void people(true); return }
    if (id === 'next' && s.nextCursor) { void readList(); return }
    if (locationOperation(id)) void openOperation(id)
  }
  const s = state; const record = s.record
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && record) actions.push(action('reload', 'Reload current governance', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current governance', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', 'Confirm operation', true))
    if (s.operation === 'set_accountable_owner') { actions.push(action('find-owner', 'Find owner')); if (s.peopleCursor) actions.push(action('more-owners', 'Load more people')) }
    if (s.status === 'error') actions.push(action('reload', 'Reload current governance'))
  } else if (s.mode === 'detail' && record) actions.push(...operationsFor(record).map(op => action(op, LOCATION_LABELS[op])))
  else if (s.mode === 'list' && s.nextCursor) actions.push(action('next', 'Refresh list'))
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'operation' && s.operation ? locationForm(s.operation, s.values, s.options) : []
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Location ID', value: receipt.location_id },
    { label: 'Recorded operation', value: LOCATION_LABELS[receipt.operation] }, { label: 'Audit event ID', value: receipt.audit_event_id },
  ] : record && (s.mode === 'detail' || s.mode === 'operation') ? factsFor(record) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'operation' ? 'form' : 'detail',
    title: s.mode === 'operation' && s.operation ? LOCATION_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved location governance operation'
      : s.mode === 'detail' && record ? `${record.name} · ${record.city}` : 'Locations and cities — governance',
    subtitle: s.mode === 'list' ? `Accountable ownership and lifecycle writes; broad stock views live in Estate. ${s.status === 'ready' ? `${s.rows.length} locations on this page.` : ''}` : '',
    status: s.status, message: s.message, columns: ['Location', 'City', 'Accountable owner', 'Lifecycle', 'Active holdings'], openText: 'Open location',
    emptyMessage: 'No locations returned by this read. Stock and detail views are provided by Estate; this workspace owns governance writes.',
    rows: s.rows.map(row => ({ id: row.location_id, cells: [row.name, row.city,
      row.accountable_person_name || row.accountable_person_id || 'Not recorded',
      lifecycle(row.lifecycle_state_code, row.lifecycle_state_alias), String(row.active_hold_assets.length)] as const })),
    facts, sections, actions, onOpenRecord: id => { void readDetail(id) }, onAction,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh)
        update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'operation' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if (current.current.mode === 'operation' && current.current.record) void readDetail(current.current.record.location_id)
      else void readList() } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList() }
      : s.mode === 'detail' && record ? () => { void readDetail(record.location_id) } : undefined,
  })
}
export default function LocationWorkspace(props: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(LocationSurface, { ...props, key: 'location-governance' })
}
