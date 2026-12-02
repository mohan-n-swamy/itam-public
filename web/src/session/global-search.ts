import { object, uuid, workflowJson } from '../screens/live/workflow-api'

export type GlobalSearchOutcome =
  | { kind: 'asset'; id: string }
  | { kind: 'request'; id: string }
  | { kind: 'none' }
  | { kind: 'ambiguous' }

/** Exact-match shell search only. Malformed results are failures (thrown), never
 * silently treated as no-match — a shape mismatch must surface, not disappear. */
export async function searchExact(query: string, signal: AbortSignal, onSessionExpired?: () => void): Promise<GlobalSearchOutcome> {
  const payload = await workflowJson('/api/search?' + new URLSearchParams({ q: query }), signal, onSessionExpired)
  const body = object(payload)
  if (!Array.isArray(body.results)) throw new Error('The search response was incomplete. Retry the search.')
  const results = body.results.map((entry) => {
    const row = object(entry)
    if (row.kind === 'asset' && uuid(row.asset_id)) return { kind: 'asset' as const, id: row.asset_id }
    if (row.kind === 'request' && uuid(row.request_id)) return { kind: 'request' as const, id: row.request_id }
    throw new Error('The search response was incomplete. Retry the search.')
  })
  if (results.length === 0) return { kind: 'none' }
  if (results.length > 1) return { kind: 'ambiguous' }
  return results[0]
}
