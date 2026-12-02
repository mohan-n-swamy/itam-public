// rigor: small — swarm-governed slice; see security-console-routes.ts header.
import type { SecurityContext as ServerSecurityContext, SecurityLossState, SecurityOperation, SecurityReceipt } from '../../../../src/services/security-console'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentField, type ContentSection, type FormValues } from './workflow-content'

// The server's BarState.event_at is a Date at rest; over JSON it is an ISO
// string, which is what the browser actually receives. Retype the wire shape
// here instead of trusting the server type across the HTTP boundary.
export type SecurityContext = Omit<ServerSecurityContext, 'bar'> & { bar: Omit<ServerSecurityContext['bar'], 'event_at'> & { event_at: string } }
export type { SecurityLossState, SecurityOperation, SecurityReceipt }
// rigor: small — root fixed recordGateEvent's classifier; loss_close_unrecovered
// is now a live operation (security-console.ts SECURITY_OPERATIONS comment).
export const SECURITY_LABELS: Record<SecurityOperation, string> = {
  bar_place: 'Bar from re-issue', bar_lift: 'Lift bar', loss_report: 'Report lost or stolen',
  loss_investigate: 'Record investigation findings', loss_close_unrecovered: 'Close investigation (unrecovered)',
}
export const securityOperation = (v: unknown): v is SecurityOperation => typeof v === 'string' && Object.hasOwn(SECURITY_LABELS, v)
const nullable = (v: unknown, check: (v: unknown) => boolean) => v === null || check(v)
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const positiveCode = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const lossState = (v: unknown): v is SecurityLossState => v === 'none' || v === 'reported' || v === 'investigated' || v === 'closed' || v === 'unmapped' // rigor: small

export function parseSecurityContext(value: unknown, expectedId?: string): SecurityContext {
  const r = object(value)
  if (!uuid(r.asset_id) || (expectedId !== undefined && r.asset_id !== expectedId)
      || !positiveCode(r.state_code) || !nonblank(r.state_alias)
      || !nullable(r.serial_number, text) || !nullable(r.model, text)
      || !nullable(r.custodian_person_id, nonblank) || !nullable(r.custodian_location_id, uuid)
      || !nullable(r.custodian_name, text) || !nullable(r.location_name, text)
      || typeof r.wipe_pending !== 'boolean' || !lossState(r.loss_state)
      || !Array.isArray(r.allowed_operations) || !r.allowed_operations.every(securityOperation)
      || new Set(r.allowed_operations).size !== r.allowed_operations.length) throw Error('Invalid security context')
  const bar = object(r.bar)
  if (!positiveCode(bar.bar_state_code) || !nonblank(bar.bar_state_alias)
      || !nullable(bar.reason_code, positiveCode) || !instant(bar.event_at)) throw Error('Invalid bar state')
  return { ...r, bar } as SecurityContext
}
export function parseSecurityPage(value: unknown, priorCursor?: string): { rows: SecurityContext[]; nextCursor: string | null } {
  const r = object(value)
  if (!Array.isArray(r.rows) || r.rows.length > 100 || !nullable(r.next_cursor, uuid)) throw Error('Invalid security page')
  const rows = r.rows.map(value => parseSecurityContext(value))
  if (new Set(rows.map(row => row.asset_id)).size !== rows.length || (r.next_cursor !== null
      && (rows.length === 0 || r.next_cursor === priorCursor || r.next_cursor !== rows.at(-1)!.asset_id))) throw Error('Invalid security cursor')
  return { rows, nextCursor: r.next_cursor as string | null }
}
export function parseSecurityReceipt(value: unknown, assetId: string, operation: SecurityOperation, key: string): SecurityReceipt {
  const r = object(value)
  if (r.asset_id !== assetId || !uuid(r.asset_id) || r.operation !== operation || r.idempotency_key !== key || !uuid(key)
      || !uuid(r.gate_event_id) || !uuid(r.audit_event_id) || !nonblank(r.bar_state_alias)) {
    throw Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  }
  return r as SecurityReceipt
}

