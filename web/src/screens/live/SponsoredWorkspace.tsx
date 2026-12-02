// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateShown, estateWhen, parseEstatePage } from './estate-read'
import {
  parseSponsoredPage, parseSponsoredPerson, parseSponsoredReceipt, sponsoredBody, sponsoredFailure,
  sponsoredForm, sponsoredOperation, SPONSORED_LABELS, type SponsoredOperation, type SponsoredOptions,
  type SponsoredPerson, type SponsoredReceipt,
} from './sponsored-content'

type Mode = 'list' | 'detail' | 'operation' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: SponsoredPerson[]; today: string; nextCursor: string | null;
  record: SponsoredPerson | null; operation: SponsoredOperation | null; values: FormValues; options: SponsoredOptions;
  peopleCursor: string | null; peopleQuery: string; receipt: SponsoredReceipt | null; needsRefresh: boolean }
type Attempt = { operation: SponsoredOperation; key: string; body: string; target: SponsoredPerson | null }
const stateCode = (code: number, alias?: string | null) => [String(code).padStart(4, '0'), alias].filter(Boolean).join(' · ')
const expiryLabel = (person: SponsoredPerson): string => person.expiry_status === 'passed'
  ? `End date passed ${Math.abs(person.days_to_end)} day(s) ago — manual leaver event due`
  : `${person.days_to_end} day(s) to end date`
const factsFor = (p: SponsoredPerson) => [
  { label: 'Full name', value: p.full_name }, { label: 'Company email', value: estateShown(p.company_email) },
  { label: 'Cost centre', value: estateShown(p.cost_centre) },
  { label: 'Sponsor', value: p.sponsor_name || p.sponsor_person_id },
  { label: 'Sponsor status (live read)', value: estateShown(p.sponsor_status) },
  { label: 'Sponsor exit date', value: estateShown(p.sponsor_date_of_exit) },
  { label: 'End date', value: p.end_date }, { label: 'Expiry', value: expiryLabel(p) },
  { label: 'State', value: stateCode(p.state_code, p.state_alias) },
  { label: 'Current event', value: p.latest_event_id }, { label: 'Registered at', value: estateWhen(p.recorded_at) },
]
// SCREEN-LIST § Entity A: only 20 (Active) is the manual-leaver's stated
// source state; 30 (Inactive) has no leaver edge and offers activate only.
// rigor: small — glm-places lane slice (see rigor-lane.md).
const operationsFor = (p: SponsoredPerson): SponsoredOperation[] => p.state_code === 50 ? []
  : p.state_code === 10 ? ['activate']
  : p.state_code === 20 ? ['deactivate', 'manual_leaver'] : ['activate']

function SponsoredSurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], today: '',
    nextCursor: null, record: null, operation: null, values: {}, options: { people: [] }, peopleCursor: null, peopleQuery: '',
    receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const listCursors = React.useRef<Array<string | undefined>>([undefined])
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: sponsoredFailure(error) }) }

  const readList = async (cursors = listCursors.current) => {
    if (saving.current || pending.current) return
    listCursors.current = cursors
    const after = cursors[cursors.length - 1]
    const query = new URLSearchParams({ limit: '50' }); if (after) query.set('after', after)
    const c = begin(); update({ mode: 'list', rows: [], nextCursor: null, record: null, receipt: null, operation: null, needsRefresh: false })
    try { const page = parseSponsoredPage(await workflowJson('/api/sponsored/people?' + query, c.signal, onSessionExpired), after)
      c.signal.throwIfAborted(); update({ rows: page.rows, today: page.today, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDetail = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', record: null, receipt: null, operation: null, values: {}, needsRefresh: false })
    try { const record = parseSponsoredPerson(await workflowJson(`/api/sponsored/people/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const people = async (more = false) => {
    if (saving.current || pending.current || current.current.operation !== 'register') return
    const before = current.current; const search = more ? before.peopleQuery : String(before.values.sponsor_search ?? '').trim()
    const cursor = more ? before.peopleCursor : null
    const c = begin(); if (!more) update({ values: { ...before.values, sponsor_person_id: '' }, options: { people: [] } })
    const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search); if (cursor) query.set('after', cursor)
    try {
      const page = parseEstatePage(await workflowJson(`/api/people?${query}`, c.signal, onSessionExpired), 'people', cursor ?? undefined)
      const entries = page.items.map(person => ({ value: person.id, label: `${person.title} · ${person.cells[1]} · ${person.cells[4]}` }))
      const options = more ? [...before.options.people, ...entries] : entries
      if (new Set(options.map(option => option.value)).size !== options.length) throw Error('Duplicate sponsor options')
      c.signal.throwIfAborted(); update({ options: { people: options }, peopleCursor: page.nextCursor, peopleQuery: search, status: 'ready',
        message: options.length ? '' : 'No active people matched this search.' })
    } catch (error) { fail(error, c) }
  }
  const openOperation = (operation: SponsoredOperation) => {
    const record = current.current.record
    if (saving.current || pending.current || !record?.latest_event_id) return
    if (!operationsFor(record).includes(operation)) return
    active.current?.abort()
    update({ mode: 'operation', operation, values: {}, options: { people: [] }, peopleCursor: null, peopleQuery: '', status: 'ready', message: '', needsRefresh: false })
    if (operation === 'register') void people()
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseSponsoredReceipt(await workflowJson('/api/sponsored/commands', c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.operation, attempt.key)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt; reload the record for its current state.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh || !s.operation) return
    if (pending.current) { void write(pending.current); return }
    try { const key = crypto.randomUUID()
      // rigor: small — lane slice. register is an operation, not a mode; the
      // form is shown in 'operation' mode with s.operation === 'register'.
      const body = sponsoredBody(s.operation, s.values, key, s.operation === 'register' ? null : s.record, s.options)
      void write({ operation: s.operation, key, body, target: s.operation === 'register' ? null : s.record }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the operation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && s.record) { void readDetail(s.record.sponsored_person_id); return }
    if (id === 'retry-read') { if (s.mode === 'operation' && s.operation) void openOperation(s.operation)
      else if (s.mode === 'detail' && s.record) void readDetail(s.record.sponsored_person_id)
      else void readList(); return }
    if (id === 'register') { active.current?.abort(); update({ mode: 'operation', operation: 'register', record: null, values: {}, status: 'ready', message: '', needsRefresh: false }); void people(); return }
    if (id === 'find-sponsor') { void people(); return }
    if (id === 'more-sponsors' && s.peopleCursor) { void people(true); return }
    if (id === 'next' && s.nextCursor && !listCursors.current.includes(s.nextCursor)) { void readList([...listCursors.current, s.nextCursor]); return }
    if (id === 'previous' && listCursors.current.length > 1) { void readList(listCursors.current.slice(0, -1)); return }
    if (sponsoredOperation(id)) void openOperation(id)
  }
  const s = state; const record = s.record
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && record) actions.push(action('reload', 'Reload current record', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current record', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', 'Confirm operation', true))
    if (s.operation === 'register') { actions.push(action('find-sponsor', 'Find sponsor')); if (s.peopleCursor) actions.push(action('more-sponsors', 'Load more people')) }
    if (s.status === 'error') actions.push(action('reload', 'Reload current record'))
  } else if (s.mode === 'detail' && record) actions.push(...operationsFor(record).map(op => action(op, SPONSORED_LABELS[op])))
  else if (s.mode === 'list') { actions.push(action('register', SPONSORED_LABELS.register));
    if (listCursors.current.length > 1) actions.push(action('previous', 'Previous page'))
    if (s.nextCursor) actions.push(action('next', 'Next page')) }
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'operation' && s.operation ? sponsoredForm(s.operation, s.values, s.options) : []
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Sponsored person ID', value: receipt.sponsored_person_id },
    { label: 'Recorded operation', value: SPONSORED_LABELS[receipt.operation] },
    { label: 'State at completion', value: stateCode(receipt.state_code) }, { label: 'Audit event ID', value: receipt.audit_event_id },
  ] : record && (s.mode === 'detail' || s.mode === 'operation') ? factsFor(record) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'operation' ? 'form' : 'detail',
    title: s.mode === 'operation' && s.operation ? SPONSORED_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved sponsored operation'
      : s.mode === 'detail' && record ? record.full_name : 'Sponsored people',
    subtitle: s.mode === 'list' ? `The population hrms cannot see. ${s.status === 'ready' ? `${s.rows.length} records on this page.` : ''}` : '',
    status: s.status, message: s.message, columns: ['Name', 'Sponsor', 'State', 'End date', 'Expiry'], openText: 'Open record',
    emptyMessage: 'No sponsored people are recorded. Register one with a named accountable sponsor and a mandatory end date.',
    rows: s.rows.map(row => ({ id: row.sponsored_person_id, cells: [row.full_name, row.sponsor_name || row.sponsor_person_id,
      stateCode(row.state_code, row.state_alias), row.end_date, expiryLabel(row)] as const })),
    facts, sections, actions, onOpenRecord: id => { void readDetail(id) }, onAction,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh)
        update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'operation' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if (current.current.mode === 'operation' && current.current.record) void readDetail(current.current.record.sponsored_person_id)
      else void readList() } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList() }
      : s.mode === 'detail' && record ? () => { void readDetail(record.sponsored_person_id) } : undefined,
  })
}
// rigor: small — glm-places lane slice (see file header).
export default function SponsoredWorkspace(props: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(SponsoredSurface, { ...props, key: 'sponsored' })
}
