/** DTO parsing and labels for BulkWorkspace (S39). Every stage read is parsed
 * defensively; the blast-radius bar renders the published policy value or the
 * N58 refusal text verbatim — never an invented number. */

import { object } from './workflow-api'

export const STAGES = ['upload', 'parse', 'validate', 'dry_run', 'confirm', 'execute', 'result', 'halted'] as const
export type BulkStage = (typeof STAGES)[number]
export const STAGE_LABELS: Record<BulkStage, string> = {
  upload: 'Upload', parse: 'Parse', validate: 'Validate', dry_run: 'Dry run',
  confirm: 'Confirm', execute: 'Execute', result: 'Result', halted: 'Halted',
}
export const OPERATION_TYPES = [
  'Asset intake against a PO', 'Invoice and document attachment', 'Reconciliation scan results',
  'Seat assignment for a team', 'Seat reclaim after a restructure', 'Budget lines for a quarter',
  'Sponsored non-HR people', 'Asset transfer between sites', 'SKU and catalogue definitions',
  'Vendor and contract records',
] as const
export const DRIVE_CLASSES = ['reconciliation drive', 'legacy import', 'standing job'] as const

/** Command-backed bulk types: each row is the owning single-item command. The
 * scope is one product or one operation; `keys` names the natural-key column. */
export type BulkCommandTemplate = { scope: 'product_id' | 'operation'; keys: Record<string, string>; help: string }
export const BULK_COMMAND_TEMPLATES: Record<string, BulkCommandTemplate> = {
  'Seat assignment for a team': { scope: 'product_id', keys: { product_id: 'person_id' },
    help: 'Natural key: person_id. Each row is a manual_seat_entry or assign_seat command carrying its own approved request_id. Seats are never issued without that request.' },
  'Seat reclaim after a restructure': { scope: 'product_id', keys: { product_id: 'person_id' },
    help: 'Natural key: person_id. Each row is a reclaim_seat command with its evidence. Active holders and unverified provider removal are refused per row.' },
  'Sponsored non-HR people': { scope: 'operation', keys: { register: 'idempotency_key', activate: 'sponsored_person_id', deactivate: 'sponsored_person_id', manual_leaver: 'sponsored_person_id' },
    help: 'Each row is one sponsored-person command. Registration rows are keyed by their idempotency_key; state rows by sponsored_person_id.' },
  'SKU and catalogue definitions': { scope: 'operation', keys: { sku_retire: 'sku_code', sku_version: 'sku_code', sku_upgradeability: 'sku_code', grade_rule: 'grade_code' },
    help: 'Each row is one catalogue command. Hardware catalogue writes stay refused until an authoriser is named; the refusal is shown per row.' },
  'Vendor and contract records': { scope: 'operation', keys: { vendor_create: 'legal_name', vendor_amend: 'vendor_id', vendor_transition: 'vendor_id',
    contract_create: 'reference', contract_cancel_inside: 'period_id', contract_cancel_outside: 'period_id' },
    help: 'Each row is one vendor or contract command. Purchase orders and receipts are not accepted here.' },
}
/** The declared scope and natural-key column for a command-backed upload, or null when the scope value is not one the type carries. */
export function commandScope(operationType: string, value: string): { declaredScope: string; naturalKeyColumn: string } | null {
  const template = BULK_COMMAND_TEMPLATES[operationType], scoped = value.trim()
  if (!template || !scoped || scoped.length > 64) return null
  const naturalKeyColumn = template.scope === 'product_id' ? template.keys.product_id : Object.hasOwn(template.keys, scoped) ? template.keys[scoped] : undefined
  return naturalKeyColumn ? { declaredScope: JSON.stringify({ [template.scope]: scoped }), naturalKeyColumn } : null
}

export type BulkBar =
  | { barPercent: number; status: 'published'; policyVersionId: string }
  | { barPercent: null; status: 'refused-unset'; reason: string }

