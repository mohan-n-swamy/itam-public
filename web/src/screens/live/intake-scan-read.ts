import { normaliseSerial } from '../../../../src/services/asset-registry'
import { parseAssetRecord, type AssetRecord } from './asset-detail-read'

export type IntakeScanRead =
  | { status: 'idle' | 'invalid'; checkedSerial: null; asset: null }
  | { status: 'loading' | 'not-found' | 'error'; checkedSerial: string; asset: null }
  | { status: 'ready'; checkedSerial: string; asset: AssetRecord }

export function startIntakeScanRead(rawSerial: string, publish: (state: IntakeScanRead) => void, onSessionExpired?: () => void): () => void {
  const controller = new AbortController()
  const checkedSerial = normaliseSerial(rawSerial)
  // buildServer retains Fastify's 100-character route-parameter limit.
  if (!checkedSerial || checkedSerial.length > 100) {
    publish({ status: 'invalid', checkedSerial: null, asset: null })
    return () => controller.abort()
  }
  publish({ status: 'loading', checkedSerial, asset: null })
  void (async () => {
    try {
      const response = await fetch('/api/assets/by-serial/' + encodeURIComponent(checkedSerial), {
        headers: { accept: 'application/json' }, signal: controller.signal, cache: 'no-store',
      })
      if (controller.signal.aborted) return
      if (response.status === 401) onSessionExpired?.()
      if (response.status !== 404 && !response.ok) throw new Error('Serial lookup refused')
      const payload: unknown = await response.json()
      if (controller.signal.aborted) return
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid serial lookup response')
      const row = payload as Record<string, unknown>
      if (response.status === 404) {
        if (row.error !== 'not_found') throw new Error('Serial lookup unavailable')
        publish({ status: 'not-found', checkedSerial, asset: null })
        return
      }
      const asset = parseAssetRecord(payload, typeof row.asset_id === 'string' ? row.asset_id : '')
      if (normaliseSerial(asset.serial_number) !== checkedSerial) throw new Error('Serial lookup mismatch')
      publish({ status: 'ready', checkedSerial, asset })
    } catch {
      if (!controller.signal.aborted) publish({ status: 'error', checkedSerial, asset: null })
    }
  })()
  return () => controller.abort()
}
