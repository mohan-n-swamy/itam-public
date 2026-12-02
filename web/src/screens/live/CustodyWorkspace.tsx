import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { object, uuid, workflowJson, WorkflowError } from './workflow-api'
import { parseAssetRecord } from './asset-detail-read'
import { normaliseSerial } from '../../../../src/services/asset-registry'
import { parseLocations } from './intake-write'
import { estateShown, estateWhen, parseEstatePage } from './estate-read'
import RepairWorkspace from './RepairWorkspace'
import { CUSTODY_LABELS, custodyOperation, custodyForm, custodyBody, custodyFailure, needsLocations,
  parseCustodyContext, parseCustodyPage, parseCustodyReceipt, type CustodyContext, type CustodyOperation, type CustodyOptions, type CustodyReceipt, type LoanEntry } from './custody-content'

export type CustodyDestination = 'transfers' | 'loaner-pool' | 'returns-and-disposal'
type CustodyView = 'all' | 'transfers' | 'loaners' | 'returns'
type Mode = 'list' | 'detail' | 'lookup' | 'operation' | 'receipt'
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  listView: CustodyView; rows: CustodyContext[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null;
  assetId: string | null; context: CustodyContext | null; operation: CustodyOperation | null; values: FormValues; options: CustodyOptions;
  peopleCursor: string | null; peopleQuery: string; receipt: CustodyReceipt | null; needsRefresh: boolean }
type Attempt = { assetId: string; operation: CustodyOperation; key: string; body: string }
const titles: Record<CustodyDestination, string> = { transfers: 'Transfers', 'loaner-pool': 'Loaner pool', 'returns-and-disposal': 'Returns and disposal' }
const views: Record<CustodyDestination, CustodyView> = { transfers: 'transfers', 'loaner-pool': 'loaners', 'returns-and-disposal': 'returns' }
const stateCode = (code: number, alias?: string) => [String(code).padStart(4, '0'), alias].filter(Boolean).join(' · ')
const factsFor = (c: CustodyContext) => [
  { label: 'Asset ID', value: c.asset_id }, { label: 'Known serial', value: estateShown(c.serial_number) }, { label: 'Model', value: estateShown(c.model) },
  { label: 'Custody state', value: stateCode(c.state_code, c.state_alias) }, { label: 'Current movement', value: c.expected_movement_id },
  { label: 'Movement observed at', value: estateWhen(c.movement_at) }, { label: 'Current custodian', value: c.custodian_name || c.custodian_person_id || 'No person custodian recorded' },
  { label: 'Recorded location', value: c.location_name || c.custodian_location_id || 'No location custodian recorded' },
  { label: 'Loaner return by', value: estateShown(c.loaner_return_by) },
  // Fault-loaner linkage: read-only. The flag moves nothing and leaves the return-by date as it was set at issue.
  ...(c.loan_link ? [{ label: 'This loan covers', value: `${c.loan_link.kind === 'fault_report' ? 'Fault report' : 'Request'} ${c.loan_link.id}` },
    { label: 'Swap-back', value: c.loan_link.basis_landed_at ? `Due — the ${c.loan_link.kind === 'fault_report' ? 'faulted device came back' : 'requested device was issued'} ${estateWhen(c.loan_link.basis_landed_at)}`
      : c.loan_link.kind === 'fault_report' ? 'Not due — the faulted device has not come back from repair or to stock' : 'Not due — the requested device has not been issued' }] : []),
  { label: 'Recorded inspection grade', value: estateShown(c.inspection_grade) },
  { label: 'Evidence applies since', value: estateWhen(c.evidence_epoch_at) }, { label: 'Backup confirmed', value: estateShown(c.backup_confirmed) },
  { label: 'Wipe recorded', value: estateShown(c.wipe_attested) }, { label: 'Wipe verified', value: estateShown(c.wipe_verified) },
  { label: 'Recorded blockers', value: c.blockers.length ? c.blockers.join(', ') : 'No blockers returned by this read' },
  ...(c.transfer ? [{ label: 'Transfer source location ID', value: c.transfer.source_location_id }, { label: 'Transfer destination location ID', value: c.transfer.destination_location_id },
    { label: 'Carrier', value: c.transfer.carrier }, { label: 'Courier reference', value: c.transfer.courier_reference }, { label: 'Dispatched at', value: estateWhen(c.transfer.dispatched_at) }] : []),
]

