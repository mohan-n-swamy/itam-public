/** DTO parsing and labels for ReportWorkspace (S37). Parsers refuse malformed
 * payloads rather than render them; a report that cannot be confirmed is a
 * read failure, never a guessed figure. */

import { calendarDate, instant, object, WorkflowError } from './workflow-api'

export type CatalogueEntry = { report_code: string; question: string; native_slices: string[]; availability: 'computable' | 'omitted'; omission_reason: string | null }
export type SliceRow = { saved_slice_id: string; name: string; created_at: string }
export type ReportEvidenceRow = { id: string; kind: string; fields: Record<string, string | number | null> }
export type ReportFigure = { metric?: { value: number; unit: 'seconds' | 'percent' | 'percentage_points'; label: string } | null; key: string; count: number | null; amount_paise: string | null; currency: string | null; computed_at: string; evidence_refs: string[] }
export type ReportOmission = { marker: string; reason: string }
export type ReportResultView = { computed_at?: string; scope_label?: string; report_code: string; as_of: string; figures: ReportFigure[]; omissions: ReportOmission[] }
export type DrilldownView = { evidence_rows?: ReportEvidenceRow[]; total: number; truncated: boolean; members: { asset_id: string; asset_tag: string | null; serial_number: string | null; model: string | null; state_code: number | null }[] }

export const SLICE_DIMENSIONS = ['city', 'location', 'department', 'cost_centre', 'asset_class', 'model_sku', 'software_product', 'status', 'time', 'vendor'] as const

export type SliceDimensionInput = { dimension: string; value: string }

/** Parses the slice-dimensions JSON array the run and save-slice forms accept.
 * Throws on anything malformed: a filter the service never saw must not become
 * a silently ignored one. Empty input is the stated no-dimension slice. */
export function parseSliceDimensions(raw: string): SliceDimensionInput[] {
  const parsed: unknown = JSON.parse(raw.trim() || '[]')
  if (!Array.isArray(parsed)) throw new Error('bad')
  return parsed.map((entry): SliceDimensionInput => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('bad')
    const row = entry as Record<string, unknown>
    const dimension = String(row.dimension ?? ''); const value = String(row.value ?? '').trim()
    if (!(SLICE_DIMENSIONS as readonly string[]).includes(dimension) || !value) throw new Error('bad')
    return { dimension, value }
  })
}

export const sliceDimensionsHelp = `Dimensions must be a JSON array like [{"dimension":"city","value":"Bengaluru"}] using: ${SLICE_DIMENSIONS.join(', ')}.`

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

export function parseCatalogue(payload: unknown): CatalogueEntry[] {
  return list(object(payload).reports).map((entry): CatalogueEntry => {
    const row = object(entry)
    return {
      report_code: text(row.report_code),
      question: text(row.question),
      native_slices: list(row.native_slices).map(text),
      availability: row.availability === 'computable' ? 'computable' : 'omitted',
      omission_reason: typeof row.omission_reason === 'string' ? row.omission_reason : null,
    }
  }).filter((entry) => /^R\d+$/.test(entry.report_code))
}

export function parseSlices(payload: unknown): SliceRow[] {
  return list(object(payload).slices).map((entry): SliceRow => {
    const row = object(entry)
    return { saved_slice_id: text(row.saved_slice_id), name: text(row.name), created_at: text(row.created_at) }
  }).filter((entry) => entry.saved_slice_id.length > 0)
}

export function parseReportResult(payload: unknown): ReportResultView {
  const row = object(payload)
  if (!/^R\d+$/.test(text(row.report_code)) || !calendarDate(text(row.as_of))) throw new Error('The report result was incomplete. Run it again.')
  return {
    computed_at: instant(row.computed_at) ? row.computed_at : undefined,
    scope_label: row.slice && Array.isArray(object(row.slice).dimensions) ? (object(row.slice).dimensions as unknown[]).map(d => { const value = object(d); return `${text(value.dimension)}=${text(value.value)}` }).join('; ') || 'All records (no dimensions)' : undefined,
    report_code: text(row.report_code),
    as_of: text(row.as_of),
    figures: list(row.figures).map((figure): ReportFigure => {
      const f = object(figure)
      return {
        key: text(f.key),
        metric: parseMetric(f.metric),
        count: typeof f.count === 'number' ? f.count : null,
        amount_paise: typeof f.amount_paise === 'string' ? f.amount_paise : null,
        currency: typeof f.currency === 'string' ? f.currency : null,
        computed_at: instant(f.computed_at) ? f.computed_at : '',
        evidence_refs: list(f.evidence_refs).map(text),
      }
    }),
    omissions: list(row.omissions).map((omission): ReportOmission => {
      const o = object(omission)
      return { marker: text(o.marker), reason: text(o.reason) }
    }),
  }
}

