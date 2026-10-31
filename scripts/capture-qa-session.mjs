import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: false })
try {
  const context = await browser.newContext()
  await context.addInitScript(() => sessionStorage.setItem('unsa.e2e-backend', '1'))
  const page = await context.newPage()
  await page.goto(`${process.env.QA_FRONTEND_URL || 'http://localhost:5173'}/login`, { waitUntil: 'domcontentloaded' })
  await page.bringToFront()
  console.log('Inicia sesión manualmente con Google en la ventana abierta. Se conservará solo la sesión de esta aplicación.')
  await page.waitForFunction(() => {
    const state = JSON.parse(sessionStorage.getItem('unsa.mock-session') || 'null')
    return state?.mode === 'real' && state?.expiresAt > Date.now() && !!sessionStorage.getItem('unsa.auth-token') && location.pathname !== '/login'
  }, undefined, { timeout: 15 * 60 * 1000 })
  const session = await page.evaluate(() => ({ token: sessionStorage.getItem('unsa.auth-token'), session: sessionStorage.getItem('unsa.mock-session') }))
  const me = await context.request.get(`${process.env.QA_API_URL || 'http://localhost:8080/api/v1'}/auth/me`, { headers: { Authorization: `Bearer ${session.token}` } })
  if (!me.ok()) throw new Error(`Sesión no autorizada por el backend: HTTP ${me.status()}`)
  await mkdir(resolve('.auth'), { recursive: true })
  await writeFile(resolve('.auth/qa-session.json'), JSON.stringify(session), { mode: 0o600 })
  console.log('Sesión validada en .auth/qa-session.json (ignorada por Git). No se guardaron cookies de Google.')
  console.log('La ventana de captura se cerrará automáticamente. Ya puedes ejecutar las comprobaciones con esta sesión.')
} finally { await browser.close() }
