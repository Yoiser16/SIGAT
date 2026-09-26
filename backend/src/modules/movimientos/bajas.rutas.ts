/**
 * HU-25: bajas de activos (§5.4). Técnicos y coordinadores solicitan con motivo y
 * justificación; solo COORDINADOR o ADMIN aprueban o rechazan. Al aprobar, el activo
 * pasa a DADO_DE_BAJA. Si estaba asignado se exige primero la devolución, salvo en
 * pérdida o hurto: ahí se registra la desvinculación automáticamente.
 */
import { Router, type Request } from 'express';
import { EstadoSolicitudBaja, MotivoBaja } from '../../generated/prisma/client.js';
import { conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';

export const rutasBajas = Router();
rutasBajas.use(requiereSesion);

const ctx = (req: Request) => ({ ...contexto(req), usuarioId: req.usuario!.id });

const NOMBRES_MOTIVO: Record<MotivoBaja, string> = {
  OBSOLESCENCIA: 'obsolescencia',
  DANO_IRREPARABLE: 'daño irreparable',
  PERDIDA: 'pérdida',
  HURTO: 'hurto',
  DEVOLUCION_PROVEEDOR: 'devolución al proveedor',
};

const incluir = {
  activo: {
    select: {
      id: true,
      codigo: true,
      marca: true,
      modelo: true,
      estado: true,
      propiedad: true,
      sede: { select: { nombre: true } },
      responsable: { select: { nombres: true, apellidos: true } },
    },
  },
  solicitadaPor: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
  resueltaPor: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
} as const;

rutasBajas.get('/', requierePermiso('activos:ver'), async (req, res) => {
  const { estado, activoId } = z
    .object({ estado: z.enum(EstadoSolicitudBaja).optional(), activoId: uuid.optional() })
    .parse(req.query);
  res.json(
    await prisma.solicitudBaja.findMany({
      where: { estado, activoId },
      include: incluir,
      orderBy: { creadoEn: 'desc' },
      take: 200,
    }),
  );
});

rutasBajas.post('/', requierePermiso('bajas:solicitar'), async (req, res) => {
  const datos = z
    .object({
      activoId: uuid,
      motivo: z.enum(MotivoBaja, 'Seleccione el motivo de la baja.'),
      justificacion: z
        .string()
        .trim()
        .min(10, 'Explique la justificación (al menos 10 caracteres).')
        .max(1000),
    })
    .parse(req.body);
  const activo = await prisma.activo.findUnique({ where: { id: datos.activoId } });
  if (!activo) throw noEncontrado('El activo no existe.');
  if (ESTADOS_RETIRADOS.includes(activo.estado))
    throw conflicto('El activo ya está retirado del inventario.');
  if (datos.motivo === 'DEVOLUCION_PROVEEDOR') {
    throw solicitudInvalida(
      'La devolución de un equipo arrendado al proveedor no es una baja: se registra en el contrato de arrendamiento.',
    );
  }
  const pendiente = await prisma.solicitudBaja.findFirst({
    where: { activoId: activo.id, estado: 'PENDIENTE' },
  });
  if (pendiente)
    throw conflicto('Ya hay una solicitud de baja pendiente para este activo.', 'BAJA_PENDIENTE');

  const solicitud = await prisma.$transaction(async (tx) => {
    const s = await tx.solicitudBaja.create({
      data: { ...datos, solicitadaPorId: req.usuario!.id },
      include: incluir,
    });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'CREAR',
      entidad: 'SolicitudBaja',
      entidadId: s.id,
      nuevos: { activo: activo.codigo, motivo: datos.motivo, justificacion: datos.justificacion },
    });
    return s;
  });
  res.status(201).json(solicitud);
});

