/**
 * HU-33 (RF-11, §5.8): indicadores del tablero, comparados con su línea base.
 * Variación = (actual − base) ÷ base × 100. Para el índice de discrepancia, las
 * horas-técnico y el tiempo de ubicación, bajar es mejorar; para los porcentajes
 * de cumplimiento, subir es mejorar.
 */
import type { Prisma } from '../../generated/prisma/client.js';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';
import { aTiempo, hoyBogota, sumarDias } from '../mantenimientos/mantenimientos.servicio.js';
import { REQUIEREN_ACTA } from '../movimientos/movimientos.servicio.js';

export const INDICADORES = {
  INDICE_DISCREPANCIA: { nombre: 'Índice de discrepancia', unidad: '%', mejorSiBaja: true },
  HORAS_TECNICO_VERIFICACION: {
    nombre: 'Horas-técnico por verificación',
    unidad: 'horas',
    mejorSiBaja: true,
  },
  MANTENIMIENTOS_A_TIEMPO: {
    nombre: 'Mantenimientos preventivos a tiempo',
    unidad: '%',
    mejorSiBaja: false,
  },
  ACTAS_FIRMADAS: { nombre: 'Movimientos con acta firmada', unidad: '%', mejorSiBaja: false },
  TIEMPO_UBICAR_EQUIPO: {
    nombre: 'Tiempo para ubicar un equipo y su responsable',
    unidad: 'minutos',
    mejorSiBaja: true,
  },
} as const;
export type ClaveIndicador = keyof typeof INDICADORES;

const r2 = (n: number) => Math.round(n * 100) / 100;

export function variacion(actual: number | null, base: number | null) {
  if (actual === null || base === null || base === 0) return null;
  return r2(((actual - base) / base) * 100);
}

interface Filtros {
  sedeId?: string;
  desde: Date;
  hasta: Date;
}

/** Línea base de la sede; si la sede no tiene, la general (sedeId nulo). */
async function lineasBase(sedeId?: string) {
  const filas = await prisma.lineaBase.findMany({
    where: { OR: [{ sedeId: null }, ...(sedeId ? [{ sedeId }] : [])] },
  });
  const base = (indicador: string) => {
    const propia = sedeId
      ? filas.find((f) => f.indicador === indicador && f.sedeId === sedeId)
      : null;
    const general = filas.find((f) => f.indicador === indicador && f.sedeId === null);
    const fila = propia ?? general;
    return fila
      ? {
          valor: Number(fila.valor),
          fuente: fila.fuente,
          fecha: fila.fecha,
          deLaSede: !!propia,
        }
      : null;
  };
  return base;
}

/**
 * Verificaciones: índice y horas-técnico de la última sesión cerrada de la sede.
 * Sin sede (vista general): se suma la última sesión cerrada de cada sede, igual que
 * la línea base (un ciclo de verificación de toda la empresa).
 */
async function verificaciones(f: Filtros) {
  const cerradas = await prisma.sesionVerificacion.findMany({
    where: {
      estado: 'CERRADA',
      sedeId: f.sedeId,
      fin: { gte: f.desde, lt: sumarDias(f.hasta, 1) },
    },
    orderBy: { fin: 'asc' },
    select: {
      id: true,
      fin: true,
      totalEsperados: true,
      totalFaltantes: true,
      totalConDiferencia: true,
      indiceDiscrepancia: true,
      horasTecnico: true,
      sede: { select: { id: true, codigo: true, nombre: true } },
    },
  });
  const ultimaPorSede = new Map<string, (typeof cerradas)[number]>();
  for (const s of cerradas) ultimaPorSede.set(s.sede.id, s);
  const ultimas = [...ultimaPorSede.values()];

  let indice: number | null = null;
  let horas: number | null = null;
  if (ultimas.length) {
    const esperados = ultimas.reduce((a, s) => a + s.totalEsperados, 0);
    const discrepancias = ultimas.reduce((a, s) => a + s.totalFaltantes + s.totalConDiferencia, 0);
    indice = esperados ? r2((discrepancias / esperados) * 100) : 0;
    horas = r2(ultimas.reduce((a, s) => a + Number(s.horasTecnico ?? 0), 0));
  }
  return {
    indice,
    horas,
    sesiones: ultimas.map((s) => ({ id: s.id, sede: s.sede.nombre, fin: s.fin })),
    evolucion: cerradas.map((s) => ({
      id: s.id,
      fecha: s.fin,
      sede: s.sede.codigo,
      indice: Number(s.indiceDiscrepancia ?? 0),
      horasTecnico: Number(s.horasTecnico ?? 0),
    })),
  };
}

/** Preventivos cuya fecha programada cae en el periodo (hasta hoy) y cuántos se hicieron a tiempo. */
async function mantenimientosATiempo(f: Filtros, tolerancia: number) {
  const hoy = hoyBogota();
  const hasta = f.hasta < hoy ? f.hasta : hoy;
  const lista = await prisma.mantenimiento.findMany({
    where: {
      tipo: 'PREVENTIVO',
      estado: { not: 'CANCELADO' },
      fechaProgramada: { gte: f.desde, lte: hasta },
      activo: { sedeId: f.sedeId },
    },
    select: { tipo: true, estado: true, fechaProgramada: true, fechaEjecucion: true },
  });
  const cumplidos = lista.filter((m) => aTiempo(m, tolerancia)).length;
  return {
    valor: lista.length ? r2((cumplidos / lista.length) * 100) : null,
    cumplidos,
    total: lista.length,
  };
}

