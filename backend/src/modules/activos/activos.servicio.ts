import type { EstadoActivo, Prisma } from '../../generated/prisma/client.js';
import type { Db, Transaccion } from '../../shared/prisma.js';

/** Estados de los activos retirados: salen de los listados por defecto (§5.2). */
export const ESTADOS_RETIRADOS: EstadoActivo[] = ['DADO_DE_BAJA', 'DEVUELTO_PROVEEDOR'];

/** Formato del código: ALT-{PREFIJO}-{consecutivo de 4 dígitos}. */
export function formatearCodigo(prefijo: string, consecutivo: number): string {
  return `ALT-${prefijo}-${String(consecutivo).padStart(4, '0')}`;
}

/**
 * Reserva `cantidad` consecutivos de la categoría y devuelve los códigos.
 *
 * El UPDATE ... SET ultimoConsecutivo = ultimoConsecutivo + n bloquea la fila de la
 * categoría hasta que termina la transacción. Si dos técnicos registran activos a la
 * vez, el segundo espera al primero y recibe el siguiente número: nunca se repite un
 * código (§5.1, HU-10).
 */
export async function reservarCodigos(
  tx: Transaccion,
  categoriaId: string,
  cantidad = 1,
): Promise<string[]> {
  const categoria = await tx.categoria.update({
    where: { id: categoriaId },
    data: { ultimoConsecutivo: { increment: cantidad } },
    select: { prefijo: true, ultimoConsecutivo: true },
  });
  const primero = categoria.ultimoConsecutivo - cantidad + 1;
  return Array.from({ length: cantidad }, (_, i) =>
    formatearCodigo(categoria.prefijo, primero + i),
  );
}

/** Serie normalizada: sin espacios ni signos y en mayúsculas ("5cd-12 34" → "5CD1234"). */
export function normalizarSerie(serie: string | null | undefined): string | null {
  const limpia = (serie ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return limpia === '' ? null : limpia;
}

/** Relaciones que se devuelven con cada activo. */
export const incluirActivo = {
  categoria: { select: { id: true, nombre: true, prefijo: true } },
  sede: { select: { id: true, codigo: true, nombre: true } },
  area: { select: { id: true, nombre: true } },
  responsable: {
    select: { id: true, documento: true, nombres: true, apellidos: true, cargo: true },
  },
  contrato: { select: { id: true, numero: true } },
} as const satisfies Prisma.ActivoInclude;

/** Verifica que el área pertenezca a la sede y que el responsable exista y esté activo. */
export async function validarUbicacion(
  db: Db,
  datos: { sedeId: string; areaId?: string | null; responsableId?: string | null },
): Promise<string | null> {
  const sede = await db.sede.findUnique({ where: { id: datos.sedeId } });
  if (!sede) return 'La sede seleccionada no existe.';
  if (!sede.activa) return 'La sede seleccionada está inactiva.';
  if (datos.areaId) {
    const area = await db.area.findUnique({ where: { id: datos.areaId } });
    if (!area) return 'El área seleccionada no existe.';
    if (area.sedeId !== datos.sedeId) return 'El área seleccionada no pertenece a la sede.';
  }
  if (datos.responsableId) {
    const colaborador = await db.colaborador.findUnique({ where: { id: datos.responsableId } });
    if (!colaborador) return 'El responsable seleccionado no existe.';
    if (!colaborador.activo) return 'El responsable seleccionado está inactivo.';
  }
  return null;
}
