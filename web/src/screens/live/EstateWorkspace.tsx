import * as React from 'react'
import RecordContent, { type RecordColumns } from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { failureText, workflowJson, WorkflowError } from './workflow-api'
import { estateWhen, parseEstateLocation, parseEstatePage, parseEstateSummary, type EstateKind, type EstatePage, type EstateRecord } from './estate-read'
import type { AssetFilters } from './S9AssetRegister'

export type EstateDestination = 'holdings-by-person' | 'locations-and-cities' | 'audit-log' | 'integrations-and-sync-health' | 'portfolio'
type Resource = EstateKind | 'location' | 'summary'
type Frame = { resource: Resource; mode: 'list' | 'detail'; title: string; endpoint: string;
  ownerId?: string; ownerName?: string; localDetail?: boolean; filters: FormValues; applied: FormValues;
  cursors: (string | null)[]; pageIndex: number; page: EstatePage | null; record: EstateRecord | null;
  computedAt: string | null; peopleFeedAsOf: string | null }
type State = { frame: Frame; status: 'loading' | 'error' | 'ready'; message: string }

const columns: Record<Resource, RecordColumns> = {
  people: ['Name', 'Email', 'Department', 'HR status', 'Office city'],
  locations: ['Location', 'City', 'Status', 'Verified assets', 'Workbook rows'],
  holdings: ['Asset or seat', 'Serial or product', 'Class', 'State', 'Evidence basis'],
  stock: ['Asset', 'Serial', 'Class', 'Custody state', 'Evidence basis'],
  history: ['Occurred at', 'Event family', 'Action', 'Asset or product', 'Actor'],
  audit: ['Recorded at', 'Actor', 'Action', 'Entity type', 'Entity ID'],
  sync: ['Source', 'Status', 'Freshness', 'Last synced at', 'Records synced'],
  location: ['Location', 'City', 'Status', 'Verified assets', 'Workbook rows'],
  summary: ['Measure', 'Basis', 'Value', 'State', 'Computed at'],
}
const openText: Record<Resource, string> = { people: 'Open person', locations: 'Open location', holdings: 'Open holding',
  stock: 'Open asset', history: 'Open event', audit: 'Open event', sync: 'Open source', location: 'Open location', summary: 'Open measure' }
