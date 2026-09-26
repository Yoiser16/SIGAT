import { describe, expect, it } from 'vitest';
import { formatearValor, lecturaVariacion } from './indicadores';

describe('Lectura de los indicadores', () => {
  it('CP-120 [HU-33] Formatea los valores y decide si la variación es una mejora según el indicador', () => {
    expect(formatearValor(10.7, '%')).toBe('10,7 %');
    expect(formatearValor(216, 'horas')).toBe('216 horas');
    expect(formatearValor(null, '%')).toBe('—');

    // Índice de discrepancia: bajar de 10,8 % a 8 % (−25,93 %) es una mejora.
    expect(lecturaVariacion({ variacion: -25.93, mejorSiBaja: true })).toEqual({
      texto: '▼ 25,93 % frente a la línea base',
      tono: 'mejora',
    });
    // Preventivos a tiempo: bajar es empeorar.
    expect(lecturaVariacion({ variacion: -10, mejorSiBaja: false }).tono).toBe('empeora');
    expect(lecturaVariacion({ variacion: 23.01, mejorSiBaja: false }).tono).toBe('mejora');
    expect(lecturaVariacion({ variacion: 0, mejorSiBaja: true }).tono).toBe('igual');
    expect(lecturaVariacion({ variacion: null, mejorSiBaja: true }).tono).toBe('sin-dato');
  });
});
