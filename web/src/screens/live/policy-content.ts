// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import type { PolicyValues, PolicyVersion } from '../../../../src/services/policy-publication'
import { calendarDate, instant, object, uuid, WorkflowError, failureText } from './workflow-api'
import { field, type ContentField, type ContentSection, type FormValues } from './workflow-content'

export type PolicyDial = Readonly<{ key: string; label: string; owner_role: number; kind: 'integer' | 'percent' | 'boolean' | 'method' | 'unresolved' | 'string_list'; gates: string; can_edit: boolean }>
type PolicyValue = number | string | boolean | readonly string[] | null
export type PolicyChange = Readonly<{ before: PolicyValue; after: PolicyValue }>
export type PolicyHistoryItem = Readonly<PolicyVersion & { changes: Readonly<Record<string, PolicyChange>> }>
// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
const nullable = (v: unknown, check: (v: unknown) => boolean) => v === null || check(v)
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
// C71: one dial is a list of strings; every other value is a scalar.
const value = (v: unknown): v is PolicyValue => v === null || ['number', 'string', 'boolean'].includes(typeof v)
  || (Array.isArray(v) && v.length <= 100 && v.every(item => typeof item === 'string'))
const positiveCode = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0

function parseVersion(raw: unknown): PolicyVersion {
  const r = object(raw), values = object(r.values)
  if (!uuid(r.version_id) || !positiveCode(r.publication_number)
      || !nullable(r.previous_version_id, uuid) || !calendarDate(r.effective_on) || !instant(r.effective_at)
      || !instant(r.published_at) || !nonblank(r.published_by) || !nonblank(r.reason) || !uuid(r.audit_event_id)
      || !uuid(r.idempotency_key) || !Object.values(values).every(value)) throw Error('Invalid policy version')
  return r as PolicyVersion
}
export function parsePolicyRead(payload: unknown): { current: PolicyVersion | null; head: PolicyVersion | null; dials: readonly PolicyDial[] } {
  const r = object(payload)
  if (!('current' in r) || !('head' in r) || !Array.isArray(r.dials) || r.dials.length > 50
      || !r.dials.every((dial: unknown) => { const d = object(dial); return nonblank(d.key) && nonblank(d.label)
        && positiveCode(d.owner_role) && ['integer', 'percent', 'boolean', 'method', 'unresolved', 'string_list'].includes(d.kind as string)
        && nonblank(d.gates) && typeof d.can_edit === 'boolean' })
      || new Set((r.dials as { key: string }[]).map(d => d.key)).size !== r.dials.length) throw Error('Invalid policy read')
  return { current: r.current === null ? null : parseVersion(r.current), head: r.head === null ? null : parseVersion(r.head),
    dials: r.dials as PolicyDial[] }
}
export function parsePolicyHistory(payload: unknown, priorCursor?: number): { items: readonly PolicyHistoryItem[]; nextCursor: number | null } {
  const r = object(payload)
  const int = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
  if (!Array.isArray(r.items) || r.items.length > 100 || !nullable(r.next_cursor, int)) throw Error('Invalid policy history')
  const items = (r.items as unknown[]).map((item: unknown) => {
    const version = parseVersion(item), changes = object(object(item).changes)
    if (!Object.entries(changes).every(([key, change]) => nonblank(key) && value(object(change).before) && value(object(change).after))) throw Error('Invalid policy history change')
    return { ...version, changes: changes as Record<string, PolicyChange> }
  })
  const nextCursor = int(r.next_cursor) ? r.next_cursor : null
  if (new Set(items.map(item => item.version_id)).size !== items.length || (nextCursor !== null
    && (items.length === 0 || nextCursor >= items[0]!.publication_number))) throw Error('Invalid policy history cursor')
  return { items, nextCursor }
}

/** Same rule as src/shared/india-time.ts's indiaToday (server-only module, out of
 * web/tsconfig.json's include; duplicated here rather than cross-imported to keep
 * the client/server type boundary web/tsconfig.json states). The effective-date
 * floor is the India business day, not the UTC day: at 20:00 UTC the form must
 * already refuse yesterday's UTC date. */
