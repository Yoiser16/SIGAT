import QRCode from 'qrcode';
import { beforeAll, describe, expect, it } from 'vitest';
import { hoyBogota, sumarDias } from '../src/modules/mantenimientos/mantenimientos.servicio.js';
import { api, crearColaborador, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

const aFecha = (d: Date) => d.toISOString().slice(0, 10);

async function nuevoActivo(prefijo = 'IMP') {
  const r = await api()
    .post('/api/activos')
    .set('Cookie', await sesionDe('TECNICO'))
    .send({
      categoriaId: ref.categoria(prefijo).id,
      sedeId: ref.sede('ITA').id,
      marca: 'Epson',
      modelo: 'L3250',
      serie: unico('MT'),
    });
  expect(r.status).toBe(201);
  return r.body as { id: string; codigo: string; creadoEn: string };
}

const programado = (activoId: string) =>
  prisma.mantenimiento.findFirstOrThrow({
    where: { activoId, tipo: 'PREVENTIVO', estado: 'PROGRAMADO' },
  });

const ejecutar = async (id: string, datos: Record<string, unknown> = {}) =>
  api()
    .post(`/api/mantenimientos/${id}/ejecutar`)
    .set('Cookie', await sesionDe('TECNICO'))
    .send({
      fechaEjecucion: aFecha(hoyBogota()),
      diagnostico: 'Rodillos sucios, sin fallas eléctricas.',
      actividades: 'Limpieza de cabezales, rodillos y prueba de impresión.',
      costo: 45000,
      ...datos,
    });

describe('HU-26 a HU-28 Mantenimientos', () => {
  it('CP-101 [HU-26] Al registrar un activo se programa su primer preventivo según la frecuencia de la categoría', async () => {
    const activo = await nuevoActivo('IMP'); // IMP: cada 90 días
    const m = await programado(activo.id);
    expect(m.generadoAutomaticamente).toBe(true);
    expect(aFecha(m.fechaProgramada!)).toBe(aFecha(sumarDias(new Date(activo.creadoEn), 90)));
  });

  it('CP-102 [HU-27] Registrar la ejecución de un preventivo guarda diagnóstico, actividades, costo y técnico, y programa el siguiente', async () => {
    const activo = await nuevoActivo('IMP');
    const m = await programado(activo.id);
    const r = await ejecutar(m.id);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ estado: 'EJECUTADO', costo: '45000', aTiempo: true });
    expect(r.body.siguiente.fechaProgramada.slice(0, 10)).toBe(aFecha(sumarDias(hoyBogota(), 90)));
    const tecnico = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'tecnico1@altovalle.co' },
    });
    expect(r.body.tecnicoId).toBe(tecnico.id);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'Mantenimiento', entidadId: m.id, accion: 'ACTUALIZAR' },
    });
    expect(evento?.valoresNuevos).toMatchObject({ estado: 'EJECUTADO' });

    const hv = await api()
      .get(`/api/activos/${activo.id}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(hv.body.mantenimientos).toHaveLength(2);
    expect(hv.body.mantenimientos[0].estado).toBe('PROGRAMADO');
  });

  it('CP-103 [HU-27] Un correctivo con el equipo asignado lo pone EN_MANTENIMIENTO y al ejecutarlo vuelve a ASIGNADO', async () => {
    const activo = await nuevoActivo('ESC');
    const cookie = await sesionDe('TECNICO');
    const c = await crearColaborador(ref.area('ITA', 'Comercial').id);
    const mov = await api()
      .post('/api/movimientos/asignacion')
      .set('Cookie', cookie)
      .send({ activoId: activo.id, colaboradorId: c.id });
    const png = await QRCode.toBuffer(unico('f'), { width: 300 });
    await api()
      .post(`/api/actas/${mov.body.id}/firmar`)
      .set('Cookie', cookie)
      .send({
        estadoEquipo: 'Bueno',
        accesorios: 'Teclado y mouse',
        nombreFirmante: 'Colaborador de prueba',
        documentoFirmante: '1234567',
        firma: `data:image/png;base64,${png.toString('base64')}`,
      });

    const correctivo = await api().post('/api/mantenimientos').set('Cookie', cookie).send({
      activoId: activo.id,
      tipo: 'CORRECTIVO',
      diagnostico: 'No enciende',
      enviarAMantenimiento: true,
    });
    expect(correctivo.status).toBe(201);
    let a = await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } });
    expect(a.estado).toBe('EN_MANTENIMIENTO');

    const r = await ejecutar(correctivo.body.id, { diagnostico: 'Fuente de poder averiada' });
    expect(r.status).toBe(200);
    expect(r.body.aTiempo).toBeNull(); // «a tiempo» solo aplica a preventivos
    expect(r.body.siguiente).toBeNull();
    a = await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } });
    expect(a.estado).toBe('ASIGNADO');
    expect(a.responsableId).toBe(c.id);
  });

  it('CP-104 [HU-27] Validaciones: fecha futura, ejecución repetida, preventivo duplicado y permisos', async () => {
    const activo = await nuevoActivo('IMP');
    const m = await programado(activo.id);

    const futura = await ejecutar(m.id, { fechaEjecucion: aFecha(sumarDias(hoyBogota(), 2)) });
    expect(futura.status).toBe(400);
    const sinDatos = await ejecutar(m.id, { diagnostico: '', actividades: '' });
    expect(sinDatos.status).toBe(400);

    const consulta = await api()
      .post(`/api/mantenimientos/${m.id}/ejecutar`)
      .set('Cookie', await sesionDe('CONSULTA'))
      .send({});
    expect(consulta.status).toBe(403);

    const duplicado = await api()
      .post('/api/mantenimientos')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ activoId: activo.id, tipo: 'PREVENTIVO' });
    expect(duplicado.status).toBe(409);
    expect(duplicado.body.error.codigo).toBe('PREVENTIVO_PROGRAMADO');

    expect((await ejecutar(m.id)).status).toBe(200);
    const repetida = await ejecutar(m.id);
    expect(repetida.status).toBe(409);
    expect(repetida.body.error.mensaje).toMatch(/ya fue ejecutado/);
  });

  it('CP-105 [HU-28] Vistas de próximos, vencidos y ejecutados, con el cumplimiento «a tiempo» según la tolerancia', async () => {
    const cookie = await sesionDe('COORDINADOR');
    const [a1, a2, a3] = [
      await nuevoActivo('IMP'),
      await nuevoActivo('IMP'),
      await nuevoActivo('IMP'),
    ];
    const hoy = hoyBogota();
    // a1 se ejecuta hoy con 3 días de retraso (a tiempo); a2, con 4 (fuera de tiempo); a3 queda vencido.
    for (const [a, atraso] of [
      [a1, 3],
      [a2, 4],
      [a3, 10],
    ] as const) {
      const m = await programado(a.id);
      await prisma.mantenimiento.update({
        where: { id: m.id },
        data: { fechaProgramada: sumarDias(hoy, -atraso) },
      });
    }
    expect((await ejecutar((await programado(a1.id)).id)).body.aTiempo).toBe(true);
    expect((await ejecutar((await programado(a2.id)).id)).body.aTiempo).toBe(false);

    const vencidos = await api()
      .get('/api/mantenimientos?vista=vencidos&tamano=100')
      .set('Cookie', cookie);
    expect(vencidos.status).toBe(200);
    expect(vencidos.body.datos.map((m: { activoId: string }) => m.activoId)).toContain(a3.id);
    expect(vencidos.body.resumen.vencidos).toBeGreaterThanOrEqual(1);

    const proximos = await api()
      .get(`/api/mantenimientos?vista=proximos&q=${a1.codigo}`)
      .set('Cookie', cookie);
    expect(proximos.body.datos).toHaveLength(1); // el siguiente preventivo de a1

    const ejecutados = await api()
      .get('/api/mantenimientos?vista=ejecutados&tamano=100')
      .set('Cookie', await sesionDe('CONSULTA'));
    const porActivo = Object.fromEntries(
      ejecutados.body.datos.map((m: { activoId: string; aTiempo: boolean }) => [
        m.activoId,
        m.aTiempo,
      ]),
    );
    expect(porActivo[a1.id]).toBe(true);
    expect(porActivo[a2.id]).toBe(false);
    expect(ejecutados.body.resumen.toleranciaDias).toBe(3);
    expect(ejecutados.body.resumen.porcentajeATiempo).toBeGreaterThan(0);
  });
});
