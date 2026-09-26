import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { SesionListado, TrasladoPendiente } from '../../api/tipos';
import { useSesion } from '../../hooks/useSesion';

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** HU-15: ofrece instalar SIGAT como aplicación (PWA) cuando el navegador lo permite. */
function useInstalacion() {
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const instalada =
    typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
  useEffect(() => {
    const guardar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
    };
    window.addEventListener('beforeinstallprompt', guardar);
    return () => window.removeEventListener('beforeinstallprompt', guardar);
  }, []);
  const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return { evento, instalada, esIos, limpiar: () => setEvento(null) };
}

// Inicio de campo: desde aquí, escanear un activo requiere un toque (RNF-02: máximo 3).
export default function InicioCampo() {
  const { usuario, puede } = useSesion();
  const instalacion = useInstalacion();
  const traslados = useQuery({
    queryKey: ['traslados-pendientes'],
    queryFn: () => api.get<TrasladoPendiente[]>('/movimientos/traslados-pendientes'),
  });
  const verificaciones = useQuery({
    queryKey: ['verificaciones', 'mias-abiertas'],
    queryFn: () =>
      api.get<SesionListado[]>('/verificaciones', { estado: 'ABIERTA', participante: 'yo' }),
    enabled: puede('verificaciones:ejecutar'),
  });

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Hola, {usuario?.nombre.split(' ')[0]}</h1>
        <p className="text-sm text-stone-600">
          Escanee la etiqueta QR de un equipo para ver su hoja de vida.
        </p>
      </div>

      {verificaciones.data?.map((s) => (
        <Link
          key={s.id}
          to={`/campo/verificacion/${s.id}`}
          className="tarjeta flex min-h-16 items-center justify-between gap-3 border-amber-300 bg-amber-50 p-4"
        >
          <div>
            <div className="font-semibold text-amber-900">Verificación en curso</div>
            <div className="text-sm text-amber-800">
              {s.sede.nombre} · {s._count.lecturas} lecturas
            </div>
          </div>
          <span className="text-2xl text-amber-800" aria-hidden>
            ›
          </span>
        </Link>
      ))}

      {(traslados.data?.length ?? 0) > 0 && (
        <Link
          to="/campo/traslados"
          className="tarjeta flex min-h-16 items-center justify-between gap-3 border-violet-300 bg-violet-50 p-4"
        >
          <div>
            <div className="font-semibold text-violet-900">Traslados por recibir</div>
            <div className="text-sm text-violet-800">
              {traslados.data!.length} equipo(s) en tránsito
            </div>
          </div>
          <span className="text-2xl text-violet-800" aria-hidden>
            ›
          </span>
        </Link>
      )}

      {instalacion.evento && !instalacion.instalada && (
        <button
          type="button"
          className="tarjeta min-h-14 p-4 text-left text-sm"
          onClick={async () => {
            await instalacion.evento!.prompt();
            instalacion.limpiar();
          }}
        >
          <span className="font-semibold text-acento-800">Instalar SIGAT en este celular</span>
          <span className="block text-stone-600">
            Ábrala como una aplicación, desde el ícono en su pantalla de inicio.
          </span>
        </button>
      )}
      {instalacion.esIos && !instalacion.instalada && (
        <p className="tarjeta p-4 text-sm text-stone-600">
          Para instalar SIGAT en el iPhone: en Safari toque <strong>Compartir</strong> y luego{' '}
          <strong>Agregar a inicio</strong>.
        </p>
      )}

      <div className="mt-auto space-y-3 pb-2">
        <Link
          to="/campo/escanear"
          className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl bg-acento-700 text-white shadow-md active:bg-acento-800"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10" />
          </svg>
          <span className="text-xl font-semibold">Escanear</span>
        </Link>
        {puede('verificaciones:ejecutar') && (
          <Link
            to="/admin/verificaciones"
            className="flex min-h-14 items-center justify-center rounded-xl bg-white text-base font-medium text-stone-800 ring-1 ring-stone-300"
          >
            Verificaciones de inventario
          </Link>
        )}
        <Link
          to="/admin"
          className="flex min-h-12 items-center justify-center text-sm text-stone-600"
        >
          Ir a la versión de escritorio
        </Link>
      </div>
    </div>
  );
}
