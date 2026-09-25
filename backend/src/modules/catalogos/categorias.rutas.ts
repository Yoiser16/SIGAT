import { Router } from 'express';
import { conflicto, noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';

// HU-05: categorías con prefijo y frecuencia de mantenimiento. Solo ADMIN crea y edita.
export const rutasCategorias = Router();
rutasCategorias.use(requiereSesion);

rutasCategorias.get('/', requierePermiso('catalogos:ver'), async (_req, res) => {
  const categorias = await prisma.categoria.findMany({
    orderBy: { nombre: 'asc' },
    include: { _count: { select: { activos: true } } },
  });
  res.json(categorias);
});

const esquemaCategoria = z.object({
  nombre: z.string().trim().min(2, 'Escriba el nombre de la categoría.'),
  prefijo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'El prefijo debe tener exactamente 3 letras (p. ej. TAB).'),
  frecuenciaMantenimientoDias: z
    .number()
    .int('La frecuencia debe ser un número entero de días.')
    .min(1, 'La frecuencia debe ser de al menos 1 día.')
    .max(3650)
    .nullable(),
});

rutasCategorias.post('/', requierePermiso('catalogos:administrar'), async (req, res) => {
  const datos = esquemaCategoria
    .extend({
      frecuenciaMantenimientoDias: esquemaCategoria.shape.frecuenciaMantenimientoDias.default(null),
    })
    .parse(req.body);
  const categoria = await prisma.$transaction(async (tx) => {
    const creada = await tx.categoria.create({ data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Categoria',
      entidadId: creada.id,
      nuevos: creada,
    });
    return creada;
  });
  res.status(201).json(categoria);
});

rutasCategorias.patch('/:id', requierePermiso('catalogos:administrar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const datos = esquemaCategoria.partial().parse(req.body);
  const actual = await prisma.categoria.findUnique({
    where: { id },
    include: { _count: { select: { activos: true } } },
  });
  if (!actual) throw noEncontrado('La categoría no existe.');

  // El prefijo forma parte del código de los activos (ALT-TAB-0042), que es inmutable.
  if (datos.prefijo && datos.prefijo !== actual.prefijo && actual._count.activos > 0) {
    throw conflicto(
      'No se puede cambiar el prefijo: la categoría ya tiene activos con códigos generados.',
      'PREFIJO_EN_USO',
    );
  }

  const { _count, ...anterior } = actual;
  const categoria = await prisma.$transaction(async (tx) => {
    const actualizada = await tx.categoria.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'ACTUALIZAR',
      entidad: 'Categoria',
      entidadId: id,
      ...diferencias(anterior, actualizada),
    });
    return actualizada;
  });
  res.json(categoria);
});
