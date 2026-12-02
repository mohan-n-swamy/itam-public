import type { CustodyContext, CustodyOperation, CustodyReceipt } from '../../../../src/services/custody-portal'
import { normaliseSerial } from '../../../../src/services/asset-registry'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentField, type ContentSection, type FormValues } from './workflow-content'

export type { CustodyContext, CustodyOperation, CustodyReceipt }
export const CUSTODY_LABELS: Record<CustodyOperation, string> = {
  transfer_dispatch: 'Dispatch transfer', transfer_receive: 'Receive transfer', loaner_pool_entry: 'Add to loaner pool',
  loan_issue: 'Issue loaner', loan_return: 'Receive loaner return', asset_return: 'Receive asset return',
  inspection_record: 'Record inspection', inspection_repair: 'Send for repair', repair_return: 'Receive repair return',
  inspection_stock: 'Return to available stock', backup_confirm: 'Confirm backup', wipe_attest: 'Record wipe', wipe_verify: 'Verify wipe',
}
export const custodyOperation = (v: unknown): v is CustodyOperation => typeof v === 'string' && Object.hasOwn(CUSTODY_LABELS, v)
const nullable = (v: unknown, check: (v: unknown) => boolean) => v === null || check(v)
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const positiveCode = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const strings = (v: unknown) => Array.isArray(v) && v.every(nonblank)

export function parseCustodyContext(value: unknown, expectedId?: string): CustodyContext {
  const r = object(value)
  if (!uuid(r.asset_id) || (expectedId !== undefined && r.asset_id !== expectedId) || !uuid(r.expected_movement_id)
      || !positiveCode(r.state_code) || !nonblank(r.state_alias) || !positiveCode(r.movement_kind_code)
      || !instant(r.movement_at) || !instant(r.evidence_epoch_at) || !nullable(r.returned_at, instant)
      || !nullable(r.serial_number, text) || !nullable(r.model, text) || !nullable(r.custodian_person_id, nonblank)
      || !nullable(r.custodian_location_id, uuid) || !nullable(r.custodian_name, text) || !nullable(r.location_name, text)
      || !nullable(r.loaner_return_by, calendarDate) || !nullable(r.inspection_grade, v => v === 'A' || v === 'B' || v === 'C')
      || !['person_issuable', 'data_bearing', 'backup_confirmed', 'wipe_attested', 'wipe_verified'].every(key => typeof r[key] === 'boolean')
      || !strings(r.blockers) || !Array.isArray(r.allowed_operations) || !r.allowed_operations.every(custodyOperation)
      || new Set(r.allowed_operations).size !== r.allowed_operations.length) throw Error('Invalid custody context')
  if (r.loan_link !== undefined && r.loan_link !== null) {
    const link = object(r.loan_link)
    if (!['fault_report', 'request'].includes(link.kind as string) || !uuid(link.id) || !nullable(link.basis_landed_at, instant)
        || link.swap_back_due !== (link.basis_landed_at !== null)) throw Error('Invalid custody loan link')
  }
  if (r.transfer !== null) {
    const transfer = object(r.transfer)
    if (!uuid(transfer.dispatch_movement_id) || !uuid(transfer.source_location_id) || !uuid(transfer.destination_location_id)
        || transfer.source_location_id === transfer.destination_location_id || !nonblank(transfer.carrier)
        || !nonblank(transfer.courier_reference) || !instant(transfer.dispatched_at)) throw Error('Invalid custody transfer')
  }
  return r as CustodyContext
}
export function parseCustodyPage(value: unknown, priorCursor?: string): { rows: CustodyContext[]; nextCursor: string | null } {
  const r = object(value)
  if (!Array.isArray(r.rows) || r.rows.length > 100 || !nullable(r.next_cursor, uuid)) throw Error('Invalid custody page')
  const rows = r.rows.map(value => parseCustodyContext(value))
  if (new Set(rows.map(row => row.asset_id)).size !== rows.length || (r.next_cursor !== null
      && (rows.length === 0 || r.next_cursor === priorCursor || r.next_cursor !== rows.at(-1)!.asset_id))) throw Error('Invalid custody cursor')
  return { rows, nextCursor: r.next_cursor as string | null }
}
export function parseCustodyReceipt(value: unknown, assetId: string, operation: CustodyOperation, key: string): CustodyReceipt {
  const r = object(value)
  if (r.asset_id !== assetId || !uuid(r.asset_id) || r.operation !== operation || r.idempotency_key !== key || !uuid(key)
      || !nullable(r.movement_id, uuid) || !uuid(r.audit_event_id) || !positiveCode(r.state_code)
      || !nullable(r.loaner_return_by, calendarDate)
      || !['service_event_ids', 'gate_event_ids'].every(name => Array.isArray(r[name]) && (r[name] as unknown[]).every(uuid)
        && new Set(r[name] as string[]).size === (r[name] as string[]).length)) throw Error('The receipt did not match this attempt. Retry the same attempt to confirm it.')
  return r as CustodyReceipt
}

