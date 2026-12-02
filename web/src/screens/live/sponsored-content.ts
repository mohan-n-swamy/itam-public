// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { SponsoredCommand, SponsoredOperation, SponsoredPerson, SponsoredReceipt } from '../../../../src/services/sponsored-portal'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'

export type { SponsoredCommand, SponsoredOperation, SponsoredPerson, SponsoredReceipt }
export const SPONSORED_LABELS: Record<SponsoredOperation, string> = {
  register: 'Register sponsored person', activate: 'Activate sponsored person',
  deactivate: 'Deactivate sponsored person', manual_leaver: 'Record manual leaver event',
}
export const sponsoredOperation = (v: unknown): v is SponsoredOperation => typeof v === 'string' && Object.hasOwn(SPONSORED_LABELS, v)
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const day = (v: unknown): v is string => calendarDate(v)
const integer = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v)
const expiry = (v: unknown): v is SponsoredPerson['expiry_status'] => v === 'passed' || v === 'future'

export function parseSponsoredPerson(value: unknown, expectedId?: string): SponsoredPerson {
  const r = object(value)
  if (!uuid(r.sponsored_person_id) || (expectedId !== undefined && r.sponsored_person_id !== expectedId)
      || !nonblank(r.full_name) || !(r.company_email === null || text(r.company_email))
      || !(r.cost_centre === null || text(r.cost_centre)) || !nonblank(r.sponsor_person_id)
      || !(r.sponsor_name === null || text(r.sponsor_name)) || !(r.sponsor_status === null || text(r.sponsor_status))
      || !(r.sponsor_date_of_exit === null || day(r.sponsor_date_of_exit)) || !day(r.end_date)
      || !integer(r.state_code) || !(r.state_alias === null || nonblank(r.state_alias))
      || !uuid(r.latest_event_id) || !expiry(r.expiry_status) || !integer(r.days_to_end)
      || !instant(r.recorded_at)) throw Error('Invalid sponsored record')
  return r as SponsoredPerson
}
export function parseSponsoredPage(value: unknown, priorCursor?: string): { rows: SponsoredPerson[]; today: string; nextCursor: string | null } {
  const r = object(value)
  if (!Array.isArray(r.rows) || r.rows.length > 100 || !day(r.today) || !(r.next_after === null || uuid(r.next_after))) throw Error('Invalid sponsored page')
  const rows = r.rows.map(v => parseSponsoredPerson(v))
  if (new Set(rows.map(row => row.sponsored_person_id)).size !== rows.length
      || (r.next_after !== null && (rows.length === 0 || r.next_after === priorCursor || r.next_after !== rows.at(-1)!.sponsored_person_id))) throw Error('Invalid sponsored cursor')
  return { rows, today: r.today, nextCursor: r.next_after as string | null }
}
export function parseSponsoredReceipt(value: unknown, operation: SponsoredOperation, key: string): SponsoredReceipt {
  const r = object(value)
  if (r.operation !== operation || r.idempotency_key !== key || !uuid(key) || !uuid(r.sponsored_person_id)
      || !integer(r.state_code) || !uuid(r.audit_event_id)) throw Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  return r as SponsoredReceipt
}
export type SponsoredOptions = { people: { value: string; label: string }[] }
export function sponsoredForm(operation: SponsoredOperation, values: FormValues, options: SponsoredOptions): ContentSection[] {
  const observed = field(values, 'observed_at', 'Observed at (local time)', 'datetime-local', { required: true,
    help: 'Enter when this action was recorded. The saved instant includes your browser time zone.' })
  const evidence = field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true, help: 'The contract, approval or ticket this record rests on.' })
  // rigor: small — glm-places lane slice (see file header).
  const choose = { value: '', label: 'Choose a recorded value' }
  const input = (key: string, label: string, kind: 'text' | 'date' = 'text', extra: { help?: string } = {}) =>
    field(values, key, label, kind, { required: true, ...extra })
  let fields = []
  if (operation === 'register') fields = [
    input('full_name', 'Full name'),
    field(values, 'sponsor_search', 'Search sponsor'),
    field(values, 'sponsor_person_id', 'Sponsor (active employee)', 'select', { required: true, options: [choose, ...options.people],
      help: 'The named accountable sponsor. Their live employment is re-checked when saving.' }),
    input('end_date', 'Sponsored end date', 'date', { help: 'Mandatory. The manual leaver event is due when this date passes.' }),
    field(values, 'company_email', 'Company email', 'text', { help: 'Optional; unique among live sponsored records.' }),
    field(values, 'cost_centre', 'Cost centre', 'text'),
  ]
  else fields = [input('reason', 'Reason', 'text')]
  return [{ id: `sponsored-${operation}`, title: SPONSORED_LABELS[operation],
    description: 'Your signed-in identity is recorded with this operation.', fields: [observed, evidence, ...fields] }]
}
export function sponsoredBody(operation: SponsoredOperation, values: FormValues, key: string, target: SponsoredPerson | null, options: SponsoredOptions): string {
  if (!uuid(key)) throw Error('Reload before starting this operation.')
  const required = (name: string, max = 500) => { const value = values[name]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Error(`Enter ${name.replaceAll('_', ' ')} (at most ${max} characters).`)
    return value.trim() }
  const body: Record<string, string> = { operation, idempotency_key: key, evidence_ref: required('evidence_ref') }
  const observed = required('observed_at', 40)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(observed) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation date and time.')
  body.observed_at = new Date(observed).toISOString()
  if (operation === 'register') {
    body.full_name = required('full_name', 200)
    const sponsor = required('sponsor_person_id')
    if (!options.people.some(person => person.value === sponsor)) throw Error('Choose a sponsor returned by the current people read.')
    body.sponsor_person_id = sponsor
    if (!calendarDate(values.end_date)) throw Error('Enter the mandatory sponsored end date.')
    body.end_date = values.end_date
    const email = values.company_email
    if (email !== undefined && email !== '') body.company_email = required('company_email', 320).toLowerCase()
    const centre = values.cost_centre
    if (centre !== undefined && centre !== '') body.cost_centre = required('cost_centre', 64)
  } else {
    if (!target) throw Error('Reload the sponsored record before this operation.')
    body.sponsored_person_id = target.sponsored_person_id; body.expected_event_id = target.latest_event_id
    const reason = values.reason
    if (reason !== undefined && reason !== '') body.reason = required('reason', 2000)
  }
  return JSON.stringify(body)
}
export function sponsoredFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      SponsorNotEligible: 'The sponsor is not a current active employee. Re-check the sponsor before registering.',
      SponsoredEmailInUse: 'That company email is already held by another live sponsored record.',
      SponsoredVersionConflict: 'This record changed. Reload current state before another attempt.',
      SponsoredStateRefused: 'This state change is not allowed from the record\'s current state.',
      SponsoredIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload before proceeding.',
      SponsoredAccessRefused: 'You cannot perform this action. Reload to see your current access.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
