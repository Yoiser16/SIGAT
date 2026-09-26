import { describe, expect, it } from 'vitest';
import { generarCsv } from '../src/modules/indicadores/tabla.js';

describe('Generación de CSV', () => {
  it('CP-122 [HU-35] Neutraliza textos que Excel ejecutaría como fórmulas (CSV injection) sin alterar números', () => {
    const csv = generarCsv({
      nombre: 'Prueba',
      columnas: [
        { titulo: 'Texto', valor: (f: { t: string; n: number }) => f.t },
        { titulo: 'Número', valor: (f) => f.n },
      ],
      filas: [
        { t: '=HYPERLINK("http://malo.example","clic")', n: -5 },
        { t: '+57 300 1234567', n: 1.5 },
        { t: '@SUM(A1)', n: 0 },
        { t: 'Normal', n: 10 },
      ],
    })
      .toString('utf8')
      .slice(1)
      .trim()
      .split('\r\n');
    expect(csv).toEqual([
      'Texto;Número',
      `"'=HYPERLINK(""http://malo.example"",""clic"")";-5`,
      "'+57 300 1234567;1,5",
      "'@SUM(A1);0",
      'Normal;10',
    ]);
  });
});
