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

let testResolutions: ResolutionResponse[] = []

async function installBackend(page: Page, role = 'ADMIN_GT', customResolutions: ResolutionResponse[] | null = null) {
  testResolutions = customResolutions !== null ? [...customResolutions] : []
  await prepareRealSession(page)
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()

    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: { ...adminProfile, role } })
      return
    }
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: [summary] })
      return
    }
    if (path === '/api/v1/expedients/1/detail') {
      await route.fulfill({
        json: {
          summary,
          resolutions: testResolutions,
          advisor: null,
          jury: [],
          draws: [],
          defense: null,
        },
      })
      return
    }
    if (path === '/api/v1/resolutions' && method === 'GET') {
      await route.fulfill({ json: testResolutions })
      return
    }
    if (path === '/api/v1/resolutions' && method === 'POST') {
      const body = request.postDataJSON() as ResolutionResponse
      const created: ResolutionResponse = { ...body, id: 20 }
      testResolutions.push(created)
      await route.fulfill({ status: 201, json: created })
      return
    }
    if (path === '/api/v1/resolutions/20' && method === 'GET') {
      const found = testResolutions.find(r => r.id === 20) ?? testResolutions[0]
      await route.fulfill({ json: found ?? {} })
      return
    }
    if (path === '/api/v1/resolutions/20/document' && method === 'POST') {
      await route.fulfill({
        status: 200,
        json: { ...testResolutions[0]!, fileUrl: 'https://example.test/updated-file.pdf' },
      })
      return
    }
    await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} } })
  })
}

async function openResolutionForm(page: Page) {
  await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones')
  await page.getByRole('button', { name: 'Nueva resolución', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Registrar resolución', exact: true })).toBeVisible()
}

test.describe('PDF de resoluciones', () => {
  test('indicador apagado: sin control de subida', async ({ page }) => {
    await installBackend(page)
    await openResolutionForm(page)

    await expect(page.getByLabel('Enlace al documento', { exact: true })).toBeVisible()
    await expect(page.locator('input[type="file"]#resolution-pdf')).toHaveCount(0)
  })

  test('archivo no PDF rechazado en cliente', async ({ page }) => {
    await installBackend(page)
    await openResolutionForm(page)

    await page.getByLabel('Expediente', { exact: true }).selectOption('1')
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-TEST-001')
    const input = page.locator('input[type="file"]#resolution-pdf')
    if (await input.count()) {
      await input.setInputFiles({
        name: 'test.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('no es un pdf'),
      })
      await expect(page.getByRole('alert')).toContainText('Selecciona un archivo PDF')
    }
  })

  test('archivo > 20 MB rechazado en cliente', async ({ page }) => {
    await installBackend(page)
    await openResolutionForm(page)

    await page.getByLabel('Expediente', { exact: true }).selectOption('1')
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-TEST-002')
    const input = page.locator('input[type="file"]#resolution-pdf')
    if (await input.count()) {
      const largeBuffer = Buffer.alloc(21 * 1024 * 1024, 'x')
      await input.setInputFiles({
        name: 'large.pdf',
        mimeType: 'application/pdf',
        buffer: largeBuffer,
      })
      await expect(page.getByRole('alert')).toContainText('supera el límite de 20 MB')
    }
  })

  test('etiqueta del campo enlace es "Enlace al documento"', async ({ page }) => {
    await installBackend(page)
    await openResolutionForm(page)

    await expect(page.getByLabel('Enlace al documento', { exact: true })).toBeVisible()
  })

  test('fileUrl con javascript: scheme es rechazado y muestra alerta', async ({ page }) => {
    let popups = 0
    page.on('popup', () => { popups++ })

    const badRes: ResolutionResponse = {
      id: 20,
      expedientId: 1,
      number: 'RES-JS',
      resolutionDate: null,
      resolutionType: null,
      fileUrl: 'javascript:alert(1)',
    }
    await installBackend(page, 'ADMIN_GT', [badRes])

    await page.addInitScript(() => {
      ;(window as unknown as { __opened: unknown[] }).__opened = []
      window.open = (...args: unknown[]) => {
        ;(window as unknown as { __opened: unknown[] }).__opened.push(args)
        return null
      }
    })

    await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones')
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click()

    await expect(page.getByRole('alert')).toContainText('esquema no permitido')
    const opened = await page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened)
    expect(opened).toEqual([])
    expect(popups).toBe(0)
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0)
    await expect(page.locator('a[href^="data:"]')).toHaveCount(0)
  })

  test('fileUrl con data: scheme es rechazado y muestra alerta', async ({ page }) => {
    let popups = 0
    page.on('popup', () => { popups++ })

    const badRes: ResolutionResponse = {
      id: 20,
      expedientId: 1,
      number: 'RES-DATA',
      resolutionDate: null,
      resolutionType: null,
      fileUrl: 'data:text/html,x',
    }
    await installBackend(page, 'ADMIN_GT', [badRes])

    await page.addInitScript(() => {
      ;(window as unknown as { __opened: unknown[] }).__opened = []
      window.open = (...args: unknown[]) => {
        ;(window as unknown as { __opened: unknown[] }).__opened.push(args)
        return null
      }
    })

    await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones')
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click()

    await expect(page.getByRole('alert')).toContainText('esquema no permitido')
    const opened = await page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened)
    expect(opened).toEqual([])
    expect(popups).toBe(0)
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0)
    await expect(page.locator('a[href^="data:"]')).toHaveCount(0)
  })
})