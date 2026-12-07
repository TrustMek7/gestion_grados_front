import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { adminProfile, prepareRealSession } from './real-session';
import type { TeacherResponse, TeacherHistoryResponse } from '../src/features/docentes/api/teacher-types';

const mockTeachers: TeacherResponse[] = [
  { id: 1, documentNumber: '12345678', fullName: 'Elena Vargas', email: 'elena@unsa.edu.pe' },
  { id: 2, documentNumber: '87654321', fullName: 'Rafael Montes', email: 'rafael@unsa.edu.pe' },
];

const mockHistory: TeacherHistoryResponse[] = [
  {
    expedientId: 101,
    expedientNumber: 'EXP-2026-001',
    graduateName: 'Lucía Paredes',
    researchTitle: 'Modelo predictivo',
    schoolName: 'Ingeniería de Sistemas',
    participation: 'Asesor',
    resolutionId: 1,
    resolutionNumber: 'RES-001',
    resolutionDate: '2026-06-15',
    statusName: 'Completado',
  },
  {
    expedientId: 102,
    expedientNumber: 'EXP-2026-002',
    graduateName: 'Carlos Mendoza',
    researchTitle: 'Optimización de algoritmos',
    schoolName: 'Ingeniería Civil',
    participation: 'Presidente',
    resolutionId: 1,
    resolutionNumber: 'RES-001',
    resolutionDate: '2026-06-20',
    statusName: 'Completado',
  },
];

async function installBackend(page: Page) {
  await prepareRealSession(page);

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();

    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: { ...adminProfile, role: 'ADMIN_GT' } });
      return;
    }

    if (path === '/api/v1/teachers/directory' && method === 'GET') {
      await route.fulfill({ json: mockTeachers.map((teacher) => ({
        ...teacher, advisorCount: teacher.id === 1 ? 1 : 0, juryCount: teacher.id === 2 ? 1 : 0,
      })) });
      return;
    }

    if (path === '/api/v1/teachers' && method === 'GET') {
      await route.fulfill({ json: mockTeachers });
      return;
    }

    const singleTeacherMatch = path.match(/^\/api\/v1\/teachers\/(\d+)$/);
    if (singleTeacherMatch && method === 'GET') {
      const teacherId = Number(singleTeacherMatch[1]);
      const teacher = mockTeachers.find((t) => t.id === teacherId);
      if (teacher) {
        await route.fulfill({ json: teacher });
      } else {
        await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'Docente no encontrado', validationErrors: {} } });
      }
      return;
    }

    if (path.startsWith('/api/v1/teachers/') && path.endsWith('/history') && method === 'GET') {
      const idMatch = path.match(/\/teachers\/(\d+)\/history/);
      if (idMatch) {
        const teacherId = Number(idMatch[1]);
        const teacher = mockTeachers.find((t) => t.id === teacherId);
        if (!teacher) {
          await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'Docente no encontrado', validationErrors: {} } });
          return;
        }
        const history = mockHistory.filter((h) => {
          if (teacherId === 1 && h.participation.toLowerCase().includes('asesor')) return true;
          if (teacherId === 2 && !h.participation.toLowerCase().includes('asesor')) return true;
          return false;
        });
        await route.fulfill({ json: history });
        return;
      }
    }

    await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} } });
  });
}

