import { isAutomatedTest, isBackendSyncEnabled } from '../../shared/api/session'

/** QA and production use real auth. Demo is confined to development and isolated UI tests. */
export function isDemoAuthEnabled(): boolean {
  if (!import.meta.env.DEV || import.meta.env.VITE_AUTH_MODE === 'real') return false
  return import.meta.env.VITE_AUTH_MODE === 'demo' || (isAutomatedTest() && !isBackendSyncEnabled())
}
