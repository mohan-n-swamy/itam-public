import * as React from 'react'
import RecordContent, { type RecordColumns } from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { object, uuid, workflowJson, WorkflowError } from './workflow-api'
import { normaliseSerial } from '../../../../src/services/asset-registry'
import { parseCustodyContext } from './custody-content'
import { parseAssetPage, type AssetDisplayRow } from './S9AssetRegister'
import { estateWhen } from './estate-read'
import { RECONCILIATION_LABELS, parseReconciliationDetail, parseReconciliationList, parseReconciliationObservation,
  parseReconciliationOptions, parseReconciliationReceipt, reconciliationBody, reconciliationFacts, reconciliationFailure, reconciliationForm,
  type ReconciliationCycle, type ReconciliationDetail, type ReconciliationDiscrepancy, type ReconciliationObservation,
  type ReconciliationOperation, type ReconciliationOptions, type ReconciliationReceipt, type ReconciliationSelection,
  type ReconciliationWalk, type SourceReconciliationRow, parseSourceReconciliationPage } from './reconciliation-content'

type Mode = 'list' | 'source' | 'source-edit' | 'scope' | 'detail' | 'discrepancies' | 'discrepancy' | 'observations' | 'operation' | 'receipt'
type Status = 'loading' | 'saving' | 'error' | 'ready' | 'success'
type State = { mode: Mode; status: Status; message: string;
  cycles: ReconciliationCycle[]; cursors: (string | null)[]; pageIndex: number; nextCursor: string | null;
  cycle: ReconciliationDetail | null; discrepancy: ReconciliationDiscrepancy | null;
  observations: ReconciliationObservation[]; obsCursors: (string | null)[]; obsPageIndex: number; obsNextCursor: string | null;
  operation: ReconciliationOperation | null; walk: ReconciliationWalk | null; values: FormValues;
  options: ReconciliationOptions | null; selection: ReconciliationSelection;
  register: AssetDisplayRow[]; registerCursors: (string | null)[]; registerPageIndex: number; registerNextCursor: string | null;
  receipt: ReconciliationReceipt | null; sourceRows: SourceReconciliationRow[]; sourceSelected: SourceReconciliationRow | null; sourceCursors: (string | null)[]; sourcePageIndex: number; sourceNextCursor: string | null; sourceTotal: number; needsRefresh: boolean }
type Attempt = { operation: ReconciliationOperation; cycleId: string | null; key: string; body: string }

const LIST_COLUMNS: RecordColumns = ['Window opened', 'Sites', 'Cycle state', 'Measured coverage', 'Accuracy publication']
const DISCREPANCY_COLUMNS: RecordColumns = ['Finding', 'Asset', 'State', 'Follow-up', 'Raised at']
const OBSERVATION_COLUMNS: RecordColumns = ['Observed serial', 'Site', 'Observed custodian', 'Observed at', 'Recorded at']
const SCOPE_COLUMNS: RecordColumns = ['Asset', 'Serial', 'Model', 'Custody state', 'In this cycle']
const SOURCE_COLUMNS: RecordColumns = ['Sheet', 'Row', 'Asset tag', 'Serial', 'Vendor']
const ACCURACY_STATUS: Record<ReconciliationCycle['accuracy']['status'], string> = {
  policy_unavailable: 'Coverage policy not published', not_computed: 'Not computed', stale: 'Earlier result is stale', published: 'Published' }
const emptySelection: ReconciliationSelection = { assets: [], holderOptions: [], correction: null }
const coverage = (c: ReconciliationCycle) => c.coverage_percent === null ? 'No eligible denominator' : `${c.coverage_percent}%`

/** Interaction contract for rejected writes. A rejected OPEN has no cycle yet, so the
 * only honest recovery is reloading the scope/options (which clears needsRefresh);
 * cycle-bound operations reload the cycle. Exported for focused interaction tests. */
export type SurfaceView = { mode: Mode; operation: ReconciliationOperation | null;
  cycleId: string | null; needsRefresh: boolean; pending: boolean; saving: boolean }
