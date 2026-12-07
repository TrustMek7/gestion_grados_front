import { expect, test } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

const apiPattern = '**/api/v1/**'

const schools = [{ id: 5, name: 'Ingeniería de Sistemas', active: true }]
const modalities = [{ id: 1, name: 'Tesis', active: true }]
const statuses = [{ id: 1, name: 'Registrado', active: true }]

type Graduate = {
  id: number
  firstNames: string
  lastNames: string
  documentNumber: string | null
  schoolId: number | null
  academicProgram: string | null
}

type Expedient = {
  id: number
  number: string
  startDate: string
  graduateId: number
  modalityId: number | null
  statusId: number | null
  createdById: number | null
  updatedById: number | null
}

const firstGraduate: Graduate = {
  id: 1,
  firstNames: 'María Elena',
  lastNames: 'Fernández García',
  documentNumber: '12345678',
  schoolId: 5,
  academicProgram: 'Ingeniería de Software',
}

const initialExpedient: Expedient = {
  id: 1,
  number: 'TEST-001',
  startDate: '2026-09-01',
  graduateId: 1,
  modalityId: 1,
  statusId: 1,
  createdById: 71,
  updatedById: 82,
}

interface MockOptions {
  statusName?: string
  defenseDate?: string | null
  defenseResult?: string | null
  catalogsDown?: boolean
  catalogDelayMs?: number
  expedientCreateFailures?: number
  expedientCreateStatus?: number
  expedientCreateError?: Record<string, unknown>
  researchWorks?: Array<{ id: number; expedientId: number; workType: string | null; title: string }>
  abortExpedientCreate?: boolean
  completeCreateFailures?: number
  completeCreateStatus?: number
  completeCreateError?: Record<string, unknown>
  abortCompleteCreate?: boolean
  completeUpdateStatus?: number
  completeUpdateError?: Record<string, unknown>
  resolutionPdfStatus?: number
}

interface RecordedCall {
  method: string
  path: string
  body?: unknown
}

interface ApiMock {
  calls: RecordedCall[]
  restoreCatalogs: () => void
}

