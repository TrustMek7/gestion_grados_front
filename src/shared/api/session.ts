import { resetAuthorizationFailureNotification } from './auth-events'

export const TOKEN_STORAGE_KEY = 'unsa.auth-token'
export const E2E_BACKEND_KEY = 'unsa.e2e-backend'

export function isAutomatedTest(): boolean {
  if (typeof window === 'undefined') return true
  return Boolean(
    window.navigator.webdriver ||
    window.navigator.userAgent.includes('Playwright') ||
    window.location.port === '4173'
  )
}

/** La sincronización con el servidor se omite en pruebas automáticas, salvo que una prueba de contrato la active. */
export function isBackendSyncEnabled(): boolean {
  if (!isAutomatedTest()) return true
  try { return sessionStorage.getItem(E2E_BACKEND_KEY) === '1' } catch { return false }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string) {
  try {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    /* Ignorar en modo restringido */
  }
  resetAuthorizationFailureNotification()
}

export function clearStoredToken() {
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    /* Ignorar en modo restringido */
  }
  resetAuthorizationFailureNotification()
}
