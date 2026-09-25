import { describe, expect, it } from 'vitest';
import { generarColaboradores } from '../prisma/datos/colaboradores.js';
import {
  api,
  crearColaborador,
  documentoUnico,
  prisma,
  referencias,
  sesionDe,
  unico,
} from './utilidades.js';

function letras3() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return Array.from({ length: 3 }, () => abc[Math.floor(Math.random() * 26)]).join('');
}

async function codigoLibre(tabla: 'sede' | 'categoria') {
  for (;;) {
    const c = letras3();
    const existe =
      tabla === 'sede'
        ? await prisma.sede.findUnique({ where: { codigo: c } })
        : await prisma.categoria.findUnique({ where: { prefijo: c } });
    if (!existe) return c;
  }
}

describe('HU-03 Sedes y áreas', () => {
  it('CP-18 [HU-03] la semilla carga las 4 sedes y sus 11 áreas', async () => {
    const r = await api()
      .get('/api/sedes')
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(r.body.map((s: { codigo: string }) => s.codigo)).toEqual(
      expect.arrayContaining(['BEL', 'ENV', 'ITA', 'RIO']),
    );
    const itagui = r.body.find((s: { codigo: string }) => s.codigo === 'ITA');
    expect(itagui.direccion).toBe('Carrera 50 n.º 36-24, Itagüí');
    const areas = await api()
      .get(`/api/areas?sedeId=${itagui.id}`)
      .set('Cookie', await sesionDe('CONSULTA'));
    // Se verifican por nombre: otras pruebas pueden haber creado áreas adicionales antes.
    expect(areas.body.map((a: { nombre: string }) => a.nombre)).toEqual(
      expect.arrayContaining([
        'Gerencia',
        'Administrativa y Financiera',
        'Comercial',
        'Bodega',
        'TI',
        'Talento Humano',
        'Compras',
      ]),
    );
    const todas = await prisma.area.count({
      where: {
        nombre: { in: ['Bodega', 'Despachos', 'Sala comercial'] },
        sede: { codigo: { in: ['RIO', 'BEL', 'ENV'] } },
      },
    });
    expect(todas).toBe(4); // 11 áreas en total: 7 en Itagüí + Bodega y Despachos (RIO) + Sala comercial (BEL y ENV)
  });

  it('CP-19 [HU-03] ADMIN crea y edita una sede; valida código de 3 letras y código único', async () => {
    const cookie = await sesionDe('ADMIN');
    const codigo = await codigoLibre('sede');
    const creada = await api().post('/api/sedes').set('Cookie', cookie).send({
      codigo: codigo.toLowerCase(),
      nombre: 'Sede prueba',
      direccion: 'Calle 1 # 2-3',
      ciudad: 'Medellín',
    });
    expect(creada.status).toBe(201);
    expect(creada.body.codigo).toBe(codigo);
    expect(creada.body.activa).toBe(true);

    const repetida = await api()
      .post('/api/sedes')
      .set('Cookie', cookie)
      .send({ codigo, nombre: 'Otra', direccion: 'Calle 9', ciudad: 'Medellín' });
    expect(repetida.status).toBe(409);
    const invalida = await api()
      .post('/api/sedes')
      .set('Cookie', cookie)
      .send({ codigo: 'AB1', nombre: 'Otra', direccion: 'Calle 9', ciudad: 'Medellín' });
    expect(invalida.status).toBe(400);
    expect(invalida.body.error.detalles[0].campo).toBe('codigo');

    // Desactivar sin activos: permitido. Editar otro campo no la reactiva.
    const off = await api()
      .patch(`/api/sedes/${creada.body.id}`)
      .set('Cookie', cookie)
      .send({ activa: false });
    expect(off.body.activa).toBe(false);
    const renombrada = await api()
      .patch(`/api/sedes/${creada.body.id}`)
      .set('Cookie', cookie)
      .send({ nombre: 'Sede prueba 2' });
    expect(renombrada.body).toMatchObject({ nombre: 'Sede prueba 2', activa: false });
    const listado = await api().get('/api/sedes').set('Cookie', cookie);
    expect(listado.body.find((s: { id: string }) => s.id === creada.body.id)).toBeUndefined();
  });

  it('CP-20 [HU-03] no permite desactivar una sede con activos vigentes', async () => {
    const { sede, categoria } = await referencias();
    const cookie = await sesionDe('ADMIN');
    await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send({
        categoriaId: categoria('RES').id,
        sedeId: sede('BEL').id,
        marca: 'APC',
        modelo: 'UPS prueba',
      });
    const r = await api()
      .patch(`/api/sedes/${sede('BEL').id}`)
      .set('Cookie', cookie)
      .send({ activa: false });
    expect(r.status).toBe(409);
    expect(r.body.error.mensaje).toMatch(/activo\(s\) vigente/);
  });

  it('CP-21 [HU-03] el nombre de un área es único dentro de la sede, pero se puede repetir en otra sede', async () => {
    const { sede } = await referencias();
    const cookie = await sesionDe('ADMIN');
    const nombre = unico('Área ');
    expect(
      (
        await api()
          .post('/api/areas')
          .set('Cookie', cookie)
          .send({ nombre, sedeId: sede('RIO').id })
      ).status,
    ).toBe(201);
    expect(
      (
        await api()
          .post('/api/areas')
          .set('Cookie', cookie)
          .send({ nombre, sedeId: sede('RIO').id })
      ).status,
    ).toBe(409);
    expect(
      (
        await api()
          .post('/api/areas')
          .set('Cookie', cookie)
          .send({ nombre, sedeId: sede('ENV').id })
      ).status,
    ).toBe(201);
  });
});

