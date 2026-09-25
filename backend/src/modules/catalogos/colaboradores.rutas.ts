import { Router } from 'express';
import type { Prisma } from '../../generated/prisma/client.js';
import { conflicto, noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { booleanoQuery, paginacion, textoOpcional, uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';

// HU-04: colaboradores (documento único, área y estado laboral).
// Todos consultan; ADMIN, COORDINADOR y TECNICO crean y editan.
export const rutasColaboradores = Router();
rutasColaboradores.use(requiereSesion);

const incluir = {
  area: {
    select: { id: true, nombre: true, sede: { select: { id: true, codigo: true, nombre: true } } },
  },
  usuario: { select: { id: true, correo: true, rol: true } },
  _count: { select: { activosACargo: true } },
} as const;

rutasColaboradores.get('/', requierePermiso('catalogos:ver'), async (req, res) => {
  const f = paginacion
    .extend({
      q: z.string().trim().optional(),
      sedeId: uuid.optional(),
      areaId: uuid.optional(),
      activo: booleanoQuery,
    })
    .parse(req.query);

  // Búsqueda por documento o por cualquier parte del nombre (cada palabra debe aparecer).
  const palabras = f.q?.split(/\s+/).filter(Boolean) ?? [];
  const where: Prisma.ColaboradorWhereInput = {
    activo: f.activo,
    areaId: f.areaId,
    area: f.sedeId ? { sedeId: f.sedeId } : undefined,
    AND: palabras.map((p) => ({
      OR: [
        { documento: { contains: p } },
        { nombres: { contains: p, mode: 'insensitive' } },
        { apellidos: { contains: p, mode: 'insensitive' } },
      ],
    })),
  };
  const [datos, total] = await Promise.all([
    prisma.colaborador.findMany({
      where,
      include: incluir,
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      skip: (f.pagina - 1) * f.tamano,
      take: f.tamano,
    }),
    prisma.colaborador.count({ where }),
  ]);
  res.json({ datos, total, pagina: f.pagina, tamano: f.tamano });
});

rutasColaboradores.get('/:id', requierePermiso('catalogos:ver'), async (req, res) => {
  const colaborador = await prisma.colaborador.findUnique({
    where: { id: uuid.parse(req.params.id) },
    include: incluir,
  });
  if (!colaborador) throw noEncontrado('El colaborador no existe.');
  res.json(colaborador);
});

const esquemaColaborador = z.object({
  documento: z
    .string()
    .trim()
    .regex(/^\d{5,12}$/, 'El documento debe tener entre 5 y 12 dígitos, sin puntos ni espacios.'),
  nombres: z.string().trim().min(2, 'Escriba los nombres.'),
  apellidos: z.string().trim().min(2, 'Escriba los apellidos.'),
  cargo: z.string().trim().min(2, 'Escriba el cargo.'),
  areaId: uuid,
  correo: z
    .email('Correo no válido.')
    .trim()
    .toLowerCase()
    .nullish()
    .or(z.literal('').transform(() => null)),
  telefono: textoOpcional,
  activo: z.boolean(),
});

async function validarArea(areaId: string) {
  if (!(await prisma.area.findUnique({ where: { id: areaId } }))) {
    throw noEncontrado('El área seleccionada no existe.');
  }
}

rutasColaboradores.post('/', requierePermiso('colaboradores:gestionar'), async (req, res) => {
  const datos = esquemaColaborador.extend({ activo: z.boolean().default(true) }).parse(req.body);
  await validarArea(datos.areaId);
  const colaborador = await prisma.$transaction(async (tx) => {
    const creado = await tx.colaborador.create({ data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Colaborador',
      entidadId: creado.id,
      nuevos: creado,
    });
    return creado;
  });
  res.status(201).json(colaborador);
});

rutasColaboradores.patch('/:id', requierePermiso('colaboradores:gestionar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const datos = esquemaColaborador.partial().parse(req.body);
  const actual = await prisma.colaborador.findUnique({ where: { id } });
  if (!actual) throw noEncontrado('El colaborador no existe.');
  if (datos.areaId) await validarArea(datos.areaId);

  const desactiva = datos.activo === false && actual.activo;
  if (desactiva) {
    const aCargo = await prisma.activo.count({
      where: { responsableId: id, estado: { notIn: ESTADOS_RETIRADOS } },
    });
    if (aCargo > 0) {
      throw conflicto(
        `El colaborador tiene ${aCargo} activo(s) a cargo. Registre su devolución antes de desactivarlo.`,
        'TIENE_ACTIVOS',
      );
    }
  }

  const colaborador = await prisma.$transaction(async (tx) => {
    const actualizado = await tx.colaborador.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...contexto(req),
      accion: desactiva ? 'ELIMINAR_LOGICO' : 'ACTUALIZAR',
      entidad: 'Colaborador',
      entidadId: id,
      ...diferencias(actual, actualizado),
    });
    return actualizado;
  });
  res.json(colaborador);
});
