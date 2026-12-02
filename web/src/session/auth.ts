export type SessionIdentity = Readonly<{ first_name: string; last_name: string | null; company_email: string }>
export type Session = Readonly<{ person_id: string; roles: readonly number[]; csrf_token: string; identity?: SessionIdentity }>
export type SessionResult = { kind: 'signed-in'; session: Session } | { kind: 'signed-out' } | { kind: 'error' }

function parseIdentity(value: Record<string, unknown>): SessionIdentity | undefined {
  if (typeof value.first_name !== 'string' || !value.first_name.trim() ||
      !(value.last_name === null || (typeof value.last_name === 'string' && value.last_name.trim())) ||
      typeof value.company_email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.company_email)) return undefined
  return { first_name: value.first_name.trim(), last_name: value.last_name === null ? null : (value.last_name as string).trim(), company_email: value.company_email }
}

const identityNames = (identity: SessionIdentity): string[] => [identity.first_name.trim(), identity.last_name?.trim()].filter((name): name is string => !!name)
export const identityName = (identity: SessionIdentity): string => identityNames(identity).join(' ')
export const identityInitials = (identity: SessionIdentity): string => identityNames(identity).map((name) => Array.from(name)[0]).join('').toUpperCase()

export function parseSession(value: unknown): Session | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (typeof v.person_id !== 'string' || !v.person_id.trim() ||
      typeof v.csrf_token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(v.csrf_token) ||
      !Array.isArray(v.roles) || !v.roles.every((r) => typeof r === 'number' && Number.isSafeInteger(r))) return null
  const identity = parseIdentity(v)
  return { person_id: v.person_id, roles: [...v.roles], csrf_token: v.csrf_token, ...(identity ? { identity } : {}) }
}

export type LogoutResult = { kind: 'signed-out' } | { kind: 'expired' } | { kind: 'error'; status?: number }

export async function logoutSession(session: Session): Promise<LogoutResult> {
  try {
    const response = await fetch('/auth/logout', {
      method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': session.csrf_token }, cache: 'no-store',
    })
    if (response.status === 204) return { kind: 'signed-out' }
    if (response.status === 401) return { kind: 'expired' }
    return { kind: 'error', status: response.status }
  } catch { return { kind: 'error' } }
}

// Display aliases mirror ACCESS_ROLE in src/services/access-policy.ts; these grant no access.
const ACCOUNT_ROLES: Readonly<Record<number, string>> = {
  10: 'IT', 40: 'Finance', 50: 'Security', 60: 'Leadership', 70: 'Sysadmin', 80: 'Asset approver',
  90: 'Vendor owner', 100: 'SKU owner', 110: 'Loaner owner', 120: 'Expired request owner',
}
export const accountRoleLabels = (session: Session): string[] => [...new Set(session.roles)].map((role) => ACCOUNT_ROLES[role] ?? `Role ${role}`)

export async function readSession(signal: AbortSignal): Promise<SessionResult> {
  try {
    const response = await fetch('/auth/whoami', { headers: { accept: 'application/json' }, signal, cache: 'no-store' })
    if (response.status === 401) return { kind: 'signed-out' }
    if (!response.ok) return { kind: 'error' }
    const session = parseSession(await response.json())
    return session ? { kind: 'signed-in', session } : { kind: 'error' }
  } catch { return { kind: 'error' } }
}

const QUEUE_ROLES: Readonly<Record<number, string>> = { 10: 'IT', 50: 'Security', 70: 'Sysadmin', 80: 'Asset approver' }
export const canReadQueues = (session: Session): boolean => session.roles.some((role) => Object.hasOwn(QUEUE_ROLES, role))
export const queueRoleLabel = (session: Session): string => [...new Set(session.roles)].map((role) => QUEUE_ROLES[role]).filter(Boolean).join(' · ')
