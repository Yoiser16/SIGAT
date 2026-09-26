/**
 * HU-35 y HU-36 (RF-12): GET /exportar/:recurso?formato=xlsx|csv
 * Recursos: activos, movimientos y mantenimientos, con los mismos filtros de cada
 * pantalla (sin paginación). Cada exportación queda en la bitácora (acción EXPORTAR).
 */
import { Router, type Request, type Response } from 'express';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { z } from '../../shared/validar.js';
import {
  NOMBRE_ESTADO_ACTIVO,
  NOMBRE_ESTADO_FIRMA,
  NOMBRE_ESTADO_MANTENIMIENTO,
  NOMBRE_PROPIEDAD,
  NOMBRE_TIPO_MANTENIMIENTO,
  NOMBRE_TIPO_MOVIMIENTO,
  nombrePersona,
} from '../../shared/nombres.js';
import { contexto, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { construirFiltro, esquemaFiltros } from '../activos/activos.rutas.js';
import { aTiempo } from '../mantenimientos/mantenimientos.servicio.js';
import {
  consultaMantenimientos,
  esquemaFiltrosMantenimientos,
} from '../mantenimientos/mantenimientos.rutas.js';
import { esquemaFiltrosMovimientos, filtroMovimientos } from '../movimientos/movimientos.rutas.js';
import { conEstadoFirma, incluirMovimiento } from '../movimientos/movimientos.servicio.js';
import { generarCsv, generarXlsx, marcaDeTiempo, TIPOS_ARCHIVO, type Hoja } from './tabla.js';

export const rutasExportar = Router();
rutasExportar.use(requiereSesion, requierePermiso('tablero:ver'));

/** Límite de filas por exportación (el inventario completo tiene unas 440). */
const MAXIMO = 20_000;
const formato = z.object({ formato: z.enum(['xlsx', 'csv'], 'Use formato=xlsx o formato=csv.') });
const sinPaginacion = { pagina: undefined, tamano: undefined };
const PESOS = '"$" #,##0';

const VISTAS: Record<string, string> = {
  proximos: 'Próximos',
  vencidos: 'Vencidos',
  ejecutados: 'Ejecutados',
  todos: 'Todos',
};

/**
 * Filtros aplicados, en términos que entiende quien lee la bitácora: nombres en vez
 * de identificadores y sin los valores por defecto (orden por código ascendente).
 */
async function filtrosLegibles(f: Record<string, unknown>) {
  const id = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : undefined);
  const [sede, area, categoria, colaborador, activo] = await Promise.all([
    id('sedeId') ? prisma.sede.findUnique({ where: { id: id('sedeId') } }) : null,
    id('areaId') ? prisma.area.findUnique({ where: { id: id('areaId') } }) : null,
    id('categoriaId') ? prisma.categoria.findUnique({ where: { id: id('categoriaId') } }) : null,
    (id('colaboradorId') ?? id('responsableId'))
      ? prisma.colaborador.findUnique({
          where: { id: (id('colaboradorId') ?? id('responsableId'))! },
        })
      : null,
    id('activoId') ? prisma.activo.findUnique({ where: { id: id('activoId') } }) : null,
  ]);
  const fecha = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : undefined);
  const estado = f.estado as keyof typeof NOMBRE_ESTADO_ACTIVO | undefined;
  const tipo = f.tipo as string | undefined;
  const legibles: Record<string, unknown> = {
    busqueda: f.q || undefined,
    vista: typeof f.vista === 'string' ? VISTAS[f.vista] : undefined,
    sede: sede?.nombre,
    area: area?.nombre,
    categoria: categoria?.nombre,
    colaborador: colaborador ? nombrePersona(colaborador) : undefined,
    activo: activo?.codigo,
    estado: estado ? NOMBRE_ESTADO_ACTIVO[estado] : undefined,
    tipo: tipo
      ? ((NOMBRE_TIPO_MOVIMIENTO as Record<string, string>)[tipo] ??
        (NOMBRE_TIPO_MANTENIMIENTO as Record<string, string>)[tipo])
      : undefined,
    propiedad: f.propiedad
      ? NOMBRE_PROPIEDAD[f.propiedad as keyof typeof NOMBRE_PROPIEDAD]
      : undefined,
    requiereRevision: f.requiereRevision,
    incluirRetirados: f.incluirRetirados || undefined,
    desde: fecha(f.desde),
    hasta: fecha(f.hasta),
    orden: f.orden && f.orden !== 'codigo' ? f.orden : undefined,
    direccion: f.direccion === 'desc' ? 'Descendente' : undefined,
  };
  const limpios = Object.fromEntries(Object.entries(legibles).filter(([, v]) => v !== undefined));
  return Object.keys(limpios).length ? limpios : 'Sin filtros (todo el recurso)';
}

