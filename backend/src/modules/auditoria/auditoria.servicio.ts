import type { Request } from 'express';
import type { Db } from '../../shared/prisma.js';
import { aJson } from '../../shared/validar.js';

/** Acciones que se registran en la bitácora (RF-13). */
export type AccionAuditoria =
  | 'CREAR'
  | 'ACTUALIZAR'
  | 'ELIMINAR_LOGICO'
  | 'INICIAR_SESION'
  | 'INICIO_SESION_FALLIDO'
  | 'CERRAR_SESION'
  | 'CAMBIAR_CONTRASENA'
  | 'IMPORTAR'
  | 'EXPORTAR';

export interface DatosEvento {
  usuarioId?: string | null;
  accion: AccionAuditoria;
  entidad: string;
  entidadId?: string | null;
  anteriores?: unknown;
  nuevos?: unknown;
  ip?: string | null;
}

/** Campos que nunca deben quedar en la bitácora. */
const CAMPOS_SENSIBLES = new Set(['hashContrasena', 'contrasena']);
/** Campos técnicos que no aportan al comparar cambios. */
const CAMPOS_IGNORADOS = new Set(['creadoEn', 'actualizadoEn']);

function limpiar(valor: unknown): unknown {
  const plano = aJson(valor);
  if (plano && typeof plano === 'object' && !Array.isArray(plano)) {
    return Object.fromEntries(
      Object.entries(plano).filter(([k]) => !CAMPOS_SENSIBLES.has(k) && !CAMPOS_IGNORADOS.has(k)),
    );
  }
  return plano;
}

/** Inserta un evento en la bitácora. Solo existe esta operación: no hay editar ni borrar. */
export async function registrarEvento(db: Db, evento: DatosEvento) {
  await db.eventoAuditoria.create({
    data: {
      usuarioId: evento.usuarioId ?? null,
      accion: evento.accion,
      entidad: evento.entidad,
      entidadId: evento.entidadId ?? null,
      valoresAnteriores: (limpiar(evento.anteriores) ?? undefined) as object | undefined,
      valoresNuevos: (limpiar(evento.nuevos) ?? undefined) as object | undefined,
      ip: evento.ip ?? null,
    },
  });
}

/**
 * Compara dos versiones de un registro y devuelve solo los campos que cambiaron,
 * para guardar en la bitácora los valores anteriores y los nuevos.
 */
export function diferencias(
  antes: Record<string, unknown>,
  despues: Record<string, unknown>,
): { anteriores: Record<string, unknown>; nuevos: Record<string, unknown> } {
  const a = limpiar(antes) as Record<string, unknown>;
  const d = limpiar(despues) as Record<string, unknown>;
  const anteriores: Record<string, unknown> = {};
  const nuevos: Record<string, unknown> = {};
  for (const clave of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (JSON.stringify(a[clave]) !== JSON.stringify(d[clave])) {
      anteriores[clave] = a[clave] ?? null;
      nuevos[clave] = d[clave] ?? null;
    }
  }
  return { anteriores, nuevos };
}

/** Datos del contexto HTTP que acompañan cada evento. */
export function contexto(req: Request) {
  return { usuarioId: req.usuario?.id ?? null, ip: req.ip ?? null };
}
