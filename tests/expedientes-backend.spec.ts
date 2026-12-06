import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Prueba de contrato: las respuestas replican exactamente ExpedientApiModels.Summary del backend.
const summary = (overrides: Record<string, unknown>) => ({
  id: 1, number: 'EXP-2026-001', startDate: '2026-03-10', graduateId: 1, graduateName: 'Ana Quispe Mamani',
  documentNumber: '70123456', schoolId: 5, schoolName: 'Ingeniería de Sistemas', academicProgram: 'Sistemas',
  modalityId: 1, modalityName: 'Tesis', statusId: 2, statusName: 'En trámite',
  researchTitle: 'Modelo predictivo de deserción', defenseDate: '2026-09-30', defenseResult: 'Pendiente',
  updatedAt: '2026-10-01T14:30:00.123456', ...overrides,
})

const detail = (value: ReturnType<typeof summary>) => ({
  summary: value,
  resolutions: [],
  advisor: null,
  jury: [],
  draws: [],
  defense: null,
})

const catalogs = {
  schools: [{ id: 5, name: 'Ingeniería de Sistemas', active: true }],
  modalities: [{ id: 1, name: 'Tesis', active: true }],
  statuses: [
    { id: 2, name: 'En trámite', active: true },
    { id: 3, name: 'Observado', active: true },
  ],
}

const emptyDashboard = {
  total: 0,
  active: 0,
  observed: 0,
  defended: 0,
  statusDistribution: {},
  upcomingDefenses: [],
  recentExpedients: [],
}

interface RecordedRequest {
  method: string
  path: string
  url: string
  body?: unknown
}

interface BackendFixture {
  search?: { body: unknown; status?: number }
  list?: { body: unknown; status?: number }
  detail?: unknown
  patchStatus?: { body: unknown; status?: number; network?: boolean }
}

async function openBackend(page: Page, fixture: BackendFixture) {
  const requests: RecordedRequest[] = []
  await page.addInitScript(() => {
    sessionStorage.setItem('unsa.e2e-backend', '1')
    sessionStorage.setItem('unsa.auth-token', 'token-de-prueba')
  })
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const method = request.method()
    const body = method === 'GET' ? undefined : request.postDataJSON()
    requests.push({ method, path, url: request.url(), ...(body === undefined ? {} : { body }) })

    const json = (value: unknown, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(value),
    })

    if (path === '/api/v1/auth/me') return json({ id: 1, fullName: 'Administrativo QA', email: 'qa@unsa.edu.pe', role: 'ADMIN_GT', active: true })
    if (path === '/api/v1/dashboard') return json(emptyDashboard)
    if (path === '/api/v1/catalogs/schools') return json(catalogs.schools)
    if (path === '/api/v1/catalogs/degree-modalities') return json(catalogs.modalities)
    if (path === '/api/v1/catalogs/expedient-statuses') return json(catalogs.statuses)

    if (path === '/api/v1/expedients/search') {
      if (!fixture.search) return json({ message: 'No configurado' }, 404)
      return json(fixture.search.body, fixture.search.status)
    }
    if (path === '/api/v1/expedients' && method === 'GET') {
      if (!fixture.list) return json({ message: 'No configurado' }, 404)
      return json(fixture.list.body, fixture.list.status)
    }
    if (/^\/api\/v1\/expedients\/\d+\/detail$/.test(path)) {
      if (fixture.detail === undefined) return json({ message: 'No configurado' }, 404)
      return json(fixture.detail)
    }
    if (/^\/api\/v1\/expedients\/\d+\/status$/.test(path) && method === 'PATCH') {
      if (!fixture.patchStatus) return json({ message: 'No configurado' }, 404)
      if (fixture.patchStatus.network) return route.abort('failed')
      return json(fixture.patchStatus.body, fixture.patchStatus.status)
    }

    return json({ message: 'No encontrado' }, 404)
  })
  await page.goto('/login')
  await expect(page).toHaveURL(/\/inicio$/)
  await page.goto('/expedientes')
  return requests
}

const expedientRequests = (requests: RecordedRequest[]) =>
  requests.filter((request) => request.path.startsWith('/api/v1/expedients'))

