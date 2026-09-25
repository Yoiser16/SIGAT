/**
 * Deja la base de datos de pruebas (sigat_test) en un estado conocido:
 * 1. Aplica las migraciones pendientes.
 * 2. Vacía todas las tablas con TRUNCATE (el trigger de la bitácora solo bloquea
 *    UPDATE y DELETE fila a fila, no TRUNCATE).
 * 3. Carga la semilla base.
 *
 * La usan las pruebas de Vitest (globalSetup) y las de Playwright.
 * Uso directo: npm run db:reiniciar-pruebas (desde backend/).
 */
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function reiniciarBasePruebas(url: string, rutaStorage?: string) {
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error(
      `Por seguridad, solo se reinician bases cuyo nombre termina en _test (recibido: ${url}).`,
    );
  }
  execSync('npx prisma migrate deploy', {
    cwd: raiz,
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: url },
  });

  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  const { rows } = await cliente.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (rows.length) {
    await cliente.query(
      `TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
    );
  }
  await cliente.end();
  if (rutaStorage) rmSync(rutaStorage, { recursive: true, force: true });

  process.env.DATABASE_URL = url;
  const { ejecutarSemilla } = await import('../prisma/seed.js');
  const { prisma } = await import('../src/shared/prisma.js');
  await ejecutarSemilla(prisma, { silencioso: true });
  await prisma.$disconnect();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('Defina DATABASE_URL_TEST en backend/.env');
  await reiniciarBasePruebas(url, process.env.RUTA_STORAGE);
  console.log('✔ Base de pruebas reiniciada con la semilla.');
}
