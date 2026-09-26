import QRCode from 'qrcode';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, crearColaborador, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

async function nuevoActivo() {
  const r = await api()
    .post('/api/activos')
    .set('Cookie', await sesionDe('ADMIN'))
    .send({
      categoriaId: ref.categoria('TAB').id,
      sedeId: ref.sede('BEL').id,
      marca: 'Samsung',
      modelo: 'Tab A8',
      serie: unico('R9'),
    });
  return r.body as { id: string; codigo: string };
}

async function asignar(activoId: string) {
  const cookie = await sesionDe('TECNICO');
  const c = await crearColaborador(ref.area('BEL', 'Sala comercial').id);
  const m = await api()
    .post('/api/movimientos/asignacion')
    .set('Cookie', cookie)
    .send({ activoId, colaboradorId: c.id });
  const png = await QRCode.toBuffer(unico('f'), { width: 300 });
  await api()
    .post(`/api/actas/${m.body.id}/firmar`)
    .set('Cookie', cookie)
    .send({
      estadoEquipo: 'Bueno',
      accesorios: 'Cargador',
      nombreFirmante: 'Asesor de prueba',
      documentoFirmante: '1234567',
      firma: `data:image/png;base64,${png.toString('base64')}`,
    });
  return c;
}

const solicitar = async (
  activoId: string,
  motivo: string,
  rol: 'TECNICO' | 'COORDINADOR' = 'TECNICO',
) =>
  api()
    .post('/api/bajas')
    .set('Cookie', await sesionDe(rol))
    .send({
      activoId,
      motivo,
      justificacion: 'Pantalla rota sin reparación posible según el proveedor.',
    });

describe('HU-25 Bajas de activos', () => {
  it('CP-97 [HU-25] el técnico solicita la baja; no puede aprobarla; el coordinador la aprueba y el activo queda dado de baja', async () => {
    const activo = await nuevoActivo();
    const s = await solicitar(activo.id, 'DANO_IRREPARABLE');
    expect(s.status).toBe(201);
    expect(s.body.estado).toBe('PENDIENTE');
    expect((await solicitar(activo.id, 'OBSOLESCENCIA')).body.error.codigo).toBe('BAJA_PENDIENTE');

    expect(
      (
        await api()
          .post(`/api/bajas/${s.body.id}/aprobar`)
          .set('Cookie', await sesionDe('TECNICO'))
          .send({})
      ).status,
    ).toBe(403);
    const ok = await api()
      .post(`/api/bajas/${s.body.id}/aprobar`)
      .set('Cookie', await sesionDe('COORDINADOR'))
      .send({ comentario: 'Verificado por TI' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({
      estado: 'APROBADA',
      comentarioResolucion: 'Verificado por TI',
    });
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).estado).toBe(
      'DADO_DE_BAJA',
    );
    // Ya resuelta y el activo retirado.
    expect(
      (
        await api()
          .post(`/api/bajas/${s.body.id}/rechazar`)
          .set('Cookie', await sesionDe('COORDINADOR'))
          .send({ comentario: 'tarde' })
      ).status,
    ).toBe(409);
    expect((await solicitar(activo.id, 'OBSOLESCENCIA')).status).toBe(409);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidadId: activo.id, accion: 'ELIMINAR_LOGICO' },
    });
    expect(evento?.valoresNuevos).toMatchObject({ estado: 'DADO_DE_BAJA' });
  });

  it('CP-98 [HU-25] un activo asignado exige devolución antes de aprobar la baja, salvo pérdida o hurto', async () => {
    const coord = await sesionDe('COORDINADOR');
    const obsoleto = await nuevoActivo();
    await asignar(obsoleto.id);
    const s1 = await solicitar(obsoleto.id, 'OBSOLESCENCIA');
    const r1 = await api().post(`/api/bajas/${s1.body.id}/aprobar`).set('Cookie', coord).send({});
    expect(r1.status).toBe(409);
    expect(r1.body.error.codigo).toBe('REQUIERE_DEVOLUCION');

    const hurtado = await nuevoActivo();
    const persona = await asignar(hurtado.id);
    const s2 = await solicitar(hurtado.id, 'HURTO', 'COORDINADOR');
    const r2 = await api()
      .post(`/api/bajas/${s2.body.id}/aprobar`)
      .set('Cookie', coord)
      .send({ comentario: 'Denuncia 2026-118' });
    expect(r2.status).toBe(200);
    expect(await prisma.activo.findUniqueOrThrow({ where: { id: hurtado.id } })).toMatchObject({
      estado: 'DADO_DE_BAJA',
      responsableId: null,
    });
    const historial = await api()
      .get('/api/movimientos')
      .query({ activoId: hurtado.id })
      .set('Cookie', coord);
    const devolucion = historial.body.datos[0];
    expect(devolucion).toMatchObject({ tipo: 'DEVOLUCION', estadoFirma: 'SIN_ACTA' });
    expect(devolucion.colaboradorOrigen.id).toBe(persona.id);
    expect(devolucion.observaciones).toMatch(
      /Desvinculación automática por baja aprobada \(hurto\)/,
    );
  });

  it('CP-99 [HU-25] el rechazo exige comentario, el activo sigue igual y la devolución al proveedor no es una baja', async () => {
    const activo = await nuevoActivo();
    const s = await solicitar(activo.id, 'OBSOLESCENCIA');
    const coord = await sesionDe('COORDINADOR');
    expect(
      (await api().post(`/api/bajas/${s.body.id}/rechazar`).set('Cookie', coord).send({})).status,
    ).toBe(400);
    const r = await api()
      .post(`/api/bajas/${s.body.id}/rechazar`)
      .set('Cookie', coord)
      .send({ comentario: 'Aún sirve para capacitación' });
    expect(r.body.estado).toBe('RECHAZADA');
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).estado).toBe(
      'DISPONIBLE',
    );
    const proveedor = await solicitar(activo.id, 'DEVOLUCION_PROVEEDOR');
    expect(proveedor.status).toBe(400);
    const pendientes = await api()
      .get('/api/bajas')
      .query({ estado: 'PENDIENTE' })
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(pendientes.status).toBe(200);
    expect(pendientes.body.some((b: { id: string }) => b.id === s.body.id)).toBe(false);
    // CONSULTA no solicita bajas.
    expect(
      (
        await api()
          .post('/api/bajas')
          .set('Cookie', await sesionDe('CONSULTA'))
          .send({
            activoId: activo.id,
            motivo: 'OBSOLESCENCIA',
            justificacion: 'Equipo muy lento para el trabajo',
          })
      ).status,
    ).toBe(403);
  });
});
