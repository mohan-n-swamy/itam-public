import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { estateShown, estateWhen } from './estate-read'

export type CatalogOperation = 'sku_retire' | 'sku_version' | 'sku_upgradeability' | 'grade_rule'
export type CatalogSku = {
  sku_code: number; title: string; cells: readonly [string, string, string, string, string]
  facts: { label: string; value: string }[]; raw: Record<string, unknown>
}
export const CATALOG_LABELS: Record<CatalogOperation, string> = {
  sku_retire: 'Retire SKU', sku_version: 'Record SKU version', sku_upgradeability: 'Record upgradeability',
  grade_rule: 'Record grade-to-SKU rule',
}
export const CATALOG_COLUMNS = ['SKU', 'Alias', 'Active', 'Published unit price', 'Effective from'] as const
const nonblank = (v: unknown): v is string => typeof v === 'string' && Boolean(v.trim())
const integer = (v: unknown, min: number, max: number): v is number => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max
const paise = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v)
const fact = (label: string, value: unknown) => {
  if (!(value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')) throw Error('Invalid catalogue fact')
  return { label, value: estateShown(value) }
}
const nullableText = (v: unknown): boolean => v === null || nonblank(v)

export function parseCatalogSku(value: unknown): CatalogSku {
  const r = object(value)
  if (!integer(r.sku_code, 1, 4) || typeof r.active !== 'boolean' || !(r.spec_text === null || typeof r.spec_text === 'string')
    || !nullableText(r.sku_alias) || !(r.unit_price_paise === null || paise(r.unit_price_paise))
    || !(r.effective_from === null || calendarDate(r.effective_from)) || r.published_price !== 'NEEDS_LIVE_WIRE' && !paise(r.published_price)
    || !nonblank(r.authorisation) || typeof r.platform_choice_allowed !== 'boolean') throw Error('Invalid catalogue SKU')
  const title = (r.sku_alias as string | null) || `SKU ${r.sku_code}`
  const price = r.unit_price_paise === null ? 'Price not recorded' : `${r.unit_price_paise} integer paise · INR`
  return {
    sku_code: r.sku_code, title, cells: [String(r.sku_code), title, estateShown(r.active), price, estateShown(r.effective_from)],
    facts: [
      fact('SKU code', r.sku_code), fact('SKU alias', r.sku_alias), fact('Specification', r.spec_text), fact('Active', r.active),
      fact('Platform choice allowed', r.platform_choice_allowed), fact('Published price', r.published_price === 'NEEDS_LIVE_WIRE' ? 'NEEDS_LIVE_WIRE' : price),
      fact('Effective from', r.effective_from), fact('Authorisation', r.authorisation),
    ], raw: r,
  }
}
export function parseCatalogPage(value: unknown, after?: string): { items: CatalogSku[]; nextCursor: string | null; computedAt: string } {
  const p = object(value)
  if (!Array.isArray(p.items) || !(p.next_cursor === null || (typeof p.next_cursor === 'string' && /^[1-4]$/.test(p.next_cursor)))
    || p.next_cursor === after || !instant(p.computed_at)) throw Error('Invalid catalogue page')
  const items = p.items.map(parseCatalogSku)
  if (new Set(items.map(s => s.sku_code)).size !== items.length || p.next_cursor !== null && !items.length) throw Error('Invalid catalogue pagination')
  return { items, nextCursor: p.next_cursor as string | null, computedAt: p.computed_at }
}
export function parseCatalogDetail(value: unknown, expected: number): CatalogSku & { versions: Record<string, unknown>[]; upgradeability: Record<string, unknown>[]; gradeRules: Record<string, unknown>[] } {
  const sku = parseCatalogSku(value); const r = sku.raw
  if (sku.sku_code !== expected || !Array.isArray(r.versions) || !Array.isArray(r.upgradeability) || !Array.isArray(r.grade_rules) || !instant(r.computed_at)) {
    throw Error('Invalid catalogue detail')
  }
  const versions = r.versions.map(value => {
    const v = object(value)
    if (v.sku_code !== expected || !calendarDate(v.effective_from) || !nonblank(v.sku_alias)
      || !(v.unit_price_paise === null || paise(v.unit_price_paise)) || !(v.superseded_on === null || calendarDate(v.superseded_on))) throw Error('Invalid SKU version')
    return v
  })
  const upgradeability = r.upgradeability.map(value => {
    const v = object(value)
    if (v.sku_code !== expected || !calendarDate(v.effective_from) || !(v.superseded_on === null || calendarDate(v.superseded_on))
      || !(v.memory_upgradeable === null || typeof v.memory_upgradeable === 'boolean')
      || !(v.storage_upgradeable === null || typeof v.storage_upgradeable === 'boolean')
      || !(v.max_memory_gb === null || integer(v.max_memory_gb, 1, 32767))
      || !(v.max_storage_gb === null || integer(v.max_storage_gb, 1, 32767))) throw Error('Invalid upgradeability row')
    return v
  })
  const gradeRules = r.grade_rules.map(value => {
    const v = object(value)
    if (!nonblank(v.rule_id) || v.resolved_sku_code !== expected || !nonblank(v.grade_code) || v.role_class !== null
      || !integer(v.resolution_reason_code, 1, 32767) || !calendarDate(v.effective_from)
      || !(v.superseded_on === null || calendarDate(v.superseded_on))) throw Error('Invalid grade rule')
    return v
  })
  return { ...sku, versions, upgradeability, gradeRules }
}
export function catalogForm(op: CatalogOperation, values: FormValues): ContentSection[] {
  if (op === 'sku_retire') return [{ id: 'retire', title: 'Retire SKU', description: 'Retirement is active = false. Codes 1–4 are permanent and are never deleted.', fields: [
    field(values, 'reason', 'Reason', 'text', { required: true }),
  ] }]
  if (op === 'sku_version') return [{ id: 'version', title: 'SKU version', description: 'A new effective-dated alias. Published unit price stays unresolved until a purchase-order or invoice actual arrives. Do not enter a figure.', fields: [
    field(values, 'sku_alias', 'SKU alias', 'text', { required: true }),
    field(values, 'effective_from', 'Effective from', 'date', { required: true }),
  ] }]
  if (op === 'sku_upgradeability') return [{ id: 'upgradeability', title: 'Upgradeability', description: 'Leave a value blank when it was not recorded. This is the ladder rung-2 input.', fields: [
    field(values, 'effective_from', 'Effective from', 'date', { required: true }),
    field(values, 'memory_upgradeable', 'Memory upgradeable', 'select', { options: [{ value: '', label: 'Not recorded' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] }),
    field(values, 'max_memory_gb', 'Maximum memory (GB)'),
    field(values, 'storage_upgradeable', 'Storage upgradeable', 'select', { options: [{ value: '', label: 'Not recorded' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] }),
    field(values, 'max_storage_gb', 'Maximum storage (GB)'),
  ] }]
  return [{ id: 'grade-rule', title: 'Grade-to-SKU rule', description: 'hrms grade strings only. Role class is not recorded until N5 is published. Resolution reason is the integer the source named; no alias is invented.', fields: [
    field(values, 'grade_code', 'hrms grade code', 'text', { required: true }),
    field(values, 'resolution_reason_code', 'Resolution reason code', 'number', { required: true }),
    field(values, 'effective_from', 'Effective from', 'date', { required: true }),
  ] }]
}
const required = (v: FormValues, id: string, label = id.replaceAll('_', ' ')): string => { if (!nonblank(v[id])) throw Error(`Enter ${label}.`); return String(v[id]).trim() }
const optionalBool = (v: FormValues, id: string): boolean | null => {
  const x = String(v[id] ?? '')
  if (x === '') return null; if (x === 'true') return true; if (x === 'false') return false; throw Error(`Choose ${id.replaceAll('_', ' ')}.`)
}
const optionalGb = (v: FormValues, id: string): number | null => {
  const x = String(v[id] ?? '').trim(); if (!x) return null
  if (!/^[1-9][0-9]*$/.test(x) || !integer(Number(x), 1, 32767)) throw Error(`Enter ${id.replaceAll('_', ' ')} as a whole number.`)
  return Number(x)
}
export function catalogBody(op: CatalogOperation, values: FormValues, skuCode: number, key: string): string {
  if (!uuid(key) || !integer(skuCode, 1, 4)) throw Error('Reload the SKU before saving.')
  const body: Record<string, unknown> = { idempotency_key: key }
  if (op === 'sku_retire') body.reason = required(values, 'reason')
  else if (op === 'sku_version') {
    body.sku_alias = required(values, 'sku_alias', 'SKU alias')
    const day = required(values, 'effective_from'); if (!calendarDate(day)) throw Error('Enter a valid effective from date.')
    body.effective_from = day; body.unit_price_paise = null
  } else if (op === 'sku_upgradeability') {
    const day = required(values, 'effective_from'); if (!calendarDate(day)) throw Error('Enter a valid effective from date.')
    Object.assign(body, { effective_from: day, memory_upgradeable: optionalBool(values, 'memory_upgradeable'), max_memory_gb: optionalGb(values, 'max_memory_gb'),
      storage_upgradeable: optionalBool(values, 'storage_upgradeable'), max_storage_gb: optionalGb(values, 'max_storage_gb') })
  } else {
    const day = required(values, 'effective_from'); if (!calendarDate(day)) throw Error('Enter a valid effective from date.')
    const reason = required(values, 'resolution_reason_code', 'resolution reason code')
    if (!/^[1-9][0-9]*$/.test(reason) || !integer(Number(reason), 1, 32767)) throw Error('Enter the published resolution reason code as a whole number.')
    Object.assign(body, { resolved_sku_code: skuCode, grade_code: required(values, 'grade_code', 'hrms grade code'), role_class: null, resolution_reason_code: Number(reason), effective_from: day })
  }
  return JSON.stringify(body)
}
export function catalogPath(op: CatalogOperation, skuCode: number): string {
  if (!integer(skuCode, 1, 4)) throw Error('Reload the SKU.')
  if (op === 'grade_rule') return '/api/catalog/grade-rules'
  return `/api/catalog/skus/${skuCode}/${op === 'sku_retire' ? 'retire' : op === 'sku_version' ? 'versions' : 'upgradeability'}`
}
export function parseCatalogReceipt(value: unknown, op: CatalogOperation, key: string, skuCode: number, body: string): { raw: Record<string, unknown>; facts: { label: string; value: string }[] } {
  const r = object(value); object(JSON.parse(body))
  if (r.idempotency_key !== key || !uuid(r.audit_event_id)) throw Error('The saved receipt did not match this attempt. Retry the same attempt.')
  if (op === 'sku_retire' && (r.sku_code !== skuCode || r.active !== false)) throw Error('Invalid retirement receipt')
  if (op === 'sku_version' && (r.sku_code !== skuCode || r.unit_price_paise !== null || !nonblank(r.sku_alias))) throw Error('Invalid version receipt')
  if (op === 'grade_rule' && (r.resolved_sku_code !== skuCode || r.role_class !== null || !nonblank(r.rule_id))) throw Error('Invalid grade rule receipt')
  const labels: Record<string, string> = { idempotency_key: 'Attempt key', audit_event_id: 'Audit event ID', sku_code: 'SKU code',
    active: 'Active', sku_alias: 'SKU alias', effective_from: 'Effective from', rule_id: 'Rule ID', grade_code: 'Grade code', resolved_sku_code: 'Resolved SKU' }
  return { raw: r, facts: Object.entries(labels).filter(([k]) => Object.hasOwn(r, k)).map(([k, label]) => fact(label, r[k])) }
}
export function catalogFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      CatalogAccessRefused: 'Your current role or people-feed status does not allow this catalogue action.',
      CatalogAuthorisationUnavailable: 'Nobody is named as the hardware SKU authoriser for Proposed to Current (N101).',
      CatalogHardwareWriteUnavailable: 'Hardware catalogue writes are refused. The approved SKU owner role authorises software SKUs, not hardware G. N101 is unnamed.',
      CatalogIdempotencyConflict: 'This attempt key belongs to different data. Reload the SKU before starting another attempt.',
      CatalogGradeNaUnmapped: 'Grade NA does not clear the Mac gate. No default SKU is recorded (R27).',
      CatalogGradeMacGateRefused: 'SKU 2 is only for grades 3A–5B. That mapping is not recorded.',
      CatalogGradeOverlapUnresolved: 'More than one open grade rule already covers this grade. Mapping writes stay refused.',
      CatalogGradeMappingUnavailable: 'Grade-to-SKU mapping writes stay refused until overlap identity and N5/N53 are published.',
      CatalogPriceSourceUnavailable: 'A catalogue price figure is not recorded here. Price stays unresolved until a purchase-order or invoice actual arrives.',
      CatalogRoleClassUnavailable: 'Role-class mapping is not published (N5). Record hrms grade only.',
      CatalogGrantUnavailable: 'The application role cannot update catalogue rows until root grants the supersede/retire columns.',
      CatalogSkuNotFound: 'This SKU code is not one of the four permanent catalogue rows.',
      CatalogEffectiveDateRefused: 'Effective-from must be today or later.',
      CatalogVersionOverlap: 'A catalogue version already covers this date. Reload the SKU.',
      CatalogVersionConflict: 'This effective date already holds a different alias. Reload the SKU.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return error instanceof Error ? error.message : 'The catalogue action failed. Retry the same attempt if its outcome is uncertain.'
}
