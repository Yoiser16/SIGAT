/** Patrón del código del activo dentro de un texto (URL de la etiqueta o código solo). */
export const PATRON_CODIGO = /ALT-[A-Z]{3}-\d{4,}/i;

/** Extrae el código de lo que leyó la cámara: "https://…/a/ALT-TAB-0042" → "ALT-TAB-0042". */
export function extraerCodigo(texto: string): string | null {
  return texto.match(PATRON_CODIGO)?.[0].toUpperCase() ?? null;
}

/**
 * HU-13: normaliza un código digitado a mano, tolerando formas abreviadas:
 * "alt-tab-0042", "TAB-42", "tab42" → "ALT-TAB-0042".
 */
export function normalizarCodigoDigitado(texto: string): string | null {
  const limpio = texto.trim().toUpperCase().replace(/\s+/g, '');
  const completo = extraerCodigo(limpio);
  if (completo) return completo;
  const corto = limpio.match(/^(?:ALT-?)?([A-Z]{3})-?(\d{1,4})$/);
  return corto ? `ALT-${corto[1]}-${corto[2].padStart(4, '0')}` : null;
}
