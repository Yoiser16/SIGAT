/** Utilidades del dispositivo: detección de celular, vibración y sonido (§5.7). */
import type { ResultadoLectura } from '../api/tipos';

/** Pantalla táctil o angosta: se prefiere la experiencia de campo (/campo). */
export function esMovil(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768;
}

export type TipoAviso = ResultadoLectura | 'REPETIDA' | 'ERROR';

const VIBRACIONES: Record<TipoAviso, number | number[]> = {
  ENCONTRADO: 80,
  ENCONTRADO_CON_DIFERENCIA: [80, 60, 80],
  OTRA_SEDE: [150, 80, 150],
  NO_REGISTRADO: [300, 100, 300],
  REPETIDA: 40,
  ERROR: [300, 100, 300],
};

const TONOS: Record<TipoAviso, { frecuencia: number; duracion: number; veces: number }> = {
  ENCONTRADO: { frecuencia: 1320, duracion: 0.09, veces: 1 },
  ENCONTRADO_CON_DIFERENCIA: { frecuencia: 990, duracion: 0.09, veces: 2 },
  OTRA_SEDE: { frecuencia: 660, duracion: 0.12, veces: 2 },
  NO_REGISTRADO: { frecuencia: 330, duracion: 0.25, veces: 1 },
  REPETIDA: { frecuencia: 880, duracion: 0.05, veces: 1 },
  ERROR: { frecuencia: 330, duracion: 0.25, veces: 1 },
};

let audio: AudioContext | null = null;

/**
 * Vibra y emite un tono distinto según el resultado de la lectura.
 * Se ejecuta después de pintar el resultado: iniciar el audio la primera vez puede
 * bloquear la página varios segundos en un equipo cargado (E2E-08, Sprint 4), y la
 * persona debe ver la tarjeta de la lectura sin esperar al sonido.
 */
export function avisar(tipo: TipoAviso) {
  if (typeof requestAnimationFrame === 'undefined') return emitirAviso(tipo);
  requestAnimationFrame(() => setTimeout(() => emitirAviso(tipo), 0));
}

function emitirAviso(tipo: TipoAviso) {
  try {
    navigator.vibrate?.(VIBRACIONES[tipo]);
  } catch {
    /* algunos navegadores (iOS) no vibran */
  }
  try {
    audio ??= new AudioContext();
    const { frecuencia, duracion, veces } = TONOS[tipo];
    for (let i = 0; i < veces; i++) {
      const inicio = audio.currentTime + i * (duracion + 0.06);
      const oscilador = audio.createOscillator();
      const volumen = audio.createGain();
      oscilador.frequency.value = frecuencia;
      volumen.gain.setValueAtTime(0.15, inicio);
      volumen.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
      oscilador.connect(volumen).connect(audio.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + duracion);
    }
  } catch {
    /* sin audio disponible */
  }
}
