import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WorkflowError } from '../workflow-api'
import EstateWorkspace from '../EstateWorkspace'
import ReconciliationWorkspace, { reconciliationBack, reconciliationRecovery, type SurfaceView } from '../ReconciliationWorkspace'
import { parseReconciliationCycle, parseReconciliationDetail, parseReconciliationList, parseReconciliationOptions,
  parseReconciliationReceipt, reconciliationBody, reconciliationFailure,
  type ReconciliationDetail, type ReconciliationOptions, type ReconciliationWalk } from '../reconciliation-content'

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const AT = '2026-09-07T04:00:00.000Z'
const KEY = '11111111-1111-4111-8111-111111111111'

const options: ReconciliationOptions = {
  sites: [{ location_id: uid(1), name: 'Head office', city: 'Bengaluru' }],
  scanners: [{ person_id: 'it-1', first_name: 'IT', last_name: 'Lead', company_email: 'it@example.test' }],
  allowed_operations: ['open'] }

const walkOpen: ReconciliationWalk = { location_id: uid(1), name: 'Head office', started: true, completed: false,
  observations: 1, allowed_operations: ['scan', 'walk_complete'] }

function cycleFixture(over: Record<string, unknown> = {}) {
  return { cycle_id: uid(10),
    scope: { sites: [uid(1)], asset_filter: { schema_version: 1, asset_ids: [uid(2), uid(3)], scanner_person_ids: ['it-1'],
      site_names: { [uid(1)]: 'Head office' }, site_cities: { [uid(1)]: 'Bengaluru' } } },
    window_start: '2026-09-01T00:00:00.000Z', window_end: '2026-09-30T18:29:59.000Z',
    opened_at: AT, opened_by_person_id: 'it-1', closed_at: null,
    checklist_count: 2, excluded_from_accuracy: 0, matched_count: 1, in_scope_count: 2, covered_count: 1,
    coverage_percent: 50, allowed_operations: ['compute'], publication_blockers: [],
    accuracy: { status: 'published', policy: { version_id: 'policy-2026-09', minimum_coverage_percent: 40 },
      accuracy_percent: 50, report_id: uid(5), computed_at: AT },
    walks: [{ location_id: uid(1), name: 'Head office', started: true, completed: false, observations: 1,
      allowed_operations: ['scan', 'walk_complete'] }],
    observation_count: 1, observations_truncated: false, open_discrepancy_count: 1, ...over }
}
function detailFixture(): Record<string, unknown> {
  return { ...cycleFixture(), population: [
      { cycle_id: uid(10), asset_id: uid(2), serial_normalised: 'SN-1', expected_movement_id: uid(7), state_code: 120,
        location_id: uid(1), expected_city: 'Bengaluru', custodian_person_id: null, eligible_for_accuracy: true,
        exclusion_reason: null, evidence_at: AT },
      { cycle_id: uid(10), asset_id: uid(3), serial_normalised: 'SN-2', expected_movement_id: uid(8), state_code: 120,
        location_id: uid(1), expected_city: 'Bengaluru', custodian_person_id: null, eligible_for_accuracy: true,
        exclusion_reason: null, evidence_at: AT }],
    observations: [{ observation_id: uid(6), cycle_id: uid(10), observation_kind: 'scan', serial_normalised: 'SN-1',
      location_code: uid(1), custodian_person_id: null, observed_at: AT, recorded_at: AT, idempotency_key: KEY }],
    discrepancies: [{ discrepancy_event_id: uid(9), cycle_id: uid(10), event_kind: 'raised', observation_id: uid(6),
      asset_id: uid(3), discrepancy_type_code: 30, discrepancy_type_alias: 'Custodian mismatch', event_at: AT, recorded_at: AT,
      resolved: false, can_resolve: true, follow_up_status: null, later_finding: null }] }
}

