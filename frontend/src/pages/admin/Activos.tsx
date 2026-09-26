import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BotonesExportar } from '../../components/BotonesExportar';
import { api, ErrorApi } from '../../api/cliente';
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

  // HU-11: impresión de etiquetas QR de los seleccionados o de todo el filtro.
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [posicion, setPosicion] = useState(1);
  const etiquetas = useMutation({
    mutationFn: (cuerpo: object) =>
      api.descargar('/etiquetas/pdf', { ...cuerpo, posicionInicial: posicion }),
  });
  const filtrosActivos = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v));
  const alternar = (id: string) =>
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const idsPagina = consulta.data?.datos.map((a) => a.id) ?? [];
  const paginaSeleccionada = idsPagina.length > 0 && idsPagina.every((id) => seleccion.has(id));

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
          <>
            <BotonesExportar
              ruta="/exportar/activos"
              filtros={Object.fromEntries(Object.entries(filtros).filter(([k]) => k !== 'pagina'))}
            />
            {puede('activos:editar') && (
              <>
                <Link to="/admin/importar">
                  <Boton variante="secundario">Importar inventario</Boton>
                </Link>
                <Link to="/admin/activos/nuevo">
                  <Boton>Registrar activo</Boton>
                </Link>
              </>
            )}
          </>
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

      {puede('etiquetas:generar') && consulta.data && consulta.data.total > 0 && (
        <div className="tarjeta mb-4 flex flex-wrap items-center gap-3 p-3 text-sm">
          <span className="font-medium text-stone-700">Etiquetas QR:</span>
          <Boton
            variante="secundario"
            disabled={!seleccion.size}
            cargando={etiquetas.isPending}
            onClick={() => etiquetas.mutate({ ids: [...seleccion] })}
          >
            Imprimir seleccionados ({seleccion.size})
          </Boton>
          <Boton
            variante="secundario"
            cargando={etiquetas.isPending}
            disabled={consulta.data.total > 1000}
            onClick={() => etiquetas.mutate({ filtros: filtrosActivos })}
            title={
              consulta.data.total > 1000
                ? 'Aplique filtros: máximo 1.000 etiquetas por archivo'
                : undefined
            }
          >
            Imprimir todo el resultado ({consulta.data.total.toLocaleString('es-CO')})
          </Boton>
          <label className="flex items-center gap-2 text-stone-600">
            Empezar en la casilla
            <select
              className="campo-texto w-20"
              value={posicion}
              onChange={(e) => setPosicion(Number(e.target.value))}
              aria-label="Casilla inicial de la hoja de etiquetas"
            >
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
            <span className="text-xs text-stone-500">(hoja carta de 30 etiquetas)</span>
          </label>
          {seleccion.size > 0 && (
            <button
              type="button"
              className="text-xs text-acento-700 hover:underline"
              onClick={() => setSeleccion(new Set())}
            >
              Quitar selección
            </button>
          )}
          {etiquetas.isError && (
            <span className="text-red-700">{(etiquetas.error as ErrorApi).message}</span>
          )}
        </div>
      )}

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
                    {puede('etiquetas:generar') && (
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          className="size-4 accent-acento-700"
                          aria-label="Seleccionar todos los de esta página"
                          checked={paginaSeleccionada}
                          onChange={() =>
                            setSeleccion((s) => {
                              const n = new Set(s);
                              idsPagina.forEach((id) =>
                                paginaSeleccionada ? n.delete(id) : n.add(id),
                              );
                              return n;
                            })
                          }
                        />
                      </th>
                    )}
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
                      {puede('etiquetas:generar') && (
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            className="size-4 accent-acento-700"
                            aria-label={`Seleccionar ${a.codigo}`}
                            checked={seleccion.has(a.id)}
                            onChange={() => alternar(a.id)}
                          />
                        </td>
                      )}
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
                      <td colSpan={7} className="px-4 py-12 text-center text-stone-500">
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
