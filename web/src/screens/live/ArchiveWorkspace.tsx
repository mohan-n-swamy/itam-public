import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { failureText, workflowJson } from './workflow-api'
import { downloadCsv, fetchCsv } from './report-content'
import {
  ARCHIVE_DISPOSITION_OPTIONS, ARCHIVE_KIND_OPTIONS, archiveFacts, archiveQuery, archiveWhen,
  parseArchiveDetail, parseArchivePage, type ArchiveDetailView, type ArchiveEntry, type ArchivePageView,
} from './archive-content'

type Mode = 'list' | 'detail'
type State = {
  mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string
  values: FormValues; applied: FormValues; page: ArchivePageView | null
  cursors: (string | null)[]; pageIndex: number
  detail: ArchiveDetailView | null; entry: ArchiveEntry | null
}

export default function ArchiveWorkspace({ onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', values: {}, applied: {},
    page: null, cursors: [null], pageIndex: 0, detail: null, entry: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: failureText(error) }) }

  const readList = async (pageIndex = 0, cursors: (string | null)[] = [null], filters = current.current.applied) => {
    const c = begin(); update({ page: null })
    let query: string
    try { query = archiveQuery(filters, cursors[pageIndex]) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the filter values.' }); return }
    update({ mode: 'list', applied: { ...filters }, pageIndex, cursors, detail: null, entry: null })
    try {
      const page = parseArchivePage(await workflowJson(`/api/archive?${query}`, c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ page, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const readDetail = async (entry: ArchiveEntry) => {
    const c = begin()
    update({ mode: 'detail', entry, detail: null })
    try {
      const detail = parseArchiveDetail(await workflowJson(
        `/api/archive/${encodeURIComponent(entry.kind)}/${encodeURIComponent(entry.id)}`, c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ detail, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const exportCsv = async () => {
    if (current.current.mode !== 'list' || current.current.status !== 'ready' || !current.current.page) return
    let query: string
    try { query = archiveQuery(current.current.applied, null) }
    catch (error) { update({ status: 'error', message: error instanceof Error ? error.message : 'Check the filter values.' }); return }
    const c = begin('saving')
    try {
      const csv = await fetchCsv(`/api/archive/export.csv?${query}`, c.signal, onSessionExpired)
      c.signal.throwIfAborted()
      downloadCsv('archive-export.csv', csv)
      update({ status: 'ready', message: 'The export was downloaded.' })
    } catch (error) { fail(error, c) }
  }

  const onAction = (id: string) => {
    const s = current.current
    if (s.status === 'saving') return
    if (s.mode === 'list' && (id === 'apply' || id === 'clear')) {
      const filters = id === 'clear' ? {} : s.values; if (id === 'clear') update({ values: {} })
      void readList(0, [null], filters); return
    }
    if (s.status === 'loading') return
    if (id === 'export-csv') { void exportCsv(); return }
    if (id === 'retry-read') { if (s.mode === 'detail' && s.entry) void readDetail(s.entry); else void readList(s.pageIndex, s.cursors); return }
    if (id === 'next' && s.page?.nextCursor) { void readList(s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.page.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.pageIndex - 1, s.cursors) }
  }

  const s = state
  const actions: ContentAction[] = []
  if (s.mode === 'list') {
    actions.push(action('apply', 'Apply filters', true), action('clear', 'Clear filters'), action('export-csv', 'Export CSV', false, s.status !== 'ready' || !s.page))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.page?.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.status === 'error') actions.push(action('retry-read', 'Retry read'))

  const sections: ContentSection[] = s.mode === 'list' ? [{
    id: 'archive-filter', title: 'Filter the archive', description: 'The archive holds merged and inactive assets and exited people.',
    fields: [
      field(s.values, 'kind', 'Record kind', 'select', { options: ARCHIVE_KIND_OPTIONS }),
      field(s.values, 'disposition', 'Disposition', 'select', { options: ARCHIVE_DISPOSITION_OPTIONS }),
      field(s.values, 'from', 'Signal from', 'date'),
      field(s.values, 'to', 'Signal to', 'date'),
      field(s.values, 'city', 'City', 'text'),
      field(s.values, 'q', 'Search reference or title', 'text'),
    ],
  }] : []

  const detail = s.detail
  const facts = detail ? [
    ...archiveFacts(detail),
    ...detail.sourceLinks.map((link) => ({ label: `Import — ${link.label}`, value: link.value })),
    { label: 'History basis', value: detail.historyBasis },
    { label: 'Coverage basis', value: detail.basis },
    ...detail.omittedEntityKinds.map((kind) => ({ label: 'Not covered', value: kind })),
  ] : []

  return React.createElement(RecordContent, {
    listFilters: s.mode === 'list',
    view: s.mode,
    title: s.mode === 'detail' && s.entry ? s.entry.reference : 'Archive',
    subtitle: s.mode === 'list' && s.page
      ? `${s.page.items.length} records on this page. Basis: ${s.page.basis}. Omits: ${s.page.omittedEntityKinds.length} entity kinds (open a record for the list).`
      : s.mode === 'detail' && detail && s.entry ? `${detail.disposition} · archive signal ${archiveWhen(s.entry.archived_signal_at)}` : '',
    status: s.status, message: s.message,
    columns: ['Reference', 'Kind', 'Disposition', 'Model or title', 'Location or city'],
    openText: 'Open record',
    emptyMessage: 'No archived records matched this view. The archive only reports applied archive signals — merged or inactive assets, and exited people.',
    rows: (s.page?.items ?? []).map((entry) => ({ id: `${entry.kind}:${entry.id}`,
      cells: [entry.reference, entry.kind, entry.disposition, entry.model_or_title ?? '—', entry.location_or_city ?? '—'] as const })),
    facts, events: detail?.history ?? [], sections, actions,
    onOpenRecord: (id) => {
      const entry = current.current.page?.items.find((item) => `${item.kind}:${item.id}` === id)
      if (entry) void readDetail(entry)
    },
    onAction,
    onFieldChange: (id, value) => update({ values: { ...current.current.values, [id]: value }, message: '' }),
    onSubmit: s.mode === 'list' ? () => onAction('apply') : undefined,
    onBack: s.mode !== 'list' ? () => { void readList(current.current.pageIndex, current.current.cursors) } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList(s.pageIndex, s.cursors) } : undefined,
  })
}
