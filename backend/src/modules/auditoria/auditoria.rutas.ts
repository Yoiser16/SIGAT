/**
 * HU-37 (RF-13): consulta de la bitácora con filtros (usuario, entidad, acción,
 * fechas y registro). Solo lectura: la bitácora no se edita ni se borra.
 * Permiso: «Consultar la bitácora de auditoría» de la Tabla 7 (ADMIN y COORDINADOR).
 */
import { Router } from 'express';
import type { Prisma } from '../../generated/prisma/client.js';
import { solicitudInvalida } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { fechaIso, paginacion, uuid, z } from '../../shared/validar.js';

export const rutasAuditoria = Router();
rutasAuditoria.use(requiereSesion, requierePermiso('auditoria:ver'));

const DIA_MS = 86_400_000;

rutasAuditoria.get('/', async (req, res) => {
  const f = paginacion
    .extend({
      usuarioId: uuid.optional(),
      entidad: z.string().trim().max(60).optional(),
      accion: z.string().trim().max(40).optional(),
      entidadId: z.string().trim().max(60).optional(),
      desde: fechaIso.optional(),
      hasta: fechaIso.optional(),
    })
    .parse(req.query);
  if (f.desde && f.hasta && f.hasta < f.desde) {
    throw solicitudInvalida('La fecha final debe ser posterior a la inicial.');
  }
  const where: Prisma.EventoAuditoriaWhereInput = {
    usuarioId: f.usuarioId,
    entidad: f.entidad || undefined,
    accion: f.accion || undefined,
    entidadId: f.entidadId || undefined,
    // Fechas en hora de Colombia (UTC−5): «hasta» incluye todo ese día.
    fecha: {
      gte: f.desde ? new Date(f.desde.getTime() + 5 * 3_600_000) : undefined,
      lt: f.hasta ? new Date(f.hasta.getTime() + DIA_MS + 5 * 3_600_000) : undefined,
    },
  };
  const [datos, total] = await Promise.all([
    prisma.eventoAuditoria.findMany({
      where,
      orderBy: { fecha: 'desc' },
      skip: (f.pagina - 1) * f.tamano,
      take: f.tamano,
      include: {
        usuario: {
          select: {
            id: true,
            correo: true,
            colaborador: { select: { nombres: true, apellidos: true } },
          },
        },
      },
    }),
    prisma.eventoAuditoria.count({ where }),
  ]);
  res.json({ datos, total, pagina: f.pagina, tamano: f.tamano });
});

/** Valores disponibles para los filtros (entidades, acciones y usuarios que aparecen). */
rutasAuditoria.get('/opciones', async (_req, res) => {
  const [entidades, acciones, usuarios] = await Promise.all([
    prisma.eventoAuditoria.groupBy({ by: ['entidad'], orderBy: { entidad: 'asc' } }),
    prisma.eventoAuditoria.groupBy({ by: ['accion'], orderBy: { accion: 'asc' } }),
    prisma.usuario.findMany({
      orderBy: { correo: 'asc' },
      select: {
        id: true,
        correo: true,
        colaborador: { select: { nombres: true, apellidos: true } },
      },
    }),
  ]);
  res.json({
    entidades: entidades.map((e) => e.entidad),
    acciones: acciones.map((a) => a.accion),
    usuarios,
  });
});
