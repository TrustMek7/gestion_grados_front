export const AUTH_FAILURE_EVENT = 'unsa:authorization-failed'

export function notifyAuthorizationFailure(status: number, token: string | null) {
  if (typeof window !== 'undefined' && token && (status === 401 || status === 403)) {
    window.dispatchEvent(new CustomEvent(AUTH_FAILURE_EVENT, { detail: { status, token } }))
  }
}
