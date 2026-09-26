/**
 * Generación de reportes tabulares en Excel (exceljs) y CSV (HU-35, HU-36, HU-38).
 * El CSV usa punto y coma y BOM UTF-8: Excel en español (Colombia) lo abre con las
 * columnas separadas y las tildes correctas.
 */
import ExcelJS from 'exceljs';

export type Valor = string | number | Date | boolean | null | undefined;

export interface Columna<T> {
  titulo: string;
  valor: (fila: T) => Valor;
  ancho?: number;
  /** Formato de número de Excel, p. ej. '#,##0' para pesos. */
  formato?: string;
}

export interface Hoja<T> {
  nombre: string;
  columnas: Columna<T>[];
  filas: T[];
}

const fechaTexto = (d: Date) => {
  // Fechas sin hora (00:00 UTC) se muestran como AAAA-MM-DD; las demás, en hora de Colombia.
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0) {
    return d.toISOString().slice(0, 10);
  }
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(d);
};

function aTexto(v: Valor): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return fechaTexto(v);
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number') return String(v).replace('.', ',');
  return v;
}

function celdaCsv(v: Valor): string {
  let t = aTexto(v);
  // Inyección de fórmulas (CSV injection): un texto escrito por un usuario que empiece
  // por = + - @ se ejecutaría como fórmula al abrirlo en Excel. Se antepone un apóstrofo.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

export function generarCsv<T>(hoja: Hoja<T>): Buffer {
  const lineas = [
    hoja.columnas.map((c) => celdaCsv(c.titulo)).join(';'),
    ...hoja.filas.map((f) => hoja.columnas.map((c) => celdaCsv(c.valor(f))).join(';')),
  ];
  return Buffer.from('﻿' + lineas.join('\r\n') + '\r\n', 'utf8');
}

export async function generarXlsx(
  hojas: Hoja<any>[], // eslint-disable-line @typescript-eslint/no-explicit-any
  titulo?: { texto: string; subtitulo?: string },
): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'SIGAT — Distribuciones Altovalle S.A.S.';
  libro.created = new Date();
  for (const h of hojas) {
    const hoja = libro.addWorksheet(h.nombre.slice(0, 31));
    let filaEncabezado = 1;
    if (titulo) {
      hoja.addRow([titulo.texto]).font = { bold: true, size: 14 };
      if (titulo.subtitulo) hoja.addRow([titulo.subtitulo]).font = { color: { argb: 'FF57534E' } };
      hoja.addRow([]);
      filaEncabezado = hoja.rowCount + 1;
    }
    const encabezado = hoja.addRow(h.columnas.map((c) => c.titulo));
    encabezado.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    encabezado.eachCell((celda) => {
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    });
    for (const f of h.filas) {
      hoja.addRow(
        h.columnas.map((c) => {
          const v = c.valor(f);
          return v === undefined ? null : v;
        }),
      );
    }
    h.columnas.forEach((c, i) => {
      const col = hoja.getColumn(i + 1);
      col.width = c.ancho ?? Math.min(45, Math.max(10, c.titulo.length + 2));
      if (c.formato) col.numFmt = c.formato;
    });
    hoja.views = [{ state: 'frozen', ySplit: filaEncabezado }];
    if (h.filas.length) {
      hoja.autoFilter = {
        from: { row: filaEncabezado, column: 1 },
        to: { row: filaEncabezado, column: h.columnas.length },
      };
    }
  }
  return Buffer.from(await libro.xlsx.writeBuffer());
}

export const TIPOS_ARCHIVO = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8',
  pdf: 'application/pdf',
} as const;

/** AAAA-MM-DD_HHmm en hora de Colombia, para el nombre del archivo. */
export function marcaDeTiempo() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    dateStyle: 'short',
    timeStyle: 'short',
  })
    .format(new Date())
    .replace(' ', '_')
    .replace(':', '');
}