describe('kimi-estate: reconciliation reads refuse broken cycle payloads', () => {
  it('parses a published cycle and keeps the floor and accuracy explicit', () => {
    const cycle = parseReconciliationCycle(cycleFixture())
    expect(cycle.coverage_percent).toBe(50)
    expect(cycle.accuracy.status).toBe('published')
    expect(cycle.accuracy.policy?.minimum_coverage_percent).toBe(40)
    expect(cycle.walks[0]?.allowed_operations).toEqual(['scan', 'walk_complete'])
  })

  it('keeps an empty accuracy population and an unpublished floor distinct from zero coverage', () => {
    const empty = parseReconciliationDetail({ ...cycleFixture({
      scope: { sites: [uid(1)], asset_filter: { schema_version: 1, asset_ids: [uid(2)], scanner_person_ids: ['it-1'],
        site_names: { [uid(1)]: 'Head office' }, site_cities: { [uid(1)]: 'Bengaluru' } } },
      checklist_count: 1, excluded_from_accuracy: 1, matched_count: 0, in_scope_count: 0, covered_count: 0,
      coverage_percent: null, allowed_operations: [], publication_blockers: ['ReconciliationCoveragePolicyUnavailable'],
      accuracy: { status: 'policy_unavailable', policy: null, accuracy_percent: null, report_id: null, computed_at: null },
      walks: [{ location_id: uid(1), name: 'Head office', started: false, completed: false, observations: null,
        allowed_operations: ['walk_start'] }],
      observation_count: 0, open_discrepancy_count: 0 }),
      population: [{ cycle_id: uid(10), asset_id: uid(2), serial_normalised: null, expected_movement_id: null,
        state_code: null, location_id: null, expected_city: null, custodian_person_id: null,
        eligible_for_accuracy: false, exclusion_reason: 'missing_identity', evidence_at: null }],
      observations: [], discrepancies: [] }, uid(10))
    expect(empty.coverage_percent).toBeNull()
    expect(empty.accuracy.status).toBe('policy_unavailable')
    expect(empty.publication_blockers).toEqual(['ReconciliationCoveragePolicyUnavailable'])
    expect(empty.population[0]?.exclusion_reason).toBe('missing_identity')
  })

  it.each([
    [{ coverage_percent: 51 }, 'coverage contradicts the counts'],
    [{ accuracy: { status: 'published', policy: null, accuracy_percent: 50, report_id: uid(5), computed_at: AT } }, 'published without policy'],
    [{ walks: [] }, 'a named site without a walk'],
    [{ checklist_count: 3 }, 'checklist contradicts the frozen asset ids'],
    [{ open_discrepancy_count: -1 }, 'negative discrepancy count'],
  ] as const)('refuses a cycle where %s', (patch, _why) => {
    expect(() => parseReconciliationCycle(cycleFixture(patch as Record<string, unknown>))).toThrow()
  })

  it('refuses a detail whose observation rows contradict the count', () => {
    expect(() => parseReconciliationDetail({ ...detailFixture(), observation_count: 2 }, uid(10))).toThrow()
    expect(parseReconciliationDetail(detailFixture(), uid(10)).observations).toHaveLength(1)
  })

  it('paginates the cycle list with a real cursor and distinct rows', () => {
    const first = parseReconciliationList({ rows: [cycleFixture()], next_cursor: uid(11) })
    expect(first.nextCursor).toBe(uid(11))
    expect(() => parseReconciliationList({ rows: [], next_cursor: uid(11) })).toThrow()
    expect(() => parseReconciliationList({ rows: [cycleFixture(), cycleFixture()], next_cursor: null })).toThrow()
    expect(() => parseReconciliationList({ rows: [cycleFixture({ open_discrepancy_count: undefined })], next_cursor: null })).toThrow()
  })

  it('parses open options only when sites and scanners are distinct and named', () => {
    expect(parseReconciliationOptions(options).sites[0]?.name).toBe('Head office')
    expect(() => parseReconciliationOptions({ ...options, allowed_operations: ['close'] })).toThrow()
    expect(() => parseReconciliationOptions({ ...options, sites: [...options.sites, options.sites[0]!] })).toThrow()
  })
})

