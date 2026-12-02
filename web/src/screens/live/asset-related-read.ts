import * as React from 'react'

type Fact = { k: string; v: string }
type Item = { title: string; when: string; detail: string; meta: string }
export type AssetSection = { status: 'unavailable' | 'loading' | 'error' | 'ready'; facts?: Fact[]; items?: Item[]; errorText?: string }
type Kind = 'history' | 'coverage' | 'source' | 'movements'
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const text = (v: unknown): v is string => typeof v === 'string'
const evidenceActor = (legacy: unknown, person: unknown) =>
  (uuid(legacy) && person === null) || (legacy === null && text(person) && !!person.trim())
const nullable = (v: unknown, check: (v: unknown) => boolean) => v === null || check(v)
const code = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= -32768 && v <= 32767
const instant = (v: unknown) => text(v) && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v))
const date = (v: unknown) => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
const paise = (v: unknown) => text(v) && /^-?\d+$/.test(v)
const shown = (v: unknown) => v === null || v === '' ? 'Unavailable' : String(v)

/** Validate every serialized row before giving the design any facts. Exact decimal
 * paise strings remain strings; recorded IDs are never resolved to invented names. */
export function parseAssetSection(kind: Kind, payload: unknown, assetId: string): AssetSection {
  if (!uuid(assetId)) throw new Error('Invalid asset reference')
  if (kind === 'movements') {
    if (!object(payload) || payload.asset_id !== assetId || !Array.isArray(payload.movements)) throw new Error('Invalid movement history')
    const rows: Record<string, unknown>[] = [], ids = new Set<string>()
    for (const row of payload.movements) {
      if (!object(row) || !uuid(row.movement_id) || ids.has(row.movement_id.toLowerCase()) ||
          !uuid(row.asset_id) || row.asset_id.toLowerCase() !== assetId.toLowerCase() ||
          !['to_state_code', 'action_code', 'custodian_kind_code', 'actor_kind_code', 'origin_system_code', 'movement_kind_code'].every(k => code(row[k])) ||
          !nullable(row.from_state_code, code) || !text(row.actor_id) || !row.actor_id.trim() ||
          !instant(row.recorded_at) || !nullable(row.event_at, instant) || (row.event_at === null && row.origin_system_code !== 40) ||
          !nullable(row.corrects_movement_id, uuid) || !nullable(row.loaner_return_by, date) || !nullable(row.trigger_code, code) ||
          !Object.prototype.hasOwnProperty.call(row, 'attribute_delta') ||
          !(row.custodian_kind_code === 10 && text(row.custodian_person_id) && row.custodian_person_id.trim() && row.custodian_location_id === null ||
            row.custodian_kind_code === 20 && row.custodian_person_id === null && uuid(row.custodian_location_id))) throw new Error('Invalid movement record')
      // PostgreSQL orders at microsecond precision; JS dates may collapse distinct events.
      ids.add(row.movement_id.toLowerCase()); rows.push(row)
    }
    const corrections = new Map<string, string[]>()
    for (const row of rows) if (row.corrects_movement_id !== null) {
      const corrected = String(row.corrects_movement_id).toLowerCase()
      corrections.set(corrected, [...(corrections.get(corrected) ?? []), String(row.movement_id)])
    }
    const state = (value: unknown) => value === null ? 'Unavailable' : String(value).padStart(4, '0')
    return { status: 'ready', items: rows.map(row => ({
      title: `Movement ${state(row.movement_kind_code)} · ${state(row.from_state_code)} → ${state(row.to_state_code)}`,
      when: row.event_at === null ? 'Event time unavailable' : String(row.event_at),
      detail: `Action: ${state(row.action_code)} · Custodian ${row.custodian_kind_code === 10 ? 'person' : 'location'}: ${row.custodian_person_id ?? row.custodian_location_id}` +
        (row.attribute_delta === null ? '' : ` · Recorded attributes: ${JSON.stringify(row.attribute_delta)}`) +
        (row.loaner_return_by === null ? '' : ` · Loan return by: ${row.loaner_return_by}`),
      meta: `Movement: ${row.movement_id} · Actor: ${row.actor_id} · Actor kind: ${state(row.actor_kind_code)} · Origin: ${state(row.origin_system_code)} · Recorded: ${row.recorded_at}` +
        (row.trigger_code === null ? '' : ` · Trigger: ${state(row.trigger_code)}`) +
        (row.corrects_movement_id === null ? '' : ` · Corrects: ${row.corrects_movement_id}`) +
        (corrections.has(String(row.movement_id).toLowerCase()) ? ` · Corrected by: ${corrections.get(String(row.movement_id).toLowerCase())!.join(', ')}` : ''),
    })) }
  }
  if (kind === 'source') {
    if (!object(payload) || payload.asset_id !== assetId || !Array.isArray(payload.source_rows)) throw new Error('Invalid asset source')
    const current = payload.current_holder
    if (!(current === null || (object(current) &&
        ['person_name', 'company_email', 'location_name'].every(k => nullable(current[k], text))))) throw new Error('Invalid asset source')
    const facts: Fact[] = []
    if (object(current)) facts.push({ k: 'Confirmed custodian', v: [current.person_name, current.company_email, current.location_name].filter(Boolean).join(' · ') || 'No custodian name recorded' })
    for (const row of payload.source_rows) {
      if (!object(row) || !text(row.sheet_tab) || !Number.isInteger(row.sheet_row_number) || Number(row.sheet_row_number) < 1 ||
          !['status_raw', 'site_raw', 'assigned_to', 'employee_id'].every(k => nullable(row[k], text)) ||
          !Array.isArray(row.issues) || !row.issues.every(text)) throw new Error('Invalid workbook source row')
      facts.push({ k: `Workbook: ${row.sheet_tab}, row ${row.sheet_row_number}`,
        v: `Reported holder: ${shown(row.assigned_to)} · Employee ID: ${shown(row.employee_id)} · Location: ${shown(row.site_raw)} · Status: ${shown(row.status_raw)}` })
      if (row.issues.length) facts.push({ k: 'Source review', v: row.issues.join(', ').replaceAll('_', ' ') })
    }
    if (payload.source_rows.length) facts.push({ k: 'Source status', v: 'Workbook assignments are reported values. Physical custody is confirmed separately.' })
    return { status: 'ready', facts }
  }
  const rows = kind === 'history' ? payload : object(payload) ? payload.coverages : null
  if (!Array.isArray(rows)) throw new Error('Invalid related records')
  if (kind === 'coverage' && (!object(payload) || typeof payload.in_coverage_today !== 'boolean' || payload.in_coverage_today !== (rows.length > 0))) throw new Error('Invalid coverage result')
  const ids = new Set<string>()
  for (const r of rows) {
    if (!object(r)) throw new Error('Invalid related record')
    const id = kind === 'history' ? r.event_id : r.coverage_id
    if (!uuid(id) || ids.has(id.toLowerCase()) || !uuid(r.asset_id) || r.asset_id.toLowerCase() !== assetId.toLowerCase() ||
        !instant(r.recorded_at) || !nullable(r.cost_paise, paise) || !text(r.currency) || !r.currency.trim() ||
        !nullable(r.document_id, uuid)) throw new Error('Invalid related record')
    ids.add(id.toLowerCase())
    if (kind === 'history') {
      if (!code(r.event_type_code) || !instant(r.event_at) || !uuid(r.actor_id) ||
          !['vendor_name', 'description'].every(k => nullable(r[k], text)) ||
          !nullable(r.ticket_id, uuid) || !nullable(r.corrects_event_id, uuid)) throw new Error('Invalid service event')
    } else if (!code(r.coverage_type_code) || !code(r.source_code) || !evidenceActor(r.confirmed_by_actor_id, r.confirmed_by_person_id) ||
        !['provider_name', 'policy_or_contract_number', 'scope_note', 'fx_rate'].every(k => nullable(r[k], text)) ||
        !nullable(r.starts_on, date) || !date(r.coverage_until) || !nullable(r.fx_date, date) ||
        !instant(r.valid_from) || !nullable(r.valid_to, instant)) throw new Error('Invalid coverage record')
  }
  if (kind === 'history') return { status: 'ready', items: rows.map(r => ({
    title: `Service event ${String(r.event_type_code).padStart(4, '0')}`,
    when: r.event_at,
    detail: `Description: ${shown(r.description)} · Vendor: ${shown(r.vendor_name)} · Cost: ${shown(r.cost_paise)}${r.cost_paise === null ? '' : ` paise (${r.currency})`}`,
    meta: `Event: ${r.event_id} · Actor: ${r.actor_id} · Recorded: ${r.recorded_at} · Ticket: ${shown(r.ticket_id)} · Document: ${shown(r.document_id)} · Corrects event: ${shown(r.corrects_event_id)}`,
  })) }
  return { status: 'ready', facts: rows.length ? rows.flatMap((r, i) => {
    const prefix = rows.length > 1 ? `Record ${i + 1} · ` : ''
    return [
      { k: prefix + 'Coverage type code', v: String(r.coverage_type_code).padStart(4, '0') },
      { k: prefix + 'Provider', v: shown(r.provider_name) },
      { k: prefix + 'Policy or contract', v: shown(r.policy_or_contract_number) },
      { k: prefix + 'Recorded period', v: `${shown(r.starts_on)} → ${r.coverage_until}` },
      { k: prefix + 'Scope note', v: shown(r.scope_note) },
      { k: prefix + 'Recorded cost', v: r.cost_paise === null ? 'Unavailable' : `${r.cost_paise} paise (${r.currency})` },
      { k: prefix + 'Record provenance', v: `Coverage: ${r.coverage_id} · Source code: ${r.source_code} · ${r.confirmed_by_person_id === null ? `Legacy actor UUID: ${r.confirmed_by_actor_id}` : `Confirmed by person: ${r.confirmed_by_person_id}`} · Recorded: ${r.recorded_at} · Document: ${shown(r.document_id)}` },
    ]
  }) : [{ k: 'Recorded coverage', v: 'No current coverage recorded.' }] }
}

