import { Router } from 'express';
import { EstadoSesion } from '../../generated/prisma/client.js';
import { MATRIZ_PERMISOS } from '../../shared/permisos.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid, z } from '../../shared/validar.js';
import { contexto, registrarEvento } from '../auditoria/auditoria.servicio.js';
import { marcaDeTiempo, TIPOS_ARCHIVO } from '../indicadores/tabla.js';
import { reportePdf, reporteXlsx } from './reporte.js';
import {
  abrirSesion,
  agregarParticipantes,
  cerrarSesion,
  marcarDiferencia,
  obtenerSesion,
  registrarLectura,
  resumenSesion,
} from './verificacion.servicio.js';

// HU-16 y HU-17 (RF-07): verificación de inventario por sede.
// Consultar: todos los roles (reportes); ejecutar: ADMIN, COORDINADOR y TECNICO.
export const rutasVerificaciones = Router();
rutasVerificaciones.use(requiereSesion);

const ctx = (req: Parameters<typeof contexto>[0]) => ({
  ...contexto(req),
  usuarioId: req.usuario!.id,
});

rutasVerificaciones.get('/', requierePermiso('tablero:ver'), async (req, res) => {
  const f = z
    .object({
      sedeId: uuid.optional(),
      estado: z.enum(EstadoSesion).optional(),
      participante: z.literal('yo').optional(),
    })
    .parse(req.query);
  const sesiones = await prisma.sesionVerificacion.findMany({
    where: {
      sedeId: f.sedeId,
      estado: f.estado,
      ...(f.participante && { participantes: { some: { id: req.usuario!.id } } }),
    },
    orderBy: { inicio: 'desc' },
    take: 100,
    include: {
      sede: { select: { codigo: true, nombre: true } },
      creadaPor: { select: { colaborador: { select: { nombres: true, apellidos: true } } } },
      _count: { select: { participantes: true, lecturas: true } },
    },
  });
  res.json(sesiones);
});

/** Usuarios que pueden participar en una verificación (para elegirlos al abrirla). */
rutasVerificaciones.get(
  '/participantes-disponibles',
  requierePermiso('verificaciones:ejecutar'),
  async (_req, res) => {
    const usuarios = await prisma.usuario.findMany({
      where: { activo: true, rol: { in: [...MATRIZ_PERMISOS['verificaciones:ejecutar']] } },
      select: {
        id: true,
        correo: true,
        rol: true,
        colaborador: { select: { nombres: true, apellidos: true, cargo: true } },
      },
      orderBy: { correo: 'asc' },
    });
    res.json(usuarios);
  },
);

rutasVerificaciones.post('/', requierePermiso('verificaciones:ejecutar'), async (req, res) => {
  const { sedeId, participantesIds } = z
    .object({ sedeId: uuid, participantesIds: z.array(uuid).default([]) })
    .parse(req.body);
  const sesion = await abrirSesion(sedeId, participantesIds, ctx(req));
  res.status(201).json(await obtenerSesion(sesion.id));
});

// HU-38: reporte de la verificación en PDF o Excel (queda en la bitácora como exportación).
rutasVerificaciones.get('/:id/reporte', requierePermiso('tablero:ver'), async (req, res) => {
  const { formato } = z
    .object({ formato: z.enum(['pdf', 'xlsx'], 'Use formato=pdf o formato=xlsx.') })
    .parse(req.query);
  const sesion = await obtenerSesion(uuid.parse(req.params.id));
  const archivo = formato === 'pdf' ? await reportePdf(sesion) : await reporteXlsx(sesion);
  await prisma.$transaction((tx) =>
    registrarEvento(tx, {
      ...contexto(req),
      accion: 'EXPORTAR',
      entidad: 'SesionVerificacion',
      entidadId: sesion.id,
      nuevos: { formato: formato === 'pdf' ? 'PDF' : 'Excel', sede: sesion.sede.nombre },
    }),
  );
  res
    .type(TIPOS_ARCHIVO[formato])
    .attachment(`sigat-verificacion-${sesion.sede.codigo}-${marcaDeTiempo()}.${formato}`)
    .send(archivo);
});

rutasVerificaciones.get('/:id', requierePermiso('tablero:ver'), async (req, res) => {
  res.json(await obtenerSesion(uuid.parse(req.params.id)));
});

rutasVerificaciones.post(
  '/:id/participantes',
  requierePermiso('verificaciones:ejecutar'),
  async (req, res) => {
    const { usuarioIds } = z.object({ usuarioIds: z.array(uuid).min(1) }).parse(req.body);
    await agregarParticipantes(uuid.parse(req.params.id), usuarioIds, ctx(req));
    res.json(await obtenerSesion(uuid.parse(req.params.id)));
  },
);

const esquemaLectura = z
  .object({
    /** Lo que leyó el escáner o lo que se digitó (URL de la etiqueta o código). */
    texto: z.string().trim().min(1).max(500).optional(),
    /** Descripción de un equipo encontrado sin etiqueta. */
    sinEtiqueta: z
      .string()
      .trim()
      .min(3, 'Describa el equipo (tipo, marca, serie visible…).')
      .max(500)
      .optional(),
  })
  .refine(
    (d) => !!d.texto !== !!d.sinEtiqueta,
    'Envíe el texto leído o la descripción del equipo sin etiqueta.',
  );

rutasVerificaciones.post(
  '/:id/lecturas',
  requierePermiso('verificaciones:ejecutar'),
  async (req, res) => {
    const sesionId = uuid.parse(req.params.id);
    const resultado = await registrarLectura(sesionId, esquemaLectura.parse(req.body), ctx(req));
    res
      .status(resultado.repetida ? 200 : 201)
      .json({ ...resultado, resumen: await resumenSesion(sesionId) });
  },
);

rutasVerificaciones.post(
  '/:id/lecturas/:lecturaId/diferencia',
  requierePermiso('verificaciones:ejecutar'),
  async (req, res) => {
    const { detalle } = z
      .object({
        detalle: z
          .string()
          .trim()
          .min(3, 'Describa la diferencia (p. ej. «responsable diferente: …»).')
          .max(500),
      })
      .parse(req.body);
    const lectura = await marcarDiferencia(
      uuid.parse(req.params.id),
      uuid.parse(req.params.lecturaId),
      detalle,
      ctx(req),
    );
    res.json(lectura);
  },
);

rutasVerificaciones.post(
  '/:id/cerrar',
  requierePermiso('verificaciones:ejecutar'),
  async (req, res) => {
    res.json(await cerrarSesion(uuid.parse(req.params.id), ctx(req)));
  },
);
