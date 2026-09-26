import { config as cargarEnv } from 'dotenv';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Las pruebas usan SIEMPRE la base sigat_test (DATABASE_URL_TEST), nunca la de desarrollo.
const env = cargarEnv({ path: '.env', quiet: true }).parsed ?? {};
const urlPruebas = process.env.DATABASE_URL_TEST ?? env.DATABASE_URL_TEST;
if (!urlPruebas)
  throw new Error('Defina DATABASE_URL_TEST en backend/.env para ejecutar las pruebas.');

const variables = {
  ...env,
  NODE_ENV: 'test',
  DATABASE_URL: urlPruebas,
  JWT_SECRETO: env.JWT_SECRETO ?? 'secreto-de-pruebas',
  BCRYPT_COSTO: '10',
  RUTA_STORAGE: path.join(os.tmpdir(), 'sigat-pruebas-storage'),
  // Las pruebas no dependen de un servidor SMTP: el correo de alertas se guarda como .eml.
  SMTP_DESACTIVADO: 'true',
};

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['tests/preparar-base.ts'],
    env: variables,
    // Todas las pruebas comparten la misma base de datos: se ejecutan una tras otra.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
    include: ['tests/**/*.test.ts'],
  },
});
