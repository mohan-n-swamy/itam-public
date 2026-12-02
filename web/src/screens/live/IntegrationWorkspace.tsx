// rigor: small — bounded glm-places lane slice; governed by repo-root .rigor.md § "Full product completion" (root, 2026-09-07) and .session/itam-operational-launch/swarm/results/glm-places/rigor-lane.md
import * as React from 'react'
import RecordContent from './RecordContent'
import { action, type ContentAction } from './workflow-content'
import { workflowJson, WorkflowError } from './workflow-api'
import { estateShown, estateWhen } from './estate-read'
import { parseIntegrationOverview, breakerLabel, freshnessLabel, integrationFailure, type IntegrationRow } from './integration-content'
import { parseDigestPage, parseDigestDetail, digestColumns, digestRows, digestFacts, type DigestRun, type DigestDetail } from './digest-content'

type Mode = 'list' | 'detail' | 'digests' | 'digest' // C76: digest send history folds into S23, read-only
// rigor: small — glm-places lane slice (see file header).
type State = { mode: Mode; status: 'loading' | 'saving' | 'error' | 'ready' | 'success'; message: string;
  rows: readonly IntegrationRow[]; registryStatus: 'ok' | 'not_migrated'; computedAt: string; record: IntegrationRow | null; digests: readonly DigestRun[]; digest: DigestDetail | null }
const factsFor = (row: IntegrationRow) => [
  { label: 'Source', value: row.source_code }, { label: 'Sync status (recorded verdict)', value: estateShown(row.sync_status) },
  { label: 'Last synced at', value: row.last_synced_at ? estateWhen(row.last_synced_at) : 'Never' },
  { label: 'Freshness', value: freshnessLabel(row) },
  { label: 'Last attempt', value: row.last_attempt_at ? estateWhen(row.last_attempt_at) : 'Never' },
  { label: 'Last successful run', value: row.last_ok_at ? estateWhen(row.last_ok_at) : 'Never' },
  { label: 'Consecutive failures', value: String(row.consecutive_failures) },
  { label: 'Last error code', value: row.last_error_code === null ? 'None' : String(row.last_error_code) },
  { label: 'Breaker', value: breakerLabel(row) },
  { label: 'Capability', value: row.config?.capability ?? 'Not configured' },
  { label: 'Credential reference (name only)', value: row.config?.credential_reference_name ?? 'Not configured' },
  { label: 'Credential location', value: row.config?.credential_location ?? 'Not configured' },
  { label: 'Staleness limit', value: row.config?.staleness_limit_seconds !== null && row.config?.staleness_limit_seconds !== undefined
    ? `${row.config.staleness_limit_seconds}s` : 'Not set' },
  { label: 'Configured state', value: row.config?.state_alias ?? (row.config ? `code ${row.config.state_code} (unlabeled)` : 'Not configured') },
]