export type RecoveryAction = 'retry-write' | 'reload' | 'reload-scope' | null
export function reconciliationRecovery(v: SurfaceView): RecoveryAction {
  if (v.pending) return 'retry-write'
  if (!v.needsRefresh) return null
  return v.cycleId !== null ? 'reload' : v.mode === 'operation' && v.operation === 'open' ? 'reload-scope' : null
}
export type BackTarget = { kind: 'detail'; cycleId: string } | { kind: 'scope' } | 'discrepancies' | 'list' | null
export function reconciliationBack(v: SurfaceView & { mode: Mode }): BackTarget {
  if (v.pending || v.saving) return null
  if (v.mode === 'operation') return v.operation === 'open' ? { kind: 'scope' } : v.cycleId !== null ? { kind: 'detail', cycleId: v.cycleId } : null
  if (v.mode === 'receipt') return v.cycleId !== null ? { kind: 'detail', cycleId: v.cycleId } : null
  if (v.mode === 'discrepancy') return 'discrepancies'
  if (v.mode === 'discrepancies' || v.mode === 'observations') return v.cycleId !== null ? { kind: 'detail', cycleId: v.cycleId } : null
  if (v.mode === 'detail' || v.mode === 'scope') return 'list'
  return null
}

function cycleRow(c: ReconciliationCycle): { id: string; cells: RecordColumns } {
  const sites = c.scope.sites.map(site => c.scope.asset_filter.site_names[site]).join(', ')
  return { id: c.cycle_id, cells: [estateWhen(c.opened_at), sites, c.closed_at ? 'Closed' : 'Open', coverage(c), ACCURACY_STATUS[c.accuracy.status]] }
}
function discrepancyRow(d: ReconciliationDiscrepancy): { id: string; cells: RecordColumns } {
  return { id: d.discrepancy_event_id, cells: [`${String(d.discrepancy_type_code).padStart(2, '0')} · ${d.discrepancy_type_alias}`,
    d.asset_id ?? 'No register asset', d.resolved ? 'Resolved by a recorded movement' : 'Open',
    d.follow_up_status === 'seen_in_later_cycle' ? 'Seen in a later cycle' : d.follow_up_status === 'awaiting_physical_finding' ? 'Awaiting a physical finding' : 'Not applicable',
    estateWhen(d.event_at)] }
}
function observationRow(o: ReconciliationObservation, cycle: ReconciliationDetail): { id: string; cells: RecordColumns } {
  return { id: o.observation_id, cells: [o.serial_normalised, cycle.scope.asset_filter.site_names[o.location_code] ?? o.location_code,
    o.custodian_person_id ?? 'No person custodian observed', estateWhen(o.observed_at), estateWhen(o.recorded_at)] }
}

function ReconciliationSurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '',
    cycles: [], cursors: [null], pageIndex: 0, nextCursor: null, cycle: null, discrepancy: null,
    observations: [], obsCursors: [null], obsPageIndex: 0, obsNextCursor: null,
    operation: null, walk: null, values: {}, options: null, selection: emptySelection,
    register: [], registerCursors: [null], registerPageIndex: 0, registerNextCursor: null, receipt: null,
    sourceRows: [], sourceSelected: null, sourceCursors: [null], sourcePageIndex: 0, sourceNextCursor: null, sourceTotal: 0, needsRefresh: false })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: Status = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: reconciliationFailure(error) }) }

  const readList = async (pageIndex = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'list', pageIndex, cursors, cycles: [], nextCursor: null, cycle: null, discrepancy: null,
      operation: null, walk: null, values: {}, selection: emptySelection, receipt: null, needsRefresh: false })
    const query = new URLSearchParams({ limit: '25' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try { const page = parseReconciliationList(await workflowJson(`/api/reconciliation/cycles?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      c.signal.throwIfAborted(); update({ cycles: page.rows, nextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readSource = async (pageIndex = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'source', sourceSelected: null, sourcePageIndex: pageIndex, sourceCursors: cursors, sourceRows: [], sourceNextCursor: null })
    const query = new URLSearchParams({ limit: '50' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try { const page = parseSourceReconciliationPage(await workflowJson(`/api/estate/reconciliation?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      c.signal.throwIfAborted(); update({ sourceRows: page.rows, sourceNextCursor: page.nextCursor, sourceTotal: page.total, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const saveSource = async () => {
    const row = current.current.sourceSelected
    if (!row || saving.current) return
    const verified_fields = Object.fromEntries(Object.entries(current.current.values)
      .filter(([key, value]) => key !== 'evidence_reference' && typeof value === 'string' && value.trim() !== '')
      .map(([key, value]) => [key, String(value).trim()]))
    if (!Object.keys(verified_fields).length) { update({ status: 'error', message: 'Enter at least one verified field before saving.' }); return }
    saving.current = true; const c = begin('saving')
    try {
      const result = object(await workflowJson(`/api/estate/reconciliation/${encodeURIComponent(row.staging_row_id)}/confirm`, c.signal, onSessionExpired,
        { csrfToken, body: JSON.stringify({ idempotency_key: crypto.randomUUID(), observed_at: new Date().toISOString(), verified_fields,
          evidence_reference: typeof current.current.values.evidence_reference === 'string' ? current.current.values.evidence_reference : null }) }))
      if (!uuid(result.confirmation_id)) throw Error('Confirmation response was incomplete.')
      c.signal.throwIfAborted(); update({ mode: 'source', sourceSelected: null, status: 'success', message: `Saved confirmation ${result.confirmation_id}. Source row remains unchanged.` })
    } catch (error) { fail(error, c) } finally { saving.current = false }
  }
  const readDetail = async (cycleId: string) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'detail', cycle: null, discrepancy: null, operation: null, walk: null, values: {},
      selection: emptySelection, receipt: null, needsRefresh: false })
    try { const cycle = parseReconciliationDetail(await workflowJson(`/api/reconciliation/cycles/${encodeURIComponent(cycleId)}`, c.signal, onSessionExpired), cycleId)
      c.signal.throwIfAborted(); update({ cycle, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readObservations = async (pageIndex = 0, cursors: (string | null)[] = [null]) => {
    const cycle = current.current.cycle
    if (saving.current || pending.current || !cycle) return
    const c = begin(); update({ mode: 'observations', obsPageIndex: pageIndex, obsCursors: cursors, observations: [], obsNextCursor: null })
    const query = new URLSearchParams({ limit: '100' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try {
      const payload = object(await workflowJson(`/api/reconciliation/cycles/${encodeURIComponent(cycle.cycle_id)}/observations?${query}`, c.signal, onSessionExpired))
      if (!Array.isArray(payload.rows) || payload.rows.length > 100 || !(payload.next_cursor === null || uuid(payload.next_cursor))
        || (payload.next_cursor !== null && (payload.rows.length === 0 || payload.next_cursor === cursor))) throw Error('Invalid observation page')
      const rows = payload.rows.map(value => parseReconciliationObservation(value, cycle.cycle_id))
      if (new Set(rows.map(row => row.observation_id)).size !== rows.length) throw Error('Duplicate observation rows')
      c.signal.throwIfAborted(); update({ observations: rows, obsNextCursor: payload.next_cursor as string | null, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const readRegister = async (pageIndex = 0, cursors: (string | null)[] = [null]) => {
    if (saving.current || pending.current) return
    const c = begin(); update({ register: [], registerPageIndex: pageIndex, registerCursors: cursors, registerNextCursor: null })
    const query = new URLSearchParams({ limit: '50' }); const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try { const page = parseAssetPage(await workflowJson(`/api/assets?${query}`, c.signal, onSessionExpired), cursor ?? undefined)
      c.signal.throwIfAborted(); update({ register: page.rows, registerNextCursor: page.nextCursor, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const openScope = async () => {
    if (saving.current || pending.current) return
    const c = begin(); update({ mode: 'scope', operation: 'open', values: {}, selection: emptySelection, options: null, register: [], registerNextCursor: null })
    try { const options = parseReconciliationOptions(await workflowJson('/api/reconciliation/options', c.signal, onSessionExpired))
      c.signal.throwIfAborted()
      if (!options.allowed_operations.includes('open')) { update({ status: 'error',
        message: 'Opening a cycle is not available to this session. Your current role can review cycles and their evidence.' }); return }
      update({ options, status: 'ready' }); void readRegister(0, [null]) }
    catch (error) { fail(error, c) }
  }
  // Recovery for a rejected OPEN: no cycle exists to reload, so re-read the live
  // options and register scope, clear needsRefresh, and keep the entered values.
  const reloadScope = async () => {
    const before = current.current
    if (saving.current || pending.current || before.operation !== 'open' || !before.needsRefresh) return
    const c = begin()
    try { const options = parseReconciliationOptions(await workflowJson('/api/reconciliation/options', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ options, needsRefresh: false, status: 'ready', message: '' })
      void readRegister(before.registerPageIndex, before.registerCursors) }
    catch (error) { fail(error, c) }
  }
  const findHolders = async (more = false) => {
    const s = current.current
    if (saving.current || pending.current || s.operation !== 'scan') return
    const search = more ? '' : String(s.values.holder_search ?? '').trim()
    const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search)
    const c = begin()
    try {
      const payload = object(await workflowJson(`/api/people?${query}`, c.signal, onSessionExpired))
      if (!Array.isArray(payload.items)) throw Error('Invalid people page')
      const options = payload.items.map(value => { const r = object(value)
        if (typeof r.person_id !== 'string' || typeof r.name !== 'string') throw Error('Invalid person option')
        return { value: r.person_id, label: `${r.name} · ${typeof r.company_email === 'string' ? r.company_email : r.person_id}` } })
      const merged = more ? [...s.selection.holderOptions, ...options] : options
      if (new Set(merged.map(option => option.value)).size !== merged.length) throw Error('Duplicate person options')
      c.signal.throwIfAborted()
      update({ selection: { ...s.selection, holderOptions: merged }, status: 'ready',
        message: merged.length ? '' : 'No active people matched this search.' }) }
    catch (error) { fail(error, c) }
  }
  const findCorrection = async () => {
    const s = current.current
    if (saving.current || pending.current || s.operation !== 'resolve') return
    const serial = normaliseSerial(String(s.values.correction_serial ?? ''))
    if (!serial) { update({ status: 'error', message: 'Enter the serial observed on the correcting device.' }); return }
    const c = begin()
    try {
      const found = object(await workflowJson(`/api/assets/by-serial/${encodeURIComponent(serial)}`, c.signal, onSessionExpired))
      if (!uuid(found.asset_id)) throw Error('Invalid asset identity')
      const correction = parseCustodyContext(await workflowJson(`/api/assets/${encodeURIComponent(found.asset_id)}/custody-context`, c.signal, onSessionExpired), found.asset_id)
      if (normaliseSerial(correction.serial_number ?? '') !== serial) throw Error('Serial mismatch')
      c.signal.throwIfAborted(); update({ selection: { ...s.selection, correction }, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }

  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; const c = begin('saving')
    try {
      const receipt = parseReconciliationReceipt(await workflowJson('/api/reconciliation/operations', c.signal, onSessionExpired,
        { csrfToken, body: attempt.body }), attempt.operation, attempt.key, attempt.cycleId)
      c.signal.throwIfAborted(); pending.current = null
      update({ mode: 'receipt', receipt, status: 'success', values: {},
        message: 'Saved. This receipt records the completed attempt; reload the cycle for its current state.' }) }
    catch (error) {
      if (error instanceof WorkflowError && error.status < 500) { pending.current = null; update({ needsRefresh: error.status === 409 || error.status === 403 || error.status === 422 }) }
      fail(error, c) }
    finally { saving.current = false }
  }
  const submit = () => {
    const s = current.current
    if (saving.current || s.status === 'loading' || s.needsRefresh || !s.operation) return
    if (pending.current) { void write(pending.current); return }
    const cycle = s.operation === 'open' ? null : s.cycle
    try { const key = crypto.randomUUID()
      const body = reconciliationBody(s.operation, s.values, s.options ?? { sites: [], scanners: [], allowed_operations: [] },
        cycle, s.walk, s.discrepancy, s.selection, key)
      void write({ operation: s.operation, cycleId: cycle?.cycle_id ?? null, key, body }) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the observation fields.' }) }
  }

  const openOperation = (operation: ReconciliationOperation, walk: ReconciliationWalk | null = null, discrepancy: ReconciliationDiscrepancy | null = null) => {
    const s = current.current
    if (saving.current || pending.current || !s.cycle) return
    if (operation === 'compute' || operation === 'close') { if (!s.cycle.allowed_operations.includes(operation)) return }
    if (operation === 'resolve' && !discrepancy?.can_resolve) return
    if (walk && !walk.allowed_operations.includes(operation as ReconciliationWalk['allowed_operations'][number])) return
    active.current?.abort()
    update({ mode: 'operation', operation, walk, discrepancy, values: {}, selection: emptySelection, status: 'ready', message: '', needsRefresh: false })
  }
  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (pending.current) return
    if (id === 'reload' && (s.cycle || s.receipt)) { void readDetail(s.cycle?.cycle_id ?? s.receipt!.cycle_id); return }
    if (id === 'reload-scope') { void reloadScope(); return }
    if (id === 'retry-read') {
      if (s.mode === 'detail' && s.cycle) void readDetail(s.cycle.cycle_id)
      else if (s.mode === 'observations') void readObservations(s.obsPageIndex, s.obsCursors)
      else if (s.mode === 'source') void readSource(s.sourcePageIndex, s.sourceCursors)
      else if (s.mode === 'scope' && s.options) void readRegister(s.registerPageIndex, s.registerCursors)
      else void readList(s.pageIndex, s.cursors)
      return }
    if (id === 'open-cycle') { void openScope(); return }
    if (id === 'scope-continue') {
      if (!s.selection.assets.length) { update({ status: 'error', message: 'Choose at least one registered asset for this cycle.' }); return }
      update({ mode: 'operation', operation: 'open', walk: null, discrepancy: null, status: 'ready', message: '' }); return }
    if (id === 'scope-cancel') { void readList(s.pageIndex, s.cursors); return }
    if (id === 'scope-next' && s.registerNextCursor) { void readRegister(s.registerPageIndex + 1, [...s.registerCursors.slice(0, s.registerPageIndex + 1), s.registerNextCursor]); return }
    if (id === 'scope-previous' && s.registerPageIndex > 0) { void readRegister(s.registerPageIndex - 1, s.registerCursors); return }
    if (id === 'source-review') { void readSource(); return }
    if (id === 'source-save') { void saveSource(); return }
    if (id === 'source-cancel') { update({ mode: 'source', sourceSelected: null, status: 'ready', message: '' }); return }
    if (id === 'source-next' && s.sourceNextCursor) { void readSource(s.sourcePageIndex + 1, [...s.sourceCursors.slice(0, s.sourcePageIndex + 1), s.sourceNextCursor]); return }
    if (id === 'source-previous' && s.sourcePageIndex > 0) { void readSource(s.sourcePageIndex - 1, s.sourceCursors); return }
    if (id === 'next' && s.nextCursor) { void readList(s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.pageIndex - 1, s.cursors); return }
    if (id === 'obs-next' && s.obsNextCursor) { void readObservations(s.obsPageIndex + 1, [...s.obsCursors.slice(0, s.obsPageIndex + 1), s.obsNextCursor]); return }
    if (id === 'obs-previous' && s.obsPageIndex > 0) { void readObservations(s.obsPageIndex - 1, s.obsCursors); return }
    if (id === 'observations' && s.cycle) { void readObservations(); return }
    if (id === 'discrepancies' && s.cycle) { update({ mode: 'discrepancies', discrepancy: null, status: 'ready', message: '' }); return }
    if (id === 'find-holders') { void findHolders(); return }
    if (id === 'find-correction') { void findCorrection(); return }
    if ((id === 'compute' || id === 'close') && s.cycle) { openOperation(id); return }
    if (id === 'resolve' && s.discrepancy) { openOperation('resolve', null, s.discrepancy); return }
    if (id.startsWith('walk:') && s.cycle) {
      const [, locationId, op] = id.split(':')
      const walk = s.cycle.walks.find(entry => entry.location_id === locationId)
      if (walk && (op === 'walk_start' || op === 'walk_complete' || op === 'scan')) openOperation(op, walk) }
  }
  const onOpenRecord = (id: string) => {
    const s = current.current
    if (s.status !== 'ready') return
    if (s.mode === 'list') { void readDetail(id); return }
    if (s.mode === 'discrepancies') {
      const discrepancy = s.cycle?.discrepancies.find(entry => entry.discrepancy_event_id === id)
      if (discrepancy) update({ mode: 'discrepancy', discrepancy, status: 'ready', message: '' }); return }
    if (s.mode === 'scope') {
      const asset = s.register.find(row => row.id === id); if (!asset) return
      const chosen = s.selection.assets.some(row => row.id === id)
      update({ selection: { ...s.selection, assets: chosen ? s.selection.assets.filter(row => row.id !== id) : [...s.selection.assets, asset] }, message: '' }) }
    if (s.mode === 'source') {
      const row = s.sourceRows.find(entry => entry.staging_row_id === id)
      if (row) update({ mode: 'source-edit', sourceSelected: row, values: {
        vendor: row.vendor ?? '', assigned_to: row.assigned_to ?? '', employee_id: row.employee_id ?? '', location: row.location ?? '', asset_status: row.asset_status ?? '' }, status: 'ready', message: '' })
    }
  }

  const s = state; const cycle = s.cycle
  const view: SurfaceView = { mode: s.mode, operation: s.operation, cycleId: cycle?.cycle_id ?? s.receipt?.cycle_id ?? null,
    needsRefresh: s.needsRefresh, pending: pending.current !== null, saving: saving.current }
  const recovery = reconciliationRecovery(view)
  const actions: ContentAction[] = []
  if (recovery === 'retry-write') actions.push(action('retry-write', 'Retry the same attempt', true))
  else if (recovery === 'reload') actions.push(action('reload', 'Reload current cycle', true))
  else if (recovery === 'reload-scope') actions.push(action('reload-scope', 'Reload current options and scope', true))
  else if (s.mode === 'receipt') actions.push(action('reload', 'Reload current cycle', true))
  else if (s.mode === 'operation') {
    actions.push(action('submit', `Confirm ${RECONCILIATION_LABELS[s.operation!].toLowerCase()}`, true))
    if (s.operation === 'scan') actions.push(action('find-holders', 'Find observed person'))
    if (s.operation === 'resolve' && !s.selection.correction) actions.push(action('find-correction', 'Load correcting asset'))
  } else if (s.mode === 'scope') {
    actions.push(action('scope-continue', `Continue with ${s.selection.assets.length} selected assets`, true))
    actions.push(action('scope-cancel', 'Cancel'))
    if (s.registerPageIndex > 0) actions.push(action('scope-previous', 'Previous register page'))
    if (s.registerNextCursor) actions.push(action('scope-next', 'Next register page'))
  } else if (s.mode === 'discrepancy' && s.discrepancy?.can_resolve) actions.push(action('resolve', RECONCILIATION_LABELS.resolve, true))
  else if (s.mode === 'detail' && cycle) {
    actions.push(...cycle.allowed_operations.map(op => action(op, RECONCILIATION_LABELS[op], op === 'close')))
    for (const walk of cycle.walks) for (const op of walk.allowed_operations)
      actions.push(action(`walk:${walk.location_id}:${op}`, `${RECONCILIATION_LABELS[op]} · ${walk.name}`))
    if (cycle.discrepancies.length) actions.push(action('discrepancies', `Review ${cycle.discrepancies.length} findings`))
    if (cycle.observations_truncated) actions.push(action('observations', 'Browse all observations'))
  } else if (s.mode === 'observations') {
    if (s.obsPageIndex > 0) actions.push(action('obs-previous', 'Previous page'))
    if (s.obsNextCursor) actions.push(action('obs-next', 'Next page'))
  } else if (s.mode === 'source-edit') {
    actions.push(action('source-save', 'Save optional verification', true), action('source-cancel', 'Back to workbook rows'))
  } else if (s.mode === 'source') {
    if (s.sourcePageIndex > 0) actions.push(action('source-previous', 'Previous page'))
    if (s.sourceNextCursor) actions.push(action('source-next', 'Next page'))
  } else if (s.mode === 'list') {
    actions.push(action('open-cycle', 'Open a reconciliation cycle', true))
    actions.push(action('source-review', 'Review workbook source order'))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error' && !pending.current && !s.needsRefresh && s.mode !== 'operation') actions.push(action('retry-read', 'Retry read'))

  let sections: ContentSection[] = []
  if (s.mode === 'operation' && s.operation && s.operation !== 'open')
    sections = reconciliationForm(s.operation, s.values, s.options ?? { sites: [], scanners: [], allowed_operations: [] }, s.selection)
  if (s.mode === 'operation' && s.operation === 'open' && s.options)
    sections = reconciliationForm('open', s.values, s.options, s.selection)
  if (s.mode === 'operation' && s.operation === 'resolve')
    sections = [{ id: 'resolve-correction', title: 'Correcting asset', description: 'Load the actual current custody of the asset whose recorded movement corrects this finding.',
      fields: [field(s.values, 'correction_serial', 'Observed serial of correcting asset', 'text', { required: true })] }, ...sections]
  if (pending.current || s.needsRefresh) sections = sections.map(section => ({ ...section, fields: section.fields.map(field => ({ ...field, readOnly: true })) }))

  const receipt = s.receipt
  const walkFacts = cycle ? cycle.walks.map(walk => ({ label: `Site walk · ${walk.name}`, value: walk.completed ? 'Completed'
    : walk.started ? `Started · ${walk.observations ?? 0} observations` : 'Not started' })) : []
  const facts = s.mode === 'receipt' && receipt ? [
    { label: 'Attempt key', value: receipt.idempotency_key }, { label: 'Recorded operation', value: RECONCILIATION_LABELS[receipt.operation as ReconciliationOperation] },
    { label: 'Cycle ID', value: receipt.cycle_id }, { label: 'Audit event ID', value: receipt.audit_event_id },
    { label: 'Observation ID', value: receipt.observation_id ?? 'None for this operation' },
    { label: 'Discrepancy event IDs', value: receipt.discrepancy_event_ids.join(', ') || 'None raised by this operation' },
    { label: 'Accuracy report ID', value: receipt.report_id ?? 'Not computed by this operation' },
    { label: 'Policy version ID', value: receipt.policy_version_id ?? 'Not applied by this operation' },
    { label: 'Closed at', value: receipt.closed_at ? estateWhen(receipt.closed_at) : 'Not closed by this operation' }]
    : s.mode === 'detail' && cycle ? [...reconciliationFacts(cycle), ...walkFacts]
    : s.mode === 'discrepancy' && s.discrepancy ? [
      { label: 'Discrepancy event ID', value: s.discrepancy.discrepancy_event_id }, { label: 'Finding', value: s.discrepancy.discrepancy_type_alias },
      { label: 'Asset ID', value: s.discrepancy.asset_id ?? 'No register asset' }, { label: 'Observation ID', value: s.discrepancy.observation_id ?? 'Raised without a single observation' },
      { label: 'State', value: s.discrepancy.resolved ? 'Resolved by a recorded movement' : 'Open' },
      { label: 'Raised at', value: estateWhen(s.discrepancy.event_at) }, { label: 'Recorded at', value: estateWhen(s.discrepancy.recorded_at) },
      ...(s.discrepancy.later_finding ? [
        { label: 'Later physical finding cycle', value: s.discrepancy.later_finding.cycle_id },
        { label: 'Later finding observed at', value: estateWhen(s.discrepancy.later_finding.observed_at) },
        { label: 'Later finding scanner', value: s.discrepancy.later_finding.scanner_person_id }] : []),
      { label: 'Follow-up', value: s.discrepancy.follow_up_status === 'seen_in_later_cycle' ? 'Seen in a later cycle; the original finding stays recorded'
        : s.discrepancy.follow_up_status === 'awaiting_physical_finding' ? 'Awaiting a physical finding in a later cycle' : 'Not applicable' }]
    : []
  const events = s.mode === 'detail' && cycle ? cycle.observations.map(o => ({ id: o.observation_id,
    label: `${o.observation_kind === 'scan' ? 'Physical scan' : 'Holder dispute'} · ${o.serial_normalised}`,
    detail: [`Site: ${cycle.scope.asset_filter.site_names[o.location_code] ?? o.location_code}`,
      `Observed custodian: ${o.custodian_person_id ?? 'none observed'}`, `Recorded: ${estateWhen(o.recorded_at)}`].join(' · '),
    at: estateWhen(o.observed_at) })) : []
  const scopeRows = s.register.map(row => ({ id: row.id, cells: [row.tag || row.id, row.sn ?? 'Not recorded', row.model ?? 'Not recorded',
    row.state ?? 'Not recorded', s.selection.assets.some(a => a.id === row.id) ? 'Selected' : 'Not selected'] as RecordColumns }))
  const sourceRows = s.sourceRows.map(row => ({ id: row.staging_row_id, cells: [row.sheet_tab, String(row.sheet_row_number), row.asset_tag ?? 'Not recorded', row.serial_number ?? 'Not recorded', row.vendor ?? 'Not recorded'] as RecordColumns }))
  const title = s.mode === 'list' ? 'Reconciliation cycles' : s.mode === 'scope' ? 'Choose the cycle scope'
    : s.mode === 'detail' && cycle ? `Cycle · ${cycle.scope.sites.map(site => cycle.scope.asset_filter.site_names[site]).join(', ')}`
    : s.mode === 'discrepancies' ? 'Findings' : s.mode === 'discrepancy' ? 'Finding detail'
    : s.mode === 'observations' ? 'Physical observations' : s.mode === 'source' ? 'Workbook source order' : s.mode === 'source-edit' ? 'Optional workbook verification' : s.mode === 'operation' && s.operation ? RECONCILIATION_LABELS[s.operation]
    : s.mode === 'receipt' ? 'Saved reconciliation operation' : 'Reconciliation'
  const subtitle = s.mode === 'list' && s.status === 'ready' ? `${s.cycles.length} cycles on this page. Page ${s.pageIndex + 1}.`
    : s.mode === 'scope' ? `Select the actual register assets for this cycle. ${s.selection.assets.length} selected. Page ${s.registerPageIndex + 1}.`
    : s.mode === 'detail' && cycle?.observations_truncated ? 'Only the latest 100 observations are shown here. Browse all observations for the complete record.'
    : s.mode === 'observations' ? `Page ${s.obsPageIndex + 1}.` : s.mode === 'source' ? `Showing ${s.sourceRows.length} of ${s.sourceTotal}. Page ${s.sourcePageIndex + 1}. Imported assets are accepted as loaded; ItOpsLead approval is not required.` : s.mode === 'source-edit' ? 'Imported assets are accepted as loaded. Verification is optional; save only fields you checked.' : ''
  const backTarget = reconciliationBack(view)
  const onBack = s.mode === 'source-edit' ? () => update({ mode: 'source', sourceSelected: null, status: 'ready', message: '' }) : backTarget === null ? undefined
    : backTarget === 'list' ? () => { void readList(s.pageIndex, s.cursors) }
    : backTarget === 'discrepancies' ? () => update({ mode: 'discrepancies', discrepancy: null, status: 'ready', message: '' })
    : backTarget.kind === 'scope' ? () => update({ mode: 'scope', status: 'ready', message: '', needsRefresh: false })
    : () => { void readDetail(backTarget.cycleId) }

  return React.createElement(RecordContent, {
    view: s.mode === 'operation' || s.mode === 'source-edit' ? 'form' : s.mode === 'detail' || s.mode === 'discrepancy' || s.mode === 'receipt' ? 'detail' : 'list',
    title, subtitle, status: s.status, message: s.message, openText: s.mode === 'scope' ? 'Toggle asset in scope'
      : s.mode === 'discrepancies' ? 'Open finding' : 'Open cycle',
    columns: s.mode === 'list' ? LIST_COLUMNS : s.mode === 'discrepancies' ? DISCREPANCY_COLUMNS : s.mode === 'observations' ? OBSERVATION_COLUMNS : s.mode === 'source' ? SOURCE_COLUMNS : SCOPE_COLUMNS,
    emptyMessage: s.mode === 'list' ? 'No reconciliation cycles are recorded yet. Open a cycle to begin a physical drive.'
      : s.mode === 'scope' ? 'No registered assets were returned for this page.'
      : s.mode === 'discrepancies' ? 'No findings are recorded for this cycle.'
      : 'No physical observations are recorded for this cycle.',
    rows: s.mode === 'list' ? s.cycles.map(cycleRow) : s.mode === 'discrepancies' ? (cycle?.discrepancies ?? []).map(discrepancyRow)
      : s.mode === 'observations' ? s.observations.map(o => observationRow(o, cycle!)) : s.mode === 'source' ? sourceRows : scopeRows,
    facts: s.mode === 'source-edit' && s.sourceSelected ? [
      { label: 'Workbook row', value: `${s.sourceSelected.sheet_tab} · ${s.sourceSelected.sheet_row_number}` },
      { label: 'Asset', value: s.sourceSelected.asset_tag ?? s.sourceSelected.serial_number ?? 'Not linked' },
      { label: 'Raw location', value: s.sourceSelected.location ?? 'Not recorded' },
      { label: 'Raw status', value: s.sourceSelected.asset_status ?? 'Not recorded' },
      { label: 'Source digest', value: s.sourceSelected.source_file_digest },
    ] : facts, events, sections: s.mode === 'source-edit' ? [{ id: 'source-confirmation', title: 'Verified fields', description: 'Optional verification records your signed-in identity. Raw workbook data stays intact; no verification is needed to accept the imported asset.', fields: [
      field(s.values, 'vendor', 'Vendor'), field(s.values, 'assigned_to', 'Assigned to'), field(s.values, 'employee_id', 'Employee ID'), field(s.values, 'location', 'Location'), field(s.values, 'asset_status', 'Asset status'),
      field(s.values, 'configuration', 'Configuration'), field(s.values, 'software', 'Software'), field(s.values, 'purchase_price', 'Purchase price'), field(s.values, 'invoice_number', 'Invoice / PO'), field(s.values, 'warranty_expiry', 'Warranty expiry', 'date'), field(s.values, 'amc_evidence', 'AMC evidence'), field(s.values, 'evidence_reference', 'Evidence reference')
    ] }] : sections, actions, onOpenRecord, onAction, onBack,
    onFieldChange: pending.current || s.needsRefresh ? undefined : (id, value) => {
      if (!saving.current && !pending.current && !current.current.needsRefresh)
        update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'operation' ? submit : s.mode === 'source-edit' ? saveSource : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList(s.pageIndex, s.cursors) }
      : s.mode === 'source' ? () => { void readSource(s.sourcePageIndex, s.sourceCursors) }
      : s.mode === 'detail' && cycle ? () => { void readDetail(cycle.cycle_id) } : undefined,
  })
}

/** One read lifetime per mount; obsolete responses cannot cross sessions. */
export default function ReconciliationWorkspace(props: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(ReconciliationSurface, props)
}