test.describe('Docentes e historial (R3)', () => {
  test('un docente sin participaciones muestra el estado vacío sin alterar datos existentes', async ({ page }) => {
    await installBackend(page);
    await page.route('**/api/v1/teachers/1/history', (route) => route.fulfill({ json: [] }));
    await page.goto('/docentes/1');
    await expect(page.getByRole('heading', { name: 'Elena Vargas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sin participaciones registradas' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('0 participaciones');
  });
  test('listado real de docentes y búsqueda', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes');
    await expect(page.getByRole('heading', { name: 'Docentes' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('2 docentes encontrados');

    await page.getByLabel('Buscar docente').fill('elena');
    await expect(page.getByRole('heading', { name: 'Elena Vargas' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('1 docentes encontrados');
    await expect(page.getByRole('listitem').filter({ hasText: 'Elena Vargas' }).locator('dd')).toHaveText(['1', '0']);

    await page.getByLabel('Buscar docente').fill('');
    await expect(page.getByRole('status')).toHaveText('2 docentes encontrados');
  });

  test('catálogo vacío muestra estado vacío', async ({ page }) => {
    await installBackend(page);
    await page.route('**/api/v1/teachers/directory', (route) => route.fulfill({ json: [] }));

    await page.goto('/docentes');
    await expect(page.getByRole('status')).toHaveText('0 docentes encontrados');
    await expect(page.getByRole('heading', { name: 'No se encontraron docentes' })).toBeVisible();
  });

  test('historial con participation mixta', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes/1');
    await expect(page.getByRole('heading', { name: 'Elena Vargas' })).toBeVisible();
    await expect(page.getByRole('table')).toContainText('Asesor');
    await expect(page.getByRole('table')).toContainText('RES-001');
    await expect(page.getByRole('table')).toContainText('Lucía Paredes');

    await page.getByLabel('Participación', { exact: true }).selectOption('Jurado');
    await expect(page.getByRole('heading', { name: 'Sin participaciones para estos filtros' })).toBeVisible();

    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(page.getByRole('table')).toContainText('Asesor');
  });

  test('enlace al expediente con href correcto', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes/1');
    const expedienteLink = page.getByRole('link', { name: 'EXP-2026-001' });
    await expect(expedienteLink).toBeVisible();
    await expect(expedienteLink).toHaveAttribute('href', '/expedientes/EXP-2026-001?seccion=asignaciones');
  });

  test('enlace a la resolución', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes/1');
    const resolucionLink = page.getByRole('link', { name: 'RES-001', exact: true });
    await expect(resolucionLink).toBeVisible();
    await expect(resolucionLink).toHaveAttribute('href', '/expedientes/EXP-2026-001?seccion=resoluciones');
  });

  test('nota de alcance visible', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes/1');
    await expect(page.getByText('vigentes')).toBeVisible();
    await expect(page.getByText('sustituidas')).toBeVisible();
  });

  test('404 con mensaje y enlace al listado', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes/99999');
    await expect(page.getByRole('heading', { name: 'Docente no encontrado', level: 2 })).toBeVisible();
    await page.getByRole('link', { name: 'Volver a docentes' }).first().click();
    await expect(page).toHaveURL(/\/docentes$/);
  });

  test('error 500 con Reintentar', async ({ page }) => {
    await installBackend(page);

    await page.route('**/api/v1/teachers/directory', (route) =>
      route.fulfill({ status: 500, json: { status: 500, error: 'Server Error', message: 'Error interno del servidor' } })
    );

    await page.goto('/docentes');
    await expect(page.getByRole('alert')).toContainText('Error interno del servidor');
    await page.getByRole('button', { name: 'Reintentar' }).click();
  });

  test('error de red sin éxito falso', async ({ page }) => {
    await installBackend(page);

    await page.route('**/api/v1/teachers/directory', (route) => route.abort('failed'));

    await page.goto('/docentes');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await page.getByRole('button', { name: 'Reintentar' }).click();
  });

  test('orden global descendente por fecha', async ({ page }) => {
    await installBackend(page);

    const historyData: TeacherHistoryResponse[] = [
      {
        expedientId: 101,
        expedientNumber: 'EXP-2026-001',
        graduateName: 'Lucía Paredes',
        researchTitle: 'Modelo predictivo',
        schoolName: 'Ingeniería de Sistemas',
        participation: 'Asesor',
        resolutionId: 2,
        resolutionNumber: 'RES-002',
        resolutionDate: '2026-03-10',
        statusName: 'Completado',
      },
      {
        expedientId: 102,
        expedientNumber: 'EXP-2026-002',
        graduateName: 'Carlos Mendoza',
        researchTitle: 'Optimización de algoritmos',
        schoolName: 'Ingeniería Civil',
        participation: 'Asesor',
        resolutionId: null,
        resolutionNumber: null,
        resolutionDate: null,
        statusName: 'Completado',
      },
      {
        expedientId: 103,
        expedientNumber: 'EXP-2026-003',
        graduateName: 'Ana Torres',
        researchTitle: 'Redes neuronales',
        schoolName: 'Ingeniería de Sistemas',
        participation: 'Asesor',
        resolutionId: 1,
        resolutionNumber: 'RES-001',
        resolutionDate: '2026-06-15',
        statusName: 'Completado',
      },
      {
        expedientId: 104,
        expedientNumber: 'EXP-2026-004',
        graduateName: 'Jorge Ramírez',
        researchTitle: 'Sistemas distribuidos',
        schoolName: 'Ciencia de la Computación',
        participation: 'Asesor',
        resolutionId: 3,
        resolutionNumber: 'RES-003',
        resolutionDate: '2026-01-20',
        statusName: 'Completado',
      },
    ];

    await page.route('**/api/v1/teachers/1/history', (route) => route.fulfill({ json: historyData }));

    await page.goto('/docentes/1');
    const filas = page.locator('tbody tr');
    await expect(filas).toHaveCount(4);
    await expect(filas.nth(0)).toContainText('15 jun. 2026');
    await expect(filas.nth(1)).toContainText('10 mar. 2026');
    await expect(filas.nth(2)).toContainText('20 ene. 2026');
    await expect(filas.nth(3)).toContainText('Sin resolución registrada');
  });

  test('paginación del historial', async ({ page }) => {
    await installBackend(page);

    const sevenItems: TeacherHistoryResponse[] = Array.from({ length: 7 }, (_, i) => ({
      expedientId: 200 + i,
      expedientNumber: `EXP-2026-0${i + 10}`,
      graduateName: `Graduando ${i + 1}`,
      researchTitle: `Investigación ${i + 1}`,
      schoolName: 'Ingeniería de Sistemas',
      participation: i % 2 === 0 ? 'Asesor' : 'Presidente',
      resolutionId: 10 + i,
      resolutionNumber: `RES-0${i + 10}`,
      resolutionDate: `2026-0${Math.min(9, i + 1)}-15`,
      statusName: 'Completado',
    }));

    await page.route('**/api/v1/teachers/1/history', (route) => route.fulfill({ json: sevenItems }));

    await page.goto('/docentes/1');
    await expect(page.getByRole('status')).toContainText('7 participaciones · Página 1 de 2');
    await expect(page.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Siguiente' })).toBeEnabled();

    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect(page.getByRole('status')).toContainText('7 participaciones · Página 2 de 2');
    await expect(page.getByRole('button', { name: 'Anterior' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Siguiente' })).toBeDisabled();

    await page.getByRole('button', { name: 'Anterior' }).click();
    await expect(page.getByRole('status')).toContainText('7 participaciones · Página 1 de 2');
  });

  test('filtro de escuela no existe', async ({ page }) => {
    await installBackend(page);

    await page.goto('/docentes');
    await expect(page.getByLabel('Escuela del docente')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Limpiar filtros' })).toBeVisible();
  });
});
