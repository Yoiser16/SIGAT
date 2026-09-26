/**
 * HU-14: hoja de vida del activo. Reúne en una sola respuesta los datos del
 * activo, su garantía y contrato, la línea de tiempo (bitácora) y las veces que
 * fue leído en verificaciones de inventario, sus movimientos con actas (HU-20,
 * HU-24), las solicitudes de baja, los mantenimientos (HU-27) y, si es arrendado,
 * la recepción y la devolución documentadas (HU-31, HU-32).
 */
import { noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { extraerCodigo } from '../../shared/qr.js';
import { aTiempo } from '../mantenimientos/mantenimientos.servicio.js';
import { conEstadoFirma, incluirMovimiento } from '../movimientos/movimientos.servicio.js';
import { incluirActivo } from './activos.servicio.js';

const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIA_MS = 86_400_000;

export async function obtenerHojaDeVida(referencia: string) {
  const codigo = PATRON_UUID.test(referencia) ? null : extraerCodigo(referencia);
  if (!PATRON_UUID.test(referencia) && !codigo) {
    throw solicitudInvalida('Indique el id del activo o su código (ALT-XXX-0000).');
  }

  const activo = await prisma.activo.findUnique({
    where: codigo ? { codigo } : { id: referencia },
    include: {
      ...incluirActivo,
      area: { select: { id: true, nombre: true } },
      responsable: {
        select: {
          id: true,
          documento: true,
          nombres: true,
          apellidos: true,
          cargo: true,
          correo: true,
          telefono: true,
          area: { select: { nombre: true } },
        },
      },
      contrato: {
        select: {
          id: true,
          numero: true,
          fechaInicio: true,
          fechaFin: true,
          proveedor: { select: { razonSocial: true, nit: true } },
        },
      },
    },
  });
  if (!activo)
    throw noEncontrado(
      codigo ? `No existe ningún activo con el código ${codigo}.` : 'El activo no existe.',
    );

  const [
    eventos,
    lecturas,
    movimientos,
    bajas,
    mantenimientos,
    recepciones,
    devoluciones,
    parametros,
  ] = await Promise.all([
    prisma.eventoAuditoria.findMany({
      where: { entidad: 'Activo', entidadId: activo.id },
      orderBy: { fecha: 'desc' },
      take: 100,
      select: {
        id: true,
        fecha: true,
        accion: true,
        valoresAnteriores: true,
        valoresNuevos: true,
        usuario: {
          select: { correo: true, colaborador: { select: { nombres: true, apellidos: true } } },
        },
      },
    }),
    prisma.lecturaVerificacion.findMany({
      where: { activoId: activo.id },
      orderBy: { fecha: 'desc' },
      take: 20,
      select: {
        id: true,
        fecha: true,
        resultado: true,
        detalleDiferencia: true,
        sesion: {
          select: { id: true, estado: true, sede: { select: { codigo: true, nombre: true } } },
        },
      },
    }),
    prisma.movimiento.findMany({
      where: { activoId: activo.id },
      include: incluirMovimiento,
      orderBy: [{ fecha: 'desc' }, { creadoEn: 'desc' }],
      take: 100,
    }),
    prisma.solicitudBaja.findMany({
      where: { activoId: activo.id },
      orderBy: { creadoEn: 'desc' },
      select: {
        id: true,
        motivo: true,
        justificacion: true,
        estado: true,
        creadoEn: true,
        fechaResolucion: true,
        comentarioResolucion: true,
        solicitadaPor: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
      },
    }),
    prisma.mantenimiento.findMany({
      where: { activoId: activo.id },
      // Primero los programados; luego los cerrados, del más reciente al más antiguo.
      orderBy: [{ fechaEjecucion: { sort: 'desc', nulls: 'first' } }, { fechaProgramada: 'desc' }],
      include: {
        tecnico: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
      },
    }),
    prisma.recepcionArrendado.findMany({
      where: { activoId: activo.id },
      orderBy: { fecha: 'desc' },
    }),
    prisma.devolucionProveedor.findMany({
      where: { activoId: activo.id },
      orderBy: { fecha: 'desc' },
    }),
    leerParametros(prisma, ['TOLERANCIA_MANTENIMIENTO_DIAS']),
  ]);

  const hoy = Date.now();
  const fin = activo.fechaFinGarantia?.getTime();
  const garantia = fin
    ? { vigente: fin >= hoy - DIA_MS, diasRestantes: Math.ceil((fin - hoy) / DIA_MS) }
    : null;

  return {
    activo,
    garantia,
    eventos: eventos.map((e) => ({
      id: e.id,
      fecha: e.fecha,
      accion: e.accion,
      valoresAnteriores: e.valoresAnteriores,
      valoresNuevos: e.valoresNuevos,
      usuario: e.usuario
        ? `${e.usuario.colaborador.nombres} ${e.usuario.colaborador.apellidos}`
        : 'Sistema',
    })),
    verificaciones: lecturas,
    movimientos: await conEstadoFirma(movimientos),
    bajas,
    mantenimientos: mantenimientos.map((m) => ({
      ...m,
      aTiempo: aTiempo(m, Number(parametros.TOLERANCIA_MANTENIMIENTO_DIAS)),
    })),
    recepciones,
    devoluciones,
  };
}
