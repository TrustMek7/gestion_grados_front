import { expect, test } from '@playwright/test'
import ExcelJS from 'exceljs'
import { prepareRealSession } from './real-session'
import { buildServerReport } from '../src/features/reportes/server-report-model'

const statistics = {
  title: 'Estadísticas para acreditación',
  columns: ['Expediente', 'Graduando', 'Escuela', 'Modalidad', 'Estado', 'Inicio', 'Sustentación', 'Resultado'],
  rows: [
    ['QA-1', 'Ana', 'Escuela QA', 'Tesis', 'Completado', '2025-01-10', '2025-06-01', 'Aprobado'],
    ['QA-2', 'Beto', 'Escuela QA', 'Tesis', 'En trámite', '2025-02-10', '2099-01-01', 'Aprobado'],
    ['QA-3', 'Carla', 'Otra escuela', 'Artículo', 'Observado', '2025-03-10', '2025-05-01', 'Pendiente'],
    ['QA-4', 'Dani', 'Otra escuela', 'Artículo', 'Registrado', '2025-04-10', null, ''],
  ],
}
const teachers = {
  title: 'Asesores y jurados',
  columns: ['Expediente', 'Graduando', 'Trabajo', 'Escuela', 'Participación', 'Resolución', 'Fecha resolución', 'ID docente', 'Docente'],
  rows: [
    ['QA-1', 'Ana', 'Tesis A', 'Escuela QA', 'Asesor', 'R-1', '2025-02-01', 11, 'Dra. Rosa'],
    ['QA-1', 'Ana', 'Tesis A', 'Escuela QA', 'Jurado - PRESIDENTE', 'R-2', '2025-03-01', 12, 'Dr. Luis'],
    ['QA-3', 'Carla', 'Art C', 'Otra escuela', 'Jurado - VOCAL', null, null, 11, 'Dra. Rosa'],
  ],
}
const empty = (title: string, columns: string[]) => ({ title, columns, rows: [] })

test('criterios del reporte del servidor: sustentados al corte, docente identificado y filtro de escuela', () => {
  const stats = buildServerReport(statistics, 'estadisticas', '2026-11-10')
  expect(stats.stats).toEqual([['Expedientes ingresados', 4], ['Sustentados', 1], ['Completados', 1]])
  expect(stats.distributions[1]).toEqual(['Distribución por modalidad', [['Artículo', 2], ['Tesis', 2]]])
  const report = buildServerReport(teachers, 'docentes', '2026-11-10', 'Escuela QA')
  expect(report.table.columns[0]).toBe('Docente')
  expect(report.table.columns).not.toContain('ID docente')
  expect(report.table.rows).toEqual([
    ['Dra. Rosa', 'QA-1', 'Ana', 'Tesis A', 'Escuela QA', 'Asesor', 'R-1', '2025-02-01'],
    ['Dr. Luis', 'QA-1', 'Ana', 'Tesis A', 'Escuela QA', 'Jurado - PRESIDENTE', 'R-2', '2025-03-01'],
  ])
  expect(report.stats).toEqual([['Asesorías', 1], ['Como jurado', 1], ['Expedientes asociados', 1]])
})