function parseMetric(value: unknown): ReportFigure['metric'] {
  if (value === null || value === undefined) return null
  const metric = object(value)
  if (typeof metric.value !== 'number' || !Number.isFinite(metric.value) || !['seconds', 'percent', 'percentage_points'].includes(String(metric.unit)) || typeof metric.label !== 'string') throw Error('Invalid report metric')
  return metric as NonNullable<ReportFigure['metric']>
}

export function parseDrilldown(payload: unknown): DrilldownView {
  const row = object(payload)
  return {
    total: typeof row.total === 'number' ? row.total : 0,
    truncated: row.truncated === true,
    evidence_rows: row.evidence_rows === undefined ? undefined : list(row.evidence_rows).map(raw => {
      const evidence = object(raw), fields = object(evidence.fields)
      if (typeof evidence.id !== 'string' || !['cycle', 'request_stage', 'audit_event', 'licence_pool', 'licence_seat', 'wipe_event', 'role_grant', 'exception_row', 'renewal_period', 'work_profile', 'ladder_verdict', 'service_failure_event', 'finance_budget_line', 'finance_spend_manifest', 'finance_spend_attribution', 'asset_acquisition', 'exit_recovery_device', 'exit_recovery_seat', 'asset_replacement_due', 'catalog_sku_price'].includes(String(evidence.kind))
        || Object.values(fields).some(value => value !== null && typeof value !== 'string' && (typeof value !== 'number' || !Number.isFinite(value)))) throw Error('Invalid report evidence')
      return { id: evidence.id, kind: String(evidence.kind), fields: fields as ReportEvidenceRow['fields'] }
    }),
    members: list(row.members).map((member) => {
      const m = object(member)
      return {
        asset_id: text(m.asset_id),
        asset_tag: typeof m.asset_tag === 'string' ? m.asset_tag : null,
        serial_number: typeof m.serial_number === 'string' ? m.serial_number : null,
        model: typeof m.model === 'string' ? m.model : null,
        state_code: typeof m.state_code === 'number' ? m.state_code : null,
      }
    }),
  }
}

/** Triggers a browser download of a CSV response body. */
export function downloadCsv(filename: string, body: string): void {
  const url = URL.createObjectURL(new Blob([body], { type: 'text/csv' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

/** workflowJson for text/csv responses: same session/expiry handling, but the
 * body is text. Used by every export endpoint in this lane. */
export async function fetchCsv(path: string, signal: AbortSignal, onSessionExpired?: () => void,
  write?: { csrfToken: string; body: string }): Promise<string> {
  if (write && !write.csrfToken.trim()) throw new WorkflowError(403, 'missing_csrf', 'Sign in again before saving.')
  const response = await fetch(path, {
    method: write ? 'POST' : 'GET', signal, cache: 'no-store',
    headers: { accept: 'text/csv', ...(write ? { 'content-type': 'application/json', 'x-csrf-token': write.csrfToken } : {}) },
    ...(write ? { body: write.body } : {}),
  })
  signal.throwIfAborted()
  if (response.status === 401) onSessionExpired?.()
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const code = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof (payload as Record<string, unknown>).error === 'string'
      ? (payload as { error: string }).error : 'unavailable'
    const message = response.status === 403 ? 'You cannot perform this action. Reload to see your current access.'
      : response.status === 404 ? 'The record was not found.'
        : 'The export could not be confirmed. Retry the same attempt.'
    throw new WorkflowError(response.status, code, message)
  }
  return response.text()
}

export const figureValue = (figure: ReportFigure): string =>
  figure.amount_paise !== null && figure.currency !== null
    ? `${figure.amount_paise} paise ${figure.currency}`
    : figure.metric ? `${figure.metric.value} ${figure.metric.unit === 'percent' ? '%' : figure.metric.unit === 'percentage_points' ? 'percentage points' : 'seconds'} · ${figure.metric.label}${figure.count === null ? '' : ` · ${figure.count} observations`}`
      : figure.count !== null ? String(figure.count) : 'Not computed'

/** Human label for the service's opaque JSON-array drill key. The raw key
 * remains the action id and request value; legacy or malformed keys display
 * unchanged rather than being guessed. */
export function figureLabel(key: string): string {
  try {
    const values: unknown = JSON.parse(key)
    return Array.isArray(values) && values.length > 0 && values.every((value) => typeof value === 'string')
      ? values.join(' · ')
      : key
  } catch { return key }
}
