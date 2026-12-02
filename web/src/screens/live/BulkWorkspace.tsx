import * as React from 'react'
import RecordContent from './RecordContent'
import { action, field, type ContentAction, type ContentSection, type FormValues } from './workflow-content'
import { failureText, workflowJson } from './workflow-api'
import { downloadCsv, fetchCsv } from './report-content'
import { parseLocations } from './intake-write'
import { parseReconciliationList, type ReconciliationCycle } from './reconciliation-content'
import {
  barLabel, BULK_COMMAND_TEMPLATES, commandScope, DRIVE_CLASSES, exceedsBar, nextStage, OPERATION_TYPES, outcomeSummary, parseBar, parseJobDetail, parseJobList, parseOutcomes,
  STAGE_LABELS, type BulkBar, type BulkJobDetailView, type BulkJobListView, type BulkOutcomeRow, type BulkStage,
} from './bulk-content'

const INTAKE = 'Asset intake against a PO'

type Mode = 'approve' | 'list' | 'detail' | 'new' | 'stage' | 'rows'
type State = {
  mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string
  jobs: BulkJobListView | null; cursors: (string | null)[]; pageIndex: number
  bar: BulkBar | null; detail: BulkJobDetailView | null
  outcomes: BulkOutcomeRow[]; values: FormValues; stageAction: BulkStage | null
  locations: ReturnType<typeof parseLocations>
  cycles: ReconciliationCycle[]; cycleCursor: string | null
}

const parseJson = (raw: string, shape: string): unknown => {
  try { return JSON.parse(raw) } catch { throw new Error(`Enter ${shape} as valid JSON.`) }
}
const WIRED = [INTAKE, 'Asset transfer between sites', 'Reconciliation scan results', ...Object.keys(BULK_COMMAND_TEMPLATES)]
const rowsFrom = (values: FormValues): unknown[] => {
  const parsed = parseJson(String(values.rows_json ?? ''), 'the rows')
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Rows must be a non-empty JSON array of objects.')
  return parsed
}

