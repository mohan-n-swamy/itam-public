import { calendarDate, instant, object, uuid } from './workflow-api'
import type { FormValues } from './workflow-content'

export const CAPTURE_FIELDS = ['cpu', 'ram', 'disk', 'os', 'model', 'os_name', 'os_version', 'cpu_family'] as const
export type ConfirmedFields = Record<typeof CAPTURE_FIELDS[number], string | null> & { is_intel_mac: boolean | null }
export type IntakeContext = {
  asset_id: string; serial_number: string; expected_serial: string; expected_capture_id: string | null;
  expected_movement_id: string | null; confirmed_fields: ConfirmedFields; captured_on: string | null; observed_at: string | null; baseline_custody_eligible: boolean;
}
export type IntakeReceipt = {
  idempotency_key: string; asset_id: string; capture_id: string; reversal_capture_id: string | null;
  movement_ids: string[]; coverage_ids: string[]; audit_event_ids: string[];
  document_links: { document_id: string; entity_id: string; entity_type_code: number; tag_role_code: number; recorded_at: string }[];
}
export function parseIntakeContext(value: unknown, assetId: string): IntakeContext {
  const r = object(value); const fields = object(r.confirmed_fields)
  if (!uuid(assetId) || r.asset_id !== assetId || typeof r.serial_number !== 'string' || !r.serial_number.trim() ||
    typeof r.expected_serial !== 'string' || !r.expected_serial.trim() ||
    !(r.expected_capture_id === null || uuid(r.expected_capture_id)) || !(r.expected_movement_id === null || uuid(r.expected_movement_id)) ||
    !(r.captured_on === null || calendarDate(r.captured_on)) || !(r.observed_at === null || instant(r.observed_at)) || typeof r.baseline_custody_eligible !== 'boolean' ||
    (r.baseline_custody_eligible === true && r.expected_movement_id !== null) ||
    !CAPTURE_FIELDS.every(key => fields[key] === null || typeof fields[key] === 'string') ||
    !(fields.is_intel_mac === null || typeof fields.is_intel_mac === 'boolean')) throw new Error('Invalid intake context')
  return r as IntakeContext
}
export function captureForm(context: IntakeContext): FormValues {
  return { serial_number: context.serial_number, operation: 'recapture', captured_on: '', observed_at: '', correction_reason: '',
    ...Object.fromEntries(CAPTURE_FIELDS.map(key => [key, context.confirmed_fields[key] ?? ''])),
    is_intel_mac: context.confirmed_fields.is_intel_mac === null ? '' : String(context.confirmed_fields.is_intel_mac) }
}
export function buildCaptureBody(context: IntakeContext, values: FormValues, key: string): string {
  if (!uuid(key) || !calendarDate(values.captured_on) || typeof values.serial_number !== 'string' || !values.serial_number.trim() ||
    !['recapture', 'correct_capture'].includes(String(values.operation))) throw new Error('Enter the observed serial and capture date.')
  let observedAt: string | null = null
  if (values.observed_at) {
    if (typeof values.observed_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(values.observed_at) || !Number.isFinite(Date.parse(values.observed_at))) throw new Error('Enter a valid observation time.')
    observedAt = new Date(values.observed_at).toISOString()
  }
  if (!['', 'true', 'false'].includes(String(values.is_intel_mac))) throw new Error('Choose the Intel Mac observation.')
  const confirmed_fields = {
    ...Object.fromEntries(CAPTURE_FIELDS.map(key => [key, typeof values[key] === 'string' && values[key].trim() ? values[key].trim() : null])),
    is_intel_mac: values.is_intel_mac === '' ? null : values.is_intel_mac === 'true',
  }
  const correction = values.operation === 'correct_capture'
  if (correction && (!context.expected_capture_id || typeof values.correction_reason !== 'string' || !values.correction_reason.trim() || values.correction_reason.length > 240)) throw new Error('A current capture and a correction reason of at most 240 characters are required.')
  return JSON.stringify({ idempotency_key: key, operation: values.operation, asset_id: context.asset_id,
    serial_number: values.serial_number, expected_serial: context.expected_serial,
    expected_capture_id: context.expected_capture_id, expected_movement_id: context.expected_movement_id,
    captured_on: values.captured_on, observed_at: observedAt, confirmed_fields,
    source_code: 10, config_source_code: 10, enrichment_status_code: 10, vendor_system_code: null,
    ...(correction ? { corrects_capture_id: context.expected_capture_id, correction_reason: String(values.correction_reason).trim() } : {}),
  })
}
export function parseIntakeReceipt(value: unknown, assetId: string, key: string): IntakeReceipt {
  const r = object(value)
  if (r.asset_id !== assetId || r.idempotency_key !== key || !uuid(r.asset_id) || !uuid(r.capture_id) ||
    !(r.reversal_capture_id === null || uuid(r.reversal_capture_id)) ||
    !['movement_ids', 'coverage_ids', 'audit_event_ids'].every(k => Array.isArray(r[k]) && (r[k] as unknown[]).every(uuid)) ||
    !Array.isArray(r.document_links) || !r.document_links.every(link => {
      const d = object(link); return uuid(d.document_id) && uuid(d.entity_id) && Number.isInteger(d.entity_type_code) && Number.isInteger(d.tag_role_code) && instant(d.recorded_at)
    })) throw new Error('The capture receipt did not match this attempt. Retry the same attempt to confirm it.')
  return r as IntakeReceipt
}

export type IntakeLocation = { location_id: string; name: string; city: string }
export type StockReceipt = { idempotency_key: string; asset_id: string; movement_id: string; audit_event_id: string; state_code: 110 }
export function parseLocations(value: unknown): IntakeLocation[] {
  const r = object(value)
  if (!Array.isArray(r.locations)) throw Error('Invalid locations')
  const rows = r.locations.map(item => {
    const location = object(item)
    if (!uuid(location.location_id) || typeof location.name !== 'string' || !location.name.trim() || typeof location.city !== 'string' || !location.city.trim()) throw Error('Invalid location')
    return location as IntakeLocation
  })
  if (new Set(rows.map(r => r.location_id)).size !== rows.length) throw Error('Duplicate locations')
  return rows
}
export function buildStockBody(context: IntakeContext, values: FormValues, key: string): string {
  if (!context.baseline_custody_eligible || context.expected_movement_id !== null) throw Error('This asset is not eligible for an initial stock confirmation.')
  if (!uuid(key) || !uuid(values.location_id) || values.available_for_issue !== true) throw Error('Choose the observed location and explicitly confirm physical availability.')
  if (typeof values.stock_observed_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(values.stock_observed_at) || !Number.isFinite(Date.parse(values.stock_observed_at))) throw Error('Enter the actual observation time.')
  return JSON.stringify({ idempotency_key: key, asset_id: context.asset_id, expected_movement_id: null,
    observed_at: new Date(values.stock_observed_at).toISOString(), location_id: values.location_id, available_for_issue: true })
}
export function parseStockReceipt(value: unknown, assetId: string, key: string): StockReceipt {
  const r = object(value)
  if (r.asset_id !== assetId || r.idempotency_key !== key || !uuid(r.movement_id) || !uuid(r.audit_event_id) || r.state_code !== 110) throw Error('The stock receipt did not match this attempt.')
  return r as StockReceipt
}
