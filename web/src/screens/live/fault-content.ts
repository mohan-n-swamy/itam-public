import { calendarDate, object, uuid, instant, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { estateWhen } from './estate-read'

/** C58 presentation contract. A local report is not a ticket: no status, classification or deadline is shown or inferred. */
export type FaultReference = { link_id: string; service_event_id: string; actor_person_id: string; recorded_at: string; evidence_sha256: string;
  source_system: 'osticket'; source_base_url: string; ticket_no: string }
export type FaultSummary = { report_id: string; asset_id: string; reporter_person_id: string; description: string;
  asset_snapshot: Record<string, unknown>; service_event_id: string; audit_event_id: string; recorded_at: string }
/** Fault-loaner linkage: operator-only, read-only. loaner_view_available false means the server withheld it (an employee read). */
export type FaultLoan = { kind: 'fault_report'; id: string; basis_landed_at: string | null; swap_back_due: boolean; open: boolean; movement_id: string;
  loaner_asset_id: string; loaner_serial_number: string | null; borrower_person_id: string; issued_at: string; loaner_return_by: string | null }
export type FaultLoanerView = { loaner_view_available: boolean; asset_custody: { state_code: number; state_alias: string; movement_at: string | null } | null;
  linked_loans: FaultLoan[]; swap_back_due: boolean; loaner_pool_in_reporter_city: number | null }
export type FaultReport = FaultSummary & { external_references: FaultReference[] } & FaultLoanerView
export type FaultPage = { reports: FaultSummary[]; next_before: string | null }
export type FaultAsset = { asset_id: string; asset_tag: string | null; serial_number: string | null; asset_class_code: number; model: string | null }

const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const optional = (value: unknown): value is string | null => value === null || typeof value === 'string'
// The server states both capabilities are absent. Anything else is a contract this screen was not built to present.
function unavailable(row: Record<string, unknown>): void {
  if (row.external_submission_available !== false || row.classification_available !== false) throw Error('Fault report capabilities could not be confirmed.')
}
function summary(value: unknown): FaultSummary {
  const row = object(value)
  if (!['report_id', 'asset_id', 'service_event_id', 'audit_event_id'].every(key => uuid(row[key])) || !text(row.reporter_person_id) || !text(row.description)
    || !instant(row.recorded_at) || object(row.asset_snapshot).asset_id !== row.asset_id) throw Error('Fault report could not be confirmed.')
  return row as FaultSummary
}
export function parseFaultReport(value: unknown, reportId?: string): FaultReport {
  const row = object(value), report = summary(row); unavailable(row)
  if ((reportId && report.report_id !== reportId) || !Array.isArray(row.external_references)) throw Error('Fault report could not be confirmed.')
  const seen = new Set<string>()
  for (const item of row.external_references) {
    const link = object(item)
    if (!uuid(link.link_id) || seen.has(link.link_id) || !uuid(link.service_event_id) || !text(link.actor_person_id) || !instant(link.recorded_at)
      || typeof link.evidence_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(link.evidence_sha256) || link.source_system !== 'osticket'
      || typeof link.source_base_url !== 'string' || !link.source_base_url.startsWith('https://') || !text(link.ticket_no)) throw Error('External ticket reference could not be confirmed.')
    seen.add(link.link_id)
  }
  if (typeof row.loaner_view_available !== 'boolean' || row.asset_custody === undefined) throw Error('Loaner linkage could not be confirmed.')
  const custody = row.asset_custody === null ? null : object(row.asset_custody), pool = row.loaner_pool_in_reporter_city
  if ( typeof row.swap_back_due !== 'boolean' || !Array.isArray(row.linked_loans)
    || !(pool === null || (Number.isSafeInteger(pool) && (pool as number) >= 0))
    || (custody && (!Number.isSafeInteger(custody.state_code) || (custody.state_code as number) <= 0 || !text(custody.state_alias) || !(custody.movement_at === null || instant(custody.movement_at))))
    || (!row.loaner_view_available && (custody || row.linked_loans.length || row.swap_back_due || pool !== null))) throw Error('Loaner linkage could not be confirmed.')
  for (const item of row.linked_loans) {
    const loan = object(item)
    if (loan.kind !== 'fault_report' || loan.id !== report.report_id || !uuid(loan.movement_id) || seen.has(loan.movement_id) || !uuid(loan.loaner_asset_id)
      || !optional(loan.loaner_serial_number) || !text(loan.borrower_person_id) || !instant(loan.issued_at) || typeof loan.open !== 'boolean'
      || !(loan.basis_landed_at === null || instant(loan.basis_landed_at)) || !(loan.loaner_return_by === null || calendarDate(loan.loaner_return_by))
      || loan.swap_back_due !== (loan.open && loan.basis_landed_at !== null)) throw Error('Loaner linkage could not be confirmed.')
    seen.add(loan.movement_id)
  }
  if (row.swap_back_due !== row.linked_loans.some(item => object(item).swap_back_due === true)) throw Error('Loaner linkage could not be confirmed.')
  return row as FaultReport
}
export function parseFaultPage(value: unknown): FaultPage {
  const page = object(value); unavailable(page)
  if (!Array.isArray(page.reports)) throw Error('Fault reports could not be confirmed.')
  const reports = page.reports.map(summary)
  if (new Set(reports.map(report => report.report_id)).size !== reports.length
    || !(page.next_before === null || (uuid(page.next_before) && reports.at(-1)?.report_id === page.next_before))) throw Error('Fault report pagination could not be confirmed.')
  return { reports, next_before: page.next_before as string | null }
}
export function parseFaultAssets(value: unknown): FaultAsset[] {
  const rows = object(value).assets
  if (!Array.isArray(rows)) throw Error('Your devices could not be confirmed.')
  return rows.map(item => {
    const row = object(item)
    if (!uuid(row.asset_id) || ![10, 30].includes(row.asset_class_code as number) || !optional(row.asset_tag) || !optional(row.serial_number) || !optional(row.model)) throw Error('Your devices could not be confirmed.')
    return row as FaultAsset
  })
}
const shown = (value: unknown) => typeof value === 'string' && value.trim() ? value : 'Not recorded'
export const deviceLabel = (device: { asset_tag?: unknown; serial_number?: unknown; model?: unknown; asset_id?: unknown }) =>
  [device.asset_tag, device.serial_number, device.model].filter(text).join(' · ') || String(device.asset_id)

export function captureBody(values: FormValues, assets: readonly FaultAsset[], key: string): string {
  const description = String(values.description ?? '').trim()
  if (!uuid(key) || !assets.some(asset => asset.asset_id === values.asset_id)) throw Error('Choose the device that has the fault.')
  if (!description || description.length > 4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(description)) throw Error('Describe the fault in at most 4000 characters.')
  return JSON.stringify({ idempotency_key: key, asset_id: values.asset_id, description })
}
export function linkBody(values: FormValues, evidenceDocumentId: string, key: string): string {
  const ticket = String(values.ticket_no ?? '').trim()
  let source: URL
  try { source = new URL(String(values.source_base_url ?? '').trim()) } catch { throw Error('Enter the ticket system address, starting with https://.') }
  if (source.protocol !== 'https:' || source.username || source.password || source.search || source.hash) throw Error('The ticket system address must be https, without sign-in details, query or fragment.')
  if (!uuid(key) || !uuid(evidenceDocumentId)) throw Error('Choose the stored evidence for this report first.')
  if (!ticket || ticket.length > 128) throw Error('Enter the ticket number exactly as the ticket system shows it.')
  return JSON.stringify({ idempotency_key: key, source_system: 'osticket', source_base_url: source.href, ticket_no: ticket, evidence_document_id: evidenceDocumentId })
}
export function captureForm(values: FormValues, assets: readonly FaultAsset[], locked: boolean): ContentSection[] {
  return [{ id: 'fault', title: 'Report a fault', description: 'This records the fault against your device. It does not raise a ticket in the IT ticket system; that connection is not available yet.',
    fields: [field(values, 'asset_id', 'Device with the fault', 'select', { required: true, readOnly: locked,
      options: [{ value: '', label: 'Choose a device' }, ...assets.map(asset => ({ value: asset.asset_id, label: deviceLabel(asset) }))],
      help: 'Only laptops and desktops currently assigned to you are listed.' }),
    field(values, 'description', 'What is wrong', 'textarea', { required: true, readOnly: locked, help: 'Describe what happens and when. Do not include passwords.' })] }]
}
export function linkForm(values: FormValues, locked: boolean): ContentSection[] {
  return [{ id: 'external-ticket', title: 'External ticket reference', description: 'Record a ticket that already exists in the ticket system. ITAM does not create, read or update that ticket.',
    fields: [field(values, 'source_base_url', 'Ticket system address', 'text', { required: true, readOnly: locked, help: 'The https address of the osTicket site, without sign-in details.' }),
      field(values, 'ticket_no', 'Ticket number', 'text', { required: true, readOnly: locked, help: 'Exactly as shown in the ticket system. It is stored as text.' })] }]
}
const code = (value: number, alias: string) => `${String(value).padStart(4, '0')} · ${alias}`
/** An open loan on this report blocks a second offer; stock is only offered from a count the server returned above zero. */
export const canOfferLoaner = (report: FaultReport) => report.loaner_view_available && (report.loaner_pool_in_reporter_city ?? 0) > 0 && !report.linked_loans.some(loan => loan.open)
export function loanerFacts(report: Partial<FaultLoanerView>): { label: string; value: string }[] {
  if (!report.loaner_view_available) return []
  const pool = report.loaner_pool_in_reporter_city
  return [{ label: 'Faulted device custody now', value: report.asset_custody ? `${code(report.asset_custody.state_code, report.asset_custody.state_alias)}${report.asset_custody.movement_at ? ` since ${estateWhen(report.asset_custody.movement_at)}` : ''}` : 'No current custody record' },
    { label: 'Loaner pool in the reporter\u2019s city', value: pool === null || pool === undefined ? 'Unavailable — HR records no office city for the reporter.' : pool === 0 ? 'No pool unit is recorded in that city.' : `${pool} pool unit${pool === 1 ? '' : 's'} recorded` },
    ...(report.linked_loans ?? []).flatMap((loan, index) => [
      { label: `Loaner ${index + 1}`, value: `${loan.loaner_serial_number ?? loan.loaner_asset_id} · issued ${estateWhen(loan.issued_at)} to ${loan.borrower_person_id}` },
      { label: `Loaner ${index + 1} status`, value: !loan.open ? 'Returned or no longer on this loan' : loan.swap_back_due
        ? `Due for swap-back — the faulted device came back ${estateWhen(loan.basis_landed_at!)}. Return by ${loan.loaner_return_by ?? 'not recorded'} is unchanged.`
        : `Out on loan · return by ${loan.loaner_return_by ?? 'not recorded'}` }]),
    ...(report.linked_loans?.length ? [] : [{ label: 'Loaner', value: 'No loaner has been issued against this report.' }])]
}
export function reportFacts(report: FaultSummary & { external_references?: FaultReference[] } & Partial<FaultLoanerView>): { label: string; value: string }[] {
  const device = report.asset_snapshot
  return [{ label: 'Report', value: report.report_id }, { label: 'Reported by', value: report.reporter_person_id }, { label: 'Recorded', value: estateWhen(report.recorded_at) },
    { label: 'Fault description', value: report.description }, { label: 'Device', value: deviceLabel(device) }, { label: 'Asset ID', value: report.asset_id },
    ...(['cpu', 'ram', 'disk', 'os'] as const).map(key => ({ label: `Recorded ${key.toUpperCase()} at report time`, value: shown(device[key]) })),
    { label: 'Classification', value: 'Unavailable — no classification source is connected.' },
    { label: 'Ticket system submission', value: 'Unavailable — this report was not sent to any ticket system.' },
    ...(report.external_references ?? []).flatMap((link, index) => [
      { label: `External ticket ${index + 1}`, value: `${link.ticket_no} · ${link.source_base_url}` },
      { label: `External ticket ${index + 1} recorded`, value: `${estateWhen(link.recorded_at)} by ${link.actor_person_id}` },
      { label: `External ticket ${index + 1} evidence SHA-256`, value: link.evidence_sha256 }]),
    ...(report.external_references && !report.external_references.length ? [{ label: 'External ticket', value: 'None recorded. Ticket status is never read from the ticket system.' }] : []),
    ...loanerFacts(report)]
}
const REFUSALS: Record<string, string> = {
  FaultAssetNotHeld: 'This device is not currently assigned to you. Ask IT to correct the assignment before reporting a fault.',
  FaultIdentityUnavailable: 'Your employee record could not be confirmed from a current HR feed. Nothing was recorded.',
  FaultAccessRefused: 'Your employee record could not be found. Nothing was recorded.',
  FaultIdempotencyConflict: 'This attempt conflicts with an earlier one. Reload before trying again.',
  FaultOperatorRequired: 'Only current IT operators can link an external ticket.',
  FaultTicketEvidenceRequired: 'Evidence must be a stored nonfinancial evidence file uploaded for this exact report.',
  FaultTicketAlreadyLinked: 'That ticket is already linked to this report.',
  FaultReportUnavailable: 'The report was not found, or it is not yours to read.',
  InvalidTicketSource: 'The ticket system address must be https, without sign-in details, query or fragment.',
  UnsupportedTicketSource: 'Only the osTicket source is supported.',
}
export const faultFailure = (error: unknown): string =>
  error instanceof WorkflowError ? REFUSALS[error.code] ?? error.message : error instanceof Error ? error.message : failureText(error)
