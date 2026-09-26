import type { Mantenimiento, TipoMantenimiento } from '../api/tipos';

export const NOMBRES_TIPO_MANTENIMIENTO: Record<TipoMantenimiento, string> = {
  PREVENTIVO: 'Preventivo',
  CORRECTIVO: 'Correctivo',
};

type Situacion = 'VENCIDO' | 'POR_VENCER' | 'PROGRAMADO' | 'EJECUTADO' | 'CANCELADO';

export const SITUACIONES: Record<Situacion, { texto: string; clase: string }> = {
  VENCIDO: { texto: 'Vencido', clase: 'bg-red-50 text-red-800 ring-red-600/20' },
  POR_VENCER: { texto: 'Por vencer', clase: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
  PROGRAMADO: { texto: 'Programado', clase: 'bg-sky-50 text-sky-800 ring-sky-600/20' },
  EJECUTADO: { texto: 'Ejecutado', clase: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20' },
  CANCELADO: { texto: 'Cancelado', clase: 'bg-stone-100 text-stone-600 ring-stone-500/20' },
};

/** Hoy en Colombia como "AAAA-MM-DD". */
export function hoyIso(ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
}

/** Días entre hoy y la fecha programada (negativo si ya pasó). */
export function diasHasta(fecha: string, hoy = hoyIso()): number {
  return Math.round((Date.parse(fecha.slice(0, 10)) - Date.parse(hoy)) / 86_400_000);
}

/** Situación de un mantenimiento para mostrarlo con un color consistente. */
export function situacion(
  m: Pick<Mantenimiento, 'estado' | 'fechaProgramada'>,
  anticipacionDias = 7,
  hoy = hoyIso(),
): Situacion {
  if (m.estado !== 'PROGRAMADO') return m.estado;
  if (!m.fechaProgramada) return 'PROGRAMADO';
  const dias = diasHasta(m.fechaProgramada, hoy);
  if (dias < 0) return 'VENCIDO';
  return dias <= anticipacionDias ? 'POR_VENCER' : 'PROGRAMADO';
}

export function describirPlazo(fecha: string | null, hoy = hoyIso()): string {
  if (!fecha) return '';
  const dias = diasHasta(fecha, hoy);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  if (dias === -1) return 'venció ayer';
  return dias > 0 ? `en ${dias} días` : `venció hace ${-dias} días`;
}

export const urlFotoArrendamiento = (
  tipo: 'recepciones' | 'devoluciones',
  id: string,
  indice: number,
) => `/api/contratos/fotos/${tipo}/${id}/${indice}`;
