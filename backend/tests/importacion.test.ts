import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { generarLegacy } from '../scripts/generar-legacy.js';
import {
  analizarFecha,
  analizarPropiedad,
  analizarSerie,
  analizarValor,
  prefijoDeTipo,
  resolverSede,
} from '../src/modules/activos/importacion.normalizar.js';
import { generarColaboradores } from '../prisma/datos/colaboradores.js';
import { generarInventario } from '../prisma/datos/inventario.js';
import { UMBRAL_PROPUESTA, type Analisis } from '../src/modules/activos/importacion.servicio.js';
import { similitudNombres } from '../src/shared/texto.js';
import { api, prisma, sesionDe } from './utilidades.js';

describe('HU-08 Normalización de la hoja heredada', () => {
  it('CP-45 [HU-08] interpreta fechas en formatos mixtos', () => {
    const d = (v: unknown) => analizarFecha(v).fecha?.toISOString().slice(0, 10);
    expect(d('15/03/2022')).toBe('2022-03-15');
    expect(d('2022-03-15')).toBe('2022-03-15');
    expect(d('5-mar-21')).toBe('2021-03-05');
    expect(d('05.11.2019')).toBe('2019-11-05');
    expect(d(new Date(Date.UTC(2020, 0, 31)))).toBe('2020-01-31');
    expect(d(44000)).toBe('2020-06-18'); // número de serie de Excel
    expect(analizarFecha('N/A')).toEqual({ fecha: null, invalida: false });
    expect(analizarFecha('31/02/2022').invalida).toBe(true);
    expect(analizarFecha('ayer').invalida).toBe(true);
  });

  it('CP-46 [HU-08] normaliza valores, propiedad, tipos y sedes escritos de varias formas', () => {
    expect(analizarValor('$ 3.250.000').valor).toBe(3250000);
    expect(analizarValor('3250000').valor).toBe(3250000);
    expect(analizarValor(1250000).valor).toBe(1250000);
    expect(analizarValor('mucho').invalido).toBe(true);
    expect(['Arrendado', 'ARRENDADO', 'Arriendo', 'Renting'].map(analizarPropiedad)).toEqual(
      Array(4).fill('ARRENDADO'),
    );
    expect(analizarPropiedad('propio')).toBe('PROPIO');
    expect(
      [
        'PC escritorio',
        'CPU',
        'Laptop',
        'Tablet preventa',
        'Handheld',
        'Impresora etiquetas',
        'Access point',
        'SERVIDOR',
        'Video beam',
      ].map(prefijoDeTipo),
    ).toEqual(['ESC', 'ESC', 'POR', 'TAB', 'TER', 'IMP', 'RED', 'SRV', 'RES']);
    const sedes = [
      { id: '1', codigo: 'ITA', nombre: 'Itagüí (sede principal)', ciudad: 'Itagüí' },
      { id: '2', codigo: 'RIO', nombre: 'Rionegro', ciudad: 'Rionegro' },
    ];
    expect(
      ['Itagui', 'ITAGÜÍ', 'sede ppal', 'itagui ', 'Sede principal'].map(
        (s) => resolverSede(s, sedes)?.codigo,
      ),
    ).toEqual(Array(5).fill('ITA'));
    expect(resolverSede('Bodega Rionegro', sedes)?.codigo).toBe('RIO');
    expect(resolverSede('Cali', sedes)).toBeNull();
  });

  it('CP-47 [HU-08] marca como incompletas las series vacías, de relleno o de menos de 6 caracteres', () => {
    expect(analizarSerie('')).toEqual({ serie: null, incompleta: true });
    expect(analizarSerie('N/A')).toEqual({ serie: null, incompleta: true });
    expect(analizarSerie('sin serie')).toEqual({ serie: null, incompleta: true });
    expect(analizarSerie('5CD1')).toEqual({ serie: '5CD1', incompleta: true });
    expect(analizarSerie(' 5cd-123 abcd ')).toEqual({ serie: '5CD123ABCD', incompleta: false });
  });

  it('CP-48 [HU-08] compara nombres sin importar orden, tildes ni mayúsculas y tolera errores de digitación', () => {
    expect(similitudNombres('PEREZ GOMEZ JUAN CARLOS', 'Juan Carlos Pérez Gómez')).toBe(1);
    expect(similitudNombres('Juan Carlos Peres Gómez', 'Juan Carlos Pérez Gómez')).toBeGreaterThan(
      0.9,
    );
    expect(similitudNombres('Juan Pérez', 'Juan Carlos Pérez Gómez')).toBeGreaterThanOrEqual(0.6);
    expect(similitudNombres('María López', 'Juan Carlos Pérez Gómez')).toBeLessThan(0.3);
  });
});

