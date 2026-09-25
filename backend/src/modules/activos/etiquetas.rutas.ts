import { Router } from 'express';
import { solicitudInvalida } from '../../shared/errores.js';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { construirFiltro, esquemaFiltros } from './activos.rutas.js';
import { generarPdfEtiquetas, POR_HOJA } from './etiquetas.servicio.js';

// HU-11: etiquetas QR de un activo o de un lote, en PDF.
export const rutasEtiquetas = Router();
rutasEtiquetas.use(requiereSesion, requierePermiso('etiquetas:generar'));

const MAXIMO = 1000;

const esquema = z
  .object({
    /** Activos seleccionados uno a uno. */
    ids: z.array(uuid).min(1).max(MAXIMO).optional(),
    /** O un lote por filtros (los mismos del listado de activos). */
    filtros: esquemaFiltros.omit({ pagina: true, tamano: true }).partial().optional(),
    /** Casilla de la hoja (1–30) donde se imprime la primera etiqueta. */
    posicionInicial: z.number().int().min(1).max(POR_HOJA).default(1),
  })
  .refine((d) => d.ids || d.filtros, 'Indique los activos (ids) o un filtro (filtros).');

rutasEtiquetas.post('/pdf', async (req, res) => {
  const datos = esquema.parse(req.body);
  const where = datos.ids
    ? { id: { in: datos.ids } }
    : construirFiltro(esquemaFiltros.parse({ ...datos.filtros }));
  const activos = await prisma.activo.findMany({
    where,
    select: { codigo: true },
    orderBy: { codigo: 'asc' },
    take: MAXIMO + 1,
  });
  if (!activos.length) throw solicitudInvalida('No hay activos para imprimir con esa selección.');
  if (activos.length > MAXIMO) {
    throw solicitudInvalida(`La selección supera ${MAXIMO} etiquetas. Aplique más filtros.`);
  }

  const p = await leerParametros(prisma, [
    'URL_PUBLICA',
    'ETIQUETA_MARGEN_SUPERIOR_MM',
    'ETIQUETA_MARGEN_IZQUIERDO_MM',
    'ETIQUETA_SEPARACION_HORIZONTAL_MM',
    'ETIQUETA_SEPARACION_VERTICAL_MM',
  ]);
  const codigos = activos.map((a) => a.codigo);
  const pdf = await generarPdfEtiquetas(
    codigos,
    {
      urlPublica: String(p.URL_PUBLICA),
      margenSuperiorMm: Number(p.ETIQUETA_MARGEN_SUPERIOR_MM),
      margenIzquierdoMm: Number(p.ETIQUETA_MARGEN_IZQUIERDO_MM),
      separacionHorizontalMm: Number(p.ETIQUETA_SEPARACION_HORIZONTAL_MM),
      separacionVerticalMm: Number(p.ETIQUETA_SEPARACION_VERTICAL_MM),
    },
    datos.posicionInicial,
  );

  await registrarEvento(prisma, {
    ...contexto(req),
    accion: 'EXPORTAR',
    entidad: 'EtiquetasQR',
    nuevos: {
      cantidad: codigos.length,
      codigos:
        codigos.length <= 50
          ? codigos
          : [...codigos.slice(0, 50), `… y ${codigos.length - 50} más`],
    },
  });

  const nombre =
    codigos.length === 1 ? `etiqueta-${codigos[0]}.pdf` : `etiquetas-${codigos.length}.pdf`;
  res
    .type('application/pdf')
    .setHeader('Content-Disposition', `attachment; filename="${nombre}"`)
    .setHeader('X-Total-Etiquetas', String(codigos.length))
    .send(pdf);
});
