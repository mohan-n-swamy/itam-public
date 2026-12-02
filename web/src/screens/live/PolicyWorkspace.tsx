// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { parsePolicyHistory, parsePolicyRead, policyDialsFacts, policyDialsSubtitle, policyFailure, policyPublishBody, policyPublishForm,
  policyRevertBody, policyRevertForm, policyValueText, type PolicyDial as PolicyReadDial, type PolicyHistoryItem } from './policy-content'
// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import type { PolicyVersion } from '../../../../src/services/policy-publication'

type Mode = 'dials' | 'publish' | 'history' | 'version' | 'revert' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  current: PolicyVersion | null; head: PolicyVersion | null; dials: readonly PolicyReadDial[]; dialId: string | null;
  history: readonly PolicyHistoryItem[]; nextCursor: number | null; source: PolicyHistoryItem | null;
  values: FormValues; receipt: PolicyVersion | null; needsRefresh: boolean }
type Attempt = { body: string; key: string }
const when = (value: string): string => value ?? 'Not recorded'

function PolicySurface({ csrfToken, readOnly = false, onSessionExpired }: { csrfToken: string; readOnly?: boolean; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'dials', status: 'loading', message: '', current: null, head: null,
    dials: [], dialId: null, history: [], nextCursor: null, source: null, values: {}, receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: policyFailure(error) }) }

  const readPolicy = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'dials', dialId: null, history: [], nextCursor: null, source: null, receipt: null, needsRefresh: false })
    try { const page = parsePolicyRead(await workflowJson('/api/policy', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ current: page.current, head: page.head, dials: page.dials, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readPolicy(); return () => active.current?.abort() }, [])

  const readHistory = async (before?: number) => {
    if (saving.current || pending.current) return
    const c = begin(); if (!before) update({ mode: 'history', history: [], nextCursor: null, source: null, dialId: null })
    try { const query = before ? `?before=${before}` : ''
      const page = parsePolicyHistory(await workflowJson(`/api/policy/history${query}`, c.signal, onSessionExpired), before)
      c.signal.throwIfAborted(); update({ history: before ? [...current.current.history, ...page.items] : page.items,
        nextCursor: page.nextCursor, status: 'ready', message: '' }) }
    catch (error) { fail(error, c) }
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try { const payload = await workflowJson('/api/policy/publications', c.signal, onSessionExpired, { csrfToken, body: attempt.body })
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt: payload as PolicyVersion, status: 'success',
        message: 'Published. Reload the current policy to see the enforced version.', values: {} }) }
    catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh) return
    if (pending.current) { void write(pending.current); return }
    try { const key = crypto.randomUUID()
      const body = s.mode === 'publish' ? policyPublishBody(s.values, s.dials, s.current?.values ?? {}, s.head, key)
        : s.mode === 'revert' && s.source ? policyRevertBody(s.values, s.source, s.head, key) : null
      if (body) void write({ body, key }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the required fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' || id === 'retry-read') { void readPolicy(); return }
    if (id === 'publish' && !readOnly && s.dials.some(dial => dial.can_edit)) { active.current?.abort(); update({ mode: 'publish', values: {}, status: 'ready', message: '', needsRefresh: false }); return }
    if (id === 'history') { void readHistory(); return }
    if (id === 'more-history' && s.nextCursor) { void readHistory(s.nextCursor); return }
    if (id === 'revert' && s.source && !readOnly && s.dials.some(dial => dial.can_edit)) { active.current?.abort(); update({ mode: 'revert', values: Object.fromEntries(Object.keys(s.source.changes).map(key => [`revert_${key}`, true])), status: 'ready', message: '', needsRefresh: false }); return }
  }
  const s = state
  const canEdit = s.dials.some(dial => dial.can_edit)
  const canWrite = canEdit && !readOnly
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh) actions.push(action('reload', 'Reload current policy', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current policy', true))
  else if (s.mode === 'publish' || s.mode === 'revert') {
    actions.push(action('submit', 'Publish', true))
    if (s.status === 'error') actions.push(action('reload', 'Reload current policy'))
  } else if (s.mode === 'version' && canWrite) actions.push(action('revert', 'Revert selected keys from this version'))
  if (s.mode === 'dials') { if (canWrite) actions.push(action('publish', 'Publish a change')); actions.push(action('history', 'Version history')) }
  if (s.mode === 'history' && s.nextCursor) actions.push(action('more-history', 'Load more history'))
  if (s.status === 'error' && !pending.current && !s.needsRefresh && s.mode !== 'publish' && s.mode !== 'revert') actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'publish' ? policyPublishForm(s.dials, s.values, s.current?.values ?? {})
    : s.mode === 'revert' && s.source ? policyRevertForm(s.source, s.values) : []
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const source = s.source
  const facts = s.mode === 'receipt' && s.receipt ? [
    { label: 'Version ID', value: s.receipt.version_id }, { label: 'Publication number', value: String(s.receipt.publication_number) },
    { label: 'Effective on', value: s.receipt.effective_on }, { label: 'Effective at', value: when(s.receipt.effective_at) },
    { label: 'Published at', value: when(s.receipt.published_at) }, { label: 'Published by', value: s.receipt.published_by },
    { label: 'Reason', value: s.receipt.reason }, { label: 'Audit event ID', value: s.receipt.audit_event_id },
  ] : s.mode === 'version' && source ? [
    { label: 'Version ID', value: source.version_id }, { label: 'Publication number', value: String(source.publication_number) },
    { label: 'Effective on', value: source.effective_on }, { label: 'Published at', value: when(source.published_at) },
    { label: 'Published by', value: source.published_by }, { label: 'Reason', value: source.reason },
    ...Object.entries(source.changes).map(([key, change]) => ({ label: key, value: `${policyValueText(change.before)} → ${policyValueText(change.after)}` })),
  ] : s.mode === 'dials' && s.status !== 'loading' ? policyDialsFacts({ current: s.current, head: s.head, dials: s.dials }) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'history' ? 'list' : s.mode === 'publish' || s.mode === 'revert' ? 'form' : 'detail',
    title: s.mode === 'publish' ? 'Publish a policy change' : s.mode === 'revert' ? 'Revert policy dials'
      : s.mode === 'receipt' ? 'Published policy version' : s.mode === 'version' && source ? `Policy publication ${source.publication_number}`
      : s.mode === 'history' ? 'Policy version history' : 'IT policy administration',
    subtitle: s.mode === 'dials' ? policyDialsSubtitle({ current: s.current, head: s.head, dials: s.dials }, canEdit, s.status === 'ready', readOnly)
      : s.mode === 'history' ? `${s.history.length} publications loaded.` : '',
    status: s.status, message: s.message, columns: ['Publication', 'Effective on', 'Published at', 'Published by', 'Reason'], openText: 'Open version',
    emptyMessage: s.mode === 'history' ? 'No further policy publications were returned.' : 'No published policy version exists yet. The initial policy import creates the first publication.',
    rows: s.mode === 'history' ? s.history.map(item => ({ id: item.version_id, cells: [String(item.publication_number), item.effective_on,
      item.published_at, item.published_by, item.reason] as const })) : [],
    facts: s.mode === 'history' ? [] : facts,
    sections, actions,
    onOpenRecord: id => { const found = current.current.history.find(item => item.version_id === id)
      if (found && !saving.current && !pending.current) update({ mode: 'version', source: found, status: 'ready', message: '' }) },
    onAction,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh)
        update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'publish' || s.mode === 'revert' ? submit : undefined,
    onBack: s.mode !== 'dials' && !pending.current && !saving.current ? () => {
      if (current.current.mode === 'version') void readHistory()
      else void readPolicy() } : undefined,
    onRefresh: s.mode === 'dials' ? () => { void readPolicy() } : undefined,
  })
}

export default function PolicyWorkspace(props: { csrfToken: string; readOnly?: boolean; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(PolicySurface, props)
}
