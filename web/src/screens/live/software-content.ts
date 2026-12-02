import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentSection, type FormValues } from './workflow-content'
import { estateShown, estateWhen } from './estate-read'

export type SoftwareKind = 'products' | 'pools' | 'seats'
export type SoftwareOperation =
  | 'product_propose' | 'product_review' | 'product_security_review' | 'product_approve' | 'product_activate'
  | 'product_deprecate' | 'product_retire' | 'record_probe' | 'first_entitlement' | 'assign_seat' | 'reclaim_seat'
  | 'manual_seat_entry' | 'reverse_event' | 'record_console_count'
export type SoftwareRecord = {
  kind: SoftwareKind | 'product'; id: string; title: string;
  cells: readonly [string, string, string, string, string];
  facts: { label: string; value: string }[];
  notes: string[];
  raw: Record<string, unknown>;
}
export type SoftwarePage = { items: SoftwareRecord[]; nextCursor: string | null; computedAt: string; notes: string[] }
export type SoftwareOptions = { vendors: { value: string; label: string }[]; requests: { value: string; label: string }[]; people: { value: string; label: string }[] }
export const softwareEmptyOptions = (): SoftwareOptions => ({ vendors: [], requests: [], people: [] })
export const SOFTWARE_LABELS: Record<SoftwareOperation, string> = {
  product_propose: 'Propose product', product_review: 'Send for review', product_security_review: 'Record security review',
  product_approve: 'Approve product', product_activate: 'Activate product', product_deprecate: 'Deprecate product',
  product_retire: 'Retire product', record_probe: 'Record deprovisioning probe', first_entitlement: 'Record first entitlement period',
  assign_seat: 'Assign seat from approved request', reclaim_seat: 'Reclaim seat', manual_seat_entry: 'Manual seat entry (no admin API)',
  reverse_event: 'Record reversing event', record_console_count: 'Record vendor console seat count',
}
export const SOFTWARE_COLUMNS: Record<SoftwareKind, readonly [string, string, string, string, string]> = {
  products: ['Product and vendor', 'Business owner', 'Onboarding state', 'Admin API / probe', 'Seats and lane'],
  pools: ['Product', 'Owned', 'Assigned', 'Free', 'Computed at'],
  seats: ['Product', 'Person', 'Vendor or local identity', 'Assigned at', 'Source'],
}
const nonblank = (v: unknown): v is string => typeof v === 'string' && Boolean(v.trim())
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const coded = (v: unknown, alias?: unknown): string => integer(v) ? `${String(v).padStart(4, '0')}${typeof alias === 'string' ? ` · ${alias}` : ''}` : estateShown(null)
const shown = (value: unknown): string => estateShown(value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : String(value))
const fact = (label: string, value: unknown) => ({ label, value: shown(value) })

