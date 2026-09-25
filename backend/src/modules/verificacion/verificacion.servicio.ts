/**
 * HU-16 y HU-17: sesiones de verificación de inventario por sede (§5.7).
 */
import type { ResultadoLectura } from '../../generated/prisma/client.js';
import { ErrorApp, conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { rolTienePermiso } from '../../shared/permisos.js';
import { prisma } from '../../shared/prisma.js';
import { extraerCodigo } from '../../shared/qr.js';
import { registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';
import { calcularConciliacion } from './conciliacion.js';

interface Contexto {
  usuarioId: string | null;
  ip: string | null;
}

const datosActivo = {
  id: true,
  codigo: true,
  marca: true,
  modelo: true,
  serie: true,
  estado: true,
  sede: { select: { codigo: true, nombre: true } },
  area: { select: { nombre: true } },
  responsable: { select: { nombres: true, apellidos: true, documento: true } },
  categoria: { select: { nombre: true } },
} as const;

async function participantesValidos(ids: string[]) {
  const usuarios = await prisma.usuario.findMany({ where: { id: { in: ids }, activo: true } });
  if (usuarios.length !== new Set(ids).size) {
    throw solicitudInvalida('Uno de los participantes no existe o está inactivo.');
  }
  const sinPermiso = usuarios.find((u) => !rolTienePermiso(u.rol, 'verificaciones:ejecutar'));
  if (sinPermiso) {
    throw solicitudInvalida(
      `${sinPermiso.correo} no puede participar: su rol no ejecuta verificaciones.`,
    );
  }
}

/** Abre una sesión y congela la lista de activos esperados de la sede. */
export async function abrirSesion(
  sedeId: string,
  participantesIds: string[],
  ctx: Contexto & { usuarioId: string },
) {
  const sede = await prisma.sede.findUnique({ where: { id: sedeId } });
  if (!sede?.activa) throw solicitudInvalida('La sede no existe o está inactiva.');
  const ids = [...new Set([ctx.usuarioId, ...participantesIds])];
  await participantesValidos(ids);

  return prisma.$transaction(async (tx) => {
    const abierta = await tx.sesionVerificacion.findFirst({ where: { sedeId, estado: 'ABIERTA' } });
    if (abierta) {
      throw conflicto(
        `Ya hay una verificación abierta en ${sede.nombre}. Ciérrela antes de abrir otra.`,
        'SESION_ABIERTA',
      );
    }
    // Esperados: activos de la sede que no están retirados ni en tránsito, al momento de abrir.
    const esperados = await tx.activo.findMany({
      where: { sedeId, estado: { notIn: [...ESTADOS_RETIRADOS, 'EN_TRANSITO'] } },
      select: { id: true },
    });
    const sesion = await tx.sesionVerificacion.create({
      data: {
        sedeId,
        creadaPorId: ctx.usuarioId,
        totalEsperados: esperados.length,
        participantes: { connect: ids.map((id) => ({ id })) },
      },
    });
    await tx.esperadoVerificacion.createMany({
      data: esperados.map((a) => ({ sesionId: sesion.id, activoId: a.id })),
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'CREAR',
      entidad: 'SesionVerificacion',
      entidadId: sesion.id,
      nuevos: { sede: sede.codigo, esperados: esperados.length, participantes: ids.length },
    });
    return sesion;
  });
}

export async function agregarParticipantes(sesionId: string, ids: string[], ctx: Contexto) {
  const sesion = await sesionAbierta(sesionId);
  await participantesValidos(ids);
  await prisma.$transaction(async (tx) => {
    await tx.sesionVerificacion.update({
      where: { id: sesion.id },
      data: { participantes: { connect: ids.map((id) => ({ id })) } },
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'ACTUALIZAR',
      entidad: 'SesionVerificacion',
      entidadId: sesion.id,
      nuevos: { participantesAgregados: ids },
    });
  });
}

async function sesionAbierta(sesionId: string) {
  const sesion = await prisma.sesionVerificacion.findUnique({
    where: { id: sesionId },
    include: { participantes: { select: { id: true } }, sede: true },
  });
  if (!sesion) throw noEncontrado('La sesión de verificación no existe.');
  if (sesion.estado !== 'ABIERTA')
    throw conflicto('La sesión ya está cerrada; no admite cambios.', 'SESION_CERRADA');
  return sesion;
}

function exigirParticipante(sesion: { participantes: { id: string }[] }, usuarioId: string) {
  if (!sesion.participantes.some((p) => p.id === usuarioId)) {
    throw new ErrorApp(
      403,
      'NO_PARTICIPANTE',
      'Usted no es participante de esta sesión de verificación.',
    );
  }
}

/**
 * Registra una lectura (escaneo, código digitado o equipo sin etiqueta) y la
 * clasifica. Una lectura repetida se ignora y se informa como tal.
 */
export async function registrarLectura(
  sesionId: string,
  entrada: { texto?: string; sinEtiqueta?: string },
  ctx: Contexto & { usuarioId: string },
) {
  const sesion = await sesionAbierta(sesionId);
  exigirParticipante(sesion, ctx.usuarioId);

  let codigoLeido: string;
  let activoId: string | null = null;
  let resultado: ResultadoLectura;
  let detalle: string | null = null;

  if (entrada.sinEtiqueta) {
    // Equipo físico sin etiqueta: se registra una lectura manual describiéndolo.
    const cantidad = await prisma.lecturaVerificacion.count({
      where: { sesionId, codigoLeido: { startsWith: 'SIN-ETIQUETA-' } },
    });
    codigoLeido = `SIN-ETIQUETA-${String(cantidad + 1).padStart(3, '0')}`;
    resultado = 'NO_REGISTRADO';
    detalle = entrada.sinEtiqueta;
  } else {
    const texto = (entrada.texto ?? '').trim();
    const codigo = extraerCodigo(texto);
    codigoLeido = codigo ?? texto.toUpperCase().slice(0, 120);
    const activo = codigo
      ? await prisma.activo.findUnique({ where: { codigo }, include: { sede: true } })
      : null;
    if (!activo) {
      resultado = 'NO_REGISTRADO';
      detalle = codigo
        ? 'Código con formato válido pero no registrado en SIGAT.'
        : 'El texto leído no es un código de SIGAT.';
    } else if (activo.sedeId !== sesion.sedeId) {
      activoId = activo.id;
      resultado = 'OTRA_SEDE';
      detalle = `Registrado en ${activo.sede.nombre}.`;
    } else {
      activoId = activo.id;
      resultado = 'ENCONTRADO';
      const esperado = await prisma.esperadoVerificacion.findUnique({
        where: { sesionId_activoId: { sesionId, activoId: activo.id } },
      });
      if (!esperado)
        detalle = `No estaba en la lista esperada al abrir la sesión (estado: ${activo.estado}).`;
    }
  }

  const repetida = await prisma.lecturaVerificacion.findUnique({
    where: { sesionId_codigoLeido: { sesionId, codigoLeido } },
    include: { activo: { select: datosActivo } },
  });
  if (repetida) return { repetida: true, lectura: repetida };

  try {
    const lectura = await prisma.lecturaVerificacion.create({
      data: {
        sesionId,
        codigoLeido,
        activoId,
        resultado,
        detalleDiferencia: detalle,
        leidoPorId: ctx.usuarioId,
      },
      include: { activo: { select: datosActivo } },
    });
    return { repetida: false, lectura };
  } catch (e) {
    // Dos técnicos escanearon el mismo equipo al mismo tiempo.
    if ((e as { code?: string }).code === 'P2002') {
      const lectura = await prisma.lecturaVerificacion.findUniqueOrThrow({
        where: { sesionId_codigoLeido: { sesionId, codigoLeido } },
        include: { activo: { select: datosActivo } },
      });
      return { repetida: true, lectura };
    }
    throw e;
  }
}

/** El técnico marca "área o responsable diferente" en una lectura encontrada. */
export async function marcarDiferencia(
  sesionId: string,
  lecturaId: string,
  detalle: string,
  ctx: Contexto & { usuarioId: string },
) {
  const sesion = await sesionAbierta(sesionId);
  exigirParticipante(sesion, ctx.usuarioId);
  const lectura = await prisma.lecturaVerificacion.findUnique({ where: { id: lecturaId } });
  if (!lectura || lectura.sesionId !== sesionId)
    throw noEncontrado('La lectura no existe en esta sesión.');
  if (lectura.resultado !== 'ENCONTRADO' && lectura.resultado !== 'ENCONTRADO_CON_DIFERENCIA') {
    throw conflicto('Solo se puede marcar diferencia en un activo encontrado en esta sede.');
  }
  return prisma.lecturaVerificacion.update({
    where: { id: lecturaId },
    data: { resultado: 'ENCONTRADO_CON_DIFERENCIA', detalleDiferencia: detalle },
    include: { activo: { select: datosActivo } },
  });
}

/** Cierra la sesión, calcula los totales y los guarda (HU-17). */
export async function cerrarSesion(sesionId: string, ctx: Contexto & { usuarioId: string }) {
  const sesion = await sesionAbierta(sesionId);
  exigirParticipante(sesion, ctx.usuarioId);
  const [esperados, lecturas] = await Promise.all([
    prisma.esperadoVerificacion.findMany({ where: { sesionId }, select: { activoId: true } }),
    prisma.lecturaVerificacion.findMany({
      where: { sesionId },
      select: { activoId: true, resultado: true },
    }),
  ]);
  const fin = new Date();
  const { faltantesIds: _f, ...totales } = calcularConciliacion({
    esperados: esperados.map((e) => e.activoId),
    lecturas,
    inicio: sesion.inicio,
    fin,
    participantes: sesion.participantes.length,
  });

  await prisma.$transaction(async (tx) => {
    await tx.sesionVerificacion.update({
      where: { id: sesionId },
      data: { estado: 'CERRADA', fin, ...totales },
    });
    await registrarEvento(tx, {
      ...ctx,
      accion: 'ACTUALIZAR',
      entidad: 'SesionVerificacion',
      entidadId: sesionId,
      anteriores: { estado: 'ABIERTA' },
      nuevos: { estado: 'CERRADA', fin, ...totales },
    });
  });
  return obtenerSesion(sesionId);
}

const ACCIONES_SUGERIDAS: Record<string, string> = {
  FALTANTE: 'Buscar el equipo; si no aparece, solicitar la baja por pérdida.',
  ENCONTRADO_CON_DIFERENCIA: 'Actualizar el área o registrar la asignación al responsable real.',
  OTRA_SEDE: 'Registrar el traslado a esta sede.',
  NO_REGISTRADO: 'Registrar el activo en SIGAT e imprimir su etiqueta.',
};

/** Detalle de la sesión con su resumen (en vivo si está abierta) y las listas de conciliación. */
export async function obtenerSesion(sesionId: string) {
  const sesion = await prisma.sesionVerificacion.findUnique({
    where: { id: sesionId },
    include: {
      sede: { select: { id: true, codigo: true, nombre: true } },
      creadaPor: {
        select: {
          id: true,
          correo: true,
          colaborador: { select: { nombres: true, apellidos: true } },
        },
      },
      participantes: {
        select: {
          id: true,
          correo: true,
          rol: true,
          colaborador: { select: { nombres: true, apellidos: true } },
        },
      },
      lecturas: {
        orderBy: { fecha: 'desc' },
        include: {
          activo: { select: datosActivo },
          leidoPor: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
        },
      },
      esperados: { select: { activoId: true } },
    },
  });
  if (!sesion) throw noEncontrado('La sesión de verificación no existe.');

  const { esperados, lecturas, ...resto } = sesion;
  const calculo = calcularConciliacion({
    esperados: esperados.map((e) => e.activoId),
    lecturas,
    inicio: sesion.inicio,
    fin: sesion.fin ?? new Date(),
    participantes: sesion.participantes.length,
  });
  const faltantes = await prisma.activo.findMany({
    where: { id: { in: calculo.faltantesIds } },
    select: datosActivo,
    orderBy: { codigo: 'asc' },
  });
  const { faltantesIds: _f, ...resumen } = calculo;

  return {
    ...resto,
    // Mientras está abierta, el resumen se calcula en vivo; al cerrar, coincide con lo guardado.
    resumen,
    lecturas,
    conciliacion: {
      encontrados: lecturas.filter((l) => l.resultado === 'ENCONTRADO'),
      conDiferencia: lecturas.filter((l) => l.resultado === 'ENCONTRADO_CON_DIFERENCIA'),
      faltantes,
      otraSede: lecturas.filter((l) => l.resultado === 'OTRA_SEDE'),
      noRegistrados: lecturas.filter((l) => l.resultado === 'NO_REGISTRADO'),
      accionesSugeridas: ACCIONES_SUGERIDAS,
    },
  };
}

/** Resumen liviano (solo contadores) para responder rápido después de cada escaneo. */
export async function resumenSesion(sesionId: string) {
  const sesion = await prisma.sesionVerificacion.findUniqueOrThrow({
    where: { id: sesionId },
    select: {
      inicio: true,
      fin: true,
      _count: { select: { participantes: true } },
      esperados: { select: { activoId: true } },
      lecturas: { select: { activoId: true, resultado: true } },
    },
  });
  const { faltantesIds: _f, ...resumen } = calcularConciliacion({
    esperados: sesion.esperados.map((e) => e.activoId),
    lecturas: sesion.lecturas,
    inicio: sesion.inicio,
    fin: sesion.fin ?? new Date(),
    participantes: sesion._count.participantes,
  });
  return resumen;
}