export function startAssetSectionRead(kind: Kind, assetId: string, publish: (state: AssetSection) => void, onSessionExpired?: () => void): () => void {
  const controller = new AbortController()
  publish({ status: 'loading' })
  void (async () => {
    try {
      if (!uuid(assetId)) throw new Error('Invalid asset reference')
      const response = await fetch(`/api/assets/${encodeURIComponent(assetId)}/${kind}`, {
        headers: { accept: 'application/json' }, signal: controller.signal, cache: 'no-store',
      })
      if (controller.signal.aborted) return
      if (response.status === 401) onSessionExpired?.()
      if (!response.ok) throw new Error('Related record read refused')
      const payload: unknown = await response.json()
      if (!controller.signal.aborted) publish(parseAssetSection(kind, payload, assetId))
    } catch {
      if (!controller.signal.aborted) publish({ status: 'error', errorText: kind === 'movements' ? 'Movement history did not load.' : kind === 'history' ? 'Service history did not load.' : kind === 'source' ? 'Holder and workbook records did not load.' : 'Recorded coverage did not load.' })
    }
  })()
  return () => controller.abort()
}

export function useAssetSection(kind: Kind, assetId: string, enabled: boolean, onSessionExpired?: () => void) {
  const [section, setSection] = React.useState<AssetSection>({ status: 'unavailable' })
  const [attempt, retry] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    if (!enabled) { setSection({ status: 'unavailable' }); return }
    return startAssetSectionRead(kind, assetId, setSection, onSessionExpired)
  }, [kind, assetId, enabled, attempt, onSessionExpired])
  return { ...section, onRetry: retry }
}
