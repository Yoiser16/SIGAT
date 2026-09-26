import { describe, expect, it } from 'vitest';
import type { Movimiento } from '../api/tipos';
import { descripcionMovimiento, urlActaPdf } from './movimientos';

const base = {
  id: 'm1',
  activoId: 'a1',
  fecha: '2026-09-25T12:00:00Z',
  trasladoId: null,
  observaciones: null,
  activo: {
    id: 'a1',
    codigo: 'ALT-TAB-0001',
    marca: 'Samsung',
    modelo: 'Tab A8',
    estado: 'DISPONIBLE',
    categoria: { nombre: 'Tableta' },
  },
  sedeOrigen: { id: 's1', codigo: 'ITA', nombre: 'Itagüí' },
  sedeDestino: { id: 's2', codigo: 'RIO', nombre: 'Rionegro' },
  colaboradorOrigen: {
    id: 'c1',
    documento: '1',
    nombres: 'Ana',
    apellidos: 'Ríos',
    cargo: 'Asesora',
  },
  colaboradorDestino: {
    id: 'c2',
    documento: '2',
    nombres: 'Luis',
    apellidos: 'Mora',
    cargo: 'Asesor',
  },
  registradoPor: {
    id: 'u1',
    correo: 't@x.co',
    colaborador: { nombres: 'Rosa', apellidos: 'Elizondo' },
  },
  acta: null,
  estadoFirma: 'PENDIENTE',
} satisfies Omit<Movimiento, 'tipo'>;

describe('Descripción de los movimientos', () => {
  it('CP-100 [HU-24] describe cada tipo de movimiento en lenguaje sencillo', () => {
    expect(descripcionMovimiento({ ...base, tipo: 'ASIGNACION' })).toBe('Entregado a Luis Mora');
    expect(descripcionMovimiento({ ...base, tipo: 'DEVOLUCION' })).toBe('Devuelto por Ana Ríos');
    expect(descripcionMovimiento({ ...base, tipo: 'TRASLADO_SALIDA' })).toBe(
      'Itagüí → Rionegro (en tránsito)',
    );
    expect(descripcionMovimiento({ ...base, tipo: 'TRASLADO_RECEPCION' })).toBe(
      'Recibido en Rionegro (desde Itagüí)',
    );
    expect(urlActaPdf('abc')).toBe('/api/actas/abc/pdf');
  });
});
