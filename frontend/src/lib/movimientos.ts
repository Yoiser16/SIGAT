import type {
  EstadoFirma,
  EstadoSolicitudBaja,
  MotivoBaja,
  Movimiento,
  TipoMovimiento,
} from '../api/tipos';
import { nombreCompleto } from './formato';

export const NOMBRES_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ASIGNACION: 'Asignación',
  DEVOLUCION: 'Devolución',
  TRASLADO_SALIDA: 'Salida de traslado',
  TRASLADO_RECEPCION: 'Recepción de traslado',
};

export const ESTADOS_FIRMA: Record<EstadoFirma, { texto: string; clase: string }> = {
  FIRMADA: { texto: 'Acta firmada', clase: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20' },
  PENDIENTE: { texto: 'Pendiente de firma', clase: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
  REEMPLAZADO: {
    texto: 'Sin firmar (reemplazado)',
    clase: 'bg-stone-100 text-stone-600 ring-stone-500/20',
  },
  SIN_ACTA: {
    texto: 'Sin acta (desvinculación)',
    clase: 'bg-stone-100 text-stone-600 ring-stone-500/20',
  },
  NO_APLICA: { texto: 'No lleva acta', clase: 'bg-stone-100 text-stone-600 ring-stone-500/20' },
};

export const NOMBRES_MOTIVO_BAJA: Record<MotivoBaja, string> = {
  OBSOLESCENCIA: 'Obsolescencia',
  DANO_IRREPARABLE: 'Daño irreparable',
  PERDIDA: 'Pérdida',
  HURTO: 'Hurto',
  DEVOLUCION_PROVEEDOR: 'Devolución al proveedor',
};

export const ESTADOS_BAJA: Record<EstadoSolicitudBaja, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente', clase: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
  APROBADA: { texto: 'Aprobada', clase: 'bg-stone-100 text-stone-700 ring-stone-500/20' },
  RECHAZADA: { texto: 'Rechazada', clase: 'bg-sky-50 text-sky-800 ring-sky-600/20' },
};

/** "De → a" legible de un movimiento. */
export function descripcionMovimiento(m: Movimiento): string {
  switch (m.tipo) {
    case 'ASIGNACION':
      return `Entregado a ${nombreCompleto(m.colaboradorDestino)}`;
    case 'DEVOLUCION':
      return `Devuelto por ${nombreCompleto(m.colaboradorOrigen)}`;
    case 'TRASLADO_SALIDA':
      return `${m.sedeOrigen?.nombre} → ${m.sedeDestino?.nombre} (en tránsito)`;
    case 'TRASLADO_RECEPCION':
      return `Recibido en ${m.sedeDestino?.nombre} (desde ${m.sedeOrigen?.nombre})`;
  }
}

/** Enlace para descargar el PDF de un acta (el navegador envía la cookie de sesión). */
export const urlActaPdf = (actaId: string) => `/api/actas/${actaId}/pdf`;
