import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, crearColaborador, referencias, sesionDe, unico } from './utilidades.js';

let activo: { id: string; codigo: string };

beforeAll(async () => {
  const { categoria, sede, area } = await referencias();
  const responsable = await crearColaborador(area('ITA', 'Comercial').id, {
    nombres: 'Lina',
    apellidos: unico('Mora'),
  });
  const cookie = await sesionDe('TECNICO');
  const r = await api()
    .post('/api/activos')
    .set('Cookie', cookie)
    .send({
      categoriaId: categoria('TAB').id,
      sedeId: sede('ITA').id,
      areaId: area('ITA', 'Comercial').id,
      responsableId: responsable.id,
      marca: 'Samsung',
      modelo: 'Galaxy Tab A8',
      serie: unico('R9'),
      fechaCompra: '2025-01-10',
      fechaFinGarantia: '2099-01-10',
    });
  activo = r.body;
  await api()
    .patch(`/api/activos/${activo.id}`)
    .set('Cookie', cookie)
    .send({ observaciones: 'Funda nueva' });
});

describe('HU-13 / HU-14 Consulta por código y hoja de vida', () => {
  it('CP-69 [HU-13] encuentra el activo por código digitado (sin importar mayúsculas) o por la URL de la etiqueta', async () => {
    const cookie = await sesionDe('CONSULTA');
    expect(
      (await api().get(`/api/activos/codigo/${activo.codigo.toLowerCase()}`).set('Cookie', cookie))
        .body.id,
    ).toBe(activo.id);
    const noExiste = await api().get('/api/activos/codigo/ALT-TAB-9999').set('Cookie', cookie);
    expect(noExiste.status).toBe(404);
    expect(noExiste.body.error.mensaje).toBe('No existe ningún activo con el código ALT-TAB-9999.');
    expect((await api().get('/api/activos/codigo/TAB-12').set('Cookie', cookie)).status).toBe(400);
  });

  it('CP-70 [HU-14] la hoja de vida reúne datos, responsable, garantía y línea de tiempo en una sola respuesta', async () => {
    const r = await api()
      .get(`/api/activos/${activo.codigo}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(r.status).toBe(200);
    expect(r.body.activo).toMatchObject({
      codigo: activo.codigo,
      estado: 'ASIGNADO',
      observaciones: 'Funda nueva',
    });
    expect(r.body.activo.responsable).toMatchObject({ nombres: 'Lina' });
    expect(r.body.activo.responsable.area.nombre).toBe('Comercial');
    expect(r.body.garantia.vigente).toBe(true);
    expect(r.body.garantia.diasRestantes).toBeGreaterThan(1000);
    expect(r.body.eventos.map((e: { accion: string }) => e.accion)).toEqual([
      'ACTUALIZAR',
      'CREAR',
    ]);
    expect(r.body.eventos[0].usuario).not.toBe('Sistema');
    expect(r.body.verificaciones).toEqual([]);
    // Por id devuelve lo mismo.
    const porId = await api()
      .get(`/api/activos/${activo.id}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(porId.body.activo.id).toBe(activo.id);
  });

  it('CP-71 [HU-14] nunca muestra datos sin autenticación y valida la referencia', async () => {
    expect((await api().get(`/api/activos/${activo.codigo}/hoja-de-vida`)).status).toBe(401);
    const cookie = await sesionDe('TECNICO');
    expect(
      (await api().get('/api/activos/cualquier-cosa/hoja-de-vida').set('Cookie', cookie)).status,
    ).toBe(400);
    expect(
      (await api().get('/api/activos/ALT-ZZZ-0001/hoja-de-vida').set('Cookie', cookie)).status,
    ).toBe(404);
  });

  it('CP-72 [HU-14][RNF-03] el servidor responde la hoja de vida en menos de 1 s (promedio de 20 consultas)', async () => {
    const cookie = await sesionDe('TECNICO');
    const tiempos: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      await api()
        .get(`/api/activos/${activo.codigo}/hoja-de-vida`)
        .set('Cookie', cookie)
        .expect(200);
      tiempos.push(performance.now() - t);
    }
    const promedio = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
    // La medición queda en un archivo para registrarla en docs/registro-desarrollo.md.
    const carpeta = path.join(os.tmpdir(), 'sigat-mediciones');
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(
      path.join(carpeta, 'rnf03-servidor.json'),
      JSON.stringify(
        {
          fecha: new Date().toISOString(),
          consultas: tiempos.length,
          promedioMs: Math.round(promedio),
          maximoMs: Math.round(Math.max(...tiempos)),
          minimoMs: Math.round(Math.min(...tiempos)),
        },
        null,
        2,
      ),
    );
    expect(promedio).toBeLessThan(1000);
  });
});
