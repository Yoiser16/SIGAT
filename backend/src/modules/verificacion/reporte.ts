/**
 * HU-38 (RF-07, RF-12): reporte de una sesión de verificación en PDF y Excel.
 * Incluye el resumen (esperados, encontrados, diferencias, faltantes, sobrantes,
 * índice de discrepancia y horas-técnico) y el detalle de cada lista de la conciliación.
 */
import PDFDocument from 'pdfkit';
import { NOMBRE_RESULTADO_LECTURA, nombrePersona } from '../../shared/nombres.js';
import { generarXlsx, type Columna, type Hoja } from '../indicadores/tabla.js';
import type { obtenerSesion } from './verificacion.servicio.js';

type Sesion = Awaited<ReturnType<typeof obtenerSesion>>;
type Lectura = Sesion['lecturas'][number];
type ActivoFaltante = Sesion['conciliacion']['faltantes'][number];

const ACENTO = '#0f766e';
const GRIS = '#57534e';
const fechaHora = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat('es-CO', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Bogota',
      }).format(d)
    : '—';
const numero = (n: unknown) => Number(n ?? 0).toLocaleString('es-CO');

function filasResumen(s: Sesion): [string, string][] {
  const r = s.resumen;
  return [
    ['Sede', s.sede.nombre],
    ['Estado', s.estado === 'CERRADA' ? 'Cerrada' : 'En curso (cifras parciales)'],
    ['Inicio', fechaHora(s.inicio)],
    ['Cierre', fechaHora(s.fin)],
    ['Participantes', s.participantes.map((p) => nombrePersona(p.colaborador)).join(', ')],
    ['Esperados', numero(r.totalEsperados)],
    ['Encontrados', numero(r.totalEncontrados)],
    ['Encontrados con diferencia', numero(r.totalConDiferencia)],
    ['Faltantes', numero(r.totalFaltantes)],
    ['Registrados en otra sede', numero(r.totalOtraSede)],
    ['No registrados', numero(r.totalNoRegistrados)],
    ['Índice de discrepancia', `${numero(r.indiceDiscrepancia)} %`],
    ['Horas-técnico', numero(r.horasTecnico)],
  ];
}

const columnasLectura: Columna<Lectura>[] = [
  { titulo: 'Código leído', valor: (l) => l.codigoLeido, ancho: 16 },
  { titulo: 'Resultado', valor: (l) => NOMBRE_RESULTADO_LECTURA[l.resultado], ancho: 24 },
  {
    titulo: 'Equipo',
    valor: (l) => (l.activo ? `${l.activo.marca} ${l.activo.modelo}` : ''),
    ancho: 26,
  },
  { titulo: 'Sede registrada', valor: (l) => l.activo?.sede.nombre, ancho: 20 },
  { titulo: 'Área', valor: (l) => l.activo?.area?.nombre, ancho: 20 },
  { titulo: 'Responsable', valor: (l) => nombrePersona(l.activo?.responsable), ancho: 26 },
  { titulo: 'Detalle', valor: (l) => l.detalleDiferencia, ancho: 40 },
  { titulo: 'Leído por', valor: (l) => nombrePersona(l.leidoPor.colaborador), ancho: 24 },
  { titulo: 'Fecha', valor: (l) => l.fecha, ancho: 17 },
];

const columnasFaltante: Columna<ActivoFaltante>[] = [
  { titulo: 'Código', valor: (a) => a.codigo, ancho: 14 },
  { titulo: 'Categoría', valor: (a) => a.categoria.nombre, ancho: 18 },
  { titulo: 'Equipo', valor: (a) => `${a.marca} ${a.modelo}`, ancho: 26 },
  { titulo: 'Serie', valor: (a) => a.serie, ancho: 18 },
  { titulo: 'Área', valor: (a) => a.area?.nombre, ancho: 20 },
  { titulo: 'Responsable', valor: (a) => nombrePersona(a.responsable), ancho: 26 },
];

export function reporteXlsx(s: Sesion) {
  const c = s.conciliacion;
  const acc = c.accionesSugeridas;
  // Hojas con filas de distinto tipo en un mismo libro.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hojas: Hoja<any>[] = [
    {
      nombre: 'Resumen',
      filas: filasResumen(s),
      columnas: [
        { titulo: 'Dato', valor: (f: [string, string]) => f[0], ancho: 30 },
        { titulo: 'Valor', valor: (f: [string, string]) => f[1], ancho: 60 },
      ],
    },
    { nombre: 'Faltantes', filas: c.faltantes, columnas: columnasFaltante },
    { nombre: 'Con diferencia', filas: c.conDiferencia, columnas: columnasLectura },
    { nombre: 'Otra sede', filas: c.otraSede, columnas: columnasLectura },
    { nombre: 'No registrados', filas: c.noRegistrados, columnas: columnasLectura },
    { nombre: 'Encontrados', filas: c.encontrados, columnas: columnasLectura },
    {
      nombre: 'Acciones sugeridas',
      filas: Object.entries(acc),
      columnas: [
        { titulo: 'Situación', valor: (f: [string, string]) => f[0], ancho: 28 },
        { titulo: 'Acción sugerida', valor: (f: [string, string]) => f[1], ancho: 70 },
      ],
    },
  ];
  return generarXlsx(hojas, {
    texto: `Verificación de inventario · ${s.sede.nombre}`,
    subtitulo: `Distribuciones Altovalle S.A.S. · Inicio ${fechaHora(s.inicio)} · Índice de discrepancia ${numero(s.resumen.indiceDiscrepancia)} %`,
  });
}