test('consume /reports con IDs de catálogo, muestra indicadores y exporta todas las filas', async ({ page }, testInfo) => {
  await prepareRealSession(page)
  const requests: string[] = []
  await page.route('**/api/v1/catalogs/schools', (route) => route.fulfill({ json: [{ id: 7, name: 'Escuela QA', active: true }] }))
  await page.route('**/api/v1/catalogs/degree-modalities', (route) => route.fulfill({ json: [{ id: 3, name: 'Tesis', active: true }] }))
  await page.route('**/api/v1/catalogs/teachers', (route) => route.fulfill({ json: [{ id: 11, fullName: 'Dra. Rosa', email: null, documentNumber: null }] }))
  await page.route('**/api/v1/reports/**', (route) => {
    const url = new URL(route.request().url())
    requests.push(`${url.pathname.split('/reports/')[1]}${url.search}`)
    if (url.pathname.endsWith('/statistics')) return route.fulfill({ json: url.searchParams.get('schoolId') === '7' ? { ...statistics, rows: statistics.rows.slice(0, 2) } : statistics })
    if (url.pathname.endsWith('/teachers')) return route.fulfill({ json: teachers })
    return route.fulfill({ json: empty('Sorteos externos', ['Fecha', 'Expediente', 'Graduando', 'Escuela', 'Docentes', 'Resolución']) })
  })
  await page.goto('/reportes')
  const stats = page.getByLabel('Indicadores del reporte').locator('dd')
  await expect(page.getByText('Datos del servidor')).toBeVisible()
  await expect(stats).toHaveText(['4', '1', '1'])
  await expect(page.getByText('Datos ficticios')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'QA-1', exact: true })).toHaveAttribute('href', '/expedientes/QA-1')
  await page.getByLabel('Escuela del expediente').selectOption('7')
  await page.getByLabel('Modalidad').selectOption('3')
  await page.getByLabel('Año de ingreso').fill('2025')
  await expect(stats).toHaveText(['2', '1', '1'])
  expect(requests).toContain('statistics?year=2025&schoolId=7&modalityId=3')

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar a Excel (.xlsx)' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^UNSA-estadisticas-2025-\d{4}-\d{2}-\d{2}\.xlsx$/)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(await download.path())
  const context = workbook.getWorksheet('Filtros y criterios')!
  expect(context.getRow(2).values).toContain('Servidor de Grados y Títulos')
  expect(JSON.stringify(context.getSheetValues())).toContain('Escuela QA')
  expect(workbook.getWorksheet('Resultados')!.rowCount).toBe(3)

  await page.getByRole('link', { name: 'Asesores y jurados' }).click()
  await expect(page.getByRole('columnheader').first()).toHaveText('Docente')
  await expect(stats).toHaveText(['1', '2', '2'])
  await page.getByLabel('Docente').selectOption('11')
  await expect.poll(() => requests.at(-1)).toBe('teachers?teacherId=11')
  await page.getByLabel('Escuela del expediente').selectOption('7')
  await expect(stats).toHaveText(['1', '1', '1'])

  await page.getByRole('link', { name: 'Sorteos externos' }).click()
  await expect(page.getByText('Sin datos para este reporte')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exportar a Excel (.xlsx)' })).toBeDisabled()
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.screenshot({ path: testInfo.outputPath('reportes-real.png'), fullPage: true })
})

test('errores del servidor no muestran datos demo y permiten reintentar', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/catalogs/**', (route) => route.fulfill({ status: 500, json: {} }))
  await page.route('**/api/v1/reports/**', (route) => route.fulfill({ status: 500, json: { message: 'No se pudo consultar el reporte' } }))
  await page.goto('/reportes?tipo=trabajos')
  await expect(page.getByRole('alert').filter({ hasText: 'No se pudo consultar el reporte' })).toBeVisible()
  await expect(page.getByText(/No se pudieron cargar los catálogos de escuelas, modalidades, docentes/)).toBeVisible()
  await expect(page.getByLabel('Indicadores del reporte')).toHaveCount(0)
  await page.route('**/api/v1/reports/**', (route) => route.fulfill({ json: { title: 'Trabajos sustentados', columns: ['Escuela', 'Año', 'Expediente', 'Graduando', 'Trabajo', 'Modalidad', 'Fecha', 'Resultado'], rows: [['Escuela QA', 2025, 'QA-1', 'Ana', 'Tesis A', 'Tesis', '2025-06-01', 'Aprobado']] } }))
  await page.getByRole('button', { name: 'Reintentar reporte' }).click()
  await expect(page.getByLabel('Indicadores del reporte').locator('dd')).toHaveText(['1', '1', '0'])
  await page.route('**/api/v1/reports/**', (route) => route.fulfill({ json: { title: 'x', columns: ['A'], rows: [['1', '2']] } }))
  await page.getByRole('button', { name: 'Actualizar reporte' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'reporte incompleto o inconsistente' })).toBeVisible()
  await page.getByLabel('Año de sustentación').fill('99')
  await expect(page.getByText('Ingresa un año de cuatro dígitos a partir de 1900.')).toBeVisible()
})

test('el filtro por docente sigue disponible si falla el catálogo de escuelas', async ({ page }) => {
  await prepareRealSession(page)
  await page.route('**/api/v1/catalogs/schools', (route) => route.fulfill({ status: 503, json: {} }))
  await page.route('**/api/v1/catalogs/degree-modalities', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/v1/catalogs/teachers', (route) => route.fulfill({ json: [
    { id: 21, fullName: 'Docente de prueba', email: null, documentNumber: null },
  ] }))
  await page.route('**/api/v1/reports/teachers**', (route) => route.fulfill({ json: teachers }))

  await page.goto('/reportes?tipo=docentes')

  await expect(page.getByRole('alert')).toContainText('escuelas')
  await expect(page.getByLabel('Docente')).toBeEnabled()
  await expect(page.getByLabel('Docente').locator('option')).toContainText(['Docente de prueba'])
  await page.getByLabel('Docente').selectOption('21')
  await expect(page.getByText('Datos del servidor')).toBeVisible()
})