export type BulkJobRow = {
  jobId: string; fileDigest: string; operationType: string; declaredScope: string
  naturalKeyColumn: string; driveClass: string | null; actor: string; idempotencyKey: string
  createdAt: string; recordedAt: string
}
export type BulkJobListEntry = BulkJobRow & { currentStage: BulkStage | null; outcomeCounts: Record<string, number> }
export type BulkJobListView = { jobs: BulkJobListEntry[]; nextCursor: string | null; computedAt: string; peopleFeedAsOf: string }
export type BulkStageRow = { fromStage: BulkStage | null; toStage: BulkStage; actor: string; stampedAt: string; recordedAt: string }
export type BulkDryRunView = {
  dryRunId: string; nCreated: number; nUpdated: number; nUnchanged: number; nSkipped: number; nRejected: number
  blastRadiusCount: number; addressedScopeCount: number; scopeAsAt: string; computedAt: string; recordedAt: string
  rowDiff: { naturalKey: string; outcome: string; before: unknown; after: unknown; reason: string }[]
  blastRadiusShare: { numerator: number; denominator: number } | null
}
export type BulkOutcomeRow = {
  outcomeId: string; producedByStage: string; naturalKeyValue: string; outcome: string; reason: string | null
  movementRowId: string | null; auditRowId: string | null; recordedAt: string
}
export type BulkJobDetailView = {
  job: BulkJobRow; currentStage: BulkStage | null
  stages: BulkStageRow[]
  parse: { columnMapping: Record<string, string>; naturalKeyColumn: string; recordedAt: string } | null
  dryRuns: BulkDryRunView[]
  confirms: { confirmId: string; dryRunId: string; confirmer: string; writtenReason: string; recordedAt: string }[]
  canApproveOverride: boolean
  overrides: { dryRunId: string; overrideId: string; actor: string; reason: string; recordedAt: string }[]
  outcomeCounts: Record<string, number>; bar: BulkBar; computedAt: string; peopleFeedAsOf: string
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '')
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const nullable = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null)
const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

function parseStage(value: unknown): BulkStage | null {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value) ? (value as BulkStage) : null
}

function parseCounts(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const counts: Record<string, number> = {}
  for (const [key, n] of Object.entries(value)) if (typeof n === 'number' && Number.isFinite(n)) counts[key] = n
  return counts
}

function parseJob(value: unknown): BulkJobRow {
  const j = object(value)
  if (!text(j.job_id)) throw new Error('The job record was incomplete. Reload and try again.')
  return {
    jobId: text(j.job_id), fileDigest: text(j.file_digest), operationType: text(j.operation_type),
    declaredScope: text(j.declared_scope), naturalKeyColumn: text(j.natural_key_column),
    driveClass: nullable(j.drive_class), actor: text(j.actor), idempotencyKey: text(j.idempotency_key),
    createdAt: text(j.created_at), recordedAt: text(j.recorded_at),
  }
}

export function parseBar(payload: unknown): BulkBar {
  const bar = object(object(payload).bar)
  if (bar.status === 'published' && typeof bar.bar_percent === 'number') {
    return { barPercent: bar.bar_percent, status: 'published', policyVersionId: text(bar.policy_version_id) }
  }
  return { barPercent: null, status: 'refused-unset', reason: text(bar.reason) || 'No published blast-radius bar exists.' }
}

/** The bar line: the published percentage, or the refusal exactly as returned. */
export function barLabel(bar: BulkBar): string {
  return bar.status === 'published'
    ? `Blast-radius bar: ${bar.barPercent}% of addressed scope (policy ${bar.policyVersionId})`
    : `Blast-radius bar: not set. ${bar.reason}`
}

/** Above the published limit only against a real denominator: an addressed scope of 0 is an absent population, never a share. */
export function exceedsBar(dry: Readonly<{ blastRadiusCount: number; addressedScopeCount: number }> | undefined, bar: BulkBar): boolean {
  return !!dry && bar.status === 'published' && bar.barPercent !== null && dry.addressedScopeCount > 0
    && dry.blastRadiusCount * 100 > bar.barPercent * dry.addressedScopeCount
}

export function parseJobList(payload: unknown): BulkJobListView {
  const row = object(payload)
  return {
    jobs: list(row.jobs).map((entry): BulkJobListEntry => {
      const e = object(entry)
      return { ...parseJob(e), currentStage: parseStage(e.current_stage), outcomeCounts: parseCounts(e.outcome_counts) }
    }),
    nextCursor: nullable(row.next_cursor),
    computedAt: text(row.computed_at),
    peopleFeedAsOf: text(row.people_feed_as_of),
  }
}