export function softwareFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    if (error.code === 'SoftwareAssignmentUnavailableError') return 'Automated seat assignment is unavailable until provider execution and read-back are connected. No seat was recorded.'
    if (error.code === 'SoftwarePeopleFeedRefusedError') return 'The employee source is not fresh enough to authorize this action. Retry after the HR sync completes.'
    if (error.code === 'SoftwareAccessRefusedError') return 'You cannot read or change another person\'s software records with your current role.'
    if (error.code === 'PoolEmptyError') return 'No free seat remains in this pool. The assignment was refused, not over-issued.'
    if (error.code === 'DuplicateAssignmentError') return 'This person already holds a current seat for the product.'
    if (error.code === 'NoticeWindowAllocationError') return 'New seats are refused inside the notice window or after the term ended, until a renewal period is recorded on contracts.'
    if (error.code === 'ProductLifecycleRefusedError') return 'Deprecated and retired products do not receive new seats. Reclaim remains available on deprecated products until retirement.'
    if (error.code === 'SoftwareVendorUnavailableError' || error.code === 'SoftwareVendorNotActiveError' || error.code === 'SoftwareVendorIdentityMismatchError') return 'The vendor must be the current active procurement vendor. A typed name or UUID is not enough.'
    if (error.code === 'SoftwareDocumentUnavailableError') return 'The first entitlement period needs the contract document, with a stored file, tagged to this vendor.'
    if (error.code === 'SoftwareDuplicateReversalError') return 'That seat event already has a reversal. Corrections are a single successor row.'
    if (error.code === 'SoftwareReversalUnreconstructibleError') return 'This reversal cannot restore the original seat identity from the event log. The current projection was not invented.'
    if (error.code === 'SoftwareIdempotencyConflict') return 'This attempt key was already used with a different actor or payload.'
    if (error.code === 'AbsentVendorAdapterError' || error.code === 'SoftwareSourceUnavailableError') return 'The vendor connector is unprobed or unavailable. The seat was not marked reclaimed or verified.'
    if (error.code === 'PROVIDER_DISPATCH_DISABLED') return 'Provider dispatch is disabled. No reclaim was queued and the seat is unchanged.'
    if (error.code === 'MAPPING_REQUIRED') return 'No provider mapping is published for this person and product, so the API cannot address the seat. Publish the provider mapping for this person and product, then retry.'
    if (error.code === 'REVOCATION_CLIENT_LIST_UNPUBLISHED') return 'The Google OAuth client list is unpublished. Publish it on the policy screen; no reclaim was queued.'
    if (error.code === 'GOOGLE_RECLAIM_COMPLETION_RULE_UNDECIDED') return 'A Google reclaim cannot be recorded complete yet: downstream SSO sessions cannot be verified and the completion rule awaits an owner decision. No reclaim was queued.'
    if (error.code === 'RECLAIM_OBLIGATION_EXISTS') return 'A provider reclaim is already outstanding for this seat. Open the seat to see its state.'
    if (error.code === 'ADOBE_RECLAIM_VERIFICATION_UNAVAILABLE') return 'Adobe reclaim cannot be verified and is not dispatched. The seat is unchanged.'
    if (error.code === 'MAPPING_IDENTITY_NOT_THE_RECORDED_SEAT' || error.code === 'PRODUCT_PROVIDER_MISMATCH') return 'The published provider mapping does not name this recorded seat. No reclaim was queued.'
    if (error.code === 'UnverifiedReclaimError') return 'Reclaim evidence did not verify. Pending is recorded; the seat remains assigned.'
    if (error.code === 'SoftwareSnapshotAgeUnavailableError') return 'People-feed maximum snapshot age is unpublished (N17). Reclaim is not executed.'
    if (error.code === 'CONSOLE_COUNT_API_PRODUCT') return 'A console count is recorded only for a product probed as having no admin API. API products are read by the reconcile pass. Nothing was recorded.'
    if (error.code === 'CONSOLE_EVIDENCE_REQUIRED') return 'The console count needs a stored, non-financial evidence document tagged to this product\'s vendor. Nothing was recorded.'
    if (error.code === 'POOL_REQUIRED') return 'Record the first entitlement period before a console count: there is no local pool to compare with.'
    if (error.code === 'ConsoleCountAccessRefused') return 'Only IT can record a console seat count, and only while the employee source is fresh.'
    if (error.code === 'ConsoleCountIdempotencyConflict') return 'This attempt key was already used with a different actor, product or payload.'
    if (error.code === 'InvalidConsoleCountInput') return 'Enter a whole seat count and the evidence document ID.'
    if (error.code === 'NoApprovedRequestError') return 'A seat is assigned only through an approved request. There is no side-channel path.'
    if (error.message) return error.message
  }
  return failureText(error)
}

