/**
 * npm run legacy:generar
 *
 * Genera data/legacy/inventario_ti_2025.xlsx, que simula la hoja de cálculo que
 * la empresa usaba antes de SIGAT (§11.2):
 * - 445 filas = 436 activos únicos + 9 duplicados (misma serie escrita distinto).
 * - 23 activos con serie incompleta (vacía, "N/A", "sin serie" o de menos de 6 caracteres).
 * - 262 activos en Itagüí y 52 arrendados.
 * - Desorden realista: sedes escritas de varias formas, fechas en formatos mixtos,
 *   responsables con variaciones, valores con y sin formato y encabezados con espacios.
 *
 * El resultado es determinista (semilla fija): siempre produce el mismo archivo.
 */
import ExcelJS from 'exceljs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Faker } from '@faker-js/faker';
import type { CodigoSede } from '../prisma/datos/catalogos.js';
import {
  crearFaker,
  generarColaboradores,
  SEMILLA,
  type ColaboradorSimulado,
} from '../prisma/datos/colaboradores.js';
import { generarInventario, type ActivoSimulado } from '../prisma/datos/inventario.js';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RUTA_LEGACY = path.join(raiz, 'data', 'legacy', 'inventario_ti_2025.xlsx');

const ENCABEZADOS = [
  ' Tipo',
  'Marca',
  'Modelo ',
  'Serie ',
  'Sede',
  'Área',
  'Responsable ',
  'Fecha compra',
  ' Valor',
  'Garantía hasta',
  'Propio/Arrendado',
  'Observaciones',
];

const VARIANTES_SEDE: Record<CodigoSede, string[]> = {
  ITA: ['Itagüí', 'Itagui', 'ITAGÜÍ', 'sede ppal', 'Sede principal', 'itagui '],
  RIO: ['Rionegro', 'RIONEGRO', 'Bodega Rionegro', 'rionegro'],
  BEL: ['Bello', 'BELLO', 'Sala Bello'],
  ENV: ['Envigado', 'ENVIGADO', 'Sala Envigado'],
};

