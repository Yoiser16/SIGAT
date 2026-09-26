import { Router, type Request } from 'express';
import { TipoMovimiento, type Prisma } from '../../generated/prisma/client.js';
import { noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { fechaIso, paginacion, textoOpcional, uuid, z } from '../../shared/validar.js';
import { contexto } from '../auditoria/auditoria.servicio.js';
import {
  conEstadoFirma,
  iniciarTraslado,
  incluirMovimiento,
  registrarAsignacion,
  registrarDevolucion,
  registrarRecepcion,
  trasladosPendientes,
} from './movimientos.servicio.js';

// HU-18, HU-21, HU-22, HU-23 y HU-24.
export const rutasMovimientos = Router();
rutasMovimientos.use(requiereSesion);

const ctx = (req: Request) => ({ ...contexto(req), usuarioId: req.usuario!.id });
const observaciones = textoOpcional.pipe(z.string().max(500).nullish());

rutasMovimientos.post('/asignacion', requierePermiso('movimientos:registrar'), async (req, res) => {
  const datos = z.object({ activoId: uuid, colaboradorId: uuid, observaciones }).parse(req.body);
  res.status(201).json(await registrarAsignacion(datos, ctx(req)));
});

rutasMovimientos.post('/devolucion', requierePermiso('movimientos:registrar'), async (req, res) => {
  const datos = z.object({ activoId: uuid, observaciones }).parse(req.body);
  res.status(201).json(await registrarDevolucion(datos, ctx(req)));
});

rutasMovimientos.post('/traslado', requierePermiso('movimientos:registrar'), async (req, res) => {
  const datos = z.object({ activoId: uuid, sedeDestinoId: uuid, observaciones }).parse(req.body);
  res.status(201).json(await iniciarTraslado(datos, ctx(req)));
});

rutasMovimientos.post(
  '/traslado/:id/recepcion',
  requierePermiso('movimientos:registrar'),
  async (req, res) => {
    const datos = z.object({ observaciones }).parse(req.body ?? {});
    res.status(201).json(await registrarRecepcion(uuid.parse(req.params.id), datos, ctx(req)));
  },
);

rutasMovimientos.get('/traslados-pendientes', requierePermiso('activos:ver'), async (req, res) => {
  const { sedeDestinoId } = z.object({ sedeDestinoId: uuid.optional() }).parse(req.query);
  res.json(await trasladosPendientes(sedeDestinoId));
});

export const esquemaFiltrosMovimientos = paginacion.extend({
  activoId: uuid.optional(),
  colaboradorId: uuid.optional(),
  sedeId: uuid.optional(),
  tipo: z.enum(TipoMovimiento).optional(),
  desde: fechaIso.optional(),
  hasta: fechaIso.optional(),
});

/** Filtros del historial; se reutilizan en la exportación (HU-36). */
export function filtroMovimientos(
  f: z.infer<typeof esquemaFiltrosMovimientos>,
): Prisma.MovimientoWhereInput {
  return {
    activoId: f.activoId,
    tipo: f.tipo,
    fecha: {
      gte: f.desde,
      // "hasta" incluye todo ese día.
      lt: f.hasta ? new Date(f.hasta.getTime() + 86_400_000) : undefined,
    },
    AND: [
      f.colaboradorId
        ? {
            OR: [
              { colaboradorOrigenId: f.colaboradorId },
              { colaboradorDestinoId: f.colaboradorId },
            ],
          }
        : {},
      f.sedeId ? { OR: [{ sedeOrigenId: f.sedeId }, { sedeDestinoId: f.sedeId }] } : {},
    ],
  };
}

// HU-24: historial de movimientos y actas, por activo, por colaborador o general.
rutasMovimientos.get('/', requierePermiso('activos:ver'), async (req, res) => {
  const f = esquemaFiltrosMovimientos.parse(req.query);
  const where = filtroMovimientos(f);
  const [datos, total] = await Promise.all([
    prisma.movimiento.findMany({
      where,
      include: incluirMovimiento,
      orderBy: [{ fecha: 'desc' }, { creadoEn: 'desc' }],
      skip: (f.pagina - 1) * f.tamano,
      take: f.tamano,
    }),
    prisma.movimiento.count({ where }),
  ]);
  res.json({ datos: await conEstadoFirma(datos), total, pagina: f.pagina, tamano: f.tamano });
});

rutasMovimientos.get('/:id', requierePermiso('activos:ver'), async (req, res) => {
  const m = await prisma.movimiento.findUnique({
    where: { id: uuid.parse(req.params.id) },
    include: {
      ...incluirMovimiento,
      activo: {
        select: {
          id: true,
          codigo: true,
          marca: true,
          modelo: true,
          serie: true,
          estado: true,
          categoria: { select: { nombre: true } },
          sede: { select: { nombre: true } },
          area: { select: { nombre: true } },
        },
      },
    },
  });
  if (!m) throw noEncontrado('El movimiento no existe.');
  const [conEstado] = await conEstadoFirma([m]);
  res.json(conEstado);
});
