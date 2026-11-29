import { expect, test } from '@playwright/test'

const schools = [
  { id: 1, name: 'Ingeniería de Sistemas', active: true },
  { id: 2, name: 'Ingeniería Civil', active: true },
]
const modalities = [{ id: 1, name: 'Tesis', active: true }]
const statuses = [
  { id: 1, name: 'Registrado', active: true },
  { id: 2, name: 'En trámite', active: true },
]

async function openNewExpedient(page: import('@playwright/test').Page, failSchools = false, emptySchools = false) {
  let shouldFailSchools = failSchools
  await page.addInitScript(() => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-de-prueba')
  })
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/auth/me') return route.fulfill({ json: { id: 1, fullName: 'QA', email: 'qa@unsa.edu.pe', role: 'ADMIN_GT', active: true } })
    if (path === '/api/v1/dashboard') return route.fulfill({ json: { total: 0, active: 0, observed: 0, defended: 0, statusDistribution: {}, upcomingDefenses: [], recentExpedients: [] } })
    if (path === '/api/v1/catalogs/schools') {
      if (shouldFailSchools) return route.fulfill({ status: 503, json: { status: 503, error: 'Service Unavailable', message: 'Catálogo temporalmente no disponible', validationErrors: {} } })
      return route.fulfill({ json: emptySchools ? [] : schools })
    }
    if (path === '/api/v1/catalogs/degree-modalities') return route.fulfill({ json: modalities })
    if (path === '/api/v1/catalogs/expedient-statuses') return route.fulfill({ json: statuses })
    if (path === '/api/v1/graduates') return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })
  await page.goto('/expedientes/nuevo')
  await expect(page.getByRole('heading', { name: 'Nuevo expediente' })).toBeVisible()
  return {
    recoverSchools: () => { shouldFailSchools = false },
  }
}

test('el nuevo expediente muestra las escuelas, modalidades y estados recibidos de la API', async ({ page }) => {
  await openNewExpedient(page)

  await expect(page.getByLabel('Modalidad *').locator('option')).toHaveText(['Selecciona una modalidad', 'Tesis'])
  await expect(page.getByLabel('Estado inicial *').locator('option')).toHaveText(['Selecciona un estado', 'Registrado', 'En trámite'])
  await page.getByLabel('Registrar nuevo egresado').check()
  await expect(page.getByLabel('Escuela profesional *').locator('option')).toHaveText([
    'Selecciona una escuela', 'Ingeniería de Sistemas', 'Ingeniería Civil',
  ])
})

test('si falla un catálogo conserva los demás, explica cuál falta y permite reintentar', async ({ page }) => {
  const { recoverSchools } = await openNewExpedient(page, true)

  await expect(page.getByRole('alert')).toContainText('escuelas profesionales')
  await expect(page.getByLabel('Modalidad *').locator('option')).toContainText(['Tesis'])
  await expect(page.getByLabel('Estado inicial *').locator('option')).toContainText(['Registrado', 'En trámite'])
  await page.getByLabel('Registrar nuevo egresado').check()
  await expect(page.getByLabel('Escuela profesional *')).toBeDisabled()

  recoverSchools()
  await page.getByRole('button', { name: 'Reintentar catálogos' }).click()
  await expect(page.getByLabel('Escuela profesional *')).toBeEnabled()
  await expect(page.getByLabel('Escuela profesional *').locator('option')).toContainText(['Ingeniería de Sistemas'])
})

test('un catálogo vacío se distingue de un error de conexión y no deja una lista silenciosamente vacía', async ({ page }) => {
  await openNewExpedient(page, false, true)

  await expect(page.locator('div[role="status"]').filter({ hasText: 'Faltan opciones en uno o más catálogos.' }))
    .toContainText('no tiene escuelas profesionales activos')
  await page.getByLabel('Registrar nuevo egresado').check()
  await expect(page.getByLabel('Escuela profesional *')).toBeDisabled()
  await expect(page.getByLabel('Modalidad *').locator('option')).toContainText(['Tesis'])
})
