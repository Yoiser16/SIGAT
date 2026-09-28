import { Router } from 'express';
import { EstadoActivo, Propiedad, type Prisma } from '../../generated/prisma/client.js';
import { ErrorApp, conflicto, noEncontrado, solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { extraerCodigo } from '../../shared/qr.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import {
  booleanoQuery,
  fechaIso,
  paginacion,
  textoOpcional,
  uuid,
  z,
} from '../../shared/validar.js';
import { contexto, diferencias, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { programarPreventivosFaltantes } from '../mantenimientos/mantenimientos.servicio.js';
import {
  ESTADOS_RETIRADOS,
  incluirActivo,
  normalizarSerie,
  reservarCodigos,
  validarUbicacion,
} from './activos.servicio.js';
import { obtenerHojaDeVida } from './hoja-de-vida.servicio.js';

export const rutasActivos = Router();
rutasActivos.use(requiereSesion);

// ─────────── HU-07: listado con filtros y búsqueda ───────────

export const esquemaFiltros = paginacion.extend({
  q: z.string().trim().optional(),
  sedeId: uuid.optional(),
  areaId: uuid.optional(),
  categoriaId: uuid.optional(),
  estado: z.enum(EstadoActivo).optional(),
  propiedad: z.enum(Propiedad).optional(),
  requiereRevision: booleanoQuery,
  responsableId: uuid.optional(),
  incluirRetirados: booleanoQuery,
  orden: z.enum(['codigo', 'marca', 'creadoEn', 'actualizadoEn']).default('codigo'),
  direccion: z.enum(['asc', 'desc']).default('asc'),
});

/** Filtros del listado; se reutilizan en la exportación (Sprint 5). */
export function construirFiltro(f: z.infer<typeof esquemaFiltros>): Prisma.ActivoWhereInput {
  // Cada palabra buscada debe aparecer en el código, la serie, la marca, el modelo
  // o en el nombre o documento del responsable.
  const palabras = f.q?.split(/\s+/).filter(Boolean) ?? [];
  return {
    sedeId: f.sedeId,
    areaId: f.areaId,
    categoriaId: f.categoriaId,
    propiedad: f.propiedad,
    requiereRevision: f.requiereRevision,
    responsableId: f.responsableId,
    estado: f.estado ?? (f.incluirRetirados ? undefined : { notIn: ESTADOS_RETIRADOS }),
    AND: palabras.map((p) => ({
      OR: [
        { codigo: { contains: p, mode: 'insensitive' } },
        {
          serie: { contains: p.toUpperCase().replace(/[^A-Z0-9]/g, '') || p, mode: 'insensitive' },
        },
        { marca: { contains: p, mode: 'insensitive' } },
        { modelo: { contains: p, mode: 'insensitive' } },
        { responsable: { nombres: { contains: p, mode: 'insensitive' } } },
        { responsable: { apellidos: { contains: p, mode: 'insensitive' } } },
        { responsable: { documento: { contains: p } } },
      ],
    })),
  };
}

rutasActivos.get('/', requierePermiso('activos:ver'), async (req, res) => {
  const f = esquemaFiltros.parse(req.query);
  const where = construirFiltro(f);
  const [datos, total] = await Promise.all([
    prisma.activo.findMany({
      where,
      include: incluirActivo,
      orderBy: { [f.orden]: f.direccion },
      skip: (f.pagina - 1) * f.tamano,
      take: f.tamano,
    }),
    prisma.activo.count({ where }),
  ]);
  res.json({ datos, total, pagina: f.pagina, tamano: f.tamano });
});

// HU-13: búsqueda exacta por código (escaneado o digitado a mano).
rutasActivos.get('/codigo/:codigo', requierePermiso('activos:ver'), async (req, res) => {
  const codigo = extraerCodigo(String(req.params.codigo));
  if (!codigo) throw solicitudInvalida('El código debe tener el formato ALT-XXX-0000.');
  const activo = await prisma.activo.findUnique({ where: { codigo }, include: incluirActivo });
  if (!activo) throw noEncontrado(`No existe ningún activo con el código ${codigo}.`);
  res.json(activo);
});

// HU-14: hoja de vida. Acepta el id o el código, para abrirla en una sola
// solicitud justo después de escanear (RNF-03).
rutasActivos.get('/:referencia/hoja-de-vida', requierePermiso('activos:ver'), async (req, res) => {
  res.json(await obtenerHojaDeVida(String(req.params.referencia)));
});

rutasActivos.get('/:id', requierePermiso('activos:ver'), async (req, res) => {
  const activo = await prisma.activo.findUnique({
    where: { id: uuid.parse(req.params.id) },
    include: incluirActivo,
  });
  if (!activo) throw noEncontrado('El activo no existe.');
  res.json(activo);
});

// ─────────── HU-06: registro de activos ───────────

/** Datos técnicos opcionales; se guardan en el campo JSON `especificaciones`. */
const esquemaEspecificaciones = z
  .object({
    procesador: z.string().trim().max(120),
    ram: z.string().trim().max(40),
    almacenamiento: z.string().trim().max(60),
    sistemaOperativo: z.string().trim().max(80),
    imei: z.string().trim().max(20),
    mac: z.string().trim().max(20),
    ip: z.string().trim().max(45),
    otros: z.string().trim().max(500),
  })
  .partial()
  // Descarta los campos vacíos.
  .transform((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v)));

