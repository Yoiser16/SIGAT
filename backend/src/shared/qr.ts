/**
 * Códigos QR de las etiquetas (§5.1). El QR contiene solo la URL del activo
 * ({URL_PUBLICA}/a/{codigo}), nunca sus datos, y usa el nivel de corrección Q
 * (tolera hasta ~25 % de la etiqueta dañada o sucia).
 */
import QRCode from 'qrcode';

export const NIVEL_CORRECCION = 'Q' as const;

/** Patrón del código del activo dentro de un texto escaneado (URL o código solo). */
export const PATRON_CODIGO = /ALT-[A-Z]{3}-\d{4,}/i;

export function urlDelActivo(urlPublica: string, codigo: string): string {
  return `${urlPublica.replace(/\/+$/, '')}/a/${codigo}`;
}

/** Extrae el código del activo de lo que leyó el escáner: "https://…/a/ALT-TAB-0042" → "ALT-TAB-0042". */
export function extraerCodigo(texto: string): string | null {
  return texto.match(PATRON_CODIGO)?.[0].toUpperCase() ?? null;
}

export function generarQrPng(texto: string, anchoPx = 300): Promise<Buffer> {
  return QRCode.toBuffer(texto, {
    errorCorrectionLevel: NIVEL_CORRECCION,
    margin: 0,
    width: anchoPx,
    type: 'png',
  });
}