describe('HU-04 Colaboradores', () => {
  it('CP-22 [HU-04] la semilla carga 280 colaboradores, 96 de ellos asesores de preventa', async () => {
    const semilla = generarColaboradores();
    expect(semilla).toHaveLength(280);
    expect(
      await prisma.colaborador.count({
        where: { documento: { in: semilla.map((c) => c.documento) } },
      }),
    ).toBe(280);
    expect(semilla.filter((c) => c.cargo === 'Asesor de preventa')).toHaveLength(96);
    expect(
      await prisma.colaborador.count({
        where: { cargo: 'Asesor de preventa', documento: { in: semilla.map((c) => c.documento) } },
      }),
    ).toBe(96);
    // Área de TI: 1 coordinador y 2 técnicos (§1).
    expect(semilla.filter((c) => c.area === 'TI').map((c) => c.cargo)).toEqual([
      'Coordinador de TI',
      'Técnico de soporte',
      'Técnico de soporte',
    ]);
  });

  it('CP-23 [HU-04] un técnico registra un colaborador; el documento es único y numérico', async () => {
    const { area } = await referencias();
    const cookie = await sesionDe('TECNICO');
    const documento = documentoUnico();
    const datos = {
      documento,
      nombres: 'Mariana',
      apellidos: 'Úsuga Ríos',
      cargo: 'Asesor de preventa',
      areaId: area('ENV', 'Sala comercial').id,
      correo: 'MARIANA.USUGA@altovalle.co',
    };
    const creado = await api().post('/api/colaboradores').set('Cookie', cookie).send(datos);
    expect(creado.status).toBe(201);
    expect(creado.body).toMatchObject({
      documento,
      correo: 'mariana.usuga@altovalle.co',
      activo: true,
    });

    const repetido = await api().post('/api/colaboradores').set('Cookie', cookie).send(datos);
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.mensaje).toMatch(/documento/);

    const invalido = await api()
      .post('/api/colaboradores')
      .set('Cookie', cookie)
      .send({ ...datos, documento: '1.037.654' });
    expect(invalido.status).toBe(400);
  });

  it('CP-24 [HU-04] busca colaboradores por nombre (sin importar tildes de mayúsculas) y por documento', async () => {
    const { area } = await referencias();
    const c = await crearColaborador(area('ITA', 'Bodega').id, {
      nombres: 'Wilmar',
      apellidos: 'Zapata Quintero',
    });
    const cookie = await sesionDe('CONSULTA');
    const porNombre = await api()
      .get('/api/colaboradores')
      .query({ q: 'wilmar zapata' })
      .set('Cookie', cookie);
    expect(porNombre.body.datos.map((x: { id: string }) => x.id)).toContain(c.id);
    const porDocumento = await api()
      .get('/api/colaboradores')
      .query({ q: c.documento })
      .set('Cookie', cookie);
    expect(porDocumento.body.total).toBe(1);
  });

  it('CP-25 [HU-04] no permite desactivar a un colaborador con activos a cargo; sin activos sí', async () => {
    const { area, sede, categoria } = await referencias();
    const cookie = await sesionDe('TECNICO');
    const conActivo = await crearColaborador(area('ITA', 'Comercial').id);
    await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send({
        categoriaId: categoria('TAB').id,
        sedeId: sede('ITA').id,
        areaId: area('ITA', 'Comercial').id,
        responsableId: conActivo.id,
        marca: 'Samsung',
        modelo: 'Tab A8',
      });
    const r = await api()
      .patch(`/api/colaboradores/${conActivo.id}`)
      .set('Cookie', cookie)
      .send({ activo: false });
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('TIENE_ACTIVOS');

    const sinActivo = await crearColaborador(area('ITA', 'Comercial').id);
    const ok = await api()
      .patch(`/api/colaboradores/${sinActivo.id}`)
      .set('Cookie', cookie)
      .send({ activo: false });
    expect(ok.status).toBe(200);
    expect(ok.body.activo).toBe(false);
  });
});