async function enviar<T>(
  req: Request,
  res: Response,
  recurso: string,
  hoja: Hoja<T>,
  filtros: Record<string, unknown>,
) {
  const { formato: f } = formato.parse(req.query);
  const archivo =
    f === 'xlsx'
      ? await generarXlsx([hoja], {
          texto: `SIGAT — ${hoja.nombre}`,
          subtitulo: `Distribuciones Altovalle S.A.S. · Generado el ${marcaDeTiempo().replace('_', ' ')} · ${hoja.filas.length} registros`,
        })
      : generarCsv(hoja);
  const aplicados = await filtrosLegibles(filtros);
  await prisma.$transaction((tx) =>
    registrarEvento(tx, {
      ...contexto(req),
      accion: 'EXPORTAR',
      entidad: recurso,
      nuevos: {
        formato: f === 'xlsx' ? 'Excel' : 'CSV',
        registros: hoja.filas.length,
        filtros: aplicados,
      },
    }),
  );
  res
    .type(TIPOS_ARCHIVO[f])
    .attachment(`sigat-${recurso.toLowerCase()}-${marcaDeTiempo()}.${f}`)
    .send(archivo);
}

// ─────────── HU-35: inventario con los filtros aplicados ───────────
rutasExportar.get('/activos', async (req, res) => {
  const f = esquemaFiltros.parse({ ...req.query, ...sinPaginacion });
  const filas = await prisma.activo.findMany({
    where: construirFiltro(f),
    orderBy: { [f.orden]: f.direccion },
    take: MAXIMO,
    include: {
      categoria: { select: { nombre: true } },
      sede: { select: { nombre: true } },
      area: { select: { nombre: true } },
      responsable: { select: { nombres: true, apellidos: true, documento: true } },
      contrato: { select: { numero: true } },
    },
  });
  type Fila = (typeof filas)[number];
  const esp = (a: Fila, k: string) =>
    (a.especificaciones as Record<string, string> | null)?.[k] ?? '';
  const { pagina: _p, tamano: _t, ...filtros } = f;
  await enviar<Fila>(
    req,
    res,
    'Activos',
    {
      nombre: 'Inventario de activos',
      filas,
      columnas: [
        { titulo: 'Código', valor: (a) => a.codigo, ancho: 14 },
        { titulo: 'Categoría', valor: (a) => a.categoria.nombre, ancho: 18 },
        { titulo: 'Marca', valor: (a) => a.marca },
        { titulo: 'Modelo', valor: (a) => a.modelo, ancho: 22 },
        { titulo: 'Serie', valor: (a) => a.serie, ancho: 18 },
        { titulo: 'Estado', valor: (a) => NOMBRE_ESTADO_ACTIVO[a.estado], ancho: 16 },
        { titulo: 'Sede', valor: (a) => a.sede.nombre, ancho: 22 },
        { titulo: 'Área', valor: (a) => a.area?.nombre, ancho: 20 },
        { titulo: 'Responsable', valor: (a) => nombrePersona(a.responsable), ancho: 28 },
        { titulo: 'Documento responsable', valor: (a) => a.responsable?.documento },
        { titulo: 'Propiedad', valor: (a) => NOMBRE_PROPIEDAD[a.propiedad] },
        { titulo: 'Contrato', valor: (a) => a.contrato?.numero },
        {
          titulo: 'Valor de compra',
          valor: (a) => (a.valorCompra === null ? null : Number(a.valorCompra)),
          formato: PESOS,
          ancho: 16,
        },
        { titulo: 'Fecha de compra', valor: (a) => a.fechaCompra, ancho: 14 },
        { titulo: 'Fin de garantía', valor: (a) => a.fechaFinGarantia, ancho: 14 },
        { titulo: 'Procesador', valor: (a) => esp(a, 'procesador') },
        { titulo: 'RAM', valor: (a) => esp(a, 'ram') },
        { titulo: 'Almacenamiento', valor: (a) => esp(a, 'almacenamiento') },
        { titulo: 'Sistema operativo', valor: (a) => esp(a, 'sistemaOperativo') },
        { titulo: 'Requiere revisión', valor: (a) => a.requiereRevision },
        { titulo: 'Observaciones', valor: (a) => a.observaciones, ancho: 40 },
      ],
    },
    filtros,
  );
});

