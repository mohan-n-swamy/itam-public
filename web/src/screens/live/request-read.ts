// rigor: small — Astra corrective pass, same bounded loan-extension slice.
import { calendarDate, instant, object, uuid } from './workflow-api'
import { parseAssetRecord, type AssetRecord } from './asset-detail-read'

export type RequestAsset = AssetRecord & { register_facts?: Record<string, unknown>; source_links?: Record<string, unknown>[] }
export type RequestContext = { asset_id: string; reason: string; asset_snapshot: RequestAsset }
export function requestContext(record: Pick<RequestRecord, 'events'>): RequestContext | null {
  const events = record.events.filter(event => event.delta.request_context !== undefined)
  if (!events.length) return null
  if (events.length !== 1) throw Error('Conflicting request asset context')
  const context = object(events[0]!.delta.request_context)
  if (context.request_kind === 'software') return null
  if (!uuid(context.asset_id) || typeof context.reason !== 'string' || !context.reason.trim() || context.reason.length > 2000) throw Error('Invalid request asset context')
  return { asset_id: context.asset_id, reason: context.reason, asset_snapshot: parseAssetRecord(context.asset_snapshot, context.asset_id) as RequestAsset }
}
export type SoftwareProductOption = { value: string; label: string }
export function parseSoftwareProducts(value: unknown): SoftwareProductOption[] {
  const payload = object(value)
  if (!Array.isArray(payload.items) || typeof payload.truncated !== 'boolean') throw Error('Invalid software catalogue response')
  const rows = payload.items.map(item => {
    const row = object(item)
    if (typeof row.product_id !== 'string' || !row.product_id.trim() || row.product_id.length > 64 || typeof row.product_name !== 'string' || !row.product_name.trim()) throw Error('Invalid software product')
    return { value: row.product_id, label: row.product_name }
  })
  if (new Set(rows.map(row => row.value)).size !== rows.length) throw Error('Duplicate software product')
  return rows
}
export function softwareRequestContext(record: RequestRecord): { product_id: string; reason: string; product_snapshot: Record<string, unknown> } | null {
  if (!record.request.software_product_id) return null
  const events = record.events.filter(event => event.delta.request_context !== undefined)
  if (events.length !== 1) throw Error('Missing or conflicting software request context')
  const context = object(events[0]!.delta.request_context), snapshot = object(context.product_snapshot)
  if (context.request_kind !== 'software' || context.product_id !== record.request.software_product_id || snapshot.product_id !== context.product_id ||
    typeof context.reason !== 'string' || !context.reason.trim() || context.reason.length > 2000 || typeof snapshot.product_name !== 'string' || !snapshot.product_name.trim()) throw Error('Invalid software request context')
  return { product_id: context.product_id as string, reason: context.reason, product_snapshot: snapshot }
}
export function requestAssetFacts(asset: RequestAsset): { label: string; value: string }[] {
  const shown = (value: unknown) => value === null || value === undefined || value === '' ? 'Not recorded' : typeof value === 'boolean' ? value ? 'Yes' : 'No' : String(value)
  const fields = { asset_tag: 'Asset tag', serial_number: 'Serial number', model: 'Model', cpu: 'CPU', ram: 'Memory', disk: 'Storage', os: 'Operating system',
    purchase_date: 'Purchase date', vendor_or_seller: 'Vendor', invoice_number: 'Invoice', po_reference: 'Purchase order', warranty_until: 'Warranty until', applecare_until: 'AppleCare until', insurance_until: 'Insurance until' } as const
  const facts: { label: string; value: string }[] = Object.entries(fields).map(([key, label]) => ({ label, value: shown(asset[key as keyof typeof fields]) }))
  facts.push({ label: 'Configuration source', value: asset.config_source_code === 20 ? 'Imported workbook · accepted as loaded' : shown(asset.config_source_code) },
    { label: 'Configuration observed at', value: shown(asset.config_captured_at) },
    { label: 'Recorded holder', value: shown(asset.register_facts?.holder) },
    { label: 'Verified physical custody', value: shown(asset.register_facts?.verified_custody) })
  for (const [index, source] of (asset.source_links ?? []).entries()) {
    facts.push({ label: `Source row ${index + 1}`, value: `${shown(source.sheet_tab)} · row ${shown(source.sheet_row_number)} · ${shown(source.file_digest)}` })
    for (const key of ['assigned_to', 'employee_id', 'location_reported', 'status_reported']) {
      if (source[key] !== undefined) facts.push({ label: `Reported ${key.replaceAll('_', ' ')}`, value: shown(source[key]) })
    }
  }
  return facts
}

