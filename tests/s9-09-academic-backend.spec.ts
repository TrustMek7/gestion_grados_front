import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { adminProfile, prepareRealSession } from './real-session'
import type { AcademicRequest } from '../src/features/expedientes/api/academic-types'
import type { ResolutionRequest, ResolutionResponse } from '../src/features/resoluciones/api/resolution-types'
import type {
  CatalogTeacher,
  ExpedientDetail,
  ExpedientSummary,
} from '../src/features/expedientes/api/api-types'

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

const teachers: CatalogTeacher[] = [
  { id: 1, fullName: 'Docente Uno', email: 'uno@unsa.edu.pe', documentNumber: '10000001' },
  { id: 2, fullName: 'Docente Dos', email: 'dos@unsa.edu.pe', documentNumber: '10000002' },
  { id: 3, fullName: 'Docente Tres', email: 'tres@unsa.edu.pe', documentNumber: '10000003' },
  { id: 4, fullName: 'Docente Cuatro', email: 'cuatro@unsa.edu.pe', documentNumber: '10000004' },
]

const initialDetail: ExpedientDetail = {
  summary,
  resolutions: [
    { id: 10, number: 'RES-001', date: '2026-03-01', type: 'Asesor', fileUrl: 'https://docs.test/res-001.pdf' },
    { id: 11, number: 'RES-002', date: null, type: 'Jurado', fileUrl: 'https://docs.test/res-002.pdf' },
  ],
  advisor: {
    id: 5,
    teacherId: 1,
    teacherName: 'Docente Uno',
    resolutionId: 10,
    resolutionNumber: 'RES-001',
    assignedAt: '2026-03-02',
  },
  jury: [
    { id: 6, teacherId: 2, teacherName: 'Docente Dos', role: 'PRESIDENTE', resolutionId: 11, resolutionNumber: 'RES-002' },
    { id: 7, teacherId: 3, teacherName: 'Docente Tres', role: 'SECRETARIO', resolutionId: null, resolutionNumber: null },
  ],
  draws: [{
    id: 8,
    date: '2026-04-01',
    resolutionId: 11,
    resolutionNumber: 'RES-002',
    teachers: [{ teacherId: 2, teacherName: 'Docente Dos' }],
  }],
  defense: { id: 9, date: '2026-09-20', result: 'Aprobado' },
}

interface BackendState {
  detail: ExpedientDetail
  academicCalls: AcademicRequest[]
  detailRequests: number
  failDetail: boolean
  saveFailure: 'http' | 'network' | null
  nextResolutionId: number
  saveGate?: Promise<void>
  version: number
  ifMatch: (string | undefined)[]
  /** Simula que otra sesión guardó entre el GET de la base y el PUT. */
  concurrentChange?: boolean
}

test('intercambia cargos recreando las asignaciones y conserva IDs al guardar otra vez', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  const roles = page.getByLabel('Cargo *', { exact: true })
  await roles.nth(0).selectOption('SECRETARIO')
  await roles.nth(1).selectOption('PRESIDENTE')
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Jurado guardado correctamente.')
  expect(state.academicCalls[0]!.jury!.map((member) => member.id)).toEqual([null, null])
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect.poll(() => state.academicCalls.length).toBe(2)
  expect(state.academicCalls[1]!.jury!.map((member) => member.id)).toEqual(state.detail.jury.map((member) => member.id))
})

test('conserva cambios ajenos recientes y rechaza el borrador de una sección modificada', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  state.detail.resolutions.push({ id: 12, number: 'RES-NUEVA', date: null, type: 'Otro', fileUrl: 'https://docs.test/nueva.pdf' })
  state.detail.jury[0]!.teacherId = 4
  state.detail.jury[0]!.teacherName = 'Docente Cuatro'
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('3')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Asesor guardado correctamente.')
  expect(state.academicCalls[0]!.resolutions.map((resolution) => resolution.id)).toEqual([10, 11, 12])
  expect(state.academicCalls[0]!.jury![0]!.teacherId).toBe(4)
  expect(state.detail.resolutions[2]!.fileUrl).toBe('https://docs.test/nueva.pdf')
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Esta sección cambió en el servidor')
  expect(state.academicCalls).toHaveLength(1)
  await expect(page.getByLabel('Docente *', { exact: true }).nth(1)).toHaveValue('2')
})