async function installApiMock(page: Page, options: MockOptions = {}): Promise<ApiMock> {
  const calls: RecordedCall[] = []
  let catalogsDown = options.catalogsDown ?? false
  let expedientCreateFailures = options.expedientCreateFailures ?? 0
  let completeCreateFailures = options.completeCreateFailures ?? 0
  let nextGraduate: Graduate | null = null
  let expedient = { ...initialExpedient }
  let researchWorks = options.researchWorks ?? []

  await page.route(apiPattern, async (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname
    const multipart = (request.headers()['content-type'] ?? '').startsWith('multipart/')
    const body = method === 'GET' || multipart ? undefined : request.postDataJSON()
    calls.push({ method, path, ...(body === undefined ? {} : { body }) })

    if (path === '/api/v1/expedients' && method === 'POST') {
      await route.fulfill({ status: 400, json: {
        status: 400, message: 'La solicitud contiene datos inválidos', validationErrors: { graduate: 'must not be null' },
      } })
      return
    }
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: [{ id: expedient.id, number: expedient.number }] })
      return
    }

    if (path === '/api/v1/catalogs/schools' || path === '/api/v1/catalogs/degree-modalities' || path === '/api/v1/catalogs/expedient-statuses') {
      if (path.endsWith('/schools') && options.catalogDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.catalogDelayMs))
        try {
          await route.fulfill({ json: schools })
        } catch {
          // La petición se abortó al alcanzar el timeout del hook.
        }
        return
      }
      if (catalogsDown) {
        await route.fulfill({ status: 503, json: { status: 503, error: 'Unavailable', message: 'Catálogo no disponible', validationErrors: {} } })
      } else if (path.endsWith('/schools')) {
        await route.fulfill({ json: schools })
      } else if (path.endsWith('/degree-modalities')) {
        await route.fulfill({ json: modalities })
      } else {
        await route.fulfill({ json: statuses })
      }
      return
    }

    if (path === '/api/v1/graduates' && method === 'GET') {
      await route.fulfill({ json: nextGraduate ? [nextGraduate, firstGraduate] : [firstGraduate] })
      return
    }
    if (path === '/api/v1/graduates' && method === 'POST') {
      nextGraduate = { ...(body as Omit<Graduate, 'id'>), id: 2 }
      await route.fulfill({ status: 201, json: nextGraduate })
      return
    }
    if (path === '/api/v1/expedients/complete' && method === 'POST') {
      if (options.abortCompleteCreate) {
        await route.abort('failed')
        return
      }
      if (completeCreateFailures > 0) {
        completeCreateFailures -= 1
        await route.fulfill({
          status: options.completeCreateStatus ?? 503,
          json: options.completeCreateError ?? { status: 503, error: 'Unavailable', message: 'Servicio no disponible', validationErrors: {} },
        })
        return
      }
      const data = body as { number: string; startDate: string; modalityId: number; statusId: number; graduate: Omit<Graduate, 'id'>; research: { title: string; workType: string | null } }
      expedient = { ...expedient, id: 101, number: data.number, startDate: data.startDate, graduateId: 2, modalityId: data.modalityId, statusId: data.statusId }
      nextGraduate = { ...data.graduate, id: 2 }
      researchWorks = [{ ...data.research, expedientId: 101, id: 20 }]
      await route.fulfill({ status: 201, json: { summary: {
        id: 101, number: data.number, startDate: data.startDate, graduateId: 2,
        graduateName: `${data.graduate.firstNames} ${data.graduate.lastNames}`,
        graduateFirstNames: data.graduate.firstNames, graduateLastNames: data.graduate.lastNames,
        documentNumber: data.graduate.documentNumber, schoolId: data.graduate.schoolId,
        academicProgram: data.graduate.academicProgram, modalityId: data.modalityId, modalityName: 'Tesis',
        statusId: data.statusId, statusName: 'Registrado', researchTitle: data.research.title,
        researchWorkId: 20, researchWorkType: data.research.workType, defenseDate: null,
        defenseResult: null, updatedAt: '2026-10-01T12:00:00', updatedByName: null,
      }, resolutions: [], advisor: null, jury: [], draws: [], defense: null } })
      return
    }
    if (path === `/api/v1/graduates/${expedient.graduateId}` && method === 'GET') {
      await route.fulfill({ json: expedient.graduateId === nextGraduate?.id ? nextGraduate : firstGraduate })
      return
    }
    if (path === `/api/v1/graduates/${expedient.graduateId}` && method === 'PUT') {
      nextGraduate = { ...(body as Omit<Graduate, 'id'>), id: expedient.graduateId }
      await route.fulfill({ json: nextGraduate })
      return
    }
    if (path === '/api/v1/expedients/legacy' && method === 'POST') {
      if (options.abortExpedientCreate) {
        await route.abort('failed')
        return
      }
      if (expedientCreateFailures > 0) {
        expedientCreateFailures -= 1
        await route.fulfill({
          status: options.expedientCreateStatus ?? 503,
          json: options.expedientCreateError ?? { status: 503, error: 'Unavailable', message: 'Servicio no disponible', validationErrors: {} },
        })
        return
      }
      const data = body as Omit<Expedient, 'id'>
      expedient = { ...data, id: 101 }
      await route.fulfill({ status: 201, json: expedient, headers: { Location: '/api/v1/expedients/101' } })
      return
    }
    if (path === `/api/v1/expedients/${expedient.id}` && method === 'GET') {
      await route.fulfill({ status: 404, json: { message: 'Expedient number not found' } })
      return
    }
    if (path === `/api/v1/expedients/${expedient.id}/detail` && method === 'GET') {
      const graduate = nextGraduate?.id === expedient.graduateId ? nextGraduate : firstGraduate
      const work = researchWorks.find((item) => item.expedientId === expedient.id)
      await route.fulfill({ json: {
        summary: {
          ...expedient,
          graduateName: `${graduate.firstNames} ${graduate.lastNames}`,
          graduateFirstNames: graduate.firstNames,
          graduateLastNames: graduate.lastNames,
          documentNumber: graduate.documentNumber,
          schoolId: graduate.schoolId,
          schoolName: schools.find((item) => item.id === graduate.schoolId)?.name ?? null,
          academicProgram: graduate.academicProgram,
          modalityName: modalities.find((item) => item.id === expedient.modalityId)?.name ?? null,
          statusName: options.statusName ?? statuses.find((item) => item.id === expedient.statusId)?.name ?? null,
          researchTitle: work?.title ?? null,
          researchWorkId: work?.id ?? null,
          researchWorkType: work?.workType ?? null,
          defenseDate: options.defenseDate ?? null, defenseResult: options.defenseResult ?? null, updatedAt: null, updatedByName: null,
        },
        resolutions: [], advisor: null, jury: [], draws: [], defense: null,
      } })
      return
    }
    if (path === `/api/v1/expedients/${expedient.id}` && method === 'PUT') {
      expedient = { ...(body as Omit<Expedient, 'id'>), id: expedient.id }
      await route.fulfill({ json: expedient })
      return
    }
    if (path === `/api/v1/expedients/${expedient.id}/complete` && method === 'PUT') {
      if (options.completeUpdateStatus && options.completeUpdateStatus >= 400) {
        await route.fulfill({
          status: options.completeUpdateStatus,
          json: options.completeUpdateError ?? { status: options.completeUpdateStatus, error: 'Conflict', message: 'El graduando está vinculado a otros expedientes', validationErrors: {} },
        })
        return
      }
      const data = body as { number: string; startDate: string; modalityId: number; statusId: number; graduate: Omit<Graduate, 'id'>; research: { title: string; workType: string | null } }
      expedient = { ...expedient, number: data.number, startDate: data.startDate, modalityId: data.modalityId, statusId: data.statusId }
      nextGraduate = { ...data.graduate, id: expedient.graduateId }
      researchWorks = [{ ...data.research, expedientId: expedient.id, id: 9 }]
      await route.fulfill({ json: { summary: {
        id: expedient.id, number: data.number, startDate: data.startDate, graduateId: expedient.graduateId,
        graduateName: `${data.graduate.firstNames} ${data.graduate.lastNames}`,
        graduateFirstNames: data.graduate.firstNames, graduateLastNames: data.graduate.lastNames,
        documentNumber: data.graduate.documentNumber, schoolId: data.graduate.schoolId,
        academicProgram: data.graduate.academicProgram, modalityId: data.modalityId, modalityName: 'Tesis',
        statusId: data.statusId, statusName: 'Registrado', researchTitle: data.research.title,
        researchWorkId: 9, researchWorkType: data.research.workType, defenseDate: null,
        defenseResult: null, updatedAt: '2026-10-01T12:00:00', updatedByName: null,
      }, resolutions: [], advisor: null, jury: [], draws: [], defense: null } })
      return
    }
    if (path === '/api/v1/research-works' && method === 'GET') {
      await route.fulfill({ json: researchWorks })
      return
    }
    if (path === '/api/v1/research-works' && method === 'POST') {
      const created = { ...(body as { expedientId: number; workType: string | null; title: string }), id: 20 }
      researchWorks = [...researchWorks, created]
      await route.fulfill({ status: 201, json: created })
      return
    }
    if (path.startsWith('/api/v1/research-works/') && method === 'PUT') {
      const id = Number(path.split('/').at(-1))
      const updated = { ...(body as { expedientId: number; workType: string | null; title: string }), id }
      researchWorks = researchWorks.map((work) => work.id === id ? updated : work)
      await route.fulfill({ json: updated })
      return
    }

    if (path === '/api/v1/resolutions' && method === 'POST') {
      await route.fulfill({ status: 201, json: { ...(body as object), id: 300 } })
      return
    }
    if (path === '/api/v1/resolutions/300/document' && method === 'POST') {
      const status = options.resolutionPdfStatus ?? 200
      await route.fulfill(status === 200
        ? { json: { id: 300, expedientId: 101, number: 'R-0457-2026', resolutionDate: '2026-08-20', resolutionType: 'Aprobación de plan', fileUrl: 'http://localhost:8080/api/v1/resolutions/300/document' } }
        : { status, json: { status, error: 'Error', message: 'Archivo rechazado', validationErrors: {} } })
      return
    }

    await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} } })
  })

  return { calls, restoreCatalogs: () => { catalogsDown = false } }
}

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await expect(page).toHaveURL(/\/inicio$/)
}