test('el listado usa una sola petición a /expedients/search y muestra datos del servidor', async ({ page }) => {
  const requests = await openBackend(page, {
    search: {
      body: [
        summary({}),
        summary({ id: 2, number: 'EXP-2026-002', graduateName: 'Luis Condori', documentNumber: null, researchTitle: null, defenseDate: null, defenseResult: null, statusName: 'Observado', statusId: 3, updatedAt: null }),
      ],
    },
  })
  await expect(page.getByText('Datos del servidor.')).toBeVisible()
  await expect(page.getByText('2 registros', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  await expect(page.getByText('Ana Quispe Mamani')).toBeVisible()
  await expect(page.getByText('Modelo predictivo de deserción')).toBeVisible()
  await expect(page.getByText('Luis Condori')).toBeVisible()
  // Solo el listado completo, sin /detail por fila ni consultas antes de iniciar sesión.
  // El arranque de desarrollo repite el efecto por StrictMode; se comparan las rutas únicas.
  expect([...new Set(expedientRequests(requests).map((request) => request.path))]).toEqual(['/api/v1/expedients/search'])
})

test('el listado envía a /search solo filtros activos y no manda parámetros vacíos', async ({ page }) => {
  const requests = await openBackend(page, { search: { body: [summary({})] } })
  await page.getByLabel('Buscar expediente').fill(' EXP-001 ')
  await page.getByLabel('Escuela profesional').selectOption('Ingeniería de Sistemas')
  await page.getByLabel('Modalidad').selectOption('Tesis')
  await page.getByLabel('Estado').selectOption('En trámite')
  await page.getByLabel('Año de ingreso').selectOption('2026')

  await expect.poll(() => {
    const latestRequest = requests.filter((request) => request.path === '/api/v1/expedients/search').at(-1)
    return latestRequest ? new URL(latestRequest.url).searchParams.get('year') : null
  }).toBe('2026')
  const latest = requests.filter((request) => request.path === '/api/v1/expedients/search').at(-1)
  expect(latest).toBeDefined()
  const queried = new URL(latest!.url)
  expect(Object.fromEntries(queried.searchParams.entries())).toEqual({
    search: 'EXP-001', schoolId: '5', modalityId: '1', statusId: '2', year: '2026',
  })
})

test('conserva coincidencias del servidor por asesor y resolución ausentes en el resumen', async ({ page }) => {
  const requests = await openBackend(page, { search: { body: [summary({})] } })
  const input = page.getByRole('searchbox', { name: 'Buscar expediente' })
  for (const term of ['Lucía Salazar', 'RES-2026-004']) {
    await input.fill(term)
    await expect.poll(() => requests.some((request) =>
      new URL(request.url).searchParams.get('search') === term)).toBe(true)
    await expect(page.getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  }
})

test('muestra expedientes con catálogos desconocidos usando los nombres del servidor o un valor neutro', async ({ page }) => {
  await openBackend(page, {
    search: {
      body: [
        summary({}),
        summary({ id: 3, number: 'EXP-2026-003', schoolId: null, schoolName: null, statusId: null, statusName: null }),
      ],
    },
  })
  await expect(page.getByText('2 registros', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'EXP-2026-003', exact: true })).toBeVisible()
  await expect(page.getByText('Sin escuela')).toBeVisible()
  await expect(page.getByText('Sin estado')).toBeVisible()
  await expect(page.getByText(/no se muestra/)).toHaveCount(0)
})

test('si /search falla con 500 carga el listado y los detalles como respaldo', async ({ page }) => {
  const first = summary({})
  const requests = await openBackend(page, {
    search: { body: { message: 'function lower(bytea) does not exist' }, status: 500 },
    list: { body: [{ id: 1, number: 'EXP-2026-001', startDate: '2026-03-10', graduateId: 1, modalityId: 1, statusId: 2, createdById: null, updatedById: null }] },
    detail: detail(first),
  })

  await expect(page.getByText('Datos del servidor.')).toBeVisible()
  await expect(page.getByText('1 registros', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'EXP-2026-001', exact: true })).toBeVisible()
  expect([...new Set(expedientRequests(requests).map(({ method, path }) => `${method} ${path}`))]).toEqual([
    'GET /api/v1/expedients/search',
    'GET /api/v1/expedients',
    'GET /api/v1/expedients/1/detail',
  ])
})

test('si el servidor falla se avisa, se permite reintentar y no se muestran datos DEMO', async ({ page }) => {
  await openBackend(page, {
    search: { body: { message: 'Error interno' }, status: 500 },
    list: { body: { message: 'Error interno' }, status: 500 },
  })
  await expect(page.getByText('Error interno').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^DEMO-/ })).toHaveCount(0)
})

