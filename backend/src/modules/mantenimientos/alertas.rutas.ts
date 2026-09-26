/**
 * HU-29: alertas y notificaciones en la aplicación.
 * GET  /alertas                   pendientes de hoy (sin enviar nada)
 * POST /alertas/ejecutar          «Ejecutar revisión de alertas ahora» (solo ADMIN)
 * GET  /notificaciones            notificaciones del usuario en sesión
 * POST /notificaciones/:id/leida  marca una como leída
 * POST /notificaciones/leidas     marca todas como leídas
 */
import { Router } from 'express';
import { noEncontrado } from '../../shared/errores.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { uuid } from '../../shared/validar.js';
import { contexto } from '../auditoria/auditoria.servicio.js';
import { calcularAlertas, ejecutarRevisionAlertas } from './alertas.servicio.js';

export const rutasAlertas = Router();
rutasAlertas.use(requiereSesion);

rutasAlertas.get('/', requierePermiso('activos:ver'), async (_req, res) => {
  res.json(await calcularAlertas());
});

// La revisión manual es una función de configuración del sistema: solo ADMIN (§5.6).
rutasAlertas.post('/ejecutar', requierePermiso('parametros:editar'), async (req, res) => {
  const { ip } = contexto(req);
  res.json(await ejecutarRevisionAlertas(req.usuario!.id, ip));
});

export const rutasNotificaciones = Router();
rutasNotificaciones.use(requiereSesion);

rutasNotificaciones.get('/', async (req, res) => {
  const usuarioId = req.usuario!.id;
  const [datos, noLeidas] = await Promise.all([
    prisma.notificacion.findMany({
      where: { usuarioId },
      orderBy: { fecha: 'desc' },
      take: 20,
    }),
    prisma.notificacion.count({ where: { usuarioId, leida: false } }),
  ]);
  res.json({ datos, noLeidas });
});

rutasNotificaciones.post('/leidas', async (req, res) => {
  const { count } = await prisma.notificacion.updateMany({
    where: { usuarioId: req.usuario!.id, leida: false },
    data: { leida: true },
  });
  res.json({ marcadas: count });
});

rutasNotificaciones.post('/:id/leida', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const n = await prisma.notificacion.findFirst({ where: { id, usuarioId: req.usuario!.id } });
  if (!n) throw noEncontrado('La notificación no existe.');
  res.json(await prisma.notificacion.update({ where: { id }, data: { leida: true } }));
});
