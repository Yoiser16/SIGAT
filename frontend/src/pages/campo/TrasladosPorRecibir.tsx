import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../../api/cliente';
import type { TrasladoPendiente } from '../../api/tipos';
import { Cargando } from '../../components/ui';

// HU-23: traslados por recibir, en el celular. Se recibe desde la hoja de vida del activo.
export default function TrasladosPorRecibir() {
  const { data, isLoading } = useQuery({
    queryKey: ['traslados-pendientes'],
    queryFn: () => api.get<TrasladoPendiente[]>('/movimientos/traslados-pendientes'),
  });
  if (isLoading) return <Cargando />;
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Traslados por recibir</h1>
      <p className="text-sm text-stone-600">
        Escanee el equipo al llegar o tóquelo en la lista para confirmar la recepción.
      </p>
      {data?.map((t) => (
        <Link
          key={t.id}
          to={
            t.recepcionPendienteId
              ? `/campo/acta/${t.recepcionPendienteId}`
              : `/campo/activo/${t.activo.codigo}`
          }
          className="tarjeta flex min-h-16 items-center justify-between gap-3 p-4"
        >
          <div>
            <div className="font-mono font-bold">{t.activo.codigo}</div>
            <div className="text-sm text-stone-700">
              {t.activo.marca} {t.activo.modelo}
            </div>
            <div className="text-xs text-stone-500">
              {t.sedeOrigen?.nombre} → {t.sedeDestino?.nombre} · {t.diasEnTransito} día(s) en
              tránsito
            </div>
          </div>
          <span className="text-sm font-semibold text-acento-700">
            {t.recepcionPendienteId ? 'Firmar' : 'Recibir'} ›
          </span>
        </Link>
      ))}
      {!data?.length && (
        <p className="tarjeta p-6 text-center text-sm text-stone-500">
          No hay traslados pendientes.
        </p>
      )}
      <Link
        to="/campo/escanear"
        className="flex min-h-14 items-center justify-center rounded-xl bg-acento-700 font-semibold text-white"
      >
        Escanear equipo
      </Link>
    </div>
  );
}
