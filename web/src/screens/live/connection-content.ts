// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { ConnectionCommand, ConnectionOperation, ConnectionReceipt, ConnectionView } from '../../../../src/services/connection-portal'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'

export type { ConnectionCommand, ConnectionOperation, ConnectionReceipt, ConnectionView }
export const CONNECTION_LABELS: Record<ConnectionOperation, string> = {
  provision: 'Provision connection or service', assign: 'Assign / reassign holder',
  sim_swap: 'Record SIM card swap', rate_change: 'Record monthly rate change', terminate: 'Terminate line',
}
export const connectionOperation = (v: unknown): v is ConnectionOperation => typeof v === 'string' && Object.hasOwn(CONNECTION_LABELS, v)
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const integer = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v)
const paiseString = (v: unknown): v is string => typeof v === 'string' && /^\d{1,15}$/.test(v)
const ICCID = /^[0-9]{16,22}$/

export function parseConnectionView(value: unknown, expectedId?: string): ConnectionView {
  const r = object(value)
  if (!uuid(r.connection_id) || (expectedId !== undefined && r.connection_id !== expectedId)
      || !nonblank(r.provider_ref) || !integer(r.service_class_code) || !nonblank(r.provider_identifier)
      || !nonblank(r.plan_name) || !(r.holder_kind_code === null || integer(r.holder_kind_code))
      || !(r.holder_person_id === null || nonblank(r.holder_person_id)) || !(r.holder_person_name === null || text(r.holder_person_name))
      || !(r.holder_location_id === null || uuid(r.holder_location_id)) || !(r.holder_location_name === null || text(r.holder_location_name))
      || !(r.accountable_person_id === null || nonblank(r.accountable_person_id)) || !(r.accountable_person_name === null || text(r.accountable_person_name))
      || !(r.asset_ref === null || uuid(r.asset_ref)) || !nonblank(r.bill_stream_key)
      || !(r.contract_ref === null || nonblank(r.contract_ref)) || !calendarDate(r.renewal_date)
      || !paiseString(r.monthly_cost_paise) || !nonblank(r.currency)
      // rigor: small — lane slice.
      || !(r.current_iccid === null || (text(r.current_iccid) && ICCID.test(r.current_iccid)))
      || !integer(r.state_code) || !(r.state_alias === null || nonblank(r.state_alias)) || !instant(r.recorded_at)
      || !integer(r.sim_swap_count) || !integer(r.rate_change_count)
      || !integer(r.revision)) throw Error('Invalid connection record') // rigor: small — lane slice
  return r as ConnectionView
}
export function parseConnectionPage(value: unknown, priorCursor?: string): { rows: ConnectionView[]; nextCursor: string | null } {
  const r = object(value)
  if (!Array.isArray(r.rows) || r.rows.length > 100 || !(r.next_after === null || uuid(r.next_after))) throw Error('Invalid connection page')
  const rows = r.rows.map(v => parseConnectionView(v))
  if (new Set(rows.map(row => row.connection_id)).size !== rows.length
      || (r.next_after !== null && (rows.length === 0 || r.next_after === priorCursor || r.next_after !== rows.at(-1)!.connection_id))) throw Error('Invalid connection cursor')
  return { rows, nextCursor: r.next_after as string | null }
}
export function parseConnectionReceipt(value: unknown, operation: ConnectionOperation, key: string): ConnectionReceipt {
  const r = object(value)
  if (r.operation !== operation || r.idempotency_key !== key || !uuid(key) || !uuid(r.connection_id)
      || !integer(r.state_code) || !uuid(r.audit_event_id)) throw Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  return r as ConnectionReceipt
}
/** N88: an unseeded state renders unlabeled, never with an invented label. */
export const connectionState = (code: number, alias: string | null): string =>
  alias === null ? `state ${code} (unlabeled — no S state vocabulary seeded)` : [String(code).padStart(4, '0'), alias].join(' · ')
export const holderLabel = (c: ConnectionView): string => c.holder_kind_code === 10
  ? c.holder_person_name || c.holder_person_id || 'Person holder not resolved'
  : c.holder_kind_code === 20 ? c.holder_location_name || c.holder_location_id || 'Location holder not resolved'
  : c.holder_kind_code === 30 ? `Org-held · ask ${c.accountable_person_name || c.accountable_person_id}`
  : 'Unknown holder (exception state)'