/** Asignaciones, devoluciones y recepciones del periodo que tienen acta firmada. */
async function actasFirmadas(f: Filtros) {
  const where: Prisma.MovimientoWhereInput = {
    tipo: { in: REQUIEREN_ACTA },
    fecha: { gte: f.desde, lt: sumarDias(f.hasta, 1) },
    ...(f.sedeId ? { OR: [{ sedeOrigenId: f.sedeId }, { sedeDestinoId: f.sedeId }] } : {}),
  };
  const [total, conActa] = await Promise.all([
    prisma.movimiento.count({ where }),
    prisma.movimiento.count({ where: { ...where, acta: { isNot: null } } }),
  ]);
  return { valor: total ? r2((conActa / total) * 100) : null, conActa, total };
}

async function tarjetas(f: Filtros, anticipacionContratos: number) {
  const hoy = hoyBogota();
  const vigentes: Prisma.ActivoWhereInput = {
    estado: { notIn: ESTADOS_RETIRADOS },
    sedeId: f.sedeId,
  };
  const [porEstado, porSede, porCategoria, sedes, categorias, vencidos, contratos, bajas] =
    await Promise.all([
      prisma.activo.groupBy({ by: ['estado'], where: { sedeId: f.sedeId }, _count: true }),
      prisma.activo.groupBy({ by: ['sedeId'], where: vigentes, _count: true }),
      prisma.activo.groupBy({ by: ['categoriaId'], where: vigentes, _count: true }),
      prisma.sede.findMany({ select: { id: true, nombre: true } }),
      prisma.categoria.findMany({ select: { id: true, nombre: true } }),
      prisma.mantenimiento.count({
        where: {
          tipo: 'PREVENTIVO',
          estado: 'PROGRAMADO',
          fechaProgramada: { lt: hoy },
          activo: vigentes,
        },
      }),
      prisma.contratoArrendamiento.count({
        where: { activo: true, fechaFin: { gte: hoy, lte: sumarDias(hoy, anticipacionContratos) } },
      }),
      prisma.solicitudBaja.count({
        where: {
          estado: 'APROBADA',
          fechaResolucion: { gte: f.desde, lt: sumarDias(f.hasta, 1) },
          activo: { sedeId: f.sedeId },
        },
      }),
    ]);
  return {
    activosPorEstado: porEstado.map((g) => ({ estado: g.estado, cantidad: g._count })),
    activosPorSede: porSede
      .map((g) => ({
        sede: sedes.find((s) => s.id === g.sedeId)?.nombre ?? '—',
        cantidad: g._count,
      }))
      .sort((a, b) => b.cantidad - a.cantidad),
    activosPorCategoria: porCategoria
      .map((g) => ({
        categoria: categorias.find((c) => c.id === g.categoriaId)?.nombre ?? '—',
        cantidad: g._count,
      }))
      .sort((a, b) => b.cantidad - a.cantidad),
    totalActivos: porSede.reduce((a, g) => a + g._count, 0),
    mantenimientosVencidos: vencidos,
    contratosPorVencer: contratos,
    anticipacionContratosDias: anticipacionContratos,
    bajasDelPeriodo: bajas,
  };
}

export async function calcularIndicadores(f: Filtros) {
  const p = await leerParametros(prisma, ['TOLERANCIA_MANTENIMIENTO_DIAS', 'ALERTA_CONTRATO_DIAS']);
  const [base, verif, mant, actas, extra] = await Promise.all([
    lineasBase(f.sedeId),
    verificaciones(f),
    mantenimientosATiempo(f, Number(p.TOLERANCIA_MANTENIMIENTO_DIAS)),
    actasFirmadas(f),
    tarjetas(f, Number(p.ALERTA_CONTRATO_DIAS)),
  ]);

  const indicador = (clave: ClaveIndicador, actual: number | null, detalle?: unknown) => {
    const lb = base(clave);
    return {
      clave,
      ...INDICADORES[clave],
      actual,
      lineaBase: lb,
      variacion: variacion(actual, lb?.valor ?? null),
      detalle,
    };
  };

  return {
    filtros: f,
    indicadores: [
      indicador('INDICE_DISCREPANCIA', verif.indice, { sesiones: verif.sesiones }),
      indicador('HORAS_TECNICO_VERIFICACION', verif.horas, { sesiones: verif.sesiones }),
      indicador('MANTENIMIENTOS_A_TIEMPO', mant.valor, mant),
      indicador('ACTAS_FIRMADAS', actas.valor, actas),
      // Se mide con cronómetro en la prueba piloto; no se calcula automáticamente (§5.8).
      indicador('TIEMPO_UBICAR_EQUIPO', null),
    ],
    evolucionDiscrepancia: verif.evolucion,
    tarjetas: extra,
  };
}
