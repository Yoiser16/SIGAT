/**
 * HU-18 a HU-24: movimientos de los activos y actas firmadas (§5.2 y §5.3).
 *
 * Flujo: se registra el movimiento (queda "pendiente de firma" y el activo no
 * cambia) → la persona firma el acta en pantalla → en una sola transacción se
 * crea el acta con su PDF y se aplica el cambio al activo. La salida de un
 * traslado no lleva acta: pone el activo EN_TRANSITO de inmediato; el acta se
 * firma en la sede destino al confirmar la recepción.
 *
 * Los movimientos no se editan ni se borran. Si un movimiento pendiente de firma
 * se abandona y luego se registra otro, el primero queda "reemplazado".
 */
import { randomUUID } from 'node:crypto';
import type { EstadoActivo, Prisma, TipoMovimiento } from '../../generated/prisma/client.js';
import { ErrorApp, conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma, type Db } from '../../shared/prisma.js';
import { borrarArchivo, guardarArchivo } from '../../shared/storage.js';
import { diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';
import { generarPdfActa } from './acta.pdf.js';

interface Ctx {
  usuarioId: string;
  ip: string | null;
}

/** Tipos de movimiento que exigen acta firmada. */
export const REQUIEREN_ACTA: TipoMovimiento[] = ['ASIGNACION', 'DEVOLUCION', 'TRASLADO_RECEPCION'];

const persona = {
  select: { id: true, documento: true, nombres: true, apellidos: true, cargo: true },
} as const;

export const incluirMovimiento = {
  activo: {
    select: {
      id: true,
      codigo: true,
      marca: true,
      modelo: true,
      estado: true,
      categoria: { select: { nombre: true } },
    },
  },
  sedeOrigen: { select: { id: true, codigo: true, nombre: true } },
  sedeDestino: { select: { id: true, codigo: true, nombre: true } },
  colaboradorOrigen: persona,
  colaboradorDestino: persona,
  registradoPor: {
    select: { id: true, correo: true, colaborador: { select: { nombres: true, apellidos: true } } },
  },
  acta: { select: { id: true, numero: true, fechaFirma: true, nombreFirmante: true } },
} as const satisfies Prisma.MovimientoInclude;

type MovimientoCompleto = Prisma.MovimientoGetPayload<{ include: typeof incluirMovimiento }>;

/** Último movimiento del activo (el único que puede estar pendiente de firma). */
async function ultimoMovimiento(db: Db, activoId: string) {
  return db.movimiento.findFirst({
    where: { activoId },
    orderBy: [{ fecha: 'desc' }, { creadoEn: 'desc' }],
  });
}

/**
 * Estado de firma de un movimiento: firmado, pendiente (es el último del activo y
 * el activo sigue vigente), reemplazado (se registró otro después) o no aplica.
 */
export function estadoFirma(
  m: { id: string; tipo: TipoMovimiento; acta: unknown; observaciones?: string | null },
  ultimoId: string | null,
  activoRetirado: boolean,
): 'FIRMADA' | 'PENDIENTE' | 'REEMPLAZADO' | 'NO_APLICA' | 'SIN_ACTA' {
  if (!REQUIEREN_ACTA.includes(m.tipo)) return 'NO_APLICA';
  if (m.acta) return 'FIRMADA';
  if (m.observaciones?.startsWith('Desvinculación automática')) return 'SIN_ACTA';
  if (m.id === ultimoId && !activoRetirado) return 'PENDIENTE';
  return 'REEMPLAZADO';
}

/** Agrega a cada movimiento su estado de firma. */
export async function conEstadoFirma<T extends MovimientoCompleto>(movimientos: T[]) {
  const activos = [...new Set(movimientos.map((m) => m.activoId))];
  const ultimos = await Promise.all(activos.map((id) => ultimoMovimiento(prisma, id)));
  const ultimoPorActivo = new Map(activos.map((id, i) => [id, ultimos[i]?.id ?? null]));
  return movimientos.map((m) => ({
    ...m,
    estadoFirma: estadoFirma(
      m,
      ultimoPorActivo.get(m.activoId) ?? null,
      ESTADOS_RETIRADOS.includes(m.activo.estado),
    ),
  }));
}

const NOMBRE_ESTADO: Record<EstadoActivo, string> = {
  DISPONIBLE: 'disponible',
  ASIGNADO: 'asignado',
  EN_MANTENIMIENTO: 'en mantenimiento',
  EN_TRANSITO: 'en tránsito',
  DADO_DE_BAJA: 'dado de baja',
  DEVUELTO_PROVEEDOR: 'devuelto al proveedor',
};

function transicionInvalida(accion: string, estado: EstadoActivo, codigo = 'TRANSICION_INVALIDA') {
  return new ErrorApp(
    409,
    codigo,
    `No se puede ${accion}: el activo está ${NOMBRE_ESTADO[estado]}.`,
  );
}

async function activoVigente(activoId: string) {
  const activo = await prisma.activo.findUnique({
    where: { id: activoId },
    include: { responsable: true, sede: true },
  });
  if (!activo) throw noEncontrado('El activo no existe.');
  return activo;
}

async function crear(
  data: Prisma.MovimientoUncheckedCreateInput,
  ctx: Ctx,
  extra?: (tx: Db) => Promise<void>,
) {
  return prisma.$transaction(async (tx) => {
    const m = await tx.movimiento.create({ data, include: incluirMovimiento });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'CREAR',
      entidad: 'Movimiento',
      entidadId: m.id,
      nuevos: { tipo: m.tipo, activo: m.activo.codigo, observaciones: m.observaciones },
    });
    await extra?.(tx);
    return m;
  });
}