const initial: Record<EstateDestination, [Resource, string, string]> = {
  'holdings-by-person': ['people', 'Holdings by person', '/api/people'],
  'locations-and-cities': ['locations', 'Locations and cities', '/api/locations'],
  'audit-log': ['audit', 'Audit log', '/api/audit/events'],
  'integrations-and-sync-health': ['sync', 'Integrations and sync health', '/api/sync/status'],
  portfolio: ['summary', 'Portfolio', '/api/estate/summary'],
}
function frameFor(resource: Resource, title: string, endpoint: string): Frame {
  return { resource, title, endpoint, mode: resource === 'summary' || resource === 'location' ? 'detail' : 'list',
    filters: {}, applied: {}, cursors: [null], pageIndex: 0, page: null, record: null, computedAt: null, peopleFeedAsOf: null }
}
function filterForm(frame: Frame): ContentSection[] {
  const v = frame.filters
  const all = { value: '', label: 'All' }
  const fields = frame.resource === 'people' ? [field(v, 'q', 'Search people', 'text', { help: 'Search by name, email or employee ID.' }), field(v, 'city', 'Office city'),
    field(v, 'status', 'HR status', 'select', { options: [all, ...['active', 'pending', 'missing', 'exited'].map(value => ({ value, label: value }))] })]
    : frame.resource === 'locations' ? [field(v, 'q', 'Search locations'), field(v, 'city', 'City'),
      field(v, 'active', 'Location status', 'select', { options: [all, { value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] })]
    : frame.resource === 'audit' ? [field(v, 'actor_person_id', 'Actor person ID'), field(v, 'action_code', 'Action code', 'number'),
      field(v, 'entity_type_code', 'Entity type code', 'number'), field(v, 'entity_id', 'Entity ID')] : []
  return [{ id: 'estate-filters', title: 'Filter records', description: 'Blank fields include all values. Filters apply to the complete result.', fields }]
}
const canFilter = (resource: Resource) => ['people', 'locations', 'audit'].includes(resource)
function readPath(frame: Frame): string {
  if (frame.resource === 'location' || frame.resource === 'summary') return frame.endpoint
  const q = new URLSearchParams({ limit: '25' })
  for (const [key, value] of Object.entries(frame.applied)) if (typeof value === 'string' && value.trim()) q.set(key, value.trim())
  const cursor = frame.cursors[frame.pageIndex]; if (cursor) q.set('after', cursor)
  return `${frame.endpoint}?${q}`
}

type EstateProps = { destination: EstateDestination; ownPersonId?: string; onSessionExpired?: () => void;
  onOpenAsset?: (assetId: string) => void; onOpenRegister?: (filters: AssetFilters) => void }
function EstateSurface({ destination, ownPersonId, onSessionExpired, onOpenAsset, onOpenRegister }: EstateProps): React.ReactElement {
  const [state, setState] = React.useState<State>(() => ({
    frame: destination === 'holdings-by-person' && ownPersonId !== undefined
      ? { ...frameFor('holdings', 'My holdings', `/api/people/${encodeURIComponent(ownPersonId)}/holdings`), ownerId: ownPersonId }
      : frameFor(...initial[destination]), status: 'loading', message: '' }))
  const current = React.useRef(state)
  const active = React.useRef<AbortController | null>(null)
  const backStack = React.useRef<Frame[]>([])
  const update = (next: State) => { current.current = next; setState(next) }

  const read = async (target: Frame, remember = false) => {
    active.current?.abort()
    if (remember) backStack.current.push(current.current.frame)
    const controller = new AbortController(); active.current = controller
    const next = { ...target, localDetail: false, page: null, record: null, computedAt: null, peopleFeedAsOf: null }
    update({ frame: next, status: 'loading', message: '' })
    try {
      const payload = await workflowJson(readPath(next), controller.signal, onSessionExpired)
      controller.signal.throwIfAborted()
      if (next.resource === 'summary' || next.resource === 'location') {
        const record = next.resource === 'summary' ? parseEstateSummary(payload) : parseEstateLocation(payload, next.ownerId!)
        update({ frame: { ...next, title: record.title, record, computedAt: record.computedAt, peopleFeedAsOf: record.peopleFeedAsOf }, status: 'ready', message: '' })
      } else {
        const page = parseEstatePage(payload, next.resource, next.cursors[next.pageIndex] ?? undefined)
        update({ frame: { ...next, filters: current.current.frame.filters, page, computedAt: page.computedAt, peopleFeedAsOf: page.peopleFeedAsOf }, status: 'ready', message: '' })
      }
    } catch (error) {
      if (!controller.signal.aborted) update({ frame: { ...next, filters: current.current.frame.filters }, status: 'error', message: error instanceof WorkflowError && error.code === 'EstatePeopleFeedRefusedError'
        ? 'The employee source is not fresh enough to authorize this read. Retry after the HR sync completes.' : failureText(error) })
    }
  }
  React.useEffect(() => { void read(current.current.frame); return () => active.current?.abort() }, [])

  const openRecord = (id: string) => {
    if (current.current.status !== 'ready') return
    const f = current.current.frame; const record = f.page?.items.find(item => item.id === id)
    if (!record) return
    if (f.resource === 'locations') {
      void read({ ...frameFor('location', record.title, `/api/locations/${encodeURIComponent(id)}`), ownerId: id }, true)
      return
    }
    active.current?.abort(); backStack.current.push(f)
    update({ frame: { ...f, mode: 'detail', title: record.title, record, localDetail: true }, status: 'ready', message: '' })
  }
  const back = () => {
    active.current?.abort()
    const f = current.current.frame
    const previous = backStack.current.pop(); if (previous) update({ frame: previous, status: 'ready', message: '' })
  }
  const onAction = (id: string) => {
    const s = current.current; const f = s.frame
    if ((id === 'apply' || id === 'clear') && f.mode === 'list' && canFilter(f.resource)) {
      const filters = id === 'clear' ? {} : f.filters
      if (s.status === 'loading' && f.pageIndex === 0 && JSON.stringify(filters) === JSON.stringify(f.applied)) return
      void read({ ...f, filters, applied: { ...filters }, cursors: [null], pageIndex: 0 }); return
    }
    if (s.status === 'loading') return
    if (s.status === 'ready' && f.mode === 'detail' && f.record) {
      if (id === 'asset-record' && f.record.assetId && onOpenAsset) { onOpenAsset(f.record.assetId); return }
      const drilldown = f.record.drilldowns?.find(d => d.id === id)
      if (drilldown && onOpenRegister) { onOpenRegister(drilldown.filters); return }
    }
    if (id === 'retry') { void read(f); return }
    if (id === 'next' && f.page?.nextCursor) {
      void read({ ...f, pageIndex: f.pageIndex + 1, cursors: [...f.cursors.slice(0, f.pageIndex + 1), f.page.nextCursor] }); return
    }
    if (id === 'previous' && f.pageIndex > 0) { void read({ ...f, pageIndex: f.pageIndex - 1 }); return }
    if (f.resource === 'people' && f.record && (id === 'holdings' || id === 'history')) {
      void read({ ...frameFor(id, `${id === 'holdings' ? 'Holdings' : 'History'} · ${f.record.title}`, `/api/people/${encodeURIComponent(f.record.id)}/${id}`),
        ownerId: f.record.id, ownerName: f.record.title }, true); return
    }
    if (f.resource === 'holdings' && f.ownerId && id === 'history') {
      void read({ ...frameFor('history', f.ownerName ? `History · ${f.ownerName}` : 'My holding history', `/api/people/${encodeURIComponent(f.ownerId)}/history`),
        ownerId: f.ownerId, ownerName: f.ownerName }, true); return
    }
    if (f.resource === 'location' && f.record && id === 'stock') {
      void read({ ...frameFor('stock', `Assets · ${f.record.title}`, `/api/locations/${encodeURIComponent(f.record.id)}/stock`), ownerId: f.record.id, ownerName: f.record.title }, true)
    }
  }
  const f = state.frame
  const listFilters = f.mode === 'list' && canFilter(f.resource)
  const actions: ContentAction[] = listFilters ? [action('apply', 'Apply filters', true), action('clear', 'Clear filters')] : []
  if (state.status === 'error') {
    actions.push(action('retry', 'Retry read', true))
  }
  else if (f.mode === 'list') {
    if (f.resource === 'holdings' && f.ownerId) actions.push(action('history', 'View history'))
    if (f.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (f.page?.nextCursor) actions.push(action('next', 'Next page'))
  } else if (f.record) {
    if (f.resource === 'people') actions.push(action('holdings', 'View holdings', true), action('history', 'View history'))
    if (f.resource === 'location') actions.push(action('stock', 'View location assets', true))
    if (f.record.assetId && onOpenAsset) actions.push(action('asset-record', 'Open asset record', true))
    if (onOpenRegister) actions.push(...(f.record.drilldowns ?? []).map(d => action(d.id, d.label)))
  }
  const subtitle = [
    f.mode === 'list' && f.page ? `Showing ${f.page.items.length} of ${f.page.total} records. Page ${f.pageIndex + 1}.` : '',
    f.resource === 'summary' ? 'Recorded estate counts and source completeness.' : '',
    f.resource === 'stock' ? 'Workbook location reports and recorded custody are distinguished on each asset.' : '',
    ...(f.page?.notes ?? []),
    f.computedAt ? `Computed ${estateWhen(f.computedAt)}.` : '',
    f.peopleFeedAsOf ? `Employee source read ${estateWhen(f.peopleFeedAsOf)}.` : '',
  ].filter(Boolean).join(' ')
  return React.createElement(RecordContent, {
    view: f.mode, title: f.title, listFilters,
    subtitle, status: state.status, message: state.message, columns: columns[f.resource], openText: openText[f.resource],
    emptyMessage: 'No matching records were returned. Change the filters or refresh after the source is updated.',
    rows: f.page?.items.map(item => ({ id: item.id, cells: item.cells })) ?? [],
    facts: f.mode === 'detail' ? f.record?.facts ?? [] : [], events: f.mode === 'detail' ? f.record?.events ?? [] : [],
    sections: listFilters ? filterForm(f) : [], actions, onOpenRecord: openRecord,
    onFieldChange: (id, value) => { const s = current.current; if (s.frame.mode === 'list' && canFilter(s.frame.resource))
      update({ ...s, frame: { ...s.frame, filters: { ...s.frame.filters, [id]: value } } }) },
    onAction, onSubmit: listFilters ? () => onAction('apply') : undefined,
    onBack: backStack.current.length ? back : undefined,
    onRefresh: !f.localDetail ? () => { void read(current.current.frame) } : undefined,
  })
}

/** A new destination owns a new read lifetime; obsolete responses cannot cross
 * between the five authorized S40 mounts. */
export default function EstateWorkspace(props: EstateProps): React.ReactElement {
  return React.createElement(EstateSurface, { ...props, key: `${props.destination}:${props.ownPersonId ?? 'directory'}` })
}
