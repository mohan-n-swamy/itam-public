import { uuid } from '../screens/live/workflow-api'

const key = 'itam.pending-request'
/** Only a request identifier survives OAuth; never a URL or an authorization claim. */
export function pendingRequestId(): string | null {
  const query = new URLSearchParams(window.location.search)
  if (query.has('request_id')) {
    const ids = query.getAll('request_id')
    return ids.length === 1 && uuid(ids[0]) ? ids[0]! : null
  }
  try { const saved = sessionStorage.getItem(key); return uuid(saved) ? saved : null } catch { return null }
}
export function rememberRequestId(): void {
  const id = pendingRequestId()
  try { if (id) sessionStorage.setItem(key, id); else sessionStorage.removeItem(key) } catch { /* Browser storage may be disabled; login still works. */ }
}
export function clearPendingRequest(): void {
  try { sessionStorage.removeItem(key) } catch { /* No persisted destination to clear. */ }
}
