import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Colaborador, Pagina } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  Insignia,
  Modal,
  Paginacion,
} from '../../components/ui';
import { useAreas, useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';
import { nombreCompleto } from '../../lib/formato';

interface Edicion {
  id?: string;
  documento: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  sedeId: string;
  areaId: string;
  correo: string;
  telefono: string;
  activo: boolean;
}

const TAMANO = 20;

// HU-04: colaboradores (documento único, área y estado laboral).
export default function Colaboradores() {
  const { puede } = useSesion();
  const gestiona = puede('colaboradores:gestionar');
  const cliente = useQueryClient();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [sedeId, setSedeId] = useState('');
  const [activo, setActivo] = useState('true');
  const [pagina, setPagina] = useState(1);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(texto.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { data: sedes } = useSedes();
  const { data: areasEdicion } = useAreas(edicion?.sedeId || undefined);
  const consulta = useQuery({
    queryKey: ['colaboradores', { q, sedeId, activo, pagina }],
    queryFn: () =>
      api.get<Pagina<Colaborador>>('/colaboradores', { q, sedeId, activo, pagina, tamano: TAMANO }),
    placeholderData: keepPreviousData,
  });

  const guardar = useMutation({
    mutationFn: ({ id, sedeId: _s, ...datos }: Edicion) =>
      id ? api.patch(`/colaboradores/${id}`, datos) : api.post('/colaboradores', datos),
    onSuccess: () => {
      setEdicion(null);
      cliente.invalidateQueries({ queryKey: ['colaboradores'] });
    },
    onError: (e) => setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', e.message)),
  });

  const abrir = (c?: Colaborador) => {
    setError(null);
    setEdicion(
      c
        ? {
            id: c.id,
            documento: c.documento,
            nombres: c.nombres,
            apellidos: c.apellidos,
            cargo: c.cargo,
            sedeId: c.area.sede.id,
            areaId: c.areaId,
            correo: c.correo ?? '',
            telefono: c.telefono ?? '',
            activo: c.activo,
          }
        : {
            documento: '',
            nombres: '',
            apellidos: '',
            cargo: '',
            sedeId: '',
            areaId: '',
            correo: '',
            telefono: '',
            activo: true,
          },
    );
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate(edicion!);
  };
  const errores = error?.porCampo ?? {};
  const set = <K extends keyof Edicion>(k: K, v: Edicion[K]) =>
    setEdicion((x) => (x ? { ...x, [k]: v } : x));

  return (
    <>
      <EncabezadoPagina
        titulo="Colaboradores"
        descripcion="Personas de la empresa que pueden tener equipos a cargo."
        acciones={gestiona && <Boton onClick={() => abrir()}>Nuevo colaborador</Boton>}
      />
      <div className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_12rem_12rem]">
        <input
          type="search"
          className="campo-texto"
          placeholder="Buscar por nombre o documento…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Buscar colaboradores"
        />
        <select
          className="campo-texto"
          value={sedeId}
          onChange={(e) => {
            setSedeId(e.target.value);
            setPagina(1);
          }}
          aria-label="Sede"
        >
          <option value="">Todas las sedes</option>
          {sedes?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
        <select
          className="campo-texto"
          value={activo}
          onChange={(e) => {
            setActivo(e.target.value);
            setPagina(1);
          }}
          aria-label="Estado laboral"
        >
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
          <option value="">Todos</option>
        </select>
      </div>

      {consulta.isLoading ? (
        <Cargando />
      ) : (
        consulta.data && (
          <div className="tarjeta overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Nombre</th>
                    <th className="px-4 py-3">Documento</th>
                    <th className="px-4 py-3">Cargo</th>
                    <th className="px-4 py-3">Área / sede</th>
                    <th className="px-4 py-3">Activos a cargo</th>
                    {gestiona && <th className="px-4 py-3" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {consulta.data.datos.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/colaboradores/${c.id}`}
                          className="font-medium text-acento-700 hover:underline"
                        >
                          {nombreCompleto(c)}
                        </Link>
                        <div className="text-xs text-stone-500">{c.correo ?? 'Sin correo'}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{c.documento}</td>
                      <td className="px-4 py-3">
                        {c.cargo}
                        {!c.activo && (
                          <Insignia className="ml-2 bg-stone-100 text-stone-600 ring-stone-500/20">
                            Inactivo
                          </Insignia>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {c.area.nombre}{' '}
                        <span className="text-xs text-stone-500">({c.area.sede.codigo})</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{c._count.activosACargo}</td>
                      {gestiona && (
                        <td className="px-4 py-3 text-right">
                          <Boton variante="fantasma" onClick={() => abrir(c)}>
                            Editar
                          </Boton>
                        </td>
                      )}
                    </tr>
                  ))}
                  {!consulta.data.datos.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-stone-500">
                        No se encontraron colaboradores.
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
              onCambiar={setPagina}
            />
          </div>
        )
      )}

      <Modal
        abierto={!!edicion}
        titulo={edicion?.id ? 'Editar colaborador' : 'Nuevo colaborador'}
        onCerrar={() => setEdicion(null)}
        ancho="max-w-2xl"
      >
        {edicion && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                etiqueta="Documento"
                obligatorio
                error={errores.documento}
                ayuda="Solo números, sin puntos."
              >
                {(p) => (
                  <input
                    {...p}
                    inputMode="numeric"
                    className="campo-texto"
                    value={edicion.documento}
                    onChange={(e) => set('documento', e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Cargo" obligatorio error={errores.cargo}>
                {(p) => (
                  <input
                    {...p}
                    className="campo-texto"
                    value={edicion.cargo}
                    onChange={(e) => set('cargo', e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Nombres" obligatorio error={errores.nombres}>
                {(p) => (
                  <input
                    {...p}
                    className="campo-texto"
                    value={edicion.nombres}
                    onChange={(e) => set('nombres', e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Apellidos" obligatorio error={errores.apellidos}>
                {(p) => (
                  <input
                    {...p}
                    className="campo-texto"
                    value={edicion.apellidos}
                    onChange={(e) => set('apellidos', e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Sede" obligatorio>
                {(p) => (
                  <select
                    {...p}
                    className="campo-texto"
                    value={edicion.sedeId}
                    onChange={(e) => setEdicion({ ...edicion, sedeId: e.target.value, areaId: '' })}
                  >
                    <option value="">Seleccione…</option>
                    {sedes?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo etiqueta="Área" obligatorio error={errores.areaId}>
                {(p) => (
                  <select
                    {...p}
                    className="campo-texto"
                    value={edicion.areaId}
                    disabled={!edicion.sedeId}
                    onChange={(e) => set('areaId', e.target.value)}
                  >
                    <option value="">Seleccione…</option>
                    {areasEdicion?.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo etiqueta="Correo" error={errores.correo}>
                {(p) => (
                  <input
                    {...p}
                    type="email"
                    className="campo-texto"
                    value={edicion.correo}
                    onChange={(e) => set('correo', e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Teléfono" error={errores.telefono}>
                {(p) => (
                  <input
                    {...p}
                    type="tel"
                    className="campo-texto"
                    value={edicion.telefono}
                    onChange={(e) => set('telefono', e.target.value)}
                  />
                )}
              </Campo>
            </div>
            {edicion.id && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-acento-700"
                  checked={edicion.activo}
                  onChange={(e) => set('activo', e.target.checked)}
                />
                Activo laboralmente (desmarque si ya no trabaja en la empresa)
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setEdicion(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardar.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
