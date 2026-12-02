import * as React from 'react'
import S44Generated from '../generated/S44RequestRegister'
import { parseAssetPage, type AssetDisplayRow } from './S9AssetRegister'
import { parseAssetRecord } from './asset-detail-read'
import { normaliseSerial } from '../../../../src/services/asset-registry'
import { failureText, object, workflowJson, WorkflowError } from './workflow-api'
import { action, field, type FormValues, type ContentAction, type ContentSection } from './workflow-content'
import { parseSoftwareProducts, softwareRequestContext, parseRequest, parseRequestList, parseSku, requestContext, requestAssetFacts, type RequestAsset, REQUEST_STATES, REQUEST_TRIGGERS, LOAN_EXTENSION_STATES, UNRECONCILED_COMPANY_EMAIL,
  parseLoanExtension, parseLoanExtensionList, type RequestRecord, type SkuOption, type LoanExtensionRecord } from './request-read'
import { createSoftwareRequestBody, createRequestBody, evidenceBody, evidenceForm, fulfilmentBody, fulfilmentForm, requestForm,
  componentCompletionForm, componentCompletionBody, extensionForm, extensionBody, extensionDecisionBody, extensionExecuteBody } from './request-forms'
import { parseEstatePage } from './estate-read'
import JoinerReservationWorkspace from './JoinerReservationWorkspace'
import FinanceBreachWorkspace from './FinanceBreachWorkspace'
import ProviderAssignmentWorkspace from './ProviderAssignmentWorkspace'
import ProvisionalPeopleWorkspace from './ProvisionalPeopleWorkspace'

// rigor: small — Astra corrective pass: loan extension raise/decide/execute
// and its own scoped list/detail, built into this existing RecordContent
// surface per root's explicit ratification (root-feedback.md, "Root rejects
// UI ownership claim" and the corrective pass after it). No new screen, no
// new router — the same S44Generated content component, driven by view name,
// exactly like the acquisition flow already is.
type View = 'list' | 'filter' | 'create' | 'detail' | 'verify' | 'fulfil' | 'approve' | 'reject' | 'cancel'
  | 'reservation' | 'breach' | 'provider' | 'complete_component' | 'extensions' | 'extension' | 'extend' | 'extension-reject' | 'provisional'
type State = { view: View; status: 'idle' | 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: RequestRecord[]; record: RequestRecord | null; values: FormValues; skus: SkuOption[];
  softwareProducts: { value: string; label: string }[]; ownAssets: { value: string; label: string; sources: Record<string, unknown>[] }[]; selectedAsset: RequestAsset | null;
  stock: AssetDisplayRow[]; stockCursor: string | null; evidenceAssetId: string | null; evidenceSerial: string | null;
  extensionRows: LoanExtensionRecord[]; extension: LoanExtensionRecord | null; extensionAssetId: string | null;
  extensionMinimumDays: number; managers: { value: string; label: string }[]; managersCursor: string | null }
type Attempt = { path: string; body: string; requestId?: string; kind?: 'request' | 'extension' }
// rigor: small — bounded R24/R26 UI lane, r24-ui-plan.md.
const stateLabel = (code: number) => `${String(code).padStart(4, '0')} · ${REQUEST_STATES[code] ?? 'State recorded'}`
const extensionStateLabel = (code: number) => `${String(code).padStart(4, '0')} · ${LOAN_EXTENSION_STATES[code] ?? 'State recorded'}`
const shown = (value: string | null | undefined) => value || 'Not recorded'
const when = (value: string) => new Date(value).toLocaleString()
// docs/LOAN-EXTENSION-DECISION-2026-09-08.md: 3 is the dated decision's own
// stated minimum; the live loaner.extension_minimum_days value is read from
// the published policy at raise/decide time and enforced server-side. This
// is only the form's advisory copy, never the authority.
const EXTENSION_MINIMUM_DAYS_HINT = 3

/** S1 creation, S44 register, S6 tracking and S4 decisions share the one approved
 * content surface. SessionRoot retains navigation and session ownership. */
/** C60: from the Finance leg onward the budget evaluation opens for anyone who can see the request; the service decides who reads and who evaluates, and its refusal is shown as is. */
const financeLegOpen=(record:RequestRecord|null|undefined):boolean=>(record?.stamp.request_state_code??0)>=240
// The person a loaner may go to while a live hardware request waits: the requester, or a reconciled joiner. Mirrors assertLoanBasis; the server decides.
const awaitingBorrower = (record: RequestRecord): string | null => record.request.software_product_id != null || ![210, 220, 225, 230, 240, 250, 270].includes(record.stamp.request_state_code) ? null
  : record.beneficiary ? record.beneficiary.reconciled_person_id : record.request.requester_employee_id
