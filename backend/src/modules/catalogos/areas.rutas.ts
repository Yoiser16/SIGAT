import { Router } from 'express';
import { noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';

// HU-03: áreas de cada sede. Todos consultan; solo ADMIN crea y edita.
export const rutasAreas = Router();
rutasAreas.use(requiereSesion);

rutasAreas.get('/', requierePermiso('catalogos:ver'), async (req, res) => {
  const { sedeId } = z.object({ sedeId: uuid.optional() }).parse(req.query);
  const areas = await prisma.area.findMany({
    where: { sedeId },
    orderBy: [{ sede: { codigo: 'asc' } }, { nombre: 'asc' }],
    include: {
      sede: { select: { id: true, codigo: true, nombre: true } },
      _count: { select: { colaboradores: true, activos: true } },
    },
  });
  res.json(areas);
});

const esquemaArea = z.object({
  nombre: z.string().trim().min(2, 'Escriba el nombre del área.'),
  sedeId: uuid,
});

async function validarSede(sedeId: string) {
  if (!(await prisma.sede.findUnique({ where: { id: sedeId } }))) {
    throw noEncontrado('La sede seleccionada no existe.');
  }
}

rutasAreas.post('/', requierePermiso('catalogos:administrar'), async (req, res) => {
  const datos = esquemaArea.parse(req.body);
  await validarSede(datos.sedeId);
  const area = await prisma.$transaction(async (tx) => {
    const creada = await tx.area.create({ data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Area',
      entidadId: creada.id,
      nuevos: creada,
    });
    return creada;
  });
  res.status(201).json(area);
});

rutasAreas.patch('/:id', requierePermiso('catalogos:administrar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  // La sede de un área no se cambia: sus activos y colaboradores quedarían en otra sede.
  const datos = esquemaArea.pick({ nombre: true }).parse(req.body);
  const actual = await prisma.area.findUnique({ where: { id } });
  if (!actual) throw noEncontrado('El área no existe.');
  const area = await prisma.$transaction(async (tx) => {
    const actualizada = await tx.area.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'ACTUALIZAR',
      entidad: 'Area',
      entidadId: id,
      ...diferencias(actual, actualizada),
    });
    return actualizada;
  });
  res.json(area);
});
