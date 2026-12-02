import { calendarDate, instant, object, uuid } from './workflow-api'
import type { RecordColumns } from './RecordContent'
import type { AssetFilters } from './S9AssetRegister'

export type EstateKind = 'people' | 'locations' | 'holdings' | 'history' | 'stock' | 'audit' | 'sync'
export type EstateRecord = { id: string; title: string; cells: RecordColumns;
  facts: { label: string; value: string }[]; events: { id: string; label: string; detail: string; at: string }[];
  assetId?: string; drilldowns?: { id: string; label: string; filters: AssetFilters }[] }
export type EstatePage = { items: EstateRecord[]; total: number; nextCursor: string | null;
  computedAt: string; peopleFeedAsOf: string; notes: string[] }
const bad = (): never => { throw Error('The estate response was incomplete or inconsistent. Reload the record.') }
const text = (v: unknown): string => typeof v === 'string' ? v : bad()
const id = (v: unknown): string => typeof v === 'string' && v.trim() && !/[\u0000-\u001f\u007f]/.test(v) ? v : bad()
const identifier = (v: unknown): string => uuid(v) ? v : bad()
const bool = (v: unknown): boolean => typeof v === 'boolean' ? v : bad()
const integer = (v: unknown): number => typeof v === 'number' && Number.isSafeInteger(v) ? v : bad()
const count = (v: unknown): number => integer(v) >= 0 ? v as number : bad()
const code = (v: unknown): number => integer(v) > 0 ? v as number : bad()
const stamp = (v: unknown): string => instant(v) ? v : bad()
const date = (v: unknown): string => calendarDate(v) ? v : bad()
const array = (v: unknown): unknown[] => Array.isArray(v) ? v : bad()
const nullable = <T>(value: unknown, read: (v: unknown) => T): T | null => value === null ? null : read(value)
export const estateShown = (v: string | number | boolean | null): string => v === null || v === '' ? 'Not recorded' : typeof v === 'boolean' ? v ? 'Yes' : 'No' : String(v)
export const estateWhen = (v: string): string => new Date(v).toLocaleString()
const coded = (v: number | null, alias: string | null = null): string => v === null ? 'Not recorded' : [String(v).padStart(4, '0'), alias].filter(Boolean).join(' · ')
type Fact = EstateRecord['facts'][number]
const fact = (label: string, v: string | number | boolean | null): Fact => ({ label, value: estateShown(v) })
const timestampFact = (label: string, v: string | null): Fact => fact(label, v === null ? null : estateWhen(v))
const namedCode = (r: Record<string, unknown>, key: string): string => coded(code(r[`${key}_code`]), nullable(r[`${key}_alias`], text))

function sourceEvents(input: unknown): EstateRecord['events'] {
  const seen = new Set<string>()
  return array(input).map(value => {
    const s = object(value); const key = identifier(s.staging_row_id)
    if (seen.has(key)) bad(); seen.add(key)
    const digest = id(s.file_digest); const tab = id(s.sheet_tab); const row = code(s.sheet_row_number)
    const issues = count(s.issue_count)
    return { id: key, label: `Workbook source · ${tab}, row ${row}`,
      detail: [`File digest: ${digest}`, `Reported status: ${estateShown(nullable(s.status_reported, text))}`,
        `Reported location: ${estateShown(nullable(s.location_reported, text))}`, `Import issues: ${issues}`].join(' · '),
      at: estateWhen(stamp(s.imported_at)) }
  })
}

function asset(r: Record<string, unknown>, kind: 'holdings' | 'stock'): EstateRecord {
  const key = identifier(r.asset_id); const tag = nullable(r.asset_tag, text); const serial = nullable(r.serial_number, text)
  const model = nullable(r.model, text); const active = bool(r.active); const assetClass = namedCode(r, 'asset_class')
  const state = nullable(r.state_code, code); const movement = nullable(r.custody_movement_id, identifier)
  const observed = nullable(r.custody_observed_at, stamp); const recorded = nullable(r.custody_recorded_at, stamp)
  const verified = bool(r.verified_custody)
  const held = bool(r[kind === 'holdings' ? 'held_by_person' : 'recorded_at_location'])
  const reported = bool(r[kind === 'holdings' ? 'workbook_reported_assignment' : 'workbook_reported_at_location'])
  if (verified && (!held || !movement || !observed)) bad()
  const label = tag || serial || key
  return { id: key, title: label, assetId: key,
    cells: [label, estateShown(serial), assetClass, coded(state), verified ? 'Verified custody' : held ? 'Unverified ledger entry' : 'Workbook report only'],
    facts: [fact('Asset ID', key), fact('Asset tag', tag), fact('Serial number', serial), fact('Model', model),
      fact('Asset class', assetClass), fact('Active record', active), fact('Custody state', coded(state)),
      fact(kind === 'holdings' ? 'Ledger names this person' : 'Ledger names this location', held),
      fact(kind === 'holdings' ? 'Workbook reports this assignment' : 'Workbook reports this location', reported),
      fact('Verified custody for this selection', verified), fact('Custody movement', movement),
      timestampFact('Custody observed at', observed), timestampFact('Custody recorded at', recorded),
      ...(kind === 'holdings' ? [fact('Loaner return by', nullable(r.loaner_return_by, date))] : [])],
    events: sourceEvents(r.source_links) }
}

