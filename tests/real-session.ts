import type { Page } from '@playwright/test'

export const adminProfile = { id: 7, fullName: 'Paulo QA', email: 'paulo@unsa.edu.pe', googleSubject: 'qa-subject', role: 'ADMIN_GT', active: true }
export function credential() {
  return `eyJhbGciOiJSUzI1NiJ9.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.firma-de-prueba`
}
export const emptyDashboard = { total: 0, active: 0, observed: 0, defended: 0, statusDistribution: {}, upcomingDefenses: [], recentExpedients: [] }

/** These responses test the frontend contract, not Google's signature verification. */
export async function prepareRealSession(page: Page, restored = true) {
  const token = credential()
  await page.addInitScript(({ restored, token }) => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    if (restored) sessionStorage.setItem('unsa.auth-token', token)
    ;(window as unknown as { google: unknown }).google = { accounts: { id: {
      initialize: (config: { callback: (response: { credential: string }) => void }) => { (window as unknown as { qaGoogleCallback: typeof config.callback }).qaGoogleCallback = config.callback },
      renderButton: (parent: HTMLElement, options: { width?: number }) => {
        // GIS necesita un contenedor visible para calcular el botón.
        if (parent.getBoundingClientRect().width === 0) return
        const button = document.createElement('button')
        button.style.width = `${options.width ?? 320}px`
        button.style.minHeight = '44px'
        button.textContent = 'Continuar con Google'
        button.onclick = () => (window as unknown as { qaGoogleCallback: (response: { credential: string }) => void }).qaGoogleCallback({ credential: token })
        parent.append(button)
      },
      prompt: () => {},
    } } }
  }, { restored, token })
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/auth/me')) return route.fulfill({ json: adminProfile })
    if (path.endsWith('/dashboard')) return route.fulfill({ json: emptyDashboard })
    return route.fulfill({ json: [] })
  })
}
