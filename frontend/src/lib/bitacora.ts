/**
 * HU-37: presentación legible de la bitácora. Convierte los nombres técnicos de
 * entidades y campos, y los valores guardados en JSON, en texto en español.
 */
import { NOMBRES_ESTADO } from './formato';

const ENTIDADES: Record<string, string> = {
  Acta: 'Acta',
  Activo: 'Activo',
  Activos: 'Inventario de activos',
  Area: 'Área',
  Categoria: 'Categoría',
  Colaborador: 'Colaborador',
  ContratoArrendamiento: 'Contrato de arrendamiento',
  DevolucionProveedor: 'Devolución al proveedor',
  EtiquetasQR: 'Etiquetas QR',
  Importacion: 'Importación del inventario',
  LineaBase: 'Línea base',
  Mantenimiento: 'Mantenimiento',
  Mantenimientos: 'Reporte de mantenimientos',
  Movimiento: 'Movimiento',
  Movimientos: 'Reporte de movimientos',
  Parametro: 'Parámetros',
  Proveedor: 'Proveedor',
  RecepcionArrendado: 'Recepción de equipo arrendado',
  RevisionAlertas: 'Revisión de alertas',
  SemillaDemo: 'Datos de demostración',
  Sede: 'Sede',
  SesionVerificacion: 'Verificación de inventario',
  SolicitudBaja: 'Solicitud de baja',
  Usuario: 'Usuario',
};

const CAMPOS: Record<string, string> = {
  activo: 'Activo',
  activoId: 'Activo',
  actividades: 'Actividades',
  archivo: 'Archivo',
  areaId: 'Área',
  canonMensual: 'Canon mensual',
  categoriaId: 'Categoría',
  codigo: 'Código',
  colaboradorId: 'Colaborador',
  comentario: 'Comentario',
  contrato: 'Contrato',
  contratoId: 'Contrato',
  correo: 'Correo',
  correoEnviado: 'Correo enviado',
  costo: 'Costo',
  destinatarios: 'Destinatarios',
  diagnostico: 'Diagnóstico',
  especificaciones: 'Datos técnicos',
  estado: 'Estado',
  estadoFisico: 'Estado físico',
  fechaCompra: 'Fecha de compra',
  fechaEjecucion: 'Fecha de ejecución',
  fechaFinGarantia: 'Fin de la garantía',
  fechaProgramada: 'Fecha programada',
  filtros: 'Filtros',
  formato: 'Formato',
  fuente: 'Fuente',
  justificacion: 'Justificación',
  motivo: 'Motivo',
  observaciones: 'Observaciones',
  origen: 'Origen',
  preventivosProgramados: 'Preventivos programados',
  propiedad: 'Propiedad',
  registros: 'Registros exportados',
  requiereRevision: 'Requiere revisión',
  responsableId: 'Responsable',
  rol: 'Rol',
  sedeId: 'Sede',
  serie: 'Serie',
  tecnicoId: 'Técnico',
  tipo: 'Tipo',
  total: 'Total de alertas',
  valor: 'Valor',
  valorCompra: 'Valor de compra',
  area: 'Área',
  busqueda: 'Búsqueda',
  categoria: 'Categoría',
  desde: 'Desde',
  direccion: 'Dirección',
  hasta: 'Hasta',
  incluirRetirados: 'Incluye retirados',
  vista: 'Vista',
  // Parámetros (HU-39): las mismas etiquetas de la pantalla de parámetros.
  URL_PUBLICA: 'URL pública de SIGAT',
  TOLERANCIA_MANTENIMIENTO_DIAS: 'Tolerancia para «a tiempo» (días)',
  ALERTA_MANTENIMIENTO_DIAS: 'Anticipación de mantenimientos (días)',
  ALERTA_GARANTIA_DIAS: 'Anticipación de garantías (días)',
  ALERTA_CONTRATO_DIAS: 'Anticipación de contratos (días)',
  ALERTA_TRANSITO_DIAS: 'Días en tránsito para alertar',
  DESTINATARIOS_ALERTAS: 'Destinatarios del correo de alertas',
  ETIQUETA_MARGEN_SUPERIOR_MM: 'Margen superior de etiquetas (mm)',
  ETIQUETA_MARGEN_IZQUIERDO_MM: 'Margen izquierdo de etiquetas (mm)',
  ETIQUETA_SEPARACION_HORIZONTAL_MM: 'Separación entre columnas de etiquetas (mm)',
  ETIQUETA_SEPARACION_VERTICAL_MM: 'Separación entre filas de etiquetas (mm)',
};

/** «RevisionAlertas» → «Revisión de alertas»; nombres desconocidos: palabras separadas. */
export function nombreEntidad(entidad: string): string {
  return ENTIDADES[entidad] ?? separarPalabras(entidad);
}

function separarPalabras(clave: string): string {
  if (/^[A-Z0-9_]+$/.test(clave)) {
    // Claves como TOLERANCIA_MANTENIMIENTO_DIAS
    const t = clave.toLowerCase().replace(/_/g, ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  const t = clave.replace(/([a-záéíóúñ])([A-Z])/g, '$1 $2').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function etiquetaCampo(campo: string): string {
  return CAMPOS[campo] ?? separarPalabras(campo);
}

const fechaHora = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

/** Valor guardado en la bitácora → texto legible. */
export function formatearValorBitacora(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number') return v.toLocaleString('es-CO');
  if (typeof v === 'string') {
    if (v in NOMBRES_ESTADO) return NOMBRES_ESTADO[v as keyof typeof NOMBRES_ESTADO];
    if (/^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z$/.test(v)) {
      const [a, m, d] = v.slice(0, 10).split('-');
      return `${d}/${m}/${a}`;
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return fechaHora.format(new Date(v));
    return v;
  }
  if (Array.isArray(v)) return v.length ? v.map(formatearValorBitacora).join(', ') : '—';
  const partes = Object.entries(v as Record<string, unknown>)
    .filter(([, x]) => x !== null && x !== undefined && x !== '')
    .map(([k, x]) => `${etiquetaCampo(k)}: ${formatearValorBitacora(x)}`);
  return partes.length ? partes.join(' · ') : '—';
}

/** Filas «dato | antes | después» para mostrar un evento. */
export function filasCambio(
  anteriores: Record<string, unknown> | null,
  nuevos: Record<string, unknown> | null,
) {
  const campos = [...new Set([...Object.keys(anteriores ?? {}), ...Object.keys(nuevos ?? {})])];
  return campos
    .filter((c) => c !== 'id')
    .map((c) => ({
      campo: etiquetaCampo(c),
      antes: anteriores && c in anteriores ? formatearValorBitacora(anteriores[c]) : null,
      despues: nuevos && c in nuevos ? formatearValorBitacora(nuevos[c]) : null,
    }));
}

/** «::1» o 127.0.0.1 → «Este equipo»; IPv4 mapeada (::ffff:1.2.3.4) → 1.2.3.4. */
export function describirIp(ip: string | null): string {
  if (!ip) return '—';
  if (ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1') return 'Este equipo';
  return ip.replace(/^::ffff:/, '');
}
