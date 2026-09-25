import type { EstadoActivo, Rol } from '../api/tipos';

export const NOMBRES_ROL: Record<Rol, string> = {
  ADMIN: 'Administrador',
  COORDINADOR: 'Coordinador de TI',
  TECNICO: 'Técnico de soporte',
  CONSULTA: 'Consulta',
};

export const NOMBRES_ESTADO: Record<EstadoActivo, string> = {
  DISPONIBLE: 'Disponible',
  ASIGNADO: 'Asignado',
  EN_MANTENIMIENTO: 'En mantenimiento',
  EN_TRANSITO: 'En tránsito',
  DADO_DE_BAJA: 'Dado de baja',
  DEVUELTO_PROVEEDOR: 'Devuelto al proveedor',
};

/** Colores consistentes de cada estado en toda la aplicación. */
export const COLORES_ESTADO: Record<EstadoActivo, string> = {
  DISPONIBLE: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  ASIGNADO: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  EN_MANTENIMIENTO: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  EN_TRANSITO: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  DADO_DE_BAJA: 'bg-stone-100 text-stone-600 ring-stone-500/20',
  DEVUELTO_PROVEEDOR: 'bg-stone-100 text-stone-600 ring-stone-500/20',
};

const moneda = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatearMoneda(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  return moneda.format(Number(valor));
}

/** Fecha "2024-03-15T00:00:00.000Z" → "15/03/2024" (sin desfase de zona horaria). */
export function formatearFecha(valor: string | null | undefined): string {
  if (!valor) return '—';
  const [a, m, d] = valor.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

// Crear un formateador de Intl es costoso: se crea una sola vez y se reutiliza (RNF-03).
const fechaHora = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

export function formatearFechaHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  return fechaHora.format(new Date(valor));
}

export function nombreCompleto(
  p: { nombres: string; apellidos: string } | null | undefined,
): string {
  return p ? `${p.nombres} ${p.apellidos}` : '—';
}
