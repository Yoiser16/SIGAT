import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../../api/cliente';
import type { Area, Sede } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  Insignia,
  Modal,
} from '../../components/ui';
import { useAreas, useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';

type EdicionSede = Partial<Sede> & { nueva?: boolean };
type EdicionArea = { id?: string; nombre: string; sedeId: string };

// HU-03: sedes y áreas. Solo ADMIN crea y edita; los demás consultan.
export default function Sedes() {
  const { puede } = useSesion();
  const admin = puede('catalogos:administrar');
  const cliente = useQueryClient();
  const sedes = useSedes(true);
  const areas = useAreas();
  const [sede, setSede] = useState<EdicionSede | null>(null);
  const [area, setArea] = useState<EdicionArea | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  const refrescar = () => {
    cliente.invalidateQueries({ queryKey: ['sedes'] });
    cliente.invalidateQueries({ queryKey: ['areas'] });
  };
  const alFallar = (e: Error) =>
    setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', e.message));

  const guardarSede = useMutation({
    mutationFn: (s: EdicionSede) => {
      const datos = {
        codigo: s.codigo,
        nombre: s.nombre,
        direccion: s.direccion,
        ciudad: s.ciudad,
      };
      return s.nueva ? api.post('/sedes', datos) : api.patch(`/sedes/${s.id}`, datos);
    },
    onSuccess: () => {
      setSede(null);
      refrescar();
    },
    onError: alFallar,
  });

  const cambiarEstado = useMutation({
    mutationFn: (s: Sede) => api.patch(`/sedes/${s.id}`, { activa: !s.activa }),
    onSuccess: refrescar,
    onError: alFallar,
  });

  const guardarArea = useMutation({
    mutationFn: (a: EdicionArea) =>
      a.id ? api.patch(`/areas/${a.id}`, { nombre: a.nombre }) : api.post('/areas', a),
    onSuccess: () => {
      setArea(null);
      refrescar();
    },
    onError: alFallar,
  });

  if (sedes.isLoading || areas.isLoading) return <Cargando />;
  const errores = error?.porCampo ?? {};

  const enviarSede = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardarSede.mutate(sede!);
  };
  const enviarArea = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardarArea.mutate(area!);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Sedes y áreas"
        descripcion="Sedes de Distribuciones Altovalle y las áreas de cada una."
        acciones={
          admin && (
            <Boton
              onClick={() => {
                setError(null);
                setSede({ nueva: true, codigo: '', nombre: '', direccion: '', ciudad: '' });
              }}
            >
              Nueva sede
            </Boton>
          )
        }
      />
      {error && !sede && !area && (
        <div className="mb-4">
          <Aviso>{error.message}</Aviso>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {sedes.data?.map((s) => {
          const propias = (areas.data ?? []).filter((a: Area) => a.sedeId === s.id);
          return (
            <section key={s.id} className={`tarjeta p-5 ${s.activa ? '' : 'opacity-70'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-semibold">
                      {s.codigo}
                    </span>
                    <h2 className="font-semibold">{s.nombre}</h2>
                    {!s.activa && (
                      <Insignia className="bg-stone-100 text-stone-600 ring-stone-500/20">
                        Inactiva
                      </Insignia>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-stone-600">
                    {s.direccion} · {s.ciudad}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    {s._count?.activos ?? 0} activos registrados
                  </p>
                </div>
                {admin && (
                  <div className="flex shrink-0 gap-1">
                    <Boton
                      variante="fantasma"
                      onClick={() => {
                        setError(null);
                        setSede(s);
                      }}
                    >
                      Editar
                    </Boton>
                    <Boton
                      variante="fantasma"
                      onClick={() => {
                        setError(null);
                        cambiarEstado.mutate(s);
                      }}
                    >
                      {s.activa ? 'Desactivar' : 'Activar'}
                    </Boton>
                  </div>
                )}
              </div>
              <div className="mt-4 border-t border-stone-100 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-stone-700">Áreas ({propias.length})</h3>
                  {admin && (
                    <button
                      type="button"
                      className="text-sm font-medium text-acento-700 hover:underline"
                      onClick={() => {
                        setError(null);
                        setArea({ nombre: '', sedeId: s.id });
                      }}
                    >
                      + Agregar área
                    </button>
                  )}
                </div>
                <ul className="flex flex-wrap gap-2">
                  {propias.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        disabled={!admin}
                        onClick={() => {
                          setError(null);
                          setArea({ id: a.id, nombre: a.nombre, sedeId: a.sedeId });
                        }}
                        className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-700 enabled:hover:bg-stone-200"
                        title={admin ? 'Renombrar área' : undefined}
                      >
                        {a.nombre}
                        <span className="ml-1 text-xs text-stone-500">
                          · {a._count?.colaboradores ?? 0} colab.
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>

      <Modal
        abierto={!!sede}
        titulo={sede?.nueva ? 'Nueva sede' : 'Editar sede'}
        onCerrar={() => setSede(null)}
      >
        {sede && (
          <form onSubmit={enviarSede} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            <Campo
              etiqueta="Código"
              obligatorio
              error={errores.codigo}
              ayuda="3 letras, por ejemplo ITA."
            >
              {(p) => (
                <input
                  {...p}
                  maxLength={3}
                  className="campo-texto uppercase"
                  value={sede.codigo ?? ''}
                  onChange={(e) => setSede({ ...sede, codigo: e.target.value })}
                />
              )}
            </Campo>
            <Campo etiqueta="Nombre" obligatorio error={errores.nombre}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={sede.nombre ?? ''}
                  onChange={(e) => setSede({ ...sede, nombre: e.target.value })}
                />
              )}
            </Campo>
            <Campo etiqueta="Dirección" obligatorio error={errores.direccion}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={sede.direccion ?? ''}
                  onChange={(e) => setSede({ ...sede, direccion: e.target.value })}
                />
              )}
            </Campo>
            <Campo etiqueta="Ciudad" obligatorio error={errores.ciudad}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={sede.ciudad ?? ''}
                  onChange={(e) => setSede({ ...sede, ciudad: e.target.value })}
                />
              )}
            </Campo>
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setSede(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardarSede.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        abierto={!!area}
        titulo={area?.id ? 'Renombrar área' : 'Nueva área'}
        onCerrar={() => setArea(null)}
      >
        {area && (
          <form onSubmit={enviarArea} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            <p className="text-sm text-stone-600">
              Sede: {sedes.data?.find((s) => s.id === area.sedeId)?.nombre}
            </p>
            <Campo etiqueta="Nombre del área" obligatorio error={errores.nombre}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={area.nombre}
                  onChange={(e) => setArea({ ...area, nombre: e.target.value })}
                />
              )}
            </Campo>
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setArea(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardarArea.isPending} disabled={!area.nombre.trim()}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
