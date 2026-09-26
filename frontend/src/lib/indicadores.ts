import type { Indicador } from '../api/tipos';

const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

/** «10,7 %», «216 horas», «35 minutos» o «—» si no hay dato. */
export function formatearValor(valor: number | null | undefined, unidad: string): string {
  if (valor === null || valor === undefined) return '—';
  return unidad === '%' ? `${numero.format(valor)} %` : `${numero.format(valor)} ${unidad}`;
}

/**
 * Lectura de la variación frente a la línea base: si mejoró o empeoró depende del
 * indicador (el índice de discrepancia mejora al bajar; el cumplimiento, al subir).
 */
export function lecturaVariacion(i: Pick<Indicador, 'variacion' | 'mejorSiBaja'>): {
  texto: string;
  tono: 'mejora' | 'empeora' | 'igual' | 'sin-dato';
} {
  if (i.variacion === null) return { texto: 'Sin comparación', tono: 'sin-dato' };
  if (i.variacion === 0) return { texto: 'Igual a la línea base', tono: 'igual' };
  const flecha = i.variacion > 0 ? '▲' : '▼';
  const mejora = i.mejorSiBaja ? i.variacion < 0 : i.variacion > 0;
  return {
    texto: `${flecha} ${numero.format(Math.abs(i.variacion))} % frente a la línea base`,
    tono: mejora ? 'mejora' : 'empeora',
  };
}

export const COLORES_VARIACION = {
  mejora: 'text-emerald-700',
  empeora: 'text-red-700',
  igual: 'text-stone-600',
  'sin-dato': 'text-stone-500',
} as const;
