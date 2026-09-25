/**
 * Preparación global de las pruebas (se ejecuta una vez antes de todos los archivos):
 * migra, vacía y siembra la base sigat_test. Ver scripts/reiniciar-base-pruebas.ts.
 */
import type { TestProject } from 'vitest/node';
import { reiniciarBasePruebas } from '../scripts/reiniciar-base-pruebas.js';

export default async function preparar(proyecto: TestProject) {
  const env = proyecto.config.env as Record<string, string>;
  Object.assign(process.env, env);
  await reiniciarBasePruebas(env.DATABASE_URL, env.RUTA_STORAGE);
}
