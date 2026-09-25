import bcrypt from 'bcrypt';
import { Router } from 'express';
import { ErrorApp } from '../../shared/errores.js';
import { permisosDeRol } from '../../shared/permisos.js';
import { prisma } from '../../shared/prisma.js';
import { cerrarSesion, emitirSesion, requiereSesion } from '../../shared/sesion.js';
import { z } from '../../shared/validar.js';
import { contexto, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { cifrar, contrasenaSegura, verificar } from './contrasena.js';
import { limitadorLogin } from './limitador.js';

export const rutasAuth = Router();

const esquemaLogin = z.object({
  correo: z.string().trim().toLowerCase().min(1, 'Escriba su correo.'),
  contrasena: z.string().min(1, 'Escriba su contraseña.'),
});

// Hash de referencia para comparar aunque el correo no exista: así la respuesta
// tarda lo mismo y no revela qué correos están registrados.
const HASH_FICTICIO = bcrypt.hashSync('contrasena-ficticia-sigat', 10);

const CREDENCIALES_INVALIDAS = 'Correo o contraseña incorrectos.';

/** Datos del usuario que recibe el frontend (nunca incluye el hash). */
async function perfil(usuarioId: string) {
  const u = await prisma.usuario.findUniqueOrThrow({
    where: { id: usuarioId },
    include: { colaborador: { include: { area: { include: { sede: true } } } } },
  });
  return {
    id: u.id,
    correo: u.correo,
    rol: u.rol,
    debeCambiarContrasena: u.debeCambiarContrasena,
    ultimoAcceso: u.ultimoAcceso,
    nombre: `${u.colaborador.nombres} ${u.colaborador.apellidos}`,
    cargo: u.colaborador.cargo,
    sede: {
      id: u.colaborador.area.sede.id,
      codigo: u.colaborador.area.sede.codigo,
      nombre: u.colaborador.area.sede.nombre,
    },
    permisos: permisosDeRol(u.rol),
  };
}

// HU-01: iniciar sesión con correo y contraseña.
rutasAuth.post('/login', async (req, res) => {
  const { correo, contrasena } = esquemaLogin.parse(req.body);
  const ip = req.ip ?? null;

  const minutos = limitadorLogin.minutosBloqueo(correo);
  if (minutos > 0) {
    throw new ErrorApp(
      429,
      'BLOQUEO_TEMPORAL',
      `Demasiados intentos fallidos. Por seguridad, intente de nuevo en ${minutos} minuto(s).`,
    );
  }

  const usuario = await prisma.usuario.findUnique({ where: { correo } });
  const valida = await verificar(contrasena, usuario?.hashContrasena ?? HASH_FICTICIO);

  if (!usuario || !valida || !usuario.activo) {
    limitadorLogin.registrarFallo(correo);
    await registrarEvento(prisma, {
      usuarioId: usuario?.id,
      accion: 'INICIO_SESION_FALLIDO',
      entidad: 'Usuario',
      entidadId: usuario?.id,
      nuevos: {
        correo,
        motivo: !usuario
          ? 'correo no registrado'
          : !valida
            ? 'contraseña incorrecta'
            : 'usuario inactivo',
      },
      ip,
    });
    throw new ErrorApp(401, 'CREDENCIALES_INVALIDAS', CREDENCIALES_INVALIDAS);
  }

  limitadorLogin.reiniciar(correo);
  await prisma.usuario.update({ where: { id: usuario.id }, data: { ultimoAcceso: new Date() } });
  await registrarEvento(prisma, {
    usuarioId: usuario.id,
    accion: 'INICIAR_SESION',
    entidad: 'Usuario',
    entidadId: usuario.id,
    ip,
  });
  emitirSesion(res, usuario.id);
  res.json(await perfil(usuario.id));
});

rutasAuth.post('/logout', requiereSesion, async (req, res) => {
  await registrarEvento(prisma, {
    ...contexto(req),
    accion: 'CERRAR_SESION',
    entidad: 'Usuario',
    entidadId: req.usuario!.id,
  });
  cerrarSesion(res);
  res.status(204).end();
});

rutasAuth.get('/yo', requiereSesion, async (req, res) => {
  res.json(await perfil(req.usuario!.id));
});

const esquemaCambio = z.object({
  contrasenaActual: z.string().min(1, 'Escriba su contraseña actual.'),
  contrasenaNueva: contrasenaSegura,
});

// HU-02: cambio obligatorio de la contraseña temporal (y cambio voluntario).
rutasAuth.post('/cambiar-contrasena', requiereSesion, async (req, res) => {
  const { contrasenaActual, contrasenaNueva } = esquemaCambio.parse(req.body);
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id: req.usuario!.id } });

  if (!(await verificar(contrasenaActual, usuario.hashContrasena))) {
    throw new ErrorApp(400, 'CONTRASENA_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta.');
  }
  if (contrasenaActual === contrasenaNueva) {
    throw new ErrorApp(
      400,
      'CONTRASENA_REPETIDA',
      'La nueva contraseña debe ser distinta de la actual.',
    );
  }

  const hashContrasena = await cifrar(contrasenaNueva);
  await prisma.$transaction(async (tx) => {
    await tx.usuario.update({
      where: { id: usuario.id },
      data: { hashContrasena, debeCambiarContrasena: false },
    });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CAMBIAR_CONTRASENA',
      entidad: 'Usuario',
      entidadId: usuario.id,
      anteriores: { debeCambiarContrasena: usuario.debeCambiarContrasena },
      nuevos: { debeCambiarContrasena: false },
    });
  });
  res.json(await perfil(usuario.id));
});
