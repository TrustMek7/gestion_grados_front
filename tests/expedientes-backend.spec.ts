import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Prueba de contrato: las respuestas replican exactamente ExpedientApiModels.Summary del backend.
const summary = (overrides: Record<string, unknown>) => ({
  id: 1, number: 'EXP-2026-001', startDate: '2026-03-10', graduateId: 1, graduateName: 'Ana Quispe Mamani',
  documentNumber: '70123456', schoolId: 5, schoolName: 'Ingeniería de Sistemas', academicProgram: 'Sistemas',
  modalityId: 1, modalityName: 'Tesis', statusId: 2, statusName: 'En trámite',
  researchTitle: 'Modelo predictivo de deserción', defenseDate: '2026-09-30', defenseResult: 'Pendiente',
  updatedAt: '2026-10-01T14:30:00.123456', ...overrides,
})

async function openWithBackend(page: Page, body: unknown, status = 200) {
  const requests: string[] = []
  await page.addInitScript(() => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-de-prueba')
  })
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { id: 1, fullName: 'Administrativo QA', email: 'qa@unsa.edu.pe', role: 'ADMIN_GT', active: true } }))
  await page.route('**/api/v1/expedients/**', (route) => {
    requests.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/login')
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
