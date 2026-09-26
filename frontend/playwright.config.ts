/**
 * Pruebas de extremo a extremo (Playwright). Levantan su propia API (puerto 3100)
 * contra la base sigat_test y el frontend compilado para producción (vite build +
 * preview, puerto 5174): no tocan los datos de desarrollo ni los servidores de
 * `npm run dev`, y miden el rendimiento como lo vería el usuario (RNF-03).
 */
import { defineConfig, devices } from '@playwright/test';
import { config as cargarEnv } from 'dotenv';
import os from 'node:os';
import path from 'node:path';
import { VIDEO_QR } from './e2e/constantes';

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
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5174',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'escritorio',
      testIgnore: /camara\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 800 } },
    },
    {
      // Cámara simulada: Chrome lee el video VIDEO_QR como si fuera la cámara trasera.
      name: 'camara',
      testMatch: /camara\.spec\.ts/,
      dependencies: ['escritorio'],
      use: {
        ...devices['Pixel 7'],
        permissions: ['camera'],
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            `--use-file-for-fake-video-capture=${VIDEO_QR}`,
          ],
        },
      },
    },
  ],
  webServer: [
    {
      command: 'npm run api:e2e',
      cwd: path.join('..', 'backend'),
      url: 'http://localhost:3100/api/salud',
      reuseExistingServer: false,
      timeout: 300_000, // el equipo de desarrollo es lento cuando está cargado
      env: {
        PORT: '3100',
        DATABASE_URL: urlPruebas,
        NODE_ENV: 'test',
        RUTA_STORAGE,
        BCRYPT_COSTO: '10',
        URL_PUBLICA: 'http://localhost:5174',
        // Sin servidor SMTP ni tarea de las 07:00: el correo de alertas se guarda como .eml.
        SMTP_DESACTIVADO: 'true',
        ALERTAS_DIARIAS: 'false',
      },
    },
    {
      command: 'npx vite build && npx vite preview --port 5174 --strictPort',
      url: 'http://localhost:5174/login',
      reuseExistingServer: false,
      timeout: 300_000,
      env: { SIGAT_API_URL: 'http://localhost:3100' },
    },
  ],
});
