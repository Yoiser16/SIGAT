import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../../api/cliente';
import type { Categoria } from '../../api/tipos';
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina, Modal } from '../../components/ui';
import { useCategorias } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';

interface Edicion {
  id?: string;
  nombre: string;
  prefijo: string;
  frecuencia: string;
  tieneActivos: boolean;
}

// HU-05: categorías con prefijo (para el código del activo) y frecuencia de mantenimiento.
export default function Categorias() {
  const { puede } = useSesion();
  const admin = puede('catalogos:administrar');
  const cliente = useQueryClient();
  const categorias = useCategorias();
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  const guardar = useMutation({
    mutationFn: (e: Edicion) => {
      const datos = {
        nombre: e.nombre,
        prefijo: e.prefijo,
        frecuenciaMantenimientoDias: e.frecuencia ? Number(e.frecuencia) : null,
      };
      return e.id ? api.patch(`/categorias/${e.id}`, datos) : api.post('/categorias', datos);
    },
    onSuccess: () => {
      setEdicion(null);
      cliente.invalidateQueries({ queryKey: ['categorias'] });
    },
    onError: (e) => setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', e.message)),
  });

  if (categorias.isLoading) return <Cargando />;
  const errores = error?.porCampo ?? {};
  const abrir = (c?: Categoria) => {
    setError(null);
    setEdicion(
      c
        ? {
            id: c.id,
            nombre: c.nombre,
            prefijo: c.prefijo,
            frecuencia: c.frecuenciaMantenimientoDias?.toString() ?? '',
            tieneActivos: (c._count?.activos ?? 0) > 0,
          }
        : { nombre: '', prefijo: '', frecuencia: '', tieneActivos: false },
    );
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate(edicion!);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Categorías"
        descripcion="El prefijo forma parte del código de cada activo (ALT-PREFIJO-0000)."
        acciones={admin && <Boton onClick={() => abrir()}>Nueva categoría</Boton>}
      />
      <div className="tarjeta overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
            <tr>
              <th className="px-4 py-3">Prefijo</th>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Mantenimiento preventivo</th>
              <th className="px-4 py-3">Activos</th>
              <th className="px-4 py-3">Último código</th>
              {admin && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {categorias.data?.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-semibold">{c.prefijo}</td>
                <td className="px-4 py-3">{c.nombre}</td>
                <td className="px-4 py-3">
                  {c.frecuenciaMantenimientoDias
                    ? `Cada ${c.frecuenciaMantenimientoDias} días`
                    : 'No aplica'}
                </td>
                <td className="px-4 py-3 tabular-nums">{c._count?.activos ?? 0}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {c.ultimoConsecutivo
                    ? `ALT-${c.prefijo}-${String(c.ultimoConsecutivo).padStart(4, '0')}`
                    : '—'}
                </td>
                {admin && (
                  <td className="px-4 py-3 text-right">
                    <Boton variante="fantasma" onClick={() => abrir(c)}>
                      Editar
                    </Boton>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        abierto={!!edicion}
        titulo={edicion?.id ? 'Editar categoría' : 'Nueva categoría'}
        onCerrar={() => setEdicion(null)}
      >
        {edicion && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            <Campo etiqueta="Nombre" obligatorio error={errores.nombre}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={edicion.nombre}
                  onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })}
                />
              )}
            </Campo>
            <Campo
              etiqueta="Prefijo"
              obligatorio
              error={errores.prefijo}
              ayuda={
                edicion.tieneActivos
                  ? 'No se puede cambiar: ya hay activos con códigos de esta categoría.'
                  : '3 letras, por ejemplo TAB.'
              }
            >
              {(p) => (
                <input
                  {...p}
                  maxLength={3}
                  disabled={edicion.tieneActivos}
                  className="campo-texto font-mono uppercase"
                  value={edicion.prefijo}
                  onChange={(e) => setEdicion({ ...edicion, prefijo: e.target.value })}
                />
              )}
            </Campo>
            <Campo
              etiqueta="Frecuencia de mantenimiento preventivo (días)"
              error={errores.frecuenciaMantenimientoDias}
              ayuda="Déjelo vacío si la categoría no requiere mantenimiento preventivo."
            >
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={1}
                  className="campo-texto"
                  value={edicion.frecuencia}
                  onChange={(e) => setEdicion({ ...edicion, frecuencia: e.target.value })}
                />
              )}
            </Campo>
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
