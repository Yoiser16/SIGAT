/**
 * Parámetros de configuración guardados en la tabla Parametro (clave/valor).
 * Si un parámetro no existe en la base, se usa su valor por defecto.
 * El administrador los edita en la pantalla de parámetros (HU-39) o con
 * `npm run parametro -- CLAVE valor`. Cada uno tiene su validación.
 */
import type { Db } from './prisma.js';
import { z } from './validar.js';

const dias = (max: number) =>
  z.coerce
    .number('Debe ser un número.')
    .int('Debe ser un número entero de días.')
    .min(0, 'No puede ser negativo.')
    .max(max, `No puede ser mayor que ${max}.`);
const milimetros = z.coerce
  .number('Debe ser un número.')
  .min(0, 'No puede ser negativo.')
  .max(60, 'No puede ser mayor que 60 mm.');

export const PARAMETROS = {
  URL_PUBLICA: {
    grupo: 'General',
    etiqueta: 'URL pública de SIGAT',
    descripcion:
      'Dirección pública de SIGAT; el código QR de cada etiqueta apunta a {URL_PUBLICA}/a/{codigo}.',
    porDefecto: () => process.env.URL_PUBLICA ?? 'http://localhost:5173',
    esquema: z
      .string()
      .trim()
      .regex(
        /^https?:\/\/[^\s/]+(:\d+)?(\/[^\s]*)?$/,
        'Escriba una dirección como https://sigat.altovalle.co',
      )
      .transform((v) => v.replace(/\/+$/, '')),
  },
  TOLERANCIA_MANTENIMIENTO_DIAS: {
    grupo: 'Mantenimientos',
    etiqueta: 'Tolerancia para «a tiempo» (días)',
    descripcion: 'Días de tolerancia para considerar un preventivo ejecutado «a tiempo» (§5.5).',
    porDefecto: () => 3,
    esquema: dias(30),
  },
  ALERTA_MANTENIMIENTO_DIAS: {
    grupo: 'Alertas',
    etiqueta: 'Anticipación de mantenimientos (días)',
    descripcion: 'Alertas: anticipación, en días, de los mantenimientos preventivos por vencer.',
    porDefecto: () => 7,
    esquema: dias(90),
  },
  ALERTA_GARANTIA_DIAS: {
    grupo: 'Alertas',
    etiqueta: 'Anticipación de garantías (días)',
    descripcion: 'Alertas: anticipación, en días, de las garantías por vencer.',
    porDefecto: () => 30,
    esquema: dias(365),
  },
  ALERTA_CONTRATO_DIAS: {
    grupo: 'Alertas',
    etiqueta: 'Anticipación de contratos (días)',
    descripcion: 'Alertas: anticipación, en días, de los contratos de arrendamiento por vencer.',
    porDefecto: () => 30,
    esquema: dias(365),
  },
  ALERTA_TRANSITO_DIAS: {
    grupo: 'Alertas',
    etiqueta: 'Días en tránsito para alertar',
    descripcion: 'Alertas: días en tránsito a partir de los cuales se avisa de un traslado.',
    porDefecto: () => 3,
    esquema: dias(60),
  },
  DESTINATARIOS_ALERTAS: {
    grupo: 'Alertas',
    etiqueta: 'Destinatarios del correo de alertas',
    descripcion: 'Correos que reciben el resumen diario de alertas (separados por coma).',
    porDefecto: () => 'coordinador.ti@altovalle.co, tecnico1@altovalle.co, tecnico2@altovalle.co',
    esquema: z
      .string()
      .trim()
      .transform((v) => v.split(/[,;\s]+/).filter(Boolean))
      .pipe(
        z
          .array(z.email('Uno de los correos no es válido.'))
          .min(1, 'Escriba al menos un correo.')
          .max(20, 'Máximo 20 destinatarios.'),
      )
      .transform((lista) => [...new Set(lista.map((c) => c.toLowerCase()))].join(', ')),
  },
  ETIQUETA_MARGEN_SUPERIOR_MM: {
    grupo: 'Etiquetas QR',
    etiqueta: 'Margen superior (mm)',
    descripcion: 'Hoja de etiquetas: margen superior de la hoja carta, en milímetros.',
    porDefecto: () => 14.7,
    esquema: milimetros,
  },
  ETIQUETA_MARGEN_IZQUIERDO_MM: {
    grupo: 'Etiquetas QR',
    etiqueta: 'Margen izquierdo (mm)',
    descripcion: 'Hoja de etiquetas: margen izquierdo de la hoja carta, en milímetros.',
    porDefecto: () => 17,
    esquema: milimetros,
  },
  ETIQUETA_SEPARACION_HORIZONTAL_MM: {
    grupo: 'Etiquetas QR',
    etiqueta: 'Separación entre columnas (mm)',
    descripcion: 'Hoja de etiquetas: espacio entre columnas de etiquetas, en milímetros.',
    porDefecto: () => 15.95,
    esquema: milimetros,
  },
  ETIQUETA_SEPARACION_VERTICAL_MM: {
    grupo: 'Etiquetas QR',
    etiqueta: 'Separación entre filas (mm)',
    descripcion: 'Hoja de etiquetas: espacio entre filas de etiquetas, en milímetros.',
    porDefecto: () => 0,
    esquema: milimetros,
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

/** Valida y normaliza el valor de un parámetro. Lanza ZodError con el mensaje en español. */
export function validarParametro(clave: ClaveParametro, valor: unknown): string | number {
  return PARAMETROS[clave].esquema.parse(valor);
}

/** Valores iniciales para la semilla. */
export function parametrosIniciales() {
  return (Object.keys(PARAMETROS) as ClaveParametro[]).map((clave) => ({
    clave,
    valor: PARAMETROS[clave].porDefecto(),
    descripcion: PARAMETROS[clave].descripcion,
  }));
}
