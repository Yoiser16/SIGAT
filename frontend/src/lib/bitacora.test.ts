import { describe, expect, it } from 'vitest';
import { describirIp, filasCambio, formatearValorBitacora, nombreEntidad } from './bitacora';

describe('Presentación de la bitácora', () => {
  it('CP-121 [HU-37] Muestra entidades, campos y valores en español en lugar de JSON', () => {
    expect(nombreEntidad('RevisionAlertas')).toBe('Revisión de alertas');
    expect(nombreEntidad('OtraEntidadNueva')).toBe('Otra entidad nueva');
    expect(filasCambio(null, { CLAVE_NUEVA: 1 })[0].campo).toBe('Clave nueva');

    const filas = filasCambio(null, {
      total: 7,
      origen: 'manual',
      correoEnviado: false,
      destinatarios: ['coordinador.ti@altovalle.co', 'tecnico1@altovalle.co'],
    });
    expect(filas).toEqual([
      { campo: 'Total de alertas', antes: null, despues: '7' },
      { campo: 'Origen', antes: null, despues: 'manual' },
      { campo: 'Correo enviado', antes: null, despues: 'No' },
      {
        campo: 'Destinatarios',
        antes: null,
        despues: 'coordinador.ti@altovalle.co, tecnico1@altovalle.co',
      },
    ]);

    const cambio = filasCambio(
      { estado: 'DISPONIBLE', fechaFinGarantia: '2026-10-05T00:00:00.000Z' },
      { estado: 'ASIGNADO', fechaFinGarantia: null },
    );
    expect(cambio).toEqual([
      { campo: 'Estado', antes: 'Disponible', despues: 'Asignado' },
      { campo: 'Fin de la garantía', antes: '05/10/2026', despues: '—' },
    ]);
    expect(formatearValorBitacora({ formato: 'csv', filtros: { sedeId: null } })).toBe(
      'Formato: csv · Filtros: —',
    );
    expect(filasCambio({ TOLERANCIA_MANTENIMIENTO_DIAS: 3 }, null)[0].campo).toBe(
      'Tolerancia para «a tiempo» (días)',
    );
    expect(describirIp('::1')).toBe('Este equipo');
    expect(describirIp('::ffff:186.80.29.181')).toBe('186.80.29.181');
  });
});
