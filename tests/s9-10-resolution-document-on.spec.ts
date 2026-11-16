// tests/s9-10-resolution-document-on.spec.ts
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { adminProfile, prepareRealSession } from './real-session';
import type { ResolutionResponse } from '../src/features/resoluciones/api/resolution-types';

// ---------------------------------------------------------------------------
// Helper to install backend mocks. It creates a minimal set of data and the
// routes needed for the PDF‑on indicator tests.
// ---------------------------------------------------------------------------
let testResolutions: ResolutionResponse[] = [];
async function installBackend(page: Page, customResolutions: ResolutionResponse[] | null = null) {
  testResolutions = customResolutions !== null ? [...customResolutions] : [];
  await prepareRealSession(page);

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();

    // auth
    if (path === '/api/v1/auth/me') {
      await route.fulfill({ json: { ...adminProfile, role: 'ADMIN_GT' } });
      return;
    }
    // expediente list (only one for the test)
    if (path === '/api/v1/expedients/search') {
      await route.fulfill({ json: [{
        id: 1,
        number: 'EXP-2026-001',
        graduateId: 1,
        graduateName: 'Ana Quispe Mamani',
        schoolId: 5,
        schoolName: 'Ingeniería de Sistemas',
        academicProgram: 'Sistemas',
        modalityId: 1,
        modalityName: 'Tesis',
        statusId: 2,
        statusName: 'En trámite',
        researchTitle: 'Modelo predictivo',
        defenseDate: null,
        defenseResult: null,
        updatedAt: '2026-10-01T14:30:00',
        createdByName: 'Admin S9',
        updatedByName: 'Admin S9',
      }] });
      return;
    }
    // expediente detail – includes the mock resolutions array
    if (path === '/api/v1/expedients/1/detail') {
      await route.fulfill({ json: {
        summary: {
          id: 1,
          number: 'EXP-2026-001',
          graduateId: 1,
          graduateName: 'Ana Quispe Mamani',
          schoolId: 5,
          schoolName: 'Ingeniería de Sistemas',
          academicProgram: 'Sistemas',
          modalityId: 1,
          modalityName: 'Tesis',
          statusId: 2,
          statusName: 'En trámite',
          researchTitle: 'Modelo predictivo',
          defenseDate: null,
          defenseResult: null,
          updatedAt: '2026-10-01T14:30:00',
          createdByName: 'Admin S9',
          updatedByName: 'Admin S9',
        },
        resolutions: testResolutions.map(r => ({
          id: r.id,
          number: r.number,
          date: r.resolutionDate,
          type: r.resolutionType,
          fileUrl: r.fileUrl,
        })),
        advisor: null,
        jury: [],
        draws: [],
        defense: null,
      } });
      return;
    }
    // list resolutions
    if (path === '/api/v1/resolutions' && method === 'GET') {
      await route.fulfill({ json: testResolutions });
      return;
    }
    // create resolution – returns the created object with id 20
    if (path === '/api/v1/resolutions' && method === 'POST') {
      const body = request.postDataJSON() as ResolutionResponse;
      const created: ResolutionResponse = {
        id: 20,
        expedientId: body.expedientId ?? 1,
        number: body.number,
        resolutionDate: body.resolutionDate ?? null,
        resolutionType: body.resolutionType ?? null,
        fileUrl: body.fileUrl ?? null,
      };
      testResolutions.push(created);
      await route.fulfill({ status: 201, json: created });
      return;
    }
    // get a single resolution (used by the UI after creation)
    if (path === '/api/v1/resolutions/20' && method === 'GET') {
      const found = testResolutions.find(r => r.id === 20);
      await route.fulfill({ json: found ?? testResolutions[0] ?? {} });
      return;
    }
    // upload PDF – default success (will be overridden in specific tests)
    if (path === '/api/v1/resolutions/20/document' && method === 'POST') {
      const found = testResolutions.find(r => r.id === 20);
      if (found) {
        found.fileUrl = 'https://example.test/updated-file.pdf';
      }
      await route.fulfill({ status: 200, json: { ...(found ?? {}), fileUrl: 'https://example.test/updated-file.pdf' } });
      return;
    }
    // fallback 404
    await route.fulfill({ status: 404, json: { status: 404, error: 'Not Found', message: 'No encontrado', validationErrors: {} } });
  });
}

