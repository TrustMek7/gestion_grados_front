import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { ExpedientDetail, ExpedientSummary } from '../src/features/expedientes/api/api-types'
import type {
  ResolutionRequest,
  ResolutionResponse,
} from '../src/features/resoluciones/api/resolution-types'

const summary: ExpedientSummary = {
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

const resolution: ResolutionResponse = {
  id: 10,
  expedientId: 1,
  number: 'RES-2026-010',
  resolutionDate: '2026-03-02',
  resolutionType: 'Asesor',
  fileUrl: 'https://example.test/res-010.pdf',
}

const emptyDetail: ExpedientDetail = {
  summary,
  resolutions: [],
  advisor: null,
  jury: [],
  draws: [],
  defense: null,
}

interface BackendState {
  summaries: ExpedientSummary[]
  resolutions: ResolutionResponse[]
  detail: ExpedientDetail
  nextId: number
  createMode: 'ok' | 'conflict' | 'malformed' | 'server' | 'network' | 'wrong-expedient' | 'invalid-id'
  updateMode: 'ok' | 'conflict' | 'server' | 'network' | 'wrong-id' | 'wrong-expedient'
  deleteMode: 'ok' | 'conflict' | 'network' | 'server' | 'unexpected'
  detailMode: 'ok' | 'malformed' | 'network' | 'wrong-expedient' | 'slow'
  createBodies: ResolutionRequest[]
  updateBodies: ResolutionRequest[]
  deleteCalls: number
  detailCalls: number
  academicCalls: number
}

function createState(overrides: Partial<BackendState> = {}): BackendState {
  return {
    summaries: [summary],
    resolutions: [structuredClone(resolution)],
    detail: structuredClone(emptyDetail),
    nextId: 20,
    createMode: 'ok',
    updateMode: 'ok',
    deleteMode: 'ok',
    detailMode: 'ok',
    createBodies: [],
    updateBodies: [],
    deleteCalls: 0,
    detailCalls: 0,
    academicCalls: 0,
    ...overrides,
  }
}

async function installBackend(page: Page, state: BackendState, role = 'ADMIN_GT') {
  await page.addInitScript((userRole) => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-s9-10-crud')
    sessionStorage.setItem('unsa.mock-session', JSON.stringify({
      expiresAt: Date.now() + 3_600_000,
      user: { name: 'Admin S9', email: 'admin@unsa.edu.pe', role: userRole },
    }))
  }, role)
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: state.summaries })
      return
    }
    if (path === '/api/v1/expedients/1/detail') {
      state.detailCalls += 1
      if (state.detailMode === 'network') {
        await route.abort('failed')
        return
      }
      if (state.detailMode === 'slow') await new Promise((resolve) => setTimeout(resolve, 250))
      if (state.detailMode === 'malformed') {
        await route.fulfill({ json: { summary: state.detail.summary, resolutions: [], jury: [] } })
        return
      }
      if (state.detailMode === 'wrong-expedient') {
        await route.fulfill({ json: { ...state.detail, summary: { ...state.detail.summary, id: 99 } } })
        return
      }
      await route.fulfill({ json: state.detail })
      return
    }
    if (path === '/api/v1/resolutions' && request.method() === 'GET') {
      await route.fulfill({ json: state.resolutions })
      return
    }
    if (path === '/api/v1/resolutions' && request.method() === 'POST') {
      const body = request.postDataJSON() as ResolutionRequest
      state.createBodies.push(body)
      if (state.createMode === 'conflict') {
        await route.fulfill({
          status: 409,
          json: {
            status: 409,
            error: 'Conflict',
            message: 'Ya existe una Resolution con ese número para el expediente',
            validationErrors: {},
          },
        })
        return
      }
      if (state.createMode === 'network') {
        await route.abort('failed')
        return
      }
      if (state.createMode === 'server') {
        await route.fulfill({ status: 500, json: { status: 500, error: 'Error', message: 'Fallo de alta', validationErrors: {} } })
        return
      }
      if (state.createMode === 'malformed') {
        await route.fulfill({ status: 201, body: '' })
        return
      }
      const created: ResolutionResponse = { ...body, id: state.nextId++ }
      if (state.createMode === 'wrong-expedient') {
        await route.fulfill({ status: 201, json: { ...created, expedientId: 99 } })
        return
      }
      if (state.createMode === 'invalid-id') {
        await route.fulfill({ status: 201, json: { ...created, id: 0 } })
        return
      }
      state.resolutions.push(created)
      await route.fulfill({ status: 201, json: created })
      return
    }
    const resolutionPath = /^\/api\/v1\/resolutions\/(\d+)$/.exec(path)
    if (resolutionPath) {
      const id = Number(resolutionPath[1])
      if (request.method() === 'PUT') {
        const body = request.postDataJSON() as ResolutionRequest
        state.updateBodies.push(body)
        if (state.updateMode === 'conflict') {
          await route.fulfill({
            status: 409,
            json: {
              status: 409,
              error: 'Conflict',
              message: 'Ya existe una Resolution con ese número para el expediente',
              validationErrors: {},
            },
          })
          return
        }
        if (state.updateMode === 'network') {
          await route.abort('failed')
          return
        }
        if (state.updateMode === 'server') {
          await route.fulfill({ status: 500, json: { status: 500, error: 'Error', message: 'Fallo de edición', validationErrors: {} } })
          return
        }
        const updated: ResolutionResponse = { ...body, id }
        if (state.updateMode === 'wrong-id') {
          await route.fulfill({ json: { ...updated, id: id + 1 } })
          return
        }
        if (state.updateMode === 'wrong-expedient') {
          await route.fulfill({ json: { ...updated, expedientId: body.expedientId + 1 } })
          return
        }
        state.resolutions = state.resolutions.map((item) => item.id === id ? updated : item)
        await route.fulfill({ json: updated })
        return
      }
      if (request.method() === 'DELETE') {
        state.deleteCalls += 1
        if (state.deleteMode === 'network') {
          await route.abort('failed')
          return
        }
        if (state.deleteMode === 'conflict') {
          await route.fulfill({
            status: 409,
            json: {
              status: 409,
              error: 'Conflict',
              message: 'El recurso entra en conflicto con datos existentes',
              validationErrors: {},
            },
          })
          return
        }
        if (state.deleteMode === 'server') {
          await route.fulfill({
            status: 500,
            json: {
              status: 500,
              error: 'Error',
              message: 'No se pudo eliminar',
              validationErrors: {},
            },
          })
          return
        }
        if (state.deleteMode === 'unexpected') {
          await route.fulfill({ status: 200, body: '' })
          return
        }
        state.resolutions = state.resolutions.filter((item) => item.id !== id)
        await route.fulfill({ status: 204, body: '' })
        return
      }
    }
    if (path === '/api/v1/expedients/1/academic' && request.method() === 'PUT') {
      state.academicCalls += 1
      await route.fulfill({ json: state.detail })
      return
    }
    await route.fulfill({
      status: 404,
      json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} },
    })
  })
}

