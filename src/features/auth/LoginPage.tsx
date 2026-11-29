import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, CircleAlert, FileCheck2, FlaskConical, FolderOpen, LoaderCircle, LogIn, ShieldCheck } from 'lucide-react'
import { Navigate, useLocation } from 'react-router'
import { brand } from '../../shared/config/brand'
import { Button } from '../../shared/ui/Button'
import { useAuth } from './auth-context'
import type { ComponentType } from 'react'
import type { LoginScenario } from './mock-session'
import { GOOGLE_CLIENT_ID, loadGoogleScript } from '../../services/googleAuth'
import { isDemoAuthEnabled } from './auth-mode'
import './login.css'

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
    let resizeObserver: ResizeObserver | undefined
    let contentObserver: MutationObserver | undefined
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
        const host = googleBtnRef.current
        let lastWidth = 0
        const renderGoogleButton = () => {
          if (!mounted || !window.google?.accounts?.id) return
          const width = Math.min(400, Math.floor(host.clientWidth))
          if (width < 200 || width === lastWidth) return
          lastWidth = width
          host.replaceChildren()
          window.google.accounts.id.renderButton(host, {
            theme: 'outline',
            size: 'large',
            width,
            text: 'continue_with',
            locale: 'es',
            click_listener: () => { setIsPrompting(true) },
          })
          setGoogleReady(host.childElementCount > 0)
        }
        contentObserver = new MutationObserver(() => {
          if (mounted) setGoogleReady(host.childElementCount > 0)
        })
        contentObserver.observe(host, { childList: true })
        resizeObserver = new ResizeObserver(renderGoogleButton)
        resizeObserver.observe(host)
        renderGoogleButton()
      }
    }).catch(() => { if (mounted) setGoogleError('No se pudo cargar el acceso con Google. Recarga la página para volver a intentar.') })
    return () => {
      mounted = false
      resizeObserver?.disconnect()
      contentObserver?.disconnect()
    }
  }, [signInWithGoogle, demoEnabled])

  if (state.status === 'authenticated') return <Navigate to={returnPath(location.state)} replace />

  return (
    <main className="login-page">
      <section aria-labelledby="login-title" className="login-shell">
        <aside className="login-institution" aria-label="Plataforma de gestión académica">
          <div className="login-architecture" aria-hidden="true"><span /><span /><span /></div>
          <div className="relative z-1 flex items-center gap-3 text-[10px] font-semibold tracking-[0.22em] uppercase text-white/80">
            <span className="h-px w-8 bg-[#d5b47b]" /> Plataforma administrativa
          </div>
          <div className="relative z-1 my-auto py-16">
            <p className="mb-5 text-xs font-medium tracking-[0.16em] uppercase text-[#e1c395]">Grados y Títulos</p>
            <h2 className="max-w-88 text-[44px] leading-[1.12] font-medium tracking-[-0.045em] text-white">Cada expediente,<br />un nuevo <span className="font-serif italic text-[#e1c395]">logro.</span></h2>
            <p className="mt-6 max-w-75 text-sm leading-7 text-white/70">Un espacio para organizar la información y acompañar cada etapa del proceso académico.</p>
            <div className="mt-10 space-y-4">
              <div className="flex items-center gap-3 text-xs text-white/85"><FolderOpen size={17} strokeWidth={1.5} className="text-[#e1c395]" aria-hidden="true" /> Expedientes y seguimiento académico</div>
              <div className="flex items-center gap-3 text-xs text-white/85"><FileCheck2 size={17} strokeWidth={1.5} className="text-[#e1c395]" aria-hidden="true" /> Resoluciones y designaciones</div>
            </div>
          </div>
          <div className="relative z-1 flex items-end justify-between gap-4 border-t border-white/15 pt-6">
            <p className="text-[10px] leading-5 tracking-[0.12em] uppercase text-white/65">Universidad Nacional<br />de San Agustín de Arequipa</p>
            <ArrowUpRight size={22} strokeWidth={1.25} className="text-[#e1c395]" aria-hidden="true" />
          </div>
        </aside>
        <div className="login-access">
          <div className="mb-10 sm:mb-12">
            <img src={brand.logo} alt="Universidad Nacional de San Agustín" width={577} height={194} className="h-auto w-full max-w-64 object-contain" />
          </div>
          <div>
            <p className="mb-4 flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-brand uppercase"><span className="size-1.5 rounded-full bg-[#b48c50]" aria-hidden="true" />Acceso institucional</p>
            <h1 id="login-title" className="max-w-90 text-3xl leading-tight font-semibold tracking-[-0.04em] text-ink sm:text-[34px]">{brand.application}</h1>
            <p className="mt-4 max-w-85 text-sm leading-6 text-muted">Ingresa con tu cuenta institucional para continuar a tu espacio de trabajo.</p>
          </div>

          {message && <div role="alert" className={`mt-6 flex gap-3 rounded-lg p-4 text-sm ${state.status === 'expired' ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger'}`}>
            <CircleAlert size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div><h2 className="font-semibold">{message.title}</h2><p className="mt-1 text-xs leading-5">{message.description}</p></div>
          </div>}

          <div data-google-panel className="mt-8 space-y-3 rounded-xl border border-outline bg-[#fcfaf8] p-4 sm:p-5">
            <p className="mb-4 text-xs font-medium text-ink">Inicia sesión con Google</p>
            {googleError && <p role="alert" className="text-sm text-danger">{googleError}</p>}
            {/* Contenedor oficial de Google Identity Services con overlay de bloqueo anti-duplicados */}
            <div className={`relative w-full justify-center ${demoEnabled ? 'hidden' : 'flex'}`}>
              <div
                ref={googleBtnRef}
                className={`flex min-w-0 w-full justify-center transition-opacity ${isBusy ? 'pointer-events-none opacity-40 select-none' : ''}`}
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
                className="min-h-12 w-full shadow-sm shadow-brand/10"
                disabled={isBusy}
                onClick={() => {
                  if (window.google?.accounts?.id) {
                    setIsPrompting(true)
                    window.google.accounts.id.prompt((notification) => {
                      if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.() || notification.isDismissedMoment?.()) {
                        setIsPrompting(false)
                      }
                    })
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
                    ? 'Usa tu cuenta institucional @unsa.edu.pe.'
                    : !GOOGLE_CLIENT_ID
                      ? 'Configura VITE_GOOGLE_CLIENT_ID para habilitar el acceso con Google.'
                      : demoEnabled ? 'Acceso simulado. No se conecta con Google ni utiliza una cuenta real.' : 'Cargando acceso institucional con Google…'}
            </p>
          </div>



          <div className="mt-7 flex gap-3 text-muted">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft/50"><ShieldCheck size={17} strokeWidth={1.5} className="text-brand" aria-hidden="true" /></div>
            <div><p className="text-xs font-medium text-ink">Solo personal autorizado</p><p className="mt-1 text-xs leading-5">Utiliza tu correo <span className="font-medium text-brand">@unsa.edu.pe</span>. Si necesitas acceso, comunícate con el administrador del sistema.</p></div>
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
      <footer className="mt-6 flex max-w-160 items-start justify-center gap-2 px-2 text-center text-[11px] leading-5 text-muted">{demoEnabled && <FlaskConical size={14} className="mt-0.5 shrink-0" aria-hidden="true" />}<p>{demoEnabled ? 'Prototipo de interfaz · UNSA. Los accesos y la sesión son de demostración.' : 'Universidad Nacional de San Agustín de Arequipa · Plataforma de gestión administrativa'}</p></footer>
    </main>
  )
}
