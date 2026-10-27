import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { AcademicRequest } from '../src/features/expedientes/api/academic-types'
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
    { id: 10, number: 'RES-001', date: '2026-03-01', type: 'Asesor', fileUrl: null },
    { id: 11, number: 'RES-002', date: null, type: 'Jurado', fileUrl: null },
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
}

function createState(): BackendState {
  return { detail: structuredClone(initialDetail), academicCalls: [], detailRequests: 0, failDetail: false }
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
    fileUrl: null,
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
  await page.addInitScript((assignedRole: string | null) => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-s9-09')
    const user = {
      name: 'Admin S9',
      email: 'admin@unsa.edu.pe',
      ...(assignedRole ? { role: assignedRole } : {}),
    }
    sessionStorage.setItem('unsa.mock-session', JSON.stringify({ expiresAt: Date.now() + 3_600_000, user }))
  }, role)

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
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
      await route.fulfill({ json: state.detail })
      return
    }
    if (path === '/api/v1/catalogs/teachers') {
      await route.fulfill({ json: teachers })
      return
    }
    if (path === '/api/v1/expedients/1/academic' && request.method() === 'PUT') {
      const body = request.postDataJSON() as AcademicRequest
      state.academicCalls.push(body)
      state.detail = detailFromRequest(state.detail, body)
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
  await page.getByLabel('Resolución (opcional)', { exact: true }).first().selectOption('resolution-11')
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
  await page.getByRole('button', { name: 'Guardar jurado', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Jurado guardado correctamente.')
  expect(state.academicCalls).toHaveLength(1)
  const body = state.academicCalls[0]!
  expect(body.jury).toHaveLength(3)
  expect(body.jury?.map((member) => member.role)).toEqual(['PRESIDENTE', 'SECRETARIO', 'VOCAL'])
  expect(body.jury?.[2]?.teacherId).toBe(4)
  expect(body.advisor).toEqual({
    id: 5,
    teacherId: 1,
    resolutionClientId: 'resolution-10',
    assignedAt: '2026-03-02',
  })
  expect(body.draws).toHaveLength(1)
})

test('sin ADMIN_GT la asignacion academica queda en solo lectura', async ({ page }) => {
  const state = createState()
  await openAssignments(page, state, null)
  await expect(page.getByText('Solo lectura: se requiere el rol ADMIN_GT para editar.')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Guardar asesor', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Agregar integrante', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar jurado', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Editar datos básicos', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toBeDisabled()
  await expect(page.getByLabel('Docente *', { exact: true }).first()).toHaveValue('1')
  expect(state.academicCalls).toHaveLength(0)
})

test('las secciones de S9-10 muestran un estado neutro sin datos mock', async ({ page }) => {
  const state = createState()
  await openExpedient(page, state, 'ADMIN_GT')
  const sections = ['Resoluciones', 'Sorteos externos', 'Sustentación'] as const
  for (const label of sections) {
    await page.getByRole('navigation', { name: 'Secciones del expediente' }).getByRole('link', { name: label, exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Sección aún no disponible', exact: true })).toBeVisible()
    await expect(page.getByText('Esta sección se habilitará en una entrega posterior (S9-10).')).toBeVisible()
  }
  await expect(page.getByText('RES-001', { exact: true })).toHaveCount(0)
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
