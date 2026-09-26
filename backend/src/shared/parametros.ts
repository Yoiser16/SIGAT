/**
 * Parámetros de configuración guardados en la tabla Parametro (clave/valor).
 * Si un parámetro no existe en la base, se usa su valor por defecto.
 * La pantalla para editarlos es la HU-39 (Sprint 5); mientras tanto se cambian
 * con la semilla o directamente en la base.
 */
import type { Db } from './prisma.js';

export const PARAMETROS = {
  URL_PUBLICA: {
    descripcion:
      'Dirección pública de SIGAT; el código QR de cada etiqueta apunta a {URL_PUBLICA}/a/{codigo}.',
    porDefecto: () => process.env.URL_PUBLICA ?? 'http://localhost:5173',
  },
  ETIQUETA_MARGEN_SUPERIOR_MM: {
    descripcion: 'Hoja de etiquetas: margen superior de la hoja carta, en milímetros.',
    porDefecto: () => 14.7,
  },
  ETIQUETA_MARGEN_IZQUIERDO_MM: {
    descripcion: 'Hoja de etiquetas: margen izquierdo de la hoja carta, en milímetros.',
    porDefecto: () => 17,
  },
  ETIQUETA_SEPARACION_HORIZONTAL_MM: {
    descripcion: 'Hoja de etiquetas: espacio entre columnas de etiquetas, en milímetros.',
    porDefecto: () => 15.95,
  },
  ETIQUETA_SEPARACION_VERTICAL_MM: {
    descripcion: 'Hoja de etiquetas: espacio entre filas de etiquetas, en milímetros.',
    porDefecto: () => 0,
  },
  TOLERANCIA_MANTENIMIENTO_DIAS: {
    descripcion: 'Días de tolerancia para considerar un preventivo ejecutado «a tiempo» (§5.5).',
    porDefecto: () => 3,
  },
  ALERTA_MANTENIMIENTO_DIAS: {
    descripcion: 'Alertas: anticipación, en días, de los mantenimientos preventivos por vencer.',
    porDefecto: () => 7,
  },
  ALERTA_GARANTIA_DIAS: {
    descripcion: 'Alertas: anticipación, en días, de las garantías por vencer.',
    porDefecto: () => 30,
  },
  ALERTA_CONTRATO_DIAS: {
    descripcion: 'Alertas: anticipación, en días, de los contratos de arrendamiento por vencer.',
    porDefecto: () => 30,
  },
  ALERTA_TRANSITO_DIAS: {
    descripcion: 'Alertas: días en tránsito a partir de los cuales se avisa de un traslado.',
    porDefecto: () => 3,
  },
  DESTINATARIOS_ALERTAS: {
    descripcion: 'Correos que reciben el resumen diario de alertas (separados por coma).',
    porDefecto: () => 'coordinador.ti@altovalle.co, tecnico1@altovalle.co, tecnico2@altovalle.co',
  },
} as const;

export type ClaveParametro = keyof typeof PARAMETROS;

export async function leerParametros<K extends ClaveParametro>(
  db: Db,
  claves: K[],
): Promise<Record<K, unknown>> {
  const filas = await db.parametro.findMany({ where: { clave: { in: claves } } });
  const resultado = {} as Record<K, unknown>;
  for (const clave of claves) {
    resultado[clave] =
      filas.find((f) => f.clave === clave)?.valor ?? PARAMETROS[clave].porDefecto();
  }
  return resultado;
}

/** Valores iniciales para la semilla. */
export function parametrosIniciales() {
  return (Object.keys(PARAMETROS) as ClaveParametro[]).map((clave) => ({
    clave,
    valor: PARAMETROS[clave].porDefecto(),
    descripcion: PARAMETROS[clave].descripcion,
  }));
}