export function parseJobDetail(payload: unknown): BulkJobDetailView {
  const row = object(payload)
  const parseRow = row.parse === null || row.parse === undefined ? null : object(row.parse)
  const stages = list(row.stages).map((stage): BulkStageRow => {
    const s = object(stage)
    const toStage = parseStage(s.to_stage)
    if (!toStage) throw new Error('The stage trail was incomplete. Reload and try again.')
    return {
      fromStage: parseStage(s.from_stage), toStage, actor: text(s.actor),
      stampedAt: text(s.stamped_at), recordedAt: text(s.recorded_at),
    }
  })
  return {
    job: parseJob(row.job),
    // Detail carries the trail, not a denormalised current stage: the current
    // stage is the last stamp, or upload before the first stamp.
    currentStage: stages.length > 0 ? stages[stages.length - 1].toStage : 'upload',
    stages,
    parse: parseRow === null ? null : {
      columnMapping: Object.fromEntries(Object.entries(object(parseRow.column_mapping)).map(([key, value]) => [key, text(value)])),
      naturalKeyColumn: text(parseRow.natural_key_column), recordedAt: text(parseRow.recorded_at),
    },
    dryRuns: list(row.dry_runs).map((run): BulkDryRunView => {
      const r = object(run)
      const share = r.blast_radius_share === null || r.blast_radius_share === undefined ? null : object(r.blast_radius_share)
      return {
        rowDiff: list(r.row_diff).map(value => { const d = object(value); return { naturalKey:text(d.natural_key_value),outcome:text(d.outcome),before:d.before,after:d.after,reason:text(d.reason) } }),
        dryRunId: text(r.dry_run_id), nCreated: count(r.n_created), nUpdated: count(r.n_updated),
        nUnchanged: count(r.n_unchanged), nSkipped: count(r.n_skipped), nRejected: count(r.n_rejected),
        blastRadiusCount: count(r.blast_radius_count), addressedScopeCount: count(r.addressed_scope_count),
        scopeAsAt: text(r.scope_as_at), computedAt: text(r.computed_at), recordedAt: text(r.recorded_at),
        blastRadiusShare: share === null ? null : { numerator: count(share.numerator), denominator: count(share.denominator) },
      }
    }),
    confirms: list(row.confirms).map((confirm) => {
      const c = object(confirm)
      return {
        confirmId: text(c.confirm_id), dryRunId: text(c.dry_run_id), confirmer: text(c.confirmer),
        writtenReason: text(c.written_reason), recordedAt: text(c.recorded_at),
      }
    }),
    canApproveOverride: row.can_approve_override === true,
    overrides: list(row.overrides).map((override) => {
      const o = object(override)
      return { dryRunId: text(o.dry_run_id), overrideId: text(o.override_id), actor: text(o.actor), reason: text(o.reason), recordedAt: text(o.recorded_at) }
    }),
    outcomeCounts: parseCounts(row.outcome_counts),
    bar: parseBar(row),
    computedAt: text(row.computed_at), peopleFeedAsOf: text(row.people_feed_as_of),
  }
}

export function parseOutcomes(payload: unknown): BulkOutcomeRow[] {
  return list(object(payload).outcomes).map((row): BulkOutcomeRow => {
    const r = object(row)
    return {
      outcomeId: text(r.outcome_id), producedByStage: text(r.produced_by_stage), naturalKeyValue: text(r.natural_key_value),
      outcome: text(r.outcome), reason: nullable(r.reason), movementRowId: nullable(r.movement_row_id),
      auditRowId: nullable(r.audit_row_id), recordedAt: text(r.recorded_at),
    }
  })
}

/** The next pipeline stage this job can advance to, if any. */
export function nextStage(current: BulkStage | null): BulkStage | null {
  if (current === null) return null
  if (current === 'halted') return 'dry_run'
  const order: BulkStage[] = ['upload', 'parse', 'validate', 'dry_run', 'confirm', 'execute']
  const index = order.indexOf(current)
  return index >= 0 && index < order.length - 1 ? order[index + 1] : null
}

export const outcomeSummary = (counts: Record<string, number>): string =>
  Object.keys(counts).length === 0 ? 'No row outcomes recorded' : Object.entries(counts).map(([key, n]) => `${key} ${n}`).join(' · ')
