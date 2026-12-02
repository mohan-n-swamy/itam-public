// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { LocationCommand, LocationGovernance, LocationOperation, LocationReceipt } from '../../../../src/services/location-portal'
import { instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'

export type { LocationCommand, LocationGovernance, LocationOperation, LocationReceipt }
export const LOCATION_LABELS: Record<LocationOperation, string> = {
  set_accountable_owner: 'Set accountable owner', activate: 'Activate location',
  deactivate: 'Deactivate location', close: 'Close location (archive)',
}
// rigor: small — glm-places lane slice (see rigor-lane.md). Astra
// root-feedback #5: a human writing through this workspace is, by
// construction, an IT observation. ServiceHub-master-sheet and facilities-register
// provenance come from the watched-import path (root), never from a person
// selecting that authority in a form — so no source selector is offered.
export const locationOperation = (v: unknown): v is LocationOperation => typeof v === 'string' && Object.hasOwn(LOCATION_LABELS, v)
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const integer = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v)

export function parseLocationGovernance(value: unknown, expectedId?: string): LocationGovernance {
  const r = object(value)
  if (!uuid(r.location_id) || (expectedId !== undefined && r.location_id !== expectedId) || !nonblank(r.name)
      || !nonblank(r.city) || typeof r.active !== 'boolean'
      || !(r.accountable_person_id === null || nonblank(r.accountable_person_id))
      || !(r.accountable_person_name === null || text(r.accountable_person_name))
      || !(r.lifecycle_state_code === null || integer(r.lifecycle_state_code))
      || !(r.lifecycle_state_alias === null || nonblank(r.lifecycle_state_alias))
      || !(r.lifecycle_since === null || instant(r.lifecycle_since))
      // rigor: small — lane slice. latest_event_id is null for a location
      // with no governance event yet (a fresh M24 row).
      || !(r.latest_event_id === null || uuid(r.latest_event_id))
      || !Array.isArray(r.active_hold_assets) || !r.active_hold_assets.every(uuid)) throw Error('Invalid location governance record')
  return r as LocationGovernance
}
export function parseGovernancePage(value: unknown, priorCursor?: string): { rows: LocationGovernance[]; nextCursor: string | null } {
  const r = object(value)
  if (!Array.isArray(r.rows) || r.rows.length > 100 || !(r.next_after === null || uuid(r.next_after))) throw Error('Invalid location page')
  const rows = r.rows.map(v => parseLocationGovernance(v))
  if (new Set(rows.map(row => row.location_id)).size !== rows.length
      || (r.next_after !== null && (rows.length === 0 || r.next_after === priorCursor || r.next_after !== rows.at(-1)!.location_id))) throw Error('Invalid location cursor')
  return { rows, nextCursor: r.next_after as string | null }
}
export function parseLocationReceipt(value: unknown, operation: LocationOperation, key: string): LocationReceipt {
  const r = object(value)
  if (r.operation !== operation || r.idempotency_key !== key || !uuid(key) || !uuid(r.location_id) || !uuid(r.audit_event_id)) {
    throw Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  }
  return r as LocationReceipt
}
export type LocationOptions = { people: { value: string; label: string }[] }
export function locationForm(operation: LocationOperation, values: FormValues, options: LocationOptions): ContentSection[] {
  const observed = field(values, 'observed_at', 'Observed at (local time)', 'datetime-local', { required: true })
  const evidence = field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true })
  const choose = { value: '', label: 'Choose a recorded value' }
  // rigor: small — glm-places lane slice (see rigor-lane.md).
  const provenance = [
    field(values, 'provenance_reference', 'Provenance reference', 'text', { required: true,
      help: 'The ticket, request or observation this IT-recorded change rests on.' }),
  ]
  const fields = operation === 'set_accountable_owner' ? [
    field(values, 'owner_search', 'Search owner'),
    field(values, 'accountable_person_id', 'Accountable owner (active employee)', 'select', { required: true, options: [choose, ...options.people],
      help: 'Answers for location-issued assets. Live employment is re-checked when saving.' }),
  ] : [field(values, 'reason', 'Reason', 'text')]
  return [{ id: `location-${operation}`, title: LOCATION_LABELS[operation],
    description: 'Your signed-in identity and the named provenance are recorded with this operation.',
    fields: [observed, evidence, ...provenance, ...fields] }]
}
export function locationBody(operation: LocationOperation, values: FormValues, key: string, target: LocationGovernance, options: LocationOptions): string {
  if (!uuid(key)) throw Error('Reload the location before starting this operation.')
  const required = (name: string, max = 500) => { const value = values[name]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Error(`Enter ${name.replaceAll('_', ' ')} (at most ${max} characters).`)
    return value.trim() }
  const observed = required('observed_at', 40)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(observed) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation date and time.')
  // rigor: small — glm-places lane slice (see file header). The source is
  // never sent by this form (Astra root-feedback #5); the service fixes it
  // to the human-observation provenance. expected_event_id is the ServiceHub token
  // (Astra root-feedback #5's "source predecessor validation").
  const payload: Record<string, unknown> = { operation, idempotency_key: key, evidence_ref: required('evidence_ref'),
    observed_at: new Date(observed).toISOString(), location_id: target.location_id,
    expected_event_id: target.latest_event_id,
    provenance: { reference: required('provenance_reference') } }
  if (operation === 'set_accountable_owner') {
    const owner = required('accountable_person_id')
    if (!options.people.some(person => person.value === owner)) throw Error('Choose an owner returned by the current people read.')
    payload.accountable_person_id = owner
  } else { const reason = values.reason; if (reason !== undefined && reason !== '') payload.reason = required('reason', 2000) }
  return JSON.stringify(payload)
}
export function locationFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      LocationOwnerNotEligible: 'The chosen owner is not a current active employee. Re-check the person before saving.',
      LocationOwnerUnchanged: 'That person is already the recorded accountable owner.',
      LocationHoldingsRefused: 'This location still holds active recorded assets; give each one a destination record before closure.',
      LocationStateRefused: 'This lifecycle change is not allowed from the location\'s current state.',
      LocationVersionConflict: 'This location changed. Reload current governance before another attempt.',
      LocationMergeNotSupportedError: 'Duplicate-site merge is a correction owned elsewhere; this workspace performs no destructive merge.',
      LocationIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload before proceeding.',
      LocationAccessRefused: 'You cannot perform this action. Reload to see your current access.',
      LocationActiveProjectionUnavailable: 'Activate and close are unavailable until the shared active-flag projection is wired. This action is refused rather than left half-applied.', // rigor: small — lane slice
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
