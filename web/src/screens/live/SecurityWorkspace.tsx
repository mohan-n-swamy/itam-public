// rigor: small — swarm-governed slice; see security-console-routes.ts header.
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { object, uuid, workflowJson, WorkflowError } from './workflow-api'
import { parseAssetRecord } from './asset-detail-read'
import { normaliseSerial } from '../../../../src/services/asset-registry'
import { estateShown, estateWhen } from './estate-read'
// rigor: small
import { SECURITY_LABELS, securityOperation, securityForm, securityBody, securityFailure, parseBarReasons,
  parseSecurityContext, parseSecurityPage, parseSecurityReceipt, type BarReasonOption, type SecurityContext, type SecurityOperation, type SecurityReceipt } from './security-content'

export type SecurityDestination = 'security-console'
type SecurityView = 'barred' | 'loss_open' | 'wipe_pending'
type Mode = 'list' | 'detail' | 'lookup' | 'operation' | 'receipt'
// rigor: small
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  listView: SecurityView; rows: SecurityContext[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null;
  assetId: string | null; context: SecurityContext | null; operation: SecurityOperation | null; values: FormValues;
  barReasons: BarReasonOption[]; receipt: SecurityReceipt | null; needsRefresh: boolean }
type Attempt = { assetId: string; operation: SecurityOperation; key: string; body: string }
const views: { id: SecurityView; label: string }[] = [
  { id: 'barred', label: 'Barred from re-issue' }, { id: 'loss_open', label: 'Lost or stolen (open)' }, { id: 'wipe_pending', label: 'Wipe pending' },
]
const stateCode = (code: number, alias?: string) => [String(code).padStart(4, '0'), alias].filter(Boolean).join(' · ')
const factsFor = (c: SecurityContext) => [
  { label: 'Asset ID', value: c.asset_id }, { label: 'Known serial', value: estateShown(c.serial_number) }, { label: 'Model', value: estateShown(c.model) },
  { label: 'Custody state', value: stateCode(c.state_code, c.state_alias) },
  { label: 'Current custodian', value: c.custodian_name || c.custodian_person_id || 'No person custodian recorded' },
  { label: 'Recorded location', value: c.location_name || c.custodian_location_id || 'No location custodian recorded' },
  { label: 'Bar state', value: stateCode(c.bar.bar_state_code, c.bar.bar_state_alias) },
  { label: 'Bar reason code', value: estateShown(c.bar.reason_code) }, { label: 'Bar event at', value: estateWhen(c.bar.event_at) },
  { label: 'Loss investigation state', value: c.loss_state === 'none' ? 'No open loss report' : c.loss_state === 'reported' ? 'Reported, awaiting investigation'
    : c.loss_state === 'investigated' ? 'Investigated, awaiting closure' : c.loss_state === 'closed'
    ? 'Closed unrecovered — still blocks reissue until physical recovery' : 'Loss event recorded with unpublished code — blocked until vocabulary is fixed' }, // rigor: small
  { label: 'Wipe evidence pending', value: estateShown(c.wipe_pending) },
]

function SecuritySurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  // rigor: small
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', listView: 'barred', rows: [],
    cursors: [null], pageIndex: 0, nextCursor: null, assetId: null, context: null, operation: null, values: {}, barReasons: [], receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: securityFailure(error) }) }

  const readList = async (listView = current.current.listView, pageIndex = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', listView, pageIndex, cursors, rows: [], nextCursor: null, assetId: null, context: null, receipt: null, operation: null, needsRefresh: false })
    const query = new URLSearchParams({ view: listView, limit: '50' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try { const page = parseSecurityPage(await workflowJson(`/api/security/assets?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      c.signal.throwIfAborted(); update({ rows: page.rows, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDetail = async (assetId: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', assetId, context: null, receipt: null, operation: null, values: {}, needsRefresh: false })
    try { const context = parseSecurityContext(await workflowJson(`/api/assets/${encodeURIComponent(assetId)}/security-context`, c.signal, onSessionExpired), assetId)
      c.signal.throwIfAborted(); update({ context, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  // rigor: small
  const openOperation = async (operation: SecurityOperation) => {
    const context = current.current.context
    if (saving.current || pending.current || !context?.allowed_operations.includes(operation)) return
    active.current?.abort(); update({ mode: 'operation', operation, values: {}, barReasons: [], status: 'ready', message: '', needsRefresh: false })
    if (operation !== 'bar_place') return
    const c = begin('ready')
    try { const reasons = parseBarReasons(await workflowJson('/api/security/bar-reasons', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ barReasons: reasons, status: 'ready',
        message: reasons.length ? '' : 'No bar reasons are published yet. This action is unavailable until they are.' }) }
    catch (error) { fail(error, c) }
  }
  const lookup = async () => {
    if (saving.current || pending.current) return
    const serial = normaliseSerial(String(current.current.values.lookup_serial ?? ''))
    if (!serial) { update({ status: 'error', message: 'Enter the serial observed on the device.' }); return }
    const c = begin()
    try {
      const payload = await workflowJson(`/api/assets/by-serial/${encodeURIComponent(serial)}`, c.signal, onSessionExpired)
      const id = object(payload).asset_id; if (!uuid(id)) throw Error('Invalid asset identity')
      const asset = parseAssetRecord(payload, id); if (normaliseSerial(asset.serial_number) !== serial) throw Error('Serial mismatch')
      c.signal.throwIfAborted(); void readDetail(id)
    } catch (error) { fail(error, c) }
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseSecurityReceipt(await workflowJson(`/api/assets/${encodeURIComponent(attempt.assetId)}/security`, c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.assetId, attempt.operation, attempt.key)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt; reload the asset for its current security state.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh) return
    if (s.mode === 'lookup') { void lookup(); return }
    if (pending.current) { void write(pending.current); return }
    if (!s.context || !s.operation) return
    try { const key = crypto.randomUUID(); const body = securityBody(s.context, s.operation, s.values, key, s.barReasons) // rigor: small
      void write({ assetId: s.context.asset_id, operation: s.operation, key, body }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the observation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && s.context) { void readDetail(s.context.asset_id); return }
    if (id === 'retry-read') { if (s.mode === 'detail' && s.assetId) void readDetail(s.assetId)
      else void readList(s.listView, s.pageIndex, s.cursors); return }
    if (id === 'lookup') { active.current?.abort(); update({ mode: 'lookup', values: {}, status: 'ready', message: '' }); return }
    if (views.some(v => v.id === id)) { void readList(id as SecurityView); return }
    if (id === 'next' && s.nextCursor) { void readList(s.listView, s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.listView, s.pageIndex - 1, s.cursors); return }
    if (securityOperation(id)) void openOperation(id) // rigor: small
  }
  const s = state; const context = s.context
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && context) actions.push(action('reload', 'Reload current security state', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current security state', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', 'Confirm operation', true))
    if (s.status === 'error') actions.push(action('reload', 'Reload current security state'))
  } else if (s.mode === 'lookup') actions.push(action('submit', 'Find asset', true))
  else if (s.mode === 'detail' && context) actions.push(...context.allowed_operations.map(op => action(op, SECURITY_LABELS[op])))
  else if (s.mode === 'list') {
    actions.push(action('lookup', 'Find asset by serial'))
    for (const v of views) if (v.id !== s.listView) actions.push(action(v.id, `Show ${v.label.toLowerCase()}`))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error' && !pending.current && !s.needsRefresh && s.mode !== 'lookup') actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'lookup' ? [{ id: 'security-lookup', title: 'Find a recorded asset', description: 'Read the serial on the physical device.',
    fields: [field(s.values, 'lookup_serial', 'Observed serial number', 'text', { required: true })] }]
    : s.mode === 'operation' && s.operation ? securityForm(s.operation, s.values, s.barReasons) : [] // rigor: small
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Asset ID', value: receipt.asset_id }, { label: 'Recorded operation', value: SECURITY_LABELS[receipt.operation] },
    { label: 'Bar state at completion', value: receipt.bar_state_alias }, { label: 'Gate event ID', value: receipt.gate_event_id }, { label: 'Audit event ID', value: receipt.audit_event_id },
  ] : context && (s.mode === 'detail' || s.mode === 'operation') ? factsFor(context) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'lookup' || s.mode === 'operation' ? 'form' : 'detail',
    title: s.mode === 'operation' && s.operation ? SECURITY_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved security operation'
      : s.mode === 'lookup' ? 'Find asset by serial' : s.mode === 'detail' && context ? context.serial_number || context.asset_id : 'Security console',
    subtitle: s.mode === 'list' ? `${views.find(v => v.id === s.listView)?.label}. ${s.status === 'ready' ? `${s.rows.length} records on this page.` : ''}` : '',
    status: s.status, message: s.message, columns: ['Serial or asset ID', 'Model', 'Custody state', 'Bar state', 'Loss state'], openText: 'Open asset',
    emptyMessage: 'No records were returned for this view. Choose another queue or find an asset by its recorded serial.',
    rows: s.rows.map(row => ({ id: row.asset_id, cells: [row.serial_number || row.asset_id, estateShown(row.model), stateCode(row.state_code, row.state_alias),
      row.bar.bar_state_alias, row.loss_state] as const })),
    facts, sections, actions, onOpenRecord: id => { void readDetail(id) }, onAction,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh)
        update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'lookup' || s.mode === 'operation' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if (current.current.mode === 'operation' && current.current.context) void readDetail(current.current.context.asset_id)
      else void readList(current.current.listView, current.current.pageIndex, current.current.cursors)
    } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList(s.listView, s.pageIndex, s.cursors) }
      : s.mode === 'detail' && context ? () => { void readDetail(context.asset_id) } : undefined,
  })
}

export default function SecurityWorkspace(props: { destination: SecurityDestination; csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(SecuritySurface, { csrfToken: props.csrfToken, onSessionExpired: props.onSessionExpired })
}