// C67: canRecordRepairs (IT role 10) offers Repairs and warranty from Returns and disposal; the server re-decides.
// loanEntry: opened from a fault report or a request; the next loan_issue here carries that record's id and is fixed to its person.
type CustodyProps = { destination: CustodyDestination; csrfToken: string; onSessionExpired?: () => void; initialAssetId?: string; evidenceRef?: string; canRecordRepairs?: boolean; onOpenRepairs?: () => void; loanEntry?: LoanEntry }

function CustodySurface({ destination, csrfToken, onSessionExpired, initialAssetId, evidenceRef, canRecordRepairs, onOpenRepairs, loanEntry }: CustodyProps): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', listView: views[destination], rows: [],
    cursors: [null], pageIndex: 0, nextCursor: null, assetId: null, context: null, operation: null, values: {}, options: { locations: [], people: [] },
    peopleCursor: null, peopleQuery: '', receipt: null, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const loan = React.useRef(loanEntry) // cleared once a linked loan is saved, so a second loan is never silently bound to the same record
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: custodyFailure(error) }) }

  const readList = async (listView = current.current.listView, pageIndex = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', listView, pageIndex, cursors, rows: [], nextCursor: null, assetId: null, context: null, receipt: null, operation: null, needsRefresh: false })
    const query = new URLSearchParams({ view: listView, limit: '50' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try { const page = parseCustodyPage(await workflowJson(`/api/custody/assets?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      c.signal.throwIfAborted(); update({ rows: page.rows, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDetail = async (assetId: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', assetId, context: null, receipt: null, operation: null, values: {}, needsRefresh: false })
    try { const context = parseCustodyContext(await workflowJson(`/api/assets/${encodeURIComponent(assetId)}/custody-context`, c.signal, onSessionExpired), assetId)
      c.signal.throwIfAborted(); update({ context, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => {
    if (initialAssetId) void readDetail(initialAssetId).then(() => {
      if (!current.current.context || active.current?.signal.aborted) return
      update({ values: { evidence_ref: evidenceRef ?? '' } })
      const operation = current.current.context.allowed_operations.includes('loan_return') ? 'loan_return' : 'asset_return'
      void openOperation(operation, true)
    })
    else void readList()
    return () => active.current?.abort()
  }, [])

  const people = async (more = false) => {
    if (saving.current || pending.current || current.current.operation !== 'loan_issue' || loan.current) return
    const before = current.current; const search = more ? before.peopleQuery : String(before.values.borrower_search ?? '').trim()
    const cursor = more ? before.peopleCursor : null
    const c = begin(); if (!more) update({ values: { ...before.values, borrower_person_id: '' }, options: { ...before.options, people: [] } })
    const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search); if (cursor) query.set('after', cursor)
    try {
      const page = parseEstatePage(await workflowJson(`/api/people?${query}`, c.signal, onSessionExpired), 'people', cursor ?? undefined)
      const entries = page.items.map(person => ({ value: person.id, label: `${person.title} · ${person.cells[1]} · ${person.cells[4]}` }))
      const options = more ? [...before.options.people, ...entries] : entries
      if (new Set(options.map(option => option.value)).size !== options.length) throw Error('Duplicate borrower options')
      c.signal.throwIfAborted(); update({ options: { ...before.options, people: options }, peopleCursor: page.nextCursor, peopleQuery: search, status: 'ready',
        message: options.length ? '' : 'No active people matched this search.' })
    } catch (error) { fail(error, c) }
  }
  const openOperation = async (operation: CustodyOperation, keepValues = false) => {
    const context = current.current.context
    if (saving.current || pending.current || !context?.allowed_operations.includes(operation)) return
    active.current?.abort(); update({ mode: 'operation', operation, values: keepValues ? current.current.values : {}, options: { locations: [], people: [] }, peopleCursor: null, peopleQuery: '', status: 'ready', message: '', needsRefresh: false })
    if (operation === 'loan_issue' && loan.current) { const entry = loan.current
      update({ values: { ...(keepValues ? current.current.values : {}), borrower_person_id: entry.borrowerPersonId, evidence_ref: entry.label },
        options: { locations: [], people: [{ value: entry.borrowerPersonId, label: entry.borrowerPersonId }] } }); return }
    if (operation === 'loan_issue') { void people(); return }
    if (!needsLocations(operation)) return
    const c = begin()
    try { const locations = parseLocations(await workflowJson('/api/intake/locations', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ options: { locations: locations.map(location => ({ value: location.location_id, label: `${location.name} · ${location.city}` })), people: [] }, status: 'ready' }) }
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
      const receipt = parseCustodyReceipt(await workflowJson(`/api/assets/${encodeURIComponent(attempt.assetId)}/custody`, c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.assetId, attempt.operation, attempt.key)
      c.signal.throwIfAborted(); pending.current = null; if (attempt.operation === 'loan_issue') loan.current = undefined
      update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt; reload the asset for its current custody.', values: {} })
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
    try {
      if (evidenceRef && s.context.asset_id === initialAssetId && ['asset_return', 'loan_return'].includes(s.operation)) {
        if (!normaliseSerial(String(s.values.return_serial ?? '')) || normaliseSerial(String(s.values.return_serial)) !== normaliseSerial(s.context.serial_number ?? '')) throw Error('Read the serial on the returned device and match it to this asset.')
        if (s.values.return_received !== true) throw Error('Confirm that you physically received the old device.')
      }
      const key = crypto.randomUUID(); const values = evidenceRef && s.context.asset_id === initialAssetId && ['asset_return', 'loan_return'].includes(s.operation) ? { ...s.values, evidence_ref: evidenceRef } : s.values
      const body = custodyBody(s.context, s.operation, values, key, s.options, s.operation === 'loan_issue' ? loan.current : undefined)
      void write({ assetId: s.context.asset_id, operation: s.operation, key, body }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the observation fields.' }) }
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && s.context) { void readDetail(s.context.asset_id); return }
    if (id === 'retry-read') { if (s.mode === 'operation' && s.operation) void openOperation(s.operation, true)
      else if (s.mode === 'detail' && s.assetId) void readDetail(s.assetId)
      else void readList(s.listView, s.pageIndex, s.cursors); return }
    if (id === 'choose') { void readList('all'); return }
    if (id === 'repairs' && canRecordRepairs && destination === 'returns-and-disposal') { active.current?.abort(); onOpenRepairs?.(); return }
    if (id === 'current-view') { void readList(views[destination]); return }
    if (id === 'lookup') { active.current?.abort(); update({ mode: 'lookup', values: {}, status: 'ready', message: '' }); return }
    if (id === 'find-borrower') { void people(); return }
    if (id === 'more-borrowers' && s.peopleCursor) { void people(true); return }
    if (id === 'next' && s.nextCursor) { void readList(s.listView, s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.listView, s.pageIndex - 1, s.cursors); return }
    if (custodyOperation(id)) void openOperation(id)
  }
  const s = state; const context = s.context
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh && context) actions.push(action('reload', 'Reload current custody', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current custody', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', 'Confirm operation', true))
    if (s.operation === 'loan_issue' && !loan.current) { actions.push(action('find-borrower', 'Find borrower')); if (s.peopleCursor) actions.push(action('more-borrowers', 'Load more people')) }
    if (s.status === 'error') actions.push(action('reload', 'Reload current custody'))
  } else if (s.mode === 'lookup') actions.push(action('submit', 'Find asset', true))
  else if (s.mode === 'detail' && context) actions.push(...context.allowed_operations.map(op => action(op, CUSTODY_LABELS[op])))
  else if (s.mode === 'list') {
    actions.push(action('choose', 'Choose an asset'), action('lookup', 'Find asset by serial'))
    if (canRecordRepairs && destination === 'returns-and-disposal') actions.push(action('repairs', 'Repairs and warranty'))
    if (s.listView === 'all') actions.push(action('current-view', `Show ${titles[destination].toLowerCase()}`))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error' && !pending.current && !s.needsRefresh && s.mode !== 'lookup') actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'lookup' ? [{ id: 'custody-lookup', title: 'Find a recorded asset', description: 'Read the serial on the physical device.',
    fields: [field(s.values, 'lookup_serial', 'Observed serial number', 'text', { required: true })] }]
    : s.mode === 'operation' && s.operation ? custodyForm(s.operation, s.values, s.options, s.operation === 'loan_issue' ? loan.current : undefined) : []
  if (evidenceRef && s.context?.asset_id === initialAssetId && s.mode === 'operation' && ['asset_return', 'loan_return'].includes(s.operation ?? '')) {
    sections = sections.map(section => ({ ...section, fields: section.fields.map(f => f.id === 'evidence_ref' ? { ...f, readOnly: true } : f) }))
    sections.push({ id: 'replacement-return', title: 'Physical receipt of the old device', description: 'Receipt moves the device into quarantine. Inspection and wipe checks still apply before reuse.', fields: [
      field(s.values, 'return_serial', 'Observed serial number', 'text', { required: true }),
      field(s.values, 'return_received', 'I physically received this old device', 'checkbox', { required: true }),
    ] })
  }
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))
  const receipt = s.receipt
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Asset ID', value: receipt.asset_id }, { label: 'Recorded operation', value: CUSTODY_LABELS[receipt.operation] },
    { label: 'State at completion', value: stateCode(receipt.state_code) }, { label: 'Movement ID', value: estateShown(receipt.movement_id) },
    { label: 'Audit event ID', value: receipt.audit_event_id }, { label: 'Service event IDs', value: receipt.service_event_ids.join(', ') || 'None for this operation' },
    { label: 'Gate event IDs', value: receipt.gate_event_ids.join(', ') || 'None for this operation' }, { label: 'Loaner return by at completion', value: estateShown(receipt.loaner_return_by) },
  ] : context && (s.mode === 'detail' || s.mode === 'operation') ? factsFor(context) : []
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : s.mode === 'lookup' || s.mode === 'operation' ? 'form' : 'detail',
    title: s.mode === 'operation' && s.operation ? CUSTODY_LABELS[s.operation] : s.mode === 'receipt' ? 'Saved custody operation'
      : s.mode === 'lookup' ? 'Find asset by serial' : s.mode === 'detail' && context ? context.serial_number || context.asset_id : titles[destination],
    subtitle: s.mode === 'list' ? `${s.listView === 'all' ? 'All current custody records' : titles[destination]}. ${s.status === 'ready' ? `${s.rows.length} records on this page.` : ''}${loan.current ? ` Open a pool unit and choose Issue loaner: it will cover ${loan.current.label}.` : ''}` : '',
    status: s.status, message: s.message, columns: ['Serial or asset ID', 'Model', 'Custody state', 'Person or location', 'Loaner return by'], openText: 'Open asset',
    emptyMessage: 'No custody records were returned for this view. Choose an asset or find its recorded serial to begin an operation.',
    rows: s.rows.map(row => ({ id: row.asset_id, cells: [row.serial_number || row.asset_id, estateShown(row.model), stateCode(row.state_code, row.state_alias),
      row.custodian_name || row.location_name || row.custodian_person_id || row.custodian_location_id || 'Not recorded', estateShown(row.loaner_return_by)] as const })),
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

export default function CustodyWorkspace(props: CustodyProps): React.ReactElement {
  const [repairs, setRepairs] = React.useState(false)
  if (repairs && props.canRecordRepairs) return React.createElement(RepairWorkspace, { csrfToken: props.csrfToken, onSessionExpired: props.onSessionExpired, onBack: () => setRepairs(false) })
  return React.createElement(CustodySurface, { ...props, onOpenRepairs: () => setRepairs(true), key: `${props.destination}:${props.initialAssetId ?? "list"}:${props.loanEntry?.id ?? ""}` })
}
