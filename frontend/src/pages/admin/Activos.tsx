import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api/cliente';
import type { Activo, EstadoActivo, Pagina } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Cargando,
  EncabezadoPagina,
  EstadoActivoBadge,
  Insignia,
  Paginacion,
} from '../../components/ui';
import { useAreas, useCategorias, useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';
import { NOMBRES_ESTADO, nombreCompleto } from '../../lib/formato';

const FILTROS = [
  'q',
  'sedeId',
  'areaId',
  'categoriaId',
  'estado',
  'propiedad',
  'requiereRevision',
  'incluirRetirados',
] as const;
const TAMANO = 20;

// HU-07: listado de activos con filtros, búsqueda y paginación.
export default function Activos() {
  const { puede } = useSesion();
  const [parametros, setParametros] = useSearchParams();
  const filtros = Object.fromEntries(FILTROS.map((f) => [f, parametros.get(f) ?? ''])) as Record<
    (typeof FILTROS)[number],
    string
  >;
  const pagina = Number(parametros.get('pagina') ?? 1);

  // La búsqueda se aplica 300 ms después de dejar de escribir.
  const [texto, setTexto] = useState(filtros.q);
  useEffect(() => {
    const t = setTimeout(() => {
      if (texto !== filtros.q) cambiar('q', texto);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);

  const { data: sedes } = useSedes();
  const { data: areas } = useAreas(filtros.sedeId || undefined);
  const { data: categorias } = useCategorias();

  const consulta = useQuery({
    queryKey: ['activos', filtros, pagina],
    queryFn: () => api.get<Pagina<Activo>>('/activos', { ...filtros, pagina, tamano: TAMANO }),
    placeholderData: keepPreviousData,
  });

  function cambiar(clave: string, valor: string) {
    const nuevos = new URLSearchParams(parametros);
    if (valor) nuevos.set(clave, valor);
    else nuevos.delete(clave);
    if (clave === 'sedeId') nuevos.delete('areaId');
    nuevos.delete('pagina');
    setParametros(nuevos, { replace: true });
  }

  const hayFiltros = FILTROS.some((f) => filtros[f]);
  const selector = (
    clave: string,
    etiqueta: string,
    opciones: { valor: string; texto: string }[],
  ) => (
    <label className="block">
      <span className="sr-only">{etiqueta}</span>
      <select
        className="campo-texto"
        value={filtros[clave as keyof typeof filtros]}
        onChange={(e) => cambiar(clave, e.target.value)}
        aria-label={etiqueta}
      >
        <option value="">{etiqueta}: todas</option>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <EncabezadoPagina
        titulo="Activos"
        descripcion="Inventario de equipos tecnológicos de todas las sedes."
        acciones={
          puede('activos:editar') && (
            <>
              <Link to="/admin/importar">
                <Boton variante="secundario">Importar inventario</Boton>
              </Link>
              <Link to="/admin/activos/nuevo">
                <Boton>Registrar activo</Boton>
              </Link>
            </>
          )
        }
      />

      <div className="tarjeta mb-4 space-y-3 p-4">
        <input
          type="search"
          className="campo-texto"
          placeholder="Buscar por código, serie, marca, modelo o responsable (nombre o documento)…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Buscar activos"
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {selector(
            'sedeId',
            'Sede',
            (sedes ?? []).map((s) => ({ valor: s.id, texto: s.nombre })),
          )}
          {selector(
            'areaId',
            'Área',
            (areas ?? []).map((a) => ({
              valor: a.id,
              texto: filtros.sedeId ? a.nombre : `${a.nombre} (${a.sede.codigo})`,
            })),
          )}
          {selector(
            'categoriaId',
            'Categoría',
            (categorias ?? []).map((c) => ({ valor: c.id, texto: `${c.nombre} (${c.prefijo})` })),
          )}
          {selector(
            'estado',
            'Estado',
            (Object.keys(NOMBRES_ESTADO) as EstadoActivo[]).map((e) => ({
              valor: e,
              texto: NOMBRES_ESTADO[e],
            })),
          )}
          {selector('propiedad', 'Propiedad', [
            { valor: 'PROPIO', texto: 'Propio' },
            { valor: 'ARRENDADO', texto: 'Arrendado' },
          ])}
          {selector('requiereRevision', 'Revisión', [
            { valor: 'true', texto: 'Requiere revisión' },
            { valor: 'false', texto: 'Sin pendientes' },
          ])}
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              className="size-4 accent-acento-700"
              checked={filtros.incluirRetirados === 'true'}
              onChange={(e) => cambiar('incluirRetirados', e.target.checked ? 'true' : '')}
            />
            Incluir retirados (dados de baja o devueltos)
          </label>
          {hayFiltros && (
            <Boton
              variante="fantasma"
              onClick={() => {
                setTexto('');
                setParametros({}, { replace: true });
              }}
            >
              Limpiar filtros
            </Boton>
          )}
        </div>
      </div>

      {consulta.isError && <Aviso>{(consulta.error as Error).message}</Aviso>}
      {consulta.isLoading ? (
        <Cargando />
      ) : (
        consulta.data && (
          <div className="tarjeta overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Equipo</th>
                    <th className="px-4 py-3">Serie</th>
                    <th className="px-4 py-3">Sede / área</th>
                    <th className="px-4 py-3">Responsable</th>
                    <th className="px-4 py-3">Estado</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-stone-100 ${consulta.isFetching ? 'opacity-60' : ''}`}
                >
                  {consulta.data.datos.map((a) => (
                    <tr key={a.id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/admin/activos/${a.id}`}
                          className="text-acento-700 hover:underline"
                        >
                          {a.codigo}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {a.marca} {a.modelo}
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5 text-xs text-stone-500">
                          {a.categoria.nombre}
                          {a.propiedad === 'ARRENDADO' && (
                            <Insignia className="bg-indigo-50 text-indigo-700 ring-indigo-600/20">
                              Arrendado
                            </Insignia>
                          )}
                          {a.requiereRevision && (
                            <Insignia className="bg-amber-50 text-amber-800 ring-amber-600/20">
                              Requiere revisión
                            </Insignia>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {a.serie ?? <span className="text-stone-400">Sin serie</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div>{a.sede.nombre}</div>
                        <div className="text-xs text-stone-500">{a.area?.nombre ?? 'Sin área'}</div>
                      </td>
                      <td className="px-4 py-3">
                        {a.responsable ? (
                          nombreCompleto(a.responsable)
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <EstadoActivoBadge estado={a.estado} />
                      </td>
                    </tr>
                  ))}
                  {!consulta.data.datos.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-stone-500">
                        {hayFiltros
                          ? 'Ningún activo coincide con los filtros.'
                          : 'Aún no hay activos registrados. Regístrelos uno a uno o importe el inventario heredado.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Paginacion
              pagina={pagina}
              tamano={TAMANO}
              total={consulta.data.total}
              onCambiar={(p) => {
                const nuevos = new URLSearchParams(parametros);
                nuevos.set('pagina', String(p));
                setParametros(nuevos);
              }}
            />
          </div>
        )
      )}
    </>
  );
}
