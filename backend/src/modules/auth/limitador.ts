/**
 * Límite de intentos de inicio de sesión (HU-01, RNF-01): 5 intentos fallidos
 * en 15 minutos bloquean temporalmente la cuenta. La clave es el correo, así el
 * bloqueo no revela si la cuenta existe. Se guarda en memoria del servidor: si
 * el servidor se reinicia, los contadores vuelven a cero (aceptable para una
 * sola instancia; ver manual técnico).
 */
export class LimitadorIntentos {
  private fallos = new Map<string, number[]>();

  constructor(
    private maxIntentos = 5,
    private ventanaMs = 15 * 60 * 1000,
    private ahora: () => number = Date.now,
  ) {}

  private recientes(clave: string): number[] {
    const limite = this.ahora() - this.ventanaMs;
    const lista = (this.fallos.get(clave) ?? []).filter((t) => t > limite);
    if (lista.length) this.fallos.set(clave, lista);
    else this.fallos.delete(clave);
    return lista;
  }

  /** Minutos que faltan para desbloquear, o 0 si la clave no está bloqueada. */
  minutosBloqueo(clave: string): number {
    const lista = this.recientes(clave);
    if (lista.length < this.maxIntentos) return 0;
    const desbloqueo = lista[lista.length - this.maxIntentos] + this.ventanaMs;
    return Math.max(1, Math.ceil((desbloqueo - this.ahora()) / 60000));
  }

  registrarFallo(clave: string) {
    this.fallos.set(clave, [...this.recientes(clave), this.ahora()]);
  }

  reiniciar(clave?: string) {
    if (clave) this.fallos.delete(clave);
    else this.fallos.clear();
  }
}

export const limitadorLogin = new LimitadorIntentos();