describe('kimi-estate: reconciliation writes build actual physical-observation bodies', () => {
  const detail = () => parseReconciliationDetail(detailFixture(), uid(10)) as ReconciliationDetail

  it('builds an open command only from selected sites, scanners and register assets', () => {
    const values = { reason: 'Quarterly drive', window_start: '2026-09-01T09:00', window_end: '2026-09-30T18:00',
      [`site_${uid(1)}`]: true, 'scanner_it-1': true }
    const body = JSON.parse(reconciliationBody('open', values, options, null, null, null,
      { assets: [{ id: uid(2) }, { id: uid(3) }], holderOptions: [], correction: null }, KEY))
    expect(body).toMatchObject({ operation: 'open', idempotency_key: KEY, site_ids: [uid(1)],
      asset_ids: [uid(2), uid(3)], scanner_person_ids: ['it-1'] })
    expect(Date.parse(body.window_end)).toBeGreaterThan(Date.parse(body.window_start))
    expect(() => reconciliationBody('open', { ...values, [`site_${uid(1)}`]: false }, options, null, null, null,
      { assets: [{ id: uid(2) }], holderOptions: [], correction: null }, KEY)).toThrow()
    expect(() => reconciliationBody('open', values, { ...options, allowed_operations: [] }, null, null, null,
      { assets: [{ id: uid(2) }], holderOptions: [], correction: null }, KEY)).toThrow()
  })

  it('builds a scan only with explicit physical confirmation and an observed custodian from source options', () => {
    const values = { reason: 'Desk scan', serial_number: 'SN-1', observed_at: '2026-09-07T09:30',
      custodian_mode: 'person', custodian_person_id: 'holder-1', physically_present: true, custodian_checked: true }
    const selection = { assets: [], holderOptions: [{ value: 'holder-1', label: 'Holder One' }], correction: null }
    const body = JSON.parse(reconciliationBody('scan', values, options, detail(), walkOpen, null, selection, KEY))
    expect(body).toMatchObject({ operation: 'scan', cycle_id: uid(10), location_id: uid(1), serial_number: 'SN-1',
      custodian_person_id: 'holder-1', physically_present: true, custodian_checked: true })
    expect(() => reconciliationBody('scan', { ...values, custodian_person_id: 'not-in-options' }, options, detail(), walkOpen, null, selection, KEY)).toThrow()
    expect(() => reconciliationBody('scan', { ...values, physically_present: false }, options, detail(), walkOpen, null, selection, KEY)).toThrow()
    const completed: ReconciliationWalk = { ...walkOpen, completed: true, allowed_operations: [] }
    expect(() => reconciliationBody('scan', values, options, detail(), completed, null, selection, KEY)).toThrow()
  })

  it('refuses compute and close when the backend did not allow them (stale or unauthorised state)', () => {
    expect(() => reconciliationBody('compute', { reason: 'Try' }, options, detail(), null, null,
      { assets: [], holderOptions: [], correction: null }, KEY)).not.toThrow()
    const closed = { ...detail(), allowed_operations: [] as ('compute' | 'close')[] }
    expect(() => reconciliationBody('close', { reason: 'Try' }, options, closed, null, null,
      { assets: [], holderOptions: [], correction: null }, KEY)).toThrow(/cannot publish or close/)
  })

  it('binds a resolve to the actual correcting movement of the loaded asset', () => {
    const discrepancy = detail().discrepancies[0]!
    const correction = { asset_id: uid(3), expected_movement_id: uid(8) } as never
    const body = JSON.parse(reconciliationBody('resolve', { reason: 'Corrected by return' }, options, detail(), null, discrepancy,
      { assets: [], holderOptions: [], correction }, KEY))
    expect(body).toMatchObject({ operation: 'resolve', discrepancy_event_id: uid(9), movement_id: uid(8) })
    const otherAsset = { asset_id: uid(2), expected_movement_id: uid(7) } as never
    expect(() => reconciliationBody('resolve', { reason: 'Wrong asset' }, options, detail(), null, discrepancy,
      { assets: [], holderOptions: [], correction: otherAsset }, KEY)).toThrow()
    expect(() => reconciliationBody('resolve', { reason: 'No correction' }, options, detail(), null, discrepancy,
      { assets: [], holderOptions: [], correction: null }, KEY)).toThrow()
  })

  it('verifies the receipt against the attempt before accepting it', () => {
    const receipt = { idempotency_key: KEY, operation: 'close', cycle_id: uid(10), audit_event_id: uid(12),
      observation_id: null, discrepancy_event_ids: [], report_id: uid(5), policy_version_id: 'policy-2026-09',
      closed_at: AT }
    expect(parseReconciliationReceipt(receipt, 'close', KEY, uid(10)).closed_at).toBe(AT)
    expect(() => parseReconciliationReceipt({ ...receipt, idempotency_key: uid(13) }, 'close', KEY, uid(10))).toThrow()
    expect(() => parseReconciliationReceipt({ ...receipt, closed_at: null }, 'close', KEY, uid(10))).toThrow()
    expect(() => parseReconciliationReceipt({ ...receipt, cycle_id: uid(14) }, 'close', KEY, uid(10))).toThrow()
  })
})

