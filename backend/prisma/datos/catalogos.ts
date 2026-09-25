/**
 * Catálogos fijos de Distribuciones Altovalle S.A.S. (§1 y §11.1 de la especificación).
 */

export const SEDES = [
  {
    codigo: 'ITA',
    nombre: 'Itagüí (sede principal)',
    direccion: 'Carrera 50 n.º 36-24, Itagüí',
    ciudad: 'Itagüí',
  },
  {
    codigo: 'RIO',
    nombre: 'Rionegro',
    direccion: 'Km 3 vía Rionegro-Llanogrande',
    ciudad: 'Rionegro',
  },
  { codigo: 'BEL', nombre: 'Bello', direccion: 'Calle 52 n.º 49-30, Bello', ciudad: 'Bello' },
  {
    codigo: 'ENV',
    nombre: 'Envigado',
    direccion: 'Carrera 43A n.º 38 Sur-15, Envigado',
    ciudad: 'Envigado',
  },
] as const;

export type CodigoSede = (typeof SEDES)[number]['codigo'];

export const AREAS: Record<CodigoSede, string[]> = {
  ITA: [
    'Gerencia',
    'Administrativa y Financiera',
    'Comercial',
    'Bodega',
    'TI',
    'Talento Humano',
    'Compras',
  ],
  RIO: ['Bodega', 'Despachos'],
  BEL: ['Sala comercial'],
  ENV: ['Sala comercial'],
};

export const CATEGORIAS = [
  { prefijo: 'ESC', nombre: 'Computador de escritorio', frecuenciaMantenimientoDias: 180 },
  { prefijo: 'POR', nombre: 'Computador portátil', frecuenciaMantenimientoDias: 180 },
  { prefijo: 'TAB', nombre: 'Tableta de preventa', frecuenciaMantenimientoDias: 120 },
  { prefijo: 'TER', nombre: 'Terminal portátil de captura', frecuenciaMantenimientoDias: 120 },
  { prefijo: 'IMP', nombre: 'Impresora', frecuenciaMantenimientoDias: 90 },
  { prefijo: 'RED', nombre: 'Equipo de red', frecuenciaMantenimientoDias: 365 },
  { prefijo: 'SRV', nombre: 'Servidor', frecuenciaMantenimientoDias: 90 },
  {
    prefijo: 'RES',
    nombre: 'Elemento de respaldo (UPS, proyector)',
    frecuenciaMantenimientoDias: 365,
  },
] as const;

export type Prefijo = (typeof CATEGORIAS)[number]['prefijo'];

/**
 * Distribución de los 436 activos por categoría y sede (§1: 262 en Itagüí).
 * ITA 262 + RIO 82 + BEL 46 + ENV 46 = 436.
 */
export const DISTRIBUCION: Record<Prefijo, Record<CodigoSede, number>> = {
  ESC: { ITA: 80, RIO: 18, BEL: 10, ENV: 10 }, // 118
  POR: { ITA: 44, RIO: 8, BEL: 6, ENV: 6 }, //    64
  TAB: { ITA: 40, RIO: 20, BEL: 18, ENV: 18 }, // 96
  TER: { ITA: 30, RIO: 22, BEL: 3, ENV: 3 }, //   58
  IMP: { ITA: 24, RIO: 8, BEL: 5, ENV: 5 }, //    42
  RED: { ITA: 22, RIO: 4, BEL: 4, ENV: 4 }, //    34
  SRV: { ITA: 6, RIO: 0, BEL: 0, ENV: 0 }, //      6
  RES: { ITA: 16, RIO: 2, BEL: 0, ENV: 0 }, //    18
};

/** Equipos arrendados (52): 40 tabletas (contrato 1) y 12 portátiles (contrato 2). */
export const ARRENDADOS: Partial<Record<Prefijo, { cantidad: number; contrato: string }>> = {
  TAB: { cantidad: 40, contrato: 'CA-2024-001' },
  POR: { cantidad: 12, contrato: 'CA-2025-014' },
};

export const PROVEEDORES = [
  {
    nit: '900456789-1',
    razonSocial: 'Rentatec Colombia S.A.S.',
    contacto: 'Laura Restrepo',
    correo: 'contratos@rentatec.example.co',
    telefono: '604 444 1234',
  },
  {
    nit: '901234567-3',
    razonSocial: 'Tecnoalquiler Andina S.A.S.',
    contacto: 'Andrés Quintero',
    correo: 'servicio@tecnoalquiler.example.co',
    telefono: '604 322 9876',
  },
] as const;

export const CONTRATOS = [
  {
    numero: 'CA-2024-001',
    nitProveedor: '900456789-1',
    fechaInicio: '2024-02-01',
    fechaFin: '2027-01-31',
    canonMensual: 7_200_000,
    condicionesDevolucion:
      'Tabletas con cargador y funda originales, sin daños en pantalla, restablecidas de fábrica y sin cuentas asociadas.',
  },
  {
    numero: 'CA-2025-014',
    nitProveedor: '901234567-3',
    fechaInicio: '2025-03-01',
    fechaFin: '2026-10-15',
    canonMensual: 3_480_000,
    condicionesDevolucion:
      'Portátiles con cargador, sin etiquetas adhesivas y con el disco formateado. Se aceptan rayones leves de uso normal.',
  },
] as const;

/** Líneas base del diagnóstico de diciembre de 2025 (§11.1). */
export const LINEAS_BASE = [
  { indicador: 'INDICE_DISCREPANCIA', sede: null, valor: 10.8, unidad: '%' },
  { indicador: 'INDICE_DISCREPANCIA', sede: 'ITA', valor: 10.7, unidad: '%' },
  { indicador: 'HORAS_TECNICO_VERIFICACION', sede: null, valor: 216, unidad: 'horas' },
  { indicador: 'HORAS_TECNICO_VERIFICACION', sede: 'ITA', valor: 130, unidad: 'horas' },
  { indicador: 'MANTENIMIENTOS_A_TIEMPO', sede: null, valor: 54.2, unidad: '%' },
  { indicador: 'TIEMPO_UBICAR_EQUIPO', sede: null, valor: 35, unidad: 'minutos' },
] as const;

export const FUENTE_LINEA_BASE = 'Diagnóstico de diciembre de 2025';
export const FECHA_LINEA_BASE = '2025-12-01';
