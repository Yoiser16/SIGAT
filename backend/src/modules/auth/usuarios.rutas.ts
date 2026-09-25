import { Router } from 'express';
import { Rol } from '../../generated/prisma/client.js';
import { conflicto, noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { booleanoQuery, uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { cifrar, generarTemporal } from './contrasena.js';

// HU-02: solo ADMIN gestiona usuarios y roles.
export const rutasUsuarios = Router();
rutasUsuarios.use(requiereSesion, requierePermiso('usuarios:gestionar'));

const seleccion = {
  id: true,
  correo: true,
  rol: true,
  activo: true,
  ultimoAcceso: true,
  debeCambiarContrasena: true,
  creadoEn: true,
  colaborador: {
    select: {
      id: true,
      documento: true,
      nombres: true,
      apellidos: true,
      cargo: true,
      area: { select: { nombre: true, sede: { select: { codigo: true, nombre: true } } } },
    },
  },
} as const;

const correo = z.email('Correo no válido.').trim().toLowerCase();

rutasUsuarios.get('/', async (req, res) => {
  const filtros = z
    .object({ q: z.string().trim().optional(), rol: z.enum(Rol).optional(), activo: booleanoQuery })
    .parse(req.query);
  const usuarios = await prisma.usuario.findMany({
    where: {
      rol: filtros.rol,
      activo: filtros.activo,
      ...(filtros.q && {
        OR: [
          { correo: { contains: filtros.q, mode: 'insensitive' } },
          { colaborador: { nombres: { contains: filtros.q, mode: 'insensitive' } } },
          { colaborador: { apellidos: { contains: filtros.q, mode: 'insensitive' } } },
        ],
      }),
    },
    select: seleccion,
    orderBy: { correo: 'asc' },
  });
  res.json(usuarios);
});

const esquemaCrear = z.object({
  correo,
  rol: z.enum(Rol, 'Seleccione un rol válido.'),
  colaboradorId: uuid,
});

rutasUsuarios.post('/', async (req, res) => {
  const datos = esquemaCrear.parse(req.body);
  const colaborador = await prisma.colaborador.findUnique({
    where: { id: datos.colaboradorId },
    include: { usuario: true },
  });
  if (!colaborador) throw noEncontrado('El colaborador no existe.');
  if (!colaborador.activo)
    throw conflicto('El colaborador está inactivo; no se le puede crear un usuario.');
  if (colaborador.usuario) throw conflicto('Este colaborador ya tiene un usuario.');

  // Contraseña temporal: se muestra una sola vez al administrador y se exige
  // cambiarla en el primer ingreso.
  const contrasenaTemporal = generarTemporal();
  const hashContrasena = await cifrar(contrasenaTemporal);

  const usuario = await prisma.$transaction(async (tx) => {
    const creado = await tx.usuario.create({
      data: { ...datos, hashContrasena, debeCambiarContrasena: true },
      select: seleccion,
    });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Usuario',
      entidadId: creado.id,
      nuevos: {
        correo: creado.correo,
        rol: creado.rol,
        colaboradorId: datos.colaboradorId,
        activo: true,
      },
    });
    return creado;
  });
  res.status(201).json({ usuario, contrasenaTemporal });
});

const esquemaEditar = z.object({
  correo: correo.optional(),
  rol: z.enum(Rol, 'Seleccione un rol válido.').optional(),
  activo: z.boolean().optional(),
  restablecerContrasena: z.literal(true).optional(),
});

rutasUsuarios.patch('/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { restablecerContrasena, ...cambios } = esquemaEditar.parse(req.body);
  const actual = await prisma.usuario.findUnique({ where: { id } });
  if (!actual) throw noEncontrado('El usuario no existe.');

  const dejaDeSerAdminActivo =
    actual.rol === 'ADMIN' &&
    actual.activo &&
    (cambios.activo === false || (cambios.rol !== undefined && cambios.rol !== 'ADMIN'));

  if (dejaDeSerAdminActivo) {
    if (id === req.usuario!.id && cambios.activo === false) {
      throw conflicto('No puede desactivar su propio usuario.', 'AUTO_DESACTIVACION');
    }
    const adminsActivos = await prisma.usuario.count({ where: { rol: 'ADMIN', activo: true } });
    if (adminsActivos <= 1) {
      throw conflicto(
        'No se puede desactivar ni cambiar el rol del último administrador activo.',
        'ULTIMO_ADMIN',
      );
    }
  }

  let contrasenaTemporal: string | undefined;
  const datos: Record<string, unknown> = { ...cambios };
  if (restablecerContrasena) {
    contrasenaTemporal = generarTemporal();
    datos.hashContrasena = await cifrar(contrasenaTemporal);
    datos.debeCambiarContrasena = true;
  }

  const usuario = await prisma.$transaction(async (tx) => {
    const actualizado = await tx.usuario.update({ where: { id }, data: datos });
    const cambiosBitacora = diferencias(actual, actualizado);
    if (restablecerContrasena) cambiosBitacora.nuevos.contrasenaRestablecida = true;
    await registrarEvento(tx, {
      ...contexto(req),
      accion: cambios.activo === false ? 'ELIMINAR_LOGICO' : 'ACTUALIZAR',
      entidad: 'Usuario',
      entidadId: id,
      ...cambiosBitacora,
    });
    return tx.usuario.findUniqueOrThrow({ where: { id }, select: seleccion });
  });
  res.json({ usuario, contrasenaTemporal });
});
