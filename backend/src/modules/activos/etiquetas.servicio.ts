/**
 * HU-11: hoja de etiquetas QR en PDF (§5.1).
 * Etiqueta de 50 × 25 mm: QR a la izquierda y, a la derecha, el nombre de la
 * empresa, el código en texto grande y las instrucciones. Hoja carta con una
 * cuadrícula de 3 columnas × 10 filas (30 etiquetas); márgenes y separaciones
 * configurables en los parámetros.
 */
import PDFDocument from 'pdfkit';
import { generarQrPng, urlDelActivo } from '../../shared/qr.js';

const MM = 72 / 25.4; // puntos PDF por milímetro
export const ANCHO_ETIQUETA_MM = 50;
export const ALTO_ETIQUETA_MM = 25;
export const COLUMNAS = 3;
export const FILAS = 10;
export const POR_HOJA = COLUMNAS * FILAS;

export interface Diseno {
  urlPublica: string;
  margenSuperiorMm: number;
  margenIzquierdoMm: number;
  separacionHorizontalMm: number;
  separacionVerticalMm: number;
}

/** Tamaño de letra más grande (hasta `maximo`) con el que el texto cabe en el ancho. */
function ajustarTamano(
  doc: PDFKit.PDFDocument,
  texto: string,
  ancho: number,
  maximo: number,
  fuente: string,
) {
  doc.font(fuente);
  let tamano = maximo;
  while (tamano > 4 && doc.fontSize(tamano).widthOfString(texto) > ancho) tamano -= 0.25;
  return tamano;
}

async function dibujarEtiqueta(
  doc: PDFKit.PDFDocument,
  codigo: string,
  x: number,
  y: number,
  urlPublica: string,
) {
  const ancho = ANCHO_ETIQUETA_MM * MM;
  const alto = ALTO_ETIQUETA_MM * MM;

  // Guía de corte tenue (útil al imprimir en papel sin troquelar).
  doc
    .save()
    .lineWidth(0.3)
    .dash(1.5, { space: 1.5 })
    .strokeColor('#bbbbbb')
    .rect(x, y, ancho, alto)
    .stroke()
    .restore();

  const lado = 21 * MM; // QR de 21 mm
  const qr = await generarQrPng(urlDelActivo(urlPublica, codigo), 360);
  doc.image(qr, x + 2 * MM, y + (alto - lado) / 2, { width: lado, height: lado });

  const tx = x + 25 * MM;
  const tw = ancho - 26.5 * MM;
  let ty = y + 2.2 * MM;

  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(4.6);
  doc.text('DISTRIBUCIONES ALTOVALLE S.A.S.', tx, ty, { width: tw, lineGap: -0.5 });
  ty = doc.y + 1.2 * MM;

  const tamanoCodigo = ajustarTamano(doc, codigo, tw, 10, 'Helvetica-Bold');
  doc
    .font('Helvetica-Bold')
    .fontSize(tamanoCodigo)
    .text(codigo, tx, ty, { width: tw, lineBreak: false });
  ty += tamanoCodigo + 1.2 * MM;

  doc.font('Helvetica').fontSize(5.2).text('Activo tecnológico', tx, ty, { width: tw });
  ty = doc.y + 0.8 * MM;
  doc.fontSize(4.3).fillColor('#222222');
  doc.text('Escanee para ver su hoja de vida', tx, ty, { width: tw });
  doc.text('Si lo encuentra, repórtelo a TI', tx, doc.y + 0.3 * MM, { width: tw });
}

/**
 * Genera el PDF con las etiquetas de los códigos indicados.
 * `posicionInicial` (1–30) permite aprovechar una hoja ya usada en parte:
 * la primera etiqueta se imprime en esa casilla.
 */
export async function generarPdfEtiquetas(
  codigos: string[],
  diseno: Diseno,
  posicionInicial = 1,
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'LETTER',
    margin: 0,
    info: { Title: 'Etiquetas QR — SIGAT', Author: 'SIGAT · Distribuciones Altovalle S.A.S.' },
  });
  const partes: Buffer[] = [];
  doc.on('data', (b: Buffer) => partes.push(b));
  const terminado = new Promise<Buffer>((resolver) =>
    doc.on('end', () => resolver(Buffer.concat(partes))),
  );

  let casilla = Math.min(Math.max(posicionInicial, 1), POR_HOJA) - 1;
  for (const codigo of codigos) {
    if (casilla === POR_HOJA) {
      doc.addPage();
      casilla = 0;
    }
    const fila = Math.floor(casilla / COLUMNAS);
    const columna = casilla % COLUMNAS;
    const x =
      (diseno.margenIzquierdoMm + columna * (ANCHO_ETIQUETA_MM + diseno.separacionHorizontalMm)) *
      MM;
    const y =
      (diseno.margenSuperiorMm + fila * (ALTO_ETIQUETA_MM + diseno.separacionVerticalMm)) * MM;
    await dibujarEtiqueta(doc, codigo, x, y, diseno.urlPublica);
    casilla += 1;
  }
  doc.end();
  return terminado;
}