describe('HU-05 Categorías', () => {
  it('CP-26 [HU-05] la semilla carga las 8 categorías con sus prefijos y frecuencias', async () => {
    const r = await api()
      .get('/api/categorias')
      .set('Cookie', await sesionDe('TECNICO'));
    const mapa = Object.fromEntries(
      r.body.map((c: { prefijo: string; frecuenciaMantenimientoDias: number }) => [
        c.prefijo,
        c.frecuenciaMantenimientoDias,
      ]),
    );
    expect(mapa).toMatchObject({
      ESC: 180,
      POR: 180,
      TAB: 120,
      TER: 120,
      IMP: 90,
      RED: 365,
      SRV: 90,
      RES: 365,
    });
  });

  it('CP-27 [HU-05] ADMIN crea una categoría; el prefijo es de 3 letras y único', async () => {
    const cookie = await sesionDe('ADMIN');
    const prefijo = await codigoLibre('categoria');
    const creada = await api()
      .post('/api/categorias')
      .set('Cookie', cookie)
      .send({ nombre: unico('Categoría '), prefijo, frecuenciaMantenimientoDias: 60 });
    expect(creada.status).toBe(201);
    expect(creada.body.ultimoConsecutivo).toBe(0);
    expect(
      (
        await api()
          .post('/api/categorias')
          .set('Cookie', cookie)
          .send({ nombre: unico('Otra '), prefijo })
      ).status,
    ).toBe(409);
    expect(
      (
        await api()
          .post('/api/categorias')
          .set('Cookie', cookie)
          .send({ nombre: unico('Otra '), prefijo: 'AB' })
      ).status,
    ).toBe(400);
    expect(
      (
        await api()
          .post('/api/categorias')
          .set('Cookie', cookie)
          .send({
            nombre: unico('Otra '),
            prefijo: await codigoLibre('categoria'),
            frecuenciaMantenimientoDias: 0,
          })
      ).status,
    ).toBe(400);
  });

  it('CP-28 [HU-05] no permite cambiar el prefijo de una categoría que ya tiene activos, pero sí su frecuencia', async () => {
    const { categoria } = await referencias();
    const cookie = await sesionDe('ADMIN');
    const imp = categoria('IMP');
    await prisma.activo.count({ where: { categoriaId: imp.id } }).then(async (n) => {
      if (!n) {
        const { sede } = await referencias();
        await api()
          .post('/api/activos')
          .set('Cookie', cookie)
          .send({ categoriaId: imp.id, sedeId: sede('ITA').id, marca: 'Epson', modelo: 'L6270' });
      }
    });
    const r = await api()
      .patch(`/api/categorias/${imp.id}`)
      .set('Cookie', cookie)
      .send({ prefijo: 'IMX' });
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('PREFIJO_EN_USO');
    const f = await api()
      .patch(`/api/categorias/${imp.id}`)
      .set('Cookie', cookie)
      .send({ frecuenciaMantenimientoDias: 60 });
    expect(f.body.frecuenciaMantenimientoDias).toBe(60);
    await api()
      .patch(`/api/categorias/${imp.id}`)
      .set('Cookie', cookie)
      .send({ frecuenciaMantenimientoDias: 90 });
  });
});
