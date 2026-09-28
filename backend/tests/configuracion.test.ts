import { afterAll, describe, expect, it } from 'vitest';
import { api, prisma, sesionDe } from './utilidades.js';

describe('HU-37 Bitácora y HU-39 Parámetros', () => {
  afterAll(async () => {
    // Otras pruebas dependen de los valores por defecto.
    await api()
      .put('/api/parametros')
      .set('Cookie', await sesionDe('ADMIN'))
      .send({
        valores: {
          TOLERANCIA_MANTENIMIENTO_DIAS: 3,
          DESTINATARIOS_ALERTAS:
            'coordinador.ti@altovalle.co, tecnico1@altovalle.co, tecnico2@altovalle.co',
        },
      });
  });

  it('CP-118 [HU-37] La bitácora se consulta con filtros por usuario, entidad, acción y fechas, solo para coordinador y administrador', async () => {
    const coordinador = await sesionDe('COORDINADOR');
    const admin = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'admin@altovalle.co' },
    });
    await sesionDe('ADMIN'); // garantiza al menos un inicio de sesión del administrador
    // Eventos propios: la prueba no depende de lo que hayan registrado otras.
    await prisma.eventoAuditoria.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({
        accion: 'CREAR',
        entidad: 'PruebaBitacora',
        entidadId: `evento-${i}`,
      })),
    });

    const todo = await api().get('/api/auditoria?tamano=5').set('Cookie', coordinador);
    expect(todo.status).toBe(200);
    expect(todo.body.datos).toHaveLength(5);
    const fechas = todo.body.datos.map((e: { fecha: string }) => e.fecha);
    expect([...fechas].sort().reverse()).toEqual(fechas); // más reciente primero

    const filtrado = await api()
      .get(`/api/auditoria?usuarioId=${admin.id}&accion=INICIAR_SESION&entidad=Usuario&tamano=100`)
      .set('Cookie', coordinador);
    expect(filtrado.body.total).toBeGreaterThanOrEqual(1);
    expect(
      filtrado.body.datos.every(
        (e: { accion: string; entidad: string; usuario: { correo: string } }) =>
          e.accion === 'INICIAR_SESION' &&
          e.entidad === 'Usuario' &&
          e.usuario.correo === 'admin@altovalle.co',
      ),
    ).toBe(true);

    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
    const deHoy = await api()
      .get(`/api/auditoria?desde=${hoy}&hasta=${hoy}&tamano=1`)
      .set('Cookie', coordinador);
    expect(deHoy.body.total).toBeGreaterThan(0);
    const antiguo = await api()
      .get('/api/auditoria?desde=2020-01-01&hasta=2020-12-31')
      .set('Cookie', coordinador);
    expect(antiguo.body.total).toBe(0);

    const opciones = await api()
      .get('/api/auditoria/opciones')
      .set('Cookie', await sesionDe('ADMIN'));
    expect(opciones.body.acciones).toContain('INICIAR_SESION');
    expect(opciones.body.entidades).toEqual(expect.arrayContaining(['PruebaBitacora', 'Usuario']));

    // Tabla 7: solo ADMIN y COORDINADOR consultan la bitácora; nadie la edita ni la borra.
    for (const rol of ['TECNICO', 'CONSULTA'] as const) {
      const cookie = await sesionDe(rol);
      expect((await api().get('/api/auditoria?tamano=1').set('Cookie', cookie)).status).toBe(403);
    }
    expect((await api().delete('/api/auditoria').set('Cookie', coordinador)).status).toBe(404);
    expect((await api().get('/api/auditoria')).status).toBe(401);
    expect(
      (
        await api()
          .get('/api/auditoria?desde=2026-02-01&hasta=2026-01-01')
          .set('Cookie', coordinador)
      ).status,
    ).toBe(400);
  });

  it('CP-119 [HU-39] El administrador configura los parámetros con validación; los cambios aplican y quedan en la bitácora', async () => {
    const admin = await sesionDe('ADMIN');
    const lista = await api().get('/api/parametros').set('Cookie', admin);
    expect(lista.status).toBe(200);
    const claves = lista.body.map((p: { clave: string }) => p.clave);
    expect(claves).toEqual(
      expect.arrayContaining([
        'URL_PUBLICA',
        'TOLERANCIA_MANTENIMIENTO_DIAS',
        'ALERTA_GARANTIA_DIAS',
        'DESTINATARIOS_ALERTAS',
      ]),
    );
    expect(
      (
        await api()
          .get('/api/parametros')
          .set('Cookie', await sesionDe('COORDINADOR'))
      ).status,
    ).toBe(403);

    // Valores no válidos: no se guarda ninguno y cada error señala su parámetro.
    const invalido = await api()
      .put('/api/parametros')
      .set('Cookie', admin)
      .send({
        valores: {
          TOLERANCIA_MANTENIMIENTO_DIAS: -2,
          DESTINATARIOS_ALERTAS: 'coordinador.ti@altovalle.co, no-es-correo',
          URL_PUBLICA: 'sigat sin protocolo',
          ALERTA_GARANTIA_DIAS: 45,
        },
      });
    expect(invalido.status).toBe(400);
    expect(invalido.body.error.detalles.map((d: { campo: string }) => d.campo).sort()).toEqual([
      'DESTINATARIOS_ALERTAS',
      'TOLERANCIA_MANTENIMIENTO_DIAS',
      'URL_PUBLICA',
    ]);
    const garantia = await prisma.parametro.findUnique({
      where: { clave: 'ALERTA_GARANTIA_DIAS' },
    });
    expect(garantia?.valor).toBe(30);

    const desconocido = await api()
      .put('/api/parametros')
      .set('Cookie', admin)
      .send({ valores: { OTRO: 1 } });
    expect(desconocido.status).toBe(400);

    const ok = await api()
      .put('/api/parametros')
      .set('Cookie', admin)
      .send({
        valores: {
          TOLERANCIA_MANTENIMIENTO_DIAS: '5',
          DESTINATARIOS_ALERTAS:
            'Coordinador.TI@altovalle.co;  tecnico1@altovalle.co coordinador.ti@altovalle.co',
        },
      });
    expect(ok.status).toBe(200);
    expect(ok.body.cambiados.sort()).toEqual([
      'DESTINATARIOS_ALERTAS',
      'TOLERANCIA_MANTENIMIENTO_DIAS',
    ]);
    const guardado = await prisma.parametro.findUnique({
      where: { clave: 'DESTINATARIOS_ALERTAS' },
    });
    expect(guardado?.valor).toBe('coordinador.ti@altovalle.co, tecnico1@altovalle.co');

    // El cambio se aplica: la pantalla de mantenimientos usa la nueva tolerancia.
    const mant = await api().get('/api/mantenimientos').set('Cookie', admin);
    expect(mant.body.resumen.toleranciaDias).toBe(5);

    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'Parametro', accion: 'ACTUALIZAR' },
      orderBy: { fecha: 'desc' },
    });
    expect(evento?.valoresAnteriores).toMatchObject({ TOLERANCIA_MANTENIMIENTO_DIAS: 3 });
    expect(evento?.valoresNuevos).toMatchObject({ TOLERANCIA_MANTENIMIENTO_DIAS: 5 });
  });
});