/** Fault-loaner linkage: a loan opened from a fault report or a hardware request. The borrower is fixed to that record's person. */
export type LoanEntry = { kind: 'fault_report' | 'request'; id: string; borrowerPersonId: string; label: string }
export type CustodyOptions = { locations: { value: string; label: string }[]; people: { value: string; label: string }[] }
export const needsLocations = (op: CustodyOperation) => ['transfer_dispatch', 'loan_return', 'asset_return', 'repair_return'].includes(op)
export function custodyForm(operation: CustodyOperation, values: FormValues, options: CustodyOptions, loan?: LoanEntry): ContentSection[] {
  const observed = field(values, 'observed_at', 'Observed at (local time)', 'datetime-local', { required: true,
    help: 'Enter when this action was physically observed. The saved instant includes your browser time zone.' })
  const evidence = field(values, 'evidence_ref', 'Evidence reference', 'text', { required: true, help: 'An existing ticket, document or observation reference supporting this action.' })
  const choose = { value: '', label: 'Choose a recorded value' }
  const select = (key: string, label: string, choices: CustodyOptions['locations']) => field(values, key, label, 'select', { required: true, options: [choose, ...choices] })
  const confirm = (key: string, label: string) => field(values, key, label, 'checkbox', { required: true })
  const input = (key: string, label: string, kind: ContentField['kind'] = 'text') => field(values, key, label, kind, { required: true })
  let fields: ContentField[] = []
  switch (operation) {
    case 'transfer_dispatch': fields = [select('destination_location_id', 'Destination location', options.locations), input('carrier', 'Carrier'), input('courier_reference', 'Courier reference')]; break
    case 'transfer_receive': fields = [input('serial_number', 'Observed serial number'), confirm('physically_present', 'I physically received this device at the recorded destination')]; break
    case 'loaner_pool_entry': fields = [confirm('recovered_machine', 'This is a recovered machine'), confirm('ready_for_loan', 'I observed this device ready for loan')]; break
    case 'loan_issue': fields = [...(loan ? [field({ loan_basis: loan.label }, 'loan_basis', 'This loan covers', 'text', { readOnly: true })] : [field(values, 'borrower_search', 'Search borrower')]), select('borrower_person_id', 'Borrower', options.people),
      input('loan_reason', 'Loan reason'), field(values, 'basis_return_on', 'Underlying need ends on', 'date', { required: true,
        help: 'Use the actual repair, project, trial or handover date. The server sets the earlier of this date and the 14-day cap.' })]; break
    case 'loan_return': case 'asset_return': case 'repair_return': fields = [select('location_id', 'Receiving location', options.locations)]; break
    case 'inspection_record': case 'inspection_repair': case 'inspection_stock':
      fields = [select('inspection_grade', 'Observed inspection grade', ['A', 'B', 'C'].map(value => ({ value, label: value }))), input('inspection_note', 'Inspection observations', 'textarea')]
      if (operation === 'inspection_repair') fields.push(input('vendor_name', 'Repair vendor'), input('repair_reference', 'Repair reference'))
      if (operation === 'inspection_stock') fields.push(confirm('ready_for_issue', 'I observed this device ready for issue'))
      break
    case 'backup_confirm': fields = [confirm('backup_confirmed', 'I confirmed the required backup')]; break
    case 'wipe_attest': fields = [input('method', 'Wipe method'), confirm('wipe_completed', 'I completed the wipe')]; break
    case 'wipe_verify': fields = [confirm('wipe_verified', 'I independently verified the recorded wipe')]; break
  }
  return [{ id: 'custody-observation', title: CUSTODY_LABELS[operation], description: 'Your signed-in identity is recorded with this operation.', fields: [observed, evidence, ...fields] }]
}

