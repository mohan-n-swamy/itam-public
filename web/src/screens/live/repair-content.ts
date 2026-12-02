import { object, uuid, instant, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { estateWhen } from './estate-read'
import { paiseToRupees } from './finance-content'

/** C67 presentation contract. The verdict is the server's derivation from the coverage clocks; this screen never offers one to type. */
export const VERDICTS: Record<number, string> = { 5910: 'Covered', 5920: 'Not covered', 5930: 'Unknown' }
export type RepairSummary = { repair_event_id: string; asset_id: string; event_at: string; vendor_name: string | null; description: string | null;
  sent_by_person_id: string; asset_tag: string | null; serial_number: string | null; model: string | null }
export type RepairRow = RepairSummary & { latest_verdict_code: number | null; latest_overridden: boolean | null; cost_count: number; cost_total_paise: number }
export type WarrantyCheck = { check_id: string; asset_id: string; repair_event_id: string | null; checked_at: string; verdict_code: number; coverage_in_force_codes: number[];
  actor_person_id: string; override_reason: string | null; override_actor_person_id: string | null; audit_event_id: string }
export type RepairCost = { record_id: string; check_id: string; vendor_name: string; cost_paise: number; currency: 'INR'; evidence_document_id: string; evidence_sha256: string;
  actor_person_id: string; service_event_id: string; audit_event_id: string; recorded_at: string }
export type CoverageClock = { coverage_id: string; coverage_type_code: number; provider_name: string | null; starts_on: string | null; coverage_until: string; in_force: boolean }
export type RepairDetail = RepairSummary & { derived_verdict_code: number; coverage_today: CoverageClock[]; checks: WarrantyCheck[]; costs: RepairCost[] }
export type RepairPage = { repairs: RepairRow[]; next_before: string | null }

const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const optional = (value: unknown): value is string | null => value === null || typeof value === 'string'
const paise = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const day = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
function summary(row: Record<string, unknown>): void {
  if (!uuid(row.repair_event_id) || !uuid(row.asset_id) || !instant(row.event_at) || !text(row.sent_by_person_id)
    || ![row.vendor_name, row.description, row.asset_tag, row.serial_number, row.model].every(optional)) throw Error('Repair could not be confirmed.')
}
export function parseWarrantyCheck(value: unknown): WarrantyCheck {
  const row = object(value), override = row.override_reason !== null
  if (!uuid(row.check_id) || !uuid(row.asset_id) || !(row.repair_event_id === null || uuid(row.repair_event_id)) || !instant(row.checked_at) || !VERDICTS[row.verdict_code as number]
    || !Array.isArray(row.coverage_in_force_codes) || !row.coverage_in_force_codes.every(Number.isInteger) || !text(row.actor_person_id) || !uuid(row.audit_event_id)
    // A reason and its named human travel together, and never on a not-covered verdict.
    || (override ? !text(row.override_reason) || !text(row.override_actor_person_id) || row.verdict_code === 5920 : row.override_actor_person_id !== null)) throw Error('Warranty check could not be confirmed.')
  return row as WarrantyCheck
}
export function parseRepairDetail(value: unknown, repairEventId?: string): RepairDetail {
  const row = object(value); summary(row)
  if ((repairEventId && row.repair_event_id !== repairEventId) || !VERDICTS[row.derived_verdict_code as number] || !Array.isArray(row.coverage_today) || !Array.isArray(row.checks) || !Array.isArray(row.costs))
    throw Error('Repair could not be confirmed.')
  for (const item of row.coverage_today) {
    const clock = object(item)
    if (!uuid(clock.coverage_id) || !Number.isInteger(clock.coverage_type_code) || !optional(clock.provider_name) || !(clock.starts_on === null || day(clock.starts_on))
      || !day(clock.coverage_until) || typeof clock.in_force !== 'boolean') throw Error('Coverage clock could not be confirmed.')
  }
  const checks = row.checks.map(parseWarrantyCheck)
  if (checks.some(check => check.repair_event_id !== row.repair_event_id || check.asset_id !== row.asset_id)) throw Error('Warranty check could not be confirmed.')
  for (const item of row.costs) {
    const cost = object(item)
    if (!uuid(cost.record_id) || !checks.some(check => check.check_id === cost.check_id) || !text(cost.vendor_name) || !paise(cost.cost_paise) || cost.currency !== 'INR'
      || !uuid(cost.evidence_document_id) || typeof cost.evidence_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(cost.evidence_sha256) || !text(cost.actor_person_id)
      || !uuid(cost.service_event_id) || !uuid(cost.audit_event_id) || !instant(cost.recorded_at)) throw Error('Repair cost could not be confirmed.')
  }
  return row as RepairDetail
}
export function parseRepairPage(value: unknown): RepairPage {
  const page = object(value)
  if (!Array.isArray(page.repairs)) throw Error('Repairs could not be confirmed.')
  const repairs = page.repairs.map(item => {
    const row = object(item); summary(row)
    // An unchecked repair has no verdict at all: null, never a default code.
    if (!(row.latest_verdict_code === null ? row.latest_overridden === null : !!VERDICTS[row.latest_verdict_code as number] && typeof row.latest_overridden === 'boolean')
      || !paise(row.cost_count) || !paise(row.cost_total_paise)) throw Error('Repair could not be confirmed.')
    return row as RepairRow
  })
  if (new Set(repairs.map(row => row.repair_event_id)).size !== repairs.length
    || !(page.next_before === null || (uuid(page.next_before) && repairs.at(-1)?.repair_event_id === page.next_before))) throw Error('Repair pagination could not be confirmed.')
  return { repairs, next_before: page.next_before as string | null }
}
export const deviceLabel = (row: RepairSummary) => [row.asset_tag, row.serial_number, row.model].filter(text).join(' · ') || row.asset_id
export const verdictLabel = (code: number | null, overridden: boolean | null) =>
  code === null ? 'No warranty check yet' : `${VERDICTS[code]}${overridden ? ' · human override' : ''}`
export const money = (value: number) => paiseToRupees(String(value))
/** The check that decides a cost is the newest one for this repair; the server returns newest first. */
export const latestCheck = (detail: RepairDetail): WarrantyCheck | null => detail.checks[0] ?? null
/** Why a cost cannot be recorded yet, in the server's own order of refusal; null when it can. */
export function costBlocker(detail: RepairDetail): string | null {
  const check = latestCheck(detail)
  if (!check) return 'Record a warranty check for this repair first. No cost is recorded without one.'
  if (check.verdict_code === 5930 && !check.override_reason) return 'Coverage is unknown. Unknown is not "not covered": record the coverage evidence and check again, or record a check with a human override and its reason.'
  return null
}
/** Rupees typed as text become integer paise by digits alone; no floating point touches money. */
export function rupeesToPaise(value: unknown): number {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value ?? '').trim().replace(/,/g, ''))
  if (!match) throw Error('Enter the cost in rupees, for example 1250 or 1250.50. Enter 0 for a repair the vendor did free.')
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}
export function checkBody(detail: RepairSummary, values: FormValues, key: string): string {
  const reason = String(values.override_reason ?? '').trim()
  if (!uuid(key)) throw Error('This attempt could not be prepared. Reload and try again.')
  if (values.override === true && !reason) throw Error('An override needs its reason. Your name is recorded with it.')
  if (reason.length > 2000) throw Error('Give the override reason in at most 2000 characters.')
  return JSON.stringify({ idempotency_key: key, asset_id: detail.asset_id, repair_event_id: detail.repair_event_id, override_reason: values.override === true ? reason : null })
}
export function costBody(detail: RepairDetail, values: FormValues, evidenceDocumentId: string, key: string): string {
  // The form opens with the vendor recorded at dispatch; an untouched field still carries it.
  const vendor = String(values.vendor_name ?? detail.vendor_name ?? '').trim(), cost = rupeesToPaise(values.cost_rupees), check = latestCheck(detail)
  if (!uuid(key) || !uuid(evidenceDocumentId)) throw Error('Choose the stored invoice or receipt proof for this asset first.')
  if (!vendor || vendor.length > 500) throw Error('Enter the repair vendor in at most 500 characters.')
  if (check?.verdict_code === 5910 && cost > 0 && !check.override_reason)
    throw Error('This asset is covered. A paid repair on a covered asset needs a warranty check with a human override and its reason first.')
  return JSON.stringify({ idempotency_key: key, vendor_name: vendor, cost_paise: cost, evidence_document_id: evidenceDocumentId })
}
export function checkForm(values: FormValues, derived: number, locked: boolean): ContentSection[] {
  return [{ id: 'warranty-check', title: 'Record warranty check', description: `The verdict is read from this asset's coverage clocks at the moment you save. Right now they read: ${VERDICTS[derived]}. You cannot type a verdict or move a coverage date.`,
    fields: [...(derived === 5920 ? [] : [field(values, 'override', derived === 5910 ? 'Pay for this repair although the asset is covered' : 'Proceed although coverage is unknown', 'checkbox', { readOnly: locked,
      help: 'An override is recorded with your name and the reason. It does not change any coverage date.' }),
    field(values, 'override_reason', 'Override reason', 'textarea', { readOnly: locked, required: values.override === true,
      help: 'For example: the vendor declined the claim, with the reference. Leave empty when not overriding.' })])] }]
}
export function costForm(values: FormValues, vendor: string | null, locked: boolean): ContentSection[] {
  return [{ id: 'repair-cost', title: 'Record repair cost', description: 'Adds a costed entry to this asset\'s service history. It records what the repair cost; it does not approve or make a payment.',
    fields: [field({ vendor_name: vendor ?? '', ...values }, 'vendor_name', 'Repair vendor', 'text', { required: true, readOnly: locked }),
      field(values, 'cost_rupees', 'Repair cost in rupees', 'text', { required: true, readOnly: locked, help: 'Rupees and paise, for example 1250.50. Enter 0 when the vendor repaired it free under coverage.' })] }]
}
export function repairFacts(detail: RepairDetail): { label: string; value: string }[] {
  const check = latestCheck(detail)
  return [{ label: 'Device', value: deviceLabel(detail) }, { label: 'Asset ID', value: detail.asset_id }, { label: 'Sent for repair', value: `${estateWhen(detail.event_at)} by ${detail.sent_by_person_id}` },
    { label: 'Repair vendor at dispatch', value: detail.vendor_name ?? 'Not recorded' }, { label: 'Repair note', value: detail.description ?? 'Not recorded' },
    { label: 'Coverage clocks read now', value: VERDICTS[detail.derived_verdict_code]! },
    ...(detail.coverage_today.length ? detail.coverage_today.map((clock, index) => ({ label: `Coverage clock ${index + 1}`,
      value: `Type ${clock.coverage_type_code} · ${clock.provider_name ?? 'provider not recorded'} · until ${clock.coverage_until} · ${clock.in_force ? 'in force today' : 'not in force today'}` }))
      : [{ label: 'Coverage clocks', value: 'None recorded for this asset. That reads as Unknown, never as Not covered.' }]),
    { label: 'Deciding warranty check', value: check ? `${verdictLabel(check.verdict_code, !!check.override_reason)} · ${estateWhen(check.checked_at)} by ${check.actor_person_id}` : 'None. No repair cost can be recorded yet.' },
    ...(check?.override_reason ? [{ label: 'Override reason', value: `${check.override_reason} — ${check.override_actor_person_id}` }] : []),
    ...(detail.checks.length > 1 ? [{ label: 'Earlier checks kept', value: String(detail.checks.length - 1) }] : []),
    ...detail.costs.flatMap((cost, index) => [{ label: `Repair cost ${index + 1}`, value: `${money(cost.cost_paise)} · ${cost.vendor_name}` },
      { label: `Repair cost ${index + 1} recorded`, value: `${estateWhen(cost.recorded_at)} by ${cost.actor_person_id}` }, { label: `Repair cost ${index + 1} evidence SHA-256`, value: cost.evidence_sha256 }]),
    ...(detail.costs.length ? [] : [{ label: 'Repair cost', value: 'None recorded.' }])]
}
const REFUSALS: Record<string, string> = {
  NoWarrantyCheckPerformed: 'No warranty check exists for this repair. Record one first; nothing was saved.',
  WarrantyVerdictUnknown: 'Coverage is unknown for this asset. Unknown is not "not covered". Record a check with a human override and reason, or record the coverage evidence and check again. Nothing was saved.',
  CoveredRepairNeedsOverride: 'This asset is covered, so the vendor may owe this repair free. A paid repair needs a warranty check with a human override and its reason. Nothing was saved.',
  WarrantyCheckStale: 'The coverage clocks no longer read what this repair\'s warranty check recorded. Record a new warranty check, then the cost. Nothing was saved.',
  WarrantyCoverageChanged: 'Coverage for this asset changed while the check was being recorded. Reload and record the check again. Nothing was saved.',
  WarrantyOverrideNotApplicable: 'The coverage clocks read Not covered, so no override is needed. Record the check without one.',
  RepairCostEvidenceRequired: 'Evidence must be a stored invoice or receipt proof uploaded for this exact asset.',
  RepairEventUnavailable: 'The repair was not found, or it was corrected.',
  RepairAssetUnavailable: 'The asset was not found.',
  RepairOperatorRequired: 'Only current IT operators record warranty checks and repair costs.',
  RepairIdentityUnavailable: 'Your employee record could not be confirmed from a current HR feed. Nothing was recorded.',
  RepairAccessRefused: 'Your employee record could not be found. Nothing was recorded.',
  RepairIdempotencyConflict: 'This attempt conflicts with an earlier one. Reload before trying again.',
  InvalidRepairCost: 'The cost must be a whole number of paise, zero or more.',
}
export const repairFailure = (error: unknown): string =>
  error instanceof WorkflowError ? REFUSALS[error.code] ?? error.message : error instanceof Error ? error.message : failureText(error)
