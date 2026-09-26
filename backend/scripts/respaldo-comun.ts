/** Utilidades compartidas por los scripts de respaldo y restauración (RNF-04). */
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

export function conexion(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    puerto: u.port || '5432',
    usuario: decodeURIComponent(u.username),
    contrasena: decodeURIComponent(u.password),
    base: u.pathname.replace(/^\//, ''),
  };
}

/**
 * Ruta de pg_dump o pg_restore. Usa PG_BIN si está definida; si no, busca la versión
 * más reciente instalada en C:\Program Files\PostgreSQL\<versión>\bin; si no, el PATH.
 */
export function binarioPostgres(nombre: 'pg_dump' | 'pg_restore') {
  const ejecutable = process.platform === 'win32' ? `${nombre}.exe` : nombre;
  if (process.env.PG_BIN) return path.join(process.env.PG_BIN, ejecutable);
  const raiz = 'C:\\Program Files\\PostgreSQL';
  if (process.platform === 'win32' && existsSync(raiz)) {
    const versiones = readdirSync(raiz)
      .filter((v) => existsSync(path.join(raiz, v, 'bin', ejecutable)))
      .sort((a, b) => Number(b) - Number(a));
    if (versiones.length) return path.join(raiz, versiones[0], 'bin', ejecutable);
  }
  return ejecutable;
}

export function carpetaRespaldos(raizProyecto: string) {
  return path.resolve(process.env.RUTA_RESPALDOS ?? path.join(raizProyecto, 'respaldos'));
}
