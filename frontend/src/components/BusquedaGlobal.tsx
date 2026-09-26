/**
 * Búsqueda global en la barra superior (§8): por código, serie, marca, modelo o
 * nombre o documento del responsable. Muestra resultados mientras se escribe y
 * permite resolver «¿dónde está este equipo y quién lo tiene?» en segundos (§5.8).
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/cliente';
import type { Activo, Pagina } from '../api/tipos';
import { nombreCompleto } from '../lib/formato';
import { EstadoActivoBadge } from './ui';

export function BusquedaGlobal() {
  const navegar = useNavigate();
  const id = useId();
  const [texto, setTexto] = useState('');
  const [consulta, setConsulta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setConsulta(texto.trim()), 250);
    return () => clearTimeout(t);
  }, [texto]);
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  const resultados = useQuery({
    queryKey: ['busqueda-global', consulta],
    queryFn: () =>
      api.get<Pagina<Activo>>('/activos', { q: consulta, tamano: 8, incluirRetirados: true }),
    enabled: consulta.length >= 2,
  });

  const ir = (ruta: string) => {
    setAbierto(false);
    setTexto('');
    navegar(ruta);
  };

  return (
    <div ref={ref} className="relative hidden max-w-md flex-1 md:block">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) ir(`/admin/activos?q=${encodeURIComponent(texto.trim())}`);
        }}
      >
        <input
          type="search"
          aria-label="Búsqueda global de activos"
          aria-controls={id}
          placeholder="Buscar activo por código, serie o responsable…"
          className="campo-texto"
          value={texto}
          onFocus={() => setAbierto(true)}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)}
        />
      </form>
      {abierto && consulta.length >= 2 && (
        <div
          id={id}
          className="absolute z-30 mt-1 w-full rounded-lg border border-stone-200 bg-white shadow-lg"
        >
          {resultados.isLoading ? (
            <p className="px-4 py-3 text-sm text-stone-500">Buscando…</p>
          ) : resultados.data?.datos.length ? (
            <ul>
              {resultados.data.datos.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className="block w-full px-4 py-2 text-left hover:bg-stone-50"
                    onClick={() => ir(`/admin/activos/${a.id}`)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-acento-700">
                        {a.codigo}
                      </span>
                      <EstadoActivoBadge estado={a.estado} />
                    </div>
                    <div className="text-xs text-stone-600">
                      {a.marca} {a.modelo} · {a.sede.nombre}
                      {a.area && ` · ${a.area.nombre}`}
                      {a.responsable && ` · ${nombreCompleto(a.responsable)}`}
                    </div>
                  </button>
                </li>
              ))}
              {resultados.data.total > resultados.data.datos.length && (
                <li>
                  <button
                    type="button"
                    className="block w-full border-t border-stone-100 px-4 py-2 text-left text-sm font-medium text-acento-700 hover:bg-stone-50"
                    onClick={() => ir(`/admin/activos?q=${encodeURIComponent(consulta)}`)}
                  >
                    Ver los {resultados.data.total} resultados
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-stone-500">Ningún activo coincide.</p>
          )}
        </div>
      )}
    </div>
  );
}