async function fillExpedientBasics(page: Page, number: string) {
  await page.getByLabel('Número de expediente').fill(number)
  await page.getByLabel('Fecha de inicio').fill('2026-09-01')
  await page.getByLabel('Modalidad *').selectOption('1')
  await page.getByLabel('Estado inicial *').selectOption('1')
}

async function openNewExpedient(page: Page) {
  await page.goto('/expedientes/nuevo')
  await expect(page.getByText('Cargando catálogos institucionales…')).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await signIn(page)
})

test('alta con egresado existente crea expediente y título con los payloads esperados', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-EXISTENTE-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await page.getByLabel('Título de tesis o artículo (opcional)').fill('  Estudio de prueba  ')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  await expect(page.getByRole('status')).toContainText('API-EXISTENTE-001')
  await expect.poll(() => api.calls.filter((call) => call.method === 'POST').map((call) => call.path)).toEqual([
    '/api/v1/expedients/legacy',
    '/api/v1/research-works',
  ])
  expect(api.calls.find((call) => call.path === '/api/v1/expedients/legacy' && call.method === 'POST')?.body).toEqual({
    number: 'API-EXISTENTE-001',
    startDate: '2026-09-01',
    graduateId: 1,
    modalityId: 1,
    statusId: 1,
  })
  expect(api.calls.find((call) => call.path === '/api/v1/research-works' && call.method === 'POST')?.body).toEqual({
    expedientId: 101,
    workType: 'Tesis',
    title: 'Estudio de prueba',
  })
})