async function openResolutions(page: Page, state: BackendState, role = 'ADMIN_GT') {
  await installBackend(page, state, role)
  await page.goto('/resoluciones')
  await expect(page.getByRole('heading', { name: 'Resoluciones', exact: true })).toBeVisible()
  if (role === 'ADMIN_GT') {
    await expect(page.getByRole('button', { name: 'Nueva resolución', exact: true })).toBeVisible()
  }
}

async function openCreateForm(page: Page) {
  await page.getByRole('button', { name: 'Nueva resolución', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Registrar resolución', exact: true })).toBeVisible()
}

async function fillCreateForm(page: Page, values: {
  number: string
  date?: string
  type?: string
  fileUrl?: string
}) {
  const expedient = page.getByLabel('Expediente', { exact: true })
  await expect(expedient.locator('option')).toHaveCount(2)
  await expedient.selectOption('1')
  await page.getByRole('textbox', { name: 'Número de resolución' }).fill(values.number)
  if (values.date) await page.getByLabel('Fecha de resolución (opcional)', { exact: true }).fill(values.date)
  if (values.type) await page.getByLabel('Tipo de resolución', { exact: true }).fill(values.type)
  if (values.fileUrl) await page.getByLabel('URL del documento', { exact: true }).fill(values.fileUrl)
}

async function openDeleteDialog(page: Page, number = resolution.number) {
  await page.getByRole('button', { name: `Eliminar resolución ${number}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Eliminar resolución', exact: true })
  await expect(dialog).toBeVisible()
  return dialog
}

test('crea una resolución con expediente del servidor y tipo libre', async ({ page }) => {
  const state = createState({ resolutions: [] })
  await openResolutions(page, state)
  await openCreateForm(page)

  await expect(page.getByLabel('URL del documento', { exact: true })).toBeVisible()
  await expect(page.locator('datalist option[value="Asesor"]')).toHaveCount(1)
  await fillCreateForm(page, {
    number: 'RES-2026-020',
    date: '2026-10-02',
    type: 'Acuerdo especial',
    fileUrl: 'https://example.test/acuerdo.pdf',
  })
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()

  await expect(page.getByText('Resolución RES-2026-020 registrada correctamente.')).toBeVisible()
  expect(state.createBodies).toEqual([{
    expedientId: 1,
    number: 'RES-2026-020',
    resolutionDate: '2026-10-02',
    resolutionType: 'Acuerdo especial',
    fileUrl: 'https://example.test/acuerdo.pdf',
  }])
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('Acuerdo especial')
  expect(state.academicCalls).toBe(0)
})

test('edita sin cambiar expediente y conserva el fileUrl existente', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)
  await expect(page.getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Editar resolución RES-2026-010', exact: true }).click()

  const expedient = page.getByLabel('Expediente', { exact: true })
  await expect(expedient).toBeDisabled()
  await expect(expedient).toHaveValue('EXP-2026-001')
  await expect(page.getByLabel('URL del documento', { exact: true })).toHaveValue('https://example.test/res-010.pdf')
  await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-2026-010-B')
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()

  await expect(page.getByText('Resolución RES-2026-010-B actualizada correctamente.')).toBeVisible()
  expect(state.updateBodies).toEqual([{
    expedientId: 1,
    number: 'RES-2026-010-B',
    resolutionDate: '2026-03-02',
    resolutionType: 'Asesor',
    fileUrl: 'https://example.test/res-010.pdf',
  }])
  await expect(page.locator('tbody tr')).toContainText('RES-2026-010-B')
  await expect(page.getByText('RES-2026-010', { exact: true })).toHaveCount(0)
  expect(state.academicCalls).toBe(0)
})

test('solo ofrece expedientes del servidor en el selector de alta', async ({ page }) => {
  const state = createState({ summaries: [], resolutions: [] })
  await openResolutions(page, state)
  await openCreateForm(page)

  const select = page.getByLabel('Expediente', { exact: true })
  await expect(select.locator('option')).toHaveCount(1)
  await expect(select.locator('option', { hasText: /DEMO-/ })).toHaveCount(0)
  await expect(page.getByText('No hay expedientes del servidor disponibles para registrar resoluciones.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar resolución', exact: true })).toBeDisabled()
})

test('usuario autenticado sin permiso no ve controles para administrar resoluciones', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state, 'DOCENTE')

  await expect(page.getByRole('button', { name: 'Nueva resolución', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Editar resolución RES-2026-010', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Eliminar resolución RES-2026-010', exact: true })).toHaveCount(0)
  await expect(page.locator('thead')).not.toContainText('Acciones')
})

test('muestra conflictos y respuestas inesperadas al crear sin agregar filas', async ({ page }) => {
  const state = createState({ resolutions: [], createMode: 'conflict' })
  await openResolutions(page, state)
  await openCreateForm(page)
  await fillCreateForm(page, { number: 'RES-2026-020' })
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()

  await expect(page.getByRole('alert')).toContainText('Ya existe una resolución con ese número')
  await expect(page.getByRole('heading', { name: 'Registrar resolución', exact: true })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(0)

  state.createMode = 'malformed'
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('respuesta inesperada')
  await expect(page.locator('tbody tr')).toHaveCount(0)
  expect(state.createBodies).toHaveLength(2)
  expect(state.academicCalls).toBe(0)
})

test('descarta respuestas de alta con expediente discordante o ID inválido', async ({ page }) => {
  const state = createState({ resolutions: [] })
  await openResolutions(page, state)
  await openCreateForm(page)
  await fillCreateForm(page, {
    number: 'RES-2026-021',
    date: '2026-10-03',
    type: 'Acuerdo especial',
    fileUrl: 'https://example.test/acuerdo.pdf',
  })

  for (const mode of ['wrong-expedient', 'invalid-id'] as const) {
    state.createMode = mode
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('no corresponde a la operación')
    await expect(page.getByText(/registrada correctamente/)).toHaveCount(0)
    await expect(page.locator('tbody tr')).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Número de resolución' })).toHaveValue('RES-2026-021')
  }

  expect(state.createBodies).toHaveLength(2)
  expect(state.academicCalls).toBe(0)
})

test('descarta respuestas de edición con ID o expediente discordante', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)
  await page.getByRole('button', { name: 'Editar resolución RES-2026-010', exact: true }).click()

  for (const [mode, suffix] of [['wrong-id', 'A'], ['wrong-expedient', 'B']] as const) {
    state.updateMode = mode
    const attemptedNumber = `RES-2026-010-${suffix}`
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill(attemptedNumber)
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('no corresponde a la operación')
    await expect(page.getByText(/actualizada correctamente/)).toHaveCount(0)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr')).toContainText('RES-2026-010')
    await expect(page.locator('tbody tr')).not.toContainText(attemptedNumber)
    await expect(page.getByRole('textbox', { name: 'Número de resolución' })).toHaveValue(attemptedNumber)
  }

  expect(state.updateBodies).toHaveLength(2)
  expect(state.updateBodies.every((body) => body.expedientId === resolution.expedientId)).toBe(true)
  expect(state.academicCalls).toBe(0)
})

test('conserva los campos y la lista ante errores de alta 500 y red', async ({ page }) => {
  const state = createState({ resolutions: [] })
  await openResolutions(page, state)
  await openCreateForm(page)
  await fillCreateForm(page, {
    number: 'RES-2026-022',
    date: '2026-10-04',
    type: 'Acuerdo especial',
    fileUrl: 'https://example.test/acuerdo.pdf',
  })

  for (const [mode, expectedError] of [
    ['server', 'El servidor no pudo guardar la resolución'],
    ['network', 'No se pudo conectar con el servidor'],
  ] as const) {
    state.createMode = mode
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText(expectedError)
    await expect(page.getByRole('textbox', { name: 'Número de resolución' })).toHaveValue('RES-2026-022')
    await expect(page.getByLabel('Fecha de resolución (opcional)', { exact: true })).toHaveValue('2026-10-04')
    await expect(page.getByLabel('Tipo de resolución', { exact: true })).toHaveValue('Acuerdo especial')
    await expect(page.getByLabel('URL del documento', { exact: true })).toHaveValue('https://example.test/acuerdo.pdf')
    await expect(page.locator('tbody tr')).toHaveCount(0)
    await expect(page.getByText(/registrada correctamente/)).toHaveCount(0)
  }

  expect(state.createBodies).toHaveLength(2)
  expect(state.academicCalls).toBe(0)
})

test('conserva los campos y la lista ante errores de edición 500 y red', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)
  await page.getByRole('button', { name: 'Editar resolución RES-2026-010', exact: true }).click()

  for (const [mode, expectedError] of [
    ['server', 'El servidor no pudo guardar la resolución'],
    ['network', 'No se pudo conectar con el servidor'],
  ] as const) {
    state.updateMode = mode
    const attemptedNumber = mode === 'server' ? 'RES-2026-010-C' : 'RES-2026-010-D'
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill(attemptedNumber)
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText(expectedError)
    await expect(page.getByRole('textbox', { name: 'Número de resolución' })).toHaveValue(attemptedNumber)
    await expect(page.getByLabel('Fecha de resolución (opcional)', { exact: true })).toHaveValue('2026-03-02')
    await expect(page.getByLabel('Tipo de resolución', { exact: true })).toHaveValue('Asesor')
    await expect(page.getByLabel('URL del documento', { exact: true })).toHaveValue('https://example.test/res-010.pdf')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr')).toContainText('RES-2026-010')
    await expect(page.locator('tbody tr')).not.toContainText(attemptedNumber)
    await expect(page.getByText(/actualizada correctamente/)).toHaveCount(0)
  }

  expect(state.updateBodies).toHaveLength(2)
  expect(state.academicCalls).toBe(0)
})

test('al corregir un campo limpia su error y conserva los errores de otros campos', async ({ page }) => {
  const state = createState({ resolutions: [] })
  await openResolutions(page, state)
  await openCreateForm(page)
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()

  await expect(page.getByText('Ingresa el número de resolución.')).toBeVisible()
  await expect(page.getByText('Selecciona un expediente del servidor.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-2026-023')
  await expect(page.getByText('Ingresa el número de resolución.')).toHaveCount(0)
  await expect(page.getByText('Selecciona un expediente del servidor.')).toBeVisible()
  await page.getByLabel('Expediente', { exact: true }).selectOption('1')
  await expect(page.getByText('Selecciona un expediente del servidor.')).toHaveCount(0)
  expect(state.createBodies).toHaveLength(0)
})

test('elimina con confirmación y quita la fila solo después del 204', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)
  const dialog = await openDeleteDialog(page)

  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()

  await expect(page.getByText('Resolución RES-2026-010 eliminada correctamente.')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('tbody tr')).toHaveCount(0)
  await expect(page.locator('#main-content')).toBeFocused()
  expect(state.deleteCalls).toBe(1)
  expect(state.detailCalls).toBeGreaterThanOrEqual(1)
  expect(state.academicCalls).toBe(0)
})

test('el diálogo atrapa Tab, restaura foco y no cierra con Escape mientras elimina', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)
  const opener = page.getByRole('button', { name: 'Eliminar resolución RES-2026-010', exact: true })

  let dialog = await openDeleteDialog(page)
  const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true })
  const confirm = dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true })
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()

  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()

  state.detailMode = 'slow'
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Eliminando…', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Eliminando…', exact: true })).toBeDisabled()
  await expect(page.getByText('Resolución RES-2026-010 eliminada correctamente.')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('#main-content')).toBeFocused()
})

test('bloquea la eliminación si la resolución está vinculada a asesor, jurado o sorteo', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)

  state.detail = {
    ...structuredClone(emptyDetail),
    advisor: {
      id: 5,
      teacherId: 1,
      teacherName: 'Docente Uno',
      resolutionId: resolution.id,
      resolutionNumber: resolution.number,
      assignedAt: '2026-03-02',
    },
  }
  let dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('un asesor')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()

  state.detail = {
    ...structuredClone(emptyDetail),
    jury: [{
      id: 6,
      teacherId: 2,
      teacherName: 'Docente Dos',
      role: 'PRESIDENTE',
      resolutionId: resolution.id,
      resolutionNumber: resolution.number,
    }],
  }
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('el jurado')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()

  state.detail = {
    ...structuredClone(emptyDetail),
    draws: [{
      id: 7,
      date: '2026-04-01',
      resolutionId: resolution.id,
      resolutionNumber: resolution.number,
      teachers: [{ teacherId: 2, teacherName: 'Docente Dos' }],
    }],
  }
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('un sorteo')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  expect(state.deleteCalls).toBe(0)
  expect(state.academicCalls).toBe(0)
})

test('mantiene la fila ante conflicto, respuesta inesperada, red caída o error del servidor al eliminar', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)

  state.deleteMode = 'conflict'
  let dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('El servidor rechazó la eliminación por un conflicto: El recurso entra en conflicto con datos existentes')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()

  state.deleteMode = 'network'
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('No se pudo conectar con el servidor')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()

  state.deleteMode = 'unexpected'
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('no confirmó la operación')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()

  state.deleteMode = 'server'
  dialog = await openDeleteDialog(page)
  await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('no confirmó la eliminación')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  expect(state.deleteCalls).toBe(4)
  expect(state.academicCalls).toBe(0)
})

test('no ejecuta DELETE si no puede verificar estructura, expediente o red del detalle', async ({ page }) => {
  const state = createState()
  await openResolutions(page, state)

  for (const detailMode of ['malformed', 'wrong-expedient', 'network'] as const) {
    state.detailMode = detailMode
    const dialog = await openDeleteDialog(page)
    await dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
    await expect(dialog.getByRole('alert')).toContainText(/No se puede verificar|No se pudo verificar/)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: 'Confirmar eliminación', exact: true })).toBeEnabled()
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  }

  expect(state.deleteCalls).toBe(0)
  expect(state.detailCalls).toBe(3)
  expect(state.academicCalls).toBe(0)
})