// rigor: small — glm-places lane slice (see file header).
function IntegrationSurface({ csrfToken, onSessionExpired }: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  const [state, setState] = React.useState<State>({ mode: 'list', status: 'loading', message: '', rows: [], registryStatus: 'ok', computedAt: '', record: null, digests: [], digest: null })
  const current = React.useRef(state); const active = React.useRef<AbortController | null>(null)
  const update = (patch: Partial<State>) => { current.current = { ...current.current, ...patch }; setState(current.current) }
  const begin = (status: State['status'] = 'loading') => { active.current?.abort(); const c = new AbortController(); active.current = c; update({ status, message: '' }); return c }
  const fail = (error: unknown, c: AbortController) => { if (!c.signal.aborted) update({ status: 'error', message: integrationFailure(error) }) }

  const readOverview = async () => {
    const c = begin(); update({ mode: 'list', record: null })
    try {
      const overview = parseIntegrationOverview(await workflowJson('/api/integrations', c.signal, onSessionExpired))
      c.signal.throwIfAborted()
      update({ rows: overview.integrations, registryStatus: overview.registry_status, computedAt: overview.computed_at, status: 'ready' })
    } catch (error) { fail(error, c) }
  }
  React.useEffect(() => { void readOverview(); return () => active.current?.abort() }, [])

  // C76: two reads, no write. A digest has no retry or send control by design.
  const readDigests = async () => {
    const c = begin(); update({ mode: 'digests', digest: null })
    try { const page = parseDigestPage(await workflowJson('/api/digests?limit=100', c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ digests: page.runs, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const readDigest = async (runId: string) => {
    const c = begin(); update({ mode: 'digest', digest: null })
    try { const digest = parseDigestDetail(await workflowJson(`/api/digests/${encodeURIComponent(runId)}`, c.signal, onSessionExpired)); c.signal.throwIfAborted(); update({ digest, status: 'ready' }) }
    catch (error) { fail(error, c) }
  }
  const openDetail = (sourceCode: string) => {
    const record = current.current.rows.find(row => row.source_code === sourceCode) ?? null
    active.current?.abort(); update({ mode: 'detail', record, status: 'ready', message: '' })
  }
  // The retry/reset endpoints always refuse explicitly (S23; watchers.md
  // § 2.7) — this surfaces that refusal, never a fabricated success.
  const attempt = async (path: string) => {
    const c = begin('saving')
    try { await workflowJson(path, c.signal, onSessionExpired, { csrfToken, body: '{}' }); c.signal.throwIfAborted() } // rigor: small — lane slice
    catch (error) { fail(error, c); return }
    update({ status: 'ready' })
  }
  const onAction = (id: string) => {
    const s = current.current
    if (s.status === 'saving') return
    if (id === 'refresh') { void readOverview(); return }
    if (id === 'digests') { void readDigests(); return }
    if (id === 'retry' && s.record) { void attempt(`/api/integrations/${encodeURIComponent(s.record.source_code)}/retry`); return }
    if (id === 'reset' && s.record) { void attempt(`/api/integrations/${encodeURIComponent(s.record.source_code)}/breaker-reset`); return }
    if (id === 'retry-read') { if (s.mode === 'detail' && s.record) openDetail(s.record.source_code); else if (s.mode === 'digests' || s.mode === 'digest') void readDigests(); else void readOverview() }
  }
  const s = state; const record = s.record
  const actions: ContentAction[] = []
  if (s.mode === 'detail' && record) {
    actions.push(action('retry', 'Retry sync (unsupported — refuses explicitly)'))
    actions.push(action('reset', 'Reset breaker (unsupported — refuses explicitly)'))
  } else if (s.mode === 'list') { actions.push(action('refresh', 'Refresh overview')); actions.push(action('digests', 'Digest send history')) }
  if (s.status === 'error') actions.push(action('retry-read', 'Retry read'))
  const facts = record ? factsFor(record) : []
  if (s.mode === 'digests' || s.mode === 'digest') return React.createElement(RecordContent, {
    view: s.mode === 'digests' ? 'list' : 'detail', title: s.mode === 'digest' && s.digest ? `${s.digest.digest_kind_alias} ${s.digest.period_key}` : 'Digest send history',
    subtitle: s.mode === 'digests' ? 'Every digest run as recorded. Nothing is sent: no digest sender exists in this build.' : '',
    status: s.status, message: s.message, columns: [...digestColumns], openText: 'Open run', emptyMessage: 'No digest run has been recorded.',
    rows: digestRows(s.digests), facts: s.digest ? digestFacts(s.digest) : [], sections: [], actions: s.status === 'error' ? [action('retry-read', 'Retry read')] : [],
    onOpenRecord: id => { void readDigest(id) }, onAction, onBack: () => { if (s.mode === 'digest') void readDigests(); else void readOverview() },
    onRefresh: s.mode === 'digests' ? () => { void readDigests() } : undefined,
  })
  return React.createElement(RecordContent, {
    view: s.mode === 'list' ? 'list' : 'detail',
    title: s.mode === 'detail' && record ? record.source_code : 'Integrations and sync health',
    subtitle: s.mode === 'list'
      ? `${s.registryStatus === 'not_migrated' ? 'Configuration registry not yet migrated. ' : ''}${s.status === 'ready' ? `${s.rows.length} configured or synced source(s) as of ${s.computedAt}.` : ''}`
      : '',
    status: s.status, message: s.message, columns: ['Source', 'Sync status', 'Freshness', 'Consecutive failures', 'Breaker'], openText: 'Open source',
    emptyMessage: 'No integration is configured or has ever synced.',
    rows: s.rows.map(row => ({ id: row.source_code, cells: [row.source_code, estateShown(row.sync_status),
      freshnessLabel(row), String(row.consecutive_failures), breakerLabel(row)] as const })),
    facts, sections: [], actions, onOpenRecord: id => openDetail(id), onAction,
    onBack: s.mode !== 'list' ? () => { void readOverview() } : undefined,
    onRefresh: s.mode === 'list' ? () => { void readOverview() } : undefined,
  })
}
// rigor: small — glm-places lane slice (see file header).
export default function IntegrationWorkspace(props: { csrfToken: string; onSessionExpired?: () => void }): React.ReactElement {
  return React.createElement(IntegrationSurface, { ...props, key: 'integrations' })
}