export default function BulkWorkspace({ csrfToken, canOperate = false, onSessionExpired }: { csrfToken: string; canOperate?: boolean; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', jobs: null,
    cursors: [null], pageIndex: 0, bar: null, detail: null, outcomes: [], values: {}, stageAction: null, locations: [], cycles: [], cycleCursor: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const saving = React.useRef(false)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: failureText(error) }) }

  const readList = async (pageIndex = 0, cursors: (string | null)[] = [null]) => {
    const c = begin()
    update({ mode: 'list', pageIndex, cursors, detail: null, outcomes: [], stageAction: null })
    const query = new URLSearchParams({ limit: '50' })
    const cursor = cursors[pageIndex]; if (cursor) query.set('after', cursor)
    try {
      const [jobsPayload, barPayload] = await Promise.all([
        workflowJson(`/api/bulk/jobs?${query}`, c.signal, onSessionExpired),
        workflowJson('/api/bulk/bar', c.signal, onSessionExpired),
      ])
      const jobs = parseJobList(jobsPayload); const bar = parseBar(barPayload)
      c.signal.throwIfAborted()
      update({ jobs, bar, status: 'ready' })
    } catch (error) { fail(error, c) }
  }

  const readCycles = async (after?: string) => {
    const c = begin()
    try {
      const query = new URLSearchParams({ limit: '50' }); if (after) query.set('after', after)
      const page = parseReconciliationList(await workflowJson(`/api/reconciliation/cycles?${query}`, c.signal, onSessionExpired), after)
      c.signal.throwIfAborted()
      const available = page.rows.filter(cycle => !cycle.closed_at && cycle.walks.some(walk => walk.allowed_operations.includes('scan')))
      update({ cycles: after ? [...current.current.cycles, ...available] : available, cycleCursor: page.nextCursor, status: 'ready' })
    } catch (error) { fail(error, c) }
  }

  const readDetail = async (jobId: string) => {
    const c = begin()
    update({ mode: 'detail', detail: null, outcomes: [], stageAction: null, values: {} })
    try {
      const detail = parseJobDetail(await workflowJson(`/api/bulk/jobs/${encodeURIComponent(jobId)}`, c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ detail, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  const readResults = async () => {
    const s = current.current
    if (!s.detail) return
    const c = begin()
    update({ mode: 'rows', outcomes: [] })
    try {
      const outcomes = parseOutcomes(await workflowJson(`/api/bulk/jobs/${encodeURIComponent(s.detail.job.jobId)}/results`, c.signal, onSessionExpired))
      c.signal.throwIfAborted(); update({ outcomes, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readList(); return () => active.current?.abort() }, [])

  const post = async (path: string, body: unknown, after: () => Promise<void> | void) => {
    if (saving.current) return
    saving.current = true; const c = begin('saving')
    try {
      await workflowJson(path, c.signal, onSessionExpired, { csrfToken, body: JSON.stringify(body) })
      c.signal.throwIfAborted()
      saving.current = false
      await after()
    } catch (error) { saving.current = false; fail(error, c) }
  }

  const approve = async () => {
    const s = current.current, dry = s.detail?.dryRuns.at(-1);
    if (!s.detail?.canApproveOverride || !dry) return;
    await post(`/api/bulk/jobs/${encodeURIComponent(s.detail.job.jobId)}/override`,
      { dry_run_id: dry.dryRunId, reason: String(s.values.reason ?? '') }, () => readDetail(s.detail!.job.jobId));
  }

  const upload = async () => {
    const s = current.current
    const jobId = String(s.values.job_id ?? '').trim()
    const fileDigest = String(s.values.file_digest ?? '').trim()
    const operationType = String(s.values.operation_type ?? '')
    const operation = String(s.values.transfer_operation ?? '')
    const locationId = String(s.values.scope_location_id ?? '')
    const scanning = operationType === 'Reconciliation scan results'
    const selectedCycle = s.cycles.find(cycle => cycle.cycle_id === s.values.scope_cycle_id)
    const intake = operationType === INTAKE, orderId = String(s.values.scope_order_id ?? '').trim().toLowerCase()
    const command = BULK_COMMAND_TEMPLATES[operationType] ? commandScope(operationType, String(s.values.scope_command ?? '')) : undefined
    if (command === null) { update({ status: 'error', message: 'Enter the product or choose the operation this upload carries.' }); return }
    if (intake && (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(orderId) || !s.locations.some(location => location.location_id === locationId))) {
      update({ status: 'error', message: 'Enter the approved purchase order ID and choose its receiving site.' }); return
    }
    if (!intake && !command && (scanning ? !selectedCycle?.walks.some(walk => walk.location_id === locationId && walk.allowed_operations.includes('scan'))
      : !['transfer_dispatch', 'transfer_receive'].includes(operation) || !s.locations.some(location => location.location_id === locationId))) {
      update({ status: 'error', message: scanning ? 'Choose an open cycle and an available site walk assigned to you.' : 'Choose a transfer direction and site.' }); return
    }
    const declaredScope = command ? command.declaredScope : JSON.stringify(intake ? { order_id: orderId, location_id: locationId } : scanning ? { cycle_id: selectedCycle!.cycle_id, location_id: locationId } : { operation, location_id: locationId })
    const naturalKeyColumn = command ? command.naturalKeyColumn : scanning || intake ? 'serial_number' : 'asset_id'
    if (!jobId || !fileDigest || !operationType || !declaredScope || !naturalKeyColumn) {
      update({ status: 'error', message: 'Every field except drive class is required for an upload.' }); return
    }
    const driveClass = String(s.values.drive_class ?? '') || null
    await post('/api/bulk/jobs', {
      job_id: jobId, file_digest: fileDigest, operation_type: operationType, declared_scope: declaredScope,
      natural_key_column: naturalKeyColumn, idempotency_key: crypto.randomUUID(), drive_class: driveClass,
    }, async () => { update({ message: 'The job was recorded.' }); await readDetail(jobId) })
  }

  const advance = async () => {
    const s = current.current
    if (!s.detail || !s.stageAction) return
    const jobId = s.detail.job.jobId
    try {
      if (s.stageAction === 'parse') {
        const mapping = parseJson(String(s.values.column_mapping_json ?? ''), 'the column mapping')
        if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) throw new Error('The column mapping must be a JSON object.')
        const naturalKeyColumn = s.detail.job.naturalKeyColumn
        if (!naturalKeyColumn) throw new Error('Name the natural-key column.')
        await post(`/api/bulk/jobs/${encodeURIComponent(jobId)}/parse`, { column_mapping: mapping, natural_key_column: naturalKeyColumn },
          () => readDetail(jobId))
      } else if (s.stageAction === 'validate') {
        await post(`/api/bulk/jobs/${encodeURIComponent(jobId)}/validate`, { rows: rowsFrom(s.values) }, () => readDetail(jobId))
      } else if (s.stageAction === 'dry_run') {
        await post(`/api/bulk/jobs/${encodeURIComponent(jobId)}/dry-run`,
          { rows: rowsFrom(s.values) }, () => readDetail(jobId))
      } else if (s.stageAction === 'confirm') {
        const dryRunId = String(s.values.dry_run_id ?? '')
        const writtenReason = String(s.values.written_reason ?? '').trim()
        if (!dryRunId) throw new Error('Choose the dry run being confirmed.')
        if (!writtenReason) throw new Error('A written reason is required to confirm.')
        await post(`/api/bulk/jobs/${encodeURIComponent(jobId)}/confirm`, { dry_run_id: dryRunId, written_reason: writtenReason }, () => readDetail(jobId))
      } else if (s.stageAction === 'execute') {
        await post(`/api/bulk/jobs/${encodeURIComponent(jobId)}/execute`, { rows: rowsFrom(s.values) }, () => readDetail(jobId))
      }
    } catch (error) {
      update({ status: 'error', message: error instanceof Error ? error.message : 'Check the stage fields.' })
    }
  }

  const failures = async () => {
    const s = current.current
    if (!s.detail) return
    const c = begin('saving')
    try {
      const csv = await fetchCsv(`/api/bulk/jobs/${encodeURIComponent(s.detail.job.jobId)}/failures.csv`, c.signal, onSessionExpired)
      c.signal.throwIfAborted()
      downloadCsv(`bulk-${s.detail.job.jobId}-failures.csv`, csv)
      update({ status: 'ready', message: 'The failures file was downloaded. Re-uploading it creates a new job.' })
    } catch (error) { fail(error, c) }
  }

  const onAction = (id: string) => {
    const s = current.current
    if (saving.current || s.status === 'loading') return
    if (id === 'new-job' && canOperate) {
      const c = begin()
      update({ mode: 'new', values: { operation_type: 'Asset transfer between sites', natural_key_column: 'asset_id', transfer_operation: 'transfer_dispatch' }, locations: [], message: '' })
      void workflowJson('/api/intake/locations', c.signal, onSessionExpired).then(payload => {
        c.signal.throwIfAborted(); update({ locations: parseLocations(payload), status: 'ready' })
      }).catch(error => fail(error, c))
      return
    }
    if (id === 'more-cycles' && s.cycleCursor) { void readCycles(s.cycleCursor); return }
    if (id === 'approve-override' && s.detail?.canApproveOverride) { update({ mode:'approve', values:{}, status:'ready', message:'' }); return }
    if (id === 'submit-override') { void approve(); return }
    if (id === 'submit-upload') { void upload(); return }
    if (id === 'submit-stage') { void advance(); return }
    if (id === 'results') { void readResults(); return }
    if (id === 'failures-csv') { void failures(); return }
    if (id === 'retry-read') {
      if (s.mode === 'detail' && s.detail) void readDetail(s.detail.job.jobId)
      else if (s.mode === 'rows') void readResults()
      else void readList(s.pageIndex, s.cursors)
      return
    }
    if (id === 'next' && s.jobs?.nextCursor) { void readList(s.pageIndex + 1, [...s.cursors.slice(0, s.pageIndex + 1), s.jobs.nextCursor]); return }
    if (id === 'previous' && s.pageIndex > 0) { void readList(s.pageIndex - 1, s.cursors); return }
    if (id.startsWith('stage:') && s.detail) {
      const stage = id.slice('stage:'.length) as BulkStage
      active.current?.abort()
      update({ mode: 'stage', stageAction: stage, values: { natural_key_column: s.detail.job.naturalKeyColumn }, status: 'ready', message: '' })
    }
  }

  const s = state
  const detail = s.detail
  const actions: ContentAction[] = []
  if (s.mode === 'list') {
    if (canOperate) actions.push(action('new-job', 'Record an upload', true))
    if (s.pageIndex > 0) actions.push(action('previous', 'Previous page'))
    if (s.jobs?.nextCursor) actions.push(action('next', 'Next page'))
  }
  if (s.mode === 'detail' && detail) {
    const next = nextStage(detail.currentStage)
    if (canOperate && next && WIRED.includes(detail.job.operationType)) actions.push(action(`stage:${next}`, `${STAGE_LABELS[next]} this job`, true))
    const dry = detail.dryRuns.at(-1);
    if (detail.canApproveOverride && exceedsBar(dry, detail.bar) && ['dry_run','confirm'].includes(detail.currentStage ?? '')) actions.push(action('approve-override','Approve above-limit batch'));
    if (canOperate && detail.currentStage === 'dry_run') actions.push(action('stage:dry_run','Create fresh dry run'));
    actions.push(action('results', 'Row outcomes'), action('failures-csv', 'Download failures CSV'))
  }
  if (s.mode === 'approve') actions.push(action('submit-override','Record approval',true));
  if (s.mode === 'new') {
    actions.push(action('submit-upload', 'Record upload', true))
    if (s.values.operation_type === 'Reconciliation scan results' && s.cycleCursor) actions.push(action('more-cycles', 'Load more cycles'))
  }
  if (s.mode === 'stage') actions.push(action('submit-stage', s.stageAction ? `Run ${STAGE_LABELS[s.stageAction].toLowerCase()}` : 'Run stage', true))
  if (s.status === 'error') actions.push(action('retry-read', 'Retry read'))

  let sections: ContentSection[] = []
  if (s.mode === 'approve' && detail) {
    const dry = detail.dryRuns.at(-1);
    sections = [{ id:'bulk-approval',title:'FinanceLead approval',description:`Approve only dry run ${dry?.dryRunId}: ${dry?.blastRadiusCount} of ${dry?.addressedScopeCount} addressed assets. Policy and scope changes require a fresh approval. IT executes separately.`,
      fields:[field(s.values,'reason','Approval reason','textarea',{required:true})] }];
  } else if (s.mode === 'new') {
    sections = [{
      id: 'bulk-upload', title: 'Record an upload', description: BULK_COMMAND_TEMPLATES[String(s.values.operation_type)] ? BULK_COMMAND_TEMPLATES[String(s.values.operation_type)]!.help : s.values.operation_type === INTAKE ? 'Natural key: normalized serial_number. Each row is one first-receipt command for this approved order: its line, the unit you physically observed, the capture date and time, confirmed fields and the receipt document. The share is measured against every unit still awaited at the site.' : s.values.operation_type === 'Reconciliation scan results' ? 'Natural key: normalized serial_number. Each row must contain your actual observation time, explicit physical presence and custodian check. Only eligible assets in this cycle and site can be scanned in bulk. Unknown assets use the individual observation form.' : 'Natural key: asset_id. The upload is the file digest and declared scope; rows enter at validate.',
      fields: [
        field(s.values, 'job_id', 'Job ID', 'text', { required: true, help: 'The identifier this job is known by.' }),
        field(s.values, 'file_digest', 'File digest', 'text', { required: true }),
        field(s.values, 'operation_type', 'Operation type', 'select', { required: true, options: OPERATION_TYPES.filter(value => WIRED.includes(value)).map((value) => ({ value, label: value })) }),
        ...(BULK_COMMAND_TEMPLATES[String(s.values.operation_type)] ? [
          BULK_COMMAND_TEMPLATES[String(s.values.operation_type)]!.scope === 'product_id'
            ? field(s.values, 'scope_command', 'Software product ID', 'text', { required: true, help: 'Every row must name this product.' })
            : field(s.values, 'scope_command', 'Operation', 'select', { required: true, options: [{ value: '', label: 'Choose one operation' },
              ...Object.keys(BULK_COMMAND_TEMPLATES[String(s.values.operation_type)]!.keys).map(value => ({ value, label: value }))] }),
        ] : s.values.operation_type === INTAKE ? [
          field(s.values, 'scope_order_id', 'Purchase order ID', 'text', { required: true, help: 'The approved order from Procurement. Rows for any other order are refused.' }),
          field(s.values, 'scope_location_id', 'Site', 'select', { required: true, options: [{ value: '', label: 'Choose the receiving site' }, ...s.locations.map(location => ({ value: location.location_id, label: `${location.name} · ${location.city}` }))] }),
        ] : s.values.operation_type === 'Reconciliation scan results' ? [
          field(s.values, 'scope_cycle_id', 'Reconciliation cycle', 'select', { required: true, options: [{ value: '', label: 'Choose an open cycle' }, ...s.cycles.map(cycle => ({ value: cycle.cycle_id, label: `${cycle.cycle_id} · ${cycle.scope.sites.map(site => cycle.scope.asset_filter.site_names[site]).join(', ')}` }))], help: 'Only open cycles with a site walk assigned to you are available.' }),
          field(s.values, 'scope_location_id', 'Site', 'select', { required: true, options: [{ value: '', label: 'Choose an open site walk' }, ...(s.cycles.find(cycle => cycle.cycle_id === s.values.scope_cycle_id)?.walks ?? []).filter(walk => walk.allowed_operations.includes('scan')).map(walk => ({ value: walk.location_id, label: walk.name }))] }),
        ] : [
          field(s.values, 'transfer_operation', 'Transfer direction', 'select', { required: true, options: [{ value: 'transfer_dispatch', label: 'Dispatch from site' }, { value: 'transfer_receive', label: 'Receive at site' }] }),
          field(s.values, 'scope_location_id', 'Site', 'select', { required: true, options: s.locations.map(location => ({ value: location.location_id, label: `${location.name} · ${location.city}` })) }),
        ]),
        field(s.values, 'drive_class', 'Drive class', 'select', { options: [{ value: '', label: 'Not a drive' }, ...DRIVE_CLASSES.map((value) => ({ value, label: value }))] }),
      ],
    }]
  } else if (s.mode === 'stage' && s.stageAction === 'parse') {
    sections = [{
      id: 'bulk-parse', title: 'Parse', description: `Bind the upload columns to job fields. Natural key: ${detail?.job.naturalKeyColumn ?? ''}.`,
      fields: [
        field(s.values, 'column_mapping_json', 'Column mapping (JSON object)', 'textarea', { required: true, help: '{"source column": "job field"}' }),
      ],
    }]
  } else if (s.mode === 'stage' && s.stageAction === 'validate') {
    sections = [{
      id: 'bulk-validate', title: 'Validate', description: 'Submit the parsed rows for validation.',
      fields: [field(s.values, 'rows_json', 'Rows (JSON array)', 'textarea', { required: true })],
    }]
  } else if (s.mode === 'stage' && s.stageAction === 'dry_run') {
    sections = [{
      id: 'bulk-dry-run', title: 'Dry run', description: 'Preview the changes. The current site records determine the scope count and comparison time.',
      fields: [
        field(s.values, 'rows_json', 'Rows (JSON array)', 'textarea', { required: true }),
      ],
    }]
  } else if (s.mode === 'stage' && s.stageAction === 'confirm' && detail) {
    sections = [{
      id: 'bulk-confirm', title: 'Confirm', description: 'Confirm a retained dry run with a written reason.',
      fields: [
        field(s.values, 'dry_run_id', 'Dry run', 'select', {
          required: true,
          options: detail.dryRuns.map((run) => ({ value: run.dryRunId, label: `${run.dryRunId.slice(0, 8)} · computed ${run.computedAt.slice(0, 19)}` })),
        }),
        field(s.values, 'written_reason', 'Written reason', 'textarea', { required: true }),
      ],
    }]
  } else if (s.mode === 'stage' && s.stageAction === 'execute') {
    sections = [{
      id: 'bulk-execute', title: 'Execute', description: 'Execute the confirmed payload. Rows must match the confirmed natural keys exactly; a changed payload is refused.',
      fields: [field(s.values, 'rows_json', 'Rows (JSON array)', 'textarea', { required: true })],
    }]
  }

  const latestDryRun = detail?.dryRuns.at(-1) ?? null
  const facts = s.mode === 'detail' && detail ? [
    { label: 'Job ID', value: detail.job.jobId },
    { label: 'Operation type', value: detail.job.operationType },
    { label: 'Declared scope', value: detail.job.declaredScope },
    { label: 'Natural-key column', value: detail.job.naturalKeyColumn },
    { label: 'Drive class', value: detail.job.driveClass ?? 'Not a drive' },
    { label: 'File digest', value: detail.job.fileDigest },
    { label: 'Uploaded by', value: detail.job.actor },
    { label: 'Current stage', value: detail.currentStage ? STAGE_LABELS[detail.currentStage] : 'Not stamped' },
    { label: 'Row outcomes', value: outcomeSummary(detail.outcomeCounts) },
    { label: 'Blast-radius bar', value: barLabel(detail.bar) },
    ...(detail.parse ? [
      { label: 'Parsed natural-key column', value: detail.parse.naturalKeyColumn },
      { label: 'Parsed column mapping', value: JSON.stringify(detail.parse.columnMapping) },
    ] : []),
    ...(latestDryRun ? [
      { label: 'Latest dry run', value: `created ${latestDryRun.nCreated} · updated ${latestDryRun.nUpdated} · unchanged ${latestDryRun.nUnchanged} · skipped ${latestDryRun.nSkipped} · rejected ${latestDryRun.nRejected}` },
      { label: 'Blast radius', value: latestDryRun.blastRadiusShare
        ? `${latestDryRun.blastRadiusShare.numerator} of ${latestDryRun.blastRadiusShare.denominator} addressed rows`
        : BULK_COMMAND_TEMPLATES[detail.job.operationType]
          ? `${latestDryRun.blastRadiusCount} rows; the eligible population for this operation type is undecided, so the job cannot be confirmed`
          : `${latestDryRun.blastRadiusCount} rows; addressed scope not recorded` },
      { label: 'Scope as at', value: latestDryRun.scopeAsAt },
    ] : []),
    ...detail.confirms.map((confirm) => ({ label: `Confirm ${confirm.confirmId.slice(0, 8)}`, value: `${confirm.confirmer}: ${confirm.writtenReason}` })),
    ...detail.overrides.map((override) => ({ label: `Approval ${override.overrideId.slice(0, 8)}`, value: `${override.actor}: ${override.reason} · dry run ${override.dryRunId || 'legacy, unbound'}` })),
    ...(latestDryRun?.rowDiff.map(row => ({label:`${row.naturalKey} · ${row.outcome}`,value:JSON.stringify({before:row.before,after:row.after,reason:row.reason})})) ?? []),
    { label: 'Computed at', value: detail.computedAt },
    { label: 'People feed as of', value: detail.peopleFeedAsOf },
  ] : []

  const events = s.mode === 'detail' && detail
    ? detail.stages.map((stage) => ({
        id: `${stage.toStage}-${stage.stampedAt}`,
        label: `${stage.fromStage ? STAGE_LABELS[stage.fromStage] : 'Start'} → ${STAGE_LABELS[stage.toStage]}`,
        detail: `by ${stage.actor}`,
        at: stage.stampedAt,
      }))
    : []

  return React.createElement(RecordContent, {
    view: s.mode === 'list' || s.mode === 'rows' ? 'list' : s.mode === 'new' || s.mode === 'stage' || s.mode === 'approve' ? 'form' : 'detail',
    title: s.mode === 'approve' ? 'Approve above-limit batch' : s.mode === 'new' ? 'Record an upload'
      : s.mode === 'stage' && s.stageAction ? STAGE_LABELS[s.stageAction]
        : s.mode === 'detail' && detail ? detail.job.jobId
          : s.mode === 'rows' ? 'Row outcomes' : 'Bulk jobs',
    subtitle: s.mode === 'list'
      ? `Uploads, drives and standing jobs. ${s.bar ? barLabel(s.bar) : ''}`
      : s.mode === 'rows' ? `${s.outcomes.length} row outcomes.` : '',
    status: s.status, message: s.message,
    columns: s.mode === 'rows'
      ? ['Natural key', 'Stage', 'Outcome', 'Reason', 'Recorded']
      : ['Job', 'Operation', 'Drive class', 'Stage', 'Outcomes'],
    openText: s.mode === 'rows' ? 'Row' : 'Open job',
    emptyMessage: s.mode === 'rows' ? 'No row outcomes are recorded for this job yet.' : 'No bulk jobs were returned.',
    rows: s.mode === 'rows'
      ? s.outcomes.map((row) => ({ id: row.outcomeId,
          cells: [row.naturalKeyValue, row.producedByStage, row.outcome, row.reason ?? '—', row.recordedAt.slice(0, 19)] as const }))
      : (s.jobs?.jobs ?? []).map((job) => ({ id: job.jobId,
          cells: [job.jobId, job.operationType, job.driveClass ?? '—',
            job.currentStage ? STAGE_LABELS[job.currentStage] : 'Not stamped', outcomeSummary(job.outcomeCounts)] as const })),
    facts, events, sections, actions,
    onOpenRecord: s.mode === 'list' ? (id) => { void readDetail(id) } : undefined,
    onAction,
    onFieldChange: (id, value) => {
      if (saving.current) return
      const values = { ...current.current.values, [id]: value }
      if (id === 'operation_type' || id === 'scope_cycle_id') values.scope_location_id = ''
      if (id === 'operation_type') { values.scope_cycle_id = ''; values.scope_command = '' }
      update({ values, message: '' })
      if (id === 'operation_type' && value === 'Reconciliation scan results') void readCycles()
    },
    onSubmit: s.mode === 'approve' ? approve : s.mode === 'new' ? upload : s.mode === 'stage' ? advance : undefined,
    onBack: s.mode === 'stage' || s.mode === 'rows' || s.mode === 'approve' ? () => { if (detail) void readDetail(detail.job.jobId) }
      : s.mode !== 'list' && !saving.current ? () => { void readList(current.current.pageIndex, current.current.cursors) } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readList(s.pageIndex, s.cursors) }
      : s.mode === 'detail' && detail ? () => { void readDetail(detail.job.jobId) } : undefined,
  })
}
