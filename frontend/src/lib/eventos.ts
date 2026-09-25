import type { EventoHojaDeVida } from '../api/tipos';

const CAMPOS: Record<string, string> = {
  marca: 'marca',
  modelo: 'modelo',
  serie: 'serie',
  especificaciones: 'datos técnicos',
  valorCompra: 'valor de compra',
  fechaCompra: 'fecha de compra',
  fechaFinGarantia: 'fin de la garantía',
  propiedad: 'propiedad',
  areaId: 'área',
  requiereRevision: 'marca de revisión',
  observaciones: 'observaciones',
  estado: 'estado',
  sedeId: 'sede',
  responsableId: 'responsable',
};

/** Texto legible de un evento de la bitácora para la línea de tiempo de la hoja de vida. */
export function describirEvento(e: EventoHojaDeVida): string {
  if (e.accion === 'CREAR') {
    const origen = e.valoresNuevos?.origen;
    return typeof origen === 'string' && origen.startsWith('importación')
      ? 'Importado del inventario heredado'
      : 'Registro del activo en SIGAT';
  }
  if (e.accion === 'ACTUALIZAR') {
    const campos = Object.keys(e.valoresNuevos ?? {}).map((c) => CAMPOS[c] ?? c);
    return campos.length ? `Se actualizó: ${campos.join(', ')}` : 'Datos actualizados';
  }
  if (e.accion === 'ELIMINAR_LOGICO') return 'Retirado del inventario';
  return e.accion.toLowerCase().replace(/_/g, ' ');
}
