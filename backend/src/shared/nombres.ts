/** Nombres en español de los valores del dominio, para reportes y exportaciones. */
import type {
  EstadoActivo,
  EstadoMantenimiento,
  Propiedad,
  ResultadoLectura,
  TipoMantenimiento,
  TipoMovimiento,
} from '../generated/prisma/client.js';

export const NOMBRE_ESTADO_ACTIVO: Record<EstadoActivo, string> = {
  DISPONIBLE: 'Disponible',
  ASIGNADO: 'Asignado',
  EN_MANTENIMIENTO: 'En mantenimiento',
  EN_TRANSITO: 'En tránsito',
  DADO_DE_BAJA: 'Dado de baja',
  DEVUELTO_PROVEEDOR: 'Devuelto al proveedor',
};

export const NOMBRE_PROPIEDAD: Record<Propiedad, string> = {
  PROPIO: 'Propio',
  ARRENDADO: 'Arrendado',
};

export const NOMBRE_TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ASIGNACION: 'Asignación',
  DEVOLUCION: 'Devolución',
  TRASLADO_SALIDA: 'Salida de traslado',
  TRASLADO_RECEPCION: 'Recepción de traslado',
};

export const NOMBRE_ESTADO_FIRMA: Record<string, string> = {
  FIRMADA: 'Acta firmada',
  PENDIENTE: 'Pendiente de firma',
  REEMPLAZADO: 'Reemplazado (sin firmar)',
  SIN_ACTA: 'Sin acta (desvinculación automática)',
  NO_APLICA: 'No aplica',
};

export const NOMBRE_TIPO_MANTENIMIENTO: Record<TipoMantenimiento, string> = {
  PREVENTIVO: 'Preventivo',
  CORRECTIVO: 'Correctivo',
};

export const NOMBRE_ESTADO_MANTENIMIENTO: Record<EstadoMantenimiento, string> = {
  PROGRAMADO: 'Programado',
  EJECUTADO: 'Ejecutado',
  CANCELADO: 'Cancelado',
};

export const NOMBRE_RESULTADO_LECTURA: Record<ResultadoLectura, string> = {
  ENCONTRADO: 'Encontrado',
  ENCONTRADO_CON_DIFERENCIA: 'Encontrado con diferencia',
  OTRA_SEDE: 'Registrado en otra sede',
  NO_REGISTRADO: 'No registrado',
};

export const nombrePersona = (p: { nombres: string; apellidos: string } | null | undefined) =>
  p ? `${p.nombres} ${p.apellidos}` : '';
