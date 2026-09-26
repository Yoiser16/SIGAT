import { Link, useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Cargando, EstadoActivoBadge } from '../../components/ui';
import { AccionesActivo } from '../../components/AccionesActivo';
import { VistaHojaDeVida } from '../../components/VistaHojaDeVida';
import { useHojaDeVida } from '../../hooks/useHojaDeVida';

// HU-14: hoja de vida en el celular, tras escanear (RNF-03: menos de 2 s).
export default function HojaDeVidaMovil() {
  const { codigo } = useParams();
  const { data, isLoading, error } = useHojaDeVida(codigo!);

  if (isLoading) return <Cargando texto="Cargando la hoja de vida…" />;
  if (error || !data) {
    const noExiste = error instanceof ErrorApi && error.estado === 404;
    return (
      <div className="space-y-4">
        <div role="alert" className="tarjeta border-red-200 bg-red-50 p-5 text-red-900">
          <div className="text-lg font-semibold">
            {noExiste ? 'Activo no registrado' : 'No se pudo cargar'}
          </div>
          <p className="mt-1 text-sm">{(error as Error)?.message}</p>
        </div>
        <Link
          to="/campo/escanear"
          className="flex min-h-14 items-center justify-center rounded-xl bg-acento-700 font-semibold text-white"
        >
          Escanear otro
        </Link>
      </div>
    );
  }

  const a = data.activo;
  return (
    <div className="space-y-4 pb-24">
      <div className="tarjeta p-5">
        <h1 className="font-mono text-2xl font-bold tracking-tight">{a.codigo}</h1>
        <p className="mt-1 text-sm text-stone-700">
          {a.categoria.nombre} · {a.marca} {a.modelo}
        </p>
        <div className="mt-3">
          <EstadoActivoBadge estado={a.estado} />
        </div>
      </div>
      <AccionesActivo hoja={data} movil />
      <VistaHojaDeVida hoja={data} movil />
      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md gap-3 border-t border-stone-200 bg-white/95 p-3 backdrop-blur">
        <Link
          to="/campo/escanear"
          className="flex min-h-14 flex-1 items-center justify-center rounded-xl bg-acento-700 font-semibold text-white"
        >
          Escanear otro
        </Link>
        <Link
          to={`/admin/activos/${a.id}`}
          className="flex min-h-14 items-center justify-center rounded-xl px-4 text-sm font-medium text-stone-700 ring-1 ring-stone-300"
        >
          Escritorio
        </Link>
      </div>
    </div>
  );
}
