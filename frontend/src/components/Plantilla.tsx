import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import type { Permiso } from '../api/tipos';
import { useSesion } from '../hooks/useSesion';
import { BusquedaGlobal } from './BusquedaGlobal';
import { Notificaciones } from './Notificaciones';
import { NOMBRES_ROL } from '../lib/formato';

interface Enlace {
  a: string;
  texto: string;
  permiso: Permiso;
  exacto?: boolean;
}

const SECCIONES: { titulo?: string; enlaces: Enlace[] }[] = [
  {
    enlaces: [
      { a: '/admin', texto: 'Inicio', permiso: 'activos:ver', exacto: true },
      { a: '/admin/tablero', texto: 'Tablero de indicadores', permiso: 'tablero:ver' },
    ],
  },
  {
    titulo: 'Inventario',
    enlaces: [
      { a: '/admin/activos', texto: 'Activos', permiso: 'activos:ver' },
      { a: '/admin/importar', texto: 'Importar inventario', permiso: 'activos:editar' },
      { a: '/admin/movimientos', texto: 'Movimientos y actas', permiso: 'activos:ver' },
      { a: '/admin/bajas', texto: 'Bajas', permiso: 'activos:ver' },
      { a: '/admin/mantenimientos', texto: 'Mantenimientos', permiso: 'activos:ver' },
      { a: '/admin/contratos', texto: 'Contratos y proveedores', permiso: 'activos:ver' },
      { a: '/admin/verificaciones', texto: 'Verificaciones', permiso: 'tablero:ver' },
      { a: '/campo', texto: 'Modo campo (celular)', permiso: 'activos:ver' },
    ],
  },
  {
    titulo: 'Catálogos',
    enlaces: [
      { a: '/admin/sedes', texto: 'Sedes y áreas', permiso: 'catalogos:ver' },
      { a: '/admin/colaboradores', texto: 'Colaboradores', permiso: 'catalogos:ver' },
      { a: '/admin/categorias', texto: 'Categorías', permiso: 'catalogos:ver' },
    ],
  },
  {
    titulo: 'Administración',
    enlaces: [
      { a: '/admin/usuarios', texto: 'Usuarios', permiso: 'usuarios:gestionar' },
      { a: '/admin/parametros', texto: 'Parámetros', permiso: 'parametros:editar' },
      { a: '/admin/bitacora', texto: 'Bitácora', permiso: 'auditoria:ver' },
    ],
  },
];

function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-8" />
      <div className="leading-tight">
        <div className="text-base font-semibold tracking-tight">SIGAT</div>
        <div className="text-[11px] text-stone-500">Distribuciones Altovalle</div>
      </div>
    </div>
  );
}

export function Plantilla() {
  const { usuario, puede, cerrar } = useSesion();
  const navegar = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);

  const salir = async () => {
    await cerrar();
    navegar('/login', { replace: true });
  };

  const menu = (
    <nav aria-label="Menú principal" className="space-y-6">
      {SECCIONES.map((s, i) => {
        const visibles = s.enlaces.filter((e) => puede(e.permiso));
        if (!visibles.length) return null;
        return (
          <div key={i}>
            {s.titulo && (
              <div className="mb-1 px-3 text-xs font-semibold tracking-wide text-stone-400 uppercase">
                {s.titulo}
              </div>
            )}
            <ul className="space-y-0.5">
              {visibles.map((e) => (
                <li key={e.a}>
                  <NavLink
                    to={e.a}
                    end={e.exacto}
                    onClick={() => setMenuAbierto(false)}
                    className={({ isActive }) =>
                      `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-acento-50 text-acento-800' : 'text-stone-700 hover:bg-stone-100'}`
                    }
                  >
                    {e.texto}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-stone-200 bg-white px-3 py-5 lg:block">
        <div className="mb-8 px-3">
          <Marca />
        </div>
        {menu}
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-stone-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              className="rounded-md p-2 hover:bg-stone-100"
              aria-label="Abrir menú"
              aria-expanded={menuAbierto}
              onClick={() => setMenuAbierto(!menuAbierto)}
            >
              <svg className="size-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                <path d="M3 5h14v1.5H3zM3 9.25h14v1.5H3zM3 13.5h14V15H3z" />
              </svg>
            </button>
            <Marca />
          </div>
          <BusquedaGlobal />
          <div className="flex items-center gap-3">
            <Notificaciones />
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-sm font-medium">{usuario?.nombre}</div>
              <div className="text-xs text-stone-500">{usuario && NOMBRES_ROL[usuario.rol]}</div>
            </div>
            <button
              type="button"
              onClick={salir}
              className="rounded-md px-3 py-2 text-sm font-medium text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50"
            >
              Cerrar sesión
            </button>
          </div>
        </header>

        {menuAbierto && (
          <div className="border-b border-stone-200 bg-white px-3 py-4 lg:hidden">{menu}</div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
