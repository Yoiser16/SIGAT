import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

/** Supertest entrega los archivos binarios como Buffer con este analizador. */
const binario = (res: import('supertest').Response, cb: (e: Error | null, b: Buffer) => void) => {
  const partes: Buffer[] = [];
  res.on('data', (c: Buffer) => partes.push(c));
  res.on('end', () => cb(null, Buffer.concat(partes)));
};

async function leerXlsx(b: Buffer) {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(b as unknown as ArrayBuffer);
  return libro;
}

/** Filas de datos de una hoja (después del título, subtítulo, línea en blanco y encabezado). */
function filasDeDatos(hoja: ExcelJS.Worksheet) {
  const filas: unknown[][] = [];
  hoja.eachRow((fila, n) => {
    if (n > 4) filas.push((fila.values as unknown[]).slice(1));
  });
  return filas;
}

describe('HU-35, HU-36 y HU-38 Exportaciones a Excel, CSV y PDF', () => {
  it('CP-115 [HU-35] El inventario se exporta a Excel y CSV con los filtros aplicados y queda en la bitácora', async () => {
    const cookie = await sesionDe('CONSULTA');
    const admin = await sesionDe('ADMIN');
    const serie = unico('EXP');
    await api()
      .post('/api/activos')
      .set('Cookie', admin)
      .send({
        categoriaId: ref.categoria('RED').id,
        sedeId: ref.sede('RIO').id,
        marca: 'Cisco',
        modelo: 'Catalyst 1000; 24 puertos',
        serie,
        valorCompra: 3250000,
        observaciones: 'Con "comillas" y punto y coma;',
      });
    const filtros = `sedeId=${ref.sede('RIO').id}&categoriaId=${ref.categoria('RED').id}`;
    const listado = await api().get(`/api/activos?${filtros}&tamano=100`).set('Cookie', cookie);

    const xlsx = await api()
      .get(`/api/exportar/activos?${filtros}&formato=xlsx`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-type']).toMatch(/spreadsheetml/);
    expect(xlsx.headers['content-disposition']).toMatch(/sigat-activos-.*\.xlsx/);
    const hoja = (await leerXlsx(xlsx.body)).worksheets[0];
    expect(hoja.getRow(1).getCell(1).value).toBe('SIGAT — Inventario de activos');
    expect(hoja.getRow(4).getCell(1).value).toBe('Código');
    const filas = filasDeDatos(hoja);
    expect(filas).toHaveLength(listado.body.total);
    const fila = filas.find((f) => f[4] === serie)!;
    expect(fila).toContain('Rionegro');
    expect(fila).toContain(3250000);

    const csv = await api()
      .get(`/api/exportar/activos?${filtros}&formato=csv`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    const texto = csv.body.toString('utf8');
    expect(texto.charCodeAt(0)).toBe(0xfeff); // BOM: Excel reconoce las tildes
    const lineas = texto.slice(1).trim().split('\r\n');
    expect(lineas[0].startsWith('Código;Categoría;Marca;Modelo;Serie;Estado')).toBe(true);
    expect(lineas).toHaveLength(listado.body.total + 1);
    const linea = lineas.find((l: string) => l.includes(serie))!;
    expect(linea).toContain('"Catalyst 1000; 24 puertos"');
    expect(linea).toContain('"Con ""comillas"" y punto y coma;"');

    const evento = await prisma.eventoAuditoria.findFirst({
      where: { accion: 'EXPORTAR', entidad: 'Activos' },
      orderBy: { fecha: 'desc' },
    });
    expect(evento?.valoresNuevos).toMatchObject({
      formato: 'CSV',
      registros: listado.body.total,
      filtros: { sede: 'Rionegro', categoria: 'Equipo de red' },
    });

    const malo = await api().get('/api/exportar/activos?formato=pdf').set('Cookie', cookie);
    expect(malo.status).toBe(400);
  });

  it('CP-116 [HU-36] Movimientos y mantenimientos se exportan a Excel y CSV', async () => {
    const cookie = await sesionDe('TECNICO');
    const total = (await api().get('/api/movimientos?tamano=1').set('Cookie', cookie)).body.total;
    const mov = await api()
      .get('/api/exportar/movimientos?formato=xlsx')
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    expect(mov.status).toBe(200);
    const hojaMov = (await leerXlsx(mov.body)).worksheets[0];
    expect(hojaMov.getRow(4).getCell(2).value).toBe('Tipo');
    expect(filasDeDatos(hojaMov)).toHaveLength(total);

    const vista = 'vista=todos&tipo=PREVENTIVO';
    const totalMant = (
      await api().get(`/api/mantenimientos?${vista}&tamano=1`).set('Cookie', cookie)
    ).body.total;
    const mant = await api()
      .get(`/api/exportar/mantenimientos?${vista}&formato=csv`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    expect(mant.status).toBe(200);
    const lineas = mant.body.toString('utf8').slice(1).trim().split('\r\n');
    expect(lineas[0]).toContain('Fecha programada;Fecha de ejecución;A tiempo');
    expect(lineas).toHaveLength(totalMant + 1);
    expect(lineas.slice(1).every((l: string) => l.includes(';Preventivo;'))).toBe(true);
  });

  it('CP-117 [HU-38] El resultado de una verificación se exporta a PDF y Excel con la conciliación', async () => {
    const cookie = await sesionDe('COORDINADOR');
    const sedeId = ref.sede('BEL').id;
    const abiertas = await prisma.sesionVerificacion.findMany({
      where: { sedeId, estado: 'ABIERTA' },
    });
    for (const s of abiertas)
      await api().post(`/api/verificaciones/${s.id}/cerrar`).set('Cookie', cookie);
    const sesion = await api().post('/api/verificaciones').set('Cookie', cookie).send({ sedeId });
    expect(sesion.status).toBe(201);
    const faltantes = sesion.body.conciliacion.faltantes as { codigo: string }[];
    if (faltantes.length) {
      await api()
        .post(`/api/verificaciones/${sesion.body.id}/lecturas`)
        .set('Cookie', cookie)
        .send({ texto: faltantes[0].codigo });
    }
    await api()
      .post(`/api/verificaciones/${sesion.body.id}/lecturas`)
      .set('Cookie', cookie)
      .send({ sinEtiqueta: 'Monitor LG sin etiqueta' });
    const cerrada = await api()
      .post(`/api/verificaciones/${sesion.body.id}/cerrar`)
      .set('Cookie', cookie);
    expect(cerrada.status).toBe(200);

    const pdf = await api()
      .get(`/api/verificaciones/${sesion.body.id}/reporte?formato=pdf`)
      .set('Cookie', await sesionDe('CONSULTA'))
      .buffer(true)
      .parse(binario);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');

    const xlsx = await api()
      .get(`/api/verificaciones/${sesion.body.id}/reporte?formato=xlsx`)
      .set('Cookie', cookie)
      .buffer(true)
      .parse(binario);
    const libro = await leerXlsx(xlsx.body);
    expect(libro.worksheets.map((h) => h.name)).toEqual([
      'Resumen',
      'Faltantes',
      'Con diferencia',
      'Otra sede',
      'No registrados',
      'Encontrados',
      'Acciones sugeridas',
    ]);
    const resumen = Object.fromEntries(
      filasDeDatos(libro.getWorksheet('Resumen')!).map((f) => [f[0], f[1]]),
    );
    expect(resumen['Sede']).toBe('Bello');
    expect(resumen['Estado']).toBe('Cerrada');
    expect(resumen['Esperados']).toBe(String(cerrada.body.resumen.totalEsperados));
    expect(resumen['No registrados']).toBe('1');
    expect(filasDeDatos(libro.getWorksheet('Faltantes')!)).toHaveLength(
      cerrada.body.resumen.totalFaltantes,
    );

    const eventos = await prisma.eventoAuditoria.count({
      where: { accion: 'EXPORTAR', entidad: 'SesionVerificacion', entidadId: sesion.body.id },
    });
    expect(eventos).toBe(2);
  });
});
