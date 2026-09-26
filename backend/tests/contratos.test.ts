import QRCode from 'qrcode';
import { beforeAll, describe, expect, it } from 'vitest';
import { hoyBogota } from '../src/modules/mantenimientos/mantenimientos.servicio.js';
import { api, crearColaborador, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

const hoy = () => hoyBogota().toISOString().slice(0, 10);
const nit = () => `9${String(Date.now()).slice(-8)}-${Math.floor(Math.random() * 10)}`;

async function nuevoContrato() {
  const coordinador = await sesionDe('COORDINADOR');
  const p = await api().post('/api/proveedores').set('Cookie', coordinador).send({
    nit: nit(),
    razonSocial: 'Arrendamientos de Prueba S.A.S.',
    contacto: 'Marta Gómez',
    correo: 'Contacto@Prueba.example.co',
    telefono: '604 555 1234',
  });
  expect(p.status).toBe(201);
  const c = await api()
    .post('/api/contratos')
    .set('Cookie', coordinador)
    .send({
      numero: unico('ca-'),
      proveedorId: p.body.id,
      fechaInicio: '2026-01-01',
      fechaFin: '2027-12-31',
      canonMensual: 2500000,
      condicionesDevolucion: 'Equipos con cargador y sin daños.',
    });
  expect(c.status).toBe(201);
  return { proveedor: p.body, contrato: c.body };
}

async function nuevoArrendado() {
  const r = await api()
    .post('/api/activos')
    .set('Cookie', await sesionDe('TECNICO'))
    .send({
      categoriaId: ref.categoria('TAB').id,
      sedeId: ref.sede('ENV').id,
      marca: 'Samsung',
      modelo: 'Tab A9',
      serie: unico('AR'),
      propiedad: 'ARRENDADO',
    });
  return r.body as { id: string; codigo: string };
}

const registrar = async (
  tipo: 'recepciones' | 'devoluciones',
  contratoId: string,
  activoId: string,
) =>
  api()
    .post(`/api/contratos/${contratoId}/${tipo}`)
    .set('Cookie', await sesionDe('COORDINADOR'))
    .send({
      activoId,
      fecha: hoy(),
      estadoFisico: 'Nuevo, sin rayones',
      accesorios: 'Cargador y funda',
    });

describe('HU-30 a HU-32 Proveedores y contratos de arrendamiento', () => {
  it('CP-108 [HU-30] Crear, consultar y editar proveedores; NIT válido y único; solo coordinador o ADMIN', async () => {
    const { proveedor } = await nuevoContrato();
    expect(proveedor.correo).toBe('contacto@prueba.example.co');
    const coordinador = await sesionDe('COORDINADOR');

    const invalido = await api()
      .post('/api/proveedores')
      .set('Cookie', coordinador)
      .send({ ...proveedor, nit: '123' });
    expect(invalido.status).toBe(400);
    expect(JSON.stringify(invalido.body)).toMatch(/dígito de verificación/);

    const duplicado = await api()
      .post('/api/proveedores')
      .set('Cookie', coordinador)
      .send({
        nit: proveedor.nit,
        razonSocial: 'Otro',
        contacto: 'Otra persona',
        correo: 'o@o.co',
        telefono: '3001234567',
      });
    expect(duplicado.status).toBe(409);
    expect(duplicado.body.error.mensaje).toMatch(/NIT/);

    const tecnico = await api()
      .post('/api/proveedores')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({});
    expect(tecnico.status).toBe(403);

    const editado = await api()
      .patch(`/api/proveedores/${proveedor.id}`)
      .set('Cookie', coordinador)
      .send({ telefono: '604 555 9999' });
    expect(editado.body.telefono).toBe('604 555 9999');
    expect(editado.body.razonSocial).toBe(proveedor.razonSocial);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'Proveedor', entidadId: proveedor.id, accion: 'ACTUALIZAR' },
    });
    expect(evento?.valoresNuevos).toEqual({ telefono: '604 555 9999' });

    const lista = await api()
      .get('/api/proveedores')
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(lista.body.length).toBeGreaterThanOrEqual(3);
  });

  it('CP-109 [HU-31] Registrar un contrato y documentar la recepción de cada equipo (con foto), que queda asociado al contrato', async () => {
    const { contrato } = await nuevoContrato();
    expect(contrato.numero).toMatch(/^CA-/);
    const coordinador = await sesionDe('COORDINADOR');

    const fechas = await api()
      .patch(`/api/contratos/${contrato.id}`)
      .set('Cookie', coordinador)
      .send({ fechaFin: '2025-12-31' });
    expect(fechas.status).toBe(400);

    const activo = await nuevoArrendado();
    const foto = await QRCode.toBuffer('foto de recepción', { width: 200 });
    const r = await api()
      .post(`/api/contratos/${contrato.id}/recepciones`)
      .set('Cookie', coordinador)
      .field('activoId', activo.id)
      .field('fecha', hoy())
      .field('estadoFisico', 'Nuevo en caja sellada')
      .field('accesorios', 'Cargador, cable USB-C y funda')
      .attach('fotos', foto, { filename: 'recepcion.png', contentType: 'image/png' });
    expect(r.status).toBe(201);
    expect(r.body.fotos).toHaveLength(1);

    const a = await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } });
    expect(a.contratoId).toBe(contrato.id);

    const repetida = await registrar('recepciones', contrato.id, activo.id);
    expect(repetida.status).toBe(409);

    const propio = await api()
      .post('/api/activos')
      .set('Cookie', coordinador)
      .send({
        categoriaId: ref.categoria('TAB').id,
        sedeId: ref.sede('ENV').id,
        marca: 'X',
        modelo: 'Y',
      });
    const noArrendado = await registrar('recepciones', contrato.id, propio.body.id);
    expect(noArrendado.status).toBe(409);
    expect(noArrendado.body.error.codigo).toBe('NO_ARRENDADO');

    const detalle = await api()
      .get(`/api/contratos/${contrato.id}`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(detalle.body.resumen).toEqual({ equipos: 1, recibidos: 1, devueltos: 0 });
    expect(detalle.body.activos[0].recepcion.estadoFisico).toBe('Nuevo en caja sellada');

    const descarga = await api()
      .get(`/api/contratos/fotos/recepciones/${r.body.id}/0`)
      .set('Cookie', coordinador);
    expect(descarga.status).toBe(200);
    expect(descarga.headers['content-type']).toMatch(/image\/png/);
  });

  it('CP-110 [HU-32] Devolver al proveedor exige el equipo disponible y lo deja DEVUELTO_PROVEEDOR con su estado documentado', async () => {
    const { contrato } = await nuevoContrato();
    const activo = await nuevoArrendado();
    await registrar('recepciones', contrato.id, activo.id);

    // Asignado: primero se registra la devolución del colaborador.
    const cookie = await sesionDe('TECNICO');
    const c = await crearColaborador(ref.area('ENV', 'Sala comercial').id);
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
        accesorios: 'Cargador',
        nombreFirmante: 'Asesor',
        documentoFirmante: '1234567',
        firma: `data:image/png;base64,${png.toString('base64')}`,
      });
    const asignado = await registrar('devoluciones', contrato.id, activo.id);
    expect(asignado.status).toBe(409);
    expect(asignado.body.error.mensaje).toMatch(/devolución del colaborador/);

    // Otro activo disponible del mismo contrato.
    const otro = await nuevoArrendado();
    await registrar('recepciones', contrato.id, otro.id);
    const devuelto = await registrar('devoluciones', contrato.id, otro.id);
    expect(devuelto.status).toBe(201);
    const a = await prisma.activo.findUniqueOrThrow({ where: { id: otro.id } });
    expect(a.estado).toBe('DEVUELTO_PROVEEDOR');
    const pendientes = await prisma.mantenimiento.count({
      where: { activoId: otro.id, estado: 'PROGRAMADO' },
    });
    expect(pendientes).toBe(0);

    const hv = await api()
      .get(`/api/activos/${otro.id}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(hv.body.devoluciones[0].accesorios).toBe('Cargador y funda');
    expect(hv.body.recepciones).toHaveLength(1);

    const otraVez = await registrar('devoluciones', contrato.id, otro.id);
    expect(otraVez.status).toBe(409);

    const listado = await api()
      .get('/api/contratos')
      .set('Cookie', await sesionDe('CONSULTA'));
    const fila = listado.body.find((x: { id: string }) => x.id === contrato.id);
    expect(fila._count).toMatchObject({ activos: 2, recepciones: 2, devoluciones: 1 });
    expect(typeof fila.diasParaVencer).toBe('number');
  });
});