export function parseEstateRecord(value: unknown, kind: EstateKind): EstateRecord {
  const r = object(value)
  if (kind === 'people') {
    const key = id(r.person_id); const name = text(r.name); const email = nullable(r.company_email, text)
    const status = id(r.status); if (!['active', 'pending', 'missing', 'exited'].includes(status)) bad()
    const department = nullable(r.department, text); const city = nullable(r.city, text)
    return { id: key, title: name || key, cells: [name || key, estateShown(email), estateShown(department), status, estateShown(city)],
      facts: [fact('Person ID', key), fact('Employee ID', id(r.employee_id)), fact('Name', name), fact('Company email', email),
        fact('HR status', status), fact('Department', department), fact('Designation', nullable(r.designation, text)),
        fact('Office city', city), fact('Date of joining', nullable(r.date_of_joining, date)), fact('Date of exit', nullable(r.date_of_exit, date))], events: [] }
  }
  if (kind === 'locations') {
    const key = identifier(r.location_id); const name = id(r.name); const city = id(r.city); const active = bool(r.active)
    const verified = count(r.verified_asset_count); const reported = count(r.workbook_reported_rows)
    return { id: key, title: name, cells: [name, city, active ? 'Active' : 'Inactive', String(verified), String(reported)],
      facts: [fact('Location ID', key), fact('Name', name), fact('City', city), fact('Active', active),
        fact('Verified assets', verified), fact('Workbook reported rows', reported)], events: [] }
  }
  if (kind === 'stock' || (kind === 'holdings' && r.kind === 'asset')) return asset(r, kind)
  if (kind === 'holdings') {
    if (r.kind !== 'licence' || r.basis !== 'licence_seat_ledger') bad()
    const product = id(r.product_id); const seat = id(r.vendor_seat_external_id)
    const assigned = stamp(r.assigned_at); const state = code(r.seat_state_code)
    return { id: `licence:${product}:${seat}`, title: seat,
      cells: [seat, product, 'Software licence', coded(state), 'Recorded seat ledger'],
      facts: [fact('Product ID', product), fact('Vendor seat reference', seat), timestampFact('Assigned at', assigned),
        fact('Seat state', coded(state)), fact('Assignment source code', coded(code(r.assignment_source_code))),
        fact('Last event', identifier(r.last_event_id)), fact('Read basis', 'Recorded seats only')], events: [] }
  }
  if (kind === 'history') {
    const key = identifier(r.event_id); const eventKind = id(r.kind); const at = nullable(r.event_at, stamp)
    if (!['custody', 'people', 'licence'].includes(eventKind)) bad()
    const facts = [fact('Event ID', key), fact('Event family', eventKind), timestampFact('Occurred at', at)]
    let operation: string; let target: string; let actor: string
    if (eventKind === 'people') {
      operation = id(r.event_type); target = 'HR person event'; actor = 'Not supplied by this read'
      facts.push(fact('Event type', operation))
    } else {
      operation = coded(code(r[eventKind === 'custody' ? 'action_code' : 'event_kind_code']))
      target = eventKind === 'custody' ? identifier(r.asset_id) : estateShown(nullable(r.product_id, id))
      actor = eventKind === 'custody' ? id(r.actor_id) : estateShown(nullable(r.actor_id, id))
      facts.push(fact('Action code', operation), fact(eventKind === 'custody' ? 'Asset ID' : 'Product ID', target),
        fact('Actor ID', actor), fact('Actor kind code', coded(eventKind === 'custody' ? code(r.actor_kind_code) : nullable(r.actor_kind_code, code))),
        timestampFact('Recorded at', stamp(r.recorded_at)), fact('Corrects event', nullable(r.corrects_event_id, identifier)))
      if (eventKind === 'custody') facts.push(fact('Asset tag', nullable(r.asset_tag, text)),
        fact('From state', coded(nullable(r.from_state_code, code))), fact('To state', coded(code(r.to_state_code))), fact('Origin code', coded(code(r.origin_system_code))))
      else facts.push(fact('Request ID', nullable(r.request_id, identifier)))
    }
    return { id: `${eventKind}:${key}`, title: `${eventKind} event`, cells: [at === null ? 'Observation time not recorded' : estateWhen(at), eventKind, operation, target, actor], facts, events: [] }
  }
  if (kind === 'audit') {
    const key = identifier(r.event_id); const actorKind = code(r.actor_kind_code)
    const person = nullable(r.actor_person_id, id); const service = nullable(r.service_identity_code, code)
    if ((actorKind !== 10 && actorKind !== 20) || (actorKind === 10 ? person === null || service !== null : person !== null || service === null)) bad()
    const name = nullable(r.actor_name, text); const serviceAlias = nullable(r.service_identity_alias, text)
    const actor = actorKind === 10 ? `Human · ${name || person}` : `Service · ${coded(service, serviceAlias)}`
    const action = namedCode(r, 'action'); const entity = namedCode(r, 'entity_type'); const target = id(r.entity_id)
    const at = stamp(r.event_at); const recorded = stamp(r.recorded_at); const changes = array(r.changed_fields).map(text)
    return { id: key, title: `Audit event ${key}`, cells: [estateWhen(recorded), actor, action, entity, target],
      facts: [fact('Event ID', key), fact('Actor kind', actorKind === 10 ? 'Human' : 'Service'), fact('Actor person ID', person),
        fact('Actor name', name), fact('Service identity', coded(service, serviceAlias)), fact('Action', action),
        fact('Entity type', entity), fact('Entity ID', target), fact('Request ID', nullable(r.request_id, identifier)),
        timestampFact('Occurred at', at), timestampFact('Recorded at', recorded),
        fact('Changed field names', changes.length ? changes.join(', ') : 'No field names recorded')], events: [] }
  }
  const key = id(r.source); const status = id(r.status); const freshness = id(r.freshness)
  if (!['fresh', 'stale', 'unknown'].includes(freshness)) bad()
  const last = nullable(r.last_synced_at, stamp); const records = nullable(r.records_synced, count)
  return { id: key, title: key, cells: [key, status, freshness, last ? estateWhen(last) : 'Not recorded', estateShown(records)],
    facts: [fact('Source', key), fact('Status', status), fact('Freshness', freshness), timestampFact('Last synced at', last),
      fact('Recorded error present', bool(r.has_error)), fact('Records synced', records),
      fact('Age in seconds', nullable(r.age_seconds, integer)), fact('Freshness limit in seconds', nullable(r.maximum_age_seconds, count))], events: [] }
}

