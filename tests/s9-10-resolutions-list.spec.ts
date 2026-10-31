import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { adminProfile, prepareRealSession } from './real-session'
import type { ResolutionResponse } from '../src/features/resoluciones/api/resolution-types'

const summary = {
  id: 1,
  number: 'EXP-2026-001',
  startDate: '2026-03-10',
  graduateId: 1,
  graduateName: 'Ana Quispe Mamani',
  documentNumber: '70123456',
  schoolId: 5,
  schoolName: 'Ingeniería de Sistemas',
  academicProgram: 'Sistemas',
  modalityId: 1,
  modalityName: 'Tesis',
  statusId: 2,
  statusName: 'En trámite',
  researchTitle: 'Modelo predictivo de deserción',
  defenseDate: null,
  defenseResult: null,
  updatedAt: '2026-10-01T14:30:00',
  researchWorkId: null,
  researchWorkType: null,
  graduateFirstNames: 'Ana',
  graduateLastNames: 'Quispe Mamani',
  createdByName: 'Admin S9',
  updatedByName: 'Admin S9',
}

const resolutions: ResolutionResponse[] = [
  {
    id: 10,
    expedientId: 1,
    number: 'RES-2026-010',
    resolutionDate: '2026-03-02',
    resolutionType: 'Asesor',
    fileUrl: 'https://example.test/res-010.pdf',
  },
  {
    id: 9,
    expedientId: 1,
    number: 'RES-2026-009',
    resolutionDate: '2026-03-02',
    resolutionType: 'Jurado',
    fileUrl: null,
  },
  {
    id: 8,
    expedientId: 99,
    number: 'RES-2026-008',
    resolutionDate: null,
    resolutionType: null,
    fileUrl: null,
  },
]

async function installBackend(page: Page, options: {
  summaries?: unknown[]
  resolutions?: ResolutionResponse[]
  failResolutions?: () => boolean
}) {
  await prepareRealSession(page)
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: adminProfile })
      return
    }
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: options.summaries ?? [summary] })
      return
    }
    if (path === '/api/v1/resolutions' && route.request().method() === 'GET') {
      if (options.failResolutions?.()) {
        await route.fulfill({
          status: 500,
          json: { status: 500, error: 'Error', message: 'Fallo temporal', validationErrors: {} },
        })
        return
      }
      await route.fulfill({ json: options.resolutions ?? [] })
      return
    }
    await route.fulfill({
      status: 404,
      json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} },
    })
  })
}

test('lista resoluciones por fecha e ID descendente y resuelve el expediente por backendId', async ({ page }) => {
  await installBackend(page, { resolutions })
  await page.goto('/resoluciones')
  await expect(page.getByRole('heading', { name: 'Resoluciones', exact: true })).toBeVisible()

  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('RES-2026-010')
  await expect(rows.nth(1)).toContainText('RES-2026-009')
  await expect(rows.nth(2)).toContainText('RES-2026-008')

  await expect(rows.nth(0).getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  await expect(rows.nth(1).getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  await expect(rows.nth(0).getByRole('link', { name: 'EXP-2026-001', exact: true })).toHaveAttribute('href', '/expedientes/EXP-2026-001')
  await expect(rows.nth(2).getByText('Expediente #99', { exact: true })).toBeVisible()
  await expect(rows.nth(2).getByRole('link')).toHaveCount(0)
  await expect(page.getByText(/1 resolución muestra el ID del expediente/)).toBeVisible()
})

test('busca por número en el cliente y muestra vacío sin resultados', async ({ page }) => {
  await installBackend(page, { resolutions })
  await page.goto('/resoluciones')
  const search = page.getByLabel('Buscar por número de resolución')

  await search.fill('res-2026-009')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('RES-2026-009')
  await expect(page.getByText('1 coincidencia')).toBeVisible()

  await search.fill('no-existe')
  await expect(page.getByRole('heading', { name: 'No se encontraron resoluciones' })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(0)
})

test('sin expedientes del servidor usa el ID de respaldo y no mezcla registros DEMO', async ({ page }) => {
  await installBackend(page, { summaries: [], resolutions: [resolutions[0]!] })
  await page.goto('/resoluciones')

  await expect(page.getByText('Expediente #1', { exact: true })).toBeVisible()
  await expect(page.locator('tbody').getByRole('link')).toHaveCount(0)
  await expect(page.getByText(/1 resolución muestra el ID del expediente/)).toBeVisible()
  await expect(page.getByText(/DEMO-/)).toHaveCount(0)
})

test('muestra el error de carga y permite reintentar', async ({ page }) => {
  const state = { fail: true }
  await installBackend(page, { resolutions, failResolutions: () => state.fail })
  await page.goto('/resoluciones')

  await expect(page.getByRole('alert')).toContainText('Fallo temporal')
  state.fail = false
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(3)
})

test('la ruta de resoluciones requiere sesión', async ({ page }) => {
  await page.goto('/resoluciones')
  await expect(page).toHaveURL(/\/login$/)
})
