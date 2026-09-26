import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { hoyBogota, sumarDias } from '../src/modules/mantenimientos/mantenimientos.servicio.js';
import { api, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

const aFecha = (d: Date) => d.toISOString().slice(0, 10);

describe('HU-29 Alertas diarias y notificaciones', () => {
  it('CP-106 [HU-29] La revisión envía un correo resumen con mantenimientos, garantías, contratos y traslados, y notifica a los destinatarios', async () => {
    const hoy = hoyBogota();
    const admin = await sesionDe('ADMIN');
    // Garantía que vence en 10 días y preventivo vencido hace 5 días.
    const activo = await api()
      .post('/api/activos')
      .set('Cookie', admin)
      .send({
        categoriaId: ref.categoria('POR').id,
        sedeId: ref.sede('RIO').id,
        marca: 'Lenovo',
        modelo: 'ThinkPad E14',
        serie: unico('AL'),
        fechaCompra: aFecha(sumarDias(hoy, -700)),
        fechaFinGarantia: aFecha(sumarDias(hoy, 10)),
      });
    await prisma.mantenimiento.updateMany({
      where: { activoId: activo.body.id, estado: 'PROGRAMADO' },
      data: { fechaProgramada: sumarDias(hoy, -5) },
    });
    // Contrato que vence en 20 días.
    const proveedor = await prisma.proveedor.findFirstOrThrow();
    const numero = unico('CA-');
    await prisma.contratoArrendamiento.create({
      data: {
        numero,
        proveedorId: proveedor.id,
        fechaInicio: sumarDias(hoy, -300),
        fechaFin: sumarDias(hoy, 20),
        canonMensual: 1000000,
        condicionesDevolucion: 'Equipos completos.',
      },
    });

    const r = await api().post('/api/alertas/ejecutar').set('Cookie', admin);
    expect(r.status).toBe(200);
    const { alertas, correo } = r.body;
    expect(alertas.mantenimientosVencidos.map((i: { titulo: string }) => i.titulo)).toContain(
      activo.body.codigo,
    );
    expect(alertas.garantias.map((i: { titulo: string }) => i.titulo)).toContain(
      activo.body.codigo,
    );
    expect(alertas.contratos.map((i: { titulo: string }) => i.titulo)).toContain(numero);
    expect(correo.destinatarios).toEqual([
      'coordinador.ti@altovalle.co',
      'tecnico1@altovalle.co',
      'tecnico2@altovalle.co',
    ]);
    // Sin servidor SMTP en las pruebas, el correo queda guardado como .eml.
    expect(correo.enviado).toBe(false);
    const eml = await readFile(path.join(process.env.RUTA_STORAGE!, correo.archivo), 'utf8');
    expect(eml).toMatch(/^Subject: /m); // el asunto va codificado en UTF-8 (lleva «·»)
    expect(eml).toContain('Content-Type: text/html');
    expect(eml.replace(/=\r?\n/g, '')).toContain(numero); // sin los cortes de quoted-printable
    expect(r.body.notificaciones).toBe(3);

    const notif = await api()
      .get('/api/notificaciones')
      .set('Cookie', await sesionDe('COORDINADOR'));
    expect(notif.body.noLeidas).toBeGreaterThanOrEqual(1);
    expect(notif.body.datos[0]).toMatchObject({ tipo: 'ALERTAS_DIARIAS', leida: false });
    expect(notif.body.datos[0].mensaje).toMatch(/Alertas del día/);

    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'RevisionAlertas' },
      orderBy: { fecha: 'desc' },
    });
    expect(evento?.valoresNuevos).toMatchObject({ origen: 'manual' });
  });

  it('CP-107 [HU-29] Solo ADMIN ejecuta la revisión; cada usuario ve y marca solo sus notificaciones', async () => {
    for (const rol of ['COORDINADOR', 'TECNICO', 'CONSULTA'] as const) {
      const r = await api()
        .post('/api/alertas/ejecutar')
        .set('Cookie', await sesionDe(rol));
      expect(r.status).toBe(403);
    }
    const coordinador = await sesionDe('COORDINADOR');
    const tecnico = await sesionDe('TECNICO');
    const propias = await api().get('/api/notificaciones').set('Cookie', coordinador);
    const id = propias.body.datos[0].id;

    const ajena = await api().post(`/api/notificaciones/${id}/leida`).set('Cookie', tecnico);
    expect(ajena.status).toBe(404);

    const leida = await api().post(`/api/notificaciones/${id}/leida`).set('Cookie', coordinador);
    expect(leida.body.leida).toBe(true);
    await api().post('/api/notificaciones/leidas').set('Cookie', coordinador);
    const despues = await api().get('/api/notificaciones').set('Cookie', coordinador);
    expect(despues.body.noLeidas).toBe(0);
  });
});