export function indiaBusinessToday(now: Date = new Date()): string {
  const india = new Date(now.getTime() + 330 * 60_000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${india.getUTCFullYear()}-${pad(india.getUTCMonth() + 1)}-${pad(india.getUTCDate())}`
}

/** Unset stays unset: null renders as Unset, and an unresolved methodology dial
 * names the finance decision it waits on instead of a value (N38). */
export function policyValueText(v: PolicyValue): string {
  if (v === null) return 'Unset'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return typeof v === 'object' ? `${v.length} published: ${v.join(', ')}` : String(v)
}
export function dialValueText(dial: PolicyDial, values: PolicyValues): string {
  return dial.kind === 'unresolved' ? `Unset — ${dial.gates}` : policyValueText(values[dial.key] ?? null)
}

export type PolicyRead = Readonly<{ current: PolicyVersion | null; head: PolicyVersion | null; dials: readonly PolicyDial[] }>
/** Dials mode renders as detail+facts (generated S44 hides facts in list view):
 * the enforced and head versions, then every dial in the manifest — all 16,
 * each with its current value, an explicit Unset, or the N38 decision it waits
 * on. current === null is stated explicitly, never rendered as an empty page. */
export function policyDialsFacts(read: PolicyRead): { label: string; value: string }[] {
  const { current, head, dials } = read
  const values = current?.values ?? {}
  return [
    { label: 'Enforced version', value: current ? `${current.publication_number} · ${current.version_id}` : 'None — no enforced policy version exists yet' },
    { label: 'Effective on', value: current ? current.effective_on : 'Not applicable without an enforced version' },
    { label: 'Head version', value: head && head.version_id !== current?.version_id
      ? `${head.publication_number} · ${head.version_id} · effective ${head.effective_on} (future-dated, not yet enforced)`
      : current ? `${current.publication_number} (current and head)` : 'None — the initial policy import creates the first publication' },
    ...dials.map(dial => ({ label: `${dial.label}${dial.can_edit ? '' : ' (read only for you)'}`, value: dialValueText(dial, values) })),
  ]
}
export function policyDialsSubtitle(read: PolicyRead, canEdit: boolean, loaded: boolean, readOnly = false): string {
  // readOnly is a mount property (S41 embedded view), not a role denial: an
  // admin looking at a read-only mount still holds the role, so say the view is
  // read-only rather than claiming they hold no role.
  const right = canEdit ? (readOnly ? ' This view is read-only here.' : '') : ' You do not hold a role that may change these dials.'
  const base = read.current
    ? `The enforced policy with its version and effective date.${right}`
    : 'No enforced policy version exists yet; every dial below is explicitly unset. The initial policy import creates the first publication.'
  return loaded ? `${base} ${read.dials.length} dials.` : base
}

function dialInput(dial: PolicyDial, values: FormValues, current: PolicyValues): ContentField {
  const base = { required: false, help: `Gates: ${dial.gates}. Current: ${dialValueText(dial, current)}. Leave untouched to keep it.` }
  if (dial.kind === 'boolean') return field(values, dial.key, dial.label, 'checkbox', base)
  if (dial.kind === 'method') return field(values, dial.key, dial.label, 'select', { ...base,
    options: [{ value: '', label: 'Keep current' }, { value: 'SLM', label: 'SLM' }, { value: 'WDV', label: 'WDV' }] })
  if (dial.kind === 'integer' || dial.kind === 'percent')
    return field(values, dial.key, dial.label, 'number', { ...base, help: `${base.help} Whole ${dial.kind === 'percent' ? 'number 0–100' : 'positive number'}.` })
  if (dial.kind === 'string_list')
    return field(values, dial.key, dial.label, 'textarea', { ...base, help: `${base.help} One identifier per line, exactly as the provider shows it; the whole list is replaced.` })
  return field(values, dial.key, dial.label, 'text', { ...base, readOnly: true })
}

export function policyPublishForm(dials: readonly PolicyDial[], values: FormValues, current: PolicyValues): ContentSection[] {
  const editable = dials.filter(dial => dial.can_edit && dial.kind !== 'unresolved')
  const unsettable = dials.filter(dial => dial.can_edit && dial.kind !== 'unresolved' && (current[dial.key] ?? null) !== null)
  return [
    { id: 'policy-publication', title: 'Publish the next policy version',
      description: 'Setting a dial publishes the next version in one act; the change applies from its effective date, never backwards. Your signed-in identity is recorded.',
      fields: [field(values, 'effective_on', 'Effective on (today or later)', 'date', { required: true }),
        field(values, 'reason', 'Reason', 'textarea', { required: true })] },
    { id: 'policy-dials', title: 'Dials to change', description: 'Leave a dial untouched to carry its current value forward.', fields: editable.map(dial => dialInput(dial, values, current)) },
    { id: 'policy-unset', title: 'Dials to unset', description: 'A dial set to null is unset: engines refuse to decide on it and name it instead. Unsetting is a real publication, not a blank.',
      fields: unsettable.map(dial => field(values, `unset_${dial.key}`, `${dial.label} — set unset`, 'checkbox', { required: false })) },
  ]
}
export function policyRevertForm(source: PolicyHistoryItem, values: FormValues): ContentSection[] {
  const keys = Object.keys(source.changes)
  return [
    { id: 'policy-revert', title: `Revert dials to publication ${source.publication_number}`,
      description: 'A revert is a superseding write carrying the source version’s values forward — never a rollback. Select exactly the keys to take back.',
      fields: [field(values, 'effective_on', 'Effective on (today or later)', 'date', { required: true }),
        field(values, 'reason', 'Reason', 'textarea', { required: true })] },
    { id: 'policy-revert-keys', title: 'Keys to revert',
      description: `Source version ${source.publication_number} (effective ${source.effective_on}).`,
      fields: keys.map(key => field(values, `revert_${key}`, key, 'checkbox', { required: false })) },
  ]
}

export function policyPublishBody(values: FormValues, dials: readonly PolicyDial[], current: PolicyValues, head: PolicyVersion | null, key: string): string {
  if (!head) throw Error('No version chain exists yet. The initial policy import creates the first publication.')
  if (!uuid(key)) throw Error('Reload before starting this attempt.')
  if (!calendarDate(values.effective_on)) throw Error('Enter the effective date (today or later).')
  const today = indiaBusinessToday()
  if (values.effective_on < today) throw Error('The effective date cannot be before today.')
  const reason = values.reason
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 2000) throw Error('Enter a reason (at most 2000 characters).')
  const changes: Record<string, PolicyValue> = {}
  for (const dial of dials) {
    if (!dial.can_edit || dial.kind === 'unresolved') continue
    if (values[`unset_${dial.key}`] === true) { changes[dial.key] = null; continue }
    const raw = values[dial.key]
    // Field presence is the untouched distinction: an absent key carries the
    // current value forward; a touched checkbox is a real boolean, and an
    // explicit false publishes false just as true publishes true.
    if (dial.kind === 'boolean') { if (typeof raw === 'boolean') changes[dial.key] = raw; continue }
    if (dial.kind === 'method') { if (raw === 'SLM' || raw === 'WDV') changes[dial.key] = raw; continue }
    if (dial.kind === 'string_list') {
      if (typeof raw !== 'string' || !raw.trim()) continue
      const list = raw.split('\n').map(line => line.trim()).filter(Boolean)
      if (list.length > 100 || new Set(list).size !== list.length || list.some(item => item.length > 500)) throw Error(`Enter at most 100 distinct identifiers, one per line, for ${dial.label}.`)
      changes[dial.key] = list; continue
    }
    if (typeof raw === 'string' && raw.trim()) {
      const parsed = Number(raw)
      if (!Number.isSafeInteger(parsed) || (dial.kind === 'integer' ? parsed <= 0 : parsed < 0 || parsed > 100)) throw Error(`Enter a whole ${dial.kind === 'percent' ? 'number between 0 and 100' : 'positive number'} for ${dial.label}.`)
      changes[dial.key] = parsed
    }
  }
  if (!Object.keys(changes).length) throw Error('Change at least one dial or unset one. A publication with no change is refused.')
  return JSON.stringify({ operation: 'publish', idempotency_key: key, expected_version_id: head.version_id,
    effective_on: values.effective_on, reason: reason.trim(), changes })
}
export function policyRevertBody(values: FormValues, source: PolicyHistoryItem, head: PolicyVersion | null, key: string): string {
  if (!head) throw Error('Reload the current policy before reverting.')
  if (!uuid(key)) throw Error('Reload before starting this attempt.')
  if (!calendarDate(values.effective_on)) throw Error('Enter the effective date (today or later).')
  const today = indiaBusinessToday()
  if (values.effective_on < today) throw Error('The effective date cannot be before today.')
  const reason = values.reason
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 2000) throw Error('Enter a reason (at most 2000 characters).')
  const keys = Object.keys(source.changes).filter(key => values[`revert_${key}`] === true).sort()
  if (!keys.length) throw Error('Select at least one key to revert.')
  return JSON.stringify({ operation: 'revert', idempotency_key: key, expected_version_id: head.version_id,
    effective_on: values.effective_on, reason: reason.trim(), source_version_id: source.version_id, keys })
}

export function policyFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      PolicyAccessRefused: 'Policy publication requires the Sysadmin role and a fresh people feed. Reload to see your current access.',
      PolicyVersionConflict: 'The policy changed since you read it. Reload and compose the change again.',
      PolicyIdempotencyConflict: 'This attempt conflicts with an earlier publication. Reload before making a new decision.',
      PolicyNoChange: 'This publication changes nothing. Change or unset at least one dial.',
      PolicyBackdatingRefused: 'The effective date cannot be before today.',
      PolicyEffectiveOrderRefused: 'The effective date must be after the current version’s. Choose a later date.',
      PolicyMethodologyUnavailable: 'That dial is a finance methodology decision (N38) with no approved value. It stays unset.',
      PolicyDialValueRefused: 'One of the values was refused. Check each dial against its type and range.',
      UnknownPolicyDial: 'One of the dials is not a published policy key. Reload the current policy.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