const esquemaDatosEditables = z.object({
  marca: z.string().trim().min(1, 'Escriba la marca.').max(60),
  modelo: z.string().trim().min(1, 'Escriba el modelo.').max(80),
  serie: z
    .string()
    .nullish()
    .transform((s) => normalizarSerie(s)),
  especificaciones: esquemaEspecificaciones,
  valorCompra: z.number().min(0, 'El valor no puede ser negativo.').max(1e12).nullish(),
  fechaCompra: fechaIso.nullish(),
  fechaFinGarantia: fechaIso.nullish(),
  propiedad: z.enum(Propiedad),
  areaId: uuid.nullish(),
  requiereRevision: z.boolean(),
  observaciones: textoOpcional,
});

// Los valores por defecto van solo en la creación: en la edición (.partial())
// un campo que no se envía no debe cambiar.
const esquemaCrear = esquemaDatosEditables
  .extend({
    categoriaId: uuid,
    sedeId: uuid,
    responsableId: uuid.nullish(),
    especificaciones: esquemaEspecificaciones.default({}),
    propiedad: z.enum(Propiedad).default('PROPIO'),
    requiereRevision: z.boolean().default(false),
  })
  .refine((d) => !d.fechaCompra || !d.fechaFinGarantia || d.fechaFinGarantia >= d.fechaCompra, {
    message: 'La garantía no puede terminar antes de la fecha de compra.',
    path: ['fechaFinGarantia'],
  });

async function verificarSerieLibre(serie: string | null, excluirId?: string) {
  if (!serie) return;
  const existente = await prisma.activo.findUnique({
    where: { serie },
    select: { id: true, codigo: true },
  });
  if (existente && existente.id !== excluirId) {
    throw conflicto(
      `Ya existe un activo con la serie ${serie} (${existente.codigo}).`,
      'SERIE_DUPLICADA',
    );
  }
}

