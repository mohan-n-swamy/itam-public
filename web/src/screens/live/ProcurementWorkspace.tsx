import * as React from 'react'
import RecordContent from './RecordContent'
import DocumentPicker from './DocumentPicker'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { workflowJson, WorkflowError, object } from './workflow-api'
import { parseLocations } from './intake-write'
import { parseRequestList } from './request-read'
import { estateShown, estateWhen } from './estate-read'
import { type DocumentMetadata, type DocumentScope } from './document-content'
import { PROCUREMENT_COLUMNS, PROCUREMENT_LABELS, parseContractDetail, parseOwners, parseProcurementOrder, parseProcurementPage, parseProcurementReceipt, parseProcurementUnits, parseVendorDetail, procurementBody, procurementEmptyOptions,
  procurementFailure, procurementForm, procurementPath, type ProcurementKind, type ProcurementOperation, type ProcurementOptions, type ProcurementOrder, type ProcurementRecord, type ProcurementUnit } from './procurement-content'

export type ProcurementDestination = 'procurement-and-pos' | 'contracts-and-renewals' | 'vendors'
type Props = { destination: ProcurementDestination; roleCodes: readonly number[]; csrfToken: string; onSessionExpired?: () => void }
type Mode = 'list' | 'detail' | 'form' | 'document' | 'receipt' | 'units' | 'unit'
type State = { mode: Mode; status: 'loading' | 'saving' | 'ready' | 'error' | 'success'; message: string; kind: ProcurementKind; query: string; queryDraft: string;
  rows: ProcurementRecord[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null; computedAt: string | null;
  record: ProcurementRecord | null; order: ProcurementOrder | null; detailId: string | null; operation: ProcurementOperation | null; values: FormValues; lineCount: number;
  options: ProcurementOptions; optionCursors: Partial<Record<'vendors' | 'contracts' | 'owners', string | null>>; ownerQuery: string;
  document: DocumentMetadata | null; documentScope: DocumentScope | null; documentTypes: readonly number[];
  receipt: ReturnType<typeof parseProcurementReceipt> | null; needsRefresh: boolean; units: ProcurementUnit[]; unit: ProcurementUnit | null;
  unitCursors: (string | null)[]; unitPageIndex: number; unitNextCursor: string | null }
type Attempt = { path: string; key: string; body: string; operation: ProcurementOperation; boundId: string | null }
const kinds: Record<ProcurementDestination, ProcurementKind> = { 'procurement-and-pos': 'orders', 'contracts-and-renewals': 'contracts', vendors: 'vendors' }
const titles: Record<ProcurementKind, string> = { orders: 'Procurement and POs', vendors: 'Vendors', contracts: 'Contracts and renewals', skus: 'Hardware catalogue' }
const optionKinds = (operation: ProcurementOperation): ('vendors' | 'contracts' | 'skus' | 'owners' | 'locations' | 'requests')[] => operation === 'vendor_create' || operation === 'vendor_amend' ? ['owners']
  : operation === 'contract_create' ? ['vendors', 'owners'] : operation === 'order_create' ? ['vendors', 'contracts', 'skus', 'locations', 'requests'] : []

function ProcurementSurface({ destination, roleCodes, csrfToken, onSessionExpired }: Props): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', kind: kinds[destination], query: '', queryDraft: '', rows: [], cursors: [null], pageIndex: 0, nextCursor: null,
    computedAt: null, record: null, order: null, detailId: null, operation: null, values: {}, lineCount: 1, options: procurementEmptyOptions(), optionCursors: {}, ownerQuery: '',
    document: null, documentScope: null, documentTypes: [], receipt: null, needsRefresh: false, units: [], unit: null, unitCursors: [null], unitPageIndex: 0, unitNextCursor: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null); const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: procurementFailure(error) }) }
  const role = (code: number) => roleCodes.includes(code)
  const operator = role(10) || role(70)
  const permitted = (op: ProcurementOperation) => op === 'vendor_transition' || op === 'vendor_amend' ? role(90)
    : op.startsWith('contract_') || ['order_approve', 'order_cancel'].includes(op) ? role(40) : operator

  const readList = async (kind = current.current.kind, query = current.current.query, index = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', kind, query, ...(kind !== current.current.kind ? { queryDraft: query } : {}), pageIndex: index, cursors, nextCursor: null, rows: [], computedAt: null, record: null, order: null, detailId: null, operation: null, receipt: null, needsRefresh: false })
    const q = new URLSearchParams({ limit: '25' }); if (query) q.set('q', query); const cursor = cursors[index]; if (cursor) q.set('after', cursor)
    try { const p = parseProcurementPage(await workflowJson(`/api/procurement/${kind}?${q}`, c.signal, onSessionExpired), kind, cursor ?? undefined)
      c.signal.throwIfAborted(); update({ rows: p.items, nextCursor: p.nextCursor, computedAt: p.computedAt, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readOrder = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', detailId: id, record: null, order: null, operation: null, receipt: null, needsRefresh: false })
    try { const order = parseProcurementOrder(await workflowJson(`/api/procurement/orders/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record: order, order, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readVendor = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', detailId: id, record: null, order: null, operation: null, receipt: null, needsRefresh: false })
    try { const record = parseVendorDetail(await workflowJson(`/api/procurement/vendors/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readContract = async (id: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', detailId: id, record: null, order: null, operation: null, receipt: null, needsRefresh: false })
    try { const record = parseContractDetail(await workflowJson(`/api/procurement/contracts/${encodeURIComponent(id)}`, c.signal, onSessionExpired), id)
      c.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const readUnits = async (index = 0, cursors: (string | null)[] = [null]) => {
    const order = current.current.order; if (!order || saving.current || pending.current) return
    const c = begin(); update({ mode: 'units', units: [], unit: null, unitPageIndex: index, unitCursors: cursors, unitNextCursor: null })
    const q = new URLSearchParams({ limit: '25' }); const cursor = cursors[index]; if (cursor) q.set('after', cursor)
    try { const p = parseProcurementUnits(await workflowJson(`/api/procurement/orders/${order.id}/units?${q}`, c.signal, onSessionExpired), order, cursor ?? undefined)
      c.signal.throwIfAborted(); update({ units: p.items, unitNextCursor: p.nextCursor, computedAt: p.computedAt, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }

  const loadOptions = async (op: ProcurementOperation) => {
    const c = begin(); const wanted = optionKinds(op); const options = procurementEmptyOptions(); const optionCursors: State['optionCursors'] = {}
    try {
      const results = await Promise.all(wanted.map(async kind => {
        if (kind === 'locations') return { kind, value: parseLocations(await workflowJson('/api/intake/locations', c.signal, onSessionExpired)) }
        if (kind === 'requests') return { kind, value: parseRequestList(await workflowJson('/api/requests', c.signal, onSessionExpired)) }
        const payload = await workflowJson(`/api/procurement/${kind}?limit=100`, c.signal, onSessionExpired)
        return kind === 'owners' ? { kind, value: parseOwners(payload) } : { kind, value: parseProcurementPage(payload, kind) }
      }))
      for (const result of results) {
        if (result.kind === 'locations') options.locations = (result.value as ReturnType<typeof parseLocations>).map(r => ({ value: r.location_id, label: `${r.name} · ${r.city}` }))
        else if (result.kind === 'requests') options.requests = (result.value as ReturnType<typeof parseRequestList>).filter(r => r.stamp.request_state_code === 250 &&
          r.events.some(e => e.event_kind === 'approval' && object(e).approval_leg === 'finance' && !r.events.some(n => object(n).corrects_event_id === e.event_id)))
          .map(r => ({ value: r.request.request_id, label: `${r.request.request_ref || r.request.request_id} · ${r.requester.name} · SKU ${r.request.sku_code}` }))
        else if (result.kind === 'owners') { const p = result.value as ReturnType<typeof parseOwners>; options.owners = p.items; optionCursors.owners = p.nextCursor }
        else { const p = result.value as ReturnType<typeof parseProcurementPage>; options[result.kind] = p.items; if (result.kind !== 'skus') optionCursors[result.kind] = p.nextCursor }
      }
      c.signal.throwIfAborted(); update({ options, optionCursors, ownerQuery: '', status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const moreOptions = async (kind: 'vendors' | 'contracts' | 'owners', search = false) => {
    if (saving.current || pending.current) return
    const s = current.current; const cursor = search ? null : s.optionCursors[kind]; if (!search && !cursor) return
    const query = kind === 'owners' ? search ? String(s.values.owner_search ?? '').trim() : s.ownerQuery : ''
    const c = begin(); const q = new URLSearchParams({ limit: '100' }); if (cursor) q.set('after', cursor); if (query) q.set('q', query)
    try {
      const payload = await workflowJson(`/api/procurement/${kind}?${q}`, c.signal, onSessionExpired)
      if (kind === 'owners') {
        const p = parseOwners(payload, cursor ?? undefined); const owners = search ? p.items : [...s.options.owners, ...p.items]
        if (new Set(owners.map(o => o.value)).size !== owners.length) throw Error('Duplicate owner options')
        c.signal.throwIfAborted(); update({ options: { ...s.options, owners }, optionCursors: { ...s.optionCursors, owners: p.nextCursor }, ownerQuery: query,
          ...(search ? { values: { ...s.values, owner_person_id: '' } } : {}), status: 'ready', message: owners.length ? '' : 'No active owners matched this search.' })
      } else {
        const p = parseProcurementPage(payload, kind, cursor ?? undefined); const rows = [...s.options[kind], ...p.items]
        if (new Set(rows.map(r => r.id)).size !== rows.length) throw Error('Duplicate procurement options')
        c.signal.throwIfAborted(); update({ options: { ...s.options, [kind]: rows }, optionCursors: { ...s.optionCursors, [kind]: p.nextCursor }, status: 'ready' })
      }
    } catch (error) { fail(error, c) }
  }
  const openForm = (op: ProcurementOperation, record: ProcurementRecord | null = null) => {
    if (saving.current || pending.current || !permitted(op)) return
    const s = current.current; let values: FormValues = {}
    if (op === 'vendor_amend' && record) for (const key of ['category', 'contact', 'escalation_contact', 'payment_terms', 'service_terms', 'owner_person_id', 'warranty_counterparty']) values[key] = record.raw[key] as string | boolean
    if (op === 'contract_create' && record) values = { vendor_id: String(record.raw.vendor_id), reference: String(record.raw.reference), contract_type: String(record.raw.contract_type) }
    update({ mode: 'form', record, order: ['order_approve', 'order_cancel', 'receive'].includes(op) ? s.order : null, operation: op, values, lineCount: 1,
      document: null, documentScope: null, options: procurementEmptyOptions(), optionCursors: {}, receipt: null, needsRefresh: false, message: '' })
    void loadOptions(op)
  }
  const chooseDocument = () => {
    const s = current.current; const op = s.operation
    if (saving.current || pending.current || !op) return
    const orderScope = op === 'order_approve' || op === 'order_cancel' || op === 'receive'; const contractScope = op === 'contract_cancel_inside' || op === 'contract_cancel_outside'
    const id = orderScope ? s.order?.id : contractScope ? String(s.record?.raw.contract_id || '') : String(s.values.vendor_id || '')
    if (!id || !orderScope && !contractScope && !s.options.vendors.some(v => v.id === id && v.raw.state_code === 1020)) { update({ status: 'error', message: 'Choose the active vendor before adding document evidence.' }); return }
    const label = orderScope ? s.order!.title : contractScope ? s.record!.title : s.options.vendors.find(r => r.id === id)!.title
    const types = op === 'receive' ? [10, 60] : orderScope || contractScope ? [40] : op === 'contract_create' ? [50] : [20, 30]
    active.current?.abort(); update({ mode: 'document', documentScope: { entityType: orderScope ? 60 : contractScope ? 50 : 40, entityId: id, label }, documentTypes: types, status: 'ready', message: '' })
  }
  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseProcurementReceipt(await workflowJson(attempt.path, c.signal, onSessionExpired, { csrfToken, body: attempt.body }), attempt.operation, attempt.key, attempt.boundId, attempt.body)
      c.signal.throwIfAborted(); pending.current = null; update({ mode: 'receipt', receipt, status: 'success', message: 'Saved. This receipt records the completed attempt. Reload the record for its current state.', values: {} })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: [403, 409, 422].includes(error.status) }) }
      fail(error, c)
    } finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh) return
    if (pending.current) { void write(pending.current); return }
    if (!s.operation) return
    try { const key = crypto.randomUUID(); const boundId = s.order?.id ?? s.record?.id ?? null
      const body = procurementBody(s.operation, s.values, s.options, s.record, s.order, s.lineCount, s.document, key)
      void write({ operation: s.operation, key, body, boundId, path: procurementPath(s.operation, boundId) }) }
    catch (error) { update({ status: 'error', message: procurementFailure(error) }) }
  }
  const reload = () => { const s = current.current; const orderId = s.receipt?.orderId || s.order?.id || (s.kind === 'orders' ? s.detailId : null)
    if (orderId) void readOrder(orderId)
    else if (s.kind === 'vendors' && s.detailId) void readVendor(s.detailId)
    else if (s.kind === 'contracts' && s.detailId) void readContract(s.detailId)
    else void readList(s.kind, s.query, s.pageIndex, s.cursors) }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || pending.current && (id === 'apply' || id === 'clear')) return
    if (s.mode === 'list' && (id === 'apply' || id === 'clear')) {
      if (id === 'clear') update({ queryDraft: '' })
      void readList(s.kind, id === 'clear' ? '' : s.queryDraft.trim()); return
    }
    if (s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return } if (pending.current) return
    if (id === 'reload') { reload(); return }
    if (id === 'retry-read') { if (s.mode === 'form' && s.operation) void loadOptions(s.operation); else if (s.mode === 'units') void readUnits(s.unitPageIndex, s.unitCursors); else reload(); return }
    if (id === 'document') { chooseDocument(); return }
    if (id === 'catalogue') { void readList('skus', ''); return }
    if (id === 'orders') { void readList('orders', ''); return }
    if (id === 'units') { void readUnits(); return }
    if (id === 'unit-previous') { void readUnits(s.unitPageIndex - 1, s.unitCursors); return }
    if (id === 'unit-next' && s.unitNextCursor) { void readUnits(s.unitPageIndex + 1, [...s.unitCursors.slice(0, s.unitPageIndex + 1), s.unitNextCursor]); return }
    if (id === 'previous') { void readList(s.kind, s.query, s.pageIndex - 1, s.cursors); return }
    if (id === 'next' && s.nextCursor) { void readList(s.kind, s.query, s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor]); return }
    if (id === 'add-line' && s.lineCount < 100) { update({ lineCount: s.lineCount + 1 }); return }
    if (id === 'remove-line' && s.lineCount > 1) { const values = Object.fromEntries(Object.entries(s.values).filter(([key]) => !key.startsWith(`line_${s.lineCount - 1}_`))); update({ lineCount: s.lineCount - 1, values }); return }
    if (id === 'find-owner') { void moreOptions('owners', true); return }
    for (const kind of ['vendors', 'contracts', 'owners'] as const) if (id === `more-${kind}`) { void moreOptions(kind); return }
    if (Object.hasOwn(PROCUREMENT_LABELS, id)) { const op = id as ProcurementOperation
      openForm(op, ['vendor_transition', 'vendor_amend', 'order_approve', 'order_cancel', 'receive', 'contract_cancel_inside', 'contract_cancel_outside'].includes(op) || op === 'contract_create' && s.mode === 'detail' ? s.record : null) }
  }
  const s = state; const record = s.record; const order = s.order
  if (s.mode === 'document' && s.documentScope) return React.createElement(DocumentPicker, { scope: s.documentScope, types: s.documentTypes, csrfToken, onSessionExpired,
    onChoose: document => update({ document, mode: 'form', status: 'ready', message: 'The selected stored document is attached to this attempt.' }),
    onBack: () => update({ mode: 'form', status: 'ready', message: '' }),
  })
  const actions: ContentAction[] = []
  if (pending.current) actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (s.needsRefresh || s.mode === 'receipt') actions.push(action('reload', 'Reload current record', true))
  else if (s.mode === 'units') { if (s.unitPageIndex > 0) actions.push(action('unit-previous', 'Previous page')); if (s.unitNextCursor) actions.push(action('unit-next', 'Next page')) }
  else if (s.mode === 'form' && s.operation) {
    actions.push(action('submit', PROCUREMENT_LABELS[s.operation], true))
    if (['contract_create', 'contract_cancel_inside', 'contract_cancel_outside', 'order_create', 'order_approve', 'order_cancel', 'receive'].includes(s.operation)) actions.push(action('document', s.document ? 'Change document evidence' : 'Choose document evidence'))
    if (s.operation === 'order_create') { actions.push(action('add-line', 'Add order line', false, s.lineCount >= 100)); if (s.lineCount > 1) actions.push(action('remove-line', 'Remove last line')) }
    if (optionKinds(s.operation).includes('owners')) actions.push(action('find-owner', 'Find owner'))
    for (const kind of ['vendors', 'contracts', 'owners'] as const) if (s.optionCursors[kind]) actions.push(action(`more-${kind}`, `Load more ${kind}`))
  } else if (s.mode === 'detail' && record) {
    if (record.kind === 'vendors' && role(90)) actions.push(action('vendor_transition', 'Change vendor state'), action('vendor_amend', 'Amend vendor details'))
    if (record.kind === 'contracts' && role(40) && ![1130, 1150].includes(Number(record.raw.state_code))) {
      actions.push(action('contract_create', 'Record renewal period'), action('contract_cancel_inside', 'Cancel inside notice window'), action('contract_cancel_outside', 'Cancel outside notice window'))
    }
    if (order) actions.push(action('units', 'View ordered assets'))
    if (order && order.raw.state_code !== 940) {
      if (order.raw.state_code === 910 && role(40)) actions.push(action('order_approve', 'Approve purchase order', true))
      if (order.raw.state_code === 920 && operator) actions.push(action('receive', 'Receive an ordered asset', true))
      if (!order.receipts.length && role(40)) actions.push(action('order_cancel', 'Cancel purchase order'))
    }
  } else if (s.mode === 'list') {
    const create = s.kind === 'vendors' ? 'vendor_create' : s.kind === 'contracts' ? 'contract_create' : s.kind === 'orders' ? 'order_create' : null
    if (create && permitted(create)) actions.push(action(create, PROCUREMENT_LABELS[create], true))
    actions.push(action('apply', 'Apply search', true), action('clear', 'Clear search'))
    if (destination === 'procurement-and-pos') actions.push(action(s.kind === 'skus' ? 'orders' : 'catalogue', s.kind === 'skus' ? 'Show purchase orders' : 'View hardware catalogue'))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page')); if (s.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error' && !pending.current && !s.needsRefresh) actions.push(action('retry-read', 'Retry read'))
  let sections: ContentSection[] = s.mode === 'form' && s.operation ? procurementForm(s.operation, s.values, s.options, record, order, s.lineCount)
    : s.mode === 'list' ? [{ id: 'procurement-filter', title: 'Search records', description: 'Search the current record type. An empty search returns its complete paginated list.', fields: [field({ query: s.queryDraft }, 'query', 'Search text')] }] : []
  if (s.mode === 'form' && s.operation && optionKinds(s.operation).includes('owners')) sections = [...sections, { id: 'owner-search', title: 'Find an active owner', description: 'Search actual person names or IDs. A new search clears the selected owner.', fields: [field(s.values, 'owner_search', 'Owner search')] }]
  const facts = s.mode === 'receipt' ? s.receipt?.facts ?? [] : s.mode === 'unit' && s.unit ? [
    { label: 'Asset ID', value: s.unit.asset_id }, { label: 'Order line ID', value: s.unit.line_id }, { label: 'Unit number', value: String(s.unit.unit_number) },
    { label: 'Recorded serial', value: s.unit.serial_number ?? 'Not recorded; provisional identity' }, { label: 'Physical receipt', value: s.unit.receipt ? 'Recorded' : 'Not recorded' },
    ...(s.unit.receipt ? Object.entries(s.unit.receipt).map(([label, value]) => ({ label: label.replaceAll('_', ' '), value: String(value) })) : []),
  ] : s.mode === 'units' ? [{ label: 'Purchase order', value: order!.title }, { label: 'Computed at', value: s.computedAt ? estateWhen(s.computedAt) : 'Loading' }] : [
    ...(record?.facts ?? []), ...(order ? [{ label: 'Order total', value: `${order.totalPaise} integer paise · INR` }, { label: 'Approved by person ID', value: estateShown(order.approvedBy) }, { label: 'Approved at', value: order.raw.approved_at === null ? 'Not recorded' : estateWhen(String(order.raw.approved_at)) },
      ...order.lines.flatMap((line, i) => [{ label: `Line ${i + 1}`, value: `${line.line_id} · SKU ${line.sku_code} · class ${line.asset_class_code}` }, { label: `Line ${i + 1} quantity`, value: `${line.received_quantity} received of ${line.quantity}` },
        { label: `Line ${i + 1} provisional identities`, value: String(line.provisional_quantity) },
        { label: `Line ${i + 1} quoted price`, value: `${line.unit_price_paise} integer paise each` }, { label: `Line ${i + 1} request`, value: line.request_id ?? 'No request link' },
        { label: `Line ${i + 1} ownership`, value: `Code ${line.ownership_mode_code} · contract ${line.contract_period_id ?? 'not recorded'} · return ${line.return_by ?? 'not applicable'}` }]),
      { label: 'Receipt history shown', value: `${order.receipts.length} receipt records${order.receiptsTruncated ? '; use View ordered assets for all unit records' : ''}` },
      ...(order.raw.cancellation ? Object.entries(object(order.raw.cancellation)).map(([key, value]) => ({ label: `Cancellation ${key.replaceAll('_', ' ')}`, value: String(value) })) : []),
    ] : []),
    ...(s.document && s.mode === 'form' ? [{ label: 'Selected document', value: `${s.document.document_type_alias} · ${s.document.blob!.file_name}` }, { label: 'Selected document ID', value: s.document.document_id }] : []),
    ...(s.mode === 'list' && s.computedAt ? [{ label: 'Computed at', value: estateWhen(s.computedAt) }] : []),
  ]
  const events = (s.mode === 'detail' ? order?.receipts : [])?.map(r => ({ id: String(r.receipt_id), label: `Received asset · ${r.asset_id}`, at: estateWhen(String(r.observed_at)),
    detail: `Line ${r.line_id} · evidence ${r.document_id} · received by ${r.actor_person_id} · recorded ${estateWhen(String(r.recorded_at))}` })) ?? []
  return React.createElement(RecordContent, {
    listFilters: s.mode === 'list',
    view: s.mode === 'list' || s.mode === 'units' ? 'list' : s.mode === 'form' ? 'form' : 'detail', title: s.mode === 'units' ? 'Ordered assets' : s.mode === 'unit' ? 'Ordered asset' : s.mode === 'receipt' ? 'Saved procurement operation'
      : s.mode === 'form' && s.operation ? PROCUREMENT_LABELS[s.operation] : s.mode === 'detail' && record ? record.title : titles[s.kind],
    subtitle: s.mode === 'list' ? `${s.query ? `Search: ${s.query}. ` : ''}${s.status === 'ready' ? `${s.rows.length} records on this page.` : ''}` : '',
    status: s.status, message: s.message, columns: s.mode === 'units' ? ['Asset ID', 'Order line ID', 'Unit number', 'Recorded serial', 'Physical receipt'] : PROCUREMENT_COLUMNS[s.kind],
    openText: s.mode === 'units' ? 'Open ordered asset' : s.kind === 'vendors' ? 'Open vendor' : s.kind === 'contracts' ? 'Open contract' : s.kind === 'skus' ? 'Open SKU' : 'Open order',
    emptyMessage: s.mode === 'units' ? 'No asset identities were returned. Purchase order approval creates the provisional units.' : 'No records were returned for this search.',
    rows: s.mode === 'units' ? s.units.map(u => ({ id: u.asset_id, cells: [u.asset_id, u.line_id, String(u.unit_number), u.serial_number ?? 'Not recorded', u.receipt ? 'Received' : 'No receipt'] as const })) : s.rows.map(r => ({ id: r.id, cells: r.cells })), facts, events, sections, actions, onAction,
    onOpenRecord: id => { if (s.mode === 'units') { const unit = s.units.find(u => u.asset_id === id); if (unit) update({ mode: 'unit', unit }) }
      else if (s.kind === 'orders') void readOrder(id); else if (s.kind === 'vendors') void readVendor(id); else if (s.kind === 'contracts') void readContract(id)
      else { const record = current.current.rows.find(r => r.id === id); if (record) update({ mode: 'detail', record, detailId: id, status: 'ready', message: '' }) } },
    onFieldChange: pending.current || s.needsRefresh || s.mode !== 'list' && s.status === 'loading' ? undefined : (id, value) => {
      if (saving.current || pending.current || current.current.needsRefresh) return
      if (current.current.mode === 'list' && id === 'query') { update({ queryDraft: String(value) }); return }
      const values = { ...current.current.values, [id]: value }
      if (id === 'vendor_id' && value !== current.current.values.vendor_id) {
        for (const key of Object.keys(values)) if (key.endsWith('_contract_period_id')) values[key] = ''
        update({ document: null })
      }
      update({ values, message: '' })
    }, onSubmit: s.mode === 'list' ? () => onAction('apply') : s.mode === 'form' ? submit : undefined,
    onBack: s.mode !== 'list' && !pending.current && !saving.current ? () => {
      if (s.mode === 'unit') void readUnits(s.unitPageIndex, s.unitCursors)
      else if ((s.mode === 'form' || s.mode === 'units') && order) void readOrder(order.id); else void readList(s.kind, s.query, s.pageIndex, s.cursors)
    } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList(s.kind, s.query, s.pageIndex, s.cursors) } : s.mode === 'units' ? () => { void readUnits(s.unitPageIndex, s.unitCursors) } : s.mode === 'detail' ? reload : undefined,
  })
}
export default function ProcurementWorkspace(props: Props): React.ReactElement {
  return React.createElement(ProcurementSurface, { ...props, key: props.destination })
}