test('envía el ETag del detalle como If-Match en el reemplazo académico', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('3')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Asesor guardado correctamente.')
  expect(state.ifMatch).toEqual(['"v1"'])
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect.poll(() => state.ifMatch.length).toBe(2)
  expect(state.ifMatch[1]).toBe('"v2"')
})

test('412 por un cambio concurrente conserva el borrador y no muestra éxito', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  state.concurrentChange = true
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('3')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Esta sección cambió en el servidor')
  await expect(page.getByText('Asesor guardado correctamente.')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('3')
  expect(state.detail.advisor!.teacherId).toBe(1)
})

test('bloquea guardados paralelos y limpia el formulario al quitar asesor', async ({ page }) => {
  const state = createState()
  let release = () => {}
  state.saveGate = new Promise<void>((resolve) => { release = resolve })
  await openAssignments(page, state, 'ADMIN_GT')
  try {
    await page.getByRole('button', { name: 'Quitar asesor', exact: true }).click()
    await page.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
    await expect.poll(() => state.academicCalls.length).toBe(1)
    await expect(page.getByRole('button', { name: 'Guardando…', exact: true })).toHaveCount(2)
    for (const button of await page.getByRole('button', { name: 'Guardando…', exact: true }).all()) await expect(button).toBeDisabled()
    await expect(page.getByLabel('Docente *', { exact: true }).first()).toBeDisabled()
  } finally { release() }
  await expect(page.getByRole('status')).toContainText('Asesor eliminado correctamente.')
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Guardar asesor', exact: true })).toBeDisabled()
  expect(state.detail.advisor).toBeNull()
})

