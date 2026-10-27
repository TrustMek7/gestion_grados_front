import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Prueba de contrato: las respuestas replican exactamente ExpedientApiModels.Summary del backend.
const summary = (overrides: Record<string, unknown>) => ({
  id: 1, number: 'EXP-2026-001', startDate: '2026-03-10', graduateId: 1, graduateName: 'Ana Quispe Mamani',
  documentNumber: '70123456', schoolId: 5, schoolName: 'Ingeniería de Sistemas', academicProgram: 'Sistemas',
  modalityId: 1, modalityName: 'Tesis', statusId: 2, statusName: 'En trámite',
  researchTitle: 'Modelo predictivo de deserción', defenseDate: '2026-09-30', defenseResult: 'Pendiente',
  researchWorkId: 101, researchWorkType: 'TESIS', graduateFirstNames: 'Ana Quispe', graduateLastNames: 'Mamani',
  createdByName: 'Operador API', updatedByName: 'Gestor API',
  updatedAt: '2026-10-01T14:30:00.123456', ...overrides,
})

async function openWithBackend(page: Page, body: unknown, status = 200) {
  const requests: string[] = []
  await page.addInitScript(() => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-de-prueba')
  })
  await page.route('**/api/v1/catalogs/teachers', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 31, fullName: 'Docente asesor API' },
      { id: 32, fullName: 'Docente jurado API' },
    ]),
  }))
  await page.route('**/api/v1/catalogs/expedient-statuses', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 2, name: 'En trámite', active: true },
      { id: 3, name: 'Observado', active: true },
    ]),
  }))
  await page.route('**/api/v1/expedients/**', (route) => {
    requests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await expect(page).toHaveURL(/\/inicio$/)
  await page.goto('/expedientes')
  return requests
}

test('el listado usa una sola petición a /expedients/search y muestra datos del servidor', async ({ page }) => {
  const requests = await openWithBackend(page, [
    summary({}),
    summary({ id: 2, number: 'EXP-2026-002', graduateName: 'Luis Condori', documentNumber: null, researchTitle: null, defenseDate: null, defenseResult: null, statusName: 'Observado', statusId: 3, updatedAt: null }),
  ])
  await expect(page.getByText('Datos del servidor.')).toBeVisible()
  await expect(page.getByText('2 registros', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  await expect(page.getByText('Ana Quispe Mamani')).toBeVisible()
  await expect(page.getByText('Modelo predictivo de deserción')).toBeVisible()
  await expect(page.getByText('Luis Condori')).toBeVisible()
  // Una sola petición con el listado completo, sin /detail por fila ni consultas antes de iniciar sesión.
  expect(requests.every((path) => path === '/api/v1/expedients/search')).toBe(true)
})

test('un expediente con catálogo no reconocido no se muestra y se avisa', async ({ page }) => {
  await openWithBackend(page, [summary({}), summary({ id: 3, number: 'EXP-2026-003', schoolId: null, schoolName: null })])
  await expect(page.getByText('1 registros', { exact: true })).toBeVisible()
  await expect(page.getByText('1 expediente del servidor no se muestra')).toBeVisible()
  await expect(page.getByRole('link', { name: 'EXP-2026-003', exact: true })).toHaveCount(0)
})

test('si el servidor falla se avisa y se conservan los datos de demostración', async ({ page }) => {
  await openWithBackend(page, { message: 'Error interno' }, 500)
  await expect(page.getByText('No se pudo conectar con el servidor')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^DEMO-/ }).first()).toBeVisible()
})

test('el detalle de servidor carga las relaciones de resoluciones, asesor, jurado y sorteos', async ({ page }) => {
  const requests: Array<{ path: string; authorization: string | undefined }> = []
  await page.addInitScript(() => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-de-prueba')
  })
  await page.route('**/api/v1/catalogs/teachers', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 31, fullName: 'Docente asesor API' },
      { id: 32, fullName: 'Docente jurado API' },
    ]),
  }))
  await page.route('**/api/v1/catalogs/expedient-statuses', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 2, name: 'En trámite', active: true },
      { id: 3, name: 'Observado', active: true },
    ]),
  }))
  await page.route('**/api/v1/expedients/**', (route) => {
    const url = new URL(route.request().url())
    requests.push({ path: url.pathname, authorization: route.request().headers().authorization })
    if (url.pathname === '/api/v1/expedients/search') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([summary({})]) })
    }
    if (url.pathname === '/api/v1/expedients/1/detail') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          summary: summary({}),
          resolutions: [{ id: 11, number: 'RES-TRAZA-01', date: '2026-03-11', type: 'NOMBRAMIENTO', fileUrl: null }],
          advisor: { id: 21, teacherId: 31, teacherName: 'Docente asesor API', resolutionId: 11, resolutionNumber: 'RES-TRAZA-01', assignedAt: '2026-03-12' },
          jury: [{ id: 41, teacherId: 32, teacherName: 'Docente jurado API', role: 'PRESIDENTE', resolutionId: 11, resolutionNumber: 'RES-TRAZA-01' }],
          draws: [{ id: 51, date: '2026-03-13', resolutionId: 11, resolutionNumber: 'RES-TRAZA-01', teachers: [{ teacherId: 32, teacherName: 'Docente jurado API' }] }],
          defense: { id: 61, date: '2026-09-30', result: 'Pendiente' },
        }),
      })
    }
    return route.continue()
  })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await expect(page).toHaveURL(/\/inicio$/)
  await page.goto('/expedientes')
  await page.getByRole('link', { name: 'EXP-2026-001', exact: true }).click()

  await expect(page.getByText('Detalle consultado desde el servidor.')).toBeVisible()
  await expect(page.getByText('RES-TRAZA-01')).toBeVisible()
  await expect(page.getByText('Docente asesor API')).toBeVisible()
  await expect(page.getByText('PRESIDENTE: Docente jurado API')).toBeVisible()
  await expect(page.getByText('Gestor API')).toBeVisible()
  await expect(page.getByText(/Sorteos externos/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Resoluciones', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar datos académicos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar estado' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Editar datos básicos' })).toHaveAttribute('href', '/expedientes/1/editar')
  expect(requests.map((request) => request.path)).toEqual([
    '/api/v1/expedients/search',
    '/api/v1/expedients/1/detail',
  ])
  expect(requests.every((request) => request.authorization === 'Bearer token-de-prueba')).toBe(true)

  await page.goto('/inicio')
  await expect(page.getByText('El listado conectado al servidor está disponible en Expedientes.')).toBeVisible()
  await expect(page.getByText('DEMO-2026-0010')).toBeVisible()
  await expect(page.getByText('EXP-2026-001', { exact: true })).toHaveCount(0)
})
