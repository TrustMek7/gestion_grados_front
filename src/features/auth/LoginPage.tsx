import { useEffect, useRef, useState } from 'react'
import { CircleAlert, FlaskConical, GraduationCap, LoaderCircle, LogIn, ShieldCheck } from 'lucide-react'
import { Navigate, useLocation } from 'react-router'
import { brand } from '../../shared/config/brand'
import { Button } from '../../shared/ui/Button'
import { useAuth } from './auth-context'
import type { ComponentType } from 'react'
import type { LoginScenario } from './mock-session'
import { GOOGLE_CLIENT_ID, loadGoogleScript } from '../../services/googleAuth'
import { isDemoAuthEnabled } from './auth-mode'

interface BypassModuleExports {
  DevBypassButton?: ComponentType<{ disabled?: boolean }>
  executeDevBypass?: (redirectTo?: string) => void
  isDevBypassAvailable?: () => boolean
}

const bypassExports = Object.values(
  import.meta.glob<BypassModuleExports>('./dev-bypass.*', { eager: true })
)[0]

const messages = {
  denied: { title: 'Acceso no autorizado', description: 'La cuenta no está registrada como personal administrativo activo y autorizado.' },
  notFound: { title: 'Usuario no registrado', description: 'La cuenta de Google no está registrada en el sistema. Solicita el alta al administrador.' },
  networkError: { title: 'Sin conexión con el servidor', description: 'No se pudo verificar tu cuenta. Revisa la conexión e intenta nuevamente.' },
  error: { title: 'No se pudo iniciar sesión', description: 'No pudimos validar el acceso. Revisa la conexión y vuelve a intentar.' },
  expired: { title: 'Tu sesión ha vencido', description: 'Inicia sesión nuevamente para continuar en la plataforma.' },
}

function returnPath(value: unknown): string {
  if (typeof value !== 'object' || value === null || !('from' in value) || typeof value.from !== 'string') return '/inicio'
  const path = value.from
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') && !path.startsWith('/login') ? path : '/inicio'
}