async function pendienteONoExiste(id: string) {
  const s = await prisma.solicitudBaja.findUnique({ where: { id }, include: { activo: true } });
  if (!s) throw noEncontrado('La solicitud de baja no existe.');
  if (s.estado !== 'PENDIENTE') throw conflicto('La solicitud ya fue resuelta.', 'BAJA_RESUELTA');
  return s;
}

const esquemaResolucion = z.object({ comentario: z.string().trim().max(1000).optional() });

rutasBajas.post('/:id/aprobar', requierePermiso('bajas:autorizar'), async (req, res) => {
  const { comentario } = esquemaResolucion.parse(req.body ?? {});
  const s = await pendienteONoExiste(uuid.parse(req.params.id));
  const activo = s.activo;
  if (ESTADOS_RETIRADOS.includes(activo.estado))
    throw conflicto('El activo ya está retirado del inventario.');
  const desvincular =
    activo.estado === 'ASIGNADO' && (s.motivo === 'PERDIDA' || s.motivo === 'HURTO');
  if (activo.estado === 'ASIGNADO' && !desvincular) {
    throw conflicto(
      'El activo está asignado. Registre primero la devolución con acta firmada y luego apruebe la baja.',
      'REQUIERE_DEVOLUCION',
    );
  }

  const resultado = await prisma.$transaction(async (tx) => {
    if (desvincular) {
      // Pérdida o hurto: no hay equipo que devolver ni acta que firmar.
      const m = await tx.movimiento.create({
        data: {
          tipo: 'DEVOLUCION',
          activoId: activo.id,
          sedeOrigenId: activo.sedeId,
          sedeDestinoId: activo.sedeId,
          colaboradorOrigenId: activo.responsableId,
          registradoPorId: req.usuario!.id,
          observaciones: `Desvinculación automática por baja aprobada (${NOMBRES_MOTIVO[s.motivo]}).`,
        },
      });
      await registrarEvento(tx, {
        ...ctx(req),
        accion: 'CREAR',
        entidad: 'Movimiento',
        entidadId: m.id,
        nuevos: { tipo: 'DEVOLUCION', activo: activo.codigo, observaciones: m.observaciones },
      });
    }
    const despues = await tx.activo.update({
      where: { id: activo.id },
      data: { estado: 'DADO_DE_BAJA', responsableId: null },
    });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'ELIMINAR_LOGICO',
      entidad: 'Activo',
      entidadId: activo.id,
      ...diferencias(activo, despues),
    });
    const resuelta = await tx.solicitudBaja.update({
      where: { id: s.id },
      data: {
        estado: 'APROBADA',
        resueltaPorId: req.usuario!.id,
        fechaResolucion: new Date(),
        comentarioResolucion: comentario || null,
      },
      include: incluir,
    });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'ACTUALIZAR',
      entidad: 'SolicitudBaja',
      entidadId: s.id,
      anteriores: { estado: 'PENDIENTE' },
      nuevos: { estado: 'APROBADA', comentario: comentario || null },
    });
    return resuelta;
  });
  res.json(resultado);
});

rutasBajas.post('/:id/rechazar', requierePermiso('bajas:autorizar'), async (req, res) => {
  const { comentario } = z
    .object({ comentario: z.string().trim().min(5, 'Explique el motivo del rechazo.').max(1000) })
    .parse(req.body ?? {});
  const s = await pendienteONoExiste(uuid.parse(req.params.id));
  const resultado = await prisma.$transaction(async (tx) => {
    const resuelta = await tx.solicitudBaja.update({
      where: { id: s.id },
      data: {
        estado: 'RECHAZADA',
        resueltaPorId: req.usuario!.id,
        fechaResolucion: new Date(),
        comentarioResolucion: comentario,
      },
      include: incluir,
    });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'ACTUALIZAR',
      entidad: 'SolicitudBaja',
      entidadId: s.id,
      anteriores: { estado: 'PENDIENTE' },
      nuevos: { estado: 'RECHAZADA', comentario },
    });
    return resuelta;
  });
  res.json(resultado);
});
