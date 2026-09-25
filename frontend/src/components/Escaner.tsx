/**
 * HU-12: escáner de etiquetas QR con la cámara del celular (html5-qrcode).
 * Usa la cámara trasera por defecto y ofrece la linterna si el dispositivo la tiene.
 */
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { useEffect, useId, useRef, useState } from 'react';

interface Props {
  /** Se llama con el texto leído (la URL de la etiqueta o el código). */
  onLectura: (texto: string) => void;
  /** En verificación se escanea sin parar; se ignora la misma etiqueta durante unos segundos. */
  continuo?: boolean;
  pausado?: boolean;
  alto?: string;
}

function mensajeError(error: unknown): string {
  const texto = String((error as Error)?.message ?? error);
  if (!window.isSecureContext) {
    return 'La cámara solo funciona con conexión segura (HTTPS). Abra SIGAT con la dirección https o digite el código abajo.';
  }
  if (/NotAllowed|Permission|denied/i.test(texto)) {
    return 'No se dio permiso para usar la cámara. Actívelo en la configuración del navegador (ícono del candado) o digite el código abajo.';
  }
  if (/NotFound|no camera|Requested device not found/i.test(texto)) {
    return 'No se encontró una cámara en este dispositivo. Digite el código abajo.';
  }
  if (/NotReadable|in use/i.test(texto)) {
    return 'La cámara está siendo usada por otra aplicación. Ciérrela e intente de nuevo.';
  }
  return 'No fue posible iniciar la cámara. Digite el código abajo.';
}

export function Escaner({
  onLectura,
  continuo = false,
  pausado = false,
  alto = 'min(60vh, 28rem)',
}: Props) {
  const id = `escaner-${useId().replace(/:/g, '')}`;
  const lector = useRef<Html5Qrcode | null>(null);
  const ultima = useRef({ texto: '', momento: 0 });
  const callback = useRef(onLectura);
  const pausa = useRef(pausado);
  // Cada instancia espera a que la anterior libere la cámara (React monta dos veces en desarrollo).
  const liberada = useRef<Promise<unknown>>(Promise.resolve());
  const [estado, setEstado] = useState<'iniciando' | 'activo' | 'error'>('iniciando');
  // Al reintentar se vuelve a crear el lector de la cámara.
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState('');
  const [linterna, setLinterna] = useState<{ disponible: boolean; encendida: boolean }>({
    disponible: false,
    encendida: false,
  });

  callback.current = onLectura;
  pausa.current = pausado;

  useEffect(() => {
    let cancelado = false;
    setEstado('iniciando');
    // Si la cámara no responde (permiso sin contestar, cámara ocupada, equipo lento),
    // se informa en vez de dejar el mensaje "Iniciando…" indefinidamente.
    const sinRespuesta = setTimeout(() => {
      if (cancelado) return;
      setEstado((e) => (e === 'iniciando' ? 'error' : e));
      setError(
        'La cámara no responde. Revise que el navegador tenga permiso para usarla y pulse Reintentar, o digite el código abajo.',
      );
    }, 12_000);
    const instancia = new Html5Qrcode(id, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      useBarCodeDetectorIfSupported: true,
      verbose: false,
    });
    lector.current = instancia;

    const alLeer = (texto: string) => {
      if (pausa.current) return;
      const ahora = Date.now();
      // Evita leer la misma etiqueta varias veces seguidas mientras sigue frente a la cámara.
      if (texto === ultima.current.texto && ahora - ultima.current.momento < 3000) return;
      ultima.current = { texto, momento: ahora };
      callback.current(texto);
      if (!continuo) void instancia.stop().catch(() => undefined);
    };

    // La espera por la instancia anterior tiene un tope: si su arranque nunca termina,
    // no debe bloquear a la nueva.
    const anterior = Promise.race([liberada.current, new Promise((r) => setTimeout(r, 2500))]);
    const arranque = anterior.then(() => {
      if (cancelado) return;
      return instancia.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: (ancho, altoVisor) => {
            const lado = Math.floor(Math.min(ancho, altoVisor) * 0.7);
            return { width: lado, height: lado };
          },
        },
        alLeer,
        () => undefined,
      );
    });
    arranque
      .then(() => {
        clearTimeout(sinRespuesta);
        if (cancelado) return;
        setEstado('activo');
        try {
          const torch = instancia.getRunningTrackCameraCapabilities().torchFeature();
          setLinterna({ disponible: torch.isSupported(), encendida: false });
        } catch {
          /* sin linterna */
        }
      })
      .catch((e) => {
        clearTimeout(sinRespuesta);
        if (!cancelado) {
          setEstado('error');
          setError(mensajeError(e));
        }
      });

    return () => {
      cancelado = true;
      clearTimeout(sinRespuesta);
      liberada.current = arranque
        .catch(() => undefined)
        .then(() => (instancia.isScanning ? instancia.stop() : undefined))
        .then(() => instancia.clear())
        .catch(() => undefined);
    };
  }, [id, continuo, intento]);

  const alternarLinterna = async () => {
    try {
      const torch = lector.current?.getRunningTrackCameraCapabilities().torchFeature();
      await torch?.apply(!linterna.encendida);
      setLinterna((l) => ({ ...l, encendida: !l.encendida }));
    } catch {
      setLinterna({ disponible: false, encendida: false });
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-xl bg-stone-900 text-white"
      style={{ minHeight: alto }}
    >
      <div
        id={id}
        className="h-full w-full [&_video]:!h-full [&_video]:w-full [&_video]:object-cover"
        aria-label="Vista de la cámara"
      />
      {estado === 'iniciando' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-stone-300">
          Iniciando la cámara…
        </div>
      )}
      {estado === 'error' && (
        <div
          role="alert"
          className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-stone-100"
        >
          <div>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setIntento((n) => n + 1)}
              className="mt-4 min-h-12 rounded-full bg-white px-5 text-sm font-semibold text-stone-900"
            >
              Reintentar
            </button>
          </div>
        </div>
      )}
      {estado === 'activo' && pausado && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900/70 text-sm">
          En pausa
        </div>
      )}
      {linterna.disponible && (
        <button
          type="button"
          onClick={alternarLinterna}
          className="absolute right-3 bottom-3 min-h-12 rounded-full bg-white/90 px-4 text-sm font-semibold text-stone-900"
          aria-pressed={linterna.encendida}
        >
          {linterna.encendida ? 'Apagar linterna' : 'Linterna'}
        </button>
      )}
    </div>
  );
}