rutasActivos.post('/', requierePermiso('activos:editar'), async (req, res) => {
  const datos = esquemaCrear.parse(req.body);
  const error = await validarUbicacion(prisma, datos);
  if (error) throw solicitudInvalida(error);
  await verificarSerieLibre(datos.serie);
  if (!(await prisma.categoria.findUnique({ where: { id: datos.categoriaId } }))) {
    throw solicitudInvalida('La categoría seleccionada no existe.');
  }

  const activo = await prisma.$transaction(async (tx) => {
    const [codigo] = await reservarCodigos(tx, datos.categoriaId);
    const creado = await tx.activo.create({
      data: {
        ...datos,
        codigo,
        // Registro inicial: si ya tiene responsable queda ASIGNADO; si no, DISPONIBLE.
        estado: datos.responsableId ? 'ASIGNADO' : 'DISPONIBLE',
      },
      include: incluirActivo,
    });
    const {
      categoria: _c,
      sede: _s,
      area: _a,
      responsable: _r,
      contrato: _k,
      ...registro
    } = creado;
    await registrarEvento(tx, {
      ...contexto(req),
      accion: 'CREAR',
      entidad: 'Activo',
      entidadId: creado.id,
      nuevos: registro,
    });
    // HU-26: solo el activo nuevo (recorrer todo el inventario alargaba la transacción).
    await programarPreventivosFaltantes(tx, [creado.id]);
    return creado;
  });
  res.status(201).json(activo);
});

// ─────────── HU-07: edición de datos permitidos ───────────

/**
 * Campos que no se editan aquí: el código es inmutable (§5.1), la categoría define
 * el prefijo del código, y la sede, el responsable y el estado cambian solo con
 * movimientos (asignación, devolución, traslado, baja) para conservar la trazabilidad.
 */
const CAMPOS_NO_EDITABLES: Record<string, string> = {
  codigo: 'El código del activo es inmutable.',
  categoriaId: 'La categoría no se puede cambiar porque define el código del activo.',
  sedeId: 'La sede cambia únicamente mediante un traslado.',
  responsableId: 'El responsable cambia únicamente mediante una asignación o devolución.',
  estado: 'El estado cambia únicamente mediante los movimientos del activo.',
  contratoId: 'El contrato se asocia desde el módulo de contratos.',
};

rutasActivos.patch('/:id', requierePermiso('activos:editar'), async (req, res) => {
  const id = uuid.parse(req.params.id);
  const bloqueados = Object.keys(req.body ?? {}).filter((c) => c in CAMPOS_NO_EDITABLES);
  if (bloqueados.length) {
    throw new ErrorApp(
      400,
      'CAMPO_NO_EDITABLE',
      bloqueados.map((c) => CAMPOS_NO_EDITABLES[c]).join(' '),
      { campos: bloqueados },
    );
  }

  // .partial() quita los valores por defecto: solo se actualiza lo que se envía.
  const datos = esquemaDatosEditables.partial().strict().parse(req.body);
  const actual = await prisma.activo.findUnique({ where: { id } });
  if (!actual) throw noEncontrado('El activo no existe.');
  if (ESTADOS_RETIRADOS.includes(actual.estado)) {
    throw conflicto('El activo está retirado y ya no se puede editar.', 'ACTIVO_RETIRADO');
  }

  if (datos.serie !== undefined) await verificarSerieLibre(datos.serie, id);
  if (datos.areaId) {
    const error = await validarUbicacion(prisma, { sedeId: actual.sedeId, areaId: datos.areaId });
    if (error) throw solicitudInvalida(error);
  }
  const compra = datos.fechaCompra === undefined ? actual.fechaCompra : datos.fechaCompra;
  const garantia =
    datos.fechaFinGarantia === undefined ? actual.fechaFinGarantia : datos.fechaFinGarantia;
  if (compra && garantia && garantia < compra) {
    throw solicitudInvalida('La garantía no puede terminar antes de la fecha de compra.');
  }

  const activo = await prisma.$transaction(async (tx) => {
    const actualizado = await tx.activo.update({ where: { id }, data: datos });
    const cambios = diferencias(actual, actualizado);
    if (Object.keys(cambios.nuevos).length) {
      await registrarEvento(tx, {
        ...contexto(req),
        accion: 'ACTUALIZAR',
        entidad: 'Activo',
        entidadId: id,
        ...cambios,
      });
    }
    return tx.activo.findUniqueOrThrow({ where: { id }, include: incluirActivo });
  });
  res.json(activo);
});