test('alta registra la resolución con su número y sube su PDF', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-RES-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await page.getByLabel('Número de resolución').fill('  R-0457-2026  ')
  await page.getByLabel('Fecha de resolución (opcional)').fill('2026-08-20')
  await page.getByLabel('Tipo de resolución (opcional)').fill('Aprobación de plan')
  await page.getByLabel('PDF de la resolución (opcional)').setInputFiles({ name: 'resolucion.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 %%EOF') })
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  await expect(page.getByRole('status').filter({ hasText: 'API-RES-001' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(api.calls.filter((call) => call.method === 'POST').map((call) => call.path)).toEqual([
    '/api/v1/expedients/legacy',
    '/api/v1/resolutions',
    '/api/v1/resolutions/300/document',
  ])
  expect(api.calls.find((call) => call.path === '/api/v1/resolutions')?.body).toEqual({
    expedientId: 101,
    number: 'R-0457-2026',
    resolutionDate: '2026-08-20',
    resolutionType: 'Aprobación de plan',
    fileUrl: null,
  })
})

test('la resolución del alta exige número y PDF válido; un PDF rechazado no pierde el expediente', async ({ page }) => {
  const api = await installApiMock(page, { resolutionPdfStatus: 500 })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-RES-002')
  await page.getByLabel('Egresado *').selectOption('1')
  const pdf = page.getByLabel('PDF de la resolución (opcional)')
  await pdf.setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page.getByText('Ingresa el número de resolución.')).toBeVisible()
  await expect(page.getByText('Selecciona un archivo PDF.')).toBeVisible()
  expect(api.calls.some((call) => call.method === 'POST')).toBe(false)

  await page.getByLabel('Número de resolución').fill('R-0458-2026')
  await pdf.setInputFiles({ name: 'resolucion.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') })
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  await expect(page.getByRole('alert')).toContainText('se guardó, pero su PDF no se pudo subir')
})