// ─────────── HU-18: asignación ───────────
export async function registrarAsignacion(
  datos: { activoId: string; colaboradorId: string; observaciones?: string | null },
  ctx: Ctx,
) {
  const activo = await activoVigente(datos.activoId);
  if (activo.estado === 'ASIGNADO') {
    throw conflicto(
      `El activo ya está asignado a ${activo.responsable?.nombres} ${activo.responsable?.apellidos}. Registre primero la devolución.`,
      'REQUIERE_DEVOLUCION',
    );
  }
  if (activo.estado !== 'DISPONIBLE') throw transicionInvalida('asignar', activo.estado);
  const colaborador = await prisma.colaborador.findUnique({
    where: { id: datos.colaboradorId },
    include: { area: true },
  });
  if (!colaborador?.activo) throw solicitudInvalida('El colaborador no existe o está inactivo.');
  if (colaborador.area.sedeId !== activo.sedeId) {
    throw conflicto(
      'El colaborador trabaja en otra sede. Traslade primero el activo a esa sede.',
      'OTRA_SEDE',
    );
  }
  return crear(
    {
      tipo: 'ASIGNACION',
      activoId: activo.id,
      sedeOrigenId: activo.sedeId,
      sedeDestinoId: activo.sedeId,
      colaboradorDestinoId: colaborador.id,
      registradoPorId: ctx.usuarioId,
      observaciones: datos.observaciones || null,
    },
    ctx,
  );
}

// ─────────── HU-21: devolución ───────────
export async function registrarDevolucion(
  datos: { activoId: string; observaciones?: string | null },
  ctx: Ctx,
) {
  const activo = await activoVigente(datos.activoId);
  if (activo.estado !== 'ASIGNADO')
    throw transicionInvalida('registrar la devolución', activo.estado);
  return crear(
    {
      tipo: 'DEVOLUCION',
      activoId: activo.id,
      sedeOrigenId: activo.sedeId,
      sedeDestinoId: activo.sedeId,
      colaboradorOrigenId: activo.responsableId,
      registradoPorId: ctx.usuarioId,
      observaciones: datos.observaciones || null,
    },
    ctx,
  );
}

