import { expect, test } from '@playwright/test'
import { adminProfile, credential, prepareRealSession } from './real-session'

test('una respuesta antigua no borra la sesión de un callback de Google más reciente', async ({ page }) => {
  await prepareRealSession(page, false)
  let requests = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  let finish!: () => void
  const oldRequestFinished = new Promise<void>((resolve) => { finish = resolve })
  await page.route('**/api/v1/auth/me', async (route) => {
    requests += 1
    if (requests === 1) {
      await gate
      await route.fulfill({ status: 403, json: {} })
      finish()
    } else await route.fulfill({ json: adminProfile })
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect.poll(() => requests).toBe(1)
  const newest = `${credential()}-nuevo`
  await page.evaluate((token) => {
    (window as unknown as { qaGoogleCallback: (response: { credential: string }) => void }).qaGoogleCallback({ credential: token })
  }, newest)
  await expect(page).toHaveURL(/\/inicio$/)
  release()
  await oldRequestFinished
  // La petición anterior fue abortada; no debe producir una respuesta que invalide la sesión.
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBe(newest)
  await expect(page.getByRole('heading', { name: 'Panel de control' })).toBeVisible()
})

test('una validación de Google que tarda más de ocho segundos entra sin repetir el login', async ({ page }) => {
  await page.clock.install()
  await prepareRealSession(page, false)
  let requests = 0
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/v1/auth/me', async (route) => {
    requests += 1
    await gate
    await route.fulfill({ json: adminProfile })
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect.poll(() => requests).toBe(1)
  await page.clock.fastForward(9000)
  await expect(page.getByRole('status')).toContainText('Validando credenciales')
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).not.toBeNull()
  release()
  await expect(page).toHaveURL(/\/inicio$/)
  expect(requests).toBe(1)
})

test('el límite de validación se presenta como problema de conexión y permite reintentar', async ({ page }) => {
  await page.clock.install()
  await prepareRealSession(page, false)
  let requests = 0
  await page.route('**/api/v1/auth/me', () => { requests += 1 })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect.poll(() => requests).toBe(1)
  await page.clock.fastForward(60_001)
  await expect(page.getByRole('alert')).toContainText('Sin conexión con el servidor')
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBeNull()
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: adminProfile }))
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect(page).toHaveURL(/\/inicio$/)
})

test('el botón de Google se renderiza visible y se adapta al cambiar entre móvil y escritorio', async ({ page }) => {
  await prepareRealSession(page, false)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/login')
  const panel = page.locator('[data-google-panel]')
  const button = panel.getByRole('button', { name: 'Continuar con Google', exact: true })
  for (const width of [1440, 320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await expect(button).toBeVisible()
    await expect(page.getByRole('status')).toContainText('Usa tu cuenta institucional')
    await expect.poll(async () => {
      const buttonBox = await button.boundingBox()
      const panelBox = await panel.boundingBox()
      return Boolean(buttonBox && panelBox && buttonBox.x >= panelBox.x && buttonBox.x + buttonBox.width <= panelBox.x + panelBox.width)
    }).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width < 1024) await expect(page.getByRole('complementary')).toBeHidden()
    else await expect(page.getByRole('complementary')).toBeVisible()
  }
  await button.click()
  await expect(page).toHaveURL(/\/inicio$/)
})

test('si Google no genera contenido conserva un botón visible de acceso', async ({ page }) => {
  await prepareRealSession(page, false)
  await page.goto('/login')
  await expect(page.getByRole('status')).toContainText('Usa tu cuenta institucional')
  await page.locator('[data-google-panel] button').evaluate((button) => button.parentElement?.replaceChildren())
  await expect(page.getByRole('button', { name: 'Continuar con Google', exact: true })).toBeVisible()
  await expect(page.getByRole('status')).not.toContainText('Usa tu cuenta institucional')
})

test('sin token ni autorización no entra aunque haya un perfil administrativo en la caché', async ({ page }) => {
  await prepareRealSession(page, false)
  await page.addInitScript(() => sessionStorage.setItem('unsa.mock-session', JSON.stringify({ expiresAt: Date.now() + 60000, user: { role: 'ADMIN_GT', name: 'Perfil local' } })))
  await page.goto('/reportes')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Reportes', exact: true })).toHaveCount(0)
  await expect(page.getByText('Escenarios de demostración', { exact: true })).toHaveCount(0)
})