describe('HU-08 Importación del archivo heredado (inventario_ti_2025.xlsx)', () => {
  let archivo: Buffer;
  let analisis: Analisis;

  beforeAll(async () => {
    const ruta = path.join(os.tmpdir(), `sigat-legacy-${Date.now()}.xlsx`);
    const generado = await generarLegacy(ruta);
    expect(generado.filas).toBe(445);
    archivo = readFileSync(ruta);
  });

  it('CP-49 [HU-08] la vista previa detecta 445 filas, 9 duplicadas, 23 con serie incompleta y 436 válidas', async () => {
    const r = await api()
      .post('/api/importacion/vista-previa')
      .set('Cookie', await sesionDe('TECNICO'))
      .attach('archivo', archivo, 'inventario_ti_2025.xlsx');
    expect(r.status).toBe(200);
    analisis = r.body;
    expect(analisis.resumen).toMatchObject({
      filasLeidas: 445,
      validas: 436,
      duplicadas: 9,
      yaExistentes: 0,
      invalidas: 0,
      serieIncompleta: 23,
    });
    // Cada duplicado apunta a la fila original con la misma serie normalizada.
    for (const dup of analisis.filas.filter((f) => f.estado === 'DUPLICADA')) {
      const original = analisis.filas.find((f) => f.fila === dup.duplicadaDeFila)!;
      expect(original.serie).toBe(dup.serie);
      expect(dup.serieOriginal).not.toBe(original.serieOriginal);
    }
    // Todavía no se ha creado ningún activo.
    expect(
      await prisma.activo.count({
        where: { serie: { in: analisis.filas.map((f) => f.serie!).filter(Boolean) } },
      }),
    ).toBe(0);
  });

  it('CP-50 [HU-08] empareja responsables: exactos automáticos, aproximados con sugerencia y no encontrados', async () => {
    const { EXACTO, APROXIMADO, NO_ENCONTRADO } = analisis.resumen.responsables;
    expect(EXACTO).toBeGreaterThan(100);
    expect(APROXIMADO).toBeGreaterThan(0);
    expect(NO_ENCONTRADO).toBeGreaterThanOrEqual(1);
    const aprox = analisis.responsables.filter((r) => r.tipo === 'APROXIMADO');
    // Si hay propuesta, es la primera sugerencia y cumple el umbral; si no, se elige a mano.
    for (const r of aprox) {
      expect(r.sugerencias.length).toBeGreaterThan(0);
      if (r.propuestoId) {
        expect(r.propuestoId).toBe(r.sugerencias[0].colaboradorId);
        expect(r.sugerencias[0].puntaje).toBeGreaterThanOrEqual(UMBRAL_PROPUESTA);
      }
    }
  });

  it('CP-62 [HU-08] regresión: a un ex empleado nunca se le preselecciona un colaborador parecido', async () => {
    const externos = generarInventario(generarColaboradores())
      .map((a) => a.responsableExterno)
      .filter((x): x is string => !!x);
    expect(externos).toHaveLength(6);
    for (const nombre of externos) {
      const r = analisis.responsables.find((x) => x.texto === nombre)!;
      expect(r, nombre).toBeDefined();
      expect(r.tipo, nombre).not.toBe('EXACTO');
      expect(r.propuestoId, nombre).toBeNull();
    }
  });

  it('CP-51 [HU-08] rechaza archivos que no son Excel o sin las columnas mínimas', async () => {
    const cookie = await sesionDe('TECNICO');
    const txt = await api()
      .post('/api/importacion/vista-previa')
      .set('Cookie', cookie)
      .attach('archivo', Buffer.from('hola'), 'datos.txt');
    expect(txt.status).toBe(400);
    const falso = await api()
      .post('/api/importacion/vista-previa')
      .set('Cookie', cookie)
      .attach('archivo', Buffer.from('no es excel'), 'datos.xlsx');
    expect(falso.status).toBe(400);
    expect(falso.body.error.mensaje).toMatch(/No se pudo leer el archivo/);
  });

  it('CP-52 [HU-08][HU-09] confirma: importa 436 activos con código nuevo, 23 para revisión y guarda el reporte', async () => {
    // El usuario acepta las sugerencias de los responsables aproximados.
    const decisiones = Object.fromEntries(
      analisis.responsables
        .filter((r) => r.tipo === 'APROXIMADO')
        .map((r) => [r.clave, r.propuestoId]),
    );
    const r = await api()
      .post('/api/importacion/confirmar')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ importacionId: analisis.id, decisiones });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      filasLeidas: 445,
      duplicadasDescartadas: 9,
      importadas: 436,
      marcadasRevision: 23,
    });
    expect(r.body.porSede.ITA).toBe(262);
    expect(r.body.porCategoria).toMatchObject({
      ESC: { cantidad: 118 },
      POR: { cantidad: 64 },
      TAB: { cantidad: 96 },
      TER: { cantidad: 58 },
      IMP: { cantidad: 42 },
      RED: { cantidad: 34 },
      SRV: { cantidad: 6 },
      RES: { cantidad: 18 },
    });

    const eventos = await prisma.eventoAuditoria.findMany({
      where: {
        accion: 'CREAR',
        entidad: 'Activo',
        valoresNuevos: { path: ['origen'], equals: `importación ${analisis.id}` },
      },
    });
    const ids = eventos.map((e) => e.entidadId!);
    expect(ids).toHaveLength(436);
    expect(await prisma.activo.count({ where: { id: { in: ids }, propiedad: 'ARRENDADO' } })).toBe(
      52,
    );
    expect(
      await prisma.activo.count({
        where: { id: { in: ids }, requiereRevision: true, serie: null },
      }),
    ).toBe(23);
    const evento = await prisma.eventoAuditoria.findFirstOrThrow({
      where: { accion: 'IMPORTAR', entidadId: analisis.id },
    });
    expect(evento.valoresNuevos).toMatchObject({ importadas: 436 });
  });

  it('CP-53 [HU-08] no se puede confirmar dos veces y una segunda carga detecta los activos ya existentes', async () => {
    const cookie = await sesionDe('TECNICO');
    const otra = await api()
      .post('/api/importacion/confirmar')
      .set('Cookie', cookie)
      .send({ importacionId: analisis.id });
    expect(otra.status).toBe(409);
    const r = await api()
      .post('/api/importacion/vista-previa')
      .set('Cookie', cookie)
      .attach('archivo', archivo, 'inventario_ti_2025.xlsx');
    // 436 − 23 con serie incompleta = 413 series que ya están registradas.
    expect(r.body.resumen.yaExistentes).toBe(413);
    expect(r.body.resumen.validas).toBe(23);
  });
});
