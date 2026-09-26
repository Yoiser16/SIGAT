/**
 * HU-31 y HU-32 (RF-10): contratos de arrendamiento, recepción documentada de cada
 * equipo arrendado y devolución al proveedor (el activo pasa a DEVUELTO_PROVEEDOR).
 * La recepción y la devolución admiten hasta 3 fotos (JPG, PNG o WebP de 5 MB).
 */
import { Router, type Request } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { ErrorApp, conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { guardarArchivo, leerArchivo } from '../../shared/storage.js';
import { booleanoQuery, fechaIso, textoOpcional, uuid, z } from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';
import { hoyBogota } from '../mantenimientos/mantenimientos.servicio.js';

export const rutasContratos = Router();
rutasContratos.use(requiereSesion);

const ctx = (req: Request) => ({ ...contexto(req), usuarioId: req.usuario!.id });
const DIA_MS = 86_400_000;

const TIPOS_FOTO: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const subida = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, archivo, cb) => {
    if (TIPOS_FOTO[archivo.mimetype]) cb(null, true);
    else cb(solicitudInvalida('Las fotos deben ser imágenes JPG, PNG o WebP.'));
  },
});

const esquemaContrato = z.object({
  numero: z.string().trim().toUpperCase().min(3, 'Escriba el número del contrato.').max(40),
  proveedorId: uuid,
  fechaInicio: fechaIso,
  fechaFin: fechaIso,
  canonMensual: z.coerce
    .number('El canon debe ser un número.')
    .positive('El canon mensual debe ser mayor que cero.')
    .max(999_999_999_999),
  condicionesDevolucion: z
    .string()
    .trim()
    .min(10, 'Describa las condiciones de devolución.')
    .max(2000),
  activo: z.boolean(),
});

function validarFechas(inicio: Date, fin: Date) {
  if (fin.getTime() <= inicio.getTime()) {
    throw solicitudInvalida('La fecha de fin debe ser posterior a la fecha de inicio.');
  }
}

const vigencia = (fechaFin: Date) =>
  Math.round((fechaFin.getTime() - hoyBogota().getTime()) / DIA_MS);

rutasContratos.get('/', requierePermiso('activos:ver'), async (req, res) => {
  const { proveedorId, soloVigentes } = z
    .object({ proveedorId: uuid.optional(), soloVigentes: booleanoQuery })
    .parse(req.query);
  const contratos = await prisma.contratoArrendamiento.findMany({
    where: { proveedorId, activo: soloVigentes ? true : undefined },
    orderBy: { fechaFin: 'asc' },
    include: {
      proveedor: { select: { id: true, razonSocial: true, nit: true } },
      _count: { select: { activos: true, recepciones: true, devoluciones: true } },
    },
  });
  res.json(contratos.map((c) => ({ ...c, diasParaVencer: vigencia(c.fechaFin) })));
});

rutasContratos.get('/:id', requierePermiso('activos:ver'), async (req, res) => {
  const contrato = await prisma.contratoArrendamiento.findUnique({
    where: { id: uuid.parse(req.params.id) },
    include: {
      proveedor: true,
      activos: {
        orderBy: { codigo: 'asc' },
        select: {
          id: true,
          codigo: true,
          marca: true,
          modelo: true,
          serie: true,
          estado: true,
          sede: { select: { nombre: true } },
          responsable: { select: { nombres: true, apellidos: true } },
        },
      },
      recepciones: { orderBy: { fecha: 'desc' } },
      devoluciones: { orderBy: { fecha: 'desc' } },
    },
  });
  if (!contrato) throw noEncontrado('El contrato no existe.');
  const { recepciones, devoluciones, activos, ...resto } = contrato;
  res.json({
    ...resto,
    diasParaVencer: vigencia(contrato.fechaFin),
    activos: activos.map((a) => ({
      ...a,
      recepcion: recepciones.find((r) => r.activoId === a.id) ?? null,
      devolucion: devoluciones.find((d) => d.activoId === a.id) ?? null,
    })),
    resumen: {
      equipos: activos.length,
      recibidos: new Set(recepciones.map((r) => r.activoId)).size,
      devueltos: new Set(devoluciones.map((d) => d.activoId)).size,
    },
  });
});

