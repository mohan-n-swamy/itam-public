// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import type { IntegrationConfigView, IntegrationHealth, IntegrationOverview } from '../../../../src/services/integration-portal'
import { instant, object, WorkflowError, failureText } from './workflow-api'

export type { IntegrationConfigView, IntegrationHealth, IntegrationOverview }
export type IntegrationRow = IntegrationHealth & { config: IntegrationConfigView | null }
const text = (v: unknown): v is string => typeof v === 'string'
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const integer = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v)
const freshness = (v: unknown): v is IntegrationHealth['freshness'] => v === 'fresh' || v === 'stale' || v === 'unknown'

function parseConfig(value: unknown): IntegrationConfigView | null {
  if (value === null) return null
  const r = object(value)
  if (!nonblank(r.system_code) || !(r.capability === null || text(r.capability))
      || !(r.credential_reference_name === null || text(r.credential_reference_name))
      || !(r.credential_location === null || text(r.credential_location))
      || !(r.staleness_limit_seconds === null || integer(r.staleness_limit_seconds))
      || !(r.state_code === null || integer(r.state_code)) || !(r.state_alias === null || nonblank(r.state_alias))) {
    throw Error('Invalid integration config record')
  }
  return r as IntegrationConfigView
}
function parseRow(value: unknown): IntegrationRow {
  const r = object(value)
  if (!nonblank(r.source_code) || !(r.sync_status === null || text(r.sync_status))
      || !(r.last_synced_at === null || instant(r.last_synced_at)) || !(r.age_seconds === null || integer(r.age_seconds))
      || !freshness(r.freshness) || !(r.last_attempt_at === null || instant(r.last_attempt_at))
      || !(r.last_ok_at === null || instant(r.last_ok_at)) || !integer(r.consecutive_failures)
      || !(r.last_error_code === null || integer(r.last_error_code)) || !(r.breaker_state_code === null || integer(r.breaker_state_code))
      || !(r.breaker_opened_at === null || instant(r.breaker_opened_at)) || r.breaker_state_alias !== null) {
    throw Error('Invalid integration row')
  }
  return { ...(r as object), config: parseConfig(r.config) } as IntegrationRow
}
export function parseIntegrationOverview(value: unknown): IntegrationOverview {
  const r = object(value)
  if (!Array.isArray(r.integrations) || !(r.registry_status === 'ok' || r.registry_status === 'not_migrated') || !instant(r.computed_at)) {
    throw Error('Invalid integration overview')
  }
  const integrations = r.integrations.map(parseRow)
  if (new Set(integrations.map(row => row.source_code)).size !== integrations.length) throw Error('Duplicate integration source codes')
  return { integrations, registry_status: r.registry_status, computed_at: r.computed_at }
}
/** N88-shaped: breaker_state_alias is always null (M12 seeds no breaker
 * vocabulary); this renders the raw code rather than guessing a label. */
export const breakerLabel = (row: IntegrationRow): string => row.breaker_state_code === null
  ? 'No breaker transition recorded' : `Breaker code ${row.breaker_state_code} (unlabeled — no breaker vocabulary seeded)`
export const freshnessLabel = (row: IntegrationRow): string => row.freshness === 'fresh' ? 'Fresh'
  : row.freshness === 'stale' ? `Stale${row.age_seconds !== null ? ` (${Math.floor(row.age_seconds / 3600)}h old)` : ''}` : 'Unknown'
export function integrationFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      IntegrationRetryUnsupportedError: 'Manual retry is not wired to an owning connector runner yet. This action is unavailable.',
      IntegrationBreakerOverrideRefusedError: 'A deliberate breaker reset is refused: no acknowledgement can turn a red status green without the owning integration recording it.',
      IntegrationAccessRefused: 'You cannot view this integration overview. Reload to see your current access.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