test('permite deshacer quitar sorteo y eliminar explícitamente un sorteo heredado sin fecha', async ({ page }) => {
  const state = createState()
  state.detail.draws[0]!.date = null
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByRole('button', { name: 'Quitar sorteo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Conservar sorteo', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Conservar sorteo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Quitar sorteo', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  expect(state.academicCalls[0]!.draws).toEqual([])
  expect(state.academicCalls[0]!.defense).toEqual({ date: '2026-09-20', result: 'Aprobado' })
})

test('no envía fechas de sorteo fuera del rango permitido', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByLabel('Fecha del sorteo 1').fill('2026-01-01')
  await expect(page.getByRole('alert')).toContainText('entre el inicio del expediente y hoy')
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeDisabled()
  expect(state.academicCalls).toHaveLength(0)
})

function createState(): BackendState {
  return { detail: structuredClone(initialDetail), academicCalls: [], detailRequests: 0, failDetail: false, saveFailure: null, nextResolutionId: 12, version: 1, ifMatch: [] }
}

function resolutionFor(body: AcademicRequest, clientId: string | null) {
  const item = clientId ? body.resolutions.find((resolution) => resolution.clientId === clientId) : undefined
  return { id: item?.id ?? null, number: item?.number ?? null }
}

function detailFromRequest(base: ExpedientDetail, body: AcademicRequest): ExpedientDetail {
  const teacherName = (id: number) => teachers.find((teacher) => teacher.id === id)?.fullName ?? `Docente ${id}`
  const resolutions = body.resolutions.map((resolution) => ({
    id: resolution.id ?? 0,
    number: resolution.number,
    date: resolution.date,
    type: resolution.type,
    fileUrl: base.resolutions.find((existing) => existing.id === resolution.id)?.fileUrl ?? null,
  }))
  const advisorResolution = resolutionFor(body, body.advisor?.resolutionClientId ?? null)
  const advisor = body.advisor ? {
    id: body.advisor.id ?? 0,
    teacherId: body.advisor.teacherId,
    teacherName: teacherName(body.advisor.teacherId),
    resolutionId: advisorResolution.id,
    resolutionNumber: advisorResolution.number,
    assignedAt: body.advisor.assignedAt,
  } : null
  const jury = body.jury ? body.jury.map((member) => {
    const resolution = resolutionFor(body, member.resolutionClientId)
    return {
      id: member.id ?? 0,
      teacherId: member.teacherId,
      teacherName: teacherName(member.teacherId),
      role: member.role,
      resolutionId: resolution.id,
      resolutionNumber: resolution.number,
    }
  }) : []
  const draws = body.draws.map((draw) => {
    const resolution = resolutionFor(body, draw.resolutionClientId)
    return {
      id: draw.id ?? 0,
      date: draw.date,
      resolutionId: resolution.id,
      resolutionNumber: resolution.number,
      teachers: draw.teacherIds.map((id) => ({ teacherId: id, teacherName: teacherName(id) })),
    }
  })
  const defense = body.defense
    ? { id: base.defense?.id ?? 0, date: body.defense.date, result: body.defense.result }
    : null
  return { ...base, resolutions, advisor, jury, draws, defense }
}

async function installBackend(
  page: Page,
  state: BackendState,
  role: string | null
) {
  await prepareRealSession(page)

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: { ...adminProfile, role } })
      return
    }
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: [summary] })
      return
    }
    if (path === '/api/v1/expedients/1/detail') {
      state.detailRequests += 1
      if (state.failDetail) {
        await route.fulfill({
          status: 503,
          json: { status: 503, error: 'Unavailable', message: 'No se pudo cargar el detalle', validationErrors: {} },
        })
        return
      }
      await route.fulfill({ json: state.detail, headers: { ETag: `"v${state.version}"`, "Access-Control-Expose-Headers": "ETag" } })
      return
    }
    if (path === '/api/v1/catalogs/teachers') {
      await route.fulfill({ json: teachers })
      return
    }
    if (path === '/api/v1/resolutions' && request.method() === 'POST') {
      const body = request.postDataJSON() as ResolutionRequest
      const response: ResolutionResponse = { id: state.nextResolutionId++, ...body }
      state.detail.resolutions.push({
        id: response.id,
        number: response.number,
        date: response.resolutionDate,
        type: response.resolutionType,
        fileUrl: response.fileUrl,
      })
      await route.fulfill({ json: response })
      return
    }
    if (path === '/api/v1/expedients/1/academic' && request.method() === 'PUT') {
      const body = request.postDataJSON() as AcademicRequest
      state.academicCalls.push(body)
      const ifMatch = request.headers()['if-match']
      state.ifMatch.push(ifMatch)
      if (state.concurrentChange) state.version += 1
      if (ifMatch && ifMatch !== `"v${state.version}"`) {
        await route.fulfill({ status: 412, json: { status: 412, error: 'Precondition Failed', message: 'El expediente cambió en el servidor desde la última consulta.', validationErrors: {} } })
        return
      }
      if (state.saveGate) await state.saveGate
      if (state.saveFailure === 'network') {
        await route.abort()
        return
      }
      if (state.saveFailure === 'http') {
        await route.fulfill({ status: 500, json: { status: 500, error: 'Internal Server Error', message: 'Fallo simulado', validationErrors: {} } })
        return
      }
      state.detail = detailFromRequest(state.detail, body)
      state.version += 1
      await route.fulfill({ json: state.detail })
      return
    }
    await route.fulfill({
      status: 404,
      json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} },
    })
  })
}

async function openExpedient(page: Page, state: BackendState, role: string | null) {
  await installBackend(page, state, role)
  await page.goto('/expedientes')
  await page.getByRole('link', { name: summary.number, exact: true }).click()
  await expect(page.getByRole('heading', { name: summary.number, exact: true })).toBeVisible()
}

async function openAssignments(page: Page, state: BackendState, role: string | null) {
  await openExpedient(page, state, role)
  await page.getByRole('link', { name: 'Asesor y jurado', exact: true }).click()
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toBeVisible()
}

