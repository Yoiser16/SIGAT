/**
 * RNF-04: copia de seguridad de SIGAT.
 *   npm run respaldo
 * Crea la carpeta respaldos/AAAA-MM-DD_HHmm/ (en la raíz del proyecto, o en RUTA_RESPALDOS) con:
 *   - sigat.dump   base de datos completa (pg_dump, formato personalizado)
 *   - storage/     actas, firmas, fotos, importaciones y correos
 *   - respaldo.json  datos del respaldo (fecha, tamaño, tablas)
 * Conserva los últimos RESPALDOS_A_CONSERVAR (14 por defecto) y borra los más antiguos.
 * Para programarlo cada día, vea README §9 (Programador de tareas de Windows).
 */
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/shared/config.js';
import { binarioPostgres, conexion, carpetaRespaldos } from './respaldo-comun.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const marca = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Bogota',
  dateStyle: 'short',
  timeStyle: 'short',
})
  .format(new Date())
  .replace(' ', '_')
  .replace(':', '');

const base = carpetaRespaldos(raiz);
const destino = path.join(base, marca);
mkdirSync(destino, { recursive: true });

const c = conexion(config.databaseUrl);
console.log(`Respaldando la base «${c.base}» en ${destino} …`);
execFileSync(
  binarioPostgres('pg_dump'),
  [
    '-h',
    c.host,
    '-p',
    c.puerto,
    '-U',
    c.usuario,
    '-F',
    'c',
    '-f',
    path.join(destino, 'sigat.dump'),
    c.base,
  ],
  { stdio: 'inherit', env: { ...process.env, PGPASSWORD: c.contrasena } },
);

const storage = path.resolve(config.rutaStorage);
if (existsSync(storage)) {
  cpSync(storage, path.join(destino, 'storage'), { recursive: true });
}

const tamano = statSync(path.join(destino, 'sigat.dump')).size;
writeFileSync(
  path.join(destino, 'respaldo.json'),
  JSON.stringify(
    {
      fecha: new Date().toISOString(),
      base: c.base,
      bytesBase: tamano,
      storage: existsSync(storage),
    },
    null,
    2,
  ),
);
console.log(`✔ Respaldo creado: ${destino} (base: ${(tamano / 1024 / 1024).toFixed(2)} MB)`);

// Rotación: conserva los N más recientes.
const conservar = Number(process.env.RESPALDOS_A_CONSERVAR ?? 14);
const carpetas = readdirSync(base)
  .filter((n) => /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(n))
  .sort()
  .reverse();
for (const vieja of carpetas.slice(conservar)) {
  rmSync(path.join(base, vieja), { recursive: true, force: true });
  console.log(`  Respaldo antiguo eliminado: ${vieja}`);
}