rutasContratos.post('/', requierePermiso('contratos:gestionar'), async (req, res) => {
  const datos = esquemaContrato.extend({ activo: z.boolean().default(true) }).parse(req.body);
  validarFechas(datos.fechaInicio, datos.fechaFin);
  if (!(await prisma.proveedor.findUnique({ where: { id: datos.proveedorId } }))) {
    throw solicitudInvalida('El proveedor seleccionado no existe.');
  }
  const contrato = await prisma.$transaction(async (tx) => {
    const c = await tx.contratoArrendamiento.create({ data: datos });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'CREAR',
      entidad: 'ContratoArrendamiento',
      entidadId: c.id,
      nuevos: c,
    });
    return c;
  });
  res.status(201).json(contrato);
});

rutasContratos.patch('/:id', requierePermiso('contratos:gestionar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const datos = esquemaContrato.partial().parse(req.body);
  const antes = await prisma.contratoArrendamiento.findUnique({ where: { id } });
  if (!antes) throw noEncontrado('El contrato no existe.');
  validarFechas(datos.fechaInicio ?? antes.fechaInicio, datos.fechaFin ?? antes.fechaFin);
  const contrato = await prisma.$transaction(async (tx) => {
    const c = await tx.contratoArrendamiento.update({ where: { id }, data: datos });
    await registrarEvento(tx, {
      ...ctx(req),
      accion: 'ACTUALIZAR',
      entidad: 'ContratoArrendamiento',
      entidadId: id,
      ...diferencias(antes, c),
    });
    return c;
  });
  res.json(contrato);
});

// ─────────── Recepción (HU-31) y devolución (HU-32) documentadas ───────────

const esquemaEstado = z.object({
  activoId: uuid,
  fecha: fechaIso,
  estadoFisico: z.string().trim().min(3, 'Describa el estado físico del equipo.').max(500),
  accesorios: z.string().trim().min(2, 'Indique los accesorios (o «ninguno»).').max(500),
  observaciones: textoOpcional,
});

async function guardarFotos(req: Request, carpeta: string) {
  const archivos = (req.files as Express.Multer.File[] | undefined) ?? [];
  const rutas: string[] = [];
  for (const f of archivos) {
    const ruta = `arrendamiento/${carpeta}/${randomUUID()}.${TIPOS_FOTO[f.mimetype]}`;
    await guardarArchivo(ruta, f.buffer);
    rutas.push(ruta);
  }
  return rutas;
}

/**
 * Valida el contrato y el activo. En la recepción, un activo arrendado que aún no
 * tiene contrato queda asociado a este (el contrato no se edita en el activo).
 */
async function prepararRegistro(req: Request, esRecepcion: boolean) {
  const contratoId = uuid.parse(req.params.id);
  const datos = esquemaEstado.parse(req.body);
  if (datos.fecha.getTime() > hoyBogota().getTime()) {
    throw solicitudInvalida('La fecha no puede ser posterior a hoy.');
  }
  const contrato = await prisma.contratoArrendamiento.findUnique({ where: { id: contratoId } });
  if (!contrato) throw noEncontrado('El contrato no existe.');
  const activo = await prisma.activo.findUnique({ where: { id: datos.activoId } });
  if (!activo) throw noEncontrado('El activo no existe.');
  if (activo.propiedad !== 'ARRENDADO') {
    throw conflicto(`El activo ${activo.codigo} es propio, no arrendado.`, 'NO_ARRENDADO');
  }
  const libre = esRecepcion && activo.contratoId === null;
  if (activo.contratoId !== contratoId && !libre) {
    throw conflicto(
      `El activo ${activo.codigo} no pertenece al contrato ${contrato.numero}.`,
      'OTRO_CONTRATO',
    );
  }
  if (ESTADOS_RETIRADOS.includes(activo.estado)) {
    throw conflicto(`El activo ${activo.codigo} ya está retirado del inventario.`);
  }
  return { contrato, activo, datos };
}

