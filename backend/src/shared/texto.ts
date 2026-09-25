/** Utilidades para comparar textos escritos a mano (importación del inventario heredado). */

/** Quita tildes, pasa a minúsculas y colapsa espacios: "  ITAGÜÍ " → "itagui". */
export function normalizarTexto(texto: unknown): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function palabras(texto: unknown): string[] {
  return normalizarTexto(texto).split(' ').filter(Boolean);
}

/** Distancia de Levenshtein: número mínimo de ediciones para convertir a en b. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = fila[j];
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = temp;
    }
  }
  return fila[b.length];
}

/** Similitud entre dos palabras de 0 a 1 (1 = iguales). */
export function similitudPalabra(a: string, b: string): number {
  const largo = Math.max(a.length, b.length);
  return largo === 0 ? 1 : 1 - levenshtein(a, b) / largo;
}

/**
 * Similitud entre dos nombres completos de 0 a 1, sin importar el orden de las
 * palabras. Cada palabra se empareja con la más parecida del otro nombre (se
 * aceptan errores de digitación) y se penalizan las palabras que sobran o faltan.
 *   "Juan Carlos Pérez Gómez" vs "PEREZ GOMEZ JUAN CARLOS" → 1
 *   "Juan Carlos Pérez Gómez" vs "Juan Peres"               → ≈ 0,63
 */
export function similitudNombres(a: string, b: string): number {
  const pa = palabras(a);
  const pb = palabras(b);
  if (!pa.length || !pb.length) return 0;
  const disponibles = [...pb];
  let suma = 0;
  for (const p of pa) {
    let mejor = 0;
    let indice = -1;
    disponibles.forEach((q, i) => {
      const s = similitudPalabra(p, q);
      if (s > mejor) {
        mejor = s;
        indice = i;
      }
    });
    // Solo cuenta como coincidencia si las palabras se parecen bastante.
    if (mejor >= 0.75) {
      suma += mejor;
      disponibles.splice(indice, 1);
    }
  }
  return (2 * suma) / (pa.length + pb.length);
}
