/**
 * HU-29 (RF-09, §5.6): revisión diaria de alertas.
 * Reúne mantenimientos preventivos por vencer y vencidos, garantías y contratos
 * por vencer y traslados con muchos días en tránsito; envía UN correo resumen a
 * los destinatarios configurados y crea una notificación en la aplicación para
 * cada usuario destinatario. La tarea corre a las 07:00 (America/Bogota) y el
 * administrador puede ejecutarla a mano.
 */
import cron from 'node-cron';
import { leerParametros } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { registrarEvento } from '../auditoria/auditoria.servicio.js';
import { ESTADOS_RETIRADOS } from '../activos/activos.servicio.js';
import { trasladosPendientes } from '../movimientos/movimientos.servicio.js';
import { enviarCorreo, type ResultadoCorreo } from './correo.js';
import { hoyBogota, programarPreventivosFaltantes, sumarDias } from './mantenimientos.servicio.js';

const DIA_MS = 86_400_000;
const fmt = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', dateStyle: 'medium' });
const dias = (desde: Date, hasta: Date) => Math.round((hasta.getTime() - desde.getTime()) / DIA_MS);

export interface ItemAlerta {
  titulo: string;
  detalle: string;
  enlace: string;
  dias: number;
}

export interface Alertas {
  fecha: Date;
  mantenimientosPorVencer: ItemAlerta[];
  mantenimientosVencidos: ItemAlerta[];
  garantias: ItemAlerta[];
  contratos: ItemAlerta[];
  traslados: ItemAlerta[];
  total: number;
}

export async function calcularAlertas(): Promise<Alertas> {
  const hoy = hoyBogota();
  const p = await leerParametros(prisma, [
    'ALERTA_MANTENIMIENTO_DIAS',
    'ALERTA_GARANTIA_DIAS',
    'ALERTA_CONTRATO_DIAS',
    'ALERTA_TRANSITO_DIAS',
  ]);
  const vigente = { estado: { notIn: ESTADOS_RETIRADOS } };

  const [preventivos, garantias, contratos, traslados] = await Promise.all([
    prisma.mantenimiento.findMany({
      where: {
        tipo: 'PREVENTIVO',
        estado: 'PROGRAMADO',
        fechaProgramada: { lte: sumarDias(hoy, Number(p.ALERTA_MANTENIMIENTO_DIAS)) },
        activo: vigente,
      },
      orderBy: { fechaProgramada: 'asc' },
      select: {
        fechaProgramada: true,
        activo: {
          select: {
            id: true,
            codigo: true,
            marca: true,
            modelo: true,
            sede: { select: { nombre: true } },
          },
        },
      },
    }),
    prisma.activo.findMany({
      where: {
        ...vigente,
        fechaFinGarantia: { gte: hoy, lte: sumarDias(hoy, Number(p.ALERTA_GARANTIA_DIAS)) },
      },
      orderBy: { fechaFinGarantia: 'asc' },
      select: { id: true, codigo: true, marca: true, modelo: true, fechaFinGarantia: true },
    }),
    prisma.contratoArrendamiento.findMany({
      where: {
        activo: true,
        fechaFin: { gte: hoy, lte: sumarDias(hoy, Number(p.ALERTA_CONTRATO_DIAS)) },
      },
      orderBy: { fechaFin: 'asc' },
      select: {
        id: true,
        numero: true,
        fechaFin: true,
        proveedor: { select: { razonSocial: true } },
        _count: { select: { activos: { where: vigente } } },
      },
    }),
    trasladosPendientes(),
  ]);

  const item = (titulo: string, detalle: string, enlace: string, d: number): ItemAlerta => ({
    titulo,
    detalle,
    enlace,
    dias: d,
  });
  const mantenimiento = (m: (typeof preventivos)[number]) =>
    item(
      m.activo.codigo,
      `${m.activo.marca} ${m.activo.modelo} · ${m.activo.sede.nombre} · programado para el ${fmt.format(m.fechaProgramada!)}`,
      `/admin/activos/${m.activo.id}`,
      dias(hoy, m.fechaProgramada!),
    );

  const alertas: Omit<Alertas, 'total'> = {
    fecha: hoy,
    mantenimientosPorVencer: preventivos
      .filter((m) => m.fechaProgramada! >= hoy)
      .map(mantenimiento),
    mantenimientosVencidos: preventivos.filter((m) => m.fechaProgramada! < hoy).map(mantenimiento),
    garantias: garantias.map((a) =>
      item(
        a.codigo,
        `${a.marca} ${a.modelo} · la garantía vence el ${fmt.format(a.fechaFinGarantia!)}`,
        `/admin/activos/${a.id}`,
        dias(hoy, a.fechaFinGarantia!),
      ),
    ),
    contratos: contratos.map((c) =>
      item(
        c.numero,
        `${c.proveedor.razonSocial} · ${c._count.activos} equipos · vence el ${fmt.format(c.fechaFin)}`,
        `/admin/contratos/${c.id}`,
        dias(hoy, c.fechaFin),
      ),
    ),
    traslados: traslados
      .filter((t) => t.diasEnTransito >= Number(p.ALERTA_TRANSITO_DIAS))
      .map((t) =>
        item(
          t.activo.codigo,
          `${t.sedeOrigen?.nombre ?? '—'} → ${t.sedeDestino?.nombre ?? '—'} · ${t.diasEnTransito} días en tránsito`,
          `/admin/activos/${t.activo.id}`,
          t.diasEnTransito,
        ),
      ),
  };
  const total =
    alertas.mantenimientosPorVencer.length +
    alertas.mantenimientosVencidos.length +
    alertas.garantias.length +
    alertas.contratos.length +
    alertas.traslados.length;
  return { ...alertas, total };
}