// rigor: small
export type BarReasonOption = { value: string; label: string }
export function parseBarReasons(value: unknown): BarReasonOption[] {
  const r = object(value)
  if (!Array.isArray(r.reasons)) throw Error('Invalid bar reason list')
  return r.reasons.map(entry => {
    const row = object(entry)
    if (!positiveCode(row.code) || !nonblank(row.alias)) throw Error('Invalid bar reason entry')
    return { value: String(row.code), label: String(row.alias) }
  })
}
export function securityForm(operation: SecurityOperation, values: FormValues, barReasons: BarReasonOption[]): ContentSection[] {
  const observed = field(values, 'observed_at', 'Observed at (local time)', 'datetime-local', { required: true,
    help: 'Enter when this was physically or administratively observed. The saved instant includes your browser time zone.' })
  const evidence = field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true, help: 'An existing ticket, document or observation reference supporting this action.' })
  const input = (key: string, label: string, kind: ContentField['kind'] = 'text', required = true) => field(values, key, label, kind, { required })
  let fields: ContentField[] = []
  switch (operation) {
    // rigor: small — bar_reason is a published code_alias vocabulary (E1), never
    // a free-typed integer. Empty barReasons means the vocabulary is not yet
    // published; the select then has no valid choice and securityBody refuses.
    case 'bar_place': fields = [field(values, 'reason_code', 'Reason', 'select', { required: true,
      options: [{ value: '', label: barReasons.length ? 'Choose a recorded reason' : 'No published bar reasons yet' }, ...barReasons] })]; break
    case 'bar_lift': fields = []; break
    case 'loss_report': fields = [input('circumstances', 'Circumstances observed', 'textarea')]; break
    case 'loss_investigate': fields = [input('findings', 'Investigation findings', 'textarea'), input('external_reference', 'Police or insurance reference', 'text', false)]; break
    case 'loss_close_unrecovered': fields = [input('findings', 'Closure findings', 'textarea'), input('external_reference', 'Police or insurance reference', 'text', false)]; break // rigor: small
  }
  return [{ id: 'security-observation', title: SECURITY_LABELS[operation], description: 'Your signed-in identity is recorded with this operation. This never moves custody.', fields: [observed, evidence, ...fields] }]
}

export function securityBody(context: SecurityContext, operation: SecurityOperation, values: FormValues, key: string, barReasons: BarReasonOption[]): string {
  if (!context.allowed_operations.includes(operation) || !uuid(key)) throw Error('Reload the asset before starting this operation.')
  const required = (name: string, max = 2000) => { const value = values[name]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Error(`Enter ${name.replaceAll('_', ' ')} (at most ${max} characters).`)
    return value.trim()
  }
  const observed = required('observed_at', 40)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(observed) || !calendarDate(observed.slice(0, 10)) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation date and time.')
  const body: Record<string, string | number | null> = { operation, idempotency_key: key,
    observed_at: new Date(observed).toISOString(), evidence_ref: required('evidence_ref', 500) }
  switch (operation) {
    case 'bar_place': {
      const chosen = required('reason_code', 10)
      if (!barReasons.some(reason => reason.value === chosen)) throw Error('Choose a reason returned by the current source read.')
      body.reason_code = Number(chosen); break
    }
    case 'bar_lift': break
    case 'loss_report': body.circumstances = required('circumstances'); break
    case 'loss_investigate': case 'loss_close_unrecovered': { // rigor: small
      body.findings = required('findings')
      const external = values.external_reference
      body.external_reference = typeof external === 'string' && external.trim() ? external.trim() : null
      break
    }
  }
  return JSON.stringify(body)
}

export function securityFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      SecurityAssetNotFound: 'No security record was found for this asset.',
      SecurityAccessRefused: 'You are not authorized for Security operations, or your access needs a fresh HR sync.',
      SecurityOperationNotAllowed: 'This action is not currently available for this asset. Reload to see its current state.',
      SecurityIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload the record before proceeding.',
      SecurityVocabularyUnavailable: 'This action is not yet available: the required code vocabulary is not published.',
      SecurityBarReasonUnavailable: 'Choose a reason returned by the current source read.', // rigor: small
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