export function parseEstatePage(value: unknown, kind: EstateKind, priorCursor?: string): EstatePage {
  const p = object(value); const raw = array(p.items); const items = raw.map(item => parseEstateRecord(item, kind))
  const total = count(p.total); const cursor = nullable(p.next_cursor, id)
  if (items.length > 100 || items.length > total || new Set(items.map(item => item.id)).size !== items.length
      || (cursor !== null && (items.length === 0 || cursor === priorCursor))) bad()
  const notes: string[] = []
  if (kind === 'holdings') {
    if (!['exact_employee_id', 'ambiguous_employee_id'].includes(text(p.source_assignment_match)) || p.software_basis !== 'recorded_seats_only') bad()
    notes.push(p.source_assignment_match === 'ambiguous_employee_id'
      ? 'The employee ID is ambiguous. Workbook assignment matching is withheld.'
      : 'Workbook assignments use an exact employee ID match. A workbook report does not prove custody.')
    notes.push('Software shows recorded seats only.')
  }
  return { items, total, nextCursor: cursor, computedAt: stamp(p.computed_at), peopleFeedAsOf: stamp(p.people_feed_as_of), notes }
}

export function parseEstateLocation(value: unknown, expectedId: string): EstateRecord & { computedAt: string; peopleFeedAsOf: string } {
  const r = object(value); const key = identifier(r.location_id); if (key !== expectedId) bad()
  const name = id(r.name); const city = id(r.city); const active = bool(r.active)
  const states = array(r.state_counts).map(value => { const s = object(value); return {
    state: code(s.state_code), verified: count(s.verified_asset_count), unverified: count(s.unverified_ledger_count) } })
  if (new Set(states.map(state => state.state)).size !== states.length) bad()
  return { id: key, title: name, cells: [name, city, active ? 'Active' : 'Inactive', '', ''],
    drilldowns: [{ id: 'location-register', label: 'Open recorded location stock', filters: { location_id: key } },
      ...states.flatMap(s => [
        { id: `location-${s.state}-verified`, label: `State ${s.state} · verified (${s.verified})`, filters: { location_id: key, state_code: s.state, verified_custody: true } },
        { id: `location-${s.state}-unverified`, label: `State ${s.state} · unverified (${s.unverified})`, filters: { location_id: key, state_code: s.state, verified_custody: false } },
      ])],
    facts: [fact('Location ID', key), fact('Name', name), fact('City', city), fact('Active', active),
      fact('Workbook reported rows', count(r.workbook_reported_rows)), fact('Distinct workbook reported assets', count(r.workbook_reported_assets)),
      ...states.flatMap(s => [fact(`${coded(s.state)} · verified assets`, s.verified), fact(`${coded(s.state)} · unverified ledger entries`, s.unverified)])],
    events: [], computedAt: stamp(r.computed_at), peopleFeedAsOf: stamp(r.people_feed_as_of) }
}