async function openResolutionForm(page: Page) {
  await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones');
  await page.getByRole('button', { name: 'Nueva resolución', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Registrar resolución', exact: true })).toBeVisible();
}

// ---------------------------------------------------------------------------
// Tests – PDF indicator ON
// ---------------------------------------------------------------------------

test.describe('PDF de resoluciones – indicador encendido', () => {
  test('aparece el control de subida', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await expect(page.locator('input[type="file"]#resolution-pdf')).toHaveCount(1);
  });

  test('crear resolución + PDF válido', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await page.getByLabel('Expediente', { exact: true }).selectOption('1');
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-ON-001');
    const fileInput = page.locator('input[type="file"]#resolution-pdf');
    await fileInput.setInputFiles({ name: 'file.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/v1/resolutions/20/document') && r.status() === 200),
      page.getByRole('button', { name: 'Guardar resolución', exact: true }).click(),
    ]);
    const bodyBuffer = await response.request().postDataBuffer();
    expect(bodyBuffer).not.toBeNull();
    // Checks that the multipart payload contains the expected filename and mime type
    expect(bodyBuffer!.includes('file.pdf')).toBeTruthy();
    expect(bodyBuffer!.includes('application/pdf')).toBeTruthy();
    // UI must show the new resolution and fileUrl in the list
    await expect(page.getByText('https://example.test/updated-file.pdf')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver documento', exact: true })).toBeVisible();
  });

  test('subida con error 400 muestra mensaje y conserva resolución', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await page.getByLabel('Expediente', { exact: true }).selectOption('1');
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-ERR-400');
    const fileInput = page.locator('input[type="file"]#resolution-pdf');
    await fileInput.setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('bad') });
    // force 400 on document upload
    await page.route('**/api/v1/resolutions/20/document', route => route.fulfill({ status: 400, json: { message: 'Bad Request' } }));
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('RES-ERR-400');
    // resolution stays in list after reload
    await page.reload();
    await expect(page.getByText('RES-ERR-400')).toBeVisible();
  });

  test('subida con error 404 muestra mensaje y conserva resolución', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await page.getByLabel('Expediente', { exact: true }).selectOption('1');
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-ERR-404');
    const fileInput = page.locator('input[type="file"]#resolution-pdf');
    await fileInput.setInputFiles({ name: 'missing.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
    await page.route('**/api/v1/resolutions/20/document', route => route.fulfill({ status: 404, json: { message: 'Not Found' } }));
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('RES-ERR-404');
    await page.reload();
    await expect(page.getByText('RES-ERR-404')).toBeVisible();
  });

  test('subida con error 500 muestra mensaje y conserva resolución', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await page.getByLabel('Expediente', { exact: true }).selectOption('1');
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-ERR-500');
    const fileInput = page.locator('input[type="file"]#resolution-pdf');
    await fileInput.setInputFiles({ name: 'oops.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
    await page.route('**/api/v1/resolutions/20/document', route => route.fulfill({ status: 500, json: { message: 'Server error' } }));
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('RES-ERR-500');
    await page.reload();
    await expect(page.getByText('RES-ERR-500')).toBeVisible();
  });

  test('red caída durante subida muestra mensaje y conserva resolución', async ({ page }) => {
    await installBackend(page);
    await openResolutionForm(page);
    await page.getByLabel('Expediente', { exact: true }).selectOption('1');
    await page.getByRole('textbox', { name: 'Número de resolución' }).fill('RES-NET');
    const fileInput = page.locator('input[type="file"]#resolution-pdf');
    await fileInput.setInputFiles({ name: 'net.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
    // abort the request to simulate network failure
    await page.route('**/api/v1/resolutions/20/document', route => route.abort('failed'));
    await page.getByRole('button', { name: 'Guardar resolución', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('RES-NET');
    await page.reload();
    await expect(page.getByText('RES-NET')).toBeVisible();
  });

  test('ver documento refresca detalle y usa nuevo enlace', async ({ page }) => {
    // start with a resolution that has an old fileUrl
    const initial: ResolutionResponse[] = [{
      id: 20,
      expedientId: 1,
      number: 'RES-VIEW',
      resolutionDate: null,
      resolutionType: null,
      fileUrl: 'https://example.test/old-file.pdf',
    }];
    await installBackend(page, initial);
    // mock GET of the single resolution to return a NEW fileUrl before the user clicks
    await page.route('**/api/v1/resolutions/20', route => route.fulfill({
      status: 200,
      json: { ...initial[0], fileUrl: 'https://example.test/new-file.pdf' },
    }));

    await page.addInitScript(() => {
      ;(window as unknown as { __opened: unknown[] }).__opened = [];
      window.open = (...args: unknown[]) => {
        ;(window as unknown as { __opened: unknown[] }).__opened.push(args);
        return null;
      };
    });

    await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones');
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click();

    const opened = await page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened);
    expect(opened).toEqual([
      ['https://example.test/new-file.pdf', '_blank', 'noopener,noreferrer'],
    ]);
  });

  test('fileUrl con javascript: no abre y avisa al usuario', async ({ page }) => {
    let popups = 0;
    page.on('popup', () => { popups++; });

    const malicious: ResolutionResponse[] = [{
      id: 20,
      expedientId: 1,
      number: 'RES-JS',
      resolutionDate: null,
      resolutionType: null,
      fileUrl: 'javascript:alert(1)',
    }];
    await installBackend(page, malicious);

    await page.addInitScript(() => {
      ;(window as unknown as { __opened: unknown[] }).__opened = [];
      window.open = (...args: unknown[]) => {
        ;(window as unknown as { __opened: unknown[] }).__opened.push(args);
        return null;
      };
    });

    await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones');
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click();

    await expect(page.getByRole('alert')).toContainText('esquema no permitido');
    const opened = await page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened);
    expect(opened).toEqual([]);
    expect(popups).toBe(0);
  });
});

test.describe('PDF almacenado en el backend', () => {
  test('se descarga con Authorization y no se abre como enlace público', async ({ page }) => {
    const stored: ResolutionResponse[] = [{
      id: 20,
      expedientId: 1,
      number: 'RES/STORED',
      resolutionDate: null,
      resolutionType: null,
      fileUrl: 'http://localhost:8080/api/v1/resolutions/20/document',
    }];
    await installBackend(page, stored);
    await page.route('**/api/v1/resolutions/20', route => route.fulfill({ json: stored[0] }));
    let headers: Record<string, string> = {};
    await page.route('**/api/v1/resolutions/20/document', route => {
      headers = route.request().headers();
      return route.fulfill({ status: 200, contentType: 'application/pdf', body: Buffer.from('%PDF-1.7\n%%EOF') });
    });
    await page.addInitScript(() => {
      ;(window as unknown as { __opened: unknown[] }).__opened = [];
      window.open = (...args: unknown[]) => {
        ;(window as unknown as { __opened: unknown[] }).__opened.push(args);
        return null;
      };
    });
    await page.goto('/expedientes/EXP-2026-001?seccion=resoluciones');
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('RES-STORED.pdf');
    expect(headers.authorization).toMatch(/^Bearer /);
    expect(headers.accept).toBe('application/pdf');
    expect(await page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened)).toEqual([]);

    await page.route('**/api/v1/resolutions/20/document', route => route.fulfill({ status: 500, json: { message: 'x' } }));
    await page.getByRole('button', { name: 'Ver documento', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('No se pudo descargar el PDF almacenado');
  });
});