// ─────────── HU-22: salida de un traslado ───────────
export async function iniciarTraslado(
  datos: { activoId: string; sedeDestinoId: string; observaciones?: string | null },
  ctx: Ctx,
) {
  const activo = await activoVigente(datos.activoId);
  if (activo.estado === 'ASIGNADO') {
    throw conflicto(
      'El activo está asignado. Registre primero la devolución y luego el traslado.',
      'REQUIERE_DEVOLUCION',
    );
  }
  if (activo.estado !== 'DISPONIBLE') throw transicionInvalida('trasladar', activo.estado);
  if (datos.sedeDestinoId === activo.sedeId)
    throw solicitudInvalida('La sede destino debe ser distinta de la actual.');
  const destino = await prisma.sede.findUnique({ where: { id: datos.sedeDestinoId } });
  if (!destino?.activa) throw solicitudInvalida('La sede destino no existe o está inactiva.');

  const id = randomUUID();
  return crear(
    {
      id,
      tipo: 'TRASLADO_SALIDA',
      trasladoId: id,
      activoId: activo.id,
      sedeOrigenId: activo.sedeId,
      sedeDestinoId: destino.id,
      registradoPorId: ctx.usuarioId,
      observaciones: datos.observaciones || null,
    },
    ctx,
    async (tx) => {
      // La salida no lleva acta: el activo queda en tránsito de inmediato.
      await tx.activo.update({ where: { id: activo.id }, data: { estado: 'EN_TRANSITO' } });
      await registrarEvento(tx, {
        ...ctx,
        accion: 'ACTUALIZAR',
        entidad: 'Activo',
        entidadId: activo.id,
        anteriores: { estado: activo.estado },
        nuevos: { estado: 'EN_TRANSITO', trasladoHacia: destino.codigo },
      });
    },
  );
}

// ─────────── HU-23: recepción del traslado ───────────
export async function registrarRecepcion(
  trasladoId: string,
  datos: { observaciones?: string | null },
  ctx: Ctx,
) {
  const salida = await prisma.movimiento.findFirst({
    where: { trasladoId, tipo: 'TRASLADO_SALIDA' },
  });
  if (!salida) throw noEncontrado('El traslado no existe.');
  const activo = await activoVigente(salida.activoId);
  const ultimo = await ultimoMovimiento(prisma, activo.id);
  if (activo.estado !== 'EN_TRANSITO' || !ultimo || ultimo.trasladoId !== trasladoId) {
    throw conflicto(
      'Este traslado ya fue recibido o dejó de estar vigente.',
      'TRASLADO_NO_VIGENTE',
    );
  }
  return crear(
    {
      tipo: 'TRASLADO_RECEPCION',
      trasladoId,
      activoId: activo.id,
      sedeOrigenId: salida.sedeOrigenId,
      sedeDestinoId: salida.sedeDestinoId,
      registradoPorId: ctx.usuarioId,
      observaciones: datos.observaciones || null,
    },
    ctx,
  );
}

/** Traslados en tránsito (con la recepción pendiente de firma, si ya se inició). */
export async function trasladosPendientes(sedeDestinoId?: string) {
  const enTransito = await prisma.activo.findMany({
    where: { estado: 'EN_TRANSITO' },
    select: { id: true },
  });
  const salidas = await prisma.movimiento.findMany({
    where: {
      tipo: 'TRASLADO_SALIDA',
      activoId: { in: enTransito.map((a) => a.id) },
      sedeDestinoId,
    },
    include: incluirMovimiento,
    orderBy: { fecha: 'asc' },
  });
  const resultado = [];
  for (const salida of salidas) {
    const ultimo = await ultimoMovimiento(prisma, salida.activoId);
    if (ultimo?.trasladoId !== salida.trasladoId) continue; // hubo un traslado posterior
    resultado.push({
      ...salida,
      diasEnTransito: Math.floor((Date.now() - salida.fecha.getTime()) / 86_400_000),
      recepcionPendienteId: ultimo.tipo === 'TRASLADO_RECEPCION' ? ultimo.id : null,
    });
  }
  return resultado;
}

// ─────────── HU-19 y HU-20: firma del acta y PDF ───────────