test('cambia el estado contra PATCH /status y refleja el resumen devuelto', async ({ page }) => {
  const initial = summary({})
  const updated = summary({ statusId: 3, statusName: 'Observado' })
  const requests = await openBackend(page, {
    search: { body: [initial] },
    detail: detail(initial),
    patchStatus: { body: updated },
  })

  await page.getByRole('link', { name: 'EXP-2026-001', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cambiar estado' })).toBeVisible()
  const searchCountBeforePatch = expedientRequests(requests).filter((request) => request.method === 'GET' && request.path === '/api/v1/expedients/search').length
  await page.getByLabel('Nuevo estado').selectOption({ label: 'Observado' })
  await page.getByRole('button', { name: 'Confirmar cambio' }).click()

  await expect(page.getByRole('status')).toContainText('Estado actualizado a «Observado».')
  await expect(page.getByRole('definition').filter({ hasText: 'Observado' })).toBeVisible()
  await expect.poll(() => expedientRequests(requests).filter((request) => request.method === 'GET' && request.path === '/api/v1/expedients/search').length).toBeGreaterThan(searchCountBeforePatch)
  const patch = expedientRequests(requests).find((request) => request.method === 'PATCH')
  expect(patch?.path).toBe('/api/v1/expedients/1/status')
  expect(patch?.body).toEqual({ statusId: 3 })
})

test('un rechazo del PATCH conserva el estado anterior y muestra el error', async ({ page }) => {
  const initial = summary({})
  const requests = await openBackend(page, {
    search: { body: [initial] },
    detail: detail(initial),
    patchStatus: { body: { status: 400, error: 'Bad Request', message: 'Datos inválidos', validationErrors: {} }, status: 400 },
  })
  await page.getByRole('link', { name: 'EXP-2026-001', exact: true }).click()
  await page.getByLabel('Nuevo estado').selectOption({ label: 'Observado' })
  await page.getByRole('button', { name: 'Confirmar cambio' }).click()
  await expect(page.getByRole('alert')).toContainText('Datos inválidos')
  await expect(page.getByRole('definition').filter({ hasText: 'En trámite' })).toBeVisible()
  await expect(page.getByText(/Estado actualizado a/)).toHaveCount(0)
  expect(expedientRequests(requests).filter((request) => request.method === 'PATCH')).toHaveLength(1)
})

test('un error 5xx o de red del PATCH no muestra éxito', async ({ page }) => {
  const initial = summary({})
  const fixture: BackendFixture = {
    search: { body: [initial] }, detail: detail(initial),
    patchStatus: { body: { status: 500, error: 'Internal Server Error', message: 'Fallo de estado', validationErrors: {} }, status: 500 },
  }
  const requests = await openBackend(page, fixture)
  await page.getByRole('link', { name: 'EXP-2026-001', exact: true }).click()
  await page.getByLabel('Nuevo estado').selectOption({ label: 'Observado' })
  await page.getByRole('button', { name: 'Confirmar cambio' }).click()
  await expect(page.getByRole('alert')).toContainText('Fallo de estado')
  await expect(page.getByRole('definition').filter({ hasText: 'En trámite' })).toBeVisible()
  await expect(page.getByText(/Estado actualizado a/)).toHaveCount(0)

  fixture.patchStatus = { body: {}, network: true }
  await page.getByRole('button', { name: 'Confirmar cambio' }).click()
  await expect(page.getByRole('alert')).toContainText('No se pudo conectar con el servidor')
  await expect(page.getByRole('definition').filter({ hasText: 'En trámite' })).toBeVisible()
  await expect(page.getByText(/Estado actualizado a/)).toHaveCount(0)
  expect(expedientRequests(requests).filter((request) => request.method === 'PATCH')).toHaveLength(2)
})
