/**
 * Experiencia de campo (/campo): interfaz para el celular, pensada para usarse con
 * una mano (RNF-02): botones de al menos 48 px y acciones principales abajo.
 */
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { Notificaciones } from '../../components/Notificaciones';
import { useSesion } from '../../hooks/useSesion';

export function PlantillaCampo() {
  const { usuario, cerrar } = useSesion();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const enInicio = pathname === '/campo' || pathname === '/campo/';

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-stone-50">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-stone-200 bg-white px-3">
        {enInicio ? (
          <img src="/favicon.svg" alt="" className="size-8" />
        ) : (
          <button
            type="button"
            onClick={() => navegar(-1)}
            className="flex size-12 items-center justify-center rounded-full text-2xl hover:bg-stone-100"
            aria-label="Volver"
          >
            ‹
          </button>
        )}
        <Link to="/campo" className="flex-1 leading-tight">
          <div className="text-base font-semibold">SIGAT</div>
          <div className="truncate text-[11px] text-stone-500">{usuario?.nombre}</div>
        </Link>
        <Notificaciones movil />
        <button
          type="button"
          onClick={() => cerrar().then(() => navegar('/login', { replace: true }))}
          className="min-h-12 rounded-md px-3 text-sm font-medium text-stone-600 hover:bg-stone-100"
        >
          Salir
        </button>
      </header>
      <main className="flex-1 px-4 py-4">
        <Outlet />
      </main>
    </div>
  );
}
