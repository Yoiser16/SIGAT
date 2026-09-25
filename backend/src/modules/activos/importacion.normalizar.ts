/**
 * Normalización de los valores escritos a mano en la hoja de cálculo heredada (HU-08).
 * Cada función recibe el valor de una celda y devuelve el dato limpio o null.
 */
import type { Propiedad } from '../../generated/prisma/client.js';
import { normalizarTexto } from '../../shared/texto.js';
import { normalizarSerie } from './activos.servicio.js';

/** Encabezados aceptados (normalizados) → campo interno. */
export const COLUMNAS: Record<string, string> = {
  tipo: 'tipo',
  marca: 'marca',
  modelo: 'modelo',
  serie: 'serie',
  serial: 'serie',
  sede: 'sede',
  area: 'area',
  responsable: 'responsable',
  'fecha compra': 'fechaCompra',
  'fecha de compra': 'fechaCompra',
  valor: 'valor',
  'garantia hasta': 'garantia',
  garantia: 'garantia',
  'propio arrendado': 'propiedad',
  propiedad: 'propiedad',
  observaciones: 'observaciones',
};

export const COLUMNAS_OBLIGATORIAS = ['tipo', 'marca', 'modelo', 'serie', 'sede'];

/** Palabras clave del "Tipo" escrito en la hoja → prefijo de la categoría. */
const TIPOS: [RegExp, string][] = [
  [/\b(portatil|laptop|notebook)\b/, 'POR'],
  [/\b(tablet|tableta)\b/, 'TAB'],
  [/\b(terminal|handheld|pda|colector)\b/, 'TER'],
  [/\b(impresora|multifuncional)\b/, 'IMP'],
  [/\b(servidor|server)\b/, 'SRV'],
  [/\b(switch|router|access point|ap wifi|antena|firewall|fortigate)\b/, 'RED'],
  [/\b(ups|proyector|video ?beam)\b/, 'RES'],
  [/\b(escritorio|desktop|cpu|pc|todo en uno)\b/, 'ESC'],
];

export function prefijoDeTipo(tipo: unknown): string | null {
  const t = normalizarTexto(tipo);
  return TIPOS.find(([re]) => re.test(t))?.[1] ?? null;
}

/** Formas de escribir las sedes que no contienen su nombre. */
const ALIAS_SEDE: Record<string, string> = {
  'sede ppal': 'ITA',
  ppal: 'ITA',
  principal: 'ITA',
  'sede principal': 'ITA',
};

export interface SedeRef {
  id: string;
  codigo: string;
  nombre: string;
  ciudad: string;
}

export function resolverSede(texto: unknown, sedes: SedeRef[]): SedeRef | null {
  const t = normalizarTexto(texto);
  if (!t) return null;
  const porAlias = ALIAS_SEDE[t];
  if (porAlias) return sedes.find((s) => s.codigo === porAlias) ?? null;
  return (
    sedes.find((s) => t === s.codigo.toLowerCase()) ??
    sedes.find((s) => {
      const ciudad = normalizarTexto(s.ciudad);
      return t.includes(ciudad) || ciudad.includes(t);
    }) ??
    null
  );
}

/** Formas de escribir las áreas → nombre oficial normalizado. */
const ALIAS_AREA: Record<string, string> = {
  'admin y financiera': 'administrativa y financiera',
  administrativa: 'administrativa y financiera',
  financiera: 'administrativa y financiera',
  rrhh: 'talento humano',
  'gestion humana': 'talento humano',
  sistemas: 'ti',
  tecnologia: 'ti',
  almacen: 'bodega',
  ventas: 'comercial',
  'sala de ventas': 'sala comercial',
  sala: 'sala comercial',
};

export interface AreaRef {
  id: string;
  nombre: string;
  sedeId: string;
}

export function resolverArea(texto: unknown, sedeId: string, areas: AreaRef[]): AreaRef | null {
  const t = normalizarTexto(texto);
  if (!t) return null;
  const deSede = areas.filter((a) => a.sedeId === sedeId);
  const buscar = (nombre: string) => deSede.find((a) => normalizarTexto(a.nombre) === nombre);
  return (
    buscar(t) ??
    (ALIAS_AREA[t] ? buscar(ALIAS_AREA[t]) : undefined) ??
    // "Ventas" en una sala comercial, por ejemplo.
    (deSede.length === 1 &&
    ALIAS_AREA[t] &&
    normalizarTexto(deSede[0].nombre).includes(ALIAS_AREA[t])
      ? deSede[0]
      : null)
  );
}

