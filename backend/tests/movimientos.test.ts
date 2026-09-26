import pg from 'pg';
import QRCode from 'qrcode';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, crearColaborador, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;
let firmaPng: string;

/** Una imagen PNG real que hace las veces de firma dibujada. */
async function firmaDePrueba() {
  const png = await QRCode.toBuffer(unico('firma'), { width: 300 });
  return `data:image/png;base64,${png.toString('base64')}`;
}

beforeAll(async () => {
  ref = await referencias();
  firmaPng = await firmaDePrueba();
});

async function nuevoActivo(sede = 'ITA') {
  const r = await api()
    .post('/api/activos')
    .set('Cookie', await sesionDe('ADMIN'))
    .send({
      categoriaId: ref.categoria('POR').id,
      sedeId: ref.sede(sede).id,
      marca: 'Lenovo',
      modelo: 'ThinkPad',
      serie: unico('PF'),
    });
  return r.body as { id: string; codigo: string };
}

const datosFirma = (extra: Record<string, unknown> = {}) => ({
  estadoEquipo: 'Bueno, sin rayones',
  accesorios: 'Cargador y maletín',
  nombreFirmante: 'Laura Gómez Ruiz',
  documentoFirmante: '1037654321',
  firma: firmaPng,
  ...extra,
});

async function firmar(movimientoId: string, extra: Record<string, unknown> = {}) {
  return api()
    .post(`/api/actas/${movimientoId}/firmar`)
    .set('Cookie', await sesionDe('TECNICO'))
    .send(datosFirma(extra));
}

describe('HU-18 / HU-19 / HU-20 Asignación con acta firmada', () => {
  it('CP-86 [HU-18][HU-19][HU-20] la asignación queda pendiente de firma; al firmar se crea el acta PDF y el activo queda asignado', async () => {
    const activo = await nuevoActivo();
    const colaborador = await crearColaborador(ref.area('ITA', 'Comercial').id, {
      nombres: 'Laura',
      apellidos: unico('Gómez'),
    });
    const cookie = await sesionDe('TECNICO');

    const m = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({
        activoId: activo.id,
        colaboradorId: colaborador.id,
        observaciones: 'Entrega para ruta norte',
      });
    expect(m.status).toBe(201);
    expect(m.body.tipo).toBe('ASIGNACION');
    // Pendiente de firma: el activo todavía no cambia.
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).estado).toBe(
      'DISPONIBLE',
    );
    const detalle = await api().get(`/api/movimientos/${m.body.id}`).set('Cookie', cookie);
    expect(detalle.body.estadoFirma).toBe('PENDIENTE');

    const acta = await firmar(m.body.id, { nombreFirmante: `Laura ${colaborador.apellidos}` });
    expect(acta.status).toBe(201);
    expect(acta.body.numero).toMatch(/^ACT-\d{4}-\d{5}$/);

    const despues = await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } });
    expect(despues).toMatchObject({
      estado: 'ASIGNADO',
      responsableId: colaborador.id,
      areaId: colaborador.areaId,
    });

    const pdf = await api()
      .get(`/api/actas/${acta.body.id}/pdf`)
      .set('Cookie', await sesionDe('CONSULTA'))
      .buffer(true)
      .parse((res, cb) => {
        const partes: Buffer[] = [];
        res.on('data', (c: Buffer) => partes.push(c));
        res.on('end', () => cb(null, Buffer.concat(partes)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    const eventos = await prisma.eventoAuditoria.findMany({
      where: { OR: [{ entidadId: acta.body.id }, { entidadId: activo.id, accion: 'ACTUALIZAR' }] },
    });
    expect(eventos.map((e) => e.entidad).sort()).toEqual(['Acta', 'Activo']);
  });

  it('CP-87 [HU-18] valida la transición: no asigna un activo ya asignado, en tránsito, ni a un colaborador de otra sede', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    const deRionegro = await crearColaborador(ref.area('RIO', 'Bodega').id);
    const otra = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: deRionegro.id });
    expect(otra.status).toBe(409);
    expect(otra.body.error.codigo).toBe('OTRA_SEDE');

    const c1 = await crearColaborador(ref.area('ITA', 'Compras').id);
    const m = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c1.id });
    await firmar(m.body.id);
    const c2 = await crearColaborador(ref.area('ITA', 'Compras').id);
    const doble = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c2.id });
    expect(doble.status).toBe(409);
    expect(doble.body.error.codigo).toBe('REQUIERE_DEVOLUCION');

    const inactivo = await crearColaborador(ref.area('ITA', 'Compras').id, { activo: false });
    const libre = await nuevoActivo();
    expect(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: libre.id, colaboradorId: inactivo.id })
      ).status,
    ).toBe(400);
  });

  it('CP-88 [HU-19] rechaza firmas vacías o que no son PNG, datos del firmante incompletos y una segunda firma', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    const c = await crearColaborador(ref.area('ITA', 'TI').id);
    const m = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c.id });

    const vacia = await firmar(m.body.id, {
      firma:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    });
    expect(vacia.status).toBe(400);
    expect(vacia.body.error.mensaje).toMatch(/firma está vacía/);
    expect((await firmar(m.body.id, { firma: 'data:image/jpeg;base64,/9j/4AAQ' })).status).toBe(
      400,
    );
    expect((await firmar(m.body.id, { documentoFirmante: '1.037.654' })).status).toBe(400);
    expect((await firmar(m.body.id, { estadoEquipo: '' })).status).toBe(400);

    expect((await firmar(m.body.id)).status).toBe(201);
    const segunda = await firmar(m.body.id);
    expect(segunda.status).toBe(409);
    expect(segunda.body.error.codigo).toBe('ACTA_FIRMADA');
  });

  it('CP-89 [HU-18] un movimiento abandonado sin firmar queda reemplazado por el siguiente y ya no se puede firmar', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    const c1 = await crearColaborador(ref.area('ITA', 'TI').id);
    const c2 = await crearColaborador(ref.area('ITA', 'TI').id);
    const primero = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c1.id });
    const segundo = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c2.id });
    const tarde = await firmar(primero.body.id);
    expect(tarde.status).toBe(409);
    expect(tarde.body.error.codigo).toBe('MOVIMIENTO_REEMPLAZADO');
    const historial = await api()
      .get('/api/movimientos')
      .query({ activoId: activo.id })
      .set('Cookie', cookie);
    expect(historial.body.datos.map((m: { estadoFirma: string }) => m.estadoFirma)).toEqual([
      'PENDIENTE',
      'REEMPLAZADO',
    ]);
    expect((await firmar(segundo.body.id)).status).toBe(201);
    expect(
      (await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).responsableId,
    ).toBe(c2.id);
  });

  it('CP-90 [HU-20] los números de acta son únicos aunque se firmen varias al mismo tiempo', async () => {
    const cookie = await sesionDe('TECNICO');
    const movimientos = [];
    for (let i = 0; i < 6; i++) {
      const a = await nuevoActivo();
      const c = await crearColaborador(ref.area('ITA', 'Bodega').id);
      movimientos.push(
        (
          await api()
            .post('/api/movimientos/asignacion')
            .set('Cookie', cookie)
            .send({ activoId: a.id, colaboradorId: c.id })
        ).body.id,
      );
    }
    const actas = await Promise.all(movimientos.map((id) => firmar(id)));
    expect(actas.every((r) => r.status === 201)).toBe(true);
    expect(new Set(actas.map((r) => r.body.numero)).size).toBe(6);
  });
});

