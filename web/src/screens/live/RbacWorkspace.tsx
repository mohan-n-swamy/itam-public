import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError, object, instant } from './workflow-api'
import { parseEstatePage } from './estate-read'
import { parseRbacPage, rbacFailure, rbacListSubtitle, rbacRowId, type RbacGrantRow, type RbacRead } from './rbac-content'

type Mode = 'list' | 'detail' | 'grant' | 'revoke' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  page: RbacRead | null; grant: RbacGrantRow | null; values: FormValues; receipt: Record<string, unknown> | null;
  people: { value: string; label: string }[]; cursor: string | null; peopleQuery: string; needsRefresh: boolean }
type Attempt = { path: string; body: string }

export default function RbacWorkspace({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', page: null, grant: null,
    values: {}, receipt: null, people: [], cursor: null, peopleQuery: '', needsRefresh: false })
  const current = React.useRef(state), active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false), pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: rbacFailure(error) }) }
  const readPage = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', page: null, grant: null, needsRefresh: false })
    try { const page = parseRbacPage(await workflowJson('/api/rbac/grants', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ page, status: 'ready' }) } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readPage(); return () => active.current?.abort() }, [])
  const people = async (more = false) => {
    if (saving.current || pending.current || current.current.mode !== 'grant') return
    const s = current.current, search = more ? s.peopleQuery : String(s.values.search ?? '').trim(), cursor = more ? s.cursor : null
    const c = begin(); if (!more) update({ people: [], values: { ...s.values, person_id: '' } })
    const q = new URLSearchParams({ status: 'active', limit: '25' }); if (search) q.set('q', search); if (cursor) q.set('after', cursor)
    try { const page = parseEstatePage(await workflowJson(`/api/people?${q}`, c.signal, onSessionExpired), 'people', cursor ?? undefined)
      const entries = page.items.map(p => ({ value: p.id, label: `${p.title} · ${p.cells[1]}` }))
      c.signal.throwIfAborted(); update({ people: more ? [...s.people, ...entries] : entries, cursor: page.nextCursor, peopleQuery: search,
        status: 'ready', message: entries.length ? '' : 'No active people matched.' }) } catch (error) { fail(error, c) }
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try { const receipt = object(await workflowJson(attempt.path, c.signal, onSessionExpired, { csrfToken, body: attempt.body }))
      const sent = JSON.parse(attempt.body)
      if (receipt.idempotency_key !== sent.idempotency_key || receipt.person_id !== sent.person_id || receipt.role_code !== sent.role_code
        || receipt.operation !== (attempt.path.endsWith('revocations') ? 'revoke' : 'grant') || !instant(receipt.granted_at)
        || typeof receipt.audit_event_id !== 'string') throw Error('The operation receipt could not be verified. Retry the same attempt.')
      c.signal.throwIfAborted(); pending.current = null; update({ mode: 'receipt', receipt, status: 'success', message: 'Access change recorded. Reload grants to see current access.' })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: true }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh) return
    if (pending.current) { void write(pending.current); return }
    if (!s.page?.can_administer || !s.page.writes_available || !['grant', 'revoke'].includes(s.mode)) return
    const person = s.mode === 'revoke' ? s.grant?.person_id : String(s.values.person_id ?? '')
    const role = s.mode === 'revoke' ? s.grant?.role_code : Number(s.values.role_code)
    const reason = String(s.values.reason ?? '').trim()
    if (!person || !role || !reason || (s.mode === 'grant' && (!s.people.some(p => p.value === person)
      || !s.page.role_options?.some(r => r.role_code === role)))) { update({ status: 'error', message: 'Choose an employee, role and reason.' }); return }
    void write({ path: s.mode === 'grant' ? '/api/rbac/grants' : '/api/rbac/revocations',
      body: JSON.stringify({ idempotency_key: crypto.randomUUID(), person_id: person, role_code: role, reason }) })
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' || id === 'retry-read') { void readPage(); return }
    if (id === 'search-people' || id === 'more-people') { void people(id === 'more-people'); return }
    if ((id === 'grant' || id === 'revoke') && s.page?.can_administer && s.page.writes_available
      && (id === 'grant' || s.grant?.state === 'active')) update({ mode: id, status: 'ready', values: {}, people: [], cursor: null, needsRefresh: false, message: '' })
  }
  const s = state, grant = s.grant, canWrite = s.page?.can_administer && s.page.writes_available
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh || s.mode === 'receipt') actions.push(action('reload', 'Reload grants', true))
  else if (s.mode === 'grant' || s.mode === 'revoke') {
    if (s.mode === 'grant') { actions.push(action('search-people', 'Find employee')); if (s.cursor) actions.push(action('more-people', 'More matches')) }
    actions.push(action('submit', s.mode === 'grant' ? 'Grant role' : 'Revoke role', true))
  } else {
    if (s.mode === 'list' && canWrite) actions.push(action('grant', 'Grant a role'))
    if (s.mode === 'detail' && canWrite && grant?.state === 'active') actions.push(action('revoke', 'Revoke this role'))
    if (s.status === 'error') actions.push(action('retry-read', 'Retry read'))
  }
  const form = s.mode === 'grant' || s.mode === 'revoke'
  const fields = form ? [
    ...(s.mode === 'grant' ? [field(s.values, 'search', 'Search employee', 'text', { help: 'Name, email or employee ID. Choose Find employee.' }),
      field(s.values, 'person_id', 'Employee', 'select', { required: true, options: [{ value: '', label: 'Choose an active employee' }, ...s.people] }),
      field(s.values, 'role_code', 'Role', 'select', { required: true, options: [{ value: '', label: 'Choose a role' }, ...(s.page?.role_options ?? []).map(r => ({ value: String(r.role_code), label: r.role }))] })] : []),
    field(s.values, 'reason', 'Reason', 'textarea', { required: true })
  ].map(f => ({ ...f, readOnly: f.readOnly || !!pending.current || s.needsRefresh })) : []
  const facts = grant && (s.mode === 'detail' || s.mode === 'revoke') ? [
    { label: 'Person', value: `${grant.name} · ${grant.email ?? grant.person_id}` }, { label: 'Role', value: grant.role },
    { label: 'Granted at', value: grant.granted_at }, { label: 'Revoked at', value: grant.revoked_at ?? 'Not revoked' },
    { label: 'Grant authority', value: grant.authority }
  ] : s.mode === 'receipt' && s.receipt ? Object.entries(s.receipt).map(([label, value]) => ({ label, value: String(value ?? 'Not applicable') })) : []
  return React.createElement(RecordContent, { view: s.mode === 'list' ? 'list' : form ? 'form' : 'detail',
    title: s.mode === 'grant' ? 'Grant access role' : s.mode === 'revoke' ? 'Revoke access role' : 'Access administration',
    subtitle: s.mode === 'list' && s.page ? rbacListSubtitle(s.page, s.status === 'ready') : 'Roles apply across ITAM and have no automatic expiry.',
    status: s.status, message: s.message, columns: ['Person', 'Role', 'State', 'Granted at', 'Revoked at'], openText: 'Open grant', emptyMessage: 'No grant records were returned.',
    rows: (s.page?.grants ?? []).map(row => ({ id: rbacRowId(row), cells: [`${row.name} (${row.person_id})`, `${row.role_code} · ${row.role}`, row.state, row.granted_at, row.revoked_at ?? '—'] as const })),
    facts, sections: form ? [{ id: 'access-change', title: s.mode === 'grant' ? 'New role grant' : 'Confirm revocation', description: s.mode === 'revoke' && grant ? `Remove ${grant.role} from ${grant.name}. Existing grant history is retained.` : '', fields }] : [], actions,
    onOpenRecord: id => { const found = current.current.page?.grants.find(row => rbacRowId(row) === id)
      if (found && !saving.current && !pending.current) update({ mode: 'detail', grant: found, status: 'ready', message: '' }) },
    onAction, onSubmit: form ? submit : undefined,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => { if (!saving.current) update({ values: { ...current.current.values, [id]: value } }) },
    onBack: s.mode !== 'list' && !saving.current && !pending.current ? () => { void readPage() } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readPage() } : undefined })
}
