import { describe, expect, it } from 'vitest';
import { describirPlazo, hoyIso, situacion } from './mantenimientos';

describe('Situación de los mantenimientos', () => {
  const hoy = '2026-09-25';

  it('CP-111 [HU-28] Clasifica los preventivos en vencidos, por vencer y programados', () => {
    const p = (fechaProgramada: string) =>
      situacion({ estado: 'PROGRAMADO', fechaProgramada }, 7, hoy);
    expect(p('2026-09-24')).toBe('VENCIDO');
    expect(p('2026-09-25')).toBe('POR_VENCER');
    expect(p('2026-10-02')).toBe('POR_VENCER');
    expect(p('2026-10-03')).toBe('PROGRAMADO');
    expect(situacion({ estado: 'EJECUTADO', fechaProgramada: '2026-01-01' }, 7, hoy)).toBe(
      'EJECUTADO',
    );
    expect(describirPlazo('2026-09-20', hoy)).toBe('venció hace 5 días');
    expect(describirPlazo('2026-09-26', hoy)).toBe('mañana');
    // «Hoy» se calcula en la zona horaria de Colombia (UTC-5).
    expect(hoyIso(new Date('2026-09-26T03:00:00Z'))).toBe('2026-09-25');
  });
});
