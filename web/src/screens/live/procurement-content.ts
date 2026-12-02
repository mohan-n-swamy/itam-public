import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { CAPTURE_FIELDS } from './intake-write'
import { estateShown, estateWhen } from './estate-read'
import type { DocumentMetadata } from './document-content'

export type ProcurementKind = 'vendors' | 'contracts' | 'orders' | 'skus'
export type ProcurementOperation = 'vendor_create' | 'vendor_transition' | 'vendor_amend' | 'contract_create' | 'contract_cancel_inside' | 'contract_cancel_outside' | 'order_create' | 'order_approve' | 'order_cancel' | 'receive'
export type ProcurementRecord = { kind: ProcurementKind; id: string; title: string; cells: readonly [string, string, string, string, string]; facts: { label: string; value: string }[]; raw: Record<string, unknown> }
export type ProcurementPage = { items: ProcurementRecord[]; nextCursor: string | null; computedAt: string }
export type OrderLine = { line_id: string; request_id: string | null; sku_code: number; asset_class_code: number; quantity: number; unit_price_paise: string;
  ownership_mode_code: number; contract_period_id: string | null; return_by: string | null; received_quantity: number; provisional_quantity: number }
export type ProcurementOrder = ProcurementRecord & { lines: OrderLine[]; receipts: Record<string, unknown>[]; receiptsTruncated: boolean; totalPaise: string; approvedBy: string | null }
export type ProcurementUnit = { asset_id: string; line_id: string; unit_number: number; serial_number: string | null; receipt: Record<string, unknown> | null }
type Option = { value: string; label: string }
export type ProcurementOptions = { vendors: ProcurementRecord[]; contracts: ProcurementRecord[]; skus: ProcurementRecord[]; owners: Option[]; locations: Option[]; requests: Option[] }
export const procurementEmptyOptions = (): ProcurementOptions => ({ vendors: [], contracts: [], skus: [], owners: [], locations: [], requests: [] })
export const PROCUREMENT_LABELS: Record<ProcurementOperation, string> = { vendor_create: 'Propose vendor', vendor_transition: 'Change vendor state', vendor_amend: 'Amend vendor details',
  contract_create: 'Record contract period', contract_cancel_inside: 'Cancel inside notice window', contract_cancel_outside: 'Cancel outside notice window',
  order_create: 'Create purchase order', order_approve: 'Approve purchase order', order_cancel: 'Cancel purchase order', receive: 'Receive an ordered asset' }
