/**
 * RNF-04: restauración de un respaldo creado con `npm run respaldo`.
 *   npm run restaurar -- 2026-09-26_0700            (restaura en la base de .env)
 *   npm run restaurar -- 2026-09-26_0700 --si        (sin preguntar)
 * Reemplaza TODO el contenido de la base y de la carpeta storage/ por el del respaldo.
 * Antes de restaurar, detenga SIGAT (npm run dev).
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { config } from '../src/shared/config.js';
import { binarioPostgres, carpetaRespaldos, conexion } from './respaldo-comun.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const base = carpetaRespaldos(raiz);
const [nombre, ...opciones] = process.argv.slice(2);

if (!nombre) {
  const disponibles = existsSync(base) ? readdirSync(base).sort().reverse() : [];
  console.log('Uso: npm run restaurar -- <carpeta del respaldo>');
  console.log(
    disponibles.length ? `Respaldos disponibles en ${base}:` : `No hay respaldos en ${base}.`,
  );
  for (const d of disponibles) console.log(`  ${d}`);
  process.exit(1);
}

const origen = path.resolve(base, nombre);
if (!existsSync(path.join(origen, 'sigat.dump'))) {
  console.error(`✖ No se encontró ${path.join(origen, 'sigat.dump')}`);
  process.exit(1);
}

const c = conexion(config.databaseUrl);
if (!opciones.includes('--si')) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(
    `Se reemplazará TODO el contenido de la base «${c.base}» y de storage/ por el respaldo ${nombre}. ¿Continuar? (escriba SI): `,
  );
  rl.close();
  if (r.trim().toUpperCase() !== 'SI') {
    console.log('Restauración cancelada.');
    process.exit(0);
  }
}

console.log(`Restaurando la base «${c.base}» …`);
execFileSync(
  binarioPostgres('pg_restore'),
  [
    '-h',
    c.host,
    '-p',
    c.puerto,
    '-U',
    c.usuario,
    '-d',
    c.base,
    '--clean',
    '--if-exists',
    '--no-owner',
    '--single-transaction',
    path.join(origen, 'sigat.dump'),
  ],
  { stdio: 'inherit', env: { ...process.env, PGPASSWORD: c.contrasena } },
);

const storageRespaldo = path.join(origen, 'storage');
if (existsSync(storageRespaldo)) {
  const storage = path.resolve(config.rutaStorage);
  // La carpeta actual no se borra: se renombra por si hay que volver atrás.
  if (existsSync(storage)) {
    const apartada = `${storage}-antes-de-restaurar-${Date.now()}`;
    renameSync(storage, apartada);
    console.log(`  La carpeta storage actual quedó en ${apartada}`);
  }
  cpSync(storageRespaldo, storage, { recursive: true });
}
console.log(`✔ Restauración completa desde ${origen}`);