test('alta con egresado nuevo usa POST /complete con el payload exacto', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-NUEVO-001')
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Nombres').fill('Ana María')
  await page.getByLabel('Apellidos').fill('Rojas Pérez')
  await page.getByLabel('Número de documento (opcional)').fill('87654321')
  await page.getByLabel('Escuela profesional *').selectOption('5')
  await page.getByLabel('Especialidad o programa (opcional)').fill('Gestión académica')
  await page.getByLabel('Título de tesis o artículo *').fill('Arquitectura de servicios')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  const posts = api.calls.filter((call) => call.method === 'POST' && call.path.endsWith('/complete'))
  expect(posts).toHaveLength(1)
  expect(posts[0]?.path).toBe('/api/v1/expedients/complete')
  expect(posts[0]?.body).toEqual({
    number: 'API-NUEVO-001',
    startDate: '2026-09-01',
    modalityId: 1,
    statusId: 1,
    graduate: {
      documentNumber: '87654321',
      firstNames: 'Ana María',
      lastNames: 'Rojas Pérez',
      schoolId: 5,
      academicProgram: 'Gestión académica',
    },
    research: { title: 'Arquitectura de servicios', workType: 'Tesis' },
  })
  expect(api.calls.some((call) => call.path === '/api/v1/graduates' && call.method === 'POST')).toBe(false)
  expect(api.calls.some((call) => {
    const payload = JSON.stringify(call.body ?? {})
    return payload.includes('createdById') || payload.includes('updatedById')
  })).toBe(false)
})

test('valida número, fecha, modalidad, estado, nombres y escuela antes de llamar a la API', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Fecha de inicio').fill('2099-01-01')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Ingresa el número de expediente.')
  await expect(alert).toContainText('La fecha de inicio no puede ser posterior a hoy.')
  await expect(alert).toContainText('Selecciona una modalidad.')
  await expect(alert).toContainText('Selecciona un estado.')
  await expect(alert).toContainText('Ingresa los nombres del egresado.')
  await expect(alert).toContainText('Ingresa los apellidos del egresado.')
  await expect(alert).toContainText('Selecciona una escuela profesional.')
  await expect(alert).toContainText('Ingresa el título del trabajo de investigación.')
  expect(api.calls.some((call) => call.method === 'POST')).toBe(false)
})

test('muestra el conflicto 409 junto al número del expediente', async ({ page }) => {
  await installApiMock(page, {
    expedientCreateFailures: 1,
    expedientCreateStatus: 409,
    expedientCreateError: { status: 409, error: 'Conflict', message: 'Ya existe un Expedient con ese número', validationErrors: {} },
  })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'DUPLICADO-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page.getByLabel('Número de expediente')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Ya existe un expediente con ese número.', { exact: true })).toBeVisible()
})