export function parseEstateSummary(value: unknown): EstateRecord & { computedAt: string; peopleFeedAsOf: string } {
  const r = object(value); if (r.register_basis !== 'active_registered_assets') bad()
  const total = count(r.active_registered_assets), verified = count(r.verified_custody_assets), unverified = count(r.unverified_custody_assets)
  const breakdown = array(r.asset_breakdown).map(value => { const a = object(value); return {
    classCode: code(a.asset_class_code), state: nullable(a.state_code, code), verified: bool(a.verified_custody), count: count(a.count) } })
  if (verified + unverified !== total || breakdown.reduce((sum, row) => sum + row.count, 0) !== total
      || breakdown.filter(row => row.verified).reduce((sum, row) => sum + row.count, 0) !== verified
      || new Set(breakdown.map(row => `${row.classCode}:${row.state}:${row.verified}`)).size !== breakdown.length) bad()
  const people = array(r.people_by_status).map(value => { const p = object(value); return { status: id(p.status), count: count(p.count) } })
  const requests = array(r.requests_by_state).map(value => { const p = object(value); return { state: nullable(p.request_state_code, code), count: count(p.count) } })
  const evidence = object(r.workbook_evidence); const sourceRows = count(evidence.source_rows), linkedRows = count(evidence.linked_rows)
  const linkedAssets = count(evidence.linked_assets), flaggedRows = count(evidence.flagged_rows)
  if (linkedRows > sourceRows || linkedAssets > linkedRows || flaggedRows > sourceRows) bad()
  const configurations = r.configuration_breakdown === undefined ? [] : array(r.configuration_breakdown).map(value => {
    const c = object(value); return { assetClass: code(c.asset_class_code), cpu: text(c.cpu), ram: text(c.ram), disk: text(c.disk), os: text(c.os), count: count(c.count) }
  })
  const custody = r.custody_breakdown === undefined ? [] : array(r.custody_breakdown).map(value => {
    const c = object(value); const kind = id(c.custody_kind)
    if (!['person', 'location', 'unassigned'].includes(kind)) bad()
    return { kind, location: nullable(c.location_name, text), city: nullable(c.city, text), count: count(c.count) }
  })
  return { id: 'estate-summary', title: 'Portfolio', cells: ['', '', '', '', ''],
    drilldowns: [{ id: 'all-assets', label: 'All registered assets', filters: {} },
      { id: 'verified-assets', label: 'Verified custody', filters: { verified_custody: true } },
      { id: 'unverified-assets', label: 'Unverified custody', filters: { verified_custody: false } },
      ...breakdown.map((a, i) => ({ id: `split-${i}`, label: `Class ${a.classCode} · ${a.state === null ? 'no state' : `state ${a.state}`} · ${a.verified ? 'verified' : 'unverified'}`,
        filters: { asset_class_code: a.classCode, verified_custody: a.verified, ...(a.state === null ? { custody_state_missing: true } : { state_code: a.state }) } }))],
      facts: [fact('Read basis', 'Active registered assets'), fact('Active registered assets', total), fact('Verified custody assets', verified),
      fact('Assets without verified custody', unverified), fact('Workbook source rows', sourceRows), fact('Linked workbook rows', linkedRows),
      fact('Distinct linked assets', linkedAssets), fact('Flagged workbook rows', flaggedRows),
      ...people.map(p => fact(`People · ${p.status}`, p.count)), ...requests.map(p => fact(`Requests · ${coded(p.state)}`, p.count)),
      ...breakdown.map(a => fact(`Class ${coded(a.classCode)} · custody ${coded(a.state)} · ${a.verified ? 'verified' : 'unverified'}`, a.count)),
      ...configurations.map(c => fact(`Configuration · class ${coded(c.assetClass)} · ${c.cpu} · ${c.ram} · ${c.disk} · ${c.os}`, c.count)),
      ...custody.map(c => fact(`Custody · ${c.kind}${c.location ? ` · ${c.location}${c.city ? `, ${c.city}` : ''}` : ''}`, c.count))],
    events: [], computedAt: stamp(r.computed_at), peopleFeedAsOf: stamp(r.people_feed_as_of) }
}
