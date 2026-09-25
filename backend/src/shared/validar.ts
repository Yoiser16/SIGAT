import { z } from 'zod';

// Mensajes de validación de zod en español.
z.config(z.locales.es());

export const uuid = z.uuid({ message: 'Identificador no válido.' });

/** Fecha en formato AAAA-MM-DD (se guarda como fecha sin hora). */
export const fechaIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use el formato AAAA-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Fecha no válida.')
  .transform((v) => new Date(`${v}T00:00:00.000Z`));

export const paginacion = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  tamano: z.coerce.number().int().min(1).max(100).default(20),
});

/** Parámetro de consulta "true"/"false". */
export const booleanoQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

/** Texto opcional: la cadena vacía se guarda como null. */
export const textoOpcional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .nullish();

/** Convierte un valor a JSON plano (Decimal y Date a texto) para la bitácora. */
export function aJson<T>(valor: T): unknown {
  return valor === undefined ? undefined : JSON.parse(JSON.stringify(valor));
}

export { z };
