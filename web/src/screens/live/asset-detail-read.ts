const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TEXT_FIELDS = ['serial_number', 'asset_tag', 'vendor_or_seller', 'invoice_number', 'po_reference', 'cpu', 'ram', 'disk', 'os', 'model', 'state_alias'] as const
const DATE_FIELDS = ['purchase_date', 'warranty_until', 'applecare_until', 'insurance_until'] as const
type TextField = typeof TEXT_FIELDS[number]
type DateField = typeof DATE_FIELDS[number]

export type AssetRecord = Readonly<Record<TextField | DateField, string | null> & {
  asset_id: string
  asset_class_code: number
  asset_class_alias?: string | null
  person_issuable: boolean
  location_bound: boolean
  data_bearing: boolean
  config_source_code: number | null
  config_captured_at: string | null
  merged_into_id: string | null
  active: boolean
  created_at: string
  state_code: number | null
  as_of_movement_id: string | null
}>

export type AssetDetailRead =
  | { status: 'loading' | 'error' | 'not-found'; asset: null }
  | { status: 'ready'; asset: AssetRecord }

const uuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const smallint = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= -32768 && v <= 32767
const instant = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v))
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v

/** By-ID reads legitimately include inactive and merged records. Unlike the list
 * validator, this validates one complete record and binds it to the requested ID. */
export function parseAssetRecord(value: unknown, requestedId: string): AssetRecord {
  if (!uuid(requestedId) || !value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid asset record')
  const r = value as Record<string, unknown>
  if (!uuid(r.asset_id) || r.asset_id.toLowerCase() !== requestedId.toLowerCase() ||
      !smallint(r.asset_class_code) || !['person_issuable', 'location_bound', 'data_bearing', 'active'].every(key => typeof r[key] === 'boolean') ||
      !(r.asset_class_alias === undefined || r.asset_class_alias === null || typeof r.asset_class_alias === 'string') ||
      !TEXT_FIELDS.every(key => r[key] === null || typeof r[key] === 'string') ||
      !DATE_FIELDS.every(key => r[key] === null || date(r[key])) ||
      !(r.config_source_code === null || smallint(r.config_source_code)) ||
      !(r.config_captured_at === null || instant(r.config_captured_at)) || !instant(r.created_at) ||
      !(r.merged_into_id === null || uuid(r.merged_into_id)) ||
      !(r.as_of_movement_id === null || uuid(r.as_of_movement_id)) ||
      !(r.state_code === null || (smallint(r.state_code) && r.state_code >= 101 && r.state_code <= 199))) throw new Error('Invalid asset record')
  return r as AssetRecord
}

export function startAssetDetailRead(assetId: string, publish: (state: AssetDetailRead) => void, onSessionExpired?: () => void): () => void {
  const controller = new AbortController()
  publish({ status: 'loading', asset: null })
  void (async () => {
    try {
      if (!uuid(assetId)) throw new Error('Invalid asset ID')
      const response = await fetch('/api/assets/' + encodeURIComponent(assetId), {
        headers: { accept: 'application/json' }, signal: controller.signal, cache: 'no-store',
      })
      if (controller.signal.aborted) return
      if (response.status === 401) onSessionExpired?.()
      if (response.status === 404) {
        publish({ status: 'not-found', asset: null })
        return
      }
      if (!response.ok) throw new Error('Asset read refused')
      const payload: unknown = await response.json()
      if (controller.signal.aborted) return
      publish({ status: 'ready', asset: parseAssetRecord(payload, assetId) })
    } catch {
      if (!controller.signal.aborted) publish({ status: 'error', asset: null })
    }
  })()
  return () => controller.abort()
}