test('guarda el asesor y preserva jurado, sorteos, defensa y resoluciones', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  const teacherSelects = page.getByLabel('Docente *', { exact: true })
  await expect(teacherSelects).toHaveCount(3)
  await expect(teacherSelects.first()).toHaveValue('1')
  await expect(teacherSelects.nth(1)).toHaveValue('2')

  await teacherSelects.first().selectOption('4')
  await page.getByLabel('Resolución de designación (opcional)', { exact: true }).selectOption('resolution-11')
  await page.getByLabel('Fecha de asignación (opcional)', { exact: true }).fill('2026-03-15')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()

  await expect(page.getByRole('status')).toContainText('Asesor guardado correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const body = state.academicCalls[0]!
  expect(body.advisor).toEqual({
    id: 5,
    teacherId: 4,
    resolutionClientId: 'resolution-11',
    assignedAt: '2026-03-15',
  })
  expect(body.resolutions).toHaveLength(2)
  expect(body.jury).not.toBeNull()
  expect(body.jury?.map((member) => member.role)).toEqual(['PRESIDENTE', 'SECRETARIO'])
  expect(body.draws).toHaveLength(1)
  expect(body.draws[0]?.teacherIds).toEqual([2])
  expect(body.defense).toEqual({ date: '2026-09-20', result: 'Aprobado' })
})

test('crea resolución y la vincula al asesor en un único PUT académico', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByLabel('Resolución de designación (opcional)').selectOption('new-resolution')
  await page.getByLabel('Número de resolución nueva').fill('RES-ATOMIC-001')
  await page.getByLabel('Fecha de resolución nueva (opcional)').fill('2026-03-20')
  await page.getByLabel('Tipo de resolución nueva (opcional)').fill('Designación')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Asesor guardado correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const payload = state.academicCalls[0]!
  expect(payload.resolutions.at(-1)).toEqual({ id: null, clientId: 'new-advisor-resolution', number: 'RES-ATOMIC-001', date: '2026-03-20', type: 'Designación' })
  expect(payload.advisor?.resolutionClientId).toBe('new-advisor-resolution')
  expect(state.nextResolutionId).toBe(12)
})

test('valida docente y cargo unicos y guarda los cargos en mayusculas', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByRole('button', { name: 'Agregar integrante', exact: true }).click()
  const teacherSelects = page.getByLabel('Docente *', { exact: true })
  await expect(teacherSelects).toHaveCount(4)
  await teacherSelects.nth(3).selectOption('2')

  await expect(page.getByRole('alert')).toContainText('mismo docente')
  expect(state.academicCalls).toHaveLength(0)
  await teacherSelects.nth(3).selectOption('4')
  await page.getByLabel('Cargo *', { exact: true }).nth(2).selectOption('PRESIDENTE')
  await expect(page.getByRole('alert')).toContainText('mismo cargo')
  expect(state.academicCalls).toHaveLength(0)

  await page.getByLabel('Cargo *', { exact: true }).nth(2).selectOption('VOCAL')
  await page.getByLabel('Resolución de designación del integrante 1 (opcional)', { exact: true }).selectOption('resolution-10')
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Jurado guardado correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const body = state.academicCalls[0]!
  expect(body.jury).toHaveLength(3)
  expect(body.jury?.map((member) => member.role)).toEqual(['PRESIDENTE', 'SECRETARIO', 'VOCAL'])
  expect(body.jury?.[2]?.teacherId).toBe(4)
  expect(body.jury?.[0]?.resolutionClientId).toBe('resolution-10')
  expect(body.advisor).toEqual({
    id: 5,
    teacherId: 1,
    resolutionClientId: 'resolution-10',
    assignedAt: '2026-03-02',
  })
  expect(body.draws).toHaveLength(1)
})

test('sin ADMIN_GT no se abre la asignacion academica', async ({ page }) => {
  const state = createState()
  await installBackend(page, state, null)
  await page.goto(`/expedientes/${summary.number}?seccion=asignaciones`)
  await expect(page.getByText('Acceso no autorizado', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar asesor', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Agregar integrante', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar jurado', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Editar datos básicos', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true })).toHaveCount(0)
  expect(state.academicCalls).toHaveLength(0)
})

