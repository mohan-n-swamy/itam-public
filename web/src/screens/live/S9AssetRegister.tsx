import * as React from 'react'
import S9Generated from '../generated/S9AssetRegister'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TEXT_FIELDS = ['serial_number', 'asset_tag', 'vendor_or_seller', 'invoice_number', 'po_reference', 'cpu', 'ram', 'disk', 'os', 'model', 'state_alias'] as const
const DATE_FIELDS = ['purchase_date', 'warranty_until', 'applecare_until', 'insurance_until'] as const
const nullableText = (v: unknown): v is string | null => v === null || typeof v === 'string'
const smallint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= -32768 && v <= 32767
const uuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const instant = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v))
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v

export type AssetDisplayRow = { id: string; tag?: string; model?: string; sn?: string; year?: string; ram?: string; storage?: string; state?: string; configCapturedOn?: string;
  holder?: string; holderSub?: string; scanVerifiedOn?: string; scanNote?: string; lastMovement?: string; lastMovementBy?: string; age?: string }
type FilterGroup = { id: string; label: string; options: { value: string; label: string }[] }
export type AssetPage = { rows: AssetDisplayRow[]; nextCursor: string | null; filterGroups?: FilterGroup[] }
export type AssetReadState = AssetPage & { status: 'loading' | 'ready' | 'error' }

/** Validate the entire serializer contract before mapping any row. Never let the
 * design's safeRows silently discard a malformed or duplicate source record. */
export function parseAssetPage(payload: unknown, after?: string): AssetPage {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid asset page')
  const page = payload as Record<string, unknown>
  if (!Array.isArray(page.rows) || page.rows.length > 50 || !(page.next_cursor === null || uuid(page.next_cursor))) throw new Error('Invalid asset page')
  let previous = after?.toLowerCase() ?? ''
  const rows = page.rows.map((value: unknown): AssetDisplayRow => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid asset row')
    const r = value as Record<string, unknown>
    if (!uuid(r.asset_id) || r.asset_id.toLowerCase() <= previous || !smallint(r.asset_class_code) ||
        !['person_issuable', 'location_bound', 'data_bearing'].every((key) => typeof r[key] === 'boolean') || r.active !== true ||
        !TEXT_FIELDS.every((key) => nullableText(r[key])) || !DATE_FIELDS.every((key) => r[key] === null || date(r[key])) ||
        !(r.config_source_code === null || smallint(r.config_source_code)) ||
        !(r.config_captured_at === null || instant(r.config_captured_at)) || !instant(r.created_at) ||
        !(r.merged_into_id === null || uuid(r.merged_into_id)) ||
        !(r.as_of_movement_id === null || uuid(r.as_of_movement_id)) ||
        !(r.state_code === null || (smallint(r.state_code) && r.state_code >= 101 && r.state_code <= 199))) throw new Error('Invalid asset row')
    previous = r.asset_id.toLowerCase()
    const text = (key: string): string | undefined => typeof r[key] === 'string' && r[key] !== '' ? r[key] as string : undefined
    let facts: Partial<AssetDisplayRow> = {}
    if (r.register_facts !== undefined) {
      if (!r.register_facts || typeof r.register_facts !== 'object' || Array.isArray(r.register_facts)) throw new Error('Invalid register facts')
      const f = r.register_facts as Record<string, unknown>
      if (!nullableText(f.holder) || !nullableText(f.movement_actor) || typeof f.verified_custody !== 'boolean' ||
          ![null, 'person', 'location'].includes(f.holder_kind as string | null) ||
          ![null, 'pending', 'received', 'cancelled'].includes(f.procurement_state as string | null) ||
          !['movement_at', 'inspection_at', 'scan_at'].every(key => f[key] === null || instant(f[key]))) throw new Error('Invalid register facts')
      facts = { holder: f.holder as string | undefined ?? undefined,
        holderSub: f.holder ? (f.verified_custody ? 'Observed custody' : 'Ledger custody; unverified') : undefined,
        scanVerifiedOn: f.scan_at as string | undefined ?? undefined, scanNote: f.scan_at ? 'Physical scan recorded; accuracy is cycle-specific' : undefined,
        lastMovement: f.movement_at as string | undefined ?? undefined, lastMovementBy: f.movement_actor as string | undefined ?? undefined,
        age: r.purchase_date ? 'Purchased ' + r.purchase_date : undefined }
      if (f.procurement_state === 'pending' || f.procurement_state === 'cancelled') {
        if (r.state_code !== null || f.verified_custody) throw new Error('Invalid provisional custody')
        facts.state = f.procurement_state === 'pending' ? 'Provisional; awaiting receipt' : 'Purchase order cancelled'
      }
    }
    return { id: r.asset_id, tag: text('asset_tag'), model: text('model'), sn: text('serial_number'),
      year: text('purchase_date')?.slice(0, 4), ram: text('ram'), storage: text('disk'),
      state: text('state_alias') ?? (r.state_code === null ? (r.config_source_code === 20 ? 'Workbook; unverified' : undefined) : String(r.state_code).padStart(4, '0')),
      configCapturedOn: text('config_captured_at'), ...facts }
  })
  if (page.next_cursor !== null && (rows.length !== 50 || page.next_cursor.toLowerCase() !== previous)) throw new Error('Invalid asset cursor')
  let filterGroups: FilterGroup[] | undefined
  if (page.filter_groups !== undefined) {
    if (!Array.isArray(page.filter_groups) || page.filter_groups.length > 6) throw new Error('Invalid filters')
    const seen = new Set<string>()
    filterGroups = page.filter_groups.map((g: unknown) => {
      if (!g || typeof g !== 'object' || Array.isArray(g)) throw new Error('Invalid filter group')
      const group = g as Record<string, unknown>
      if (typeof group.id !== 'string' || !['custody', 'age', 'spec'].includes(group.id) || seen.has(group.id) ||
          typeof group.label !== 'string' || !Array.isArray(group.options)) throw new Error('Invalid filter group')
      seen.add(group.id)
      const options = group.options.map((o: unknown) => {
        if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('Invalid filter option')
        const option = o as Record<string, unknown>
        const pattern = group.id === 'age' ? /^purchase_year:(unknown|[1-9][0-9]{3})$/ : group.id === 'custody' ? /^state_code:1[0-9]{2}$/ : /^asset_class_code:-?[0-9]{1,5}$/
        if (typeof option.value !== 'string' || !pattern.test(option.value) || typeof option.label !== 'string' || !option.label) throw new Error('Invalid filter option')
        return { value: option.value, label: option.label }
      })
      if (new Set(options.map(o => o.value)).size !== options.length) throw new Error('Duplicate filter option')
      return { id: group.id, label: group.label, options }
    })
  }
  return { rows, nextCursor: page.next_cursor, ...(filterGroups === undefined ? {} : { filterGroups }) }
}

