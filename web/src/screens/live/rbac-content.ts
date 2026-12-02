// rigor: small — swarm lane glm-governance; governed by root's .rigor.md full-product section
import type { RbacApprovedEntry, RbacGrantRow, RbacRead } from '../../../../src/services/rbac-portal'
import { instant, object, WorkflowError, failureText } from './workflow-api'

export type { RbacApprovedEntry, RbacGrantRow, RbacRead }
/** auth_role_member's primary key is (person_id, role_code, granted_at); a row
 * identity without granted_at merges a regrant into the earlier grant. */
export const rbacRowId = (row: RbacGrantRow): string => `${row.person_id}:${row.role_code}:${row.granted_at}`
/** Generated S44 renders facts only outside the list view, so every authority
 * explanation a reviewer must see — the missing grant/revoke authority and each
 * approved-sheet entry that is not active — goes into the visible subtitle. */
export function rbacListSubtitle(page: RbacRead, loaded: boolean): string {
  const roles = page.actor.roles.map(role => role.role).join(', ') || 'No roles recorded'
  const count = loaded ? ` ${page.grants.filter(row => row.state === 'active').length} active grants of ${page.grants.length} records.` : ''
  const attention = page.approved.filter(entry => entry.state !== 'active')
    .map(entry => `${entry.email} · ${entry.role}: ${entry.note ?? entry.state}`)
  return [roles + '.' + count, page.can_administer && page.writes_available ? page.writes_requirement : `Read-only access. ${page.writes_requirement}`, ...attention].join(' ')
}
const nullable = (v: unknown, check: (v: unknown) => boolean) => v === null || check(v)
const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const positiveCode = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0

function parseGrant(value: unknown): RbacGrantRow {
  const r = object(value)
  if (!nonblank(r.person_id) || !nonblank(r.name) || !nullable(r.email, nonblank) || !positiveCode(r.role_code)
      || !nonblank(r.role) || !instant(r.granted_at) || !nullable(r.revoked_at, instant)
      || !['active', 'revoked'].includes(r.state as string) || !nonblank(r.authority)) throw Error('Invalid grant record')
  return r as RbacGrantRow
}
function parseApproved(value: unknown): RbacApprovedEntry {
  const r = object(value)
  if (!nonblank(r.email) || !positiveCode(r.role_code) || !nonblank(r.role) || !nullable(r.person_id, nonblank)
      || !nullable(r.name, nonblank) || !['active', 'revoked', 'absent', 'unresolved'].includes(r.state as string)
      || !nullable(r.note, nonblank)) throw Error('Invalid approved policy entry')
  return r as RbacApprovedEntry
}
export function parseRbacPage(value: unknown): RbacRead {
  const r = object(value)
  const actor = object(r.actor)
  if (!nonblank(actor.person_id) || !Array.isArray(actor.roles) || actor.roles.length > 20
      || !actor.roles.every((entry: unknown) => { const e = object(entry); return positiveCode(e.role_code) && nonblank(e.role) })
      || typeof r.can_administer !== 'boolean' || typeof r.writes_available !== 'boolean' || !nonblank(r.writes_requirement)
      || !Array.isArray(r.grants) || r.grants.length > 500
      || !Array.isArray(r.approved) || r.approved.length > 50) throw Error('Invalid access administration read')
  return { actor: { person_id: actor.person_id as string, roles: actor.roles as RbacRead['actor']['roles'] },
    can_administer: r.can_administer as boolean, writes_available: r.writes_available as boolean, writes_requirement: r.writes_requirement as string,
    role_options: Array.isArray(r.role_options) ? r.role_options.map((item: unknown) => { const role = object(item);
      if (!positiveCode(role.role_code) || !nonblank(role.role)) throw Error('Invalid role option');
      return { role_code: role.role_code as number, role: role.role }; }) : [],
    grants: r.grants.map(parseGrant), approved: r.approved.map(parseApproved) }
}

export function rbacFailure(error: unknown): string {
  if (error instanceof WorkflowError) {
    const messages: Record<string, string> = {
      RbacAccessRefused: 'Only Mohan or ItOpsLead with active Admin access can change roles. Reload to see your current access.',
      RbacTargetInactive: 'Grants require an active employee. Reload the employee record.',
      RbacTargetUnavailable: 'The employee no longer exists. Reload the people list.',
      RbacAlreadyGranted: 'This role is already active. Reload the grant history.',
      RbacNotGranted: 'This role is no longer active. Reload the grant history.',
      RbacIdempotencyConflict: 'This attempt conflicts with an earlier receipt. Reload before making a new decision.',
    }
    return messages[error.code] ?? failureText(error)
  }
  return failureText(error)
}