export function LoginPage() {
  const { state, signIn, signInWithGoogle } = useAuth()
  const location = useLocation()
  const [scenario, setScenario] = useState<LoginScenario>('authorized')
  const [googleReady, setGoogleReady] = useState(false)
  const [isPrompting, setIsPrompting] = useState(false)
  const googleBtnRef = useRef<HTMLDivElement>(null)
  const demoEnabled = isDemoAuthEnabled()
  const [googleError, setGoogleError] = useState('')
  const pending = state.status === 'authenticating'
  const isBusy = pending || isPrompting
  const message = state.status === 'denied' || state.status === 'notFound' || state.status === 'networkError' || state.status === 'error' || state.status === 'expired' ? messages[state.status] : null

  useEffect(() => { document.title = `Acceso institucional | ${brand.acronym}` }, [])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (demoEnabled && params.get('bypass') === 'true' && bypassExports?.executeDevBypass && bypassExports.isDevBypassAvailable?.()) {
      bypassExports.executeDevBypass('/expedientes')
    }
  }, [location.search, demoEnabled])

  useEffect(() => {
    if (!isPrompting) return
    const timer = setTimeout(() => {
      setIsPrompting(false)
    }, 45000)
    return () => clearTimeout(timer)
  }, [isPrompting])

  useEffect(() => {
    // Solo carga Google Identity Services en entorno real de navegador (no en test automatizado)
    if (demoEnabled || !GOOGLE_CLIENT_ID) return
    let mounted = true
    loadGoogleScript().then(() => {
      if (!mounted) return
      if (window.google?.accounts?.id && googleBtnRef.current) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            setIsPrompting(false)
            if (response.credential) {
              void signInWithGoogle(response.credential)
            }
          },
          auto_select: false,
        })
        googleBtnRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'continue_with',
          locale: 'es',
          click_listener: () => {
            setIsPrompting(true)
          },
        })
        setGoogleReady(true)
      }
    }).catch(() => { if (mounted) setGoogleError('No se pudo cargar el acceso con Google. Recarga la página para volver a intentar.') })
    return () => { mounted = false }
  }, [signInWithGoogle, demoEnabled])

  if (state.status === 'authenticated') return <Navigate to={returnPath(location.state)} replace />

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-canvas px-4 py-10 sm:py-14">
      <section aria-labelledby="login-title" className="w-full max-w-120 overflow-hidden rounded-xl border border-outline bg-white shadow-lg shadow-brand/5">
        <div className="h-1.5 bg-brand" />
        <div className="p-6 sm:p-10">
          <div className="text-center">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-xl bg-brand-soft/60 text-brand"><GraduationCap size={32} aria-hidden="true" /></div>
            <p className="text-3xl font-bold tracking-wider text-brand">{brand.acronym}</p>
            <p className="mt-2 text-xs leading-5 text-muted">{brand.university}</p>
            <div className="my-6 h-px bg-outline" />
            <p className="mb-2 text-[11px] font-medium tracking-widest text-muted uppercase">Acceso institucional</p>
            <h1 id="login-title" className="text-2xl leading-8 font-semibold tracking-tight">{brand.application}</h1>
            <p className="mt-3 text-sm leading-6 text-muted">Acceso exclusivo para el personal administrativo autorizado del área.</p>
          </div>

          {message && <div role="alert" className={`mt-6 flex gap-3 rounded-lg p-4 text-sm ${state.status === 'expired' ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger'}`}>
            <CircleAlert size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div><h2 className="font-semibold">{message.title}</h2><p className="mt-1 text-xs leading-5">{message.description}</p></div>
          </div>}

          <div className="mt-7 space-y-3">
            {googleError && <p role="alert" className="text-sm text-danger">{googleError}</p>}
            {/* Contenedor oficial de Google Identity Services con overlay de bloqueo anti-duplicados */}
            <div className={`relative flex justify-center w-full min-h-[44px] ${googleReady ? '' : 'hidden'}`}>
              <div
                ref={googleBtnRef}
                className={`w-full flex justify-center transition-opacity ${isBusy ? 'pointer-events-none opacity-40 select-none' : ''}`}
              />
              {isBusy && (
                <div
                  className="absolute inset-0 z-20 flex items-center justify-center gap-2 rounded-lg border border-brand/20 bg-white/95 px-3 text-sm font-medium text-brand shadow-xs backdrop-blur-xs select-none pointer-events-auto"
                  aria-live="polite"
                >
                  <LoaderCircle size={18} className="animate-spin text-brand motion-reduce:animate-none shrink-0" aria-hidden="true" />
                  <span className="truncate">{pending ? 'Iniciando sesión…' : 'Ventana de Google abierta…'}</span>
                  {!pending && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsPrompting(false)
                      }}
                      className="ml-2 text-xs font-normal text-muted hover:text-brand underline cursor-pointer"
                      title="Cancelar o reactivar botón"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Botón estándar del sistema (en pruebas o mientras carga Google) */}
            {!googleReady && (
              <Button
                className="w-full"
                disabled={isBusy}
                onClick={() => {
                  if (window.google?.accounts?.id) {
                    setIsPrompting(true)
                    window.google.accounts.id.prompt()
                  } else if (demoEnabled) {
                    signIn(scenario)
                  } else {
                    setGoogleError('El acceso con Google aún no está disponible. Recarga la página para volver a intentar.')
                  }
                }}
              >
                {pending ? <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
                {pending ? 'Iniciando sesión…' : 'Continuar con Google'}
              </Button>
            )}

            {/* Bypass temporal para desarrollo y pruebas locales (ignorado en git) */}
            {demoEnabled && bypassExports?.DevBypassButton && (
              <bypassExports.DevBypassButton disabled={isBusy} />
            )}

            <p role="status" className="mt-3 text-center text-xs leading-5 text-muted">
              {pending
                ? 'Validando credenciales con la plataforma…'
                : isPrompting
                  ? 'Esperando selección de cuenta en la ventana de Google…'
                  : googleReady
                    ? 'Acceso institucional UNSA mediante Google Identity Services.'
                    : !GOOGLE_CLIENT_ID
                      ? 'Configura VITE_GOOGLE_CLIENT_ID para habilitar el acceso con Google.'
                      : demoEnabled ? 'Acceso simulado. No se conecta con Google ni utiliza una cuenta real.' : 'Cargando acceso institucional con Google…'}
            </p>
          </div>



          <div className="mt-6 flex gap-3 rounded-lg bg-brand-soft/40 p-4 text-muted">
            <ShieldCheck size={19} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            <p className="text-xs leading-5">El módulo está destinado al personal administrativo. Los estudiantes y docentes se registran como parte de los expedientes.</p>
          </div>

          {demoEnabled && <details className="mt-6 border-t border-outline pt-5">
            <summary className="cursor-pointer text-xs font-medium text-brand">Escenarios de demostración</summary>
            <label htmlFor="login-scenario" className="mt-4 block text-xs font-medium text-muted">Resultado del acceso simulado</label>
            <select id="login-scenario" value={scenario} disabled={pending} onChange={(event) => setScenario(event.target.value as LoginScenario)} className="mt-2 min-h-11 w-full rounded-lg border border-outline bg-canvas px-3 text-sm disabled:opacity-50">
              <option value="authorized">Acceso autorizado</option>
              <option value="denied">Acceso denegado</option>
              <option value="error">Error de autenticación</option>
              <option value="expired">Sesión vencida</option>
            </select>
          </details>}
        </div>
      </section>
      <footer className="mt-6 flex max-w-120 items-start gap-2 text-xs leading-5 text-muted">{demoEnabled && <FlaskConical size={16} className="mt-0.5 shrink-0" aria-hidden="true" />}<p>{demoEnabled ? 'Prototipo de interfaz · UNSA. Los accesos y la sesión son de demostración.' : 'UNSA · Acceso exclusivo para personal administrativo autorizado.'}</p></footer>
    </main>
  )
}
