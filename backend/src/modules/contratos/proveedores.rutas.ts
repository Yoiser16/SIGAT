/**
 * HU-30 (RF-10): administración de proveedores de arrendamiento.
 */
import { Router, type Request } from 'express';
import { noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';

export const rutasProveedores = Router();
rutasProveedores.use(requiereSesion);

const ctx = (req: Request) => ({ ...contexto(req), usuarioId: req.usuario!.id });

const esquemaProveedor = z.object({
  nit: z
    .string()
    .trim()
    .regex(
      /^\d{6,12}-\d$/,
      'Escriba el NIT con el dígito de verificación, por ejemplo 900123456-7.',
    ),
  razonSocial: z.string().trim().min(3, 'Escriba la razón social.').max(200),
  contacto: z.string().trim().min(3, 'Escriba el nombre del contacto.').max(150),
  correo: z.email('Correo no válido.').trim().toLowerCase(),
  telefono: z
    .string()
    .trim()
    .regex(/^[0-9 +()-]{7,20}$/, 'Teléfono no válido.'),
});

rutasProveedores.get('/', requierePermiso('activos:ver'), async (_req, res) => {
  res.json(
    await prisma.proveedor.findMany({
      orderBy: { razonSocial: 'asc' },
      include: { _count: { select: { contratos: true } } },
    }),
  );
});

rutasProveedores.get('/:id', requierePermiso('activos:ver'), async (req, res) => {
  const proveedor = await prisma.proveedor.findUnique({
    where: { id: uuid.parse(req.params.id) },
    include: {
      contratos: {
        orderBy: { fechaInicio: 'desc' },
        include: { _count: { select: { activos: true } } },
      },
    },
  });
  if (!proveedor) throw noEncontrado('El proveedor no existe.');
  res.json(proveedor);
});

rutasProveedores.post('/', requierePermiso('contratos:gestionar'), async (req, res) => {
  const datos = esquemaProveedor.parse(req.body);
  const proveedor = await prisma.$transaction(async (tx) => {
    const p = await tx.proveedor.create({ data: datos });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'CREAR',
      entidad: 'Proveedor',
      entidadId: p.id,
      nuevos: p,
    });
    return p;
  });
  res.status(201).json(proveedor);
});

rutasProveedores.patch('/:id', requierePermiso('contratos:gestionar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const datos = esquemaProveedor.partial().parse(req.body);
  const antes = await prisma.proveedor.findUnique({ where: { id } });
  if (!antes) throw noEncontrado('El proveedor no existe.');
  const proveedor = await prisma.$transaction(async (tx) => {
    const p = await tx.proveedor.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'ACTUALIZAR',
      entidad: 'Proveedor',
      entidadId: id,
      ...diferencias(antes, p),
    });
    return p;
  });
  res.json(proveedor);
});
