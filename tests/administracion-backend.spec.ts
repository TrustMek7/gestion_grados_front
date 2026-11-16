import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import ExcelJS from 'exceljs'
import { adminProfile, prepareRealSession } from './real-session'
import type { AdministrativeAccess, ImportBatchResponse, ImportPreview } from '../src/features/administracion/api/admin-types'
import { serverImportColumns } from '../src/features/administracion/backend-import-files'

const preview: ImportPreview = {
  importId: 21, fileName: 'historico.xlsx', status: 'PREVIEW', totalRecords: 3, validRecords: 1,
  observedRecords: 1, rejectedRecords: 1, requiredColumns: serverImportColumns.slice(0, 5),
  rows: [
    { rowNumber: 2, status: 'VALID', messages: [] },
    { rowNumber: 3, status: 'OBSERVED', messages: ['Escuela no encontrada en el catálogo'] },
    { rowNumber: 4, status: 'REJECTED', messages: ['Fecha de inicio inválida; use AAAA-MM-DD'] },
  ],
}
const other: AdministrativeAccess = { id: 8, fullName: 'Administrativo QA', email: 'qa.admin@unsa.edu.pe', role: 'ADMIN_GT', active: true, googleSubject: null }
const me: AdministrativeAccess = { id: 7, fullName: adminProfile.fullName, email: adminProfile.email, role: 'ADMIN_GT', active: true, googleSubject: adminProfile.googleSubject }
const pendingBatch: ImportBatchResponse = { id: 21, fileName: 'historico.xlsx', importedById: 7, totalRecords: 3, importedRecords: 0, observedRecords: 1, rejectedRecords: 1, status: 'PREVIEW', importedAt: '2026-11-03T10:00:00' }
const file = { name: 'historico.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('archivo-controlado-por-el-servidor') }

function state() {
  return {
    preview: structuredClone(preview) as unknown, batches: [] as ImportBatchResponse[], accesses: structuredClone([me, other]),
    previewMode: 'ok' as 'ok' | 'error' | 'network', confirmMode: 'ok' as 'ok' | 'error' | 'committed-network' | 'malformed',
    createMode: 'ok' as 'ok' | 'conflict' | 'network' | 'malformed', toggleMode: 'ok' as 'ok' | 'error' | 'wrong-id' | 'forbidden',
    listError: false, accessError: false, previewCalls: 0, confirmCalls: 0, createBodies: [] as unknown[], toggles: [] as unknown[],
    multipart: '', authorization: '', upload: Buffer.alloc(0), protectedCalls: 0,
    gate: undefined as Promise<void> | undefined,
  }
}
type State = ReturnType<typeof state>

async function backend(page: Page, s: State, role = 'ADMIN_GT') {
  await prepareRealSession(page)
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { ...adminProfile, role } })
    if (path.endsWith('/expedients/search')) return route.fulfill({ json: [] })
    if (path.endsWith('/data-imports')) {
      s.protectedCalls++
      if (s.listError) return route.fulfill({ status: 503, json: { message: 'No se pudo consultar los lotes' } })
      return route.fulfill({ json: s.batches })
    }
    if (path.endsWith('/data-imports/preview')) {
      s.previewCalls++
      s.multipart = request.headers()['content-type'] || ''
      s.authorization = request.headers().authorization || ''
      s.upload = Buffer.from(request.postDataBuffer() ?? [])
      if (s.previewMode === 'network') return route.abort()
      if (s.previewMode === 'error') return route.fulfill({ status: 400, json: { message: 'Falta la columna obligatoria: nombres' } })
      s.batches = [structuredClone(pendingBatch)]
      return route.fulfill({ json: s.preview })
    }
    if (path.endsWith('/data-imports/21/confirm')) {
      expect(method).toBe('POST')
      s.confirmCalls++
      if (s.gate) await s.gate
      if (s.confirmMode === 'error') return route.fulfill({ status: 500, json: { message: 'No se pudo confirmar el lote' } })
      if (s.confirmMode === 'malformed') return route.fulfill({ json: { id: 99, status: 'COMPLETED' } })
      const saved = { ...pendingBatch, importedRecords: 1, status: 'COMPLETED' as const }
      s.batches = [saved]
      if (s.confirmMode === 'committed-network') return route.abort()
      return route.fulfill({ json: saved })
    }
    if (path.endsWith('/data-imports/21')) return route.fulfill({ json: s.batches[0] ?? pendingBatch })
    if (path.endsWith('/accesses')) {
      s.protectedCalls++
      if (method === 'POST') {
        const body = request.postDataJSON() as Omit<AdministrativeAccess, 'id'>
        s.createBodies.push(body)
        if (s.createMode === 'conflict') return route.fulfill({ status: 409, json: { message: 'Ya existe un User con ese email' } })
        if (s.createMode === 'network') return route.abort()
        if (s.createMode === 'malformed') return route.fulfill({ status: 201, json: { id: 90 } })
        const saved = { ...body, id: 90 }
        s.accesses.push(saved)
        return route.fulfill({ status: 201, json: saved })
      }
      if (s.accessError) return route.fulfill({ status: 503, json: { message: 'No se pudo consultar los accesos' } })
      return route.fulfill({ json: s.accesses })
    }
    if (path.endsWith('/accesses/8/active')) {
      expect(method).toBe('PATCH')
      const body = request.postDataJSON() as { active: boolean }
      s.toggles.push(body)
      if (s.toggleMode === 'forbidden') return route.fulfill({ status: 403, json: { message: 'El usuario no está activo' } })
      if (s.toggleMode === 'error') return route.fulfill({ status: 500, json: { message: 'No se pudo cambiar el acceso' } })
      if (s.toggleMode === 'wrong-id') return route.fulfill({ json: { ...other, id: 99, active: body.active } })
      const saved = { ...other, active: body.active }
      s.accesses = s.accesses.map((item) => item.id === 8 ? saved : item)
      return route.fulfill({ json: saved })
    }
    return route.fulfill({ json: [] })
  })
}
async function open(page: Page, s: State, access = false) {
  await backend(page, s)
  await page.goto(`/administracion${access ? '?seccion=accesos' : ''}`)
  await expect(page.getByRole('heading', { name: 'Administración', exact: true })).toBeVisible()
}
async function review(page: Page) {
  await page.getByLabel('Archivo histórico Excel').setInputFiles(file)
  await page.getByRole('button', { name: 'Previsualizar archivo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Previsualización de la carga' })).toBeVisible()
}

