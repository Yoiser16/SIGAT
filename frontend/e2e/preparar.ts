import { execSync } from 'node:child_process';
import path from 'node:path';

/** Antes de las pruebas E2E: base sigat_test limpia y con la semilla. */
export default function preparar() {
  execSync('npm run db:reiniciar-pruebas', {
    cwd: path.join(process.cwd(), '..', 'backend'),
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL_TEST: process.env.SIGAT_E2E_DATABASE_URL,
      RUTA_STORAGE: process.env.SIGAT_E2E_STORAGE,
    },
  });
}