// Permanent codes and mutable labels from LLD13 and the request state contract.
export const REQUEST_TRIGGERS: Record<number, string> = { 10: 'EOL', 20: 'Died', 30: 'New joiner', 40: 'Role change', 50: 'Outgrown / memory upgrade' }
export const REQUEST_STATES: Record<number, string> = { 205: 'Draft', 210: 'Submitted', 220: 'Awaiting approver', 225: 'Awaiting security', 230: 'Approved need', 240: 'Awaiting finance', 250: 'Executing', 260: 'Issued', 265: 'RAM upgrade completed', 280: 'Rejected', 285: 'Cancelled', 290: 'Expired' }
// Flow 14, its own domain — not a sixth acquisition trigger, per
// docs/LOAN-EXTENSION-DECISION-2026-09-08.md and root-feedback.md.
export const LOAN_EXTENSION_STATES: Record<number, string> = { 1410: 'Requested', 1420: 'Approved', 1430: 'Executed', 1440: 'Rejected' }
// R26: the exact placeholder shown while a beneficiary is unreconciled. Never
// mailto-linked, never duplicated under a second "Company email" label.
export const UNRECONCILED_COMPANY_EMAIL = 'Company email: issued on day one'
export type PortalBeneficiaryRead = {
  provisional_id: string; full_name: string; start_date: string;
  role_text: string | null; level_text: string | null; location_text: string | null;
  hiring_manager_person_id: string; reconciled_person_id: string | null; company_email: string | null;
}
export type RequestRecord = {
  request: { request_id: string; request_ref: string | null; requester_employee_id: string; trigger_code: number | null; software_product_id?: string | null; sku_code: number | null; platform_choice: boolean | null; created_at: string };
  stamp: { request_id: string; request_state_code: number; submitted_at: string | null; last_transition_at: string; terminal_outcome: string | null };
  requester: { person_id: string; name: string; company_email: string; office_city: string | null; date_of_joining: string | null };
  approvers: { person_id: string; company_email: string; leg_rule: string }[];
  allowed_actions: string[];
  events: { event_id: string; request_id: string; event_kind: string; event_at: string; actor_employee_id: string | null; delta: Record<string, unknown> }[];
  pending_reason: string | null;
  beneficiary: PortalBeneficiaryRead | null;
}
const text = (v: unknown): v is string => typeof v === 'string'
const nullableText = (v: unknown): boolean => v === null || text(v)
const nonblank = (v: unknown): v is string => text(v) && v.trim().length > 0
function parseBeneficiary(value: unknown): PortalBeneficiaryRead | null {
  if (value === null || value === undefined) return null
  const b = object(value)
  if (!uuid(b.provisional_id) || !nonblank(b.full_name) || !calendarDate(b.start_date) ||
    !nullableText(b.role_text) || !nullableText(b.level_text) || !nullableText(b.location_text) ||
    !nonblank(b.hiring_manager_person_id) || !(b.reconciled_person_id === null || nonblank(b.reconciled_person_id)) ||
    !(b.company_email === null || nonblank(b.company_email)) || (b.reconciled_person_id === null && b.company_email !== UNRECONCILED_COMPANY_EMAIL))
    throw new Error('Invalid beneficiary response')
  return b as PortalBeneficiaryRead
}
export function parseRequest(value: unknown, expectedId?: string): RequestRecord {
  const r = object(value); const request = object(r.request); const stamp = object(r.stamp); const person = object(r.requester)
  if (!uuid(request.request_id) || (expectedId !== undefined && request.request_id !== expectedId) || stamp.request_id !== request.request_id ||
    !nullableText(request.request_ref) || !nonblank(request.requester_employee_id) || person.person_id !== request.requester_employee_id ||
    !(request.software_product_id == null ? Number.isInteger(request.trigger_code) : nonblank(request.software_product_id) && request.software_product_id.length <= 64 && request.trigger_code === null && request.sku_code === null && request.platform_choice === null) || !Number.isInteger(stamp.request_state_code) ||
    !(request.sku_code === null || Number.isInteger(request.sku_code)) || !(request.platform_choice === null || typeof request.platform_choice === 'boolean') ||
    !instant(request.created_at) || !instant(stamp.last_transition_at) || !(stamp.submitted_at === null || instant(stamp.submitted_at)) ||
    !nullableText(stamp.terminal_outcome) || !text(person.name) || !text(person.company_email) || !nullableText(person.office_city) ||
    !(person.date_of_joining === null || calendarDate(person.date_of_joining)) || !nullableText(r.pending_reason) ||
    !Array.isArray(r.allowed_actions) || !r.allowed_actions.every(a => ['cancel', 'approve', 'reject', 'verify', 'fulfil', 'execute', 'complete_component', 'software_pool_check', 'software_assign'].includes(a)) ||
    !Array.isArray(r.approvers) || !r.approvers.every(a => { const p = object(a); return nonblank(p.person_id) && text(p.company_email) && text(p.leg_rule) }) ||
    !Array.isArray(r.events) || !r.events.every(e => {
      const event = object(e); return text(event.event_id) && /^\d+$/.test(event.event_id) && event.request_id === request.request_id &&
        nonblank(event.event_kind) && instant(event.event_at) && nullableText(event.actor_employee_id) && !!object(event.delta)
    })) throw new Error('Invalid request response')
  const beneficiary = parseBeneficiary(r.beneficiary)
  const context = requestContext(r as unknown as RequestRecord)
  if (request.software_product_id != null) { if (context) throw Error('Software request contains device context'); softwareRequestContext(r as unknown as RequestRecord) }
  else if (r.events.some(e => object(object(e).delta).request_context && object(object(object(e).delta).request_context).request_kind === 'software')) throw Error('Hardware request contains software context')
  return { ...r, beneficiary } as RequestRecord
}
export function parseRequestList(value: unknown): RequestRecord[] {
  const r = object(value)
  if (!Array.isArray(r.requests)) throw new Error('Invalid request list')
  const rows = r.requests.map(item => parseRequest(item))
  if (new Set(rows.map(row => row.request.request_id)).size !== rows.length) throw new Error('Duplicate request response')
  return rows
}
export type SkuOption = { sku_code: number; sku_alias: string }
export function parseSku(value: unknown, code: number): SkuOption {
  const row = object(value)
  if (row.sku_code !== code || !nonblank(row.sku_alias) || row.active !== true) throw new Error('Invalid catalogue response')
  return row as SkuOption
}