/** Scrolls the S44 status line into view and moves focus to it, so a submit's result is seen and announced. */
export function revealStatus(root: Pick<ParentNode, 'querySelector'> = document): boolean {
  const line = root.querySelector<HTMLElement>('[data-ui-s44] [data-ui-status]')
  if (!line) return false
  line.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  line.tabIndex = -1
  line.focus({ preventScroll: true })
  return true
}
export default function S44RequestWorkspace({ csrfToken, initialView = 'list', initialBeneficiaryFilter = null, initialRequestId, onSessionExpired, onBack, onReturnAsset, onIssueLoaner }: {
  csrfToken: string; initialView?: 'list' | 'create';
  initialBeneficiaryFilter?: { id: string; kind: 'provisional' | 'reconciled' } | null;
  initialRequestId?: string;
  onReturnAsset?: (assetId: string, requestRef: string) => void;
  /** prd.md:234 awaiting-new: opens the existing loan_issue command bound to this request. The server re-checks the request and the borrower. */
  onIssueLoaner?: (entry: { kind: 'request'; id: string; borrowerPersonId: string; label: string }) => void;
  onSessionExpired?: () => void; onBack?: () => void;
}): React.ReactElement {
  const beneficiaryFilter = React.useRef(initialBeneficiaryFilter)
  const [state, setState] = React.useState<State>({ view: initialRequestId ? 'detail' : initialView, status: 'idle', message: '', rows: [], record: null,
    values: {}, skus: [], softwareProducts: [], ownAssets: [], selectedAsset: null, stock: [], stockCursor: null, evidenceAssetId: null, evidenceSerial: null,
    extensionRows: [], extension: null, extensionAssetId: null, extensionMinimumDays: EXTENSION_MINIMUM_DAYS_HINT,
    managers: [], managersCursor: null })
  const current = React.useRef(state)
  const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false)
  const pending = React.useRef<Attempt | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => {
    active.current?.abort(); const controller = new AbortController(); active.current = controller
    update({ status, message: '' }); return controller
  }
  const fail = (error: unknown, controller: AbortController) => {
    if (!controller.signal.aborted) update({ status: 'error', message: failureText(error) })
  }
  const loadSoftwareProducts = async () => {
    const controller = begin()
    try {
      const payload = await workflowJson('/api/requests/software-products', controller.signal, onSessionExpired)
      const softwareProducts = parseSoftwareProducts(payload)
      controller.signal.throwIfAborted()
      update({ softwareProducts, status: 'ready', message: softwareProducts.length ? (object(payload).truncated ? 'Showing the first 200 approved products. Contact IT if your product is missing.' : '') : 'No approved software products are available to request.' })
    } catch (error) { fail(error, controller) }
  }
  const readList = async () => {
    if (saving.current) return
    pending.current = null
    const controller = begin(); update({ view: 'list', record: null, values: {}, evidenceAssetId: null, evidenceSerial: null })
    try {
      const filter = beneficiaryFilter.current
      const query = filter ? '?' + new URLSearchParams({ beneficiary_id: filter.id, beneficiary_kind: filter.kind }) : ''
      const rows = parseRequestList(await workflowJson('/api/requests' + query, controller.signal, onSessionExpired))
      controller.signal.throwIfAborted(); update({ rows, status: 'ready' })
    } catch (error) { fail(error, controller) }
  }
  const readDetail = async (id: string) => {
    if (saving.current) return
    pending.current = null
    const controller = begin(); update({ view: 'detail', record: null, values: {}, evidenceAssetId: null, evidenceSerial: null })
    try { const record = parseRequest(await workflowJson('/api/requests/' + encodeURIComponent(id), controller.signal, onSessionExpired), id); controller.signal.throwIfAborted(); update({ record, status: 'ready' }) }
    catch (error) { fail(error, controller) }
  }
  const readExtensionList = async () => {
    if (saving.current) return
    pending.current = null
    const controller = begin(); update({ view: 'extensions', extension: null, values: {}, extensionAssetId: null })
    try { const extensionRows = parseLoanExtensionList(await workflowJson('/api/loan-extensions', controller.signal, onSessionExpired)); controller.signal.throwIfAborted(); update({ extensionRows, status: 'ready' }) }
    catch (error) { fail(error, controller) }
  }
  const readExtensionDetail = async (id: string) => {
    if (saving.current) return
    pending.current = null
    const controller = begin(); update({ view: 'extension', extension: null, values: {} })
    try { const extension = parseLoanExtension(await workflowJson('/api/loan-extensions/' + encodeURIComponent(id), controller.signal, onSessionExpired), id); controller.signal.throwIfAborted(); update({ extension, status: 'ready' }) }
    catch (error) { fail(error, controller) }
  }
  const loadOwnAssets = async () => {
    const controller = begin(); update({ ownAssets: [], selectedAsset: null })
    try {
      const person = object(await workflowJson('/auth/whoami', controller.signal, onSessionExpired))
      if (typeof person.person_id !== 'string' || !person.person_id) throw Error('Employee identity could not be loaded.')
      const ownAssets: State['ownAssets'] = []; const seen = new Set<string>(); let cursor: string | null = null
      do {
        const query = new URLSearchParams({ limit: '100' }); if (cursor) query.set('after', cursor)
        const payload = object(await workflowJson(`/api/people/${encodeURIComponent(person.person_id)}/holdings?${query}`, controller.signal, onSessionExpired))
        const page = parseEstatePage(payload, 'holdings')
        for (const item of page.items) if (item.assetId) {
          const raw = (payload.items as Record<string, unknown>[]).find(row => row.asset_id === item.assetId)!
          if (raw.active === true && [10, 30].includes(Number(raw.asset_class_code))) ownAssets.push({ value: item.assetId, label: `${item.title} · ${item.cells[1]}`, sources: raw.source_links as Record<string, unknown>[] })
        }
        cursor = page.nextCursor
        if (cursor && seen.has(cursor)) throw Error('Holdings pagination repeated. Reload your devices.')
        if (cursor) seen.add(cursor)
      } while (cursor)
      controller.signal.throwIfAborted()
      const selected = ownAssets.length === 1 ? ownAssets[0]!.value : ''
      update({ ownAssets, values: { ...current.current.values, existing_asset_id: selected }, status: 'ready', message: ownAssets.length ? '' : 'No asset is linked to your employee record. Ask IT to correct the assignment before requesting a change.' })
      if (selected) await loadSelectedAsset(selected)
    } catch (error) { fail(error, controller) }
  }
  const loadSelectedAsset = async (id: string) => {
    update({ selectedAsset: null })
    const option = current.current.ownAssets.find(asset => asset.value === id)
    if (!option) return
    const controller = begin()
    try {
      const asset = parseAssetRecord(await workflowJson(`/api/assets/${encodeURIComponent(id)}`, controller.signal, onSessionExpired), id) as RequestAsset
      controller.signal.throwIfAborted()
      update({ selectedAsset: { ...asset, source_links: asset.source_links ?? option.sources }, status: 'ready' })
    } catch (error) { fail(error, controller) }
  }
  // A submit's outcome renders in the status line at the top; Submit sits at the foot of a long form.
  const revealOnSettle = React.useRef(false)
  React.useEffect(() => {
    if (!revealOnSettle.current || (state.status !== 'success' && state.status !== 'error')) return
    revealOnSettle.current = false
    revealStatus()
  }, [state])
  React.useEffect(() => {
    if (initialRequestId) void readDetail(initialRequestId)
    else if (initialView === 'list') void readList()
    else update({ status: 'ready' })
    return () => { active.current?.abort() }
  }, [])

  const write = async (attempt: Attempt) => {
    if (saving.current) return
    saving.current = true; pending.current = attempt; revealOnSettle.current = true
    const controller = begin('saving')
    try {
      if (attempt.kind === 'extension') {
        const extension = parseLoanExtension(await workflowJson(attempt.path, controller.signal, onSessionExpired, { csrfToken, body: attempt.body }), attempt.requestId)
        controller.signal.throwIfAborted(); pending.current = null
        update({ view: 'extension', extension, values: {}, status: 'success', message: 'Saved. The current extension state is shown below.' })
      } else {
        const record = parseRequest(await workflowJson(attempt.path, controller.signal, onSessionExpired, { csrfToken, body: attempt.body }), attempt.requestId)
        controller.signal.throwIfAborted(); pending.current = null
        update({ view: 'detail', record, values: {}, status: 'success', message: 'Saved. The current request state is shown below.' })
      }
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) pending.current = null
      fail(error, controller)
    } finally { saving.current = false }
  }
  const loadStock = async (more = false) => {
    if (saving.current) return
    const before = current.current; const after = more ? before.stockCursor : null
    const controller = begin()
    try {
      const query = new URLSearchParams({ state_code: '110', limit: '50' }); if (after) query.set('after', after)
      const page = parseAssetPage(await workflowJson('/api/assets?' + query, controller.signal, onSessionExpired), after ?? undefined)
      controller.signal.throwIfAborted()
      update({ stock: more ? [...before.stock, ...page.rows] : page.rows, stockCursor: page.nextCursor, status: 'ready',
        message: page.rows.length === 0 && !more ? 'No verified ready stock was returned. Stock confirmation requires an actual observation.' : '' })
    } catch (error) { fail(error, controller) }
  }
  const openForm = async (view: 'verify' | 'fulfil') => {
    if (saving.current || !current.current.record?.allowed_actions.includes(view)) return
    const context = requestContext(current.current.record!)
    pending.current = null; update({ view, values: {}, evidenceAssetId: context?.asset_id ?? null, evidenceSerial: context?.asset_snapshot.serial_number ?? null, message: '' })
    if (view === 'fulfil') { void loadStock(); return }
    const controller = begin()
    try {
      const results = await Promise.allSettled([1, 2, 3, 4].map(async code => parseSku(await workflowJson(`/api/catalog/skus/${code}/current`, controller.signal, onSessionExpired), code)))
      controller.signal.throwIfAborted()
      const failed = results.find(result => result.status === 'rejected')
      if (failed?.status === 'rejected') throw failed.reason
      update({ skus: results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []), status: 'ready' })
    } catch (error) { fail(error, controller) }
  }
  const findManagers = async () => {
    if (saving.current) return
    const before = current.current
    const search = String(before.values.hiring_manager_search ?? '').trim()
    const controller = begin()
    try {
      const query = new URLSearchParams({ status: 'active', limit: '25' }); if (search) query.set('q', search)
      const page = parseEstatePage(await workflowJson('/api/people?' + query, controller.signal, onSessionExpired), 'people')
      const managers = page.items.map(person => ({ value: person.id, label: `${person.title} · ${person.cells[1]} · ${person.cells[4]}` }))
      controller.signal.throwIfAborted()
      update({ managers, managersCursor: page.nextCursor, status: 'ready', message: managers.length ? '' : 'No active people matched this search.' })
    } catch (error) { fail(error, controller) }
  }
  const findDevice = async () => {
    if (saving.current) return
    const isExtend = current.current.view === 'extend'
    const serial = normaliseSerial(String(current.current.values.device_serial ?? ''))
    if (!serial || serial.length > 100) { update({ status: 'error', message: 'Enter a valid device serial.' }); return }
    const controller = begin(); update(isExtend ? { extensionAssetId: null } : { evidenceAssetId: null, evidenceSerial: null })
    try {
      const payload = await workflowJson('/api/assets/by-serial/' + encodeURIComponent(serial), controller.signal, onSessionExpired)
      const id = object(payload).asset_id
      const asset = parseAssetRecord(payload, typeof id === 'string' ? id : '')
      if (normaliseSerial(asset.serial_number ?? '') !== serial) throw Error('Serial mismatch')
      controller.signal.throwIfAborted()
      if (isExtend) update({ extensionAssetId: asset.asset_id, status: 'ready', message: 'Device found. Confirm this is the loaned device before submitting the extension.' })
      else update({ evidenceAssetId: asset.asset_id, evidenceSerial: asset.serial_number, status: 'ready', message: 'Device found. Check its identity against the evidence before verifying.' })
    } catch (error) { fail(error, controller) }
  }
  const submit = () => {
    if (saving.current || current.current.status === 'loading') return
    if (pending.current) { void write(pending.current); return }
    const s = current.current
    try {
      if (s.view === 'create') {
        if (s.values.request_kind === 'software') { void write({ path: '/api/requests/software', body: createSoftwareRequestBody(s.values, crypto.randomUUID(), s.softwareProducts, s.managers) }); return }
        if (s.values.trigger_code !== '30' && s.selectedAsset?.asset_id !== s.values.existing_asset_id) throw Error('Load and review your selected device before submitting.')
        void write({ path: '/api/requests', body: createRequestBody(s.values, crypto.randomUUID(), s.managers, s.ownAssets.map(asset => asset.value)) }); return
      }
      if (s.view === 'extend') {
        void write({ path: '/api/loan-extensions', kind: 'extension', body: extensionBody(s.values, crypto.randomUUID(), s.extensionAssetId) })
        return
      }
      if (s.view === 'extension-reject') {
        if (!s.extension) return
        void write({ path: `/api/loan-extensions/${encodeURIComponent(s.extension.extension.extension_id)}/decision`, kind: 'extension',
          requestId: s.extension.extension.extension_id, body: extensionDecisionBody(s.extension, crypto.randomUUID(), 'reject', s.values) })
        return
      }
      const record = s.record
      if (!record) return
      const base = '/api/requests/' + encodeURIComponent(record.request.request_id)
      if (!record.allowed_actions.includes(s.view)) return
      const body = s.view === 'verify' ? evidenceBody(record, s.values, s.evidenceAssetId)
        : s.view === 'fulfil' ? fulfilmentBody(record, s.values)
        : s.view === 'complete_component' ? componentCompletionBody(record, s.values, crypto.randomUUID())
        : JSON.stringify({ expected_state_code: record.stamp.request_state_code, action: s.view, ...(['approve', 'reject'].includes(s.view) && typeof s.values.reason === 'string' && s.values.reason.trim() ? { reason: s.values.reason.trim() } : {}) })
      if (s.view === 'reject' && (typeof s.values.reason !== 'string' || !s.values.reason.trim() || s.values.reason.length > 1000)) throw Error('Enter a rejection reason of at most 1000 characters.')
      if (s.view === 'approve' && typeof s.values.reason === 'string' && s.values.reason.length > 1000) throw Error('Keep approval notes within 1000 characters.')
      void write({ path: base + (s.view === 'verify' ? '/evidence' : s.view === 'fulfil' ? '/fulfilment' : s.view === 'complete_component' ? '/complete-component' : '/decision'), body, requestId: record.request.request_id })
    } catch (error) { revealOnSettle.current = true; update({ status: 'error', message: error instanceof Error ? error.message : 'Check the form.' }) }
  }
  const onExtensionAction = (id: string): boolean => {
    const s = current.current, extension = s.extension
    if (id === 'extend') { active.current?.abort(); pending.current = null; update({ view: 'extend', values: {}, extensionAssetId: null, extension: null, status: 'ready', message: '' }); return true }
    if (id === 'view-extensions') { void readExtensionList(); return true }
    if (id === 'find-device' && s.view === 'extend') { void findDevice(); return true }
    if (!extension) return false
    if (!extension.allowed_actions.includes(id as 'approve' | 'reject' | 'execute')) return false
    if (id === 'reject') { pending.current = null; update({ view: 'extension-reject', values: {}, message: '', status: 'ready' }); return true }
    if (id === 'approve') {
      void write({ path: `/api/loan-extensions/${encodeURIComponent(extension.extension.extension_id)}/decision`, kind: 'extension',
        requestId: extension.extension.extension_id, body: extensionDecisionBody(extension, crypto.randomUUID(), 'approve', {}) })
      return true
    }
    if (id === 'execute') {
      void write({ path: `/api/loan-extensions/${encodeURIComponent(extension.extension.extension_id)}/execute`, kind: 'extension',
        requestId: extension.extension.extension_id, body: extensionExecuteBody(extension, crypto.randomUUID()) })
      return true
    }
    return false
  }
  const applyBeneficiaryFilter = () => {
    const id = String(current.current.values.beneficiary_filter_id ?? '').trim()
    const kind = current.current.values.beneficiary_filter_kind === 'reconciled' ? 'reconciled' : 'provisional'
    if (!id) { update({ status: 'error', message: 'Enter a provisional or reconciled beneficiary ID.' }); return }
    beneficiaryFilter.current = { id, kind }; void readList()
  }
  const onAction = (id: string) => {
    if (saving.current || current.current.status === 'loading') return
    if (id === 'new') { active.current?.abort(); pending.current = null; update({ view: 'create', values: {}, record: null, selectedAsset: null, ownAssets: [], status: 'ready', message: '' }); return }
    if (id === 'filter-beneficiary') { active.current?.abort(); pending.current = null; update({ view: 'filter', values: { beneficiary_filter_id: beneficiaryFilter.current?.id ?? '', beneficiary_filter_kind: beneficiaryFilter.current?.kind ?? 'provisional' }, status: 'ready', message: '' }); return }
    if (id === 'submit' && current.current.view === 'filter') { applyBeneficiaryFilter(); return }
    if (id === 'submit' || id === 'retry-write') { submit(); return }
    if (id === 'more-stock') { void loadStock(true); return }
    if (onExtensionAction(id)) return
    const record = current.current.record
    if (id === 'find-device') { void findDevice(); return }
    if (id === 'find-manager') { void findManagers(); return }
    if (id === 'view-provisional') { active.current?.abort(); pending.current = null; update({ view: 'provisional', values: {}, record: null, status: 'ready', message: '' }); return }
    if (id === 'reload') { if (current.current.view === 'create') { if (current.current.values.request_kind === 'software') void loadSoftwareProducts(); else void loadOwnAssets(); return }; record ? void readDetail(record.request.request_id) : void readList(); return }
    if (id === 'return-old-asset' && record?.stamp.request_state_code === 260 && onReturnAsset) {
      const context = requestContext(record)
      if (context) onReturnAsset(context.asset_id, record.request.request_ref ?? record.request.request_id)
      return
    }
    if (id === 'issue-loaner' && onIssueLoaner && record) { const borrower = awaitingBorrower(record)
      if (borrower) onIssueLoaner({ kind: 'request', id: record.request.request_id, borrowerPersonId: borrower, label: `Request ${record.request.request_ref ?? record.request.request_id} (awaiting new device)` })
      return }
    if(id === 'breach' && financeLegOpen(record)){update({view:'breach'});return}
    if(id === 'reservation' && record?.request.trigger_code === 30 && record.beneficiary?.provisional_id){update({view:'reservation'});return}
    if (!record?.allowed_actions.includes(id)) return
    // software_assign is never a generic write: it only opens the source-bound reserve flow.
    if (id === 'software_assign') { update({ view: 'provider' }); return }
    if (id === 'software_pool_check') { void write({ path: `/api/requests/${encodeURIComponent(record.request.request_id)}/software-pool`, requestId: record.request.request_id, body: '{}' }); return }
    if (id === 'verify' || id === 'fulfil') { void openForm(id); return }
    if (id === 'complete_component' || id === 'approve' || id === 'reject' || id === 'cancel') { pending.current = null; update({ view: id, values: {}, message: '', status: 'ready' }); return }
    if (id === 'execute') void write({ path: `/api/requests/${encodeURIComponent(record.request.request_id)}/execute`,
      requestId: record.request.request_id, body: JSON.stringify({ expected_state_code: record.stamp.request_state_code }) })
  }
  if (state.view === 'provisional') {
    return React.createElement(ProvisionalPeopleWorkspace, { csrfToken, onSessionExpired, onBack: () => { void readList() } })
  }
  if(state.view === 'breach' && state.record)return React.createElement(FinanceBreachWorkspace,{requestId:state.record.request.request_id,csrfToken,onSessionExpired,onBack:()=>{void readDetail(state.record!.request.request_id)}})
  if(state.view === 'reservation' && state.record)return React.createElement(JoinerReservationWorkspace,{requestId:state.record.request.request_id,csrfToken,onSessionExpired,onBack:()=>{void readDetail(state.record!.request.request_id)}})
  if(state.view === 'provider' && state.record)return React.createElement(ProviderAssignmentWorkspace,{requestId:state.record.request.request_id,csrfToken,onSessionExpired,onBack:()=>{void readDetail(state.record!.request.request_id)}})
  const record = state.record
  const context = record ? requestContext(record) : null
  const softwareContext = record ? softwareRequestContext(record) : null
  const extension = state.extension
  const isExtensionView = ['extensions', 'extension', 'extend', 'extension-reject'].includes(state.view)
  const facts = record ? [
    { label: 'Request', value: shown(record.request.request_ref) }, { label: 'Requester', value: record.requester.name },
    { label: 'Email', value: record.requester.company_email }, { label: 'Office city', value: shown(record.requester.office_city) },
    ...(softwareContext ? [
      { label: 'Request type', value: 'Software access' }, { label: 'Software product', value: String(softwareContext.product_snapshot.product_name) },
      { label: 'Product ID', value: softwareContext.product_id }, { label: 'Employee reason', value: softwareContext.reason },
      { label: 'Vendor', value: String(softwareContext.product_snapshot.vendor_name ?? 'Not recorded') },
      { label: 'Product source event', value: String(softwareContext.product_snapshot.last_event_id ?? 'Not recorded') },
      { label: 'Product details', value: 'Saved at submission; later catalogue changes do not alter this ticket.' },
      ...(record.stamp.request_state_code === 250 ? [{ label: 'Assignment', value: 'Awaiting verified IT assignment. Provider execution requires authorised tenant mapping and operational acceptance; approval alone does not grant access.' }] : []),
    ] : [
      { label: 'Reason', value: REQUEST_TRIGGERS[Number(record.request.trigger_code)] ?? String(record.request.trigger_code) },
      { label: 'Confirmed catalogue code', value: record.request.sku_code === null ? 'Pending IT confirmation' : String(record.request.sku_code) },
      { label: 'Platform preference', value: record.request.platform_choice === true ? 'Mac, subject to verified eligibility' : 'No Mac preference recorded' },
    ]),
    { label: 'State', value: stateLabel(record.stamp.request_state_code) },
    { label: 'With', value: record.approvers.map(person => person.company_email).join(record.events.some(e => (e.delta.routing as Record<string, unknown> | undefined)?.policy === 'named-org-owner-v1') && record.stamp.request_state_code === 220 ? ' or ' : ', ') || 'No current approver' },
    ...(context ? [{ label: 'Employee reason', value: context.reason }, { label: 'Asset details', value: 'Saved at submission; later register changes do not alter this ticket.' }, ...requestAssetFacts(context.asset_snapshot)] : []),
    ...(context && record.stamp.request_state_code === 260 ? [{ label: 'Old device return', value: 'Return the previous device to ItOpsLead / IT. IT records physical receipt against this asset in Returns and disposal.' }] : []),
    ...record.events.filter(event => event.delta.component_upgrade && typeof event.delta.component_upgrade === 'object')
      .slice(-1).flatMap(event => {
        const plan = event.delta.component_upgrade as Record<string, unknown>
        return [{ label: 'RAM upgrade target', value: String(plan.target_ram_gb) + ' GB' },
          { label: 'Quoted component cost', value: String(plan.quoted_cost_paise) + ' paise' },
          { label: 'Compatibility evidence', value: String(plan.compatibility_ref ?? 'Not recorded') },
          { label: 'Useful-life evidence', value: String(plan.eligibility_ref ?? 'Not recorded') }]
      }),
    ...(record.stamp.request_state_code === 265 ? [{ label: 'RAM upgrade', value: 'Installation completed on the existing device. Custody remains with the recorded holder.' }] : []),
    ...(record.pending_reason ? [{ label: 'Pending', value: record.pending_reason }] : []),
    ...(state.evidenceSerial ? [{ label: 'Device found', value: state.evidenceSerial }] : []),
    ...(record.beneficiary ? [
      { label: 'Beneficiary', value: record.beneficiary.full_name },
      { label: 'Beneficiary start date', value: record.beneficiary.start_date },
      { label: 'Beneficiary role', value: shown(record.beneficiary.role_text) },
      { label: 'Beneficiary level', value: shown(record.beneficiary.level_text) },
      { label: 'Beneficiary location', value: shown(record.beneficiary.location_text) },
      { label: 'Hiring manager', value: record.beneficiary.hiring_manager_person_id },
      { label: 'Beneficiary contact', value: shown(record.beneficiary.company_email) },
    ] : []),
  ] : extension && (state.view === 'extension' || state.view === 'extension-reject') ? [
    { label: 'Extension', value: extension.extension.extension_id.slice(0, 8) },
    { label: 'Asset', value: extension.extension.asset_id.slice(0, 8) },
    { label: 'Current holder', value: extension.extension.requester_employee_id },
    { label: 'Current return date', value: extension.extension.current_return_by },
    { label: 'Requested return date', value: extension.extension.requested_return_by },
    { label: 'Reason', value: extension.extension.reason },
    { label: 'State', value: extensionStateLabel(extension.extension_state_code) },
  ] : state.view === 'create' && state.selectedAsset ? requestAssetFacts(state.selectedAsset) : []
  let sections: ContentSection[] = state.view === 'filter' ? [{ id: 'beneficiary-filter', title: 'Filter requests by beneficiary', description: 'Use the exact provisional or reconciled person ID returned by the request service.', fields: [
    field(state.values, 'beneficiary_filter_id', 'Beneficiary ID', 'text', { required: true }),
    field(state.values, 'beneficiary_filter_kind', 'Beneficiary kind', 'select', { required: true, options: [{ value: 'provisional', label: 'Provisional' }, { value: 'reconciled', label: 'Reconciled' }] }),
  ] }]
    : state.view === 'create' ? requestForm(state.values, state.managers, state.ownAssets, state.softwareProducts)
    : state.view === 'verify' && record ? evidenceForm(record, state.values, state.skus)
    : state.view === 'fulfil' ? fulfilmentForm(state.values, state.stock.map(row => ({ value: row.id, label: [row.tag, row.sn, row.model].filter(Boolean).join(' · ') || row.id })))
    : state.view === 'complete_component' ? componentCompletionForm(state.values)
    : state.view === 'reject' ? [{ id: 'rejection', title: 'Reject this request', description: 'The reason becomes part of the request record.', fields: [field(state.values, 'reason', 'Rejection reason', 'textarea', { required: true })] }]
    : state.view === 'approve' ? [{ id: 'approval', title: 'Approve this request', description: 'Your decision and notes travel with the ticket to ItOpsLead.', fields: [field(state.values, 'reason', 'Approval notes (optional)', 'textarea')] }]
    : state.view === 'extend' ? extensionForm(state.values, state.extensionMinimumDays)
    : state.view === 'extension-reject' ? [{ id: 'extension-rejection', title: 'Reject this extension', description: 'The reason becomes part of the extension record.', fields: [field(state.values, 'reason', 'Rejection reason', 'textarea', { required: true })] }]
    : []
  if (pending.current) sections = sections.map(section => ({ ...section, fields: section.fields.map(f => ({ ...f, readOnly: true })) }))
  const extensionActionLabels: Record<string, string> = { approve: 'Approve extension', reject: 'Reject extension', execute: 'Execute extension' }
  const actions: ContentAction[] = pending.current ? [action('retry-write', 'Retry the same attempt', true)]
    : state.view === 'list' ? [action('new', 'New request', true), action('filter-beneficiary', 'Filter by beneficiary'), action('view-extensions', 'Loan extensions'), action('view-provisional', 'Provisional joiners')]
    : state.view === 'extensions' ? [action('extend', 'Extend a loaner', true)]
    : state.view === 'detail' && record ? record.allowed_actions.filter(id => id !== 'software_assign').map(id => action(id,
      ({ software_pool_check: 'Check seat availability', approve: 'Approve', reject: 'Reject', cancel: 'Cancel request', verify: 'Verify evidence', fulfil: 'Record fulfilment', execute: 'Issue selected stock', complete_component: 'Confirm RAM installation' } as Record<string, string>)[id]!, id === 'approve'))
    : state.view === 'extension' && extension ? extension.allowed_actions.map(id => action(id, extensionActionLabels[id]!, id === 'approve'))
    : [action('submit', state.view === 'filter' ? 'Apply filter' : state.view === 'create' ? 'Submit request' : state.view === 'verify' ? 'Confirm evidence'
        : state.view === 'complete_component' ? 'Confirm RAM installation' : state.view === 'fulfil' ? 'Save fulfilment checks' : state.view === 'reject' ? 'Confirm rejection' : state.view === 'approve' ? 'Confirm approval'
        : state.view === 'extend' ? 'Submit extension' : state.view === 'extension-reject' ? 'Confirm rejection'
        : 'Confirm cancellation', true),
      ...(state.view === 'verify' && record && !context && [10, 20, 50].includes(Number(record.request.trigger_code)) ? [action('find-device', 'Find device')] : []),
      ...(state.view === 'extend' ? [action('find-device', 'Find device')] : []),
      ...(state.view === 'create' && state.values.on_behalf === true ? [action('find-manager', 'Find hiring manager')] : []),
      ...(state.view === 'fulfil' && state.stockCursor ? [action('more-stock', 'Load more stock')] : [])]
  if(state.view === 'detail' && financeLegOpen(record) && !pending.current)actions.push(action('breach','Budget evaluation'))
  if(state.view === 'detail' && record?.request.trigger_code === 30 && record.beneficiary?.provisional_id && !pending.current)actions.push(action('reservation','Joiner reservation'))
  if(state.view === 'detail' && record?.allowed_actions.includes('software_assign') && !pending.current)actions.push(action('software_assign','Provider assignment'))
  if (state.view === 'detail' && record && onIssueLoaner && awaitingBorrower(record) && !pending.current) actions.push(action('issue-loaner', 'Issue a loaner while awaiting'))
  if (state.view === 'detail' && record?.stamp.request_state_code === 260 && context && onReturnAsset && !pending.current)
    actions.push(action('return-old-asset', 'Confirm old device return'))
  if (state.status === 'error' && !pending.current) actions.push(action('reload', 'Reload current record'))
  const titles: Record<View, string> = { reservation:'Joiner stock reservation', breach:'Budget breach evaluation', provider:'Provider assignment', list: 'Requests', filter: 'Filter requests', create: 'Request a device', detail: 'Request tracker', verify: 'Verify request',
    complete_component: 'Complete RAM upgrade', fulfil: 'Fulfil request', approve: 'Approve request', reject: 'Reject request', cancel: 'Cancel request',
    extensions: 'Loan extensions', extension: 'Loan extension tracker', extend: 'Extend a loaner', 'extension-reject': 'Reject extension',
    provisional: 'Provisional joiners' }
  const rows = isExtensionView
    ? state.extensionRows.map(row => ({ id: row.extension.extension_id, reference: row.extension.extension_id.slice(0, 8),
        requester: row.extension.requester_employee_id, reason: row.extension.reason, state: extensionStateLabel(row.extension_state_code), updated: when(row.last_transition_at) }))
    : state.rows.map(row => ({ id: row.request.request_id, reference: shown(row.request.request_ref), requester: row.requester.name,
        reason: row.request.software_product_id ? 'Software access' : REQUEST_TRIGGERS[Number(row.request.trigger_code)] ?? String(row.request.trigger_code), state: stateLabel(row.stamp.request_state_code), updated: when(row.stamp.last_transition_at) }))
  const events = isExtensionView
    ? (extension?.events.map(event => ({ id: event.event_id, label: event.event_kind.replaceAll('_', ' '), at: when(event.event_at),
        detail: [typeof event.delta.reason === 'string' ? event.delta.reason : '', event.actor_employee_id ? 'Recorded by ' + event.actor_employee_id : 'Service event'].filter(Boolean).join(' · ') })) ?? [])
    : (record?.events.map(event => ({ id: event.event_id, label: event.event_kind === 'approval' ? 'Approved · Yes' : event.event_kind === 'rejection' ? 'Rejected · No' : event.event_kind.replaceAll('_', ' '), at: when(event.event_at),
        detail: [typeof event.delta.reason === 'string' ? event.delta.reason : '', typeof event.delta.evidence_ref === 'string' ? 'Evidence: ' + event.delta.evidence_ref : '',
          ...(event.delta.facts && typeof event.delta.facts === 'object' && !Array.isArray(event.delta.facts) ? Object.entries(event.delta.facts).filter(([, value]) => ['string', 'boolean', 'number'].includes(typeof value)).map(([key, value]) => key.replaceAll('_', ' ') + ': ' + String(value)) : []),
          ...(event.delta.software_pool_check && typeof event.delta.software_pool_check === 'object' ? Object.entries(event.delta.software_pool_check).filter(([, value]) => typeof value === 'number').map(([key, value]) => key.replaceAll('_', ' ') + ': ' + String(value)) : []),
          event.actor_employee_id ? 'Recorded by ' + event.actor_employee_id : 'Service event'].filter(Boolean).join(' · ') })) ?? [])
  return React.createElement(S44Generated, {
    view: state.view === 'list' || state.view === 'extensions' ? 'list' : state.view === 'detail' || state.view === 'extension' ? 'detail' : 'form',
    title: state.view === 'create' && state.values.request_kind === 'software' ? 'Request software access' : titles[state.view], subtitle: state.view === 'cancel' ? 'Confirm cancellation of the request shown below.'
      : state.view === 'extension-reject' ? 'Confirm rejection of the extension shown below.'
      : isExtensionView ? 'Loaner return-date extensions raised, approved and executed through this workspace.'
      : 'Current records and permitted actions from the request service.',
    status: state.status, message: state.message,
    emptyMessage: isExtensionView ? 'No loan extensions are visible to your account.' : 'No requests are visible to your account.',
    rows, facts, sections, actions, events,
    onFieldChange: (id: string, value: string | boolean) => {
      if (saving.current || pending.current || current.current.status === 'loading') return
      if (id === 'request_kind') {
        update({ values: { request_kind: value }, selectedAsset: null, ownAssets: [], softwareProducts: [], message: '' })
        if (value === 'software') void loadSoftwareProducts()
        return
      }
      update({ values: { ...current.current.values, [id]: value }, ...(id === 'device_serial' ? { evidenceAssetId: null, evidenceSerial: null, extensionAssetId: null } : {}) })
      if (id === 'trigger_code') {
        update({ values: { ...current.current.values, on_behalf: false, existing_asset_id: '' }, selectedAsset: null })
        if (value !== '30') void loadOwnAssets()
      }
      if (id === 'existing_asset_id' && typeof value === 'string') void loadSelectedAsset(value)
      if (id === 'on_behalf' && value === true) void findManagers()
    },
    onOpenRequest: (id: string) => {
      if (isExtensionView) { if (current.current.extensionRows.some(row => row.extension.extension_id === id)) void readExtensionDetail(id); return }
      if (current.current.rows.some(row => row.request.request_id === id)) void readDetail(id)
    },
    onAction, onSubmit: state.view === 'filter' ? applyBeneficiaryFilter : state.view === 'list' || state.view === 'detail' || state.view === 'extensions' || state.view === 'extension' ? undefined : submit,
    onRefresh: () => {
      if (state.view === 'extension' && extension) { void readExtensionDetail(extension.extension.extension_id); return }
      if (state.view === 'extensions') { void readExtensionList(); return }
      if (state.view === 'detail' && record) { void readDetail(record.request.request_id); return }
      void readList()
    },
    onBack: state.view === 'list' ? onBack : () => {
      if (saving.current) return
      if (state.view === 'extensions') { void readList(); return }
      if (isExtensionView && extension && state.view !== 'extension') { void readExtensionDetail(extension.extension.extension_id); return }
      if (isExtensionView) { void readExtensionList(); return }
      if (state.view === 'filter') { void readList(); return }
      if (record && state.view !== 'detail') { void readDetail(record.request.request_id); return }
      void readList()
    },
  })
}
