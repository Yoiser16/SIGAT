/**
 * Pruebas de extremo a extremo (Playwright). Levantan su propia API (puerto 3100)
 * contra la base sigat_test y su propio frontend (puerto 5174): no tocan los
 * datos de desarrollo ni los servidores de `npm run dev`.
 */
import { defineConfig, devices } from '@playwright/test';
import { config as cargarEnv } from 'dotenv';
import os from 'node:os';
import path from 'node:path';

const envBackend =
  cargarEnv({ path: path.join('..', 'backend', '.env'), quiet: true }).parsed ?? {};
const urlPruebas = process.env.DATABASE_URL_TEST ?? envBackend.DATABASE_URL_TEST;
if (!urlPruebas) throw new Error('Defina DATABASE_URL_TEST en backend/.env');

const RUTA_STORAGE = path.join(os.tmpdir(), 'sigat-e2e-storage');
process.env.SIGAT_E2E_DATABASE_URL = urlPruebas;
process.env.SIGAT_E2E_STORAGE = RUTA_STORAGE;

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/preparar.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5174',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 800 } },
    },
  ],
  webServer: [
    {
      command: 'npm run api:e2e',
      cwd: path.join('..', 'backend'),
      url: 'http://localhost:3100/api/salud',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PORT: '3100',
        DATABASE_URL: urlPruebas,
        NODE_ENV: 'test',
        RUTA_STORAGE,
        BCRYPT_COSTO: '10',
      },
    },
    {
      command: 'npx vite --port 5174 --strictPort',
      url: 'http://localhost:5174/login',
      reuseExistingServer: false,
      timeout: 120_000,
      env: { SIGAT_API_URL: 'http://localhost:3100' },
    },
  ],
});