// rigor: small — Astra corrective pass, same bounded loan-extension slice.
export type LoanExtensionRecord = {
  extension: { extension_id: string; idempotency_key: string; asset_id: string; requester_employee_id: string;
    current_loan_movement_id: string; current_return_by: string; requested_return_by: string; reason: string;
    minimum_days_policy_version_id: string; created_at: string }
  extension_state_code: number
  last_transition_at: string
  allowed_actions: ('approve' | 'reject' | 'execute')[]
  events: { event_id: string; extension_id: string; event_kind: string; approval_leg: string | null; event_at: string;
    actor_employee_id: string | null; delta: Record<string, unknown> }[]
}
const calendarLike = (v: unknown): v is string => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)
export function parseLoanExtension(value: unknown, expectedId?: string): LoanExtensionRecord {
  const r = object(value); const extension = object(r.extension)
  if (!uuid(extension.extension_id) || (expectedId !== undefined && extension.extension_id !== expectedId) ||
    !nonblank(extension.idempotency_key) || !uuid(extension.asset_id) || !nonblank(extension.requester_employee_id) ||
    !uuid(extension.current_loan_movement_id) || !calendarLike(extension.current_return_by) ||
    !calendarLike(extension.requested_return_by) || !nonblank(extension.reason) ||
    !nonblank(extension.minimum_days_policy_version_id) || !instant(extension.created_at) ||
    !Number.isInteger(r.extension_state_code) || !instant(r.last_transition_at) ||
    !Array.isArray(r.allowed_actions) || !r.allowed_actions.every(a => ['approve', 'reject', 'execute'].includes(a)) ||
    !Array.isArray(r.events) || !r.events.every(e => {
      const event = object(e); return text(event.event_id) && /^\d+$/.test(event.event_id) && event.extension_id === extension.extension_id &&
        nonblank(event.event_kind) && instant(event.event_at) && nullableText(event.actor_employee_id) && !!object(event.delta)
    })) throw new Error('Invalid loan extension response')
  return r as LoanExtensionRecord
}
export function parseLoanExtensionList(value: unknown): LoanExtensionRecord[] {
  const r = object(value)
  if (!Array.isArray(r.extensions)) throw new Error('Invalid loan extension list')
  const rows = r.extensions.map(item => parseLoanExtension(item))
  if (new Set(rows.map(row => row.extension.extension_id)).size !== rows.length) throw new Error('Duplicate loan extension response')
  return rows
}