export const PROCUREMENT_COLUMNS: Record<ProcurementKind, readonly [string, string, string, string, string]> = {
  vendors: ['Vendor', 'Category', 'State', 'Owner', 'Recorded at'], contracts: ['Contract', 'Vendor ID', 'Period', 'Value', 'Owner'],
  orders: ['Purchase order', 'Vendor ID', 'State', 'Ordered on', 'Location ID'], skus: ['SKU', 'Specification', 'Active', 'Published unit price', 'Effective from'],
}
export const procurementCode = (v: unknown, alias?: unknown): string => `${String(v).padStart(4, '0')}${typeof alias === 'string' ? ` · ${alias}` : ''}`
const nonblank = (v: unknown): v is string => typeof v === 'string' && Boolean(v.trim())
const nullableText = (v: unknown): boolean => v === null || nonblank(v)
const paise = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v) && BigInt(v) <= 9223372036854775807n
const integer = (v: unknown, minimum: number, maximum: number): v is number => Number.isSafeInteger(v) && Number(v) >= minimum && Number(v) <= maximum
const fact = (label: string, value: unknown) => {
  if (!(value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')) throw Error('Invalid procurement fact')
  return { label, value: estateShown(value) }
}
const amount = (value: unknown, currency: unknown) => value === null ? 'Price not recorded' : `${String(value)} integer paise · ${String(currency)}`

export function parseProcurementRecord(value: unknown, kind: ProcurementKind): ProcurementRecord {
  const r = object(value); let id: string; let title: string; let cells: ProcurementRecord['cells']; let facts: ProcurementRecord['facts']
  if (kind === 'skus') {
    if (!integer(r.sku_code, 1, 4) || typeof r.active !== 'boolean' || !(r.spec_text === null || typeof r.spec_text === 'string') || !nullableText(r.sku_alias) ||
      !(r.unit_price_paise === null || paise(r.unit_price_paise)) || !(r.effective_from === null || calendarDate(r.effective_from))) throw Error('Invalid catalogue record')
    id = String(r.sku_code); title = r.sku_alias as string | null || `SKU ${id}`
    cells = [title, estateShown(r.spec_text), estateShown(r.active), amount(r.unit_price_paise, 'INR'), estateShown(r.effective_from)]
    facts = [fact('SKU code', id), fact('SKU alias', r.sku_alias), fact('Specification', r.spec_text), fact('Active', r.active), fact('Published price', cells[3]), fact('Effective from', r.effective_from)]
  } else {
    if (!nonblank(r.actor_person_id) || !instant(r.recorded_at) || !uuid(r.vendor_id)) throw Error('Invalid procurement provenance')
    if (kind === 'vendors') {
      if (!uuid(r.event_id) || !(r.previous_event_id === null || uuid(r.previous_event_id)) || ![1010, 1020, 1030, 1040].includes(Number(r.state_code)) || !nonblank(r.state_alias) ||
        !['legal_name', 'category', 'contact', 'escalation_contact', 'payment_terms', 'service_terms', 'owner_person_id', 'reason'].every(k => nonblank(r[k])) || !nullableText(r.trading_name) || typeof r.warranty_counterparty !== 'boolean') throw Error('Invalid vendor record')
      id = r.vendor_id; title = r.legal_name as string
      cells = [title, String(r.category), procurementCode(r.state_code, r.state_alias), String(r.owner_person_id), estateWhen(r.recorded_at)]
      facts = [fact('Vendor ID', id), fact('Current event', r.event_id), fact('State', cells[2]), fact('Legal name', r.legal_name), fact('Trading name', r.trading_name),
        fact('Category', r.category), fact('Contact', r.contact), fact('Escalation contact', r.escalation_contact), fact('Payment terms', r.payment_terms), fact('Service terms', r.service_terms),
        fact('Warranty counterparty', r.warranty_counterparty), fact('Owner person ID', r.owner_person_id), fact('Recorded reason', r.reason)]
    } else {
      if (!nonblank(r.reference) || !uuid(r.document_id) || !uuid(r.vendor_event_id) || r.currency !== 'INR') throw Error('Invalid procurement document or currency')
      if (kind === 'contracts') {
        if (!uuid(r.period_id) || !uuid(r.contract_id) || !(r.previous_period_id === null || uuid(r.previous_period_id)) || !calendarDate(r.starts_on) || !calendarDate(r.ends_on) || r.ends_on < r.starts_on ||
          !nonblank(r.contract_type) || !nonblank(r.conditions) || !nonblank(r.owner_person_id) || !paise(r.value_paise) || !integer(r.notice_days, 0, 3650) || typeof r.auto_renew !== 'boolean' ||
          ![1110, 1120, 1130, 1140, 1150].includes(Number(r.state_code)) || !nonblank(r.state_alias)) throw Error('Invalid contract period')
        id = r.period_id; title = r.reference
        cells = [title, r.vendor_id, `${r.starts_on} – ${r.ends_on}`, amount(r.value_paise, r.currency), r.owner_person_id]
        facts = [fact('Contract ID', r.contract_id), fact('Period ID', id), fact('Previous period ID', r.previous_period_id), fact('Reference', title), fact('Contract type', r.contract_type), fact('Vendor ID', r.vendor_id),
          fact('Starts on', r.starts_on), fact('Ends on', r.ends_on), fact('Notice days', r.notice_days), fact('Value', cells[3]), fact('Auto-renew recorded', r.auto_renew), fact('Owner person ID', r.owner_person_id),
          fact('Document ID', r.document_id), fact('Conditions', r.conditions), fact('Current state', procurementCode(r.state_code, r.state_alias))]
        if (r.cancellation !== null) {
          const cancellation = object(r.cancellation)
          if (cancellation.period_id !== id || !calendarDate(cancellation.cancelled_on) || ![10, 20].includes(Number(cancellation.notice_action_code)) || !uuid(cancellation.evidence_document_id) ||
            !nonblank(cancellation.reason) || !nonblank(cancellation.actor_person_id) || !instant(cancellation.recorded_at) || r.state_code !== 1150) throw Error('Invalid contract cancellation')
          facts.push(...Object.entries(cancellation).map(([key, value]) => fact(`Cancellation ${key.replaceAll('_', ' ')}`, value)))
        } else if (r.state_code === 1150) throw Error('Missing contract cancellation')
      } else {
        if (!uuid(r.order_id) || !uuid(r.location_id) || !calendarDate(r.ordered_on) || !nonblank(r.demand_reason) || ![910, 920, 930, 940].includes(Number(r.state_code)) || !nonblank(r.state_alias)) throw Error('Invalid purchase order')
        id = r.order_id; title = r.reference
        cells = [title, r.vendor_id, procurementCode(r.state_code, r.state_alias), r.ordered_on, r.location_id]
        facts = [fact('Order ID', id), fact('Reference', title), fact('Vendor ID', r.vendor_id), fact('Document ID', r.document_id), fact('Demand reason', r.demand_reason), fact('Ordered on', r.ordered_on),
          fact('Currency', r.currency), fact('Receiving location ID', r.location_id), fact('Current state', cells[2])]
      }
    }
    facts.push(fact('Recorded by person ID', r.actor_person_id), fact('Recorded at', estateWhen(r.recorded_at)))
  }
  return { kind, id, title, cells, facts, raw: r }
}
export function parseVendorDetail(value: unknown, expectedId: string): ProcurementRecord & {
  history: Record<string, unknown>[]; spend: Record<string, unknown>; orders: Record<string, unknown>[]
} {
  const record = parseProcurementRecord(value, 'vendors'); const r = record.raw
  if (record.id !== expectedId || !Array.isArray(r.history) || !r.history.length || r.history.some(row => object(row).vendor_id !== undefined && object(row).event_id === undefined)
    || !instant(r.computed_at)) throw Error('Invalid vendor detail')
  const history = r.history.map(value => {
    const e = object(value)
    if (!uuid(e.event_id) || !(e.previous_event_id === null || uuid(e.previous_event_id)) || ![1010, 1020, 1030, 1040].includes(Number(e.state_code))
      || !nonblank(e.reason) || !nonblank(e.actor_person_id) || !instant(e.recorded_at)) throw Error('Invalid vendor history event')
    return e
  })
  const spend = object(r.spend)
  if (spend.currency !== 'INR' || !integer(spend.open_order_count, 0, 1000000) || !integer(spend.cancelled_order_count, 0, 1000000)
    || !paise(spend.committed_paise) || !paise(spend.received_paise) || spend.finance_actuals !== null || !nonblank(spend.finance_actuals_reason)
    || !Array.isArray(r.orders) || typeof r.orders_truncated !== 'boolean') throw Error('Invalid vendor spend')
  const orders = r.orders.map(value => {
    const o = object(value)
    if (!uuid(o.order_id) || !nonblank(o.reference) || !calendarDate(o.ordered_on) || !paise(o.total_paise)
      || typeof o.cancelled !== 'boolean' || ![910, 920, 930, 940].includes(Number(o.state_code))) throw Error('Invalid vendor order link')
    return o
  })
  if (r.orders_truncated !== (orders.length === 100) && r.orders_truncated !== false) throw Error('Invalid vendor order page')
  return { ...record, history, spend, orders, facts: [
    ...record.facts, fact('Open purchase orders', spend.open_order_count), fact('Cancelled purchase orders', spend.cancelled_order_count),
    fact('Quoted committed paise', `${spend.committed_paise} integer paise · INR`), fact('Quoted received paise', `${spend.received_paise} integer paise · INR`),
    fact('Finance actuals', spend.finance_actuals_reason),
    ...history.map((e, i) => fact(`History ${i + 1}`, `${procurementCode(e.state_code, e.state_alias)} · ${e.reason} · ${e.actor_person_id}`)),
    ...orders.map((o, i) => fact(`Linked order ${i + 1}`, `${o.reference} · ${procurementCode(o.state_code)} · ${o.total_paise} integer paise`)),
  ] }
}
export function parseContractDetail(value: unknown, expectedId: string): ProcurementRecord & {
  assets: { items: Record<string, unknown>[]; truncated: boolean }
  services: { items: Record<string, unknown>[]; truncated: boolean }
  seats: { items: unknown[]; unavailable: boolean; reason: string }
} {
  const record = parseProcurementRecord(value, 'contracts'); const r = record.raw
  if (record.id !== expectedId || !instant(r.computed_at)) throw Error('Invalid contract detail')
  const assets = object(r.assets); const services = object(r.services); const seats = object(r.seats)
  if (!Array.isArray(assets.items) || typeof assets.truncated !== 'boolean' || !Array.isArray(services.items) || typeof services.truncated !== 'boolean'
    || !Array.isArray(seats.items) || seats.unavailable !== true || !nonblank(seats.reason) || seats.items.length !== 0) throw Error('Invalid contract linkages')
  const assetItems = assets.items.map(value => {
    const a = object(value)
    if (!uuid(a.asset_id) || !uuid(a.line_id) || !uuid(a.order_id) || !nullableText(a.serial_number)
      || typeof a.received !== 'boolean' || typeof a.cancelled_order !== 'boolean') throw Error('Invalid contract asset link')
    return a
  })
  const serviceItems = services.items.map(value => {
    const s = object(value)
    if (!uuid(s.connection_id) || !nonblank(s.provider_identifier) || !nonblank(s.plan_name) || !paise(s.monthly_cost_paise)
      || s.currency !== 'INR' || !calendarDate(s.renewal_date)) throw Error('Invalid contract service link')
    return s
  })
  return { ...record, assets: { items: assetItems, truncated: assets.truncated as boolean },
    services: { items: serviceItems, truncated: services.truncated as boolean },
    seats: { items: [], unavailable: true, reason: seats.reason as string },
    facts: [
      ...record.facts,
      ...assetItems.map((a, i) => fact(`Linked asset ${i + 1}`, `${a.asset_id} · serial ${a.serial_number ?? 'not recorded'} · ${a.received ? 'received' : 'provisional'}${a.cancelled_order ? ' · cancelled order' : ''}`)),
      fact('Linked assets truncated', assets.truncated),
      ...serviceItems.map((s, i) => fact(`Linked service ${i + 1}`, `${s.plan_name} · ${s.provider_identifier} · ${s.monthly_cost_paise} integer paise / month`)),
      fact('Seat linkage', seats.reason),
    ] }
}
export function parseProcurementPage(value: unknown, kind: ProcurementKind, after?: string): ProcurementPage {
  const p = object(value)
  const validCursor = p.next_cursor === null || (kind === 'skus' ? typeof p.next_cursor === 'string' && /^[1-4]$/.test(p.next_cursor) : uuid(p.next_cursor))
  if (!Array.isArray(p.items) || !validCursor ||
    p.next_cursor === after || !instant(p.computed_at)) throw Error('Invalid procurement page')
  const items = p.items.map(value => parseProcurementRecord(value, kind))
  if (new Set(items.map(r => r.id)).size !== items.length || p.next_cursor !== null && !items.length) throw Error('Invalid procurement pagination')
  return { items, nextCursor: p.next_cursor as string | null, computedAt: p.computed_at }
}
export function parseOwners(value: unknown, after?: string): { items: Option[]; nextCursor: string | null } {
  const p = object(value)
  if (!Array.isArray(p.items) || !(p.next_cursor === null || nonblank(p.next_cursor)) || p.next_cursor === after || !instant(p.computed_at)) throw Error('Invalid owner options')
  const items = p.items.map(value => { const r = object(value)
    if (!nonblank(r.person_id) || !(r.first_name === null || typeof r.first_name === 'string') || !(r.last_name === null || typeof r.last_name === 'string')) throw Error('Invalid owner option')
    return { value: r.person_id, label: `${[r.first_name, r.last_name].filter(Boolean).join(' ') || r.person_id} · ${r.person_id}` } })
  if (new Set(items.map(r => r.value)).size !== items.length || p.next_cursor !== null && !items.length) throw Error('Invalid owner pagination')
  return { items, nextCursor: p.next_cursor as string | null }
}
export function parseProcurementOrder(value: unknown, expectedId: string): ProcurementOrder {
  const record = parseProcurementRecord(value, 'orders'); const r = record.raw
  if (record.id !== expectedId || !Array.isArray(r.lines) || !r.lines.length || !Array.isArray(r.receipts) || !paise(r.total_paise) || !nullableText(r.approved_by) ||
    !(r.approved_at === null || instant(r.approved_at)) || (r.approved_by === null) !== (r.approved_at === null)) throw Error('Invalid order detail')
  const lines = r.lines.map(value => { const l = object(value)
    if (!uuid(l.line_id) || l.order_id !== expectedId || !(l.request_id === null || uuid(l.request_id)) || !integer(l.sku_code, 1, 4) || ![10, 30, 40, 50].includes(Number(l.asset_class_code)) ||
      !integer(l.quantity, 1, 10000) || !paise(l.unit_price_paise) || l.unit_price_paise === '0' || !integer(l.received_quantity, 0, l.quantity) || ![10, 20, 30].includes(Number(l.ownership_mode_code)) ||
      !(l.contract_period_id === null || uuid(l.contract_period_id)) || !(l.return_by === null || calendarDate(l.return_by)) || (l.ownership_mode_code === 10 ? l.return_by !== null : l.contract_period_id === null || l.return_by === null)) throw Error('Invalid order line')
    if (!integer(l.provisional_quantity, 0, l.quantity) || l.provisional_quantity !== (r.approved_by === null ? 0 : l.quantity)) throw Error('Provisional quantities did not match')
    return l as OrderLine })
  const receipts = r.receipts.map(value => { const receipt = object(value)
    if (!uuid(receipt.receipt_id) || receipt.order_id !== expectedId || !lines.some(l => l.line_id === receipt.line_id) || !uuid(receipt.asset_id) || !uuid(receipt.confirmation_key) ||
      !uuid(receipt.document_id) || receipt.location_id !== r.location_id || !nonblank(receipt.actor_person_id) || !instant(receipt.observed_at) || !instant(receipt.recorded_at)) throw Error('Invalid procurement receipt record')
    return receipt })
  const received = lines.reduce((n, l) => n + l.received_quantity, 0)
  if (typeof r.receipts_truncated !== 'boolean' || r.receipts_truncated !== (received > receipts.length) || receipts.length !== Math.min(received, 100) ||
    r.unit_page_url !== `/api/procurement/orders/${expectedId}/units` ||
    new Set(lines.map(l => l.line_id)).size !== lines.length || new Set(receipts.map(x => x.receipt_id)).size !== receipts.length ||
    lines.some(l => receipts.filter(x => x.line_id === l.line_id).length > l.received_quantity) ||
    lines.reduce((n, l) => n + BigInt(l.quantity) * BigInt(l.unit_price_paise), 0n).toString() !== r.total_paise) throw Error('Order quantities or total did not match')
  if (r.cancellation !== null) {
    const cancellation = object(r.cancellation)
    if (cancellation.order_id !== expectedId || !nonblank(cancellation.actor_person_id) || !uuid(cancellation.evidence_document_id) || !nonblank(cancellation.reason) ||
      !instant(cancellation.recorded_at) || r.state_code !== 940 || received) throw Error('Invalid cancellation record')
  } else if (r.state_code === 940) throw Error('Missing cancellation evidence')
  return { ...record, lines, receipts, receiptsTruncated: r.receipts_truncated as boolean, totalPaise: r.total_paise, approvedBy: r.approved_by as string | null }
}
export function parseProcurementUnits(value: unknown, order: ProcurementOrder, after?: string): { items: ProcurementUnit[]; nextCursor: string | null; computedAt: string } {
  const p = object(value)
  if (!Array.isArray(p.items) || !(p.next_cursor === null || uuid(p.next_cursor)) || p.next_cursor === after || !instant(p.computed_at)) throw Error('Invalid provisional asset page')
  const items = p.items.map(value => { const u = object(value); const line = order.lines.find(l => l.line_id === u.line_id)
    if (!line || !uuid(u.asset_id) || !integer(u.unit_number, 1, line.quantity) || !nullableText(u.serial_number)) throw Error('Invalid provisional asset')
    if (u.receipt !== null) { const r = object(u.receipt)
      if (!uuid(r.receipt_id) || r.order_id !== order.id || r.asset_id !== u.asset_id || r.line_id !== u.line_id || u.serial_number === null || !uuid(r.confirmation_key) ||
        !uuid(r.document_id) || r.location_id !== order.raw.location_id || !nonblank(r.actor_person_id) || !instant(r.observed_at) || !instant(r.recorded_at)) throw Error('Invalid unit receipt')
    }
    return u as ProcurementUnit })
  if (new Set(items.map(u => u.asset_id)).size !== items.length || p.next_cursor !== null && !items.length) throw Error('Invalid unit pagination')
  return { items, nextCursor: p.next_cursor as string | null, computedAt: p.computed_at }
}

const choose = (items: Option[], label: string) => [{ value: '', label }, ...items]
const vendorOptions = (o: ProcurementOptions) => choose(o.vendors.filter(r => r.raw.state_code === 1020).map(r => ({ value: r.id, label: r.title })), 'Choose active vendor')
const required = (v: FormValues, id: string, label = id.replaceAll('_', ' ')): string => { if (!nonblank(v[id])) throw Error(`Enter ${label}.`); return String(v[id]).trim() }
const optional = (v: FormValues, id: string): string | null => typeof v[id] === 'string' && v[id].trim() ? v[id].trim() : null
function selection(v: FormValues, id: string, items: Option[], label: string): string {
  const value = required(v, id, label); if (!items.some(item => item.value === value)) throw Error(`Choose ${label} from the current options.`); return value
}
const whole = (v: FormValues, id: string, min: number, max: number) => { const x = required(v, id); if (!/^(0|[1-9][0-9]*)$/.test(x) || !integer(Number(x), min, max)) throw Error(`Enter a whole ${id.replaceAll('_', ' ')} between ${min} and ${max}.`); return Number(x) }
const day = (v: FormValues, id: string) => { const x = required(v, id); if (!calendarDate(x)) throw Error(`Enter a valid ${id.replaceAll('_', ' ')}.`); return x }
const money = (v: FormValues, id: string, zero = false) => { const x = required(v, id); if (!paise(x) || !zero && x === '0') throw Error('Enter the exact amount as integer paise.'); return x }

export function procurementForm(op: ProcurementOperation, values: FormValues, options: ProcurementOptions, record: ProcurementRecord | null, order: ProcurementOrder | null, lineCount: number): ContentSection[] {
  if (op === 'vendor_create' || op === 'vendor_amend') return [{ id: 'vendor', title: op === 'vendor_create' ? 'Vendor proposal' : 'Vendor amendment', description: 'Record the actual counterparty details. An amendment preserves its legal identity and state.', fields: [
    ...(op === 'vendor_create' ? [field(values, 'legal_name', 'Legal name', 'text', { required: true }), field(values, 'trading_name', 'Trading name')] : []),
    ...['category', 'contact', 'escalation_contact', 'payment_terms', 'service_terms'].map(id => field(values, id, ({ category: 'Category', contact: 'Contact', escalation_contact: 'Escalation contact', payment_terms: 'Payment terms', service_terms: 'Service terms' } as Record<string, string>)[id]!, 'text', { required: true })),
    field(values, 'warranty_counterparty', 'Vendor is the warranty counterparty', 'checkbox'), field(values, 'owner_person_id', 'Owner', 'select', { required: true, options: choose(options.owners, 'Choose active owner') }),
    field(values, 'reason', 'Reason', 'text', { required: true }),
  ] }]
  if (op === 'vendor_transition') return [{ id: 'vendor-state', title: 'Vendor state', description: 'This action uses the current vendor event as its version token.', fields: [
    field(values, 'state_code', 'New state', 'select', { required: true, options: [{ value: '', label: 'Choose state' }, ...[{ value: '1020', label: 'Active' }, { value: '1030', label: 'Inactive' }, { value: '1040', label: 'Suspended' }].filter(x => Number(x.value) !== record?.raw.state_code && (record?.raw.state_code !== 1010 || x.value === '1020'))] }), field(values, 'reason', 'Reason', 'text', { required: true }),
  ] }]
  if (op === 'contract_create') return [{ id: 'contract', title: record ? 'Renewal period' : 'Contract period', description: 'Record the signed period and conditions. Money is integer paise in INR.', fields: [
    field(values, 'vendor_id', 'Vendor', 'select', { required: true, readOnly: record !== null, options: vendorOptions(options) }), field(values, 'reference', 'Contract reference', 'text', { required: true }),
    field(values, 'contract_type', 'Contract type', 'text', { required: true }), field(values, 'starts_on', 'Starts on', 'date', { required: true }), field(values, 'ends_on', 'Ends on', 'date', { required: true }),
    field(values, 'notice_days', 'Notice days', 'number', { required: true }), field(values, 'value_paise', 'Value (integer paise)', 'text', { required: true }),
    field(values, 'auto_renew', 'Contract records auto-renewal', 'checkbox'), field(values, 'owner_person_id', 'Owner', 'select', { required: true, options: choose(options.owners, 'Choose active owner') }),
    field(values, 'conditions', 'Conditions', 'text', { required: true }),
  ] }]
  if (op === 'order_approve') return [{ id: 'approve-order', title: 'Finance approval', description: 'Review every line, the quoted total and the receiving location before attaching the actual approval file.', fields: [] }]
  if (op === 'contract_cancel_inside' || op === 'contract_cancel_outside') return [{ id: 'contract-cancellation', title: PROCUREMENT_LABELS[op], description: 'Record the actual cancellation date and approval. Asset ownership and return obligations remain recorded.', fields: [
    field(values, 'cancelled_on', 'Cancellation date', 'date', { required: true }), field(values, 'reason', 'Cancellation reason', 'text', { required: true }),
  ] }]
  if (op === 'order_cancel') return [{ id: 'cancel-order', title: 'Finance cancellation', description: 'Cancellation requires evidence and an order with no physical receipts. The recorded history remains available.', fields: [
    field(values, 'reason', 'Cancellation reason', 'text', { required: true }),
  ] }]
  if (op === 'receive') return [{ id: 'arrival', title: 'Physical receipt', description: 'Record one asset that is physically present at the order’s receiving location. Observation fields start blank.', fields: [
    field(values, 'line_id', 'Order line', 'select', { required: true, options: choose((order?.lines ?? []).filter(l => l.received_quantity < l.quantity).map(l => ({ value: l.line_id, label: `SKU ${l.sku_code} · ${l.received_quantity}/${l.quantity} received · ${l.line_id}` })), 'Choose outstanding line') }),
    field(values, 'serial_number', 'Observed serial number', 'text', { required: true }), field(values, 'captured_on', 'Capture date', 'date', { required: true }), field(values, 'observed_at', 'Observed at', 'datetime-local', { required: true }),
    field(values, 'physically_present', 'I physically observed this asset at the receiving location', 'checkbox', { required: true }),
  ] }, { id: 'arrival-config', title: 'Observed configuration', description: 'Leave any value that was not observed blank.', fields: [
    ...CAPTURE_FIELDS.map(id => field(values, id, ({ cpu: 'CPU', ram: 'RAM', disk: 'Disk', os: 'Operating system', model: 'Model', os_name: 'OS name', os_version: 'OS version', cpu_family: 'CPU family' })[id])),
    field(values, 'is_intel_mac', 'Intel Mac', 'select', { options: [{ value: '', label: 'Not observed' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] }),
  ] }]
  const sections: ContentSection[] = [{ id: 'purchase-order', title: 'Purchase order', description: 'Use the actual vendor quote or PO. Order prices do not change catalogue prices. Currency is INR.', fields: [
    field(values, 'reference', 'PO reference', 'text', { required: true }), field(values, 'vendor_id', 'Vendor', 'select', { required: true, options: vendorOptions(options) }),
    field(values, 'demand_reason', 'Demand reason', 'text', { required: true }), field(values, 'location_id', 'Receiving location', 'select', { required: true, options: choose(options.locations, 'Choose receiving location') }), field(values, 'ordered_on', 'Ordered on', 'date', { required: true }),
  ] }]
  for (let i = 0; i < lineCount; i++) { const prefix = `line_${i}_`; const rented = ['20', '30'].includes(String(values[prefix + 'ownership_mode_code']))
    sections.push({ id: `order-line-${i}`, title: `Order line ${i + 1}`, description: 'Request-linked quantities must be one. Rented and leased assets require the matching contract period and return date.', fields: [
      field(values, prefix + 'request_id', 'Approved request (optional)', 'select', { options: choose(options.requests, 'No request link') }),
      field(values, prefix + 'sku_code', 'SKU', 'select', { required: true, options: choose(options.skus.filter(r => r.raw.active === true).map(r => ({ value: r.id, label: r.title })), 'Choose current SKU') }),
      field(values, prefix + 'asset_class_code', 'Asset class', 'select', { required: true, options: [{ value: '', label: 'Choose class' }, { value: '10', label: 'Laptop' }, { value: '30', label: 'Desktop' }, { value: '40', label: 'Tablet' }, { value: '50', label: 'Printer' }] }),
      field(values, prefix + 'quantity', 'Quantity', 'number', { required: true }), field(values, prefix + 'unit_price_paise', 'Quoted unit price (integer paise)', 'text', { required: true }),
      field(values, prefix + 'ownership_mode_code', 'Ownership mode', 'select', { required: true, options: [{ value: '', label: 'Choose ownership mode' }, { value: '10', label: 'Owned' }, { value: '20', label: 'Rented' }, { value: '30', label: 'Leased' }] }),
      field(values, prefix + 'contract_period_id', 'Contract period', 'select', { required: rented, options: choose(options.contracts.filter(r => r.raw.vendor_id === values.vendor_id).map(r => ({ value: r.id, label: `${r.title} · ${r.raw.starts_on} – ${r.raw.ends_on}` })), 'No contract period') }),
      ...(rented ? [field(values, prefix + 'return_by', 'Contractual return by', 'date', { required: true })] : []),
    ] }) }
  return sections
}

export function procurementBody(op: ProcurementOperation, values: FormValues, options: ProcurementOptions, record: ProcurementRecord | null, order: ProcurementOrder | null, lineCount: number, document: DocumentMetadata | null, key: string): string {
  if (!uuid(key)) throw Error('Invalid attempt key')
  const body: Record<string, unknown> = { idempotency_key: key }
  const doc = (types: readonly number[], entityType: number, entityId: string) => {
    if (!document?.blob || !types.includes(document.document_type_code) || !document.tags.some(t => t.entity_type_code === entityType && t.entity_id === entityId)) throw Error('Choose the actual typed document linked to this record.'); return document.document_id
  }
  if (op === 'vendor_create' || op === 'vendor_amend') {
    if (op === 'vendor_create') Object.assign(body, { legal_name: required(values, 'legal_name'), trading_name: optional(values, 'trading_name') })
    else { if (record?.kind !== 'vendors' || !uuid(record.raw.event_id)) throw Error('Reload the vendor before amending it.'); body.expected_event_id = record.raw.event_id }
    for (const id of ['category', 'contact', 'escalation_contact', 'payment_terms', 'service_terms', 'reason']) body[id] = required(values, id)
    body.warranty_counterparty = values.warranty_counterparty === true; body.owner_person_id = selection(values, 'owner_person_id', options.owners, 'an active owner')
  } else if (op === 'vendor_transition') {
    if (record?.kind !== 'vendors' || !uuid(record.raw.event_id)) throw Error('Reload the current vendor state.')
    const state = whole(values, 'state_code', 1020, 1040)
    if (![1020, 1030, 1040].includes(state) || state === record.raw.state_code || record.raw.state_code === 1010 && state !== 1020) throw Error('Choose an available vendor state.')
    Object.assign(body, { expected_event_id: record.raw.event_id, state_code: state, reason: required(values, 'reason') })
  } else if (op === 'contract_create') {
    const vendor = selection(values, 'vendor_id', vendorOptions(options).slice(1), 'an active vendor')
    if (record && (record.kind !== 'contracts' || record.raw.vendor_id !== vendor)) throw Error('Renewal must retain its original contract and vendor.')
    Object.assign(body, { contract_id: record?.raw.contract_id ?? null, previous_period_id: record?.id ?? null, vendor_id: vendor, reference: required(values, 'reference'), contract_type: required(values, 'contract_type'),
      starts_on: day(values, 'starts_on'), ends_on: day(values, 'ends_on'), notice_days: whole(values, 'notice_days', 0, 3650), value_paise: money(values, 'value_paise', true), currency: 'INR',
      auto_renew: values.auto_renew === true, owner_person_id: selection(values, 'owner_person_id', options.owners, 'an active owner'), document_id: doc([50], 40, vendor), conditions: required(values, 'conditions') })
    if (String(body.ends_on) < String(body.starts_on) || record && String(body.starts_on) <= String(record.raw.ends_on)) throw Error('Record a valid period after the previous contract period.')
  } else if (op === 'contract_cancel_inside' || op === 'contract_cancel_outside') {
    if (record?.kind !== 'contracts' || !uuid(record.raw.contract_id)) throw Error('Reload the current contract period.')
    Object.assign(body, { cancelled_on: day(values, 'cancelled_on'), reason: required(values, 'reason'), evidence_document_id: doc([40], 50, record.raw.contract_id) })
  } else if (op === 'order_create') {
    const vendor = selection(values, 'vendor_id', vendorOptions(options).slice(1), 'an active vendor')
    const lines = Array.from({ length: lineCount }, (_, i) => { const p = `line_${i}_`; const own = whole(values, p + 'ownership_mode_code', 10, 30)
      const request = optional(values, p + 'request_id'); const contract = optional(values, p + 'contract_period_id'); const klass = whole(values, p + 'asset_class_code', 10, 50)
      if (![10, 20, 30].includes(own) || ![10, 30, 40, 50].includes(klass)) throw Error('Choose the asset class and ownership mode.')
      if (request !== null && !options.requests.some(o => o.value === request) || contract !== null && !options.contracts.some(c => c.id === contract && c.raw.vendor_id === vendor)) throw Error('Choose a current request and matching contract period.')
      const line = { request_id: request, sku_code: Number(selection(values, p + 'sku_code', options.skus.filter(r => r.raw.active === true).map(r => ({ value: r.id, label: r.title })), 'a current SKU')),
        asset_class_code: klass, quantity: whole(values, p + 'quantity', 1, 10000), unit_price_paise: money(values, p + 'unit_price_paise'), ownership_mode_code: own,
        contract_period_id: contract, return_by: own === 10 ? null : day(values, p + 'return_by') }
      if (request !== null && line.quantity !== 1 || own !== 10 && contract === null) throw Error('Use quantity one for a request, and a contract period for rented or leased assets.')
      return line })
    if (!lineCount || lineCount > 100 || new Set(lines.flatMap(l => l.request_id ? [l.request_id] : [])).size !== lines.filter(l => l.request_id).length ||
      lines.reduce((n, l) => n + BigInt(l.quantity) * BigInt(l.unit_price_paise), 0n) > 9223372036854775807n) throw Error('Check repeated request links and the order total.')
    Object.assign(body, { reference: required(values, 'reference'), vendor_id: vendor, document_id: doc([20, 30], 40, vendor), demand_reason: required(values, 'demand_reason'),
      location_id: selection(values, 'location_id', options.locations, 'the receiving location'), ordered_on: day(values, 'ordered_on'), currency: 'INR', lines })
  } else {
    if (!order) throw Error('Reload the current order.')
    if (op === 'order_approve' || op === 'order_cancel') {
      body.evidence_document_id = doc([40], 60, order.id)
      if (op === 'order_cancel') body.reason = required(values, 'reason')
    }
    else {
      const line = selection(values, 'line_id', order.lines.filter(l => l.received_quantity < l.quantity).map(l => ({ value: l.line_id, label: l.line_id })), 'an outstanding order line')
      if (values.physically_present !== true) throw Error('Explicitly confirm that this asset is physically present at the receiving location.')
      const observed = required(values, 'observed_at'); if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(observed) || !Number.isFinite(Date.parse(observed))) throw Error('Enter the actual observation time.')
      const intel = String(values.is_intel_mac ?? ''); if (!['', 'true', 'false'].includes(intel)) throw Error('Choose the Intel Mac observation.')
      Object.assign(body, { line_id: line, serial_number: required(values, 'serial_number'), captured_on: day(values, 'captured_on'), observed_at: new Date(observed).toISOString(),
        confirmed_fields: { ...Object.fromEntries(CAPTURE_FIELDS.map(k => [k, optional(values, k)])), is_intel_mac: intel === '' ? null : intel === 'true' },
        document_id: doc([10, 60], 60, order.id), location_id: order.raw.location_id, physically_present: true })
    }
  }
  return JSON.stringify(body)
}
export function procurementPath(op: ProcurementOperation, recordId: string | null): string {
  if (op === 'vendor_create') return '/api/procurement/vendors'
  if (op === 'contract_create') return '/api/procurement/contracts'
  if (op === 'order_create') return '/api/procurement/orders'
  if (!uuid(recordId)) throw Error('Reload the selected record.')
  if (op === 'contract_cancel_inside' || op === 'contract_cancel_outside') return `/api/procurement/contracts/${recordId}/${op === 'contract_cancel_inside' ? 'cancel-inside' : 'cancel-outside'}`
  return op === 'vendor_transition' || op === 'vendor_amend' ? `/api/procurement/vendors/${recordId}/${op === 'vendor_amend' ? 'amend' : 'state'}`
    : `/api/procurement/orders/${recordId}/${op === 'receive' ? 'receive' : op === 'order_cancel' ? 'cancel' : 'approve'}`
}
export function parseProcurementReceipt(value: unknown, op: ProcurementOperation, key: string, boundId: string | null, body: string): { raw: Record<string, unknown>; facts: { label: string; value: string }[]; orderId: string | null } {
  const r = object(value); const b = object(JSON.parse(body))
  if (r.idempotency_key !== key || !uuid(r.audit_event_id)) throw Error('The saved receipt did not match this attempt. Retry the same attempt.')
  if (op.startsWith('vendor_')) {
    if (!uuid(r.vendor_id) || !uuid(r.event_id) || ![1010, 1020, 1030, 1040].includes(Number(r.state_code)) || op !== 'vendor_create' && r.vendor_id !== boundId) throw Error('Invalid saved vendor receipt')
  } else if (op.startsWith('contract_')) {
    if (!uuid(r.contract_id) || !uuid(r.period_id) || (op === 'contract_create' ? b.contract_id !== null && r.contract_id !== b.contract_id
      : r.period_id !== boundId || r.state_code !== 1150 || r.notice_action_code !== (op === 'contract_cancel_inside' ? 10 : 20))) throw Error('Invalid saved contract receipt')
  } else {
    if (!uuid(r.order_id) || op !== 'order_create' && r.order_id !== boundId) throw Error('Invalid saved order receipt')
    if (op === 'order_create' && (!Array.isArray(r.line_ids) || !r.line_ids.every(uuid) || r.line_ids.length !== (b.lines as unknown[]).length || r.state_code !== 910)) throw Error('Invalid saved order lines')
    if (op === 'order_approve' && (r.state_code !== 920 || !nonblank(r.approved_by))) throw Error('Invalid saved approval')
    if (op === 'order_cancel' && r.state_code !== 940) throw Error('Invalid saved cancellation')
    if (op === 'receive' && (r.line_id !== b.line_id || !uuid(r.asset_id) || !uuid(r.capture_id) || !uuid(r.procurement_receipt_id) ||
      !['movement_ids', 'coverage_ids', 'audit_event_ids'].every(k => Array.isArray(r[k]) && (r[k] as unknown[]).every(uuid)))) throw Error('Invalid physical receipt')
  }
  const labels: Record<string, string> = { idempotency_key: 'Attempt key', audit_event_id: 'Audit event ID', vendor_id: 'Vendor ID', event_id: 'Vendor event ID', state_code: 'State at completion',
    contract_id: 'Contract ID', period_id: 'Contract period ID', order_id: 'Order ID', line_ids: 'Order line IDs', approved_by: 'Approved by person ID',
    asset_id: 'Received asset ID', capture_id: 'Configuration capture ID', procurement_receipt_id: 'Procurement receipt ID', line_id: 'Order line ID', movement_ids: 'Movement IDs', audit_event_ids: 'Capture audit event IDs' }
  return { raw: r, facts: Object.entries(labels).filter(([k]) => Object.hasOwn(r, k)).map(([k, label]) => fact(label, Array.isArray(r[k]) ? (r[k] as unknown[]).join(', ') : r[k])), orderId: uuid(r.order_id) ? r.order_id : null }
}
export function procurementFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      ProcurementAccessRefused: 'Your current role or people-feed status does not allow this procurement action.', ProcurementDocumentUnavailable: 'Choose a stored file of the required type linked to this exact vendor or order.',
      ProcurementVendorVersionConflict: 'The vendor changed. Reload the current record before amending or changing its state.', ProcurementVendorNotActive: 'The vendor is not active. Reload its current state before continuing.',
      ProcurementDemandNotApproved: 'A linked request no longer has the required Finance approval, SKU or state. Review it before creating or approving this order.',
      ProcurementReceiptSeparationRefused: 'A different authorized IT person must receive this order. Its approver cannot record the physical receipt.',
      ProcurementReceiptTimeRefused: 'The observation must follow approval and cannot be in the future. Check the actual capture and observation dates.',
      ProcurementQuantityRefused: 'This line is already fully received. Reload the order for its current outstanding quantity.', ProcurementContractUnavailable: 'The selected contract does not cover this vendor, order date and return date.',
      ProcurementContractRenewalRefused: 'The current period changed, or the new period overlaps it. Reload the contract before recording a renewal.',
      ProcurementContractNoticeWindowRefused: 'The recorded date belongs to the other notice-window action. Review the contract dates before continuing.',
      ProcurementContractCancellationRefused: 'This contract cannot be cancelled in its current state. Review existing cancellation and outstanding purchase orders.',
      ProcurementCurrencyPolicyUnavailable: 'This procurement workflow currently accepts INR only.', ProcurementIdempotencyConflict: 'This attempt key belongs to different data. Reload the record before starting another attempt.',
      ProcurementOrderCancelled: 'This purchase order has been cancelled. Reload its recorded history.', ProcurementCancellationRefused: 'This order has a physical receipt or custody activity and cannot be cancelled through this action.',
      DuplicateSerialRefusedError: 'This serial is already registered. Review the existing asset instead of recording another receipt.',
      ProcurementVendorReadUnavailable: 'Vendor history is not mounted on this server yet.', ProcurementContractReadUnavailable: 'Contract linkage reads are not mounted on this server yet.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return error instanceof Error ? error.message : 'The procurement action failed. Retry the same attempt if its outcome is uncertain.'
}
