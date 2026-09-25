import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Activo, Especificaciones, Propiedad } from '../../api/tipos';
import { SelectorColaborador, type ColaboradorElegido } from '../../components/SelectorColaborador';
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina } from '../../components/ui';
import { useAreas, useCategorias, useSedes } from '../../hooks/useCatalogos';

/** Datos técnicos que se piden según la categoría del equipo. */
const CAMPOS_TECNICOS: Record<string, (keyof Especificaciones)[]> = {
  ESC: ['procesador', 'ram', 'almacenamiento', 'sistemaOperativo', 'ip', 'mac'],
  POR: ['procesador', 'ram', 'almacenamiento', 'sistemaOperativo', 'mac'],
  SRV: ['procesador', 'ram', 'almacenamiento', 'sistemaOperativo', 'ip'],
  TAB: ['sistemaOperativo', 'ram', 'almacenamiento', 'imei'],
  TER: ['sistemaOperativo', 'imei', 'mac'],
  IMP: ['ip', 'mac'],
  RED: ['ip', 'mac'],
  RES: [],
};

const ETIQUETAS_TECNICAS: Record<keyof Especificaciones, string> = {
  procesador: 'Procesador',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  sistemaOperativo: 'Sistema operativo',
  imei: 'IMEI',
  mac: 'Dirección MAC',
  ip: 'Dirección IP',
  otros: 'Otros datos técnicos',
};

interface Formulario {
  categoriaId: string;
  sedeId: string;
  areaId: string;
  marca: string;
  modelo: string;
  serie: string;
  valorCompra: string;
  fechaCompra: string;
  fechaFinGarantia: string;
  propiedad: Propiedad;
  requiereRevision: boolean;
  observaciones: string;
  especificaciones: Especificaciones;
}

const VACIO: Formulario = {
  categoriaId: '',
  sedeId: '',
  areaId: '',
  marca: '',
  modelo: '',
  serie: '',
  valorCompra: '',
  fechaCompra: '',
  fechaFinGarantia: '',
  propiedad: 'PROPIO',
  requiereRevision: false,
  observaciones: '',
  especificaciones: {},
};