export function parseSoftwareRecord(value: unknown, kind: SoftwareKind): SoftwareRecord {
  const r = object(value)
  const notes = Array.isArray(r.notes) ? r.notes.filter((item): item is string => typeof item === 'string') : []
  if (kind === 'pools') {
    if (!nonblank(r.product_id) || !integer(r.seats_owned) || !integer(r.seats_assigned) || !integer(r.seats_free) || !instant(r.computed_at)) throw Error('Invalid pool record')
    if (r.seats_reserved !== undefined && (!integer(r.seats_reserved) || r.seats_reserved < 0)) throw Error('Invalid reserved seats')
    const title = nonblank(r.product_name) ? r.product_name : r.product_id
    return { kind, id: r.product_id, title, cells: [title, String(r.seats_owned), String(r.seats_assigned), String(r.seats_free), estateWhen(r.computed_at)],
      facts: [fact('Product ID', r.product_id), fact('Seats owned', r.seats_owned), fact('Seats assigned', r.seats_assigned), ...(r.seats_reserved === undefined ? [] : [fact('Seats reserved', r.seats_reserved)]), fact('Seats free', r.seats_free),
        fact('Computed at', estateWhen(r.computed_at)), fact('Acquisition lane', r.acquisition_lane_code), fact('Admin API', r.admin_api_capability)],
      notes: ['Free seats exclude recorded assignments and outstanding provider reservations. Reconciliation obligations remain reserved.', ...notes], raw: r }
  }
  if (kind === 'seats') {
    if (!nonblank(r.product_id) || !nonblank(r.person_id) || !nonblank(r.vendor_seat_external_id) || !instant(r.assigned_at) || !integer(r.assignment_source_code)) throw Error('Invalid seat record')
    const title = nonblank(r.product_name) ? r.product_name : r.product_id
    return { kind, id: `${r.product_id}|${r.person_id}|${r.vendor_seat_external_id}`, title,
      cells: [title, r.person_id, r.vendor_seat_external_id, estateWhen(r.assigned_at), String(r.assignment_source_code)],
      facts: [fact('Product ID', r.product_id), fact('Person ID', r.person_id), fact('Seat identity', r.vendor_seat_external_id),
        fact('Assigned at', estateWhen(r.assigned_at)), fact('Assignment source code', r.assignment_source_code),
        fact('Seat state', r.seat_state_code), fact('Basis', r.basis ?? 'licence_seat_ledger'), ...reclaimFacts(r)],
      notes: r.provider_reclaim ? [...notes, RECLAIM_NOTE] : notes, raw: r }
  }
  if (!nonblank(r.product_id) || !nonblank(r.product_name) || !nonblank(r.vendor_id) || !integer(r.state_code)) throw Error('Invalid product record')
  return { kind: 'products', id: r.product_id, title: r.product_name,
    cells: [`${r.product_name} · ${shown(r.vendor_name)}`, shown(r.business_owner_person_id), coded(r.state_code, r.state_alias),
      `${shown(r.admin_api_capability)} / ${shown(r.deprovisioning_probe)}`, shown(r.acquisition_lane_alias)],
    facts: [fact('Product ID', r.product_id), fact('Vendor ID', r.vendor_id), fact('Vendor name', r.vendor_name),
      fact('Business owner', r.business_owner_person_id), fact('Category', r.category), fact('Data processed', r.data_processing),
      fact('Where it lives', r.data_residency), fact('Security review', r.security_review_outcome),
      fact('Admin API capability', r.admin_api_capability), fact('Probed deprovisioning', r.deprovisioning_probe),
      fact('SSO position', r.sso_position), fact('Onboarding state', coded(r.state_code, r.state_alias)),
      fact('Acquisition lane', r.acquisition_lane_alias), fact('Expected event', r.expected_event_id)],
    notes, raw: r }
}

const RECLAIM_NOTE = 'A provider reclaim is a queued operation. The seat stays recorded until every step is verified; reconciliation (1540) is never shown as reclaimed.'
const RECLAIM_STEP_TEXT: Record<string, string> = { suspend: 'Suspend the account', revoke_third_party_oauth_grants: 'Revoke the published third-party OAuth grants',
  reclaim_seat: 'Remove the licence with read-back', downstream_sso_sessions: 'Downstream SSO sessions (not covered: no adapter can verify them)' }