export function reportePdf(s: Sesion): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'LETTER',
    margins: { top: 50, bottom: 55, left: 50, right: 50 },
    bufferPages: true,
    info: {
      Title: `Verificación ${s.sede.nombre}`,
      Author: 'SIGAT · Distribuciones Altovalle S.A.S.',
    },
  });
  const partes: Buffer[] = [];
  doc.on('data', (b: Buffer) => partes.push(b));
  const terminado = new Promise<Buffer>((ok) => doc.on('end', () => ok(Buffer.concat(partes))));
  const x = 50;
  const ancho = doc.page.width - 100;

  doc
    .fillColor(ACENTO)
    .font('Helvetica-Bold')
    .fontSize(16)
    .text('Reporte de verificación de inventario', x, 50);
  doc
    .fillColor(GRIS)
    .font('Helvetica')
    .fontSize(9)
    .text(`DISTRIBUCIONES ALTOVALLE S.A.S. · SIGAT · Generado el ${fechaHora(new Date())}`);
  doc.moveDown(1);

  // Resumen en dos columnas
  doc.fillColor('#1c1917').fontSize(10);
  for (const [dato, valor] of filasResumen(s)) {
    const y = doc.y;
    doc.font('Helvetica-Bold').text(dato, x, y, { width: 170 });
    doc.font('Helvetica').text(valor, x + 175, y, { width: ancho - 175 });
    doc.moveDown(0.2);
  }
  doc
    .moveDown(0.5)
    .fillColor(GRIS)
    .fontSize(8)
    .text(
      'Índice de discrepancia = (faltantes + encontrados con diferencia) ÷ esperados × 100. Los sobrantes (otra sede y no registrados) se informan aparte. Horas-técnico = duración × participantes.',
      x,
      doc.y,
      { width: ancho },
    );

  const seccion = (
    titulo: string,
    accion: string | undefined,
    filas: string[][],
    anchos: number[],
  ) => {
    if (doc.y > doc.page.height - 140) doc.addPage();
    doc
      .moveDown(1)
      .fillColor(ACENTO)
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(`${titulo} (${filas.length})`, x);
    if (accion)
      doc
        .fillColor(GRIS)
        .font('Helvetica-Oblique')
        .fontSize(8)
        .text(`Acción sugerida: ${accion}`, x);
    doc.moveDown(0.3);
    if (!filas.length) {
      doc.fillColor(GRIS).font('Helvetica').fontSize(9).text('Ninguno.', x);
      return;
    }
    doc.font('Helvetica').fontSize(8).fillColor('#1c1917');
    for (const fila of filas) {
      if (doc.y > doc.page.height - 70) doc.addPage();
      const y = doc.y;
      let cx = x;
      let alto = 0;
      fila.forEach((celda, i) => {
        doc.text(celda || '—', cx, y, { width: anchos[i] - 6 });
        alto = Math.max(alto, doc.y - y);
        cx += anchos[i];
      });
      doc.y = y + alto + 3;
      doc
        .moveTo(x, doc.y - 1.5)
        .lineTo(x + ancho, doc.y - 1.5)
        .strokeColor('#e7e5e4')
        .lineWidth(0.5)
        .stroke();
    }
  };

  const c = s.conciliacion;
  const acc = c.accionesSugeridas;
  seccion(
    'Faltantes',
    acc.FALTANTE,
    c.faltantes.map((a) => [
      a.codigo,
      `${a.marca} ${a.modelo}`,
      a.area?.nombre ?? '',
      nombrePersona(a.responsable),
    ]),
    [85, 170, 115, 142],
  );
  const lecturas = (l: Lectura[]) =>
    l.map((x2) => [
      x2.codigoLeido,
      x2.activo ? `${x2.activo.marca} ${x2.activo.modelo}` : '',
      x2.activo?.sede.nombre ?? '',
      x2.detalleDiferencia ?? nombrePersona(x2.activo?.responsable),
    ]);
  seccion(
    'Encontrados con diferencia',
    acc.ENCONTRADO_CON_DIFERENCIA,
    lecturas(c.conDiferencia),
    [85, 150, 110, 167],
  );
  seccion('Registrados en otra sede', acc.OTRA_SEDE, lecturas(c.otraSede), [85, 150, 110, 167]);
  seccion(
    'No registrados en SIGAT',
    acc.NO_REGISTRADO,
    lecturas(c.noRegistrados),
    [85, 150, 110, 167],
  );
  seccion('Encontrados', undefined, lecturas(c.encontrados), [85, 150, 110, 167]);

  // Pie con número de página
  const paginas = doc.bufferedPageRange();
  for (let i = 0; i < paginas.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // el pie va debajo del margen sin crear otra página
    doc
      .fillColor(GRIS)
      .fontSize(7)
      .text(
        `SIGAT · Verificación ${s.sede.nombre} · Página ${i + 1} de ${paginas.count}`,
        x,
        doc.page.height - 40,
        {
          width: ancho,
          align: 'center',
          lineBreak: false,
        },
      );
  }
  doc.end();
  return terminado;
}