rutasContratos.post(
  '/:id/recepciones',
  requierePermiso('contratos:gestionar'),
  subida.array('fotos', 3),
  async (req, res) => {
    const { contrato, activo, datos } = await prepararRegistro(req, true);
    const existente = await prisma.recepcionArrendado.findFirst({
      where: { activoId: activo.id, contratoId: contrato.id },
    });
    if (existente) {
      throw conflicto(`La recepción del activo ${activo.codigo} ya fue registrada.`, 'YA_RECIBIDO');
    }
    const fotos = await guardarFotos(req, 'recepciones');
    const recepcion = await prisma.$transaction(async (tx) => {
      const r = await tx.recepcionArrendado.create({
        data: { ...datos, contratoId: contrato.id, fotos },
      });
      await registrarEvento(tx, {
        ...ctx(req),
        accion: 'CREAR',
        entidad: 'RecepcionArrendado',
        entidadId: r.id,
        nuevos: { ...r, activo: activo.codigo, contrato: contrato.numero },
      });
      if (!activo.contratoId) {
        const despues = await tx.activo.update({
          where: { id: activo.id },
          data: { contratoId: contrato.id },
        });
        await registrarEvento(tx, {
          ...ctx(req),
          accion: 'ACTUALIZAR',
          entidad: 'Activo',
          entidadId: activo.id,
          ...diferencias(activo, despues),
        });
      }
      return r;
    });
    res.status(201).json(recepcion);
  },
);

rutasContratos.post(
  '/:id/devoluciones',
  requierePermiso('contratos:gestionar'),
  subida.array('fotos', 3),
  async (req, res) => {
    const { contrato, activo, datos } = await prepararRegistro(req, false);
    if (activo.estado !== 'DISPONIBLE') {
      const motivo =
        activo.estado === 'ASIGNADO'
          ? 'Registre primero la devolución del colaborador con acta firmada.'
          : 'Solo se devuelven al proveedor equipos en estado disponible.';
      throw new ErrorApp(
        409,
        'TRANSICION_INVALIDA',
        `El activo ${activo.codigo} está ${activo.estado.toLowerCase().replace(/_/g, ' ')}. ${motivo}`,
      );
    }
    const fotos = await guardarFotos(req, 'devoluciones');
    const devolucion = await prisma.$transaction(async (tx) => {
      const d = await tx.devolucionProveedor.create({
        data: { ...datos, contratoId: contrato.id, fotos },
      });
      await registrarEvento(tx, {
        ...ctx(req),
        accion: 'CREAR',
        entidad: 'DevolucionProveedor',
        entidadId: d.id,
        nuevos: { ...d, activo: activo.codigo, contrato: contrato.numero },
      });
      const despues = await tx.activo.update({
        where: { id: activo.id },
        data: { estado: 'DEVUELTO_PROVEEDOR' },
      });
      await registrarEvento(tx, {
        ...ctx(req),
        accion: 'ELIMINAR_LOGICO',
        entidad: 'Activo',
        entidadId: activo.id,
        ...diferencias(activo, despues),
      });
      // El equipo sale del inventario: sus preventivos programados se cancelan.
      await tx.mantenimiento.updateMany({
        where: { activoId: activo.id, estado: 'PROGRAMADO' },
        data: { estado: 'CANCELADO', diagnostico: 'Cancelado: equipo devuelto al proveedor.' },
      });
      return d;
    });
    res.status(201).json(devolucion);
  },
);

/** Descarga una foto de una recepción o devolución (las rutas están en la base). */
rutasContratos.get('/fotos/:tipo/:id/:indice', requierePermiso('activos:ver'), async (req, res) => {
  const { tipo, id, indice } = z
    .object({
      tipo: z.enum(['recepciones', 'devoluciones']),
      id: uuid,
      indice: z.coerce.number().int().min(0).max(2),
    })
    .parse(req.params);
  const registro =
    tipo === 'recepciones'
      ? await prisma.recepcionArrendado.findUnique({ where: { id } })
      : await prisma.devolucionProveedor.findUnique({ where: { id } });
  const ruta = registro?.fotos[indice];
  if (!ruta) throw noEncontrado('La foto no existe.');
  res.type(ruta.split('.').pop()!).send(await leerArchivo(ruta));
});
