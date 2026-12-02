import * as React from 'react'
import S11Generated from '../generated/S11IntakeAndScanCapture'
import { startIntakeScanRead, type IntakeScanRead } from './intake-scan-read'
import { action, field, type ContentSection, type FormValues } from './workflow-content'
import { failureText, WorkflowError, workflowJson } from './workflow-api'
import { buildCaptureBody, buildStockBody, CAPTURE_FIELDS, captureForm, parseIntakeContext, parseIntakeReceipt, parseLocations, parseStockReceipt,
  type IntakeContext, type IntakeLocation, type IntakeReceipt, type StockReceipt } from './intake-write'

type Mode = 'scan' | 'capture' | 'stock' | 'receipt'
type CaptureState = { mode: Mode; status: 'ready' | 'loading' | 'saving' | 'error' | 'success'; message: string;
  context: IntakeContext | null; values: FormValues; locations: IntakeLocation[]; receipt: IntakeReceipt | StockReceipt | null }
type Attempt = { path: string; body: string; key: string; assetId: string; stock: boolean }
const labels: Record<string, string> = { cpu: 'CPU', ram: 'RAM', disk: 'Storage', os: 'Operating system', model: 'Model', os_name: 'OS name', os_version: 'OS version', cpu_family: 'CPU family' }

