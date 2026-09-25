import { beforeAll, describe, expect, it } from 'vitest';
import { formatearCodigo } from '../src/modules/activos/activos.servicio.js';
import { api, crearColaborador, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;
beforeAll(async () => {
  ref = await referencias();
});

function datosActivo(extra: Record<string, unknown> = {}) {
  return {
    categoriaId: ref.categoria('POR').id,
    sedeId: ref.sede('ITA').id,
    areaId: ref.area('ITA', 'Compras').id,
    marca: 'Lenovo',
    modelo: 'ThinkPad E14',
    serie: unico('PF'),
    especificaciones: {
      procesador: 'AMD Ryzen 5',
      ram: '16 GB',
      almacenamiento: 'SSD 512 GB',
      sistemaOperativo: 'Windows 11 Pro',
      imei: '',
    },
    valorCompra: 4200000,
    fechaCompra: '2024-03-15',
    fechaFinGarantia: '2027-03-15',
    propiedad: 'PROPIO',
    ...extra,
  };
}

describe('HU-06 Registro de activos', () => {
  it('CP-29 [HU-06][HU-10] registra un activo y genera el código ALT-{PREFIJO}-{0000} automáticamente', async () => {
    const antes = (await prisma.categoria.findUniqueOrThrow({ where: { prefijo: 'POR' } }))
      .ultimoConsecutivo;
    const r = await api()
      .post('/api/activos')
      .set('Cookie', await sesionDe('TECNICO'))
      .send(datosActivo());
    expect(r.status).toBe(201);
    expect(r.body.codigo).toBe(formatearCodigo('POR', antes + 1));
    expect(r.body.codigo).toMatch(/^ALT-POR-\d{4}$/);
    expect(r.body).toMatchObject({
      estado: 'DISPONIBLE',
      propiedad: 'PROPIO',
      requiereRevision: false,
      valorCompra: '4200000',
    });
    expect(r.body.fechaCompra).toMatch(/^2024-03-15/);
    // Los campos técnicos vacíos no se guardan.
    expect(r.body.especificaciones).toEqual({
      procesador: 'AMD Ryzen 5',
      ram: '16 GB',
      almacenamiento: 'SSD 512 GB',
      sistemaOperativo: 'Windows 11 Pro',
    });
  });

  it('CP-30 [HU-06] con responsable el activo queda ASIGNADO; sin responsable queda DISPONIBLE', async () => {
    const c = await crearColaborador(ref.area('ITA', 'Compras').id);
    const r = await api()
      .post('/api/activos')
      .set('Cookie', await sesionDe('COORDINADOR'))
      .send(datosActivo({ responsableId: c.id }));
    expect(r.body.estado).toBe('ASIGNADO');
    expect(r.body.responsable.id).toBe(c.id);
  });

  it('CP-31 [HU-06] la serie se normaliza y es única aunque se escriba distinto', async () => {
    const cookie = await sesionDe('TECNICO');
    const base = unico('SN');
    const a = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ serie: ` ${base.toLowerCase()} ` }));
    expect(a.body.serie).toBe(base);
    const b = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ serie: `${base.slice(0, 3)}-${base.slice(3)}` }));
    expect(b.status).toBe(409);
    expect(b.body.error.codigo).toBe('SERIE_DUPLICADA');
    expect(b.body.error.mensaje).toContain(a.body.codigo);
    // Sin serie se permite (varios activos pueden no tenerla).
    expect(
      (
        await api()
          .post('/api/activos')
          .set('Cookie', cookie)
          .send(datosActivo({ serie: '' }))
      ).status,
    ).toBe(201);
    expect(
      (
        await api()
          .post('/api/activos')
          .set('Cookie', cookie)
          .send(datosActivo({ serie: null }))
      ).status,
    ).toBe(201);
  });

  it('CP-32 [HU-06] valida campos obligatorios, área de la sede, responsable activo y fechas', async () => {
    const cookie = await sesionDe('TECNICO');
    const sinMarca = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ marca: '' }));
    expect(sinMarca.status).toBe(400);
    expect(sinMarca.body.error.detalles.map((d: { campo: string }) => d.campo)).toContain('marca');

    const areaAjena = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ areaId: ref.area('RIO', 'Bodega').id }));
    expect(areaAjena.status).toBe(400);
    expect(areaAjena.body.error.mensaje).toBe('El área seleccionada no pertenece a la sede.');

    const inactivo = await crearColaborador(ref.area('ITA', 'Compras').id, { activo: false });
    const r = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ responsableId: inactivo.id }));
    expect(r.status).toBe(400);

    const garantia = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ fechaFinGarantia: '2020-01-01' }));
    expect(garantia.status).toBe(400);
    const fecha = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ fechaCompra: '15/03/2024' }));
    expect(fecha.status).toBe(400);
    const valor = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send(datosActivo({ valorCompra: -5 }));
    expect(valor.status).toBe(400);
  });

  it('CP-33 [HU-06][HU-10] registros simultáneos nunca repiten el código (20 en paralelo)', async () => {
    const cookie = await sesionDe('TECNICO');
    const respuestas = await Promise.all(
      Array.from({ length: 20 }, () =>
        api()
          .post('/api/activos')
          .set('Cookie', cookie)
          .send(datosActivo({ categoriaId: ref.categoria('TER').id, serie: unico('C') })),
      ),
    );
    expect(respuestas.every((r) => r.status === 201)).toBe(true);
    const codigos = respuestas.map((r) => r.body.codigo as string);
    expect(new Set(codigos).size).toBe(20);
    const numeros = codigos.map((c) => Number(c.slice(-4))).sort((a, b) => a - b);
    expect(numeros[19] - numeros[0]).toBe(19); // consecutivos, sin huecos
  });
});

