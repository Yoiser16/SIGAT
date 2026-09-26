/**
 * Archivos que genera el sistema (actas PDF y firmas PNG) en la carpeta storage/.
 * Las rutas se guardan en la base de datos de forma relativa ("actas/ACT-2026-00001.pdf").
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

/** Ruta absoluta dentro de storage/; rechaza rutas que intenten salir de la carpeta. */
export function rutaAbsoluta(relativa: string): string {
  const base = path.resolve(config.rutaStorage);
  const absoluta = path.resolve(base, relativa);
  if (!absoluta.startsWith(base + path.sep)) throw new Error(`Ruta fuera de storage: ${relativa}`);
  return absoluta;
}

export async function guardarArchivo(relativa: string, contenido: Buffer) {
  const absoluta = rutaAbsoluta(relativa);
  await mkdir(path.dirname(absoluta), { recursive: true });
  await writeFile(absoluta, contenido);
}

export function leerArchivo(relativa: string) {
  return readFile(rutaAbsoluta(relativa));
}

export async function borrarArchivo(relativa: string) {
  await rm(rutaAbsoluta(relativa), { force: true });
}