test('resoluciones, sorteos y sustentación muestran datos del backend', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  const nav = page.getByRole('navigation', { name: 'Secciones del expediente' })
  await nav.getByRole('link', { name: 'Resoluciones', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resoluciones del expediente' })).toBeVisible()
  await expect(page.getByText('RES-001', { exact: true })).toBeVisible()
  await nav.getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resultados de sorteos externos' })).toBeVisible()
  await expect(page.getByLabel('Fecha del sorteo 1')).toHaveValue('2026-04-01')
  await nav.getByRole('link', { name: 'Sustentación', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sustentación', exact: true })).toBeVisible()
  await expect(page.getByLabel('Fecha de sustentación')).toHaveValue('2026-09-20')
})

test('guarda sustentación con payload completo y recarga el detalle del servidor', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sustentación', exact: true }).click()
  await page.getByLabel('Fecha de sustentación').fill('2026-10-01')
  await page.getByLabel('Resultado (opcional)').fill('Pendiente')
  await page.getByRole('button', { name: 'Guardar sustentación', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sustentación guardada correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  expect(state.academicCalls[0]?.defense).toEqual({ date: '2026-10-01', result: 'Pendiente' })
  expect(state.academicCalls[0]?.advisor?.id).toBe(5)
  expect(state.academicCalls[0]?.jury?.map((member) => member.id)).toEqual([6, 7])
})

test('a las 23:30 de Lima rechaza mañana si el resultado no es Pendiente', async ({ page }) => {
  const state = createState()
  await page.clock.install({ time: new Date('2026-05-01T04:30:00.000Z') })
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sustentación', exact: true }).click()
  await page.getByLabel('Fecha de sustentación').fill('2026-05-01')
  await page.getByLabel('Resultado (opcional)').fill('Aprobado')
  await expect(page.getByRole('alert')).toContainText('fecha futura')
  await expect(page.getByRole('button', { name: 'Guardar sustentación', exact: true })).toBeDisabled()
  expect(state.academicCalls).toHaveLength(0)
  await page.getByLabel('Resultado (opcional)').fill('Pendiente')
  await expect(page.getByRole('button', { name: 'Guardar sustentación', exact: true })).toBeEnabled()
})

test('guarda los cuatro cargos y resolución nueva vinculada al jurado en un PUT', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByRole('button', { name: 'Agregar integrante', exact: true }).click()
  await page.getByLabel('Docente *', { exact: true }).nth(3).selectOption('4')
  await page.getByRole('button', { name: 'Agregar integrante', exact: true }).click()
  await page.getByLabel('Docente *', { exact: true }).nth(4).selectOption('1')
  await page.getByLabel('Resolución de designación del integrante 3 (opcional)', { exact: true }).selectOption('new-resolution')
  await page.getByLabel('Número de resolución nueva del integrante 3').fill('RES-JURY-NEW')
  await page.getByLabel('Fecha de resolución nueva (opcional)').nth(0).fill('2026-05-02')
  await page.getByLabel('Tipo de resolución nueva (opcional)').nth(0).fill('Jurado')
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Jurado guardado correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const body = state.academicCalls[0]!
  expect(body.jury?.map((member) => member.role)).toEqual(['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO'])
  const linkedClientId = body.jury?.[2]?.resolutionClientId
  expect(linkedClientId).toMatch(/^new-jury-/)
  expect(body.resolutions.at(-1)).toEqual({ id: null, clientId: linkedClientId, number: 'RES-JURY-NEW', date: '2026-05-02', type: 'Jurado' })
  expect(state.nextResolutionId).toBe(12)
  expect(body.advisor?.id).toBe(5)
  expect(body.draws[0]?.id).toBe(8)
  expect(body.defense?.date).toBe('2026-09-20')
})

test('guarda jurado vacío como null y conserva el resto del agregado', async ({ page }) => {
  const state = createState()
  state.detail.jury = []
  await openAssignments(page, state, 'ADMIN_GT')
  await expect(page.getByText('Puedes guardar el jurado vacío.')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Jurado guardado correctamente.')
  expect(state.academicCalls[0]?.jury).toBeNull()
  expect(state.academicCalls[0]?.advisor?.id).toBe(5)
  expect(state.academicCalls[0]?.draws[0]?.id).toBe(8)
  expect(state.academicCalls[0]?.defense?.date).toBe('2026-09-20')
})

test('crea resoluciones nuevas y las vincula al sorteo existente y al nuevo en un PUT', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByLabel('Resolución del sorteo 1 (opcional)').selectOption('new-resolution')
  await page.getByLabel('Número de resolución nueva del sorteo 1').fill('RES-DRAW-OLD')
  await page.getByLabel('Fecha de resolución nueva (opcional)').nth(0).fill('2026-05-03')
  await page.getByLabel('Tipo de resolución nueva (opcional)').nth(0).fill('Sorteo')
  await page.getByLabel('Fecha del nuevo sorteo').fill('2026-05-04')
  await page.getByLabel('Resolución del nuevo sorteo (opcional)').selectOption('new-resolution')
  await page.getByLabel('Número de resolución nueva').nth(1).fill('RES-DRAW-NEW')
  await page.getByLabel('Fecha de resolución nueva (opcional)').nth(1).fill('2026-05-04')
  await page.getByLabel('Tipo de resolución nueva (opcional)').nth(1).fill('Sorteo')
  await page.getByRole('group', { name: 'Docentes seleccionados en el nuevo sorteo' }).getByLabel('Docente Cuatro').check()
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  const body = state.academicCalls[0]!
  expect(body.draws.map((draw) => [draw.id, draw.resolutionClientId])).toEqual([[8, 'new-draw-8'], [null, 'new-draw-new']])
  expect(body.resolutions.slice(-2)).toEqual([
    { id: null, clientId: 'new-draw-8', number: 'RES-DRAW-OLD', date: '2026-05-03', type: 'Sorteo' },
    { id: null, clientId: 'new-draw-new', number: 'RES-DRAW-NEW', date: '2026-05-04', type: 'Sorteo' },
  ])
  expect(state.nextResolutionId).toBe(12)
  expect(body.advisor?.id).toBe(5)
  expect(body.jury?.map((member) => member.id)).toEqual([6, 7])
  expect(body.defense?.date).toBe('2026-09-20')
})

test('crea una resolución desde el detalle y actualiza la lista del expediente', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Resoluciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva resolución', exact: true }).click()
  await page.getByLabel('Expediente', { exact: true }).selectOption('1')
  await page.getByLabel('Número de resolución').fill('RES-DETALLE-003')
  await page.getByLabel('Tipo de resolución').fill('Designación de asesor')
  await page.getByLabel('Enlace al documento').fill('https://example.test/resolucion.pdf')
  await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Resolución RES-DETALLE-003 registrada correctamente.')
  await expect(page.getByText('RES-DETALLE-003', { exact: true })).toBeVisible()
  expect(state.detail.resolutions.find((resolution) => resolution.number === 'RES-DETALLE-003')).toMatchObject({
    id: 12,
    type: 'Designación de asesor',
    fileUrl: 'https://example.test/resolucion.pdf',
  })
})

test('seleccionar y deseleccionar docentes conserva la fecha y no duplica participantes', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  const date = page.getByLabel('Fecha del nuevo sorteo')
  await date.fill('2026-05-01')
  const group = page.getByRole('group', { name: 'Docentes seleccionados en el nuevo sorteo' })
  const teacher = group.getByLabel('Docente Cuatro')
  await teacher.check()
  await expect(date).toHaveValue('2026-05-01')
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeEnabled()
  await teacher.uncheck()
  await expect(date).toHaveValue('2026-05-01')
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeDisabled()
  await teacher.check()
  await group.getByLabel('Docente Uno').check()
  await expect(date).toHaveValue('2026-05-01')
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  expect(state.academicCalls[0]!.draws.at(-1)).toEqual({ id: null, date: '2026-05-01', resolutionClientId: null, teacherIds: [4, 1] })
})

test('guarda un sorteo nuevo usando PUT /academic y conserva los IDs y datos existentes', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByLabel('Fecha del nuevo sorteo').fill('2026-05-01')
  await page.getByLabel('Resolución del nuevo sorteo (opcional)').selectOption('resolution-10')
  await page.getByRole('group', { name: 'Docentes seleccionados en el nuevo sorteo' }).getByLabel('Docente Cuatro').check()
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const body = state.academicCalls[0]!
  expect(body.resolutions.map((item) => item.id)).toEqual([10, 11])
  expect(body.advisor?.id).toBe(5)
  expect(body.advisor?.resolutionClientId).toBe('resolution-10')
  expect(body.jury?.map((member) => member.id)).toEqual([6, 7])
  expect(body.draws.map((draw) => draw.id)).toEqual([8, null])
  expect(body.draws[0]?.teacherIds).toEqual([2])
  expect(body.draws[1]).toEqual({ id: null, date: '2026-05-01', resolutionClientId: 'resolution-10', teacherIds: [4] })
  expect(body.defense).toEqual({ date: '2026-09-20', result: 'Aprobado' })
  expect(state.detail.resolutions.map((item) => [item.id, item.fileUrl])).toEqual([
    [10, 'https://docs.test/res-001.pdf'],
    [11, 'https://docs.test/res-002.pdf'],
  ])
})

