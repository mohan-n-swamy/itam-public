/** DTO parsing for ArchiveWorkspace (S31). Read-only: the archive surface has
 * no writes by construction, so every payload is parsed defensively and a
 * malformed page is a read failure, never a guessed record. */

import { calendarDate, instant, object } from './workflow-api'

export type ArchiveEntry = {
  kind: 'asset' | 'person'; id: string; reference: string; disposition: string
  model_or_title: string | null; location_or_city: string | null; archived_signal_at: string | null
  merged_into_id: string | null; asset_class_alias: string | null
}
export type ArchivePageView = {
  items: ArchiveEntry[]; nextCursor: string | null; computedAt: string; peopleFeedAsOf: string
  basis: string; omittedEntityKinds: string[]
}
export type ArchiveEvent = { id: string; label: string; detail: string; at: string }
export type ArchiveDetailView = {
  entry: Record<string, unknown>; kind: 'asset' | 'person'; disposition: string
  history: ArchiveEvent[]; sourceLinks: { label: string; value: string }[]
  historyBasis: string; computedAt: string; peopleFeedAsOf: string
  basis: string; omittedEntityKinds: string[]
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const nullable = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null)

function parseCoverage(payload: unknown): { basis: string; omittedEntityKinds: string[] } {
  const coverage = object(object(payload).coverage)
  return { basis: text(coverage.basis), omittedEntityKinds: list(coverage.omitted_entity_kinds).map(text) }
}

export function parseArchivePage(payload: unknown): ArchivePageView {
  const row = object(payload)
  return {
    items: list(row.items).map((entry): ArchiveEntry => {
      const e = object(entry)
      const kind = text(e.kind)
      if (kind !== 'asset' && kind !== 'person') throw new Error('The archive page was incomplete. Reload and try again.')
      return {
        kind, id: text(e.id), reference: text(e.reference), disposition: text(e.disposition),
        model_or_title: nullable(e.model_or_title), location_or_city: nullable(e.location_or_city),
        archived_signal_at: nullable(e.archived_signal_at),
        merged_into_id: nullable(e.merged_into_id), asset_class_alias: nullable(e.asset_class_alias),
      }
    }).filter((entry) => entry.id.length > 0),
    nextCursor: nullable(row.next_cursor),
    computedAt: text(row.computed_at),
    peopleFeedAsOf: text(row.people_feed_as_of),
    ...parseCoverage(payload),
  }
}

function assetEvents(rows: unknown[]): ArchiveEvent[] {
  return rows.map((row): ArchiveEvent => {
    const r = object(row)
    const from = typeof r.from_state_code === 'number' ? String(r.from_state_code).padStart(4, '0') : 'start'
    const to = typeof r.to_state_code === 'number' ? String(r.to_state_code).padStart(4, '0') : 'unknown'
    const detail = [
      `action ${text(r.action_code) || 'not recorded'}`, `kind ${text(r.movement_kind_code) || 'not recorded'}`,
      `actor ${text(r.actor_id) || 'not recorded'}`, r.corrects_movement_id ? `corrects ${text(r.corrects_movement_id)}` : '',
    ].filter(Boolean).join(' · ')
    return { id: text(r.movement_id), label: `${from} → ${to}`, detail, at: text(r.event_at) || text(r.recorded_at) }
  })
}

function personEvents(rows: unknown[]): ArchiveEvent[] {
  return rows.map((row): ArchiveEvent => {
    const r = object(row)
    return { id: text(r.event_id), label: text(r.event_type), detail: 'hrms feed event', at: text(r.detected_at) }
  })
}

export function parseArchiveDetail(payload: unknown): ArchiveDetailView {
  const row = object(payload)
  const entry = object(row.entry)
  const kind = text(entry.kind)
  if (kind !== 'asset' && kind !== 'person') throw new Error('The archive record was incomplete. Reload and try again.')
  const historyRows = list(row.history)
  const sourceLinks = list(row.source_links).map((link): { label: string; value: string } => {
    const l = object(link)
    return {
      label: `${text(l.sheet_tab)} row ${text(l.sheet_row_number)}`,
      value: `imported ${text(l.imported_at)} · status ${text(l.status_raw) || 'not recorded'} · site ${text(l.site_raw) || 'not recorded'} · digest ${text(l.file_digest)}`,
    }
  })
  return {
    entry, kind, disposition: text(entry.disposition),
    history: kind === 'asset' ? assetEvents(historyRows) : personEvents(historyRows),
    sourceLinks, historyBasis: text(row.history_basis),
    computedAt: text(row.computed_at), peopleFeedAsOf: text(row.people_feed_as_of),
    ...parseCoverage(payload),
  }
}

/** Facts for the detail view, straight from the entry row with no invention. */
export function archiveFacts(detail: ArchiveDetailView): { label: string; value: string }[] {
  const e = detail.entry
  const shown = (value: unknown): string => {
    if (value === null || value === undefined || value === '') return 'Not recorded'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (Array.isArray(value)) return value.length ? value.map(String).join(', ') : 'Not recorded'
    return String(value)
  }
  if (detail.kind === 'asset') {
    return [
      { label: 'Asset ID', value: shown(e.asset_id) }, { label: 'Asset tag', value: shown(e.asset_tag) },
      { label: 'Serial number', value: shown(e.serial_number) }, { label: 'Model', value: shown(e.model) },
      { label: 'Asset class', value: shown(e.asset_class_alias) }, { label: 'Disposition', value: detail.disposition },
      { label: 'Merged into', value: shown(e.merged_into_id) }, { label: 'Active row', value: shown(e.active) },
      { label: 'Recorded at', value: shown(e.created_at) },
    ]
  }
  return [
    { label: 'Person ID', value: shown(e.person_id) }, { label: 'Name', value: shown(e.name) },
    { label: 'hrms employee ID', value: shown(e.hrms_employee_id) }, { label: 'Company email', value: shown(e.company_email) },
    { label: 'Designation', value: shown(e.designation) }, { label: 'Office city', value: shown(e.office_city) },
    { label: 'Departments hierarchy', value: shown(e.departments_hierarchy) },
    { label: 'Joined on', value: shown(e.date_of_joining) }, { label: 'Exited on', value: shown(e.date_of_exit) },
  ]
}

/** Query string for the filtered list and the matching CSV export. */
export function archiveQuery(values: Record<string, string | boolean>, after: string | null): string {
  const query = new URLSearchParams({ limit: '50' })
  const set = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.trim()) {
      const trimmed = value.trim()
      if ((key === 'from' || key === 'to') && !calendarDate(trimmed)) throw new Error('Use a calendar date for the archive range.')
      query.set(key, trimmed)
    }
  }
  set('kind', values.kind)
  set('disposition', values.disposition)
  set('from', values.from)
  set('to', values.to)
  set('city', values.city)
  set('q', values.q)
  if (after) query.set('after', after)
  return query.toString()
}

export const ARCHIVE_KIND_OPTIONS = [
  { value: '', label: 'Assets and people' }, { value: 'asset', label: 'Assets only' }, { value: 'person', label: 'People only' },
]
export const ARCHIVE_DISPOSITION_OPTIONS = [
  { value: '', label: 'All dispositions' }, { value: 'merged', label: 'Merged duplicates' },
  { value: 'inactive', label: 'Inactive assets' }, { value: 'exited', label: 'Exited people' },
]
export const archiveWhen = (value: string | null): string =>
  value !== null && (instant(value) || calendarDate(value)) ? value : value ?? 'No sourced archive time in this build'