test('advierte un número duplicado antes de enviar y descarta respuestas de una búsqueda anterior', async ({ page }) => {
  const api = await installApiMock(page, { researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título original' }] })
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  let slowSearchStarted = false
  await page.route('**/api/v1/expedients/search*', async (route) => {
    const search = new URL(route.request().url()).searchParams.get('search')
    if (search === 'ANTERIOR') { slowSearchStarted = true; await gate }
    await route.fulfill({ json: [{ id: 2, number: search === 'ANTERIOR' ? 'ANTERIOR' : 'OTRO-001' }] })
  })
  await page.goto('/expedientes/1/editar')
  const number = page.getByLabel('Número de expediente')
  await number.fill('ANTERIOR')
  await expect.poll(() => slowSearchStarted).toBe(true)
  await number.fill('  otro-001  ')
  await expect(number).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Ya existe un expediente con ese número.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  await number.fill('LIBRE-001')
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled()
  release()
  await expect(number).toHaveAttribute('aria-invalid', 'false')
  expect(api.calls.filter((call) => call.method === 'PUT')).toHaveLength(0)
})

test('un número de creación duplicado queda bloqueado sin enviar el formulario', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'test-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await expect(page.getByText('Ya existe un expediente con ese número.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Crear expediente' })).toBeDisabled()
  expect(api.calls.some((call) => call.method === 'POST')).toBe(false)
})

test('Cancelar descarta la edición del graduando y conserva los datos al reabrir', async ({ page }) => {
  const api = await installApiMock(page, { researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título original' }] })
  await page.goto('/expedientes/1/editar')
  await page.getByLabel('Nombres', { exact: false }).fill('Cambio sin guardar')
  await page.getByRole('link', { name: 'Cancelar', exact: true }).click()
  await expect(page).toHaveURL(/\/expedientes$/)
  await page.goto('/expedientes/1/editar')
  await expect(page.getByLabel('Nombres', { exact: false })).toHaveValue(firstGraduate.firstNames)
  expect(api.calls.some((call) => call.method === 'PUT')).toBe(false)
})

for (const scenario of [
  { name: 'completado', statusName: 'Completado', defenseDate: null, defenseResult: null, locked: true },
  { name: 'sustentado', statusName: 'En trámite', defenseDate: '2026-06-01', defenseResult: 'Aprobado', locked: true },
  { name: 'sustentación pendiente', statusName: 'En trámite', defenseDate: '2026-06-01', defenseResult: 'Pendiente', locked: false },
]) {
  test(`modalidad en expediente ${scenario.name}: permite editar los demás datos`, async ({ page }) => {
    const api = await installApiMock(page, {
      ...scenario,
      researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título original' }],
    })
    await page.goto('/expedientes/1/editar')
    const modality = page.getByLabel('Modalidad *')
    if (scenario.locked) {
      await expect(modality).toBeDisabled()
      await expect(page.getByText('La modalidad no puede cambiarse', { exact: false })).toBeVisible()
    } else await expect(modality).toBeEnabled()
    await expect(page.getByLabel('Nombres', { exact: false })).toBeEnabled()
    await page.getByLabel('Título de tesis o artículo *').fill('Título corregido')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect(page.getByRole('status')).toContainText('Cambios guardados correctamente.')
    expect(api.calls.find((call) => call.method === 'PUT')?.body).toMatchObject({ modalityId: 1, research: { title: 'Título corregido' } })
  })
}

test('el mensaje real de conflicto del backend se asocia al número en edición', async ({ page }) => {
  await installApiMock(page, {
    researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título original' }],
    completeUpdateStatus: 409,
    completeUpdateError: { status: 409, message: 'El número de expediente ya está registrado', validationErrors: {} },
  })
  await page.goto('/expedientes/1/editar')
  await page.getByLabel('Número de expediente').fill('OTRO-001')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByLabel('Número de expediente')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Ya existe un expediente con ese número.', { exact: true })).toBeVisible()
})

test('mapea errores 400 del backend a mensajes de campos en español', async ({ page }) => {
  await installApiMock(page, {
    expedientCreateFailures: 1,
    expedientCreateStatus: 400,
    expedientCreateError: {
      status: 400,
      error: 'Bad Request',
      message: 'Invalid request',
      validationErrors: { number: 'must not be blank', graduateId: 'must exist' },
    },
  })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-400-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page.getByLabel('Número de expediente')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Revisa el número de expediente.', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Selecciona un egresado válido.')
})

test('mapea validaciones 400 anidadas de /complete a campos en español', async ({ page }) => {
  await installApiMock(page, {
    completeCreateFailures: 1,
    completeCreateStatus: 400,
    completeCreateError: {
      status: 400,
      error: 'Bad Request',
      message: 'Invalid request',
      validationErrors: { 'graduate.firstNames': 'must not be blank', 'research.title': 'must not be blank' },
    },
  })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-400-COMPLETE')
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Nombres').fill('Ana María')
  await page.getByLabel('Apellidos').fill('Rojas Pérez')
  await page.getByLabel('Escuela profesional *').selectOption('5')
  await page.getByLabel('Título de tesis o artículo *').fill('Título temporal')
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page.getByLabel('Nombres')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Revisa los nombres del egresado.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Título de tesis o artículo *')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Revisa el título del trabajo de investigación.', { exact: true })).toBeVisible()
})