test('permite corregir la fecha heredada antes de reemplazar el agregado académico', async ({ page }) => {
  const state = createState()
  state.detail.draws[0]!.date = null
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  const save = page.getByRole('button', { name: 'Guardar sorteos', exact: true })
  await expect(save).toBeDisabled()
  await expect(page.getByRole('alert')).toContainText('sin fecha')
  expect(state.academicCalls).toHaveLength(0)
  await page.getByLabel('Fecha del sorteo 1').fill('2026-04-01')
  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  expect(state.academicCalls[0]?.draws).toEqual([{ id: 8, date: '2026-04-01', resolutionClientId: 'resolution-11', teacherIds: [2] }])
})

test('bloquea el reemplazo si la sustentación heredada carece de fecha y no elimina datos', async ({ page }) => {
  const state = createState()
  state.detail.defense!.date = null
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('4')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('sustentación registrada no tiene fecha')
  expect(state.academicCalls).toHaveLength(0)
  expect(state.detail.defense).toEqual({ id: 9, date: null, result: 'Aprobado' })
  expect(state.detail.resolutions.map((resolution) => resolution.id)).toEqual([10, 11])
})

test('sin ADMIN_GT no aparecen acciones para administrar resoluciones ni sorteos', async ({ page }) => {
  const state = createState()
  await installBackend(page, state, null)
  await page.goto(`/expedientes/${summary.number}?seccion=resoluciones`)
  await expect(page.getByText('Acceso no autorizado', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nueva resolución', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Editar resolución RES-001', exact: true })).toHaveCount(0)
  await page.goto(`/expedientes/${summary.number}?seccion=sorteos`)
  await expect(page.getByText('Acceso no autorizado', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Fecha del sorteo 1')).toHaveCount(0)
  expect(state.academicCalls).toHaveLength(0)
})

test('muestra errores HTTP y de red al guardar sorteos sin mostrar éxito ni cambiar el detalle', async ({ page }) => {
  const state = createState()
  state.saveFailure = 'http'
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByLabel('Fecha del sorteo 1').fill('2026-04-02')
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Fallo simulado')
  await expect(page.getByText('Sorteos actualizados correctamente.', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Fecha del sorteo 1')).toHaveValue('2026-04-02')
  expect(state.detail.draws[0]?.date).toBe('2026-04-01')
  state.saveFailure = 'network'
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo conectar con el servidor')
  await expect(page.getByLabel('Fecha del sorteo 1')).toHaveValue('2026-04-02')
  await expect(page.getByText('Sorteos actualizados correctamente.', { exact: true })).toHaveCount(0)
  expect(state.detail.draws[0]?.date).toBe('2026-04-01')
})

test('muestra el error del detalle y permite reintentar', async ({ page }) => {
  const state = createState()
  state.failDetail = true
  await openExpedient(page, state, 'ADMIN_GT')
  await expect(page.getByRole('alert')).toContainText('No se pudo cargar el detalle')
  state.failDetail = false
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Datos generales', exact: true })).toBeVisible()
  expect(state.detailRequests).toBeGreaterThanOrEqual(2)
})


test('PUT academic 400 con validationErrors muestra mensaje y errores de campo conservando borrador', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 400,
        json: {
          status: 400,
          error: 'Bad Request',
          message: 'Datos de asesor inválidos',
          validationErrors: { 'advisor.teacherId': 'Docente no válido' },
        },
      })
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Datos de asesor inválidos')
  await expect(page.getByRole('alert')).toContainText('advisor.teacherId: Docente no válido')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
  expect(state.detail.advisor?.teacherId).toBe(1)
})

