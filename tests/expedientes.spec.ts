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
  catalogsDown?: boolean
  catalogDelayMs?: number
  expedientCreateFailures?: number
  expedientCreateStatus?: number
  expedientCreateError?: Record<string, unknown>
  researchWorks?: Array<{ id: number; expedientId: number; workType: string | null; title: string }>
  abortExpedientCreate?: boolean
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
  let nextGraduate: Graduate | null = null
  let expedient = { ...initialExpedient }
  let researchWorks = options.researchWorks ?? []

  await page.route(apiPattern, async (route: Route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname
    const body = method === 'GET' ? undefined : request.postDataJSON()
    calls.push({ method, path, ...(body === undefined ? {} : { body }) })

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
    if (path === `/api/v1/graduates/${expedient.graduateId}` && method === 'GET') {
      await route.fulfill({ json: expedient.graduateId === nextGraduate?.id ? nextGraduate : firstGraduate })
      return
    }
    if (path === `/api/v1/graduates/${expedient.graduateId}` && method === 'PUT') {
      nextGraduate = { ...(body as Omit<Graduate, 'id'>), id: expedient.graduateId }
      await route.fulfill({ json: nextGraduate })
      return
    }
    if (path === '/api/v1/expedients' && method === 'POST') {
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
      await route.fulfill({ json: expedient })
      return
    }
    if (path === `/api/v1/expedients/${expedient.id}` && method === 'PUT') {
      expedient = { ...(body as Omit<Expedient, 'id'>), id: expedient.id }
      await route.fulfill({ json: expedient })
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
    '/api/v1/expedients',
    '/api/v1/research-works',
  ])
  expect(api.calls.find((call) => call.path === '/api/v1/expedients' && call.method === 'POST')?.body).toEqual({
    number: 'API-EXISTENTE-001',
    startDate: '2026-09-01',
    graduateId: 1,
    modalityId: 1,
    statusId: 1,
    createdById: null,
    updatedById: null,
  })
  expect(api.calls.find((call) => call.path === '/api/v1/research-works' && call.method === 'POST')?.body).toEqual({
    expedientId: 101,
    workType: 'Tesis',
    title: 'Estudio de prueba',
  })
})

test('alta con egresado nuevo envía primero el POST de graduandos', async ({ page }) => {
  const api = await installApiMock(page)
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-NUEVO-001')
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Nombres').fill('Ana María')
  await page.getByLabel('Apellidos').fill('Rojas Pérez')
  await page.getByLabel('Número de documento (opcional)').fill('87654321')
  await page.getByLabel('Escuela profesional *').selectOption('5')
  await page.getByLabel('Especialidad o programa (opcional)').fill('Gestión académica')
  await page.getByRole('button', { name: 'Crear expediente' }).click()

  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  const posts = api.calls.filter((call) => call.method === 'POST')
  expect(posts.map((call) => call.path)).toEqual(['/api/v1/graduates', '/api/v1/expedients'])
  expect(posts[0].body).toEqual({
    firstNames: 'Ana María',
    lastNames: 'Rojas Pérez',
    documentNumber: '87654321',
    schoolId: 5,
    academicProgram: 'Gestión académica',
  })
  expect(posts[1].body).toMatchObject({ graduateId: 2, createdById: null, updatedById: null })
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

test('si falla el expediente tras crear el graduando, el reintento no lo duplica', async ({ page }) => {
  const api = await installApiMock(page, { expedientCreateFailures: 1 })
  await openNewExpedient(page)
  await fillExpedientBasics(page, 'API-REINTENTO-001')
  await page.getByRole('radio', { name: 'Registrar nuevo egresado' }).check()
  await page.getByLabel('Nombres').fill('Egresada de prueba')
  await page.getByLabel('Apellidos').fill('Apellido de prueba')
  await page.getByLabel('Escuela profesional *').selectOption('5')
  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page.getByRole('alert')).toContainText('El egresado se registró, pero el expediente no se creó')
  await expect(page.getByRole('radio', { name: 'Seleccionar egresado existente' })).toBeChecked()

  await page.getByRole('button', { name: 'Crear expediente' }).click()
  await expect(page).toHaveURL(/\/expedientes\/101\/editar$/)
  expect(api.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/graduates')).toHaveLength(1)
  expect(api.calls.filter((call) => call.method === 'POST' && call.path === '/api/v1/expedients')).toHaveLength(2)
})

test('edición carga el registro y envía todos los campos del PUT conservando metadatos', async ({ page }) => {
  const api = await installApiMock(page, {
    researchWorks: [{ id: 9, expedientId: 1, workType: 'Tesis', title: 'Título inicial' }],
  })
  await page.goto('/expedientes/1/editar')

  await expect(page.getByRole('heading', { name: 'Editar expediente TEST-001' })).toBeVisible()
  await expect(page.getByLabel('Nombres')).toHaveValue('María Elena')
  await page.getByLabel('Número de expediente').fill('TEST-001-ACTUALIZADO')
  await page.getByLabel('Título de tesis o artículo (opcional)').fill('Título actualizado')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('status')).toHaveText('Cambios guardados correctamente.')

  const expedientPut = api.calls.find((call) => call.method === 'PUT' && call.path === '/api/v1/expedients/1')
  expect(expedientPut?.body).toEqual({
    number: 'TEST-001-ACTUALIZADO',
    startDate: '2026-09-01',
    graduateId: 1,
    modalityId: 1,
    statusId: 1,
    createdById: 71,
    updatedById: 82,
  })
  expect(api.calls.some((call) => call.method === 'PUT' && call.path === '/api/v1/research-works/9')).toBe(true)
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