// ─────────── HU-36: movimientos ───────────
rutasExportar.get('/movimientos', async (req, res) => {
  const f = esquemaFiltrosMovimientos.parse({ ...req.query, ...sinPaginacion });
  const filas = await conEstadoFirma(
    await prisma.movimiento.findMany({
      where: filtroMovimientos(f),
      include: incluirMovimiento,
      orderBy: [{ fecha: 'desc' }, { creadoEn: 'desc' }],
      take: MAXIMO,
    }),
  );
  type Fila = (typeof filas)[number];
  const { pagina: _p, tamano: _t, ...filtros } = f;
  await enviar<Fila>(
    req,
    res,
    'Movimientos',
    {
      nombre: 'Movimientos',
      filas,
      columnas: [
        { titulo: 'Fecha', valor: (m) => m.fecha, ancho: 17 },
        { titulo: 'Tipo', valor: (m) => NOMBRE_TIPO_MOVIMIENTO[m.tipo], ancho: 20 },
        { titulo: 'Activo', valor: (m) => m.activo.codigo, ancho: 14 },
        { titulo: 'Equipo', valor: (m) => `${m.activo.marca} ${m.activo.modelo}`, ancho: 26 },
        { titulo: 'Sede origen', valor: (m) => m.sedeOrigen?.nombre, ancho: 20 },
        { titulo: 'Sede destino', valor: (m) => m.sedeDestino?.nombre, ancho: 20 },
        {
          titulo: 'Entrega / devuelve',
          valor: (m) => nombrePersona(m.colaboradorOrigen),
          ancho: 26,
        },
        { titulo: 'Recibe', valor: (m) => nombrePersona(m.colaboradorDestino), ancho: 26 },
        { titulo: 'Acta', valor: (m) => m.acta?.numero, ancho: 16 },
        { titulo: 'Estado del acta', valor: (m) => NOMBRE_ESTADO_FIRMA[m.estadoFirma], ancho: 22 },
        { titulo: 'Registró', valor: (m) => nombrePersona(m.registradoPor.colaborador), ancho: 26 },
        { titulo: 'Observaciones', valor: (m) => m.observaciones, ancho: 40 },
      ],
    },
    filtros,
  );
});

// ─────────── HU-36: mantenimientos ───────────
rutasExportar.get('/mantenimientos', async (req, res) => {
  const f = esquemaFiltrosMantenimientos.parse({ ...req.query, ...sinPaginacion });
  const { where, orderBy } = consultaMantenimientos(f);
  const [filas, p] = await Promise.all([
    prisma.mantenimiento.findMany({
      where,
      orderBy,
      take: MAXIMO,
      include: {
        activo: {
          select: {
            codigo: true,
            marca: true,
            modelo: true,
            sede: { select: { nombre: true } },
            categoria: { select: { nombre: true } },
          },
        },
        tecnico: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
      },
    }),
    leerParametros(prisma, ['TOLERANCIA_MANTENIMIENTO_DIAS']),
  ]);
  const tolerancia = Number(p.TOLERANCIA_MANTENIMIENTO_DIAS);
  type Fila = (typeof filas)[number];
  const { pagina: _p, tamano: _t, ...filtros } = f;
  await enviar<Fila>(
    req,
    res,
    'Mantenimientos',
    {
      nombre: 'Mantenimientos',
      filas,
      columnas: [
        { titulo: 'Activo', valor: (m) => m.activo.codigo, ancho: 14 },
        { titulo: 'Equipo', valor: (m) => `${m.activo.marca} ${m.activo.modelo}`, ancho: 26 },
        { titulo: 'Categoría', valor: (m) => m.activo.categoria.nombre, ancho: 18 },
        { titulo: 'Sede', valor: (m) => m.activo.sede.nombre, ancho: 20 },
        { titulo: 'Tipo', valor: (m) => NOMBRE_TIPO_MANTENIMIENTO[m.tipo] },
        { titulo: 'Estado', valor: (m) => NOMBRE_ESTADO_MANTENIMIENTO[m.estado] },
        { titulo: 'Fecha programada', valor: (m) => m.fechaProgramada, ancho: 16 },
        { titulo: 'Fecha de ejecución', valor: (m) => m.fechaEjecucion, ancho: 16 },
        {
          titulo: 'A tiempo',
          valor: (m) => {
            const t = aTiempo(m, tolerancia);
            return t === null ? '' : t ? 'Sí' : 'No';
          },
        },
        { titulo: 'Técnico', valor: (m) => nombrePersona(m.tecnico?.colaborador), ancho: 26 },
        { titulo: 'Diagnóstico', valor: (m) => m.diagnostico, ancho: 40 },
        { titulo: 'Actividades', valor: (m) => m.actividades, ancho: 40 },
        {
          titulo: 'Costo',
          valor: (m) => (m.costo === null ? null : Number(m.costo)),
          formato: PESOS,
          ancho: 14,
        },
        { titulo: 'Generado automáticamente', valor: (m) => m.generadoAutomaticamente },
      ],
    },
    filtros,
  );
});