test('PUT academic 404 muestra mensaje del servidor sin éxito falso y conserva borrador', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 404,
        json: {
          status: 404,
          error: 'Not Found',
          message: 'Expediente no encontrado',
          validationErrors: {},
        },
      })
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Expediente no encontrado')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
  expect(state.detail.advisor?.teacherId).toBe(1)
})

test('PUT academic 409 muestra mensaje del servidor sin éxito falso y conserva borrador', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 409,
        json: {
          status: 409,
          error: 'Conflict',
          message: 'Conflicto de versiones',
          validationErrors: {},
        },
      })
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Conflicto de versiones')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
  expect(state.detail.advisor?.teacherId).toBe(1)
})

test('PUT academic 500 muestra mensaje del servidor sin éxito falso y conserva borrador', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 500,
        json: {
          status: 500,
          error: 'Internal Server Error',
          message: 'Error interno del servidor',
          validationErrors: {},
        },
      })
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Error interno del servidor')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
  expect(state.detail.advisor?.teacherId).toBe(1)
})

test('PUT academic con red caída muestra error sin éxito falso y conserva borrador', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.abort('failed')
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo conectar con el servidor')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
  expect(state.detail.advisor?.teacherId).toBe(1)
})

test('PUT academic 2xx con GET de recarga fallido muestra aviso explícito', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  let putDone = false
  await page.route('**/api/v1/expedients/1/detail', async (route) => {
    if (putDone) {
      await route.fulfill({ status: 503, json: { message: 'Fallo al recargar' } })
    } else {
      await route.fulfill({ json: state.detail })
    }
  })
  await page.route('**/api/v1/expedients/1/academic', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as AcademicRequest
      state.academicCalls.push(body)
      state.detail = detailFromRequest(state.detail, body)
      putDone = true
      await route.fulfill({ status: 200, json: state.detail })
    } else {
      await route.fallback()
    }
  })
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('no se pudo recargar el detalle')
  await expect(page.getByRole('alert')).toContainText('Los datos mostrados provienen de la respuesta de guardado')
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('page.reload() con el mock actualizado muestra lo guardado', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, 'ADMIN_GT')
  await page.getByLabel('Docente *', { exact: true }).first().selectOption('2')
  await page.getByRole('button', { name: 'Guardar asesor', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Asesor guardado correctamente.')
  await page.reload()
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('2')
})

