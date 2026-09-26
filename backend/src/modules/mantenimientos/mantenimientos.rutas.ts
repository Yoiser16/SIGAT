/**
 * HU-26 a HU-28: rutas de mantenimientos.
 * GET  /mantenimientos?vista=proximos|vencidos|ejecutados|todos
 * POST /mantenimientos                 programar preventivo o registrar correctivo
 * POST /mantenimientos/:id/iniciar     enviar el equipo a mantenimiento
 * POST /mantenimientos/:id/ejecutar    registrar la ejecución (diagnóstico, actividades, costo)
 * POST /mantenimientos/:id/cancelar
 */
import { Router, type Request } from 'express';
import type { Prisma } from '../../generated/prisma/client.js';
import { TipoMantenimiento } from '../../generated/prisma/client.js';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { fechaIso, paginacion, textoOpcional, uuid, z } from '../../shared/validar.js';
import { contexto } from '../auditoria/auditoria.servicio.js';
import {
  aTiempo,
  cancelarMantenimiento,
  crearMantenimiento,
  ejecutarMantenimiento,
  hoyBogota,
  incluirMantenimiento,
  iniciarMantenimiento,
  sumarDias,
} from './mantenimientos.servicio.js';

export const rutasMantenimientos = Router();
rutasMantenimientos.use(requiereSesion);

const ctx = (req: Request) => ({ ...contexto(req), usuarioId: req.usuario!.id });

const VISTAS = ['proximos', 'vencidos', 'ejecutados', 'todos'] as const;

export const esquemaFiltrosMantenimientos = paginacion.extend({
  vista: z.enum(VISTAS).default('proximos'),
  tipo: z.enum(TipoMantenimiento).optional(),
  sedeId: uuid.optional(),
  activoId: uuid.optional(),
  q: z.string().trim().max(100).optional(),
});
type FiltrosMantenimientos = z.infer<typeof esquemaFiltrosMantenimientos>;

function filtroBase(f: FiltrosMantenimientos): Prisma.MantenimientoWhereInput {
  const activo: Prisma.ActivoWhereInput = {};
  if (f.sedeId) activo.sedeId = f.sedeId;
  if (f.q) activo.codigo = { contains: f.q.toUpperCase() };
  return { tipo: f.tipo, activoId: f.activoId, activo };
}

function porVista(hoy: Date): Record<(typeof VISTAS)[number], Prisma.MantenimientoWhereInput> {
  return {
    proximos: { estado: 'PROGRAMADO', fechaProgramada: { gte: hoy } },
    vencidos: { estado: 'PROGRAMADO', fechaProgramada: { lt: hoy } },
    ejecutados: { estado: 'EJECUTADO' },
    todos: {},
  };
}

/** Filtros y orden de la vista; se reutilizan en la exportación (HU-36). */
export function consultaMantenimientos(f: FiltrosMantenimientos, hoy = hoyBogota()) {
  const where = { ...filtroBase(f), ...porVista(hoy)[f.vista] };
  const orderBy: Prisma.MantenimientoOrderByWithRelationInput[] =
    f.vista === 'ejecutados' || f.vista === 'todos'
      ? [{ fechaEjecucion: { sort: 'desc', nulls: 'last' } }, { creadoEn: 'desc' }]
      : [{ fechaProgramada: 'asc' }];
  return { where, orderBy };
}