const SECCIONES: { clave: keyof Omit<Alertas, 'fecha' | 'total'>; titulo: string }[] = [
  { clave: 'mantenimientosVencidos', titulo: 'Mantenimientos preventivos vencidos' },
  { clave: 'mantenimientosPorVencer', titulo: 'Mantenimientos preventivos por vencer' },
  { clave: 'garantias', titulo: 'Garantías por vencer' },
  { clave: 'contratos', titulo: 'Contratos de arrendamiento por vencer' },
  { clave: 'traslados', titulo: 'Traslados demorados en tránsito' },
];

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function resumenCorto(a: Alertas) {
  const partes = SECCIONES.filter((s) => a[s.clave].length).map(
    (s) => `${a[s.clave].length} ${s.titulo.toLowerCase()}`,
  );
  return partes.length ? partes.join(' · ') : 'Sin pendientes para hoy.';
}

export function componerCorreo(a: Alertas, urlPublica: string) {
  const asunto = `SIGAT · Alertas del ${fmt.format(a.fecha)} (${a.total} pendientes)`;
  const MAX = 50;
  const html = [
    `<div style="font-family:Segoe UI,Arial,sans-serif;color:#1f2937;max-width:720px">`,
    `<h2 style="color:#0f766e;margin-bottom:4px">SIGAT · Resumen diario de alertas</h2>`,
    `<p style="margin-top:0;color:#6b7280">Distribuciones Altovalle S.A.S. · ${fmt.format(a.fecha)}</p>`,
    a.total === 0 ? '<p>No hay pendientes para hoy.</p>' : '',
    ...SECCIONES.filter((s) => a[s.clave].length).map((s) => {
      const items = a[s.clave];
      const filas = items
        .slice(0, MAX)
        .map(
          (i) =>
            `<tr><td style="padding:4px 8px;border-bottom:1px solid #e5e7eb"><a href="${escapar(urlPublica + i.enlace)}">${escapar(i.titulo)}</a></td>` +
            `<td style="padding:4px 8px;border-bottom:1px solid #e5e7eb">${escapar(i.detalle)}</td></tr>`,
        )
        .join('');
      const mas = items.length > MAX ? `<p>… y ${items.length - MAX} más en SIGAT.</p>` : '';
      return `<h3 style="margin-bottom:4px">${s.titulo} (${items.length})</h3><table style="border-collapse:collapse;font-size:14px">${filas}</table>${mas}`;
    }),
    `<p style="margin-top:24px;font-size:12px;color:#6b7280">Correo automático de SIGAT. Los días de anticipación y los destinatarios se configuran en los parámetros del sistema.</p>`,
    `</div>`,
  ].join('');
  const texto = [
    `SIGAT · Resumen diario de alertas · ${fmt.format(a.fecha)}`,
    '',
    ...SECCIONES.filter((s) => a[s.clave].length).flatMap((s) => [
      `${s.titulo} (${a[s.clave].length})`,
      ...a[s.clave].slice(0, MAX).map((i) => `- ${i.titulo}: ${i.detalle}`),
      '',
    ]),
    a.total === 0 ? 'No hay pendientes para hoy.' : '',
  ].join('\n');
  return { asunto, html, texto };
}