describe('kimi-estate: meaningful refusal copy', () => {
  it('names the coverage-policy refusal without hiding raw observations', () => {
    const message = reconciliationFailure(new WorkflowError(422, 'ReconciliationCoveragePolicyUnavailable', 'x'))
    expect(message).toContain('Coverage policy has not been published')
    expect(message).toContain('Raw observations and counts remain available')
    expect(reconciliationFailure(new WorkflowError(422, 'CoverageFloorRefusedError', 'x'))).toContain('below the published policy minimum')
    expect(reconciliationFailure(new WorkflowError(403, 'ReconciliationScannerNotAssigned', 'x'))).toContain('scanning roster')
    expect(reconciliationFailure(new WorkflowError(500, 'boom', 'x'))).toBeTruthy()
  })
})

describe('kimi-estate: rejected OPEN recovery interaction (root-feedback 2026-09-08)', () => {
  const base: SurfaceView = { mode: 'operation', operation: 'open', cycleId: null, needsRefresh: false, pending: false, saving: false }

  it('a rejected open offers reload-scope, never a dead Confirm or missing Back', () => {
    const rejected = { ...base, needsRefresh: true }
    expect(reconciliationRecovery(rejected)).toBe('reload-scope')
    expect(reconciliationBack(rejected)).toEqual({ kind: 'scope' })
    // While the attempt is in flight: retry the same attempt, no navigation.
    const inFlight = { ...base, pending: true }
    expect(reconciliationRecovery(inFlight)).toBe('retry-write')
    expect(reconciliationBack(inFlight)).toBeNull()
  })

  it('a healthy open form has a scope Back and no recovery action', () => {
    expect(reconciliationRecovery(base)).toBeNull()
    expect(reconciliationBack(base)).toEqual({ kind: 'scope' })
  })

  it('cycle-bound rejections still reload the cycle, and an open receipt navigates by its cycle id', () => {
    const scanRejected: SurfaceView = { mode: 'operation', operation: 'scan', cycleId: uid(10), needsRefresh: true, pending: false, saving: false }
    expect(reconciliationRecovery(scanRejected)).toBe('reload')
    expect(reconciliationBack(scanRejected)).toEqual({ kind: 'detail', cycleId: uid(10) })
    const receipt: SurfaceView = { mode: 'receipt', operation: 'open', cycleId: uid(11), needsRefresh: false, pending: false, saving: false }
    expect(reconciliationRecovery(receipt)).toBeNull()
    expect(reconciliationBack(receipt)).toEqual({ kind: 'detail', cycleId: uid(11) })
    expect(reconciliationBack({ ...receipt, saving: true })).toBeNull()
  })

  it('needsRefresh without a cycle is impossible to strand outside the open operation', () => {
    expect(reconciliationRecovery({ mode: 'detail', operation: null, cycleId: uid(10), needsRefresh: true, pending: false, saving: false })).toBe('reload')
    expect(reconciliationRecovery({ mode: 'list', operation: null, cycleId: null, needsRefresh: true, pending: false, saving: false })).toBeNull()
    expect(reconciliationBack({ mode: 'list', operation: null, cycleId: null, needsRefresh: false, pending: false, saving: false })).toBeNull()
  })
})

describe('kimi-estate: workspace mounts render a bounded loading surface', () => {
  it('renders the reconciliation cycle list shell without inventing records', () => {
    const html = renderToStaticMarkup(React.createElement(ReconciliationWorkspace, { csrfToken: 'token' }))
    expect(html).toContain('Reconciliation cycles')
    expect(html).toContain('Loading.')
    expect(html).not.toContain('No reconciliation cycles are recorded yet.')
  })
  it('renders every estate destination, including the employee self-view mount', () => {
    for (const destination of ['holdings-by-person', 'locations-and-cities', 'audit-log', 'integrations-and-sync-health', 'portfolio'] as const) {
      const html = renderToStaticMarkup(React.createElement(EstateWorkspace, { destination }))
      expect(html).toContain('Loading.')
    }
    const own = renderToStaticMarkup(React.createElement(EstateWorkspace, { destination: 'holdings-by-person', ownPersonId: 'employee-1' }))
    expect(own).toContain('Loading.')
  })
})