describe('HU-21 Devolución', () => {
  it('CP-91 [HU-21] la devolución con acta firmada deja el activo disponible y sin responsable', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    const c = await crearColaborador(ref.area('ITA', 'Gerencia').id);
    await firmar(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, colaboradorId: c.id })
      ).body.id,
    );

    const disponible = await nuevoActivo();
    expect(
      (
        await api()
          .post('/api/movimientos/devolucion')
          .set('Cookie', cookie)
          .send({ activoId: disponible.id })
      ).status,
    ).toBe(409);

    const d = await api()
      .post('/api/movimientos/devolucion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, observaciones: 'Cambio de cargo' });
    expect(d.status).toBe(201);
    expect(d.body.colaboradorOrigen.id).toBe(c.id);
    expect((await firmar(d.body.id, { estadoEquipo: 'Regular: teclado desgastado' })).status).toBe(
      201,
    );
    expect(await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).toMatchObject({
      estado: 'DISPONIBLE',
      responsableId: null,
    });
  });
});

describe('HU-22 / HU-23 Traslados entre sedes', () => {
  it('CP-92 [HU-22][HU-23] salida → en tránsito; recepción con acta en la sede destino → disponible allí', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo('ITA');
    const salida = await api()
      .post('/api/movimientos/traslado')
      .set('Cookie', cookie)
      .send({
        activoId: activo.id,
        sedeDestinoId: ref.sede('RIO').id,
        observaciones: 'Refuerzo de bodega',
      });
    expect(salida.status).toBe(201);
    expect(salida.body.trasladoId).toBe(salida.body.id);
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).estado).toBe(
      'EN_TRANSITO',
    );

    // No se puede asignar ni trasladar mientras está en tránsito.
    const c = await crearColaborador(ref.area('ITA', 'TI').id);
    expect(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, colaboradorId: c.id })
      ).status,
    ).toBe(409);

    const pendientes = await api()
      .get('/api/movimientos/traslados-pendientes')
      .query({ sedeDestinoId: ref.sede('RIO').id })
      .set('Cookie', cookie);
    const fila = pendientes.body.find((t: { activoId: string }) => t.activoId === activo.id);
    expect(fila).toMatchObject({ recepcionPendienteId: null, diasEnTransito: 0 });

    const recepcion = await api()
      .post(`/api/movimientos/traslado/${salida.body.id}/recepcion`)
      .set('Cookie', cookie)
      .send({ observaciones: 'Llegó con la caja húmeda' });
    expect(recepcion.status).toBe(201);
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).estado).toBe(
      'EN_TRANSITO',
    );
    expect(
      (await firmar(recepcion.body.id, { nombreFirmante: 'Jefe de bodega Rionegro' })).status,
    ).toBe(201);

    expect(await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).toMatchObject({
      estado: 'DISPONIBLE',
      sedeId: ref.sede('RIO').id,
    });
    const segunda = await api()
      .post(`/api/movimientos/traslado/${salida.body.id}/recepcion`)
      .set('Cookie', cookie)
      .send({});
    expect(segunda.status).toBe(409);
    const pendientesDespues = await api()
      .get('/api/movimientos/traslados-pendientes')
      .set('Cookie', cookie);
    expect(pendientesDespues.body.some((t: { activoId: string }) => t.activoId === activo.id)).toBe(
      false,
    );
  });

  it('CP-93 [HU-22] un activo asignado exige devolución antes del traslado, y la sede destino debe ser otra', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    expect(
      (
        await api()
          .post('/api/movimientos/traslado')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, sedeDestinoId: ref.sede('ITA').id })
      ).status,
    ).toBe(400);
    const c = await crearColaborador(ref.area('ITA', 'TI').id);
    await firmar(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, colaboradorId: c.id })
      ).body.id,
    );
    const r = await api()
      .post('/api/movimientos/traslado')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, sedeDestinoId: ref.sede('BEL').id });
    expect(r.status).toBe(409);
    expect(r.body.error.codigo).toBe('REQUIERE_DEVOLUCION');
  });
});