export type ConnectionOptions = { people: { value: string; label: string }[]; locations: { value: string; label: string }[] }
export function connectionForm(operation: ConnectionOperation, values: FormValues, options: ConnectionOptions): ContentSection[] {
  const observed = field(values, 'observed_at', 'Observed at (local time)', 'datetime-local', { required: true })
  const evidence = field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true, help: 'The order, contract or provider document this rests on.' })
  const choose = { value: '', label: 'Choose a recorded value' }
  const money = (key: string, label: string, help = '') => field(values, key, label, 'text', { required: true, help })
  let fields = []
  if (operation === 'provision') fields = [
    field(values, 'provider_ref', 'Provider reference', 'text', { required: true, help: 'A reference to the vendor record; never a copy of the vendor name.' }),
    field(values, 'service_class_code', 'Service class code', 'number', { required: true,
      help: 'Integer code from the service-class vocabulary. The vocabulary is not closed; no list is offered here.' }),
    field(values, 'provider_identifier', 'Provider-side identifier', 'text', { required: true, help: 'Account number, circuit id, MSISDN or domain as the provider knows it.' }),
    field(values, 'plan_name', 'Plan', 'text', { required: true }),
    field(values, 'holder_kind', 'Holder kind', 'select', { required: true, options: [
      { value: '', label: choose.label }, { value: 'person', label: 'Person' }, { value: 'location', label: 'Location' }, { value: 'org', label: 'Org-held (needs accountable person)' }] }),
    ...(values.holder_kind === 'person' ? [field(values, 'holder_search', 'Search holder'),
      field(values, 'holder_person_id', 'Holder', 'select', { required: true, options: [choose, ...options.people] })] : []),
    ...(values.holder_kind === 'location' ? [field(values, 'holder_location_id', 'Holder location', 'select', { required: true, options: [choose, ...options.locations] })] : []),
    ...(values.holder_kind === 'org' ? [field(values, 'holder_search', 'Search accountable person'),
      field(values, 'accountable_person_id', 'Accountable person', 'select', { required: true, options: [choose, ...options.people],
        help: 'Org-held lines carry nobody as holder — this person answers for the cost.' })] : []),
    field(values, 'bill_stream_key', 'Bill stream key', 'text', { required: true }),
    field(values, 'renewal_date', 'Renewal date', 'date', { required: true }),
    money('monthly_cost_paise', 'Monthly cost (paise)', 'Integer paise, never a rupee decimal.'),
    field(values, 'currency', 'Currency', 'text', { required: true, help: 'Three-letter code, e.g. INR.' }),
    field(values, 'current_iccid', 'Current ICCID (cellular only)', 'text', { help: '16-22 digits. A SIM is an attribute of this line, never a separate asset.' }),
    field(values, 'contract_ref', 'Contract reference', 'text', { help: 'Read-only link to the contract record; term and renewal decisions live there.' }),
  ]
  else if (operation === 'assign') fields = [
    field(values, 'holder_kind', 'New holder kind', 'select', { required: true, options: [
      { value: '', label: choose.label }, { value: 'person', label: 'Person' }, { value: 'location', label: 'Location' }, { value: 'org', label: 'Org-held (needs accountable person)' }] }),
    ...(values.holder_kind === 'person' ? [field(values, 'holder_search', 'Search holder'),
      field(values, 'holder_person_id', 'Holder', 'select', { required: true, options: [choose, ...options.people] })] : []),
    ...(values.holder_kind === 'location' ? [field(values, 'holder_location_id', 'Holder location', 'select', { required: true, options: [choose, ...options.locations] })] : []),
    ...(values.holder_kind === 'org' ? [field(values, 'holder_search', 'Search accountable person'),
      field(values, 'accountable_person_id', 'Accountable person', 'select', { required: true, options: [choose, ...options.people] })] : []),
  ]
  else if (operation === 'sim_swap') fields = [field(values, 'new_iccid', 'New ICCID', 'text', { required: true, help: 'The plastic changes; the line and its identity do not.' })]
  // rigor: small — lane slice. New Astra review #4: a future date is refused.
  else if (operation === 'rate_change') fields = [money('to_paise', 'New monthly cost (paise)'),
    field(values, 'valid_from', 'Valid from', 'date', { help: 'Optional calendar date; today when omitted. A future date is refused — there is no mechanism yet to apply it when that date arrives.' })]
  // Astra root-feedback #1: no form copy may advertise an override — N89
  // (who may exercise it) is unresolved and no role is assumed to hold it.
  // Reason is recorded context for the termination itself, never a bypass.
  else fields = [field(values, 'reason', 'Reason', 'text', { required: true,
    help: 'The reason for terminating this line. Termination is refused outright while its bill stream is open (N89 unresolved).' })] // rigor: small — lane slice
  return [{ id: `connection-${operation}`, title: CONNECTION_LABELS[operation],
    description: 'Your signed-in identity is recorded with this operation.', fields: [observed, evidence, ...fields] }]
}
export function connectionBody(operation: ConnectionOperation, values: FormValues, key: string, target: ConnectionView | null, options: ConnectionOptions): string {
  if (!uuid(key)) throw Error('Reload before starting this operation.')
  const required = (name: string, max = 500) => { const value = values[name]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Error(`Enter ${name.replaceAll('_', ' ')} (at most ${max} characters).`)
    return value.trim() }
  const observed = required('observed_at', 40)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(observed) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation date and time.')
  const body: Record<string, unknown> = { operation, idempotency_key: key, evidence_ref: required('evidence_ref'),
    observed_at: new Date(observed).toISOString() }
  const holder = (): Record<string, string> => {
    const kind = required('holder_kind')
    if (kind === 'person') { const id = required('holder_person_id')
      if (!options.people.some(person => person.value === id)) throw Error('Choose a holder returned by the current people read.')
      return { kind, person_id: id } }
    if (kind === 'location') { const id = required('holder_location_id')
      if (!options.locations.some(location => location.value === id)) throw Error('Choose a location returned by the current location read.')
      return { kind, location_id: id } }
    if (kind === 'org') { const id = required('accountable_person_id')
      if (!options.people.some(person => person.value === id)) throw Error('Choose an accountable person returned by the current people read.')
      return { kind, accountable_person_id: id } }
    throw Error('Choose the holder kind.')
  }
  if (operation === 'provision') {
    body.provider_ref = required('provider_ref', 128)
    const classCode = Number(required('service_class_code', 5))
    if (!Number.isSafeInteger(classCode) || classCode < 1) throw Error('Enter the integer service class code.')
    body.service_class_code = classCode
    body.provider_identifier = required('provider_identifier', 200); body.plan_name = required('plan_name', 200)
    body.holder = holder(); body.bill_stream_key = required('bill_stream_key', 200)
    if (!calendarDate(values.renewal_date)) throw Error('Enter the renewal date as a real calendar date.')
    body.renewal_date = values.renewal_date
    if (!paiseString(values.monthly_cost_paise)) throw Error('Enter the monthly cost as integer paise.')
    body.monthly_cost_paise = values.monthly_cost_paise
    const currency = required('currency', 3).toUpperCase() // rigor: small — lane slice
    if (!/^[A-Z]{3}$/.test(currency)) throw Error('Enter a three-letter currency code.')
    body.currency = currency
    const iccid = values.current_iccid
    // rigor: small — lane slice.
    if (iccid !== undefined && iccid !== '') { if (typeof iccid !== 'string' || !ICCID.test(iccid)) throw Error('Enter the ICCID as 16-22 digits.'); body.current_iccid = iccid }
    const contract = values.contract_ref
    if (contract !== undefined && contract !== '') body.contract_ref = required('contract_ref', 128)
  } else {
    if (!target) throw Error('Reload the connection before this operation.')
    body.connection_id = target.connection_id; body.expected_state_code = target.state_code
    body.expected_revision = target.revision // rigor: small — lane slice
    if (operation === 'assign') body.holder = holder()
    else if (operation === 'sim_swap') { const iccid = required('new_iccid', 22)
      if (!ICCID.test(iccid)) throw Error('Enter the new ICCID as 16-22 digits.'); body.new_iccid = iccid }
    else if (operation === 'rate_change') { if (!paiseString(values.to_paise)) throw Error('Enter the new rate as integer paise.')
      body.to_paise = values.to_paise
      if (values.valid_from !== undefined && values.valid_from !== '') { if (!calendarDate(values.valid_from)) throw Error('Enter a real calendar valid-from date.')
        body.valid_from = values.valid_from } }
    else { body.reason = required('reason', 2000) }
  }
  return JSON.stringify(body)
}
export function connectionFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      ConnectionVersionConflict: 'This line changed. Reload current state before another attempt.',
      ConnectionSimUnchanged: 'The new ICCID matches the current card — a swap must actually change the card.',
      ConnectionIccidInUse: 'That ICCID is already current on another line. A SIM belongs to exactly one connection.',
      ConnectionBillStreamUnknown: 'The bill-stream source is not connected yet, so termination cannot be judged safe. This action is unavailable.',
      ConnectionOpenBillStreamOverrideUnavailable: 'This line has an open bill stream. Termination is refused; no override exists until an authority is named for it.', // rigor: small — lane slice
      ConnectionIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload before proceeding.',
      ConnectionAccessRefused: 'You cannot perform this action. Reload to see your current access.',
      ConnectionVocabularyUnavailable: 'The state vocabulary is not seeded yet. This action is unavailable.',
      ConnectionFutureRateUnsupported: 'A future valid-from date is refused: nothing yet applies it automatically when that date arrives. Use today\'s date, or come back on the day the new rate should start.', // rigor: small — lane slice
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