/** C71: operation state, attempts and outstanding steps on the seat detail. A malformed operation throws; it is never shown as a guess. */
export function reclaimFacts(seat: Record<string, unknown>): { label: string; value: string }[] {
  const facts = seat.reclaim_state_code === null || seat.reclaim_state_code === undefined ? [] : [fact('Reclaim state', seat.reclaim_state_code)]
  if (seat.provider_reclaim === null || seat.provider_reclaim === undefined) return facts
  const op = object(seat.provider_reclaim), when = (v: unknown) => v === null ? 'None' : instant(v) ? estateWhen(v) : invalid()
  const invalid = (): never => { throw Error('Invalid seat reclaim operation') }
  if (!nonblank(op.operation_id) || !integer(op.state_code) || !integer(op.attempt_count) || !Array.isArray(op.outstanding_steps)
    || !op.outstanding_steps.every(nonblank) || !Array.isArray(op.attempts) || !instant(op.updated_at)) invalid()
  const attempts = (op.attempts as unknown[]).map(object)
  if (!attempts.every(a => integer(a.attempt_number) && integer(a.state_code) && instant(a.recorded_at) && (a.code === null || nonblank(a.code)))) invalid()
  const steps = op.outstanding_steps as string[]
  return [...facts, fact('Reclaim operation', op.operation_id), fact('Operation state', coded(op.state_code, op.state_alias)),
    fact('Attempts', op.attempt_count), fact('Next attempt', when(op.next_attempt_at)), fact('Operation updated', when(op.updated_at)),
    fact('Outstanding steps', steps.length ? steps.map(step => RECLAIM_STEP_TEXT[step] ?? step).join(' · ') : 'None'),
    ...attempts.slice(-10).map(a => fact(`Attempt ${a.attempt_number} · ${when(a.recorded_at)}`, `${a.state_code}${a.code ? ` · ${a.code}` : ''}${a.stale_lease === true ? ' · stale lease, not applied' : ''}`))]
}

const DRIFT_NOTE = 'Vendor-reported, not pool truth: a drift row is an exception for a person to decide. It never frees, pools or reclaims a seat.'
const DRIFT_KIND_TEXT: Record<number, string> = { 7310: 'The vendor lacks the licence of an active holder', 7320: 'The vendor free count differs from the local pool',
  7330: 'The console seat count differs from the local count' }
/** C75: open vendor drift and the newest console count on the product detail. A malformed block throws; nothing is guessed. */
export function vendorReconcileFacts(value: unknown): { facts: { label: string; value: string }[]; notes: string[] } {
  if (value === null || value === undefined) return { facts: [], notes: [] }
  const r = object(value), invalid = (): never => { throw Error('Invalid vendor reconcile block') }
  if (r.basis !== 'vendor_reported_not_pool_truth' || !Array.isArray(r.open_drift)) invalid()
  const facts = (r.open_drift as unknown[]).map(object).map(row => {
    if (!uuid(row.event_id) || !nonblank(row.vendor_code) || !instant(row.detected_at) || (row.kind_code !== null && !integer(row.kind_code))
      || (row.person_id !== null && !nonblank(row.person_id))) invalid()
    const detail = object(row.detail), kind = integer(row.kind_code) ? DRIFT_KIND_TEXT[row.kind_code] ?? String(row.kind_code) : 'Recorded drift'
    const numbers = integer(detail.vendor_reported_free) && integer(detail.local_free_before_reservations)
      ? ` · vendor free ${detail.vendor_reported_free}, local free before reservations ${detail.local_free_before_reservations}`
      : integer(detail.observed_assigned_count) && integer(detail.local_assigned_count) ? ` · console ${detail.observed_assigned_count}, local ${detail.local_assigned_count}` : ''
    return fact(`Vendor drift · ${row.vendor_code} · ${estateWhen(row.detected_at as string)}`,
      `${kind}${nonblank(row.person_id) ? ` · holder ${row.person_id}` : ''}${numbers}${object(detail).proposal ? ' · reclaim proposed only, not executed' : ''}`)
  })
  const count = r.last_console_count === null ? null : object(r.last_console_count)
  if (count) {
    if (!integer(count.observed_assigned_count) || !integer(count.local_assigned_count) || !uuid(count.evidence_document_id) || !instant(count.recorded_at) || !nonblank(count.actor_person_id)) invalid()
    facts.push(fact(`Console seat count · ${estateWhen(count.recorded_at as string)}`,
      `Console ${count.observed_assigned_count}, local ${count.local_assigned_count} at the time · by ${count.actor_person_id} · evidence ${count.evidence_document_id}`))
  }
  return { facts, notes: facts.length ? [DRIFT_NOTE] : [] }
}

