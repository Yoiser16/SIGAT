import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

/** Error de negocio con código HTTP y mensaje en español para el usuario. */
export class ErrorApp extends Error {
  constructor(
    public estado: number,
    public codigo: string,
    mensaje: string,
    public detalles?: unknown,
  ) {
    super(mensaje);
  }
}

export const noEncontrado = (mensaje: string) => new ErrorApp(404, 'NO_ENCONTRADO', mensaje);
export const conflicto = (mensaje: string, codigo = 'CONFLICTO') =>
  new ErrorApp(409, codigo, mensaje);
export const solicitudInvalida = (mensaje: string, detalles?: unknown) =>
  new ErrorApp(400, 'SOLICITUD_INVALIDA', mensaje, detalles);

export const rutaNoEncontrada: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado.' } });
};

const NOMBRES_CAMPO: Record<string, string> = {
  serie: 'serie',
  documento: 'documento',
  correo: 'correo',
  codigo: 'código',
  prefijo: 'prefijo',
  nombre: 'nombre',
  colaboradorId: 'colaborador',
  sedeId: 'sede',
  movimientoId: 'movimiento (el acta ya fue firmada)',
  nit: 'NIT',
  numero: 'número',
};

/**
 * Campos de la restricción única que falló. Con el adaptador de PostgreSQL, Prisma
 * informa el índice ("Colaborador_documento_key") en lugar de la lista de campos.
 */
function camposUnicos(err: InstanceType<typeof Prisma.PrismaClientKnownRequestError>): string[] {
  const meta = err.meta as
    | {
        target?: string[] | string;
        modelName?: string;
        driverAdapterError?: {
          cause?: { table?: string; constraint?: { fields?: string[]; index?: string } };
        };
      }
    | undefined;
  const causa = meta?.driverAdapterError?.cause;
  if (causa?.constraint?.fields) return causa.constraint.fields.map((c) => c.replaceAll('"', ''));
  if (causa?.constraint?.index) {
    const tabla = causa.table ?? meta?.modelName ?? '';
    return causa.constraint.index
      .replace(new RegExp(`^${tabla}_`), '')
      .replace(/_key$/, '')
      .split('_');
  }
  const destino = meta?.target ?? [];
  return Array.isArray(destino) ? destino : [destino];
}

export const manejadorErrores: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ErrorApp) {
    res.status(err.estado).json({
      error: { codigo: err.codigo, mensaje: err.message, detalles: err.detalles },
    });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Los datos enviados no son válidos.',
        detalles: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
      },
    });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const campos = camposUnicos(err).map((c) => NOMBRES_CAMPO[c] ?? c);
    res.status(409).json({
      error: {
        codigo: 'DUPLICADO',
        mensaje: `Ya existe un registro con el mismo valor en: ${campos.join(', ') || 'un campo único'}.`,
      },
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: { codigo: 'JSON_INVALIDO', mensaje: 'El cuerpo de la solicitud no es JSON válido.' },
    });
    return;
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: { codigo: 'ARCHIVO_GRANDE', mensaje: 'El archivo supera el tamaño máximo permitido.' },
    });
    return;
  }
  console.error(err);
  res.status(500).json({
    error: {
      codigo: 'ERROR_INTERNO',
      mensaje: 'Ocurrió un error inesperado. Intente de nuevo o contacte a TI.',
    },
  });
};