rutasMantenimientos.get('/', requierePermiso('activos:ver'), async (req, res) => {
  const filtros = esquemaFiltrosMantenimientos.parse(req.query);
  const hoy = hoyBogota();
  const { TOLERANCIA_MANTENIMIENTO_DIAS, ALERTA_MANTENIMIENTO_DIAS } = await leerParametros(
    prisma,
    ['TOLERANCIA_MANTENIMIENTO_DIAS', 'ALERTA_MANTENIMIENTO_DIAS'],
  );
  const tolerancia = Number(TOLERANCIA_MANTENIMIENTO_DIAS);

  const base = filtroBase(filtros);
  const vistas = porVista(hoy);
  const { where, orderBy: orden } = consultaMantenimientos(filtros, hoy);

  const limite7 = sumarDias(hoy, Number(ALERTA_MANTENIMIENTO_DIAS));
  const [total, datos, proximos, porVencer, vencidos, ejecutados] = await Promise.all([
    prisma.mantenimiento.count({ where }),
    prisma.mantenimiento.findMany({
      where,
      include: incluirMantenimiento,
      orderBy: orden,
      skip: (filtros.pagina - 1) * filtros.tamano,
      take: filtros.tamano,
    }),
    prisma.mantenimiento.count({ where: { ...base, ...vistas.proximos } }),
    prisma.mantenimiento.count({
      where: { ...base, estado: 'PROGRAMADO', fechaProgramada: { gte: hoy, lte: limite7 } },
    }),
    prisma.mantenimiento.count({ where: { ...base, ...vistas.vencidos } }),
    prisma.mantenimiento.findMany({
      where: { ...base, tipo: 'PREVENTIVO', estado: 'EJECUTADO' },
      select: { tipo: true, estado: true, fechaProgramada: true, fechaEjecucion: true },
    }),
  ]);
  const aTiempoCant = ejecutados.filter((m) => aTiempo(m, tolerancia)).length;

  res.json({
    datos: datos.map((m) => ({ ...m, aTiempo: aTiempo(m, tolerancia) })),
    total,
    pagina: filtros.pagina,
    tamano: filtros.tamano,
    resumen: {
      proximos,
      porVencer,
      vencidos,
      preventivosEjecutados: ejecutados.length,
      preventivosATiempo: aTiempoCant,
      porcentajeATiempo: ejecutados.length
        ? Math.round((aTiempoCant / ejecutados.length) * 1000) / 10
        : null,
      toleranciaDias: tolerancia,
      anticipacionDias: Number(ALERTA_MANTENIMIENTO_DIAS),
    },
  });
});

rutasMantenimientos.post('/', requierePermiso('mantenimientos:gestionar'), async (req, res) => {
  const datos = z
    .object({
      activoId: uuid,
      tipo: z.enum(TipoMantenimiento, 'Seleccione el tipo de mantenimiento.'),
      fechaProgramada: fechaIso.optional(),
      diagnostico: textoOpcional,
      enviarAMantenimiento: z.boolean().default(false),
    })
    .parse(req.body);
  res.status(201).json(await crearMantenimiento(datos, ctx(req)));
});

rutasMantenimientos.post(
  '/:id/iniciar',
  requierePermiso('mantenimientos:gestionar'),
  async (req, res) => {
    res.json(await iniciarMantenimiento(uuid.parse(req.params.id), ctx(req)));
  },
);

rutasMantenimientos.post(
  '/:id/ejecutar',
  requierePermiso('mantenimientos:gestionar'),
  async (req, res) => {
    const datos = z
      .object({
        fechaEjecucion: fechaIso,
        diagnostico: z.string().trim().min(3, 'Escriba el diagnóstico.').max(2000),
        actividades: z.string().trim().min(3, 'Describa las actividades realizadas.').max(2000),
        costo: z.coerce
          .number('El costo debe ser un número.')
          .min(0, 'El costo no puede ser negativo.')
          .max(999_999_999_999)
          .nullish(),
      })
      .parse(req.body);
    res.json(await ejecutarMantenimiento(uuid.parse(req.params.id), datos, ctx(req)));
  },
);

rutasMantenimientos.post(
  '/:id/cancelar',
  requierePermiso('mantenimientos:gestionar'),
  async (req, res) => {
    const { motivo } = z
      .object({ motivo: z.string().trim().min(5, 'Explique por qué se cancela.').max(500) })
      .parse(req.body ?? {});
    res.json(await cancelarMantenimiento(uuid.parse(req.params.id), motivo, ctx(req)));
  },
);