test('descarga la plantilla real, envía multipart y no importa durante la previsualización', async ({ page }, testInfo) => {
  const s = state()
  await open(page, s)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar plantilla', exact: true }).click()
  const path = testInfo.outputPath('plantilla.xlsx')
  await (await download).saveAs(path)
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(path)
  const sheet = book.getWorksheet('Expedientes')!
  expect((sheet.getRow(1).values as string[]).slice(1)).toEqual(serverImportColumns)
  expect(sheet.rowCount).toBe(1)
  await review(page)
  expect(s.multipart).toContain('multipart/form-data; boundary=')
  expect(s.authorization).toMatch(/^Bearer /)
  expect(s.upload.toString()).toContain('name="file"; filename="historico.xlsx"')
  expect(s.upload.includes(file.buffer)).toBe(true)
  expect(s.confirmCalls).toBe(0)
  await expect(page.getByRole('table')).toContainText('Observada · no se importa')
  await expect(page.getByText('Solo se importarán las filas válidas.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar revisión', exact: true }).click()
  expect(s.confirmCalls).toBe(0)
  await expect(page.getByRole('heading', { name: 'Previsualización de la carga' })).toHaveCount(0)
})

test('confirma solo las válidas una vez y recupera el lote al recargar', async ({ page }) => {
  const s = state()
  let release = () => {}
  s.gate = new Promise<void>((resolve) => { release = resolve })
  await open(page, s)
  await review(page)
  try {
    await page.getByRole('button', { name: 'Confirmar importación (1)' }).dblclick()
    await expect.poll(() => s.confirmCalls).toBe(1)
    await expect(page.getByLabel('Archivo histórico Excel')).toBeDisabled()
  } finally { release() }
  await expect(page.getByText('Carga confirmada: 1 importados, 1 observados no importados y 1 rechazados.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Confirmar importación/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Confirmado', { exact: true })).toBeVisible()
  await expect(page.getByText('Lote #21 · historico.xlsx')).toBeVisible()
  expect(s.confirmCalls).toBe(1)
})

