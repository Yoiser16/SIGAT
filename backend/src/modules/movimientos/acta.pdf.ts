/**
 * HU-20: PDF del acta de entrega, devolución o recepción (§5.3).
 * Contenido: empresa, número y fecha, datos del activo, quién entrega y quién
 * recibe, estado del equipo, accesorios, observaciones, firma y pie con el código.
 */
import PDFDocument from 'pdfkit';

export interface DatosActaPdf {
  numero: string;
  titulo: string; // "Acta de entrega de activo tecnológico"
  fecha: Date;
  activo: {
    codigo: string;
    categoria: string;
    marca: string;
    modelo: string;
    serie: string | null;
    ubicacion: string;
  };
  entrega: { etiqueta: string; nombre: string; detalle: string };
  recibe: { etiqueta: string; nombre: string; detalle: string };
  estadoEquipo: string;
  accesorios: string;
  observaciones: string | null;
  firma: Buffer; // PNG
  nombreFirmante: string;
  documentoFirmante: string;
  rolFirmante: string; // "Recibe" o "Entrega"
}

const ACENTO = '#0f766e';
const GRIS = '#57534e';

const fechaTexto = (d: Date) =>
  new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(d);

export function generarPdfActa(d: DatosActaPdf): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'LETTER',
    margins: { top: 50, bottom: 60, left: 55, right: 55 },
    info: { Title: `${d.titulo} ${d.numero}`, Author: 'SIGAT · Distribuciones Altovalle S.A.S.' },
  });
  const partes: Buffer[] = [];
  doc.on('data', (b: Buffer) => partes.push(b));
  const terminado = new Promise<Buffer>((resolver) =>
    doc.on('end', () => resolver(Buffer.concat(partes))),
  );

  const ancho = doc.page.width - 110;
  const x = 55;

  // Encabezado
  doc.rect(x, 45, 36, 36).fill(ACENTO);
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('ALT', x, 58, { width: 36, align: 'center' });
  doc
    .fillColor('#000000')
    .font('Helvetica-Bold')
    .fontSize(13)
    .text('DISTRIBUCIONES ALTOVALLE S.A.S.', x + 48, 47);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GRIS)
    .text('Área de Tecnología de la Información · SIGAT', x + 48, 64);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#000000')
    .text(d.numero, x, 47, { width: ancho, align: 'right' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GRIS)
    .text(fechaTexto(d.fecha), x, 64, { width: ancho, align: 'right' });

  doc
    .moveTo(x, 92)
    .lineTo(x + ancho, 92)
    .lineWidth(1)
    .strokeColor('#d6d3d1')
    .stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#000000')
    .text(d.titulo, x, 106, { width: ancho, align: 'center' });

  const seccion = (titulo: string) => {
    doc.moveDown(0.9);
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(ACENTO)
      .text(titulo.toUpperCase(), x, doc.y, { width: ancho });
    doc.moveDown(0.3);
  };
  const campo = (etiqueta: string, valor: string) => {
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#000000')
      .text(`${etiqueta}: `, x, doc.y, { continued: true, width: ancho });
    doc.font('Helvetica').text(valor || '—');
  };

  doc.y = 140;
  seccion('Datos del activo');
  campo('Código', d.activo.codigo);
  campo('Tipo', d.activo.categoria);
  campo('Marca y modelo', `${d.activo.marca} ${d.activo.modelo}`);
  campo('Serie', d.activo.serie ?? 'Sin serie registrada');
  campo('Ubicación', d.activo.ubicacion);

  seccion('Partes');
  campo(
    d.entrega.etiqueta,
    `${d.entrega.nombre}${d.entrega.detalle ? ` · ${d.entrega.detalle}` : ''}`,
  );
  campo(d.recibe.etiqueta, `${d.recibe.nombre}${d.recibe.detalle ? ` · ${d.recibe.detalle}` : ''}`);

  seccion('Estado y accesorios');
  campo('Estado del equipo', d.estadoEquipo);
  campo('Accesorios', d.accesorios);
  campo('Observaciones', d.observaciones ?? 'Ninguna');

  seccion('Constancia');
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GRIS)
    .text(
      'Con la firma de esta acta se deja constancia del estado y de los accesorios del equipo al momento del movimiento. ' +
        'Quien recibe se compromete a hacer buen uso del activo y a informar al área de TI cualquier daño, pérdida o traslado.',
      x,
      doc.y,
      { width: ancho, align: 'justify' },
    );

  // Firma
  const yFirma = Math.max(doc.y + 20, 520);
  doc.image(d.firma, x, yFirma, { fit: [220, 90] });
  doc
    .moveTo(x, yFirma + 95)
    .lineTo(x + 240, yFirma + 95)
    .lineWidth(0.8)
    .strokeColor('#000000')
    .stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#000000')
    .text(d.nombreFirmante, x, yFirma + 100);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GRIS)
    .text(`C. C. ${d.documentoFirmante} · ${d.rolFirmante}`, x, yFirma + 114);

  // Pie con el código del activo
  const yPie = doc.page.height - 45;
  doc
    .moveTo(x, yPie - 8)
    .lineTo(x + ancho, yPie - 8)
    .lineWidth(0.5)
    .strokeColor('#d6d3d1')
    .stroke();
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(GRIS)
    .text(
      `Activo ${d.activo.codigo} · ${d.numero} · Documento generado por SIGAT; el acta firmada no se puede modificar.`,
      x,
      yPie,
      {
        width: ancho,
        align: 'center',
        lineBreak: false,
      },
    );

  doc.end();
  return terminado;
}