type Multiple<T> = T | readonly T[]
export type AssetFilters = Readonly<{ q?: string; asset_class_code?: Multiple<number>; state_code?: Multiple<number>; purchase_year?: Multiple<string>;
  configuration?: Multiple<'recorded' | 'missing'>; holder_kind?: Multiple<'person' | 'location' | 'unrecorded'>; inspection?: Multiple<'recorded' | 'missing'>;
  scan?: Multiple<'recorded' | 'missing'>; verified_custody?: Multiple<boolean>; custody_state_missing?: Multiple<boolean>; location_id?: string }>
const FACT_FILTERS: FilterGroup[] = [
  { id: 'custody', label: 'Custody state', options: [
    { value: 'verified_custody:true', label: 'Observed custody' }, { value: 'verified_custody:false', label: 'Custody not verified' },
    { value: 'custody_state_missing:true', label: 'No custody state recorded' }] },
  { id: 'spec', label: 'Specification', options: [
    { value: 'configuration:recorded', label: 'Configuration recorded' }, { value: 'configuration:missing', label: 'No configuration date' }] },
  { id: 'holder', label: 'Recorded custodian', options: [
    { value: 'holder_kind:person', label: 'Person' }, { value: 'holder_kind:location', label: 'Location' }, { value: 'holder_kind:unrecorded', label: 'Unrecorded' }] },
  { id: 'condition', label: 'Inspection evidence', options: [
    { value: 'inspection:recorded', label: 'Inspection recorded' }, { value: 'inspection:missing', label: 'No inspection recorded' }] },
  { id: 'scan', label: 'Physical scan', options: [
    { value: 'scan:recorded', label: 'Scan recorded' }, { value: 'scan:missing', label: 'No physical scan' }] },
]

export function startS9Read(after: string | undefined, publish: (state: AssetReadState) => void, onSessionExpired?: () => void, filters: AssetFilters = {}): () => void {
  const controller = new AbortController()
  publish({ status: 'loading', rows: [], nextCursor: null })
  void (async () => {
    try {
      const query = new URLSearchParams({ limit: '50' })
      if (after) query.set('after', after)
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined) for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item))
      }
      const response = await fetch('/api/assets?' + query, { headers: { accept: 'application/json' }, signal: controller.signal, cache: 'no-store' })
      if (controller.signal.aborted) return
      if (response.status === 401) onSessionExpired?.()
      if (!response.ok) throw new Error('Asset read refused')
      const payload: unknown = await response.json()
      if (controller.signal.aborted) return
      publish({ status: 'ready', ...parseAssetPage(payload, after) })
    } catch {
      if (!controller.signal.aborted) publish({ status: 'error', rows: [], nextCursor: null })
    }
  })()
  return () => controller.abort()
}

