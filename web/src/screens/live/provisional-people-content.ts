// R24/R26 S28 confirm queue. Contract: r24-contract.md sections 2-3;
// backend: src/services/provisional-person.ts.
import { calendarDate, instant, object, uuid, WorkflowError } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { UNRECONCILED_COMPANY_EMAIL } from './request-read'

const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => text(v) && v.trim().length > 0
const nullableText = (v: unknown): boolean => v === null || text(v)

export type ProvisionalQueueRow = Readonly<{
  provisional_id: string; full_name: string; start_date: string;
  role_text: string | null; level_text: string | null; location_text: string | null;
  hiring_manager_person_id: string; created_by_person_id: string;
}>
export function parseProvisionalQueueRow(value: unknown): ProvisionalQueueRow {
  const r = object(value)
  if (!uuid(r.provisional_id) || !nonblank(r.full_name) || !calendarDate(r.start_date) ||
    !nullableText(r.role_text) || !nullableText(r.level_text) || !nullableText(r.location_text) ||
    !nonblank(r.hiring_manager_person_id) || !nonblank(r.created_by_person_id))
    throw new Error('Invalid provisional queue row')
  return r as ProvisionalQueueRow
}
export function parseProvisionalQueue(value: unknown): ProvisionalQueueRow[] {
  const r = object(value)
  if (!Array.isArray(r.queue)) throw new Error('Invalid provisional queue response')
  const rows = r.queue.map(parseProvisionalQueueRow)
  if (new Set(rows.map(row => row.provisional_id)).size !== rows.length) throw new Error('Duplicate provisional queue row')
  return rows
}

export type ReconciliationReceipt = Readonly<{
  provisional_id: string; reconciled_person_id: string; confirmed_by_person_id: string;
  confirmed_at: string; audit_event_id: string; confirmed_hrms_employee_id: string; replayed: boolean;
}>
export function parseReconciliationReceipt(value: unknown, provisionalId: string): ReconciliationReceipt {
  const r = object(value)
  if (r.provisional_id !== provisionalId || !nonblank(r.reconciled_person_id) || !nonblank(r.confirmed_by_person_id) ||
    !instant(r.confirmed_at) || !nonblank(r.audit_event_id) || !nonblank(r.confirmed_hrms_employee_id) ||
    typeof r.replayed !== 'boolean') throw new Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  return r as ReconciliationReceipt
}

export const confirmForm = (values: FormValues): ContentSection[] => [{ id: 'confirm', title: 'Confirm the HR match',
  description: `Enter the exact hrms employee id for this joiner. ${UNRECONCILED_COMPANY_EMAIL} until this is confirmed.`, fields: [
    field(values, 'hrms_employee_id', 'hrms employee id', 'text', { required: true }),
    field(values, 'confirmed', 'I confirm this is the correct HR record for this joiner', 'checkbox', { required: true }),
  ] }]

export function confirmBody(values: FormValues, key: string): string {
  const employeeId = values.hrms_employee_id
  if (typeof employeeId !== 'string' || !employeeId.trim() || employeeId.length > 100) throw new Error('Enter the exact hrms employee id.')
  if (values.confirmed !== true) throw new Error('Confirm this is the correct HR record before submitting.')
  if (!uuid(key)) throw new Error('Reload before starting this confirmation.')
  return JSON.stringify({ hrms_employee_id: employeeId.trim(), idempotency_key: key })
}

export function provisionalFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      ProvisionalNotFoundError: 'No HR record carries this exact hrms employee id, or the joiner was not found.',
      ProvisionalAccessError: 'Only IT or this joiner’s named hiring manager may confirm the HR match.',
      ProvisionalConflictError: 'This joiner is already reconciled, or this confirmation key belongs to a different attempt.',
      ProvisionalInputError: 'Check the hrms employee id and confirmation.',
    }
    return messages[error.code] ?? error.message
  }
  return 'The response could not be confirmed. Retry the same attempt or reload to check the current state.'
}