test('si falla /complete no crea nada, conserva el formulario y permite reintentar', async ({ page }) => {
  const api = await installApiMock(page, { completeCreateFailures: 1 })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-REINTENTO-001')
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Nombres').fill('Egresada de prueba')
  await page.getByLabel('Apellidos').fill('Apellido de prueba')
  await page.getByLabel('Escuela profesional *').selectOption('5')
  await page.getByLabel('Título de tesis o artículo *').fill('Trabajo pendiente')
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page.getByRole('alert')).toContainText('El servidor presentó un error')
  await expect(page.getByLabel('Número de expediente')).toHaveValue('API-REINTENTO-001')
  await expect(page.getByLabel('Nombres')).toHaveValue('Egresada de prueba')
  await expect(page.getByLabel('Título de tesis o artículo *')).toHaveValue('Trabajo pendiente')
  expect(api.calls.some((call) => call.method === 'POST' && call.path === '/api/v1/graduates')).toBe(false)
  expect(api.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/expedients/complete')).toHaveLength(1)

  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  expect(api.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/expedients/complete')).toHaveLength(2)
})

test('edición usa PUT /complete con datos base, graduando y trabajo sin datos de auditoría', async ({ page }) => {
  const api = await installApiMock(page, {
    researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título inicial' }],
  })
  await page.goto('/expedientes/1/editar')

  await expect(page.getByRole('heading', { name: 'Editar expediente TEST-001' })).toBeVisible()
  await expect(page.getByLabel('Nombres')).toHaveValue('María Elena')
  expect(api.calls.some((call) => call.method === 'GET' && call.path === '/api/v1/expedients/1/detail')).toBe(true)
  expect(api.calls.some((call) => call.method === 'GET' && call.path === '/api/v1/expedients/1')).toBe(false)
  await page.getByLabel('Número de expediente').fill('TEST-001-ACTUALIZADO')
  await page.getByLabel('Título de tesis o artículo *').fill('Título actualizado')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('status')).toHaveText('Cambios guardados correctamente.')

  const expedientPut = api.calls.find((call) => call.method === 'PUT' && call.path === '/api/v1/expedients/1/complete')
  expect(expedientPut?.body).toEqual({
    number: 'TEST-001-ACTUALIZADO',
    startDate: '2026-09-01',
    modalityId: 1,
    statusId: 1,
    graduate: {
      documentNumber: '12345678',
      firstNames: 'María Elena',
      lastNames: 'Fernández García',
      schoolId: 5,
      academicProgram: 'Ingeniería de Software',
    },
    research: { title: 'Título actualizado', workType: 'Tesis' },
  })
  expect(api.calls.some((call) => call.method === 'PUT' && call.path === '/api/v1/expedients/1')).toBe(false)
  expect(api.calls.some((call) => call.method === 'PUT' && call.path.startsWith('/api/v1/research-works/'))).toBe(false)
  expect(JSON.stringify(expedientPut?.body)).not.toContain('createdById')
  expect(JSON.stringify(expedientPut?.body)).not.toContain('updatedById')
})

test('409 al editar el graduando asociado a otros expedientes conserva el formulario y explica el conflicto', async ({ page }) => {
  const api = await installApiMock(page, { completeUpdateStatus: 409 })
  await page.goto('/expedientes/1/editar')
  await expect(page.getByRole('heading', { name: 'Editar expediente TEST-001' })).toBeVisible()
  await page.getByLabel('Apellidos').fill('Cambio no permitido')
  await page.getByLabel('Título de tesis o artículo *').fill('Trabajo para edición')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('alert')).toContainText('El graduando está asociado a otros expedientes; no se puede cambiar desde aquí')
  await expect(page.getByLabel('Apellidos')).toHaveValue('Cambio no permitido')
  expect(api.calls.filter((call) => call.method === 'PUT' && call.path === '/api/v1/expedients/1/complete')).toHaveLength(1)
  expect(api.calls.some((call) => call.method === 'PUT' && call.path === '/api/v1/graduates/1')).toBe(false)
})