export function assetPageCsv(rows: readonly AssetDisplayRow[], downloadedAt: string, filters: AssetFilters): string {
  const cell = (value: string | undefined) => {
    const text = value ?? ''
    return '"' + (/^[\s]*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"'
  }
  const table = [['Downloaded at', 'Filter', 'Asset ID', 'Tag', 'Serial', 'Model', 'Custody basis', 'RAM', 'Storage', 'Configuration observed at', 'Holder', 'Holder basis', 'Physical scan at', 'Movement at'],
    ...rows.map(row => [downloadedAt, JSON.stringify(filters), row.id, row.tag, row.sn, row.model, row.state, row.ram, row.storage, row.configCapturedOn, row.holder, row.holderSub, row.scanVerifiedOn, row.lastMovement])]
  return '\uFEFF' + table.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

// Keep the existing controls mounted while only the result area is pending/error.
// No empty-result claim or export is allowed before a successful read.
export class BoundAssetRegister extends S9Generated {
  renderVals() {
    const values = super.renderVals()
    return values.isReady ? values : { ...values, isReady: true, skeletons: [],
      hasRows: false, isFilteredEmpty: false, isRegisterEmpty: false }
  }
}

export default function S9Live({ onSessionExpired, onOpenAsset, initialFilters = {} }: { onSessionExpired?: () => void; onOpenAsset?: (id: string) => void; initialFilters?: AssetFilters }): React.ReactElement {
  const [read, setRead] = React.useState<AssetReadState>({ status: 'loading', rows: [], nextCursor: null })
  const [history, setHistory] = React.useState<Array<string | undefined>>([undefined])
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  const [filters, setFilters] = React.useState<AssetFilters>(initialFilters)
  const [resetKey, reset] = React.useReducer((n: number) => n + 1, 0)
  const after = history[history.length - 1]
  React.useEffect(() => startS9Read(after, state => setRead(previous => ({ ...state,
    filterGroups: state.filterGroups ?? previous.filterGroups })), onSessionExpired, filters), [after, attempt, onSessionExpired, filters])
  const loading = () => setRead(previous => ({ status: 'loading', rows: [], nextCursor: null, filterGroups: previous.filterGroups }))
  const search = (q: string) => {
    const invalid = q.length > 200 || /[\u0000-\u001f]/.test(q)
    const control = document.activeElement
    if (control instanceof HTMLInputElement) {
      control.setCustomValidity(invalid ? 'Use at most 200 characters, without control characters.' : '')
      if (invalid) control.reportValidity()
    }
    if (invalid) return
    loading()
    setHistory([undefined]); setFilters(previous => ({ ...previous, q: q.trim() || undefined }))
  }
  const groups = [...(read.filterGroups ?? [])].map(g => ({ ...g, options: [...g.options] }))
  for (const group of FACT_FILTERS) {
    const supplied = groups.find(g => g.id === group.id)
    if (supplied) supplied.options.push(...group.options)
    else groups.push(group)
  }
  const filter = (groupId: string, optionValue: string, on: boolean) => {
    if (!groups.find(g => g.id === groupId)?.options.some(o => o.value === optionValue)) return
    const [key, value] = optionValue.split(':') as [keyof AssetFilters, string]
    loading(); setHistory([undefined])
    setFilters(previous => {
      const current = previous[key]
      const values = current === undefined ? [] : Array.isArray(current) ? [...current] : [current]
      const typed = key === 'state_code' || key === 'asset_class_code' ? Number(value)
        : key === 'verified_custody' || key === 'custody_state_missing' ? value === 'true' : value
      const selected = on ? [...values.filter(item => item !== typed), typed] : values.filter(item => item !== typed)
      const next = { ...previous }
      if (!selected.length) delete next[key]
      else Object.assign(next, { [key]: selected.length === 1 ? selected[0] : selected })
      return next
    })
  }
  const exportPage = (ids: string[]) => {
    if (read.status !== 'ready') return
    const chosen = read.rows.filter(row => ids.includes(row.id))
    if (!chosen.length) return
    const url = URL.createObjectURL(new Blob([assetPageCsv(chosen, new Date().toISOString(), filters)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'itam-assets.csv'; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const onPage = (direction: 'prev' | 'next') => {
    if (read.status === 'loading') return
    if (direction === 'prev' && history.length > 1) {
      loading()
      setHistory((pages) => pages[pages.length - 1] === after ? pages.slice(0, -1) : pages)
    }
    if (read.status === 'ready' && direction === 'next' && read.nextCursor && !history.includes(read.nextCursor)) {
      loading()
      setHistory((pages) => pages[pages.length - 1] === after ? [...pages, read.nextCursor!] : pages)
    }
  }
  return React.createElement(BoundAssetRegister, { key: resetKey, status: read.status, rows: read.rows, pageId: after ?? 'first',
    hasPrev: read.status !== 'loading' && history.length > 1, hasNext: read.status === 'ready' && read.nextCursor !== null,
    onPage, onOpenAsset, onRetry: retry, onSearch: search, onExport: exportPage,
    filterGroups: groups, onFilter: filter,
    activeFilters: [...groups.flatMap(g => g.options.filter(o => {
      const [key, value] = o.value.split(':'); const selected = filters[key as keyof AssetFilters]
      return (Array.isArray(selected) ? selected : [selected]).some(item => String(item) === value)
    }).map(o => ({ group: g.id, value: o.value }))), ...(filters.q ? [{ group: 'Search', value: filters.q }] : [])],
    onClearFilters: () => { loading(); setHistory([undefined]); setFilters({}); reset() },
    orderDescription: 'Ordered by asset ID. Export includes selected rows, or this page when nothing is selected.' })
}