describe('HU-24 Historial y reglas generales', () => {
  it('CP-94 [HU-24] el historial se consulta por activo y por colaborador, con el acta de cada movimiento', async () => {
    const cookie = await sesionDe('TECNICO');
    const activo = await nuevoActivo();
    const c = await crearColaborador(ref.area('ITA', 'Talento Humano').id);
    await firmar(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, colaboradorId: c.id })
      ).body.id,
    );
    await firmar(
      (
        await api()
          .post('/api/movimientos/devolucion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id })
      ).body.id,
    );

    const porColaborador = await api()
      .get('/api/movimientos')
      .query({ colaboradorId: c.id })
      .set('Cookie', await sesionDe('COORDINADOR'));
    expect(porColaborador.body.total).toBe(2);
    expect(porColaborador.body.datos.map((m: { tipo: string }) => m.tipo)).toEqual([
      'DEVOLUCION',
      'ASIGNACION',
    ]);
    expect(
      porColaborador.body.datos.every(
        (m: { acta: { numero: string } | null; estadoFirma: string }) =>
          m.acta?.numero && m.estadoFirma === 'FIRMADA',
      ),
    ).toBe(true);

    const hoja = await api()
      .get(`/api/activos/${activo.codigo}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(hoja.body.movimientos).toHaveLength(2);
    expect(hoja.body.movimientos[0].acta.numero).toMatch(/^ACT-/);
  });

  it('CP-95 [HU-18][HU-20] los movimientos y las actas no se pueden editar ni borrar (trigger en la base)', async () => {
    const m = await prisma.movimiento.findFirstOrThrow({
      where: { acta: { isNot: null } },
      include: { acta: true },
    });
    const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await cliente.connect();
    try {
      await expect(
        cliente.query(`UPDATE "Movimiento" SET observaciones = 'x' WHERE id = $1`, [m.id]),
      ).rejects.toThrow(/inmutable/);
      await expect(cliente.query(`DELETE FROM "Movimiento" WHERE id = $1`, [m.id])).rejects.toThrow(
        /inmutable/,
      );
      await expect(
        cliente.query(`UPDATE "Acta" SET "estadoEquipo" = 'x' WHERE id = $1`, [m.acta!.id]),
      ).rejects.toThrow(/inmutable/);
      await expect(cliente.query(`DELETE FROM "Acta" WHERE id = $1`, [m.acta!.id])).rejects.toThrow(
        /inmutable/,
      );
    } finally {
      await cliente.end();
    }
  });

  it('CP-96 [HU-18] CONSULTA no registra movimientos ni firma actas', async () => {
    const cookie = await sesionDe('CONSULTA');
    const activo = await nuevoActivo();
    const c = await crearColaborador(ref.area('ITA', 'TI').id);
    expect(
      (
        await api()
          .post('/api/movimientos/asignacion')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, colaboradorId: c.id })
      ).status,
    ).toBe(403);
    expect(
      (
        await api()
          .post('/api/movimientos/traslado')
          .set('Cookie', cookie)
          .send({ activoId: activo.id, sedeDestinoId: ref.sede('RIO').id })
      ).status,
    ).toBe(403);
    const m = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ activoId: activo.id, colaboradorId: c.id });
    expect(
      (await api().post(`/api/actas/${m.body.id}/firmar`).set('Cookie', cookie).send(datosFirma()))
        .status,
    ).toBe(403);
  });
});