test('Google entrega credencial, pero la sesión solo se crea tras /auth/me autorizado', async ({ page }) => {
  await prepareRealSession(page, false)
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ status: 503, json: { message: 'Servicio no disponible' } }))
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo iniciar sesión')
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBeNull()
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: adminProfile }))
  await page.getByRole('button', { name: 'Continuar con Google', exact: true }).click()
  await expect(page).toHaveURL(/\/inicio$/)
  await expect(page.getByText('Paulo QA', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Panel de control' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/inicio')
  await expect(page).toHaveURL(/\/login$/)
})

for (const scenario of [
  { name: 'token inválido o vencido', status: 401, body: {}, title: 'Tu sesión ha vencido' },
  { name: 'cuenta no registrada', status: 403, body: {}, title: 'Acceso no autorizado' },
  { name: 'usuario no encontrado', status: 404, body: {}, title: 'Usuario no registrado' },
  { name: 'cuenta inactiva', status: 200, body: { ...adminProfile, active: false }, title: 'Acceso no autorizado' },
  { name: 'rol distinto a ADMIN_GT', status: 200, body: { ...adminProfile, role: 'DOCENTE' }, title: 'Acceso no autorizado' },
  { name: 'correo ajeno a la institución', status: 200, body: { ...adminProfile, email: 'externo@example.com' }, title: 'Acceso no autorizado' },
  { name: 'perfil incompleto', status: 200, body: {}, title: 'Acceso no autorizado' },
  { name: 'servidor caído', status: 500, body: {}, title: 'No se pudo iniciar sesión' },
]) {
  test(`restauración rechazada: ${scenario.name}`, async ({ page }) => {
    await prepareRealSession(page)
    await page.route('**/api/v1/auth/me', (route) => route.fulfill({ status: scenario.status, json: scenario.body }))
    await page.goto('/inicio')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('alert')).toContainText(scenario.title)
    await expect(page.getByRole('heading', { name: 'Panel de control' })).toHaveCount(0)
    expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBeNull()
  })
}

test('el error de red al validar /auth/me tiene un mensaje distinto', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/auth/me', (route) => route.abort('failed'))
  await page.goto('/inicio')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('alert')).toContainText('Sin conexión con el servidor')
  await expect(page.getByRole('alert')).toContainText('No se pudo verificar tu cuenta')
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBeNull()
})

test('no muestra contenido protegido mientras espera la autorización', async ({ page }) => {
  await prepareRealSession(page)
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/api/v1/auth/me', async (route) => { await gate; await route.fulfill({ json: adminProfile }) })
  await page.goto('/inicio')
  await expect(page.getByRole('status')).toHaveText('Validando sesión…')
  await expect(page.getByRole('heading', { name: 'Panel de control' })).toHaveCount(0)
  release()
  await expect(page.getByRole('heading', { name: 'Panel de control' })).toBeVisible()
})

for (const status of [401, 403]) {
  test(`una respuesta ${status} de negocio invalida la sesión activa`, async ({ page }) => {
    await prepareRealSession(page)
    await page.goto('/inicio')
    await expect(page.getByRole('region', { name: 'Indicadores de expedientes' })).toBeVisible()
    await page.route('**/api/v1/dashboard*', (route) => route.fulfill({ status, json: { message: 'Acceso rechazado' } }))
    await page.getByRole('button', { name: 'Actualizar panel' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('alert')).toContainText(status === 401 ? 'Tu sesión ha vencido' : 'Acceso no autorizado')
  })
}

test('al recuperar foco revalida al usuario y detecta una desactivación', async ({ page }) => {
  await prepareRealSession(page)
  await page.goto('/inicio')
  await expect(page.getByRole('region', { name: 'Indicadores de expedientes' })).toBeVisible()
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ status: 403, json: {} }))
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('alert')).toContainText('Acceso no autorizado')
})

test('la sesión expira automáticamente sin extenderse al recargar', async ({ page }) => {
  await page.clock.install()
  await prepareRealSession(page)
  await page.goto('/inicio')
  await expect(page.getByRole('region', { name: 'Indicadores de expedientes' })).toBeVisible()
  const original = await page.evaluate(() => JSON.parse(sessionStorage.getItem('unsa.mock-session')!).expiresAt)
  await page.clock.fastForward(10 * 60 * 1000)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Panel de control' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('unsa.mock-session')!).expiresAt)).toBe(original)
  await page.clock.fastForward(21 * 60 * 1000)
  await expect(page).toHaveURL(/\/login$/)
})
