import { describe, expect, it } from 'vitest';
import {
  api,
  crearColaborador,
  crearUsuario,
  iniciarSesion,
  prisma,
  referencias,
  sesionDe,
  unico,
} from './utilidades.js';

describe('HU-02 Gestión de usuarios y roles', () => {
  it('CP-09 [HU-02] solo ADMIN puede listar y crear usuarios', async () => {
    for (const rol of ['COORDINADOR', 'TECNICO', 'CONSULTA'] as const) {
      const r = await api()
        .get('/api/usuarios')
        .set('Cookie', await sesionDe(rol));
      expect(r.status, rol).toBe(403);
    }
    const ok = await api()
      .get('/api/usuarios')
      .set('Cookie', await sesionDe('ADMIN'));
    expect(ok.status).toBe(200);
    expect(ok.body.length).toBeGreaterThanOrEqual(5);
    expect(JSON.stringify(ok.body)).not.toContain('hashContrasena');
  });

  it('CP-10 [HU-02] crea un usuario con contraseña temporal y le exige cambiarla en el primer ingreso', async () => {
    const { area } = await referencias();
    const colaborador = await crearColaborador(area('ITA', 'Compras').id);
    const correo = `${unico('nuevo').toLowerCase()}@altovalle.co`;
    const creado = await api()
      .post('/api/usuarios')
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ correo, rol: 'TECNICO', colaboradorId: colaborador.id });
    expect(creado.status).toBe(201);
    const temporal: string = creado.body.contrasenaTemporal;
    expect(temporal).toMatch(/^(?=.*[A-Za-z])(?=.*\d).{10}$/);

    // Primer ingreso: la sesión se abre pero todo queda bloqueado hasta cambiar la contraseña.
    const cookie = await iniciarSesion(correo, temporal);
    const yo = await api().get('/api/auth/yo').set('Cookie', cookie);
    expect(yo.body.debeCambiarContrasena).toBe(true);
    const bloqueado = await api().get('/api/activos').set('Cookie', cookie);
    expect(bloqueado.status).toBe(403);
    expect(bloqueado.body.error.codigo).toBe('CAMBIO_CONTRASENA_REQUERIDO');

    const debil = await api()
      .post('/api/auth/cambiar-contrasena')
      .set('Cookie', cookie)
      .send({ contrasenaActual: temporal, contrasenaNueva: 'corta' });
    expect(debil.status).toBe(400);

    const cambio = await api()
      .post('/api/auth/cambiar-contrasena')
      .set('Cookie', cookie)
      .send({ contrasenaActual: temporal, contrasenaNueva: 'MiClaveSegura2026' });
    expect(cambio.status).toBe(200);
    expect(cambio.body.debeCambiarContrasena).toBe(false);
    expect((await api().get('/api/activos').set('Cookie', cookie)).status).toBe(200);
    expect(await iniciarSesion(correo, 'MiClaveSegura2026')).toMatch(/sigat_sesion=/);
  });

  it('CP-11 [HU-02] no permite desactivar ni quitar el rol al último ADMIN activo', async () => {
    const admin = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'admin@altovalle.co' },
    });
    const cookie = await sesionDe('ADMIN');
    // Solo existe un ADMIN activo en la semilla.
    expect(await prisma.usuario.count({ where: { rol: 'ADMIN', activo: true } })).toBe(1);

    const quitarRol = await api()
      .patch(`/api/usuarios/${admin.id}`)
      .set('Cookie', cookie)
      .send({ rol: 'TECNICO' });
    expect(quitarRol.status).toBe(409);
    expect(quitarRol.body.error.codigo).toBe('ULTIMO_ADMIN');

    // Con un segundo administrador, el otro sí se puede desactivar.
    const otro = await crearUsuario('ADMIN');
    const desactivar = await api()
      .patch(`/api/usuarios/${otro.id}`)
      .set('Cookie', cookie)
      .send({ activo: false });
    expect(desactivar.status).toBe(200);
    expect(desactivar.body.usuario.activo).toBe(false);
    const ultimo = await api()
      .patch(`/api/usuarios/${admin.id}`)
      .set('Cookie', cookie)
      .send({ activo: false });
    expect(ultimo.status).toBe(409);
  });

  it('CP-12 [HU-02] edita el rol, restablece la contraseña y desactiva un usuario', async () => {
    const u = await crearUsuario('CONSULTA');
    const cookie = await sesionDe('ADMIN');
    const rol = await api()
      .patch(`/api/usuarios/${u.id}`)
      .set('Cookie', cookie)
      .send({ rol: 'COORDINADOR' });
    expect(rol.body.usuario.rol).toBe('COORDINADOR');

    const reset = await api()
      .patch(`/api/usuarios/${u.id}`)
      .set('Cookie', cookie)
      .send({ restablecerContrasena: true });
    expect(reset.body.contrasenaTemporal).toHaveLength(10);
    expect(reset.body.usuario.debeCambiarContrasena).toBe(true);

    const baja = await api()
      .patch(`/api/usuarios/${u.id}`)
      .set('Cookie', cookie)
      .send({ activo: false });
    expect(baja.status).toBe(200);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidadId: u.id, accion: 'ELIMINAR_LOGICO' },
    });
    expect(evento?.valoresNuevos).toMatchObject({ activo: false });
  });

  it('CP-13 [HU-02] rechaza correos repetidos y colaboradores que ya tienen usuario', async () => {
    const cookie = await sesionDe('ADMIN');
    const existente = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'tecnico2@altovalle.co' },
    });
    const { area } = await referencias();
    const libre = await crearColaborador(area('ITA', 'TI').id);

    const correoRepetido = await api()
      .post('/api/usuarios')
      .set('Cookie', cookie)
      .send({ correo: 'tecnico2@altovalle.co', rol: 'TECNICO', colaboradorId: libre.id });
    expect(correoRepetido.status).toBe(409);

    const conUsuario = await api().post('/api/usuarios').set('Cookie', cookie).send({
      correo: 'otro@altovalle.co',
      rol: 'TECNICO',
      colaboradorId: existente.colaboradorId,
    });
    expect(conUsuario.status).toBe(409);
    expect(conUsuario.body.error.mensaje).toMatch(/ya tiene un usuario/);
  });

  it('CP-14 [HU-02] un usuario desactivado pierde la sesión de inmediato', async () => {
    const u = await crearUsuario('TECNICO');
    const cookie = await iniciarSesion(u.correo);
    expect((await api().get('/api/activos').set('Cookie', cookie)).status).toBe(200);
    await api()
      .patch(`/api/usuarios/${u.id}`)
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ activo: false });
    expect((await api().get('/api/activos').set('Cookie', cookie)).status).toBe(401);
  });
});