test('catálogos caídos deshabilitan el formulario y permiten reintentar', async ({ page }) => {
  const api = await installApiMock(page, { catalogsDown: true })
  await page.goto('/expedientes/nuevo')
  await expect(page.getByRole('alert')).toContainText('servidor no pudo cargar los catálogos')
  await expect(page.getByLabel('Número de expediente')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Crear expediente' })).toBeDisabled()
  api.restoreCatalogs()
  await page.getByRole('button', { name: 'Reintentar catálogos' }).click()
  await expect(page.getByLabel('Número de expediente')).toBeEnabled()
  expect(api.calls.filter((call) => call.path.startsWith('/api/v1/catalogs/')).length).toBeGreaterThan(3)
})

test('una petición de catálogo que no responde deja la carga y muestra timeout con reintento', async ({ page }) => {
  await installApiMock(page, { catalogDelayMs: 17_000 })
  await page.goto('/expedientes/nuevo')
  await expect(page.getByRole('alert')).toContainText('Los catálogos tardaron demasiado en cargar', { timeout: 20_000 })
  await expect(page.getByText('Cargando catálogos institucionales…')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reintentar catálogos' })).toBeEnabled()
})

test('muestra un error recuperable si la conexión de alta falla', async ({ page }) => {
  await installApiMock(page, { abortExpedientCreate: true })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-RED-001')
  await page.getByLabel('Egresado *').selectOption('1')
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo conectar con el servidor. Intenta nuevamente.')
})

test('la edición de expedientes DEMO continúa usando el formulario mock', async ({ page }) => {
  await page.goto('/expedientes/DEMO-2026-0010/editar')
  await expect(page.getByLabel('Nombres y apellidos')).toBeVisible()
  await page.getByLabel('Nombres y apellidos').fill('Edición DEMO conservada')
})

test('el listado permite cambiar las filas por página y muestra el responsable', async ({ page }) => {
  await page.goto('/expedientes')
  await expect(page.getByRole('status')).toHaveText('1–6 de 12 registros')
  await page.getByLabel('Filas por página').selectOption('12')
  await expect(page.getByRole('status')).toHaveText('1–12 de 12 registros')
  await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeDisabled()
  await page.getByLabel('Filas por página').selectOption('6')
  await page.getByRole('button', { name: 'Página siguiente' }).click()
  await expect(page.getByRole('status')).toHaveText('7–12 de 12 registros')
  await page.getByLabel('Filas por página').selectOption('12')
  await expect(page.getByRole('status')).toHaveText('1–12 de 12 registros')
  await expect(page.locator('tbody tr').first().locator('td').nth(4)).toContainText('Carga de demostración')
})

test('filtros y página se conservan en la URL y al volver del detalle', async ({ page }) => {
  await page.goto('/expedientes')
  await page.getByLabel('Buscar expediente').fill('Lucía')
  await page.getByLabel('Escuela profesional').selectOption('Ingeniería de Sistemas')
  await expect(page).toHaveURL(/q=Luc%C3%ADa/)
  await expect(page).toHaveURL(/escuela=Ingenier%C3%ADa\+de\+Sistemas/)
  await page.getByRole('link', { name: /^Ver expediente / }).first().click()
  await expect(page).toHaveURL(/\/expedientes\/[^?]+$/)
  await page.getByRole('link', { name: 'Volver a expedientes' }).click()
  await expect(page.getByLabel('Buscar expediente')).toHaveValue('Lucía')
  await expect(page.getByLabel('Escuela profesional')).toHaveValue('Ingeniería de Sistemas')
  await page.reload()
  await expect(page.getByLabel('Buscar expediente')).toHaveValue('Lucía')
  await page.getByRole('button', { name: 'Limpiar filtros' }).click()
  await expect(page).toHaveURL(/\/expedientes$/)
  await page.goto('/expedientes?estado=Inexistente&filas=99&orden=nada&pagina=abc')
  await expect(page.getByRole('heading', { name: 'No se encontraron expedientes' })).toBeVisible()
})

test('ordenar por columna alterna dirección y muestra título y sustentación', async ({ page }) => {
  await page.goto('/expedientes')
  const numbers = () => page.locator('tbody tr th[scope="row"]').allInnerTexts()
  await page.getByRole('button', { name: 'Expediente', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: /Expediente/ })).toHaveAttribute('aria-sort', 'ascending')
  const ascending = await numbers()
  expect(ascending).toEqual([...ascending].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })))
  await page.getByRole('button', { name: 'Expediente', exact: true }).click()
  await expect(page.getByRole('columnheader', { name: /Expediente/ })).toHaveAttribute('aria-sort', 'descending')
  await expect(page).toHaveURL(/orden=id&dir=desc/)
  await expect(page.getByRole('columnheader', { name: /Sustentación/ })).toBeVisible()
  await expect(page.locator('tbody tr').first()).toContainText(/Sin programar|Aprobado|Desaprobado|Pendiente/)
})