test('quitar el único sorteo envía draws vacío y conserva las otras secciones', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByRole('button', { name: 'Quitar sorteo', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar sorteos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Sorteos actualizados correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const payload = state.academicCalls[0]!
  expect(payload.draws).toEqual([])
  expect(payload.advisor?.teacherId).toBe(1)
  expect(payload.jury).toHaveLength(2)
  expect(payload.resolutions).toHaveLength(2)
  expect(payload.defense).toEqual({ date: '2026-09-20', result: 'Aprobado' })
})

test('sorteo existente sin docentes no permite guardar y no realiza PUT', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  await page.getByRole('group', { name: 'Sorteo 1' }).getByLabel('Docente Dos').uncheck()
  await expect(page.getByRole('alert')).toContainText('Cada sorteo conservado debe tener al menos un docente seleccionado.')
  await expect(page.getByRole('button', { name: 'Guardar sorteos', exact: true })).toBeDisabled()
  expect(state.academicCalls).toHaveLength(0)
})

test('un sorteo nuevo sin docentes queda sin guardar y avisa que falta la selección', async ({ page }) => {
  const state = createState()
  state.detail.draws = []
  await openExpedient(page, state, 'ADMIN_GT')
  await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: 'Sorteos externos', exact: true }).click()
  const save = page.getByRole('button', { name: 'Guardar sorteos', exact: true })
  await expect(save).toBeDisabled()
  await page.getByLabel('Fecha del nuevo sorteo').fill('2026-04-01')
  await expect(page.getByRole('alert')).toContainText('al menos un docente seleccionado')
  await expect(save).toBeDisabled()
  await expect(page.getByText('Sorteos actualizados correctamente.', { exact: true })).toHaveCount(0)
  expect(state.academicCalls).toHaveLength(0)
})
