import { downloadReportPng } from './report-image'
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { failureText, workflowJson } from './workflow-api'
import { indiaBusinessToday as today } from './policy-content'
import {
  downloadCsv, fetchCsv, figureLabel, figureValue, parseCatalogue, parseDrilldown, parseReportResult, parseSliceDimensions, parseSlices,
  sliceDimensionsHelp, SLICE_DIMENSIONS, type CatalogueEntry, type DrilldownView, type ReportResultView, type SliceDimensionInput, type SliceRow,
} from './report-content'

type RunScope = { saved_slice_id: string } | { dimensions: SliceDimensionInput[] }
// Generated S44 owns an empty Choose option, so use a non-empty sentinel for All records.
const NO_SAVED_SLICE = '__no_saved_slice__'
type Mode = 'catalogue' | 'run' | 'result' | 'drilldown' | 'slice'
type State = {
  mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string
  catalogue: CatalogueEntry[]; slices: SliceRow[]; report: CatalogueEntry | null
  values: FormValues; result: ReportResultView | null; scope: RunScope | null
  drilldown: DrilldownView | null; drillFigure: string | null
}

export default function ReportWorkspace({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'catalogue', status: 'loading', message: '', catalogue: [], slices: [],
    report: null, values: {}, result: null, scope: null, drilldown: null, drillFigure: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: failureText(error) }) }

  const readCatalogue = async () => {
    const c = begin()
    try {
      const [cataloguePayload, slicesPayload] = await Promise.all([
        workflowJson('/api/reports/catalogue', c.signal, onSessionExpired),
        workflowJson('/api/reports/slices', c.signal, onSessionExpired),
      ])
      const catalogue = parseCatalogue(cataloguePayload); const slices = parseSlices(slicesPayload)
      c.signal.throwIfAborted()
      update({ mode: 'catalogue', catalogue, slices, status: 'ready', report: null, result: null, scope: null, drilldown: null, values: {} })
    } catch (error) { fail(error, c) }
  }
  const readSlices = async () => {
    const c = begin()
    try {
      const slices = parseSlices(await workflowJson('/api/reports/slices', c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ slices, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readCatalogue(); return () => active.current?.abort() }, [])

  const openReport = (reportCode: string) => {
    const report = current.current.catalogue.find((entry) => entry.report_code === reportCode)
    if (!report) return
    active.current?.abort()
    if (report.availability !== 'computable') {
      update({ mode: 'result', report, result: { report_code: report.report_code, as_of: '', figures: [],
        omissions: [{ marker: 'availability', reason: report.omission_reason ?? 'This report is not computable in this build.' }] },
        status: 'ready', message: '', drilldown: null, values: {} })
      return
    }
    update({ mode: 'run', report, values: { as_of: today(), saved_slice_id: NO_SAVED_SLICE }, status: 'ready', message: '', result: null, scope: null, drilldown: null })
  }

  const run = async () => {
    const s = current.current
    if (saving.current || !s.report) return
    const savedSliceId = String(s.values.saved_slice_id ?? '')
    let inlineDimensions: SliceDimensionInput[]
    try { inlineDimensions = savedSliceId && savedSliceId !== NO_SAVED_SLICE ? [] : parseSliceDimensions(String(s.values.run_dimensions ?? '')) }
    catch { update({ status: 'error', message: sliceDimensionsHelp }); return }
    const scope: RunScope = savedSliceId && savedSliceId !== NO_SAVED_SLICE
      ? { saved_slice_id: savedSliceId } : { dimensions: inlineDimensions }
    const asOf = String(s.values.as_of ?? '') || today()
    saving.current = true; const c = begin('saving')
    try {
      const result = parseReportResult(await workflowJson('/api/reports/run', c.signal, onSessionExpired,
        { csrfToken, body: JSON.stringify({ ...scope, report_code: s.report.report_code, as_of: asOf }) }))
      c.signal.throwIfAborted()
      update({ mode: 'result', result, scope, status: 'ready', drilldown: null, drillFigure: null })
    } catch (error) { fail(error, c) } finally { saving.current = false }
  }

  const drill = async (figureKey: string) => {
    const s = current.current
    if (saving.current || !s.report || !s.result || !s.scope) return
    saving.current = true; const c = begin('saving')
    try {
      const drilldown = parseDrilldown(await workflowJson('/api/reports/drilldown', c.signal, onSessionExpired,
        { csrfToken, body: JSON.stringify({ ...s.scope, report_code: s.report.report_code, figure_key: figureKey, as_of: s.result.as_of }) }))
      c.signal.throwIfAborted()
      update({ mode: 'drilldown', drilldown, drillFigure: figureKey, status: 'ready' })
    } catch (error) { fail(error, c) } finally { saving.current = false }
  }

  const exportCsv = async () => {
    const s = current.current
    if (saving.current || !s.report || !s.result || !s.result.as_of || !s.scope) return
    saving.current = true; const c = begin('saving')
    try {
      const csv = await fetchCsv('/api/reports/export.csv', c.signal, onSessionExpired,
        { csrfToken, body: JSON.stringify({ ...s.scope, report_code: s.report.report_code, as_of: s.result.as_of }) })
      c.signal.throwIfAborted()
      downloadCsv(`${s.report.report_code}-${s.result.as_of}.csv`, csv)
      update({ status: 'ready', message: 'The export was downloaded.' })
    } catch (error) { fail(error, c) } finally { saving.current = false }
  }

  const exportPng = async () => {
    const s = current.current
    if (saving.current || !s.report || !s.result?.as_of || !s.scope) return
    saving.current = true; const c = begin('saving')
    try {
      const result = parseReportResult(await workflowJson('/api/reports/run', c.signal, onSessionExpired,
        { csrfToken, body: JSON.stringify({ ...s.scope, report_code: s.report.report_code, as_of: s.result.as_of }) }))
      c.signal.throwIfAborted()
      await downloadReportPng(result)
      update({ result, status: 'ready', message: 'The PNG figure summary was downloaded. CSV and drilldown carry detailed evidence.' })
    } catch (error) { fail(error, c) } finally { saving.current = false }
  }

  const saveSlice = async () => {
    const s = current.current
    if (saving.current) return
    const name = String(s.values.slice_name ?? '').trim()
    if (!name) { update({ status: 'error', message: 'Name the slice before saving.' }); return }
    let dimensions: SliceDimensionInput[]
    try {
      dimensions = parseSliceDimensions(String(s.values.slice_dimensions ?? ''))
    } catch {
      update({ status: 'error', message: sliceDimensionsHelp })
      return
    }
    saving.current = true; const c = begin('saving')
    try {
      await workflowJson('/api/reports/slices', c.signal, onSessionExpired, { csrfToken, body: JSON.stringify({ name, dimensions }) })
      c.signal.throwIfAborted()
      update({ mode: current.current.report ? 'run' : 'catalogue', values: current.current.report ? current.current.values : {}, message: 'The slice was saved.' })
      saving.current = false
      await readSlices()
    } catch (error) { saving.current = false; fail(error, c) }
  }

  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'submit-run') { void run(); return }
    if (id === 'submit-slice') { void saveSlice(); return }
    if (id === 'export-png') { void exportPng(); return }
    if (id === 'export-csv') { void exportCsv(); return }
    if (id === 'save-slice') { active.current?.abort(); update({ mode: 'slice', status: 'ready', message: '', values: {} }); return }
    if (id === 'retry-read') { void readCatalogue(); return }
    if (id.startsWith('drill:')) { void drill(id.slice('drill:'.length)) }
  }

  const s = state
  const actions: ContentAction[] = []
  if (s.mode === 'catalogue') actions.push(action('save-slice', 'Save a slice'))
  if (s.mode === 'run') {
    actions.push(action('submit-run', 'Run report', true), action('save-slice', 'Save a slice'))
  }
  if (s.mode === 'result' && s.result) {
    if (s.result.as_of) actions.push(action('export-csv', 'Export CSV', true), action('export-png', 'Export PNG', true))
    for (const figure of s.result.figures) actions.push(action(`drill:${figure.key}`, `Members: ${figureLabel(figure.key)}`))
    actions.push(action('save-slice', 'Save a slice'))
  }
  if (s.mode === 'slice') actions.push(action('submit-slice', 'Save slice', true))
  if (s.status === 'error' && s.mode === 'catalogue') actions.push(action('retry-read', 'Retry read'))

  let sections: ContentSection[] = []
  if (s.mode === 'run' && s.report) {
    sections = [{
      id: 'report-run', title: `Run ${s.report.report_code}`, description: s.report.question,
      fields: [
        field(s.values, 'saved_slice_id', 'Saved slice', 'select', {
          options: [
            { value: NO_SAVED_SLICE, label: 'All records (no saved slice)' },
            ...s.slices.map((slice) => ({ value: slice.saved_slice_id, label: `${slice.name} · saved ${slice.created_at.slice(0, 10)}` })),
          ],
          help: s.slices.length
            ? 'All records runs the report against everything it covers, unfiltered. Choose a saved slice to narrow the scope.'
            : 'No saved slices yet. The report runs against all records it covers, unfiltered.',
        }),
        field(s.values, 'as_of', 'As of date', 'date', { required: true, help: ['R17', 'R19', 'R26'].includes(s.report.report_code) ? 'Inclusive India calendar day, capped at now. Time filters select cycle closure day (R17), request creation day (R19), or audit event day (R26). R19 department uses current HR data.' : 'Point-in-time reads depend on the historical as-at source (N50); today is the confirmed basis.' }),
        ...(String(s.values.saved_slice_id ?? NO_SAVED_SLICE) === NO_SAVED_SLICE ? [field(s.values, 'run_dimensions', 'Filters (JSON array)', 'textarea', { help: sliceDimensionsHelp })] : []),
      ],
    }]
  } else if (s.mode === 'slice') {
    sections = [{
      id: 'slice-save', title: 'Save a slice', description: 'A saved slice is the reusable filter a report runs against.',
      fields: [
        field(s.values, 'slice_name', 'Slice name', 'text', { required: true }),
        field(s.values, 'slice_dimensions', 'Dimensions (JSON array)', 'textarea', {
          help: `[{"dimension":"city","value":"Bengaluru"}] — dimensions: ${SLICE_DIMENSIONS.join(', ')}`,
        }),
      ],
    }]
  }

  const scopeLabel = (scope: RunScope): string => {
    if ('saved_slice_id' in scope) {
      const slice = s.slices.find((row) => row.saved_slice_id === scope.saved_slice_id)
      return `Scope: saved slice ${slice ? slice.name : scope.saved_slice_id}.`
    }
    return scope.dimensions.length
      ? `Scope: ${scope.dimensions.map((d) => `${d.dimension}=${d.value}`).join(', ')}.`
      : 'Scope: all records (no saved slice, no dimensions).'
  }
  const resultIsEmpty = s.mode === 'result' && !!s.result && s.result.figures.length === 0 && s.result.omissions.length === 0
  const facts = s.mode === 'result' && s.result ? [
    ...s.result.figures.map((figure) => ({ label: figureLabel(figure.key), value: figureValue(figure) })),
    ...s.result.figures.map((figure) => ({ label: `${figureLabel(figure.key)} computed at`, value: figure.computed_at || 'Not recorded' })),
    ...s.result.omissions.map((omission) => ({ label: `Omitted — ${omission.marker}`, value: omission.reason })),
  ] : []

  const evidence = s.drilldown?.evidence_rows
  const drillRows = evidence ? evidence.map(row => ({ id: row.id, cells: [row.id, row.kind, String(row.fields.request_ref ?? row.fields.entity_id ?? row.fields.report_id ?? '—'), String(row.fields.event_at ?? row.fields.closed_at ?? '—'), Object.entries(row.fields).map(([key, value]) => `${key}: ${value ?? 'Not recorded'}`).join(' · ')] as const })) : (s.mode === 'drilldown' && s.drilldown ? s.drilldown.members : []).map((member) => ({
    id: member.asset_id,
    cells: [member.asset_id, member.asset_tag ?? '—', member.serial_number ?? '—', member.model ?? '—',
      member.state_code === null ? '—' : String(member.state_code).padStart(4, '0')] as const,
  }))

  return React.createElement(RecordContent, {
    view: s.mode === 'catalogue' || s.mode === 'drilldown' ? 'list' : s.mode === 'run' || s.mode === 'slice' ? 'form' : 'detail',
    title: s.mode === 'run' && s.report ? `Run ${s.report.report_code}`
      : s.mode === 'result' && s.result ? (s.result.as_of ? `${s.result.report_code} as of ${s.result.as_of}` : s.result.report_code)
        : s.mode === 'drilldown' ? `Members — ${figureLabel(s.drillFigure ?? '')}`
          : s.mode === 'slice' ? 'Save a slice' : 'Reports',
    subtitle: s.mode === 'catalogue'
      ? `The report catalogue. ${s.status === 'ready' ? `${s.catalogue.length} reports, ${s.catalogue.filter((entry) => entry.availability === 'computable').length} computable in this build.` : ''}`
      : s.mode === 'drilldown' && s.drilldown
        ? `${s.drilldown.total} members${s.drilldown.truncated ? ' — truncated at 500; narrow the slice for the rest' : ''}.`
        : s.mode === 'result' && s.result
          ? `${s.scope ? scopeLabel(s.scope) : ''}${resultIsEmpty ? ' No records matched this report and scope.' : ''}`.trim()
          : '',
    status: s.status, message: s.message,
    columns: s.mode === 'drilldown'
      ? evidence ? ['Evidence ID', 'Kind', 'Reference', 'Event time', 'Recorded facts'] : ['Asset ID', 'Tag', 'Serial', 'Model', 'State']
      : ['Report', 'Question', 'Native slices', 'Availability', 'Omission'],
    openText: s.mode === 'drilldown' ? evidence ? 'Evidence' : 'Open asset' : 'Open report',
    emptyMessage: s.mode === 'drilldown'
      ? 'No members were returned for this figure.'
      : 'The catalogue did not load. Retry the read.',
    rows: s.mode === 'catalogue'
      ? s.catalogue.map((entry) => ({ id: entry.report_code, cells: [entry.report_code, entry.question,
          entry.native_slices.join(', ') || 'None', entry.availability, entry.omission_reason ?? '—'] as const }))
      : drillRows,
    facts, sections, actions,
    onOpenRecord: s.mode === 'catalogue' ? openReport : undefined,
    onAction,
    onFieldChange: (id, value) => { if (!saving.current) update({ values: { ...current.current.values, [id]: value }, message: '' }) },
    onSubmit: s.mode === 'run' ? run : s.mode === 'slice' ? saveSlice : undefined,
    onBack: s.mode === 'drilldown' ? () => update({ mode: 'result', drilldown: null, drillFigure: null, status: 'ready', message: '' })
      : s.mode !== 'catalogue' && !saving.current ? () => { void readCatalogue() } : undefined,
    onRefresh: s.mode === 'catalogue' ? () => { void readCatalogue() } : undefined,
  })
}