// HU-06 (registro) y HU-07 (edición de datos permitidos).
export default function ActivoFormulario() {
  const { id } = useParams();
  const edicion = !!id;
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const [f, setF] = useState<Formulario>(VACIO);
  const [responsable, setResponsable] = useState<ColaboradorElegido | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  const { data: sedes } = useSedes();
  const { data: categorias } = useCategorias();
  const { data: areas } = useAreas(f.sedeId || undefined);

  const existente = useQuery({
    queryKey: ['activo', id],
    queryFn: () => api.get<Activo>(`/activos/${id}`),
    enabled: edicion,
  });

  useEffect(() => {
    const a = existente.data;
    if (!a) return;
    setF({
      categoriaId: a.categoriaId,
      sedeId: a.sedeId,
      areaId: a.areaId ?? '',
      marca: a.marca,
      modelo: a.modelo,
      serie: a.serie ?? '',
      valorCompra: a.valorCompra ?? '',
      fechaCompra: a.fechaCompra?.slice(0, 10) ?? '',
      fechaFinGarantia: a.fechaFinGarantia?.slice(0, 10) ?? '',
      propiedad: a.propiedad,
      requiereRevision: a.requiereRevision,
      observaciones: a.observaciones ?? '',
      especificaciones: a.especificaciones ?? {},
    });
    setResponsable(a.responsable);
  }, [existente.data]);

  const guardar = useMutation({
    mutationFn: () => {
      const datos = {
        areaId: f.areaId || null,
        marca: f.marca,
        modelo: f.modelo,
        serie: f.serie || null,
        valorCompra: f.valorCompra === '' ? null : Number(f.valorCompra),
        fechaCompra: f.fechaCompra || null,
        fechaFinGarantia: f.fechaFinGarantia || null,
        propiedad: f.propiedad,
        requiereRevision: f.requiereRevision,
        observaciones: f.observaciones,
        especificaciones: f.especificaciones,
      };
      return edicion
        ? api.patch<Activo>(`/activos/${id}`, datos)
        : api.post<Activo>('/activos', {
            ...datos,
            categoriaId: f.categoriaId,
            sedeId: f.sedeId,
            responsableId: responsable?.id ?? null,
          });
    },
    onSuccess: (activo) => {
      cliente.invalidateQueries({ queryKey: ['activos'] });
      cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
      cliente.setQueryData(['activo', activo.id], activo);
      navegar(`/admin/activos/${activo.id}`, {
        state: {
          mensaje: edicion
            ? 'Cambios guardados.'
            : `Activo registrado con el código ${activo.codigo}.`,
        },
      });
    },
    onError: (e) =>
      setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No fue posible guardar.')),
  });

  if (edicion && existente.isLoading) return <Cargando />;
  if (existente.isError) return <Aviso>{(existente.error as Error).message}</Aviso>;

  const prefijo = categorias?.find((c) => c.id === f.categoriaId)?.prefijo;
  const camposTecnicos = [
    ...(prefijo ? (CAMPOS_TECNICOS[prefijo] ?? []) : []),
    'otros',
  ] as (keyof Especificaciones)[];
  const errores = error?.porCampo ?? {};
  const set = <K extends keyof Formulario>(k: K, v: Formulario[K]) =>
    setF((x) => ({ ...x, [k]: v }));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate();
  };

  return (
    <>
      <EncabezadoPagina
        titulo={edicion ? `Editar ${existente.data?.codigo}` : 'Registrar activo'}
        descripcion={
          edicion
            ? 'El código, la categoría, la sede y el responsable no se editan aquí: cambian mediante movimientos.'
            : 'El código ALT-XXX-0000 se genera automáticamente al guardar, según la categoría.'
        }
      />
      <form onSubmit={enviar} className="space-y-6" noValidate>
        {error && <Aviso>{error.message}</Aviso>}

        <section className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">Identificación</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Campo etiqueta="Categoría" obligatorio error={errores.categoriaId}>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto"
                  value={f.categoriaId}
                  disabled={edicion}
                  onChange={(e) => set('categoriaId', e.target.value)}
                >
                  <option value="">Seleccione…</option>
                  {categorias?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.prefijo})
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            <Campo etiqueta="Marca" obligatorio error={errores.marca}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={f.marca}
                  onChange={(e) => set('marca', e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Modelo" obligatorio error={errores.modelo}>
              {(p) => (
                <input
                  {...p}
                  className="campo-texto"
                  value={f.modelo}
                  onChange={(e) => set('modelo', e.target.value)}
                />
              )}
            </Campo>
            <Campo
              etiqueta="Serie"
              error={errores.serie}
              ayuda="Se guarda en mayúsculas, sin espacios ni guiones. Debe ser única."
            >
              {(p) => (
                <input
                  {...p}
                  className="campo-texto font-mono"
                  value={f.serie}
                  onChange={(e) => set('serie', e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Propiedad" obligatorio>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto"
                  value={f.propiedad}
                  onChange={(e) => set('propiedad', e.target.value as Propiedad)}
                >
                  <option value="PROPIO">Propio</option>
                  <option value="ARRENDADO">Arrendado</option>
                </select>
              )}
            </Campo>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-acento-700"
                checked={f.requiereRevision}
                onChange={(e) => set('requiereRevision', e.target.checked)}
              />
              Requiere revisión (datos incompletos)
            </label>
          </div>
        </section>

        <section className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">Ubicación y responsable</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Campo etiqueta="Sede" obligatorio error={errores.sedeId}>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto"
                  value={f.sedeId}
                  disabled={edicion}
                  onChange={(e) => setF((x) => ({ ...x, sedeId: e.target.value, areaId: '' }))}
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
            <Campo etiqueta="Área" error={errores.areaId}>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto"
                  value={f.areaId}
                  disabled={!f.sedeId}
                  onChange={(e) => set('areaId', e.target.value)}
                >
                  <option value="">Sin área</option>
                  {areas?.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            <Campo
              etiqueta="Responsable"
              ayuda={
                edicion
                  ? 'Cambia con una asignación o devolución.'
                  : 'Opcional. Si lo indica, el activo queda "Asignado".'
              }
            >
              {(p) => (
                <SelectorColaborador
                  id={p.id}
                  valor={responsable}
                  onCambiar={setResponsable}
                  disabled={edicion}
                />
              )}
            </Campo>
          </div>
        </section>

        <section className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">Compra y garantía</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo etiqueta="Valor de compra (COP)" error={errores.valorCompra}>
              {(p) => (
                <input
                  {...p}
                  type="number"
                  min={0}
                  step={1000}
                  className="campo-texto"
                  value={f.valorCompra}
                  onChange={(e) => set('valorCompra', e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Fecha de compra" error={errores.fechaCompra}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  className="campo-texto"
                  value={f.fechaCompra}
                  onChange={(e) => set('fechaCompra', e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Fin de la garantía" error={errores.fechaFinGarantia}>
              {(p) => (
                <input
                  {...p}
                  type="date"
                  className="campo-texto"
                  value={f.fechaFinGarantia}
                  onChange={(e) => set('fechaFinGarantia', e.target.value)}
                />
              )}
            </Campo>
          </div>
        </section>

        <section className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">Datos técnicos</h2>
          {!prefijo && (
            <p className="text-sm text-stone-500">
              Seleccione la categoría para ver los campos técnicos sugeridos.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {camposTecnicos.map((k) => (
              <Campo
                key={k}
                etiqueta={ETIQUETAS_TECNICAS[k]}
                error={errores[`especificaciones.${k}`]}
              >
                {(p) => (
                  <input
                    {...p}
                    className="campo-texto"
                    value={f.especificaciones[k] ?? ''}
                    onChange={(e) =>
                      set('especificaciones', { ...f.especificaciones, [k]: e.target.value })
                    }
                  />
                )}
              </Campo>
            ))}
          </div>
          <div className="mt-4">
            <Campo etiqueta="Observaciones">
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  className="campo-texto"
                  value={f.observaciones}
                  onChange={(e) => set('observaciones', e.target.value)}
                />
              )}
            </Campo>
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <Link to={edicion ? `/admin/activos/${id}` : '/admin/activos'}>
            <Boton variante="secundario">Cancelar</Boton>
          </Link>
          <Boton
            type="submit"
            cargando={guardar.isPending}
            disabled={!f.categoriaId || !f.sedeId || !f.marca || !f.modelo}
          >
            {edicion ? 'Guardar cambios' : 'Registrar activo'}
          </Boton>
        </div>
      </form>
    </>
  );
}