export function parseSoftwarePage(value: unknown, kind: SoftwareKind, expectedCursor?: string): SoftwarePage {
  const r = object(value)
  if (expectedCursor !== undefined && r.next_cursor === expectedCursor) throw Error('Repeated software cursor')
  if (!instant(r.computed_at) || (r.next_cursor !== null && !nonblank(r.next_cursor)) || !Array.isArray(r.items)) throw Error('Invalid software page')
  const notes = Array.isArray(r.notes) ? r.notes.filter((item): item is string => typeof item === 'string') : []
  return { items: r.items.map((item) => parseSoftwareRecord(item, kind)), nextCursor: r.next_cursor, computedAt: r.computed_at, notes }
}

export function parseSoftwareProduct(value: unknown, productId: string): SoftwareRecord & { seats: SoftwareRecord[]; historyUrl: string } {
  const record = parseSoftwareRecord(value, 'products')
  if (record.id !== productId) throw Error('Product identity mismatch')
  const r = object(value)
  const pool = r.pool === null ? null : object(r.pool)
  record.notes.unshift('Automated seat assignment is unavailable: provider execution and read-back are not connected. Manual entry requires a probed no-API product, console evidence and an approved request.')
  if (pool && (!integer(pool.seats_owned) || !integer(pool.seats_assigned) || !integer(pool.seats_free))) throw Error('Invalid pool projection')
  const term = r.term === null ? null : object(r.term)
  if (term && (!calendarDate(term.term_start) || !calendarDate(term.term_end) || !uuid(term.document_id))) throw Error('Invalid entitlement period')
  if (pool) {
    record.facts.push(fact('Seats owned', pool.seats_owned), fact('Seats assigned', pool.seats_assigned), fact('Seats free', pool.seats_free))
    if (pool.seats_reserved !== undefined) {
      if (!integer(pool.seats_reserved) || pool.seats_reserved < 0) throw Error('Invalid reserved seats')
      record.facts.push(fact('Seats reserved', pool.seats_reserved))
    }
  }
  else record.notes.push('NEEDS_LIVE_WIRE / N39: seats_owned is absent until the first entitlement period is recorded.')
  if (term) record.facts.push(fact('Term', `${term.term_start} – ${term.term_end}`), fact('Notice days', term.notice_period_days), fact('Seats contracted', term.seats_contracted), fact('Document ID', term.document_id))
  else record.notes.push('NEEDS_LIVE_WIRE / N41: no first entitlement period is recorded. Later periods are S34\'s.')
  const drift = vendorReconcileFacts(r.vendor_reconcile)
  record.facts.push(...drift.facts); record.notes.push(...drift.notes)
  const seats = Array.isArray(r.seats) ? r.seats.map((item) => parseSoftwareRecord({ ...(object(item)), product_name: record.title }, 'seats')) : []
  return { ...record, seats, historyUrl: `/api/software/products/${encodeURIComponent(productId)}/history` }
}

export function softwarePath(kind: SoftwareKind, cursor: string | null, query = ''): string {
  const q = new URLSearchParams({ limit: '25' }); if (query.trim()) q.set('q', query.trim()); if (cursor) q.set('after', cursor)
  return `/api/software/${kind}?${q}`
}

