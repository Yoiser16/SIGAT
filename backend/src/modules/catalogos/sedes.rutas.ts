import { Router } from 'express';
import { conflicto, noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { booleanoQuery, uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';

// HU-03: sedes. Todos consultan; solo ADMIN crea y edita.
export const rutasSedes = Router();
rutasSedes.use(requiereSesion);

rutasSedes.get('/', requierePermiso('catalogos:ver'), async (req, res) => {
  const { incluirInactivas } = z.object({ incluirInactivas: booleanoQuery }).parse(req.query);
  const sedes = await prisma.sede.findMany({
    where: incluirInactivas ? {} : { activa: true },
    orderBy: { codigo: 'asc' },
    include: { _count: { select: { areas: true, activos: true } } },
  });
  res.json(sedes);
});

const esquemaSede = z.object({
  codigo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'El código de la sede debe tener exactamente 3 letras.'),
  nombre: z.string().trim().min(2, 'Escriba el nombre de la sede.'),
  direccion: z.string().trim().min(3, 'Escriba la dirección.'),
  ciudad: z.string().trim().min(2, 'Escriba la ciudad.'),
  activa: z.boolean(),
});

rutasSedes.post('/', requierePermiso('catalogos:administrar'), async (req, res) => {
  const datos = esquemaSede.extend({ activa: z.boolean().default(true) }).parse(req.body);
  const sede = await prisma.$transaction(async (tx) => {
    const creada = await tx.sede.create({ data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Sede',
      entidadId: creada.id,
      nuevos: creada,
    });
    return creada;
  });
  res.status(201).json(sede);
});

rutasSedes.patch('/:id', requierePermiso('catalogos:administrar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const datos = esquemaSede.partial().parse(req.body);
  const actual = await prisma.sede.findUnique({ where: { id } });
  if (!actual) throw noEncontrado('La sede no existe.');

  if (datos.activa === false && actual.activa) {
    const activosVigentes = await prisma.activo.count({
      where: { sedeId: id, estado: { notIn: ESTADOS_RETIRADOS } },
    });
    if (activosVigentes > 0) {
      throw conflicto(
        `No se puede desactivar la sede: tiene ${activosVigentes} activo(s) vigente(s). Trasládelos primero.`,
      );
    }
  }

  const sede = await prisma.$transaction(async (tx) => {
    const actualizada = await tx.sede.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: datos.activa === false && actual.activa ? 'ELIMINAR_LOGICO' : 'ACTUALIZAR',
      entidad: 'Sede',
      entidadId: id,
      ...diferencias(actual, actualizada),
    });
    return actualizada;
  });
  res.json(sede);
});
