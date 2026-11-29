import { defineConfig } from '@playwright/test'

const port = process.env.PLAYWRIGHT_PORT || '4173'
const pdfOffPort = process.env.PLAYWRIGHT_PDF_OFF_PORT || '4174'
const baseURL = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './tests',
  // El arranque frío de Vite/Edge puede superar 45 s; las aserciones conservan sus límites.
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      // El PDF de resoluciones está activo por defecto.
      name: 'default',
      grepInvert: /indicador apagado/,
    },
    {
      name: 'pdf-off',
      testMatch: ['**/s9-10-resolution-document.spec.ts'],
      grep: /indicador apagado/,
      use: {
        baseURL: `http://127.0.0.1:${pdfOffPort}`,
        channel: process.env.PLAYWRIGHT_CHANNEL || 'chromium',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
      },
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
      url: baseURL,
      reuseExistingServer: false,
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${pdfOffPort} --strictPort`,
      url: `http://127.0.0.1:${pdfOffPort}`,
      reuseExistingServer: false,
      env: {
        VITE_FEATURE_RESOLUTION_PDF: 'false',
      },
    },
  ],
})