export function softwareForm(operation: SoftwareOperation, values: FormValues, options: SoftwareOptions): ContentSection[] {
  const v = values
  if (operation === 'product_propose') return [{ id: 'propose', title: 'Propose a software product', description: 'H starts at proposed. Vendor identity is a procurement read, not a new vendor record.',
    fields: [field(v, 'product_name', 'Product name', 'text', { required: true }), field(v, 'vendor_id', 'Vendor', 'select', { required: true, options: options.vendors }),
      field(v, 'vendor_name', 'Vendor name as recorded', 'text', { required: true }), field(v, 'business_owner_person_id', 'Business owner person ID', 'text', { required: true }),
      field(v, 'category', 'Category', 'text', { required: true }), field(v, 'data_processing', 'Data processed', 'textarea', { required: true }),
      field(v, 'data_residency', 'Where the data lives', 'text', { required: true }), field(v, 'sso_position', 'SSO position', 'text', { required: true }),
      field(v, 'reason', 'Reason', 'textarea', { required: true })] }]
  if (operation === 'record_probe') return [{ id: 'probe', title: 'Probed, not assumed', description: 'N6/N7: record the empirical admin-API capability and deprovisioning behaviour. Do not mark an unprobed vendor healthy.',
    fields: [field(v, 'admin_api_capability', 'Admin API capability', 'select', { required: true, options: [
      { value: 'none', label: 'None — manual entry only' }, { value: 'google_workspace', label: 'Google Workspace' },
      { value: 'microsoft_365', label: 'Microsoft 365' }, { value: 'adobe', label: 'Adobe' }] }),
      field(v, 'deprovisioning_probe', 'Probed deprovisioning behaviour', 'textarea', { required: true }), field(v, 'reason', 'Reason', 'textarea', { required: true })] }]
  if (operation === 'first_entitlement') return [{ id: 'term', title: 'First entitlement period', description: 'S26 writes the first I period only, including the permanently fixed acquisition lane. Later periods belong to contracts (S34).',
    fields: [field(v, 'acquisition_lane', 'Acquisition lane', 'select', { required: true, options: [{ value: 'bought_outright', label: 'Bought outright' }, { value: 'subscription', label: 'Subscription' }] }),
      field(v, 'term_start', 'Term start', 'date', { required: true }), field(v, 'term_end', 'Term end', 'date', { required: true }),
      field(v, 'notice_period_days', 'Notice period (days)', 'number', { required: true }), field(v, 'seats_contracted', 'Seats contracted', 'number', { required: true }),
      field(v, 'renewal_type_code', 'Renewal type code', 'number', { required: true, help: 'Unseeded N53 integer from the contract, not invented here.' }),
      field(v, 'document_id', 'Contract document ID', 'text', { required: true }), field(v, 'auto_renew', 'Auto-renew recorded', 'checkbox')] }]
  if (operation === 'assign_seat') return [{ id: 'assign', title: 'Assign from an approved request', description: 'There is no admin side-channel. The request must be 0250 executing and name this product.',
    fields: [field(v, 'person_id', 'Holder person ID', 'text', { required: true }), field(v, 'request_id', 'Approved request ID', 'text', { required: true })] }]
  if (operation === 'manual_seat_entry') return [{ id: 'manual', title: 'Manual seat where no admin API exists', description: 'Lawful only after the probe recorded capability none. Enter the identifier observed in the vendor console; do not invent one.',
    fields: [field(v, 'person_id', 'Holder person ID', 'text', { required: true }), field(v, 'request_id', 'Approved request ID', 'text', { required: true }),
      field(v, 'vendor_seat_external_id', 'Observed vendor-side identifier', 'text', { required: true }), field(v, 'evidence_ref', 'Evidence reference', 'textarea', { required: true })] }]
  if (operation === 'reclaim_seat') return [{ id: 'reclaim', title: 'Reclaim a seat', description: 'An API product queues a provider operation; open the seat to follow it. A no-API product completes from console evidence. Active holders are refused.',
    fields: [field(v, 'person_id', 'Holder person ID', 'text', { required: true }), field(v, 'evidence_ref', 'Evidence or outstanding-step note', 'textarea', { required: true })] }]
  if (operation === 'record_console_count') return [{ id: 'console-count', title: 'Vendor console seat count', description: 'For a product with no admin API. Enter the assigned-seat count read off the vendor console and the stored evidence document tagged to this vendor. A difference is filed as drift; the pool does not move.',
    fields: [field(v, 'observed_assigned_count', 'Assigned seats shown in the vendor console', 'number', { required: true }),
      field(v, 'evidence_document_id', 'Evidence document ID', 'text', { required: true })] }]
  if (operation === 'product_security_review') return [{ id: 'security', title: 'Security and compliance review', description: 'Required before activation.',
    fields: [field(v, 'security_review_outcome', 'Review outcome', 'textarea', { required: true }), field(v, 'reason', 'Reason', 'textarea', { required: true })] }]
  if (operation === 'reverse_event') return [{ id: 'reverse', title: 'Reversal', description: 'History is append-only. A wrong row is followed by a reversal, never an edit.',
    fields: [field(v, 'corrects_event_id', 'Event ID to reverse', 'text', { required: true }), field(v, 'reason', 'Reason', 'textarea', { required: true })] }]
  return [{ id: 'reason', title: SOFTWARE_LABELS[operation], description: 'Confirm the H-state change. Retirement is gated on zero assigned seats.',
    fields: [field(v, 'reason', 'Reason', 'textarea', { required: true })] }]
}

