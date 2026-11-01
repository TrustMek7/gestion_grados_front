import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './auth-context'

export function RequireAuth() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'authenticating') return <main className="p-6"><p role="status">Validando sesión…</p></main>
  if (state.status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />
  }
  return <Outlet />
}
