/**
 * Cliente HTTP de la API. La sesión viaja en una cookie httpOnly que el navegador
 * envía solo (credentials: 'same-origin'); el frontend nunca ve el token.
 */

export interface DetalleError {
  campo: string;
  mensaje: string;
}

export class ErrorApi extends Error {
  constructor(
    public estado: number,
    public codigo: string,
    mensaje: string,
    public detalles?: unknown,
  ) {
    super(mensaje);
  }

  /** Errores de validación agrupados por campo, para mostrarlos junto a cada input. */
  get porCampo(): Record<string, string> {
    if (!Array.isArray(this.detalles)) return {};
    return Object.fromEntries((this.detalles as DetalleError[]).map((d) => [d.campo, d.mensaje]));
  }
}

type Parametros = Record<string, string | number | boolean | null | undefined>;

export function conParametros(ruta: string, parametros?: Parametros): string {
  if (!parametros) return ruta;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `${ruta}?${s}` : ruta;
}

async function solicitar<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const esFormulario = cuerpo instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: metodo,
      credentials: 'same-origin',
      headers: cuerpo && !esFormulario ? { 'Content-Type': 'application/json' } : undefined,
      body: cuerpo ? (esFormulario ? cuerpo : JSON.stringify(cuerpo)) : undefined,
    });
  } catch {
    throw new ErrorApi(
      0,
      'SIN_CONEXION',
      'No hay conexión con el servidor. Verifique su red e intente de nuevo.',
    );
  }

  if (res.status === 204) return undefined as T;
  const datos = await res.json().catch(() => null);
  if (!res.ok) {
    const e = datos?.error;
    throw new ErrorApi(
      res.status,
      e?.codigo ?? 'ERROR',
      e?.mensaje ?? 'Ocurrió un error inesperado.',
      e?.detalles,
    );
  }
  return datos as T;
}

/**
 * Solicita un archivo (PDF de etiquetas, exportaciones a Excel o CSV) y lo descarga
 * en el navegador. Con cuerpo usa POST; sin cuerpo, GET. Devuelve el nombre del archivo.
 */
async function descargar(ruta: string, cuerpo?: unknown): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(
      0,
      'SIN_CONEXION',
      'No hay conexión con el servidor. Verifique su red e intente de nuevo.',
    );
  }
  if (!res.ok) {
    const e = (await res.json().catch(() => null))?.error;
    throw new ErrorApi(
      res.status,
      e?.codigo ?? 'ERROR',
      e?.mensaje ?? 'No fue posible generar el archivo.',
    );
  }
  const nombre =
    res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'archivo.pdf';
  const url = URL.createObjectURL(await res.blob());
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return nombre;
}

export const api = {
  get: <T>(ruta: string, parametros?: Parametros) =>
    solicitar<T>('GET', conParametros(ruta, parametros)),
  post: <T>(ruta: string, cuerpo?: unknown) => solicitar<T>('POST', ruta, cuerpo ?? {}),
  patch: <T>(ruta: string, cuerpo: unknown) => solicitar<T>('PATCH', ruta, cuerpo),
  put: <T>(ruta: string, cuerpo: unknown) => solicitar<T>('PUT', ruta, cuerpo),
  descargar,
};