const VARIANTES_AREA: Record<string, string[]> = {
  'Administrativa y Financiera': [
    'Administrativa y Financiera',
    'Admin y financiera',
    'Administrativa',
  ],
  'Talento Humano': ['Talento Humano', 'RRHH', 'Gestión humana'],
  TI: ['TI', 'Sistemas', 'Tecnología'],
  Bodega: ['Bodega', 'bodega', 'Almacén'],
  Comercial: ['Comercial', 'Ventas', 'COMERCIAL'],
  'Sala comercial': ['Sala comercial', 'Sala de ventas', 'Sala'],
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dos = (n: number) => String(n).padStart(2, '0');

function sinTildes(t: string) {
  return t.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

/** Escribe una fecha en uno de los formatos que usaba el personal. */
function fechaDesordenada(f: Faker, fecha: Date | null): Date | string | null {
  if (!fecha) return f.helpers.arrayElement([null, null, 'N/A']);
  const d = fecha.getUTCDate();
  const m = fecha.getUTCMonth() + 1;
  const a = fecha.getUTCFullYear();
  return f.helpers.weightedArrayElement<Date | string>([
    { weight: 40, value: fecha }, // celda con formato de fecha
    { weight: 25, value: `${dos(d)}/${dos(m)}/${a}` },
    { weight: 15, value: `${a}-${dos(m)}-${dos(d)}` },
    { weight: 10, value: `${d}-${MESES[m - 1]}-${String(a).slice(2)}` },
    { weight: 10, value: `${dos(d)}.${dos(m)}.${a}` },
  ]);
}

function valorDesordenado(f: Faker, valor: number | null): number | string | null {
  if (valor == null) return null;
  return f.helpers.weightedArrayElement<number | string>([
    { weight: 50, value: valor },
    { weight: 30, value: `$ ${valor.toLocaleString('es-CO')}` },
    { weight: 20, value: String(valor) },
  ]);
}

/** Variaciones de escritura del nombre del responsable. */
function responsableDesordenado(f: Faker, c: ColaboradorSimulado): string {
  const nombres = c.nombres.split(' ');
  const apellidos = c.apellidos.split(' ');
  return f.helpers.weightedArrayElement([
    { weight: 50, value: `${c.nombres} ${c.apellidos}` },
    { weight: 20, value: sinTildes(`${c.nombres} ${c.apellidos}`).toUpperCase() },
    { weight: 10, value: `${c.apellidos} ${c.nombres}` },
    // Solo primer nombre y primer apellido: coincidencia aproximada.
    { weight: 10, value: `${nombres[0]} ${apellidos[0]}` },
    // Error de digitación en una letra: coincidencia aproximada.
    {
      weight: 10,
      value:
        `${c.nombres} ${apellidos[0].slice(0, -1)}${apellidos[0].slice(-1) === 'z' ? 's' : 'z'} ${apellidos[1] ?? ''}`.trim(),
    },
  ]);
}

function serieLegacy(f: Faker, a: ActivoSimulado): string {
  switch (a.serieIncompleta) {
    case 'VACIA':
      return '';
    case 'NA':
      return f.helpers.arrayElement(['N/A', 'n/a', 'NA']);
    case 'SIN_SERIE':
      return f.helpers.arrayElement(['sin serie', 'Sin serie', 'NO TIENE']);
    case 'CORTA':
      return a.serie.slice(0, f.number.int({ min: 3, max: 5 }));
    default:
      return a.serie;
  }
}

/** La misma serie escrita de otra forma: minúsculas, espacios o guiones intermedios. */
function serieVariante(f: Faker, serie: string): string {
  const mitad = Math.floor(serie.length / 2);
  const variantes = [
    serie.toLowerCase(),
    `${serie.slice(0, mitad)}-${serie.slice(mitad)}`,
    `${serie.slice(0, 3)} ${serie.slice(3)}`,
    `${serie.slice(0, mitad).toLowerCase()} ${serie.slice(mitad)}`,
  ];
  // Una serie solo numérica no cambia al pasarla a minúsculas: se descartan esas variantes.
  return f.helpers.arrayElement(variantes.filter((v) => v !== serie));
}

function fila(
  f: Faker,
  a: ActivoSimulado,
  porDocumento: Map<string, ColaboradorSimulado>,
  serie: string,
): (string | number | Date | null)[] {
  const responsable = a.responsableDocumento
    ? responsableDesordenado(f, porDocumento.get(a.responsableDocumento)!)
    : (a.responsableExterno ?? '');
  const area = f.helpers.arrayElement(VARIANTES_AREA[a.area] ?? [a.area]);
  return [
    a.tipoLegacy,
    f.datatype.boolean(0.15) ? a.marca.toUpperCase() : a.marca,
    a.modelo,
    serie,
    f.helpers.arrayElement(VARIANTES_SEDE[a.sede]),
    area,
    responsable,
    fechaDesordenada(f, a.fechaCompra),
    valorDesordenado(f, a.valor),
    fechaDesordenada(f, a.fechaFinGarantia),
    a.arrendado
      ? f.helpers.arrayElement(['Arrendado', 'ARRENDADO', 'Arriendo', 'Renting'])
      : f.helpers.arrayElement(['Propio', 'PROPIO', 'propio']),
    a.observaciones ?? '',
  ];
}

export async function generarLegacy(ruta = RUTA_LEGACY) {
  const colaboradores = generarColaboradores();
  const porDocumento = new Map(colaboradores.map((c) => [c.documento, c]));
  const inventario = generarInventario(colaboradores);
  const f = crearFaker(SEMILLA + 2);

  // Orden "humano": por sede y luego mezclado, como una hoja que se fue llenando.
  const ordenados = f.helpers.shuffle(inventario);
  const filas = ordenados.map((a) => fila(f, a, porDocumento, serieLegacy(f, a)));

  // 9 duplicados: la misma serie escrita distinto, insertados más abajo en la hoja.
  for (const a of ordenados.filter((x) => x.duplicado)) {
    const posicion = f.number.int({ min: ordenados.indexOf(a) + 5, max: filas.length });
    filas.splice(posicion, 0, fila(f, a, porDocumento, serieVariante(f, a.serie)));
  }

  const libro = new ExcelJS.Workbook();
  libro.creator = 'Área de TI - Distribuciones Altovalle';
  const hoja = libro.addWorksheet('Inventario TI');
  hoja.addRow([
    'INVENTARIO DE EQUIPOS TI - DISTRIBUCIONES ALTOVALLE S.A.S. (actualizado dic. 2025)',
  ]);
  hoja.addRow([]);
  hoja.addRow(ENCABEZADOS).font = { bold: true };
  for (const valores of filas) hoja.addRow(valores);

  for (const col of [8, 10]) hoja.getColumn(col).numFmt = 'dd/mm/yyyy';
  hoja.columns.forEach((c, i) => (c.width = [22, 12, 22, 18, 16, 22, 30, 14, 14, 14, 16, 30][i]));

  mkdirSync(path.dirname(ruta), { recursive: true });
  await libro.xlsx.writeFile(ruta);

  return {
    ruta,
    filas: filas.length,
    unicos: inventario.length,
    duplicados: inventario.filter((a) => a.duplicado).length,
    serieIncompleta: inventario.filter((a) => a.serieIncompleta).length,
    itagui: inventario.filter((a) => a.sede === 'ITA').length,
    arrendados: inventario.filter((a) => a.arrendado).length,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = await generarLegacy();
  console.log(`✔ Archivo generado: ${path.relative(raiz, r.ruta)}`);
  console.log(
    `  Filas de datos: ${r.filas} (${r.unicos} activos únicos + ${r.duplicados} duplicados)`,
  );
  console.log(
    `  Serie incompleta: ${r.serieIncompleta} · En Itagüí: ${r.itagui} · Arrendados: ${r.arrendados}`,
  );
}
