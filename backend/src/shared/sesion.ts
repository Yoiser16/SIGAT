import type { CookieOptions, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Rol } from '../generated/prisma/client.js';
import { config } from './config.js';
import { ErrorApp } from './errores.js';
import { rolTienePermiso, type Permiso } from './permisos.js';
import { prisma } from './prisma.js';

export interface UsuarioSesion {
  id: string;
  correo: string;
  rol: Rol;
  debeCambiarContrasena: boolean;
  colaboradorId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: UsuarioSesion;
  }
}

/** Cookie de sesión: httpOnly + secure + sameSite=strict (RNF-01). */
function opcionesCookie(): CookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: config.sesionHoras * 60 * 60 * 1000,
  };
}

export function emitirSesion(res: Response, usuarioId: string) {
  const token = jwt.sign({}, config.jwtSecreto, {
    subject: usuarioId,
    expiresIn: `${config.sesionHoras}h`,
  });
  res.cookie(config.nombreCookie, token, opcionesCookie());
}

export function cerrarSesion(res: Response) {
  const { maxAge: _maxAge, ...opciones } = opcionesCookie();
  res.clearCookie(config.nombreCookie, opciones);
}

const sinSesion = () =>
  new ErrorApp(401, 'NO_AUTENTICADO', 'Su sesión no es válida o expiró. Inicie sesión de nuevo.');

/** Rutas permitidas mientras el usuario tiene pendiente el cambio de contraseña. */
const RUTAS_CAMBIO_PENDIENTE = new Set([
  '/api/auth/yo',
  '/api/auth/cambiar-contrasena',
  '/api/auth/logout',
]);

/**
 * Verifica el JWT de la cookie y carga el usuario desde la base de datos en cada
 * solicitud, para que una desactivación o un cambio de rol surtan efecto de inmediato.
 */
export const requiereSesion: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[config.nombreCookie];
  if (typeof token !== 'string') throw sinSesion();

  let usuarioId: string | undefined;
  try {
    usuarioId = jwt.verify(token, config.jwtSecreto).sub as string | undefined;
  } catch {
    throw sinSesion();
  }
  if (!usuarioId) throw sinSesion();

  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: {
      id: true,
      correo: true,
      rol: true,
      activo: true,
      debeCambiarContrasena: true,
      colaboradorId: true,
    },
  });
  if (!usuario?.activo) throw sinSesion();

  if (usuario.debeCambiarContrasena && !RUTAS_CAMBIO_PENDIENTE.has(req.originalUrl.split('?')[0])) {
    throw new ErrorApp(
      403,
      'CAMBIO_CONTRASENA_REQUERIDO',
      'Debe cambiar su contraseña temporal antes de continuar.',
    );
  }
  req.usuario = usuario;
  next();
};

/** Middleware de autorización por rol según la matriz de permisos. */
export function requierePermiso(permiso: Permiso): RequestHandler {
  return (req, _res, next) => {
    if (!req.usuario) throw sinSesion();
    if (!rolTienePermiso(req.usuario.rol, permiso)) {
      throw new ErrorApp(403, 'PROHIBIDO', 'Su rol no tiene permiso para realizar esta acción.');
    }
    next();
  };
}
