import type { ReconciliationCommand, ReconciliationReceipt } from '../../../../src/services/reconciliation-portal'
import { instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { estateShown, estateWhen } from './estate-read'
import type { CustodyContext } from './custody-content'
import type { AssetDisplayRow } from './S9AssetRegister'

export type { ReconciliationReceipt }
export type ReconciliationOperation = ReconciliationCommand['operation']
export type ReconciliationOptions = { sites: { location_id: string; name: string; city: string }[]; scanners: { person_id: string; first_name: string; last_name: string | null; company_email: string | null }[]; allowed_operations: 'open'[] }
export type ReconciliationWalk = { location_id: string; name: string; started: boolean; completed: boolean; observations: number | null; allowed_operations: ('walk_start' | 'walk_complete' | 'scan')[] }
export type ReconciliationCycle = { cycle_id: string; scope: { sites: string[]; asset_filter: { schema_version: 1; asset_ids: string[]; scanner_person_ids: string[]; site_names: Record<string, string>; site_cities: Record<string, string> } };
  window_start: string; window_end: string; opened_at: string; opened_by_person_id: string; closed_at: string | null; checklist_count: number; excluded_from_accuracy: number;
  matched_count: number; in_scope_count: number; covered_count: number; coverage_percent: number | null; allowed_operations: ('compute' | 'close')[]; publication_blockers: string[];
  accuracy: { status: 'policy_unavailable' | 'not_computed' | 'stale' | 'published'; policy: { version_id: string; minimum_coverage_percent: number } | null; accuracy_percent: number | null; report_id: string | null; computed_at: string | null };
  walks: ReconciliationWalk[]; observation_count: number; observations_truncated: boolean; open_discrepancy_count?: number }
export type ReconciliationPopulation = { cycle_id: string; asset_id: string; serial_normalised: string | null; expected_movement_id: string | null; state_code: number | null;
  location_id: string | null; expected_city: string | null; custodian_person_id: string | null; eligible_for_accuracy: boolean; exclusion_reason: 'unverified_custody' | 'missing_identity' | 'in_transit' | null; evidence_at: string | null }
export type ReconciliationObservation = { observation_id: string; cycle_id: string; observation_kind: 'scan' | 'holder_dispute'; serial_normalised: string; location_code: string;
  custodian_person_id: string | null; observed_at: string; recorded_at: string; idempotency_key: string }
export type ReconciliationDiscrepancy = { discrepancy_event_id: string; cycle_id: string; event_kind: 'raised'; observation_id: string | null; asset_id: string | null; discrepancy_type_code: number;
  discrepancy_type_alias: string; event_at: string; recorded_at: string; resolved: boolean; can_resolve: boolean; follow_up_status: 'seen_in_later_cycle' | 'awaiting_physical_finding' | null;
  later_finding: { observation_id: string; cycle_id: string; location_id: string; custodian_person_id: string | null; observed_at: string; scanner_person_id: string; cycle_closed_at: string | null } | null }
export type ReconciliationDetail = ReconciliationCycle & { population: ReconciliationPopulation[]; observations: ReconciliationObservation[]; discrepancies: ReconciliationDiscrepancy[] }
export type ReconciliationSelection = { assets: AssetDisplayRow[]; holderOptions: { value: string; label: string }[]; correction: CustodyContext | null }
export type SourceReconciliationRow = { staging_row_id: string; sheet_tab: string; sheet_row_number: number; asset_id: string | null; asset_tag: string | null; serial_number: string | null;
  vendor: string | null; assigned_to: string | null; employee_id: string | null; location: string | null; asset_status: string | null; issues: unknown; source_file_digest: string }
export const RECONCILIATION_LABELS: Record<ReconciliationOperation, string> = { open: 'Open reconciliation cycle', walk_start: 'Start site walk', walk_complete: 'Complete site walk', scan: 'Record physical observation',
  resolve: 'Link correcting movement', compute: 'Compute accuracy', close: 'Close reconciliation cycle' }
const fail = (): never => { throw Error('The reconciliation response was incomplete or inconsistent. Reload this cycle.') }
const text = (v: unknown): v is string => typeof v === 'string' && Boolean(v.trim())
const nullableText = (v: unknown) => v === null || text(v)
const nullableId = (v: unknown) => v === null || uuid(v)
const nullableInstant = (v: unknown) => v === null || instant(v)
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const percent = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100
const distinct = (values: readonly unknown[]) => new Set(values).size === values.length
const ids = (v: unknown, check: (x: unknown) => boolean) => Array.isArray(v) && v.length > 0 && v.every(check) && distinct(v)
const operations = (v: unknown, allowed: readonly string[]) => Array.isArray(v) && v.every(x => typeof x === 'string' && allowed.includes(x)) && distinct(v)

export function parseReconciliationOptions(value: unknown): ReconciliationOptions {
  const o = object(value)
  if (!Array.isArray(o.sites) || !Array.isArray(o.scanners) || !operations(o.allowed_operations, ['open'])) return fail()
  const sites = o.sites.map(value => { const s = object(value); if (!uuid(s.location_id) || !text(s.name) || !text(s.city)) return fail(); return s })
  const scanners = o.scanners.map(value => { const s = object(value); if (!text(s.person_id) || !text(s.first_name) || !nullableText(s.last_name) || !nullableText(s.company_email)) return fail(); return s })
  if (!distinct(sites.map(s => s.location_id)) || !distinct(scanners.map(s => s.person_id))) return fail()
  return o as ReconciliationOptions
}
export function parseReconciliationCycle(value: unknown, expectedId?: string): ReconciliationCycle {
  const r = object(value); const scope = object(r.scope); const filter = object(scope.asset_filter); const accuracy = object(r.accuracy)
  if (!uuid(r.cycle_id) || expectedId !== undefined && r.cycle_id !== expectedId || !instant(r.window_start) || !instant(r.window_end) || Date.parse(r.window_end) <= Date.parse(r.window_start) ||
    !instant(r.opened_at) || !text(r.opened_by_person_id) || !nullableInstant(r.closed_at) || !ids(scope.sites, uuid) || filter.schema_version !== 1 || !ids(filter.asset_ids, uuid) || !ids(filter.scanner_person_ids, text) ||
    !['checklist_count', 'excluded_from_accuracy', 'matched_count', 'in_scope_count', 'covered_count', 'observation_count'].every(k => count(r[k])) ||
    Number(r.excluded_from_accuracy) + Number(r.in_scope_count) !== r.checklist_count || Number(r.matched_count) > Number(r.covered_count) || Number(r.covered_count) > Number(r.in_scope_count) ||
    r.checklist_count !== (filter.asset_ids as unknown[]).length || !(r.coverage_percent === null || percent(r.coverage_percent)) ||
    (r.in_scope_count === 0 ? r.coverage_percent !== null : r.coverage_percent === null || Math.abs(Number(r.coverage_percent) - Number(r.covered_count) / Number(r.in_scope_count) * 100) > 1e-8) ||
    !operations(r.allowed_operations, ['compute', 'close']) || !Array.isArray(r.publication_blockers) || !r.publication_blockers.every(text) ||
    !['policy_unavailable', 'not_computed', 'stale', 'published'].includes(String(accuracy.status)) || !nullableId(accuracy.report_id) || !nullableInstant(accuracy.computed_at) ||
    (accuracy.report_id === null) !== (accuracy.computed_at === null) || !(accuracy.accuracy_percent === null || percent(accuracy.accuracy_percent)) ||
    typeof r.observations_truncated !== 'boolean' || r.observations_truncated !== (Number(r.observation_count) > 100) || !Array.isArray(r.walks)) return fail()
  const names = object(filter.site_names), cities = object(filter.site_cities)
  if (!(scope.sites as string[]).every(site => text(names[site]) && text(cities[site]))) return fail()
  if (accuracy.policy !== null) { const p = object(accuracy.policy); if (!text(p.version_id) || !percent(p.minimum_coverage_percent)) return fail() }
  if (accuracy.status === 'published' ? accuracy.policy === null || accuracy.report_id === null || accuracy.accuracy_percent === null : accuracy.accuracy_percent !== null) return fail()
  if ((accuracy.policy === null) !== (accuracy.status === 'policy_unavailable')) return fail()
  const walks = r.walks.map(value => { const w = object(value)
    if (!(scope.sites as unknown[]).includes(w.location_id) || w.name !== names[String(w.location_id)] || typeof w.started !== 'boolean' || typeof w.completed !== 'boolean' ||
      (w.started ? !count(w.observations) : w.observations !== null) || w.completed && !w.started || !operations(w.allowed_operations, ['walk_start', 'walk_complete', 'scan']) ||
      (w.completed || r.closed_at !== null) && (w.allowed_operations as unknown[]).length) return fail()
    return w })
  if (!distinct(walks.map(w => w.location_id)) || walks.length !== (scope.sites as unknown[]).length || r.open_discrepancy_count !== undefined && !count(r.open_discrepancy_count)) return fail()
  return r as ReconciliationCycle
}
export function parseReconciliationList(value: unknown, after?: string): { rows: ReconciliationCycle[]; nextCursor: string | null } {
  const p = object(value); if (!Array.isArray(p.rows) || !(p.next_cursor === null || uuid(p.next_cursor)) || p.next_cursor === after) return fail()
  const rows = p.rows.map(v => parseReconciliationCycle(v))
  if (!distinct(rows.map(r => r.cycle_id)) || rows.some(r => !count(r.open_discrepancy_count)) || p.next_cursor !== null && !rows.length) return fail()
  return { rows, nextCursor: p.next_cursor as string | null }
}
export function parseSourceReconciliationPage(value: unknown, after?: string): { rows: SourceReconciliationRow[]; nextCursor: string | null; total: number } {
  const p = object(value); if (!Array.isArray(p.items) || !count(p.total) || !(p.next_cursor === null || text(p.next_cursor)) || p.next_cursor === after) return fail()
  const rows = p.items.map(value => { const r = object(value)
    if (!uuid(r.staging_row_id) || !text(r.sheet_tab) || !Number.isSafeInteger(r.sheet_row_number) || Number(r.sheet_row_number) < 1 ||
      !(r.asset_id === null || uuid(r.asset_id)) || !nullableText(r.asset_tag) || !nullableText(r.serial_number) || !nullableText(r.vendor) ||
      !nullableText(r.assigned_to) || !nullableText(r.employee_id) || !nullableText(r.location) || !nullableText(r.asset_status) ||
      !Array.isArray(r.issues) || !/^[a-f0-9]{64}$/i.test(String(r.source_file_digest))) return fail()
    return r as SourceReconciliationRow
  })
  const keys = rows.map(r => `${r.sheet_tab}:${r.sheet_row_number}`)
  if (!distinct(keys) || rows.length > p.total || p.next_cursor !== null && !rows.length) return fail()
  return { rows, nextCursor: p.next_cursor as string | null, total: p.total }
}
export function parseReconciliationObservation(value: unknown, cycleId: string): ReconciliationObservation {
  const r = object(value)
  if (!uuid(r.observation_id) || r.cycle_id !== cycleId || !['scan', 'holder_dispute'].includes(String(r.observation_kind)) || !text(r.serial_normalised) ||
    !text(r.location_code) || !nullableText(r.custodian_person_id) || !instant(r.observed_at) || !instant(r.recorded_at) || !text(r.idempotency_key)) return fail()
  return r as ReconciliationObservation
}
export function parseReconciliationDetail(value: unknown, id: string): ReconciliationDetail {
  const cycle = parseReconciliationCycle(value, id); const r = object(value)
  if (!Array.isArray(r.population) || !Array.isArray(r.observations) || !Array.isArray(r.discrepancies)) return fail()
  const population = r.population.map(value => { const p = object(value)
    if (p.cycle_id !== id || !uuid(p.asset_id) || !cycle.scope.asset_filter.asset_ids.includes(p.asset_id) || !nullableText(p.serial_normalised) || !nullableId(p.expected_movement_id) ||
      !(p.state_code === null || count(p.state_code)) || !nullableId(p.location_id) || !nullableText(p.expected_city) || !nullableText(p.custodian_person_id) || typeof p.eligible_for_accuracy !== 'boolean' ||
      ![null, 'unverified_custody', 'missing_identity', 'in_transit'].includes(p.exclusion_reason as null) || !nullableInstant(p.evidence_at) ||
      p.eligible_for_accuracy !== (p.exclusion_reason === null) || p.eligible_for_accuracy && (p.serial_normalised === null || p.expected_movement_id === null || p.evidence_at === null)) return fail()
    return p as ReconciliationPopulation })
  const observations = r.observations.map(value => parseReconciliationObservation(value, id))
  const discrepancies = r.discrepancies.map(value => { const d = object(value)
    if (!uuid(d.discrepancy_event_id) || d.cycle_id !== id || d.event_kind !== 'raised' || !nullableId(d.observation_id) || !nullableId(d.asset_id) ||
      ![10, 20, 30, 40, 50, 60].includes(Number(d.discrepancy_type_code)) || !text(d.discrepancy_type_alias) || !instant(d.event_at) || !instant(d.recorded_at) ||
      typeof d.resolved !== 'boolean' || typeof d.can_resolve !== 'boolean' || d.can_resolve && (d.resolved || [10, 40, 50].includes(Number(d.discrepancy_type_code))) ||
      ![null, 'seen_in_later_cycle', 'awaiting_physical_finding'].includes(d.follow_up_status as null)) return fail()
    if (d.later_finding !== null) { const f = object(d.later_finding)
      if (d.discrepancy_type_code !== 10 || !uuid(f.observation_id) || !uuid(f.cycle_id) || f.cycle_id === id || !uuid(f.location_id) || !nullableText(f.custodian_person_id) ||
        !instant(f.observed_at) || !text(f.scanner_person_id) || !nullableInstant(f.cycle_closed_at) || d.follow_up_status !== 'seen_in_later_cycle') return fail()
    }
    if (d.discrepancy_type_code === 10 && d.follow_up_status !== (d.later_finding ? 'seen_in_later_cycle' : 'awaiting_physical_finding')) return fail()
    return d as ReconciliationDiscrepancy })
  if (population.length !== cycle.checklist_count || population.filter(p => p.eligible_for_accuracy).length !== cycle.in_scope_count ||
    observations.length !== Math.min(cycle.observation_count, 100) || !distinct(population.map(p => p.asset_id)) || !distinct(observations.map(o => o.observation_id)) || !distinct(discrepancies.map(d => d.discrepancy_event_id))) return fail()
  return { ...cycle, population, observations, discrepancies }
}
export function reconciliationFacts(c: ReconciliationCycle): { label: string; value: string }[] {
  return [{ label: 'Cycle ID', value: c.cycle_id }, { label: 'Cycle state', value: c.closed_at ? 'Closed' : 'Open' }, { label: 'Window start', value: estateWhen(c.window_start) },
    { label: 'Window end', value: estateWhen(c.window_end) }, { label: 'Opened by person ID', value: c.opened_by_person_id }, { label: 'Opened at', value: estateWhen(c.opened_at) },
    { label: 'Closed at', value: c.closed_at ? estateWhen(c.closed_at) : 'Not closed' }, { label: 'Checklist assets', value: String(c.checklist_count) },
    { label: 'Excluded from accuracy', value: String(c.excluded_from_accuracy) }, { label: 'Accuracy population', value: String(c.in_scope_count) }, { label: 'Matched assets', value: String(c.matched_count) },
    { label: 'Covered assets', value: String(c.covered_count) }, { label: 'Measured coverage', value: c.coverage_percent === null ? 'No eligible denominator' : `${c.coverage_percent}%` },
    { label: 'Accuracy publication', value: ({ policy_unavailable: 'Coverage policy not published', not_computed: 'Not computed', stale: 'Earlier result is stale', published: 'Published' })[c.accuracy.status] },
    { label: 'Published accuracy', value: c.accuracy.accuracy_percent === null ? 'Not published' : `${c.accuracy.accuracy_percent}%` },
    { label: 'Coverage policy version', value: c.accuracy.policy?.version_id ?? 'Not published' },
    { label: 'Published minimum coverage', value: c.accuracy.policy ? `${c.accuracy.policy.minimum_coverage_percent}%` : 'Not published' },
    { label: 'Accuracy report ID', value: c.accuracy.report_id ?? 'Not computed' }, { label: 'Accuracy computed at', value: c.accuracy.computed_at ? estateWhen(c.accuracy.computed_at) : 'Not computed' },
    { label: 'Publication blockers', value: c.publication_blockers.length ? c.publication_blockers.join(', ') : 'None returned' },
    { label: 'Scanner person IDs', value: c.scope.asset_filter.scanner_person_ids.join(', ') }, { label: 'Physical observation records', value: String(c.observation_count) }]
}
const required = (v: FormValues, id: string, label: string): string => { if (!text(v[id])) throw Error(`Enter ${label}.`); return String(v[id]).trim() }
const at = (v: FormValues, id: string, label: string): string => { const value = required(v, id, label)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) || !Number.isFinite(Date.parse(value))) throw Error(`Enter a valid ${label}.`); return new Date(value).toISOString() }
export function reconciliationBody(op: ReconciliationOperation, values: FormValues, options: ReconciliationOptions, cycle: ReconciliationDetail | null, walk: ReconciliationWalk | null,
  discrepancy: ReconciliationDiscrepancy | null, selection: ReconciliationSelection, key: string): string {
  if (!uuid(key)) throw Error('Invalid attempt key')
  const common = { operation: op, idempotency_key: key, reason: required(values, 'reason', 'the reason or observation reference') }
  if (op === 'open') {
    if (!options.allowed_operations.includes('open')) throw Error('Opening a cycle is not available to this session.')
    const sites = options.sites.filter(s => values[`site_${s.location_id}`] === true).map(s => s.location_id)
    const scanners = options.scanners.filter(s => values[`scanner_${s.person_id}`] === true).map(s => s.person_id)
    const assets = selection.assets.map(a => a.id)
    if (!sites.length || !scanners.length || !assets.length || sites.length > 100 || scanners.length > 100 || assets.length > 10000 || !distinct(assets) || !assets.every(uuid)) throw Error('Choose actual sites, named scanners and at least one registered asset.')
    const start = at(values, 'window_start', 'the cycle window start'), end = at(values, 'window_end', 'the cycle window end')
    if (end <= start) throw Error('The cycle window must end after it starts.')
    return JSON.stringify({ ...common, site_ids: sites, asset_ids: assets, scanner_person_ids: scanners, window_start: start, window_end: end })
  }
  if (!cycle) throw Error('Reload the current cycle.')
  const body = { ...common, cycle_id: cycle.cycle_id }
  if (op === 'compute' || op === 'close') {
    if (!cycle.allowed_operations.includes(op)) throw Error('This cycle cannot publish or close under its current policy and walk status.')
    return JSON.stringify(body)
  }
  if (op === 'resolve') {
    if (!discrepancy?.can_resolve || !selection.correction || discrepancy.asset_id !== null && discrepancy.asset_id !== selection.correction.asset_id) throw Error('Choose an actual current correcting movement for this discrepancy.')
    return JSON.stringify({ ...body, discrepancy_event_id: discrepancy.discrepancy_event_id, movement_id: selection.correction.expected_movement_id })
  }
  if (!walk?.allowed_operations.includes(op)) throw Error('This site operation is no longer available. Reload the cycle.')
  if (op === 'walk_start' || op === 'walk_complete') return JSON.stringify({ ...body, location_id: walk.location_id })
  if (values.physically_present !== true || values.custodian_checked !== true) throw Error('Explicitly confirm physical presence and the custodian check.')
  if (!['person', 'none'].includes(String(values.custodian_mode))) throw Error('Choose whether a person custodian was physically observed.')
  let holder: string | null = null
  if (values.custodian_mode === 'person') { holder = required(values, 'custodian_person_id', 'the observed person custodian'); if (!selection.holderOptions.some(p => p.value === holder)) throw Error('Choose the observed person from the current source options.') }
  return JSON.stringify({ ...body, location_id: walk.location_id, serial_number: required(values, 'serial_number', 'the observed serial'), custodian_person_id: holder,
    observed_at: at(values, 'observed_at', 'the actual observation time'), physically_present: true, custodian_checked: true })
}
export function reconciliationForm(op: ReconciliationOperation, values: FormValues, options: ReconciliationOptions, selection: ReconciliationSelection): ContentSection[] {
  const result: ContentSection[] = [{ id: 'reconciliation-observation', title: RECONCILIATION_LABELS[op], description: op === 'open' ? 'Choose the source population and actual scanning roster. Opening freezes the register evidence for this cycle.'
    : op === 'close' ? 'Every site walk must be completed, and the published coverage policy must be met.' : 'Record the actual action and its evidence reference.', fields: [
    field(values, 'reason', 'Reason or observation reference', 'text', { required: true }),
    ...(op === 'open' ? [field(values, 'window_start', 'Window start', 'datetime-local', { required: true }), field(values, 'window_end', 'Window end', 'datetime-local', { required: true })] : []),
    ...(op === 'scan' ? [field(values, 'serial_number', 'Observed serial', 'text', { required: true }), field(values, 'observed_at', 'Observed at', 'datetime-local', { required: true }),
      field(values, 'custodian_mode', 'Observed custodian', 'select', { required: true, options: [{ value: '', label: 'Choose observed custodian' }, { value: 'person', label: 'A named person' }, { value: 'none', label: 'No person custodian observed' }] }),
      ...(values.custodian_mode === 'person' ? [field(values, 'custodian_person_id', 'Person physically observed', 'select', { required: true, options: [{ value: '', label: 'Choose observed person' }, ...selection.holderOptions] }), field(values, 'holder_search', 'Search observed person')] : []),
      field(values, 'physically_present', 'I physically observed this asset at the selected site', 'checkbox', { required: true }),
      field(values, 'custodian_checked', 'I checked the person custodian or the absence of one', 'checkbox', { required: true }),
    ] : []),
  ] }]
  if (op === 'open') result.push({ id: 'cycle-sites', title: 'Sites in this cycle', description: 'Select actual sites. Assets with recorded location custody must belong to these sites.',
    fields: options.sites.map(s => field(values, `site_${s.location_id}`, `${s.name} · ${s.city}`, 'checkbox')) },
    { id: 'cycle-scanners', title: 'Named scanning roster', description: 'Only active IT people returned by the service can be assigned.', fields: options.scanners.map(s => field(values, `scanner_${s.person_id}`, `${s.first_name}${s.last_name ? ` ${s.last_name}` : ''} · ${s.company_email || s.person_id}`, 'checkbox')) })
  return result
}
export function parseReconciliationReceipt(value: unknown, op: ReconciliationOperation, key: string, cycleId: string | null): ReconciliationReceipt {
  const r = object(value)
  if (r.idempotency_key !== key || r.operation !== op || !uuid(r.cycle_id) || cycleId !== null && r.cycle_id !== cycleId || !uuid(r.audit_event_id) ||
    !nullableId(r.observation_id) || !Array.isArray(r.discrepancy_event_ids) || !r.discrepancy_event_ids.every(uuid) || !distinct(r.discrepancy_event_ids) ||
    !nullableId(r.report_id) || !nullableText(r.policy_version_id) || !nullableInstant(r.closed_at) ||
    (op === 'scan' ? r.observation_id === null : r.observation_id !== null) || (op === 'compute' || op === 'close' ? r.report_id === null || r.policy_version_id === null : r.report_id !== null || r.policy_version_id !== null) ||
    (op === 'close' ? r.closed_at === null : r.closed_at !== null)) throw Error('The reconciliation receipt did not match this attempt. Retry the same attempt.')
  return r as ReconciliationReceipt
}
export function reconciliationFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = { ReconciliationAccessRefused: 'This session no longer has current reconciliation access.', ReconciliationScannerNotAssigned: 'This person is not on the cycle’s named scanning roster.',
      ReconciliationCoveragePolicyUnavailable: 'Coverage policy has not been published. Raw observations and counts remain available; accuracy cannot be published.',
      ReconciliationAccuracyPopulationEmpty: 'No frozen assets are eligible for accuracy. The checklist and excluded source records remain available.', CoverageFloorRefusedError: 'Measured coverage is below the published policy minimum. Continue the site walks before publishing accuracy.',
      ReconciliationWalksIncomplete: 'Complete every named site walk before closing this cycle.', ReconciliationWalkStateConflict: 'This site walk changed. Reload the cycle before another action.',
      ReconciliationWalkNotOpen: 'Start this site walk before scanning, and reload if it was completed.', ReconciliationCycleClosed: 'The cycle is closed. Reload its recorded history.',
      ReconciliationAssetOutsideSites: 'A selected asset has recorded custody outside the selected sites. Review the actual population and sites.',
      ReconciliationMissingCannotClose: 'A historical Missing finding cannot be resolved by this action. Record a later physical finding in a new cycle.', RegistryIdentityCorrectionRequired: 'This finding needs an identity correction in the asset register.',
      ReconciliationCorrectingMovementRequired: 'A real correcting movement recorded after this finding is required.', ReconciliationMovementDoesNotFixObservation: 'The selected current movement does not match the observed asset, site and custodian.',
      ReconciliationIdempotencyConflict: 'This attempt key belongs to different data. Reload the cycle before starting another attempt.',
      ReconciliationObservationTimeRefused: 'The actual observation time must fall within the cycle window and cannot be in the future.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return error instanceof Error ? error.message : 'The reconciliation action did not finish. Retry the same attempt if its outcome is uncertain.'
}
