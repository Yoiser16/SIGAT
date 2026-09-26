/** HU-29: campana de notificaciones en la aplicación (se actualiza cada minuto). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/cliente';
import type { Notificacion } from '../api/tipos';
import { formatearFechaHora } from '../lib/formato';

export function Notificaciones({ movil = false }: { movil?: boolean }) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: ['notificaciones'],
    queryFn: () => api.get<{ datos: Notificacion[]; noLeidas: number }>('/notificaciones'),
    refetchInterval: 60_000,
  });
  const marcar = useMutation({
    mutationFn: (id?: string) =>
      api.post(id ? `/notificaciones/${id}/leida` : '/notificaciones/leidas'),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['notificaciones'] }),
  });

  // Cierra el panel al hacer clic fuera.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);

  const noLeidas = data?.noLeidas ?? 0;
  const abrir = (n: Notificacion) => {
    if (!n.leida) marcar.mutate(n.id);
    setAbierto(false);
    if (n.enlace) navegar(movil ? '/campo' : n.enlace);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAbierto(!abierto)}
        aria-expanded={abierto}
        aria-label={`Notificaciones${noLeidas ? ` (${noLeidas} sin leer)` : ''}`}
        className="relative rounded-md p-2 text-stone-600 hover:bg-stone-100"
      >
        <svg
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {noLeidas > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
            {noLeidas > 9 ? '9+' : noLeidas}
          </span>
        )}
      </button>
      {abierto && (
        <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-stone-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-2">
            <span className="text-sm font-semibold">Notificaciones</span>
            {noLeidas > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-acento-700 hover:underline"
                onClick={() => marcar.mutate(undefined)}
              >
                Marcar todas como leídas
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {data?.datos.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => abrir(n)}
                  className={`block w-full px-4 py-3 text-left text-sm hover:bg-stone-50 ${n.leida ? 'text-stone-500' : 'bg-acento-50/50 text-stone-900'}`}
                >
                  <div>{n.mensaje}</div>
                  <div className="mt-0.5 text-xs text-stone-500">{formatearFechaHora(n.fecha)}</div>
                </button>
              </li>
            ))}
            {!data?.datos.length && (
              <li className="px-4 py-6 text-center text-sm text-stone-500">
                No tiene notificaciones.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
