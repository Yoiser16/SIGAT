import { describe, expect, it } from 'vitest';
import { conParametros, ErrorApi } from '../api/cliente';
import { formatearFecha, formatearMoneda, nombreCompleto } from './formato';

describe('Formato de datos en la interfaz', () => {
  it('CP-54 [HU-07] muestra las fechas en formato colombiano sin desfase de zona horaria', () => {
    expect(formatearFecha('2024-03-15T00:00:00.000Z')).toBe('15/03/2024');
    expect(formatearFecha(null)).toBe('—');
  });

  it('CP-55 [HU-07] muestra los valores en pesos colombianos', () => {
    expect(formatearMoneda('4200000').replace(/\s/g, ' ')).toBe('$ 4.200.000');
    expect(formatearMoneda(null)).toBe('—');
    expect(nombreCompleto({ nombres: 'Ana', apellidos: 'Ríos' })).toBe('Ana Ríos');
  });

  it('CP-56 [HU-07] arma la URL de filtros omitiendo los vacíos', () => {
    expect(conParametros('/activos', { q: 'ALT', sedeId: '', estado: undefined, pagina: 2 })).toBe(
      '/activos?q=ALT&pagina=2',
    );
    expect(conParametros('/activos', {})).toBe('/activos');
  });

  it('CP-57 [HU-06] agrupa los errores de validación del backend por campo', () => {
    const e = new ErrorApi(400, 'VALIDACION', 'Los datos enviados no son válidos.', [
      { campo: 'marca', mensaje: 'Escriba la marca.' },
      { campo: 'especificaciones.ram', mensaje: 'Muy largo.' },
    ]);
    expect(e.porCampo).toEqual({
      marca: 'Escriba la marca.',
      'especificaciones.ram': 'Muy largo.',
    });
  });
});
