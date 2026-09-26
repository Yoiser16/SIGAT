/**
 * HU-39 (RF-09): parámetros de configuración (tolerancia, anticipación de alertas,
 * destinatarios, URL pública y márgenes de etiquetas). Solo ADMIN.
 */
import { Router } from 'express';
import { ZodError } from 'zod';
import { solicitudInvalida } from '../../shared/errores.js';
import { PARAMETROS, validarParametro, type ClaveParametro } from '../../shared/parametros.js';
import { prisma } from '../../shared/prisma.js';
import { requierePermiso, requiereSesion } from '../../shared/sesion.js';
import { z } from '../../shared/validar.js';
import { contexto, registrarEvento } from '../auditoria/auditoria.servicio.js';

export const rutasParametros = Router();
rutasParametros.use(requiereSesion, requierePermiso('parametros:editar'));

const CLAVES = Object.keys(PARAMETROS) as ClaveParametro[];

rutasParametros.get('/', async (_req, res) => {
  const filas = await prisma.parametro.findMany();
  res.json(
    CLAVES.map((clave) => {
      const p = PARAMETROS[clave];
      return {
        clave,
        grupo: p.grupo,
        etiqueta: p.etiqueta,
        descripcion: p.descripcion,
        valor: filas.find((f) => f.clave === clave)?.valor ?? p.porDefecto(),
        porDefecto: p.porDefecto(),
        tipo: typeof p.porDefecto() === 'number' ? 'numero' : 'texto',
      };
    }),
  );
});

rutasParametros.put('/', async (req, res) => {
  const { valores } = z.object({ valores: z.record(z.string(), z.unknown()) }).parse(req.body);
  const desconocidas = Object.keys(valores).filter((c) => !(c in PARAMETROS));
  if (desconocidas.length) {
    throw solicitudInvalida(`Parámetros desconocidos: ${desconocidas.join(', ')}.`);
  }

  // Se validan todos antes de guardar: o se guardan todos o ninguno.
  const detalles: { campo: string; mensaje: string }[] = [];
  const nuevos = new Map<ClaveParametro, string | number>();
  for (const [clave, valor] of Object.entries(valores) as [ClaveParametro, unknown][]) {
    try {
      nuevos.set(clave, validarParametro(clave, valor));
    } catch (e) {
      if (!(e instanceof ZodError)) throw e;
      detalles.push({ campo: clave, mensaje: e.issues[0]?.message ?? 'Valor no válido.' });
    }
  }
  if (detalles.length) {
    throw solicitudInvalida('Revise los valores marcados.', detalles);
  }

  const actuales = await prisma.parametro.findMany({
    where: { clave: { in: [...nuevos.keys()] } },
  });
  const anteriores: Record<string, unknown> = {};
  const cambiados: Record<string, unknown> = {};
  for (const [clave, valor] of nuevos) {
    const antes = actuales.find((f) => f.clave === clave)?.valor ?? PARAMETROS[clave].porDefecto();
    if (JSON.stringify(antes) !== JSON.stringify(valor)) {
      anteriores[clave] = antes;
      cambiados[clave] = valor;
    }
  }

  if (Object.keys(cambiados).length) {
    await prisma.$transaction(async (tx) => {
      for (const [clave, valor] of Object.entries(cambiados) as [
        ClaveParametro,
        string | number,
      ][]) {
        await tx.parametro.upsert({
          where: { clave },
          update: { valor },
          create: { clave, valor, descripcion: PARAMETROS[clave].descripcion },
        });
      }
      await registrarEvento(tx, {
        ...contexto(req),
        accion: 'ACTUALIZAR',
        entidad: 'Parametro',
        anteriores,
        nuevos: cambiados,
      });
    });
  }
  res.json({ cambiados: Object.keys(cambiados) });
});