export interface ResultadoRevision {
  fecha: Date;
  preventivosProgramados: number;
  alertas: Alertas;
  correo: ResultadoCorreo;
  notificaciones: number;
}

/** Ejecuta la revisión completa: programa preventivos faltantes, envía el correo y notifica. */
export async function ejecutarRevisionAlertas(
  usuarioId: string | null = null,
  ip: string | null = null,
): Promise<ResultadoRevision> {
  const preventivosProgramados = await programarPreventivosFaltantes();
  const alertas = await calcularAlertas();
  const { DESTINATARIOS_ALERTAS, URL_PUBLICA } = await leerParametros(prisma, [
    'DESTINATARIOS_ALERTAS',
    'URL_PUBLICA',
  ]);
  const destinatarios = String(DESTINATARIOS_ALERTAS)
    .split(/[,;\s]+/)
    .map((c) => c.trim().toLowerCase())
    .filter((c) => c.includes('@'));

  const { asunto, html, texto } = componerCorreo(alertas, String(URL_PUBLICA).replace(/\/$/, ''));
  const correo = destinatarios.length
    ? await enviarCorreo({ para: destinatarios, asunto, html, texto })
    : { enviado: false, destinatarios: [], error: 'No hay destinatarios configurados.' };

  const usuarios = await prisma.usuario.findMany({
    where: { activo: true, correo: { in: destinatarios } },
    select: { id: true },
  });
  const mensaje = `Alertas del día: ${resumenCorto(alertas)}`;
  await prisma.$transaction(async (tx) => {
    if (usuarios.length) {
      await tx.notificacion.createMany({
        data: usuarios.map((u) => ({
          usuarioId: u.id,
          tipo: 'ALERTAS_DIARIAS',
          mensaje,
          enlace: '/admin/mantenimientos',
        })),
      });
    }
    await registrarEvento(tx, {
      usuarioId,
      ip,
      accion: 'CREAR',
      entidad: 'RevisionAlertas',
      nuevos: {
        origen: usuarioId ? 'manual' : 'tarea programada 07:00',
        total: alertas.total,
        preventivosProgramados,
        correoEnviado: correo.enviado,
        destinatarios,
        archivo: correo.archivo ?? null,
      },
    });
  });
  return {
    fecha: alertas.fecha,
    preventivosProgramados,
    alertas,
    correo,
    notificaciones: usuarios.length,
  };
}

/** Programa la tarea diaria de las 07:00 en la zona horaria de Colombia. */
export function programarTareaDiaria() {
  return cron.schedule(
    '0 7 * * *',
    async () => {
      try {
        const r = await ejecutarRevisionAlertas();
        console.log(
          `[alertas] ${r.alertas.total} pendientes; correo ${r.correo.enviado ? 'enviado' : `guardado en storage/${r.correo.archivo}`}`,
        );
      } catch (e) {
        console.error('[alertas] Falló la revisión diaria:', e);
      }
    },
    { timezone: 'America/Bogota', name: 'alertas-diarias' },
  );
}