test('no permite confirmar un archivo sin filas válidas', async ({ page }) => {
  const s = state()
  s.preview = { ...preview, validRecords: 0, observedRecords: 2, rows: preview.rows.map((row) => row.status === 'VALID' ? { ...row, status: 'OBSERVED' } : row) }
  await open(page, s)
  await review(page)
  await expect(page.getByRole('button', { name: 'Confirmar importación (0)' })).toBeDisabled()
  expect(s.confirmCalls).toBe(0)
})

test('recupera una confirmación completada cuando se perdió su respuesta', async ({ page }) => {
  const s = state(); s.confirmMode = 'committed-network'
  await open(page, s); await review(page)
  await page.getByRole('button', { name: 'Confirmar importación (1)' }).click()
  await expect(page.getByText(/Se comprobó que el lote ya está confirmado/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Confirmar importación/ })).toHaveCount(0)
  expect(s.confirmCalls).toBe(1)
})

test('un error al confirmar conserva la revisión y consulta sin repetir el POST', async ({ page }) => {
  const s = state(); s.confirmMode = 'error'
  await open(page, s); await review(page)
  await page.getByRole('button', { name: 'Confirmar importación (1)' }).click()
  await expect(page.getByText('No se pudo confirmar el lote', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Consultar resultado del lote' }).click()
  await expect(page.getByText(/El lote continúa pendiente/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Confirmar importación/ })).toHaveCount(0)
  expect(s.confirmCalls).toBe(1)
})

test('rechaza una respuesta inesperada de confirmación sin mostrar éxito', async ({ page }) => {
  const s = state(); s.confirmMode = 'malformed'
  await open(page, s); await review(page)
  await page.getByRole('button', { name: 'Confirmar importación (1)' }).click()
  await expect(page.getByText(/El servidor devolvió una respuesta incompleta/)).toBeVisible()
  await expect(page.getByText(/Carga confirmada:/)).toHaveCount(0)
  expect(s.confirmCalls).toBe(1)
})

test('valida archivo y muestra errores de servidor, red y previsualización inválida sin confirmar', async ({ page }) => {
  const s = state(); s.previewMode = 'error'
  await open(page, s)
  await page.getByLabel('Archivo histórico Excel').setInputFiles({ ...file, name: 'historico.csv' })
  await expect(page.getByRole('alert')).toContainText('.xlsx')
  expect(s.previewCalls).toBe(0)
  await page.getByLabel('Archivo histórico Excel').setInputFiles(file)
  await page.getByRole('button', { name: 'Previsualizar archivo', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Falta la columna')
  s.previewMode = 'network'
  await page.getByRole('button', { name: 'Previsualizar archivo', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo conectar')
  s.previewMode = 'ok'; s.preview = { ...preview, validRecords: 99 }
  await page.getByRole('button', { name: 'Previsualizar archivo', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('respuesta incompleta')
  await expect(page.getByRole('button', { name: /Confirmar importación/ })).toHaveCount(0)
  expect(s.confirmCalls).toBe(0)
})

test('historial vacío y error se muestran sin lotes ficticios y permiten reintentar', async ({ page }) => {
  const s = state(); s.listError = true
  await open(page, s)
  await expect(page.getByRole('alert')).toContainText('No se pudo consultar los lotes')
  s.listError = false
  await page.getByRole('button', { name: 'Reintentar lotes' }).click()
  await expect(page.getByText('No hay lotes registrados en el servidor.')).toBeVisible()
})

test('da de alta en servidor con correo institucional y conserva el acceso al recargar', async ({ page }) => {
  const s = state()
  await open(page, s, true)
  await expect(page.getByRole('button', { name: `Desactivar acceso de ${me.fullName}` })).toBeDisabled()
  await page.getByLabel('Nombre del administrativo').fill('Nueva Administrativa')
  await page.getByLabel('Correo institucional').fill('invalido@gmail.com')
  await page.getByRole('button', { name: 'Registrar acceso', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('@unsa.edu.pe')
  expect(s.createBodies).toHaveLength(0)
  await page.getByLabel('Correo institucional').fill('NUEVA@UNSA.EDU.PE')
  await page.getByRole('button', { name: 'Registrar acceso', exact: true }).click()
  await expect(page.getByText('Acceso administrativo registrado en el servidor.')).toBeVisible()
  expect(s.createBodies).toEqual([{ fullName: 'Nueva Administrativa', email: 'nueva@unsa.edu.pe', googleSubject: null, role: 'ADMIN_GT', active: true }])
  await page.reload()
  await page.getByLabel('Buscar acceso').fill('nueva@unsa.edu.pe')
  await expect(page.getByRole('heading', { name: 'Nueva Administrativa', exact: true })).toBeVisible()
})

test('confirma activación y desactivación con PATCH y recupera el estado persistido', async ({ page }) => {
  const s = state()
  await open(page, s, true)
  await page.getByRole('button', { name: `Desactivar acceso de ${other.fullName}` }).click()
  expect(s.toggles).toHaveLength(0)
  await page.getByRole('button', { name: 'Cancelar cambio' }).click()
  expect(s.toggles).toHaveLength(0)
  await page.getByRole('button', { name: `Desactivar acceso de ${other.fullName}` }).click()
  await page.getByRole('button', { name: 'Confirmar desactivación' }).click()
  await expect(page.getByText(`Acceso de ${other.fullName} desactivado en el servidor.`)).toBeVisible()
  await page.reload()
  await page.getByLabel('Buscar acceso').fill(other.email)
  await expect(page.getByText('Inactivo', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Activar acceso de ${other.fullName}` }).click()
  await page.getByRole('button', { name: 'Confirmar activación' }).click()
  await expect(page.getByText(`Acceso de ${other.fullName} activado en el servidor.`)).toBeVisible()
  expect(s.toggles).toEqual([{ active: false }, { active: true }])
})

test('la cuenta de la sesión actual no se puede desactivar', async ({ page }) => {
  const s = state()
  await open(page, s, true)
  await expect(page.getByText('Tu cuenta', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: `Desactivar acceso de ${me.fullName}` })).toBeDisabled()
  await expect(page.getByRole('button', { name: `Desactivar acceso de ${other.fullName}` })).toBeEnabled()
  expect(s.toggles).toHaveLength(0)
})

test('conflicto, red y respuesta inválida no anuncian altas ni pierden el formulario', async ({ page }) => {
  const s = state(); s.createMode = 'conflict'
  await open(page, s, true)
  await page.getByLabel('Nombre del administrativo').fill('Nueva')
  await page.getByLabel('Correo institucional').fill('nueva@unsa.edu.pe')
  for (const mode of ['conflict', 'network', 'malformed'] as const) {
    s.createMode = mode
    await expect(page.getByRole('button', { name: 'Registrar acceso', exact: true })).toBeEnabled()
    await page.getByRole('button', { name: 'Registrar acceso', exact: true }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page.getByLabel('Nombre del administrativo')).toHaveValue('Nueva')
    await expect(page.getByLabel('Correo institucional')).toHaveValue('nueva@unsa.edu.pe')
    await expect(page.getByText('Acceso administrativo registrado en el servidor.')).toHaveCount(0)
  }
  expect(s.createBodies).toHaveLength(3)
})

test('un PATCH fallido no cambia el estado local y un 403 invalida la sesión', async ({ page }) => {
  const s = state(); s.toggleMode = 'error'
  await open(page, s, true)
  await page.getByRole('button', { name: `Desactivar acceso de ${other.fullName}` }).click()
  await page.getByRole('button', { name: 'Confirmar desactivación' }).click()
  await expect(page.getByRole('alert').first()).toContainText('No se pudo cambiar el acceso')
  await expect(page.getByRole('button', { name: `Desactivar acceso de ${other.fullName}` })).toBeVisible()
  s.toggleMode = 'forbidden'
  await page.getByRole('button', { name: 'Confirmar desactivación' }).click()
  await expect(page.getByText('Acceso no autorizado', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('unsa.auth-token'))).toBeNull()
})

test('un usuario no autorizado no consulta Administración', async ({ page }) => {
  const s = state()
  await backend(page, s, 'DOCENTE')
  await page.goto('/administracion')
  await expect(page.getByText('Acceso no autorizado', { exact: true })).toBeVisible()
  expect(s.protectedCalls).toBe(0)
})

test('Administración real conserva su contenido en móvil y escritorio', async ({ page }, testInfo) => {
  const s = state()
  await open(page, s); await review(page)
  for (const section of ['carga', 'accesos']) {
    if (section === 'accesos') await page.getByRole('link', { name: 'Accesos administrativos', exact: true }).click()
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 1000 })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      if (width === 390) await page.screenshot({ path: testInfo.outputPath(`administracion-real-${section}.png`), fullPage: true })
    }
  }
})
