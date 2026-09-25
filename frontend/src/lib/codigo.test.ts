import { describe, expect, it } from 'vitest';
import type { EventoHojaDeVida } from '../api/tipos';
import { extraerCodigo, normalizarCodigoDigitado } from './codigo';
import { describirEvento } from './eventos';

describe('Lectura y digitación de códigos', () => {
  it('CP-82 [HU-12] extrae el código de la URL leída en el QR', () => {
    expect(extraerCodigo('https://sigat.altovalle.co/a/ALT-TAB-0042')).toBe('ALT-TAB-0042');
    expect(extraerCodigo('http://localhost:5173/a/alt-esc-0001')).toBe('ALT-ESC-0001');
    expect(extraerCodigo('https://otra-empresa.com/producto/123')).toBeNull();
  });

  it('CP-83 [HU-13] acepta el código digitado completo o abreviado', () => {
    expect(normalizarCodigoDigitado(' alt-tab-0042 ')).toBe('ALT-TAB-0042');
    expect(normalizarCodigoDigitado('TAB-42')).toBe('ALT-TAB-0042');
    expect(normalizarCodigoDigitado('tab42')).toBe('ALT-TAB-0042');
    expect(normalizarCodigoDigitado('ALT TAB 0042')).toBe('ALT-TAB-0042');
    expect(normalizarCodigoDigitado('42')).toBeNull();
    expect(normalizarCodigoDigitado('TABLETA')).toBeNull();
  });
});

describe('Línea de tiempo de la hoja de vida', () => {
  const evento = (
    accion: string,
    valoresNuevos: Record<string, unknown> | null,
  ): EventoHojaDeVida => ({
    id: '1',
    fecha: '2026-09-25T12:00:00Z',
    accion,
    valoresAnteriores: null,
    valoresNuevos,
    usuario: 'Ana',
  });

  it('CP-84 [HU-14] describe los eventos en lenguaje sencillo', () => {
    expect(describirEvento(evento('CREAR', { codigo: 'ALT-TAB-0001' }))).toBe(
      'Registro del activo en SIGAT',
    );
    expect(describirEvento(evento('CREAR', { origen: 'importación 123' }))).toBe(
      'Importado del inventario heredado',
    );
    expect(describirEvento(evento('ACTUALIZAR', { serie: 'X', areaId: 'y' }))).toBe(
      'Se actualizó: serie, área',
    );
  });
});
