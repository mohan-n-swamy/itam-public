// C76: digest send history inside S23. Read-only: no send, retry or approve control exists, because no digest sender exists.
import { instant, object, uuid } from './workflow-api'
import { estateWhen } from './estate-read'

export type DigestRun = { run_id: string; digest_kind_code: number; digest_kind_alias: string; period_key: string; as_at: string; slice: string;
  outcome_code: number; outcome_alias: string; failure_reason: string | null; audit_event_id: string; recorded_at: string }
export type DigestDetail = DigestRun & { rendered: readonly string[] | null; content_withheld_reason: string | null }
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const integer = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v)

function parseRun(value: unknown): DigestRun {
  const r = object(value)
  if (!uuid(r.run_id) || !integer(r.digest_kind_code) || !nonblank(r.digest_kind_alias) || !nonblank(r.period_key) || !instant(r.as_at) || !nonblank(r.slice)
      || !integer(r.outcome_code) || !nonblank(r.outcome_alias) || !(r.failure_reason === null || nonblank(r.failure_reason)) || !uuid(r.audit_event_id) || !instant(r.recorded_at)) {
    throw Error('Invalid digest run')
  }
  return { run_id: r.run_id, digest_kind_code: r.digest_kind_code as number, digest_kind_alias: r.digest_kind_alias, period_key: r.period_key, as_at: r.as_at, slice: r.slice,
    outcome_code: r.outcome_code as number, outcome_alias: r.outcome_alias, failure_reason: r.failure_reason, audit_event_id: r.audit_event_id, recorded_at: r.recorded_at }
}
export function parseDigestPage(value: unknown): { runs: DigestRun[]; next_before: string | null } {
  const r = object(value)
  // A history that claims delivery is refused: this build has no sender, so such a page cannot be ours.
  if (!Array.isArray(r.runs) || !(r.next_before === null || uuid(r.next_before)) || r.delivery_available !== false) throw Error('Invalid digest history')
  return { runs: r.runs.map(parseRun), next_before: r.next_before }
}
export function parseDigestDetail(value: unknown): DigestDetail {
  const r = object(value), run = parseRun(r)
  if (r.delivery_available !== false || !(r.content_withheld_reason === null || nonblank(r.content_withheld_reason))) throw Error('Invalid digest run')
  if (r.content === null) return { ...run, rendered: null, content_withheld_reason: r.content_withheld_reason }
  const rendered = object(r.content).rendered
  if (!Array.isArray(rendered) || !rendered.every(nonblank) || r.content_withheld_reason !== null) throw Error('Invalid digest content')
  return { ...run, rendered, content_withheld_reason: null }
}
export const digestColumns = ['Digest', 'Period', 'Outcome', 'As at', 'Recorded'] as const
export const digestRows = (runs: readonly DigestRun[]) => runs.map(run => ({ id: run.run_id,
  cells: [run.digest_kind_alias, run.period_key, run.outcome_alias, estateWhen(run.as_at), estateWhen(run.recorded_at)] as const }))
/** What the run contained, as it was rendered. A failed run shows its reason; withheld content shows why, never a blank. */
export function digestFacts(run: DigestDetail): { label: string; value: string }[] {
  return [{ label: 'Digest', value: run.digest_kind_alias }, { label: 'Period', value: run.period_key }, { label: 'As at', value: estateWhen(run.as_at) },
    { label: 'Slice', value: run.slice }, { label: 'Outcome', value: `${run.outcome_alias} (code ${run.outcome_code})` }, { label: 'Sent to', value: 'Nobody. No digest sender exists in this build.' },
    ...(run.failure_reason ? [{ label: 'Failure reason', value: run.failure_reason }] : []),
    ...(run.content_withheld_reason ? [{ label: 'Content withheld', value: run.content_withheld_reason }] : []),
    ...(run.rendered ?? []).map((line, index) => ({ label: index === 0 ? 'Rendered message' : `Line ${index}`, value: line })),
    { label: 'Recorded', value: estateWhen(run.recorded_at) }, { label: 'Audit event', value: run.audit_event_id }]
}
