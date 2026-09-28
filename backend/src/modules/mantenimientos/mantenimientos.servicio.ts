/**
 * HU-26 a HU-28: mantenimientos preventivos y correctivos (§5.5).
 *
 * - Cada categoría puede tener una frecuencia de mantenimiento preventivo (días).
 * - Todo activo vigente de esas categorías tiene siempre un preventivo PROGRAMADO:
 *   el primero se calcula desde la fecha de registro en SIGAT y los siguientes
 *   desde la ejecución del anterior.
 * - «A tiempo» = ejecutado en fechaEjecucion ≤ fechaProgramada + tolerancia.
 * - Enviar a mantenimiento pone el activo EN_MANTENIMIENTO; al registrar la
 *   ejecución vuelve al estado anterior (ASIGNADO si tiene responsable, si no DISPONIBLE).
 */
import type { Prisma } from '../../generated/prisma/client.js';
import { ErrorApp, conflicto, noEncontrado } from '../../shared/errores.js';
import { leerParametros } from '../../shared/parametros.js';
import { prisma, type Db } from '../../shared/prisma.js';
import { diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';

interface Ctx {
  usuarioId: string | null;
  ip: string | null;
}

const DIA_MS = 86_400_000;
export const soloFecha = (d: Date) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
export const sumarDias = (d: Date, dias: number) =>
  new Date(soloFecha(d).getTime() + dias * DIA_MS);
/** Hoy en Colombia, como fecha sin hora. */
export const hoyBogota = () => {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' })
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(Date.UTC(a, m - 1, d));
};

export function aTiempo(
  m: { tipo: string; estado: string; fechaProgramada: Date | null; fechaEjecucion: Date | null },
  tolerancia: number,
) {
  if (
    m.tipo !== 'PREVENTIVO' ||
    m.estado !== 'EJECUTADO' ||
    !m.fechaProgramada ||
    !m.fechaEjecucion
  )
    return null;
  return m.fechaEjecucion.getTime() <= sumarDias(m.fechaProgramada, tolerancia).getTime();
}

export const incluirMantenimiento = {
  activo: {
    select: {
      id: true,
      codigo: true,
      marca: true,
      modelo: true,
      estado: true,
      sede: { select: { id: true, codigo: true, nombre: true } },
      categoria: { select: { nombre: true, frecuenciaMantenimientoDias: true } },
    },
  },
  tecnico: { select: { id: true, colaborador: { select: { nombres: true, apellidos: true } } } },
} as const satisfies Prisma.MantenimientoInclude;

/**
 * HU-26: garantiza que cada activo vigente con frecuencia definida tenga un
 * preventivo programado. Devuelve cuántos se crearon. Es idempotente.
 */
export async function programarPreventivosFaltantes(
  db: Db = prisma,
  /** Solo estos activos (al registrar o importar); sin lista, todo el inventario. */
  soloActivos?: string[],
): Promise<number> {
  if (soloActivos && !soloActivos.length) return 0;
  const activos = await db.activo.findMany({
    where: {
      id: soloActivos ? { in: soloActivos } : undefined,
      estado: { notIn: ESTADOS_RETIRADOS },
      categoria: { frecuenciaMantenimientoDias: { not: null } },
      mantenimientos: { none: { tipo: 'PREVENTIVO', estado: 'PROGRAMADO' } },
    },
    select: {
      id: true,
      creadoEn: true,
      categoria: { select: { frecuenciaMantenimientoDias: true } },
      mantenimientos: {
        where: { tipo: 'PREVENTIVO', estado: 'EJECUTADO' },
        orderBy: { fechaEjecucion: 'desc' },
        take: 1,
        select: { fechaEjecucion: true },
      },
    },
  });
  if (!activos.length) return 0;
  await db.mantenimiento.createMany({
    data: activos.map((a) => ({
      activoId: a.id,
      tipo: 'PREVENTIVO' as const,
      fechaProgramada: sumarDias(
        a.mantenimientos[0]?.fechaEjecucion ?? a.creadoEn,
        a.categoria.frecuenciaMantenimientoDias!,
      ),
      generadoAutomaticamente: true,
    })),
  });
  return activos.length;
}

/** Programa un preventivo o registra un correctivo (HU-27). */
export async function crearMantenimiento(
  datos: {
    activoId: string;
    tipo: 'PREVENTIVO' | 'CORRECTIVO';
    fechaProgramada?: Date | null;
    diagnostico?: string | null;
    enviarAMantenimiento?: boolean;
  },
  ctx: Ctx,
) {
  const activo = await prisma.activo.findUnique({ where: { id: datos.activoId } });
  if (!activo) throw noEncontrado('El activo no existe.');
  if (ESTADOS_RETIRADOS.includes(activo.estado))
    throw conflicto('El activo está retirado del inventario.');
  if (datos.tipo === 'PREVENTIVO') {
    const programado = await prisma.mantenimiento.findFirst({
      where: { activoId: activo.id, tipo: 'PREVENTIVO', estado: 'PROGRAMADO' },
    });
    if (programado)
      throw conflicto(
        'El activo ya tiene un preventivo programado. Ejecútelo o cancélelo antes de programar otro.',
        'PREVENTIVO_PROGRAMADO',
      );
  }
  return prisma.$transaction(async (tx) => {
    const m = await tx.mantenimiento.create({
      data: {
        activoId: activo.id,
        tipo: datos.tipo,
        fechaProgramada: datos.fechaProgramada ?? hoyBogota(),
        diagnostico: datos.diagnostico || null,
      },
      include: incluirMantenimiento,
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'CREAR',
      entidad: 'Mantenimiento',
      entidadId: m.id,
      nuevos: { tipo: m.tipo, activo: m.activo.codigo, fechaProgramada: m.fechaProgramada },
    });
    if (datos.enviarAMantenimiento) await enviarAMantenimiento(tx, activo.id, ctx);
    return m;
  });
}

async function enviarAMantenimiento(tx: Db, activoId: string, ctx: Ctx) {
  const activo = await tx.activo.findUniqueOrThrow({ where: { id: activoId } });
  if (activo.estado === 'EN_MANTENIMIENTO') return;
  if (activo.estado !== 'DISPONIBLE' && activo.estado !== 'ASIGNADO') {
    throw new ErrorApp(
      409,
      'TRANSICION_INVALIDA',
      'Solo se envían a mantenimiento activos disponibles o asignados.',
    );
  }
  const despues = await tx.activo.update({
    where: { id: activoId },
    data: { estado: 'EN_MANTENIMIENTO' },
  });
  await registrarEvento(tx, {
    ...ctx,
    accion: 'ACTUALIZAR',
    entidad: 'Activo',
    entidadId: activoId,
    ...diferencias(activo, despues),
  });
}

/** El equipo sale de su puesto hacia mantenimiento (DISPONIBLE/ASIGNADO → EN_MANTENIMIENTO). */
export async function iniciarMantenimiento(id: string, ctx: Ctx) {
  const m = await programadoONoExiste(id);
  await prisma.$transaction((tx) => enviarAMantenimiento(tx, m.activoId, ctx));
  return prisma.mantenimiento.findUniqueOrThrow({ where: { id }, include: incluirMantenimiento });
}

async function programadoONoExiste(id: string) {
  const m = await prisma.mantenimiento.findUnique({ where: { id } });
  if (!m) throw noEncontrado('El mantenimiento no existe.');
  if (m.estado !== 'PROGRAMADO')
    throw conflicto('El mantenimiento ya fue ejecutado o cancelado.', 'MANTENIMIENTO_CERRADO');
  return m;
}

/** HU-27: registra la ejecución. Si es preventivo, programa el siguiente (HU-26). */
export async function ejecutarMantenimiento(
  id: string,
  datos: { fechaEjecucion: Date; diagnostico: string; actividades: string; costo?: number | null },
  ctx: Ctx & { usuarioId: string },
) {
  const m = await programadoONoExiste(id);
  if (datos.fechaEjecucion.getTime() > hoyBogota().getTime()) {
    throw new ErrorApp(400, 'FECHA_FUTURA', 'La fecha de ejecución no puede ser posterior a hoy.');
  }
  return prisma.$transaction(async (tx) => {
    const ejecutado = await tx.mantenimiento.update({
      where: { id },
      data: { estado: 'EJECUTADO', ...datos, costo: datos.costo ?? null, tecnicoId: ctx.usuarioId },
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'ACTUALIZAR',
      entidad: 'Mantenimiento',
      entidadId: id,
      ...diferencias(m, ejecutado),
    });

    // Vuelve al estado anterior al mantenimiento.
    const activo = await tx.activo.findUniqueOrThrow({
      where: { id: m.activoId },
      include: { categoria: true },
    });
    if (activo.estado === 'EN_MANTENIMIENTO') {
      const despues = await tx.activo.update({
        where: { id: activo.id },
        data: { estado: activo.responsableId ? 'ASIGNADO' : 'DISPONIBLE' },
      });
      await registrarEvento(tx, {
        ...ctx,
        accion: 'ACTUALIZAR',
        entidad: 'Activo',
        entidadId: activo.id,
        ...diferencias(activo, despues),
      });
    }

    // Siguiente preventivo según la frecuencia de la categoría.
    let siguiente = null;
    if (
      m.tipo === 'PREVENTIVO' &&
      activo.categoria.frecuenciaMantenimientoDias &&
      !ESTADOS_RETIRADOS.includes(activo.estado)
    ) {
      siguiente = await tx.mantenimiento.create({
        data: {
          activoId: activo.id,
          tipo: 'PREVENTIVO',
          fechaProgramada: sumarDias(
            datos.fechaEjecucion,
            activo.categoria.frecuenciaMantenimientoDias,
          ),
          generadoAutomaticamente: true,
        },
      });
    }
    const { TOLERANCIA_MANTENIMIENTO_DIAS: tolerancia } = await leerParametros(tx, [
      'TOLERANCIA_MANTENIMIENTO_DIAS',
    ]);
    return { ...ejecutado, aTiempo: aTiempo(ejecutado, Number(tolerancia)), siguiente };
  });
}

export async function cancelarMantenimiento(id: string, motivo: string, ctx: Ctx) {
  const m = await programadoONoExiste(id);
  return prisma.$transaction(async (tx) => {
    const cancelado = await tx.mantenimiento.update({
      where: { id },
      data: { estado: 'CANCELADO', diagnostico: `Cancelado: ${motivo}` },
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'ACTUALIZAR',
      entidad: 'Mantenimiento',
      entidadId: id,
      ...diferencias(m, cancelado),
    });
    const activo = await tx.activo.findUniqueOrThrow({ where: { id: m.activoId } });
    if (activo.estado === 'EN_MANTENIMIENTO') {
      const despues = await tx.activo.update({
        where: { id: activo.id },
        data: { estado: activo.responsableId ? 'ASIGNADO' : 'DISPONIBLE' },
      });
      await registrarEvento(tx, {
        ...ctx,
        accion: 'ACTUALIZAR',
        entidad: 'Activo',
        entidadId: activo.id,
        ...diferencias(activo, despues),
      });
    }
    return cancelado;
  });
}