export function custodyBody(context: CustodyContext, operation: CustodyOperation, values: FormValues, key: string, options: CustodyOptions, loan?: LoanEntry): string {
  if (!context.allowed_operations.includes(operation) || !uuid(key)) throw Error('Reload the asset before starting this operation.')
  const required = (name: string, max = 500) => { const value = values[name]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Error(`Enter ${name.replaceAll('_', ' ')} (at most ${max} characters).`)
    return value.trim()
  }
  const chosen = (name: string, choices: CustodyOptions['locations']) => {
    const value = required(name); if (!choices.some(choice => choice.value === value)) throw Error('Choose a value returned by the current source read.'); return value
  }
  const confirmed = (name: string) => { if (values[name] !== true) throw Error('Explicitly confirm each physical observation before saving.'); return true }
  const observed = required('observed_at', 40)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(observed) || !calendarDate(observed.slice(0, 10)) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation date and time.')
  const body: Record<string, string | boolean> = { operation, idempotency_key: key, expected_movement_id: context.expected_movement_id,
    observed_at: new Date(observed).toISOString(), evidence_ref: required('evidence_ref') }
  switch (operation) {
    case 'transfer_dispatch':
      if (!context.custodian_location_id) throw Error('The source location is not recorded. Reload the asset for review.')
      body.source_location_id = context.custodian_location_id; body.destination_location_id = chosen('destination_location_id', options.locations)
      if (body.source_location_id === body.destination_location_id) throw Error('Choose a destination different from the recorded source.')
      body.carrier = required('carrier'); body.courier_reference = required('courier_reference'); break
    case 'transfer_receive': {
      const serial = normaliseSerial(required('serial_number', 100)); if (!serial) throw Error('Enter the observed serial number.')
      body.serial_number = serial; body.physically_present = confirmed('physically_present'); break
    }
    case 'loaner_pool_entry': body.recovered_machine = confirmed('recovered_machine'); body.ready_for_loan = confirmed('ready_for_loan'); break
    case 'loan_issue':
      body.borrower_person_id = chosen('borrower_person_id', options.people); body.loan_reason = required('loan_reason')
      if (!calendarDate(values.basis_return_on)) throw Error('Enter the actual date the underlying need ends.')
      body.basis_return_on = values.basis_return_on
      if (loan) { if (!uuid(loan.id) || body.borrower_person_id !== loan.borrowerPersonId) throw Error('This loan must go to the person on the linked record.')
        body[loan.kind === 'fault_report' ? 'fault_report_id' : 'request_id'] = loan.id }
      break
    case 'loan_return': case 'asset_return': case 'repair_return':
      body.location_id = chosen('location_id', options.locations)
      if (values.return_serial !== undefined || values.return_received !== undefined) {
        const serial = normaliseSerial(required('return_serial', 100)); if (!serial) throw Error('Enter the observed serial number.')
        body.serial_number = serial
        body.physically_present = confirmed('return_received')
      }
      break
    case 'inspection_record': case 'inspection_repair': case 'inspection_stock':
      if (!['A', 'B', 'C'].includes(String(values.inspection_grade))) throw Error('Choose the observed inspection grade.')
      body.inspection_grade = String(values.inspection_grade); body.inspection_note = required('inspection_note', 2000)
      if (operation === 'inspection_repair') { body.vendor_name = required('vendor_name'); body.repair_reference = required('repair_reference') }
      if (operation === 'inspection_stock') body.ready_for_issue = confirmed('ready_for_issue')
      break
    case 'backup_confirm': body.backup_confirmed = confirmed('backup_confirmed'); break
    case 'wipe_attest': body.method = required('method'); body.wipe_completed = confirmed('wipe_completed'); break
    case 'wipe_verify': body.wipe_verified = confirmed('wipe_verified'); break
  }
  return JSON.stringify(body)
}

export function custodyFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      CustodyVersionConflict: 'This asset changed. Reload current custody before starting another attempt.',
      CustodyIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload the record before proceeding.',
      CustodyReadinessRefused: 'Readiness requirements are incomplete. Reload the asset to see current blockers.',
      CustodyAssetNotFound: 'No current custody record was found for this asset. Review its identity and baseline custody in Intake.',
      CustodyObservationTimeRefused: 'Enter an actual observation time no later than now and no earlier than the current movement.',
      CustodyBorrowerUnavailable: 'The borrower is not eligible for this location. Check the current HR city and employment status.',
      CustodyLocationUnavailable: 'This location is not active. Reload and choose a current location.',
      CustodyReceiptSerialConflict: 'The observed serial does not match this transfer. Recheck the physical device.',
      LoanerGradeARequired: 'A recorded grade A inspection is required before this loaner operation.',
      StockGradeARequired: 'Available stock requires an observed grade A inspection.',
      WipeAttestationRequired: 'Record the required wipe before this operation.',
      AttesterVerifierMatchError: 'A different Security person must verify this wipe.',
      BackupRequiredBeforeWipeError: 'Confirm the required backup before recording a wipe.',
      LoanBasisDateRefused: 'The underlying need cannot end before the observed issue date.',
      CustodyLoanBasisNotFound: 'The linked fault report or request was not found. Nothing was issued.',
      CustodyLoanBasisClosed: 'The linked request is not awaiting a device: it is a draft, already issued or upgraded, rejected, cancelled, expired or a software request. Nothing was issued.',
      CustodyLoanBasisAlreadyCovered: 'An open loaner already covers this fault report or request. Nothing was issued.',
      CustodyLoanBasisBorrowerConflict: 'The borrower is not the person on the linked record. Nothing was issued.',
      CustodyLoanBasisUnavailable: 'Loan linkage is not available on this server. Nothing was issued.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