describe('HU-07 Consulta, filtros, búsqueda y edición', () => {
  let marca: string;
  let responsable: { id: string; nombres: string; apellidos: string; documento: string };
  let codigos: string[] = [];

  beforeAll(async () => {
    marca = unico('Marca');
    responsable = await crearColaborador(ref.area('ENV', 'Sala comercial').id, {
      nombres: 'Yolanda',
      apellidos: unico('Ospina'),
    });
    const cookie = await sesionDe('ADMIN');
    const crear = (extra: Record<string, unknown>) =>
      api()
        .post('/api/activos')
        .set('Cookie', cookie)
        .send(datosActivo({ marca, ...extra }));
    const r = await Promise.all([
      crear({
        categoriaId: ref.categoria('TAB').id,
        sedeId: ref.sede('ENV').id,
        areaId: ref.area('ENV', 'Sala comercial').id,
        responsableId: responsable.id,
        propiedad: 'ARRENDADO',
      }),
      crear({ categoriaId: ref.categoria('TAB').id, sedeId: ref.sede('ENV').id, areaId: null }),
      crear({
        categoriaId: ref.categoria('IMP').id,
        sedeId: ref.sede('BEL').id,
        areaId: null,
        requiereRevision: true,
      }),
    ]);
    codigos = r.map((x) => x.body.codigo);
  });

  it('CP-34 [HU-07] filtra por sede, categoría, estado, propiedad y "requiere revisión"', async () => {
    const cookie = await sesionDe('CONSULTA');
    const q = (params: Record<string, string>) =>
      api()
        .get('/api/activos')
        .query({ q: marca, ...params })
        .set('Cookie', cookie);
    expect((await q({})).body.total).toBe(3);
    expect((await q({ sedeId: ref.sede('ENV').id })).body.total).toBe(2);
    expect((await q({ categoriaId: ref.categoria('IMP').id })).body.total).toBe(1);
    expect((await q({ estado: 'ASIGNADO' })).body.total).toBe(1);
    expect((await q({ propiedad: 'ARRENDADO' })).body.total).toBe(1);
    expect((await q({ requiereRevision: 'true' })).body.datos[0].codigo).toBe(codigos[2]);
  });

  it('CP-35 [HU-07] busca por código, por serie escrita distinto y por nombre o documento del responsable', async () => {
    const cookie = await sesionDe('CONSULTA');
    const buscar = async (q: string) =>
      (await api().get('/api/activos').query({ q }).set('Cookie', cookie)).body.datos.map(
        (a: { codigo: string }) => a.codigo,
      );
    expect(await buscar(codigos[0].toLowerCase())).toEqual([codigos[0]]);
    const activo = await prisma.activo.findUniqueOrThrow({ where: { codigo: codigos[1] } });
    expect(
      await buscar(`${activo.serie!.slice(0, 4)}-${activo.serie!.slice(4)}`.toLowerCase()),
    ).toEqual([codigos[1]]);
    expect(await buscar(`yolanda ${responsable.apellidos}`)).toEqual([codigos[0]]);
    expect(await buscar(responsable.documento)).toEqual([codigos[0]]);
  });

  it('CP-36 [HU-07] pagina los resultados y excluye los retirados salvo que se pidan', async () => {
    const cookie = await sesionDe('CONSULTA');
    const p1 = await api()
      .get('/api/activos')
      .query({ q: marca, tamano: 2, pagina: 1 })
      .set('Cookie', cookie);
    const p2 = await api()
      .get('/api/activos')
      .query({ q: marca, tamano: 2, pagina: 2 })
      .set('Cookie', cookie);
    expect(p1.body).toMatchObject({ total: 3, pagina: 1, tamano: 2 });
    expect(p1.body.datos).toHaveLength(2);
    expect(p2.body.datos).toHaveLength(1);

    // Simula un activo dado de baja (el flujo de bajas llega en el Sprint 3).
    await prisma.activo.update({ where: { codigo: codigos[2] }, data: { estado: 'DADO_DE_BAJA' } });
    expect(
      (await api().get('/api/activos').query({ q: marca }).set('Cookie', cookie)).body.total,
    ).toBe(2);
    expect(
      (
        await api()
          .get('/api/activos')
          .query({ q: marca, incluirRetirados: 'true' })
          .set('Cookie', cookie)
      ).body.total,
    ).toBe(3);

    const editarRetirado = await api()
      .patch(
        `/api/activos/${(await prisma.activo.findUniqueOrThrow({ where: { codigo: codigos[2] } })).id}`,
      )
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ modelo: 'X' });
    expect(editarRetirado.status).toBe(409);
  });

  it('CP-37 [HU-07] edita los datos permitidos y rechaza código, categoría, sede, responsable y estado', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await prisma.activo.findUniqueOrThrow({ where: { codigo: codigos[1] } });
    const ok = await api()
      .patch(`/api/activos/${activo.id}`)
      .set('Cookie', cookie)
      .send({
        modelo: 'Galaxy Tab A9+',
        observaciones: 'Cambio de modelo',
        especificaciones: { imei: '350000000000001' },
      });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({
      modelo: 'Galaxy Tab A9+',
      codigo: codigos[1],
      propiedad: 'PROPIO',
      requiereRevision: false,
    });

    for (const campo of ['codigo', 'categoriaId', 'sedeId', 'responsableId', 'estado']) {
      const r = await api()
        .patch(`/api/activos/${activo.id}`)
        .set('Cookie', cookie)
        .send({ [campo]: campo === 'codigo' ? 'ALT-XXX-9999' : ref.sede('ITA').id });
      expect(r.status, campo).toBe(400);
      expect(r.body.error.codigo).toBe('CAMPO_NO_EDITABLE');
    }
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).codigo).toBe(
      codigos[1],
    );
  });

  it('CP-38 [HU-07] el rol CONSULTA puede ver pero no registrar ni editar activos', async () => {
    const cookie = await sesionDe('CONSULTA');
    const activo = await prisma.activo.findUniqueOrThrow({ where: { codigo: codigos[0] } });
    expect((await api().get(`/api/activos/${activo.id}`).set('Cookie', cookie)).status).toBe(200);
    expect(
      (await api().patch(`/api/activos/${activo.id}`).set('Cookie', cookie).send({ modelo: 'X' }))
        .status,
    ).toBe(403);
    expect(
      (await api().post('/api/activos').set('Cookie', cookie).send(datosActivo())).status,
    ).toBe(403);
  });
});