const MARCAS = [
  'HP',
  'Dell',
  'Lenovo',
  'Samsung',
  'Zebra',
  'Honeywell',
  'Epson',
  'Kyocera',
  'Cisco',
  'Ubiquiti',
  'MikroTik',
  'Fortinet',
  'APC',
  'CDP',
  'Apple',
  'Asus',
  'Acer',
  'Brother',
  'Xerox',
  'TP-Link',
  'Huawei',
];
const ALIAS_MARCA: Record<string, string> = { 'hewlett packard': 'HP', 'hp inc': 'HP' };

export function normalizarMarca(texto: unknown): string {
  const t = normalizarTexto(texto);
  const conocida = ALIAS_MARCA[t] ?? MARCAS.find((m) => normalizarTexto(m) === t);
  return conocida ?? String(texto ?? '').trim();
}

/** Valores que el personal escribía cuando el equipo no tenía serie visible. */
const SERIE_VACIA = new Set([
  'na',
  'n a',
  'sin serie',
  'no tiene',
  'sn',
  's n',
  'ninguna',
  'no aplica',
  'x',
]);

/** Serie normalizada o null. Es "incompleta" si falta o tiene menos de 6 caracteres. */
export function analizarSerie(texto: unknown): { serie: string | null; incompleta: boolean } {
  const original = String(texto ?? '').trim();
  if (SERIE_VACIA.has(normalizarTexto(original))) return { serie: null, incompleta: true };
  const serie = normalizarSerie(original);
  return { serie, incompleta: !serie || serie.length < 6 };
}

const MESES: Record<string, number> = {
  ene: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  sep: 9,
  set: 9,
  oct: 10,
  nov: 11,
  dic: 12,
};

function fechaValida(a: number, m: number, d: number): Date | null {
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d
    ? fecha
    : null;
}

/**
 * Interpreta fechas en los formatos encontrados en la hoja: celda de fecha, número
 * de serie de Excel, dd/mm/aaaa, aaaa-mm-dd, d-mmm-aa y dd.mm.aaaa.
 * Devuelve `invalida: true` si hay texto que no se pudo interpretar.
 */
export function analizarFecha(valor: unknown): { fecha: Date | null; invalida: boolean } {
  if (valor == null || valor === '') return { fecha: null, invalida: false };
  if (valor instanceof Date) {
    return {
      fecha: fechaValida(valor.getUTCFullYear(), valor.getUTCMonth() + 1, valor.getUTCDate()),
      invalida: false,
    };
  }
  if (typeof valor === 'number') {
    // Número de serie de Excel: días desde el 30/12/1899.
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.round(valor) * 86400000);
    return { fecha, invalida: false };
  }
  const t = String(valor).trim().toLowerCase();
  if (['', 'n/a', 'na', 'sin garantia', 'sin garantía', '-'].includes(t))
    return { fecha: null, invalida: false };

  let m: RegExpMatchArray | null;
  let fecha: Date | null = null;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) fecha = fechaValida(+m[1], +m[2], +m[3]);
  else if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)))
    fecha = fechaValida(+m[3], +m[2], +m[1]);
  else if ((m = t.match(/^(\d{1,2})[-/ ]([a-z]{3})[a-z]*[-/ ](\d{2}|\d{4})$/)) && MESES[m[2]]) {
    const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    fecha = fechaValida(anio, MESES[m[2]], +m[1]);
  }
  return { fecha, invalida: !fecha };
}

/** "$ 3.250.000" → 3250000. Devuelve `invalido: true` si hay texto que no es un valor. */
export function analizarValor(valor: unknown): { valor: number | null; invalido: boolean } {
  if (valor == null || valor === '') return { valor: null, invalido: false };
  if (typeof valor === 'number') return { valor, invalido: valor < 0 };
  const limpio = String(valor).replace(/[$\s]/g, '').replace(/\./g, '').replace(',', '.');
  const numero = Number(limpio);
  return Number.isFinite(numero) && numero >= 0 && limpio !== ''
    ? { valor: numero, invalido: false }
    : { valor: null, invalido: true };
}

export function analizarPropiedad(valor: unknown): Propiedad {
  return /^(arrend|arriendo|renting|leasing|alquil)/.test(normalizarTexto(valor))
    ? 'ARRENDADO'
    : 'PROPIO';
}