export default function S11Live({ serial, onSerialChange, onSessionExpired, onOpenAsset, onBack, csrfToken }: {
  serial: string; onSerialChange: (value: string) => void; onSessionExpired?: () => void;
  onOpenAsset: (id: string) => void; onBack: () => void; csrfToken: string;
}): React.ReactElement {
  const [read, setRead] = React.useState<IntakeScanRead>({ status: 'idle', checkedSerial: null, asset: null })
  const [capture, setCapture] = React.useState<CaptureState>({ mode: 'scan', status: 'ready', message: '', context: null, values: {}, locations: [], receipt: null })
  const current = React.useRef(read); const state = React.useRef(capture); const latestSerial = React.useRef(serial)
  latestSerial.current = serial
  const cancelScan = React.useRef<(() => void) | undefined>(undefined)
  const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false); const attempt = React.useRef<Attempt | null>(null)
  const publish = (next: IntakeScanRead) => { current.current = next; setRead(next) }
  const update = (patch: Partial<CaptureState>) => { state.current = { ...state.current, ...patch }; setCapture(state.current) }
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('[aria-modal="true"]')) document.querySelector<HTMLInputElement>('[data-ui-s11] input')?.focus()
    })
    return () => { cancelAnimationFrame(frame); cancelScan.current?.(); active.current?.abort() }
  }, [])
  const check = (value: string) => {
    if (current.current.status === 'loading' || saving.current) return
    cancelScan.current?.(); cancelScan.current = startIntakeScanRead(value, publish, onSessionExpired)
  }
  const loadContext = async (assetId: string, mode: 'capture' | 'stock' = 'capture') => {
    if (saving.current) return
    active.current?.abort(); const controller = new AbortController(); active.current = controller; attempt.current = null
    update({ status: 'loading', message: '', mode, context: null, values: {}, receipt: null })
    try {
      const context = parseIntakeContext(await workflowJson('/api/assets/' + encodeURIComponent(assetId) + '/intake-context', controller.signal, onSessionExpired), assetId)
      const locations = mode === 'stock' && context.baseline_custody_eligible ? parseLocations(await workflowJson('/api/intake/locations', controller.signal, onSessionExpired)) : []
      controller.signal.throwIfAborted()
      update({ context, locations, status: 'ready', values: captureForm(context), message: mode === 'stock' && !context.baseline_custody_eligible ? 'Current custody is already recorded. An initial stock confirmation is unavailable.' : '' })
    } catch (error) { if (!controller.signal.aborted) update({ status: 'error', message: failureText(error) }) }
  }
  const write = async (pending: Attempt) => {
    if (saving.current) return
    saving.current = true; attempt.current = pending
    active.current?.abort(); const controller = new AbortController(); active.current = controller
    update({ status: 'saving', message: '' })
    try {
      const payload = await workflowJson(pending.path, controller.signal, onSessionExpired, { csrfToken, body: pending.body })
      const receipt = pending.stock ? parseStockReceipt(payload, pending.assetId, pending.key) : parseIntakeReceipt(payload, pending.assetId, pending.key)
      controller.signal.throwIfAborted(); attempt.current = null
      update({ mode: 'receipt', status: 'success', receipt, context: null, message: pending.stock ? 'Available stock confirmed. The saved receipt is shown below.' : 'Configuration capture saved. The saved receipt is shown below.' })
    } catch (error) {
      if (error instanceof WorkflowError && error.status < 500) attempt.current = null
      if (!controller.signal.aborted) update({ status: 'error', message: failureText(error) })
    } finally { saving.current = false }
  }
  const submit = () => {
    if (saving.current || state.current.status === 'loading') return
    if (state.current.mode === 'scan') { check(latestSerial.current); return }
    if (attempt.current) { void write(attempt.current); return }
    const context = state.current.context
    if (!context || !['capture', 'stock'].includes(state.current.mode)) return
    try {
      const stock = state.current.mode === 'stock'; const key = crypto.randomUUID()
      const body = stock ? buildStockBody(context, state.current.values, key) : buildCaptureBody(context, state.current.values, key)
      void write({ path: stock ? '/api/intake/baseline-custody' : '/api/intake/confirm', body, key, assetId: context.asset_id, stock })
    } catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the observation fields.' }) }
  }
  const onAction = (id: string) => {
    if (saving.current || state.current.status === 'loading') return
    const asset = current.current.asset; const context = state.current.context
    if (id === 'check' || id === 'save' || id === 'retry-write') { submit(); return }
    if (id === 'retry-scan' && current.current.status === 'error') { check(current.current.checkedSerial); return }
    if (id === 'open' && asset) { onOpenAsset(asset.asset_id); return }
    if (id === 'back') { onBack(); return }
    if (id === 'scan') { active.current?.abort(); attempt.current = null; update({ mode: 'scan', status: 'ready', message: '', context: null, receipt: null, values: {} }); return }
    if ((id === 'capture' || id === 'stock' || id === 'reload') && asset) { void loadContext(asset.asset_id, id === 'stock' ? 'stock' : 'capture'); return }
    if (id === 'switch-stock' && context?.baseline_custody_eligible) { void loadContext(context.asset_id, 'stock'); return }
  }
  const asset = read.asset; const context = capture.context; const values = capture.values
  const scan = capture.mode === 'scan'
  const scanMessage = read.status === 'ready' ? 'Matching register record' : read.status === 'loading' ? 'Checking the asset register…'
    : read.status === 'invalid' ? 'Enter a valid serial with up to 100 letters or numbers.' : read.status === 'not-found' ? 'No matching register record' : read.status === 'error' ? 'The register could not be checked.' : ''
  const sections: ContentSection[] = scan ? [{ id: 'scan', title: 'Find an existing asset', description: 'Scan or enter the serial, then check the register. Checking does not create or change an asset.',
    fields: [field({ serial }, 'serial', 'Serial number')] }]
    : capture.mode === 'capture' && context ? [{ id: 'observation', title: 'Record a manual observation', description: 'Confirm what you observed on the physical device. Empty configuration values remain unknown.', fields: [
      field(values, 'operation', 'Capture action', 'select', { options: [{ value: 'recapture', label: 'Record a new observation' }, ...(context.expected_capture_id ? [{ value: 'correct_capture', label: 'Correct the current recorded capture' }] : [])] }),
      field(values, 'serial_number', 'Observed serial number', 'text', { required: true }),
      field(values, 'captured_on', 'Capture date', 'date', { required: true }),
      field(values, 'observed_at', 'Observation time', 'datetime-local', { help: 'Optional. Enter the time in your browser’s local time zone; it is saved as an exact instant.' }),
      ...CAPTURE_FIELDS.map(key => field(values, key, labels[key]!)),
      field(values, 'is_intel_mac', 'Intel Mac observation', 'select', { options: [{ value: '', label: 'Not observed' }, { value: 'true', label: 'Confirmed Intel Mac' }, { value: 'false', label: 'Confirmed not an Intel Mac' }] }),
      ...(values.operation === 'correct_capture' ? [field(values, 'correction_reason', 'Correction reason', 'textarea', { required: true, help: 'At most 240 characters. This corrects the current capture shown below.' })] : []),
    ] }]
    : capture.mode === 'stock' && context?.baseline_custody_eligible ? [{ id: 'stock', title: 'Confirm physically available stock', description: 'Use only after observing the device. Imported workbook information does not establish its location or availability.', fields: [
      field(values, 'location_id', 'Observed location', 'select', { required: true, options: [{ value: '', label: 'Choose location' }, ...capture.locations.map(location => ({ value: location.location_id, label: location.name + ' · ' + location.city }))] }),
      field(values, 'stock_observed_at', 'Physical observation time', 'datetime-local', { required: true, help: 'Enter the actual time in your browser’s local time zone.' }),
      field(values, 'available_for_issue', 'I physically checked this device is present, healthy and available to issue', 'checkbox', { required: true }),
    ] }] : []
  const facts = asset ? [{ label: 'Asset tag', value: asset.asset_tag || 'Not recorded' }, { label: 'Serial', value: asset.serial_number || 'Not recorded' },
    { label: 'Model at serial check', value: asset.model || 'Not recorded' }, { label: 'Custody at serial check', value: asset.state_alias || (asset.state_code === null ? 'Not recorded' : String(asset.state_code).padStart(4, '0')) }] : []
  if (context?.expected_capture_id) facts.push({ label: 'Current capture', value: context.expected_capture_id })
  if (capture.receipt) {
    facts.push({ label: 'Confirmation receipt', value: capture.receipt.idempotency_key })
    if ('capture_id' in capture.receipt) facts.push({ label: 'Saved capture', value: capture.receipt.capture_id })
    else facts.push({ label: 'Saved stock movement', value: capture.receipt.movement_id })
  }
  const actions = scan ? [action('check', 'Check register', true, read.status === 'loading'),
    ...(read.status === 'error' ? [action('retry-scan', 'Retry')] : []),
    ...(asset ? [action('open', 'Open asset detail'), action('capture', 'Capture configuration')] : []), action('back', 'Back to register')]
    : attempt.current ? [action('retry-write', 'Retry the same attempt', true), action('reload', 'Reload current asset')]
    : [
      ...((capture.mode === 'capture' && context) || (capture.mode === 'stock' && context?.baseline_custody_eligible) ? [action('save', capture.mode === 'stock' ? 'Confirm available stock' : 'Confirm capture', true)] : []),
      ...(capture.mode === 'capture' && context?.baseline_custody_eligible ? [action('switch-stock', 'Confirm available stock instead')] : []),
      ...(capture.mode === 'receipt' ? [action('capture', 'Refresh current capture'), action('stock', 'Check stock confirmation')] : []),
      ...(capture.status === 'error' ? [action('reload', 'Reload current asset')] : []), action('scan', 'Back to serial check'), action('back', 'Back to register'),
    ]
  return React.createElement('div', { 'data-ui-s11': true }, React.createElement(S11Generated, {
    view: capture.mode === 'receipt' ? 'detail' : 'form', title: 'Intake and capture', subtitle: scan ? 'Find the device before recording a new observation.' : 'Observe configuration or confirm physically available stock.',
    status: scan ? (['error', 'invalid'].includes(read.status) ? 'error' : 'ready') : capture.status, message: scan ? scanMessage : capture.message,
    rows: [], facts, events: [], sections: attempt.current ? sections.map(section => ({ ...section, fields: section.fields.map(f => ({ ...f, readOnly: true })) })) : sections,
    actions, onAction, onSubmit: capture.mode === 'receipt' ? undefined : submit,
    onFieldChange: (id: string, value: string | boolean) => {
      if (saving.current || attempt.current || state.current.status === 'loading') return
      if (id === 'serial' && typeof value === 'string') {
        cancelScan.current?.(); latestSerial.current = value; publish({ status: 'idle', checkedSerial: null, asset: null }); onSerialChange(value)
      } else update({ values: { ...state.current.values, [id]: value } })
    },
  }))
}
