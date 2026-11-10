export const AUTH_FAILURE_EVENT = 'unsa:authorization-failed'

let lastNotifiedToken: string | null = null

export function notifyAuthorizationFailure(status: number, token: string | null) {
  if (typeof window === 'undefined' || !token || (status !== 401 && status !== 403)) return
  if (lastNotifiedToken === token) return
  lastNotifiedToken = token
  window.dispatchEvent(new CustomEvent(AUTH_FAILURE_EVENT, { detail: { status, token } }))
}

export function resetAuthorizationFailureNotification() {
  lastNotifiedToken = null
}
