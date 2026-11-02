import { expect, test } from '@playwright/test'
import { emptyDashboard, prepareRealSession } from './real-session'

const row = { id: 501, number: 'QA-EXP-501', graduateName: 'Graduando QA', schoolName: 'Escuela QA', statusName: 'Estado adicional', defenseDate: '2026-11-03', updatedAt: '2026-10-30T12:00:00', startDate: '2026-01-01' }
const metrics = { total: 81, active: 24, observed: 13, defended: 19, statusDistribution: { Registrado: 24, Observado: 13, 'Estado adicional': 44 }, upcomingDefenses: [row], recentExpedients: [row], asOfDate: '2026-10-30', timeZone: 'America/Lima' }

test('usa agregados completos de la API, IDs reales en filtros y enlaces a expedientes', async ({ page }, testInfo) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/catalogs/schools', (route) => route.fulfill({ json: [{ id: 77, name: 'Escuela QA' }] }))
  await page.route('**/api/v1/dashboard*', (route) => {
    const url = new URL(route.request().url())
    return route.fulfill({ json: url.searchParams.get('schoolId') === '77' ? emptyDashboard : metrics })
  })
  await page.goto('/inicio')
  const stats = page.getByRole('region', { name: 'Indicadores de expedientes' }).locator('dd')
  await expect(stats).toHaveText(['81', '24', '13', '19'])
  await expect(page.getByRole('meter', { name: 'Estado adicional' })).toHaveAttribute('aria-valuenow', '44')
  await expect(page.getByRole('link', { name: 'QA-EXP-501', exact: true }).first()).toHaveAttribute('href', '/expedientes/QA-EXP-501')
  await page.getByLabel('Escuela profesional', { exact: true }).selectOption('77')
  await expect(stats).toHaveText(['0', '0', '0', '0'])
  await expect(page.getByText('No hay expedientes recientes para esta selección.')).toBeVisible()
  await page.getByRole('button', { name: 'Restablecer filtros' }).click()
  await expect(stats).toHaveText(['81', '24', '13', '19'])
  await page.getByLabel('Año de ingreso', { exact: true }).fill('')
  await expect(stats).toHaveText(['81', '24', '13', '19'])
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width !== 320) await page.screenshot({ path: testInfo.outputPath(`dashboard-real-${width}.png`), fullPage: true })
  }
})

test('fallos de API no se sustituyen por cifras demo y permiten reintentar', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/dashboard*', (route) => route.fulfill({ status: 500, json: { message: 'No se pudo consultar el resumen' } }))
  await page.goto('/inicio')
  await expect(page.getByRole('alert')).toContainText('No se pudo consultar el resumen')
  await expect(page.getByRole('region', { name: 'Indicadores de expedientes' })).toHaveCount(0)
  await page.route('**/api/v1/dashboard*', (route) => route.fulfill({ json: metrics }))
  await page.getByRole('button', { name: 'Reintentar panel' }).click()
  await expect(page.getByRole('region', { name: 'Indicadores de expedientes' }).locator('dd')).toHaveText(['81', '24', '13', '19'])
})

test('detecta una respuesta con distribución incompleta y permite reintentar catálogo', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/catalogs/schools', (route) => route.fulfill({ status: 500, json: {} }))
  await page.route('**/api/v1/dashboard*', (route) => route.fulfill({ json: { ...metrics, statusDistribution: {} } }))
  await page.goto('/inicio')
  await expect(page.getByText('No se pudieron cargar las escuelas.', { exact: true })).toBeVisible()
  await expect(page.getByText(/resumen incompleto o inconsistente/)).toBeVisible()
  await page.route('**/api/v1/catalogs/schools', (route) => route.fulfill({ json: [{ id: 77, name: 'Escuela QA' }] }))
  await page.getByRole('button', { name: 'Reintentar escuelas' }).click()
  await expect(page.getByLabel('Escuela profesional', { exact: true })).toBeEnabled()
})

test('una fecha de corte inválida se muestra como error recuperable', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/dashboard*', (route) => route.fulfill({ json: { ...metrics, asOfDate: 'fecha-inválida' } }))
  await page.goto('/inicio')
  await expect(page.getByRole('alert')).toContainText('resumen incompleto o inconsistente')
  await expect(page.getByRole('button', { name: 'Reintentar panel' })).toBeVisible()
})
