import { afterEach, describe, expect, it } from 'vitest';
import { LimitadorIntentos, limitadorLogin } from '../src/modules/auth/limitador.js';
import { api, CONTRASENA_DEMO, CORREOS, crearUsuario, prisma } from './utilidades.js';

describe('HU-01 Inicio de sesión', () => {
  afterEach(() => limitadorLogin.reiniciar());

  it('CP-01 [HU-01] inicia sesión con credenciales válidas y entrega cookie httpOnly, secure y sameSite=strict', async () => {
    const res = await api()
      .post('/api/auth/login')
      .send({ correo: CORREOS.ADMIN, contrasena: CONTRASENA_DEMO });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ correo: CORREOS.ADMIN, rol: 'ADMIN' });
    expect(res.body.permisos).toContain('usuarios:gestionar');
    expect(res.body).not.toHaveProperty('hashContrasena');
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
    expect(cookie).toMatch(/^sigat_sesion=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it('CP-02 [HU-01] devuelve el mismo mensaje genérico para contraseña incorrecta y para correo inexistente', async () => {
    const a = await api()
      .post('/api/auth/login')
      .send({ correo: CORREOS.TECNICO, contrasena: 'incorrecta1' });
    const b = await api()
      .post('/api/auth/login')
      .send({ correo: 'nadie@altovalle.co', contrasena: 'incorrecta1' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.mensaje).toBe('Correo o contraseña incorrectos.');
    expect(b.body.error.mensaje).toBe(a.body.error.mensaje);
  });

  it('CP-03 [HU-01] bloquea temporalmente tras 5 intentos fallidos, incluso con la contraseña correcta', async () => {
    const correo = CORREOS.COORDINADOR;
    for (let i = 0; i < 5; i++) {
      const r = await api()
        .post('/api/auth/login')
        .send({ correo, contrasena: `mala${i}xx` });
      expect(r.status).toBe(401);
    }
    const bloqueado = await api()
      .post('/api/auth/login')
      .send({ correo, contrasena: CONTRASENA_DEMO });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.error.codigo).toBe('BLOQUEO_TEMPORAL');
    expect(bloqueado.body.error.mensaje).toMatch(/intente de nuevo en \d+ minuto/);
  });

  it('CP-04 [HU-01] el bloqueo expira a los 15 minutos (reloj simulado)', () => {
    let ahora = 0;
    const limitador = new LimitadorIntentos(5, 15 * 60_000, () => ahora);
    for (let i = 0; i < 5; i++) limitador.registrarFallo('x@y.co');
    expect(limitador.minutosBloqueo('x@y.co')).toBe(15);
    ahora += 14 * 60_000;
    expect(limitador.minutosBloqueo('x@y.co')).toBe(1);
    ahora += 60_000 + 1;
    expect(limitador.minutosBloqueo('x@y.co')).toBe(0);
  });

  it('CP-05 [HU-01] cierra la sesión y borra la cookie', async () => {
    const login = await api()
      .post('/api/auth/login')
      .send({ correo: CORREOS.CONSULTA, contrasena: CONTRASENA_DEMO });
    const cookie = (login.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    const yo = await api().get('/api/auth/yo').set('Cookie', cookie);
    expect(yo.status).toBe(200);
    const salir = await api().post('/api/auth/logout').set('Cookie', cookie);
    expect(salir.status).toBe(204);
    expect((salir.headers['set-cookie'] as unknown as string[])[0]).toMatch(
      /sigat_sesion=;.*Expires=Thu, 01 Jan 1970/,
    );
  });

  it('CP-06 [HU-01] rechaza solicitudes sin sesión o con token alterado', async () => {
    expect((await api().get('/api/activos')).status).toBe(401);
    const r = await api().get('/api/activos').set('Cookie', 'sigat_sesion=token.falso.123');
    expect(r.status).toBe(401);
    expect(r.body.error.codigo).toBe('NO_AUTENTICADO');
  });

  it('CP-07 [HU-01] un usuario inactivo no puede iniciar sesión (mensaje genérico)', async () => {
    const u = await crearUsuario('TECNICO');
    await prisma.usuario.update({ where: { id: u.id }, data: { activo: false } });
    const r = await api()
      .post('/api/auth/login')
      .send({ correo: u.correo, contrasena: CONTRASENA_DEMO });
    expect(r.status).toBe(401);
    expect(r.body.error.mensaje).toBe('Correo o contraseña incorrectos.');
  });

  it('CP-08 [HU-01][HU-09] registra en la bitácora los inicios de sesión exitosos y fallidos', async () => {
    const u = await crearUsuario('CONSULTA');
    await api().post('/api/auth/login').send({ correo: u.correo, contrasena: 'equivocada9' });
    await api().post('/api/auth/login').send({ correo: u.correo, contrasena: CONTRASENA_DEMO });
    const eventos = await prisma.eventoAuditoria.findMany({
      where: { usuarioId: u.id },
      orderBy: { fecha: 'asc' },
    });
    expect(eventos.map((e) => e.accion)).toEqual(['INICIO_SESION_FALLIDO', 'INICIAR_SESION']);
    expect(
      await prisma.usuario.findUnique({ where: { id: u.id } }).then((x) => x?.ultimoAcceso),
    ).not.toBeNull();
  });
});
