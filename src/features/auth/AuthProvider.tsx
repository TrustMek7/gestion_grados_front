import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth-context'
import { clearMockSession, readMockSession, saveMockSession, sessionDuration, sessionKey } from './mock-session'
import type { AuthState, LoginScenario } from './mock-session'
import { ApiError, NetworkError } from '../../shared/api/http-client'
import { getStoredToken, setStoredToken } from '../../shared/api/session'
import { AUTH_FAILURE_EVENT } from '../../shared/api/auth-events'
import { decodeJwt } from '../../services/googleAuth'
import { getCurrentUser } from './api/auth-service'
import { isDemoAuthEnabled } from './auth-mode'
import { ADMIN_ROLE } from './roles'

// /auth/me puede esperar hasta 30 s por una conexión a la BD, además de validar el JWT.
const verificationTimeout = 60_000

function initialState(): AuthState {
  if (getStoredToken()) return { status: 'authenticating' }
  if (!isDemoAuthEnabled()) return { status: 'anonymous' }
  const restored = readMockSession()
  return restored.status === 'authenticated' && restored.mode === 'real' ? { status: 'anonymous' } : restored
}
function storedExpiry(): number | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) || 'null')
    return typeof value?.expiresAt === 'number' && Number.isFinite(value.expiresAt) ? value.expiresAt : undefined
  } catch { return undefined }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState)
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  const verification = useRef<AbortController | null>(null)
  const revision = useRef(0)
  const invalidate = useCallback((status: 'anonymous' | 'denied' | 'expired' | 'error') => {
    revision.current += 1
    verification.current?.abort()
    if (pending.current) clearTimeout(pending.current)
    pending.current = null
    clearMockSession()
    setState({ status })
  }, [])
  const signOut = useCallback(() => invalidate('anonymous'), [invalidate])

  const verify = useCallback(async (token: string, deadline?: number) => {
    const current = ++revision.current
    verification.current?.abort()
    const controller = new AbortController()
    verification.current = controller
    const timeout = setTimeout(() => controller.abort(), verificationTimeout)
    try {
      const profile = await getCurrentUser(controller.signal)
      if (current !== revision.current) return
      const jwtExpiry = decodeJwt(token).exp
      const expiresAt = Math.min(Date.now() + sessionDuration, deadline ?? Infinity, typeof jwtExpiry === 'number' ? jwtExpiry * 1000 : Infinity)
      if (expiresAt <= Date.now()) throw new ApiError({ status: 401, error: 'SessionExpired', message: 'La sesión ha vencido.' })
      if (!profile || !Number.isSafeInteger(profile.id) || profile.id <= 0 || !profile.fullName?.trim() || !profile.email?.trim()
        || !/^[^\s@]+@unsa\.edu\.pe$/i.test(profile.email.trim())
        || profile.active !== true || profile.role !== ADMIN_ROLE) throw new ApiError({ status: 403, error: 'Forbidden', message: 'La cuenta no está autorizada para este módulo.' })
      const user = { name: profile.fullName, email: profile.email, role: profile.role }
      saveMockSession(expiresAt, user, 'real')
      setState({ status: 'authenticated', expiresAt, user, mode: 'real', isDemo: false })
    } catch (error) {
      if (current !== revision.current) return
      clearMockSession()
      const status = error instanceof ApiError && error.status === 401 ? 'expired'
        : error instanceof ApiError && error.status === 403 ? 'denied'
          : error instanceof ApiError && error.status === 404 ? 'notFound'
            : controller.signal.aborted || error instanceof NetworkError ? 'networkError' : 'error'
      setState({ status })
    } finally { clearTimeout(timeout) }
  }, [])
  const signInWithGoogle = useCallback(async (credential: string) => {
    if (pending.current) clearTimeout(pending.current)
    pending.current = null
    clearMockSession()
    setState({ status: 'authenticating' })
    setStoredToken(credential)
    await verify(credential)
  }, [verify])
  const signIn = useCallback((scenario: LoginScenario) => {
    if (!isDemoAuthEnabled() || pending.current) return
    clearMockSession()
    setState({ status: 'authenticating' })
    pending.current = setTimeout(() => {
      pending.current = null
      if (scenario !== 'authorized') { setState({ status: scenario }); return }
      const expiresAt = Date.now() + sessionDuration
      saveMockSession(expiresAt)
      setState({ status: 'authenticated', expiresAt, mode: 'demo', isDemo: true })
    }, 600)
  }, [])
  useEffect(() => {
    const token = getStoredToken()
    // verify solo actualiza el estado tras la respuesta asíncrona de /auth/me.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (token) void verify(token, storedExpiry())
    return () => {
      revision.current += 1
      verification.current?.abort()
      if (pending.current) clearTimeout(pending.current)
    }
  }, [verify])
  useEffect(() => {
    const onFailure = (event: Event) => {
      const { status, token } = (event as CustomEvent<{ status: number; token: string }>).detail
      if (getStoredToken() === token) invalidate(status === 401 ? 'expired' : 'denied')
    }
    window.addEventListener(AUTH_FAILURE_EVENT, onFailure)
    return () => window.removeEventListener(AUTH_FAILURE_EVENT, onFailure)
  }, [invalidate])
  useEffect(() => {
    if (state.status !== 'authenticated') return
    const check = () => {
      if (Date.now() >= state.expiresAt) { invalidate('expired'); return }
      const token = getStoredToken()
      if (state.mode === 'real' && token) void verify(token, state.expiresAt)
    }
    const timer = setTimeout(() => invalidate('expired'), Math.min(Math.max(0, state.expiresAt - Date.now()), 2_147_483_647))
    window.addEventListener('focus', check)
    return () => { clearTimeout(timer); window.removeEventListener('focus', check) }
  }, [state, verify, invalidate])
  return <AuthContext.Provider value={{ state, signIn, signInWithGoogle, signOut }}>{children}</AuthContext.Provider>
}