const TITULOS: Record<TipoMovimiento, string> = {
  ASIGNACION: 'Acta de entrega de activo tecnológico',
  DEVOLUCION: 'Acta de devolución de activo tecnológico',
  TRASLADO_RECEPCION: 'Acta de recepción de traslado',
  TRASLADO_SALIDA: '',
};

export interface DatosFirma {
  estadoEquipo: string;
  accesorios: string;
  observaciones?: string | null;
  nombreFirmante: string;
  documentoFirmante: string;
  firma: Buffer; // PNG decodificado
}

/** Valida que la firma sea un PNG real y no un lienzo en blanco. */
export function decodificarFirma(dataUrl: string): Buffer {
  const m = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw solicitudInvalida('La firma debe ser una imagen PNG.');
  const png = Buffer.from(m[1], 'base64');
  const esPng = png
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!esPng) throw solicitudInvalida('La firma no es una imagen PNG válida.');
  if (png.length < 1200)
    throw solicitudInvalida('La firma está vacía. Pida a la persona que firme en el recuadro.');
  if (png.length > 600_000) throw solicitudInvalida('La imagen de la firma es demasiado grande.');
  return png;
}

export async function firmarActa(movimientoId: string, datos: DatosFirma, ctx: Ctx) {
  const m = await prisma.movimiento.findUnique({
    where: { id: movimientoId },
    include: {
      ...incluirMovimiento,
      activo: { include: { categoria: true, sede: true, area: true } },
    },
  });
  if (!m) throw noEncontrado('El movimiento no existe.');
  if (!REQUIEREN_ACTA.includes(m.tipo)) throw solicitudInvalida('Este movimiento no lleva acta.');
  if (m.acta) throw conflicto(`El acta ya fue firmada (${m.acta.numero}).`, 'ACTA_FIRMADA');
  const ultimo = await ultimoMovimiento(prisma, m.activoId);
  if (ultimo?.id !== m.id) {
    throw conflicto(
      'Este movimiento fue reemplazado por otro posterior y ya no se puede firmar.',
      'MOVIMIENTO_REEMPLAZADO',
    );
  }

  // El activo debe seguir en el estado que permite completar el movimiento.
  const esperado: Record<string, EstadoActivo> = {
    ASIGNACION: 'DISPONIBLE',
    DEVOLUCION: 'ASIGNADO',
    TRASLADO_RECEPCION: 'EN_TRANSITO',
  };
  if (m.activo.estado !== esperado[m.tipo])
    throw transicionInvalida('completar el movimiento', m.activo.estado);

  const registrador = `${m.registradoPor.colaborador.nombres} ${m.registradoPor.colaborador.apellidos}`;
  const nombre = (p: { nombres: string; apellidos: string } | null) =>
    p ? `${p.nombres} ${p.apellidos}` : '—';
  const partes = {
    ASIGNACION: {
      entrega: { etiqueta: 'Entrega', nombre: registrador, detalle: 'Área de TI' },
      recibe: {
        etiqueta: 'Recibe',
        nombre: nombre(m.colaboradorDestino),
        detalle: m.colaboradorDestino
          ? `C. C. ${m.colaboradorDestino.documento} · ${m.colaboradorDestino.cargo}`
          : '',
      },
      rol: 'Recibe',
    },
    DEVOLUCION: {
      entrega: {
        etiqueta: 'Entrega (devuelve)',
        nombre: nombre(m.colaboradorOrigen),
        detalle: m.colaboradorOrigen
          ? `C. C. ${m.colaboradorOrigen.documento} · ${m.colaboradorOrigen.cargo}`
          : '',
      },
      recibe: { etiqueta: 'Recibe', nombre: registrador, detalle: 'Área de TI' },
      rol: 'Entrega (devuelve)',
    },
    TRASLADO_RECEPCION: {
      entrega: {
        etiqueta: 'Sede de origen',
        nombre: m.sedeOrigen?.nombre ?? '—',
        detalle: 'Traslado entre sedes',
      },
      recibe: {
        etiqueta: 'Recibe en',
        nombre: m.sedeDestino?.nombre ?? '—',
        detalle: `Recibe: ${datos.nombreFirmante}`,
      },
      rol: 'Recibe',
    },
  }[m.tipo as 'ASIGNACION' | 'DEVOLUCION' | 'TRASLADO_RECEPCION'];

  // Número consecutivo atómico (secuencia de PostgreSQL).
  const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT nextval('acta_numero_seq') AS n`;
  const fecha = new Date();
  const numero = `ACT-${fecha.getFullYear()}-${String(n).padStart(5, '0')}`;
  const rutaFirma = `firmas/${numero}.png`;
  const rutaPdf = `actas/${numero}.pdf`;

  const pdf = await generarPdfActa({
    numero,
    titulo: TITULOS[m.tipo],
    fecha,
    activo: {
      codigo: m.activo.codigo,
      categoria: m.activo.categoria.nombre,
      marca: m.activo.marca,
      modelo: m.activo.modelo,
      serie: m.activo.serie,
      ubicacion:
        m.tipo === 'TRASLADO_RECEPCION'
          ? `${m.sedeOrigen?.nombre} → ${m.sedeDestino?.nombre}`
          : `${m.activo.sede.nombre}${m.activo.area ? ` · ${m.activo.area.nombre}` : ''}`,
    },
    entrega: partes.entrega,
    recibe: partes.recibe,
    estadoEquipo: datos.estadoEquipo,
    accesorios: datos.accesorios,
    observaciones: [m.observaciones, datos.observaciones].filter(Boolean).join(' · ') || null,
    firma: datos.firma,
    nombreFirmante: datos.nombreFirmante,
    documentoFirmante: datos.documentoFirmante,
    rolFirmante: partes.rol,
  });
  await guardarArchivo(rutaFirma, datos.firma);
  await guardarArchivo(rutaPdf, pdf);

  try {
    return await prisma.$transaction(async (tx) => {
      const acta = await tx.acta.create({
        data: {
          numero,
          movimientoId: m.id,
          estadoEquipo: datos.estadoEquipo,
          accesorios: datos.accesorios,
          observaciones: datos.observaciones || null,
          firmaReceptorRuta: rutaFirma,
          nombreFirmante: datos.nombreFirmante,
          documentoFirmante: datos.documentoFirmante,
          pdfRuta: rutaPdf,
          fechaFirma: fecha,
        },
      });

      // Aplica el cambio al activo (§5.2).
      const antes = await tx.activo.findUniqueOrThrow({ where: { id: m.activoId } });
      let cambios: Prisma.ActivoUncheckedUpdateInput;
      if (m.tipo === 'ASIGNACION') {
        const destino = await tx.colaborador.findUniqueOrThrow({
          where: { id: m.colaboradorDestinoId! },
        });
        cambios = { estado: 'ASIGNADO', responsableId: destino.id, areaId: destino.areaId };
      } else if (m.tipo === 'DEVOLUCION') {
        cambios = { estado: 'DISPONIBLE', responsableId: null };
      } else {
        cambios = {
          estado: 'DISPONIBLE',
          sedeId: m.sedeDestinoId!,
          areaId: null,
          responsableId: null,
        };
      }
      const despues = await tx.activo.update({ where: { id: m.activoId }, data: cambios });

      await registrarEvento(tx, {
        ...ctx,
        accion: 'CREAR',
        entidad: 'Acta',
        entidadId: acta.id,
        nuevos: {
          numero,
          movimiento: m.tipo,
          activo: m.activo.codigo,
          firmante: datos.nombreFirmante,
        },
      });
      await registrarEvento(tx, {
        ...ctx,
        accion: 'ACTUALIZAR',
        entidad: 'Activo',
        entidadId: m.activoId,
        ...diferencias(antes, despues),
      });
      return acta;
    });
  } catch (e) {
    // Si la transacción falla, no quedan archivos huérfanos.
    await Promise.all([borrarArchivo(rutaFirma), borrarArchivo(rutaPdf)]);
    throw e;
  }
}