export function softwareBody(operation: SoftwareOperation, values: FormValues, record: SoftwareRecord | null, key: string): string {
  const text = (id: string) => String(values[id] ?? '').trim()
  const common = { operation, idempotency_key: key }
  if (operation === 'product_propose') return JSON.stringify({ ...common, product_name: text('product_name'), vendor_id: text('vendor_id'), vendor_name: text('vendor_name'),
    business_owner_person_id: text('business_owner_person_id'), category: text('category'), data_processing: text('data_processing'),
    data_residency: text('data_residency'), sso_position: text('sso_position'), reason: text('reason') })
  if (!record) throw Error('Open the product before this action.')
  if (operation === 'record_console_count') {
    // Posted to its own route, which names the product in the path and takes no operation field.
    const count = text('observed_assigned_count')
    if (!/^\d{1,7}$/.test(count)) throw Error('Enter the console seat count as a whole number.')
    return JSON.stringify({ idempotency_key: key, observed_assigned_count: Number(count), evidence_document_id: text('evidence_document_id') })
  }
  const product = { product_id: record.id, expected_event_id: String(record.raw.expected_event_id ?? record.raw.last_event_id ?? '') }
  if (operation === 'record_probe') return JSON.stringify({ ...common, ...product, admin_api_capability: text('admin_api_capability'), deprovisioning_probe: text('deprovisioning_probe'), reason: text('reason') })
  if (operation === 'first_entitlement') return JSON.stringify({ ...common, ...product, acquisition_lane: text('acquisition_lane'), term_start: text('term_start'), term_end: text('term_end'),
    auto_renew: values.auto_renew === true, notice_period_days: Number(text('notice_period_days')), seats_contracted: Number(text('seats_contracted')),
    document_id: text('document_id'), renewal_type_code: Number(text('renewal_type_code')) })
  if (operation === 'assign_seat') return JSON.stringify({ ...common, product_id: record.id, person_id: text('person_id'), request_id: text('request_id') })
  if (operation === 'manual_seat_entry') return JSON.stringify({ ...common, product_id: record.id, person_id: text('person_id'), request_id: text('request_id'),
    vendor_seat_external_id: text('vendor_seat_external_id'), evidence_ref: text('evidence_ref') })
  if (operation === 'reclaim_seat') return JSON.stringify({ ...common, product_id: record.id, person_id: text('person_id'), evidence_ref: text('evidence_ref') })
  if (operation === 'product_security_review') return JSON.stringify({ ...common, ...product, security_review_outcome: text('security_review_outcome'), reason: text('reason') })
  if (operation === 'reverse_event') return JSON.stringify({ ...common, product_id: record.id, corrects_event_id: text('corrects_event_id'), reason: text('reason') })
  return JSON.stringify({ ...common, ...product, reason: text('reason') })
}

export function softwareOperations(record: SoftwareRecord | null, roles: readonly number[]): SoftwareOperation[] {
  if (!record || record.kind === 'pools' || record.kind === 'seats') return roles.includes(10) ? ['product_propose'] : []
  const state = Number(record.raw.state_code)
  const ops: SoftwareOperation[] = []
  const it = roles.includes(10), security = roles.includes(50), sku = roles.includes(100)
  if (it) ops.push('product_propose')
  if (it && state === 1210) ops.push('product_review')
  if (it) ops.push('record_probe', 'first_entitlement')
  if (security) ops.push('product_security_review')
  if (sku && state === 1220) ops.push('product_approve')
  if (sku && state === 1230) ops.push('product_activate')
  if ((it || sku) && state === 1240) ops.push('product_deprecate')
  if (it && state === 1240 && record.raw.admin_api_capability === 'none') ops.push('manual_seat_entry')
  if (it && record.raw.admin_api_capability === 'none') ops.push('record_console_count')
  if (it && (state === 1240 || state === 1250)) ops.push('reclaim_seat', 'reverse_event')
  if (sku && state === 1250) ops.push('product_retire')
  return ops
}
