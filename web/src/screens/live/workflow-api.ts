export class WorkflowError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message) }
}

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The response was incomplete. Reload and try again.')
  return value as Record<string, unknown>
}
export const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
export const instant = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value))
export const calendarDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value

function errorMessage(status: number, code: string): string {
  if (code === 'IntakeSerialMissingRefusedError') return 'Serial number is not recorded. This asset needs identity review before configuration capture.'
  if (code === 'DuplicateSerialRefusedError') return 'That serial belongs to another asset. Check the device identity before trying again.'
  if (code === 'IntakeProvenanceRefusedError') return 'The capture source could not be confirmed. Review the observation details.'
  if (status === 401) return 'Your session expired. Sign in again.'
  if (status === 403) return 'You cannot perform this action. Reload to see your current access.'
  if (status === 404) return 'The record was not found.'
  if (status === 409) return 'The record changed or this action conflicts with an earlier attempt. Reload before making a new decision.'
  if (status === 501) return 'The required source is not connected yet. This action is unavailable.'
  if (status === 400 || status === 422) return 'The information could not be accepted. Check the required fields and supporting evidence.'
  return 'The response could not be confirmed. Retry the same attempt or reload the record to check its current state.'
}

/** Abort is checked after both asynchronous boundaries: an obsolete 401 must not
 * clear a newer session. The caller owns retries and the immutable write body. */
export async function workflowJson(path: string, signal: AbortSignal, onSessionExpired?: () => void,
  write?: { csrfToken: string; body: string }): Promise<unknown> {
  if (write && !write.csrfToken.trim()) throw new WorkflowError(403, 'missing_csrf', 'Sign in again before saving.')
  const response = await fetch(path, {
    method: write ? 'POST' : 'GET', signal, cache: 'no-store',
    headers: { accept: 'application/json', ...(write ? { 'content-type': 'application/json', 'x-csrf-token': write.csrfToken } : {}) },
    ...(write ? { body: write.body } : {}),
  })
  signal.throwIfAborted()
  const payload: unknown = await response.json().catch(() => null)
  signal.throwIfAborted()
  if (response.status === 401) onSessionExpired?.()
  if (!response.ok) {
    const code = payload && typeof payload === 'object' && !Array.isArray(payload) && typeof (payload as Record<string, unknown>).error === 'string'
      ? (payload as { error: string }).error : 'unavailable'
    const detail = payload && typeof payload === 'object' ? (payload as Record<string, unknown>).message : undefined
    // rigor: small — claude-loan-extension lane's known frontend gap, closed here.
    const businessMessage = ['RequestInputError', 'RequestAccessError', 'RequestConflictError',
      'LoanExtensionRefusedError', 'LoanExtensionAccessError', 'LoanExtensionConflictError', 'ReservationRefusedError', 'ProviderAssignmentRefused'].includes(code) && typeof detail === 'string' && detail.length <= 2000
      ? detail : errorMessage(response.status, code)
    throw new WorkflowError(response.status, code, businessMessage)
  }
  return payload
}

export function failureText(error: unknown): string {
  return error instanceof WorkflowError ? error.message : 'The response could not be confirmed. Retry the same attempt or reload to check the current state.'
}
