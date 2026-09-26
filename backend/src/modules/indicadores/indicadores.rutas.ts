/**
 * HU-33: GET /indicadores?sedeId=&desde=&hasta=
 * HU-34: GET /lineas-base y PUT /lineas-base (solo ADMIN)
 */
import { Router } from 'express';
import { conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { fechaIso, uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { hoyBogota } from '../mantenimientos/mantenimientos.servicio.js';
import { calcularIndicadores, INDICADORES, type ClaveIndicador } from './indicadores.servicio.js';

export const rutasIndicadores = Router();
rutasIndicadores.use(requiereSesion);

rutasIndicadores.get('/', requierePermiso('tablero:ver'), async (req, res) => {
  const hoy = hoyBogota();
  const f = z
    .object({
      sedeId: uuid.optional(),
      desde: fechaIso.optional(),
      hasta: fechaIso.optional(),
    })
    .parse(req.query);
  // Por defecto: desde el 1 de enero del año en curso hasta hoy.
  const desde = f.desde ?? new Date(Date.UTC(hoy.getUTCFullYear(), 0, 1));
  const hasta = f.hasta ?? hoy;
  if (hasta < desde) throw solicitudInvalida('La fecha final debe ser posterior a la inicial.');
  res.json(await calcularIndicadores({ sedeId: f.sedeId, desde, hasta }));
});

export const rutasLineasBase = Router();
rutasLineasBase.use(requiereSesion);

const incluirSede = { sede: { select: { id: true, codigo: true, nombre: true } } } as const;

rutasLineasBase.get('/', requierePermiso('tablero:ver'), async (_req, res) => {
  const filas = await prisma.lineaBase.findMany({
    include: incluirSede,
    orderBy: [{ indicador: 'asc' }, { sedeId: { sort: 'asc', nulls: 'first' } }],
  });
  res.json({
    indicadores: Object.entries(INDICADORES).map(([clave, i]) => ({ clave, ...i })),
    lineasBase: filas,
  });
});

const CLAVES = Object.keys(INDICADORES) as [ClaveIndicador, ...ClaveIndicador[]];
const esquemaLinea = z.object({
  id: uuid.optional(),
  indicador: z.enum(CLAVES, 'Indicador no válido.'),
  sedeId: uuid.nullable(),
  valor: z.coerce.number('El valor debe ser un número.').min(0, 'No puede ser negativo.').max(1e6),
  fuente: z.string().trim().min(3, 'Indique la fuente del dato.').max(200),
  fecha: fechaIso,
});

/**
 * Guarda las líneas base: las filas con id se actualizan y las filas sin id se crean. La unidad sale del indicador.
 * No puede haber dos líneas base para el mismo indicador y la misma sede.
 */
rutasLineasBase.put('/', requierePermiso('parametros:editar'), async (req, res) => {
  const { lineas } = z.object({ lineas: z.array(esquemaLinea).max(100) }).parse(req.body);
  const claves = lineas.map((l) => `${l.indicador}|${l.sedeId ?? ''}`);
  const repetida = claves.find((c, i) => claves.indexOf(c) !== i);
  if (repetida) {
    const [indicador] = repetida.split('|');
    throw conflicto(
      `Hay dos líneas base de «${INDICADORES[indicador as ClaveIndicador].nombre}» para la misma sede.`,
      'LINEA_BASE_DUPLICADA',
    );
  }
  const actuales = await prisma.lineaBase.findMany();
  // Filas existentes que no vienen en la solicitud: se conservan y cuentan para duplicados.
  for (const a of actuales) {
    if (lineas.some((l) => l.id === a.id)) continue;
    if (claves.includes(`${a.indicador}|${a.sedeId ?? ''}`)) {
      throw conflicto(
        'Ya existe una línea base para ese indicador y esa sede.',
        'LINEA_BASE_DUPLICADA',
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    const ctx = contexto(req);
    for (const { id, ...l } of lineas) {
      const datos = { ...l, unidad: INDICADORES[l.indicador].unidad };
      if (id) {
        const antes = actuales.find((a) => a.id === id);
        if (!antes) throw noEncontrado('Una de las líneas base no existe.');
        const despues = await tx.lineaBase.update({ where: { id }, data: datos });
        const cambios = diferencias(antes, despues);
        if (Object.keys(cambios.nuevos).length) {
          await registrarEvento(tx, {
            ...ctx,
            accion: 'ACTUALIZAR',
            entidad: 'LineaBase',
            entidadId: id,
            ...cambios,
          });
        }
      } else {
        const creada = await tx.lineaBase.create({ data: datos });
        await registrarEvento(tx, {
          ...ctx,
          accion: 'CREAR',
          entidad: 'LineaBase',
          entidadId: creada.id,
          nuevos: creada,
        });
      }
    }
  });
  const filas = await prisma.lineaBase.findMany({
    include: incluirSede,
    orderBy: [{ indicador: 'asc' }, { sedeId: { sort: 'asc', nulls: 'first' } }],
  });
  res.json({ lineasBase: filas });
});
