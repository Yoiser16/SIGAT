import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Contrato, Proveedor } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  Insignia,
  Modal,
} from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import { formatearFecha, formatearMoneda } from '../../lib/formato';

export interface EdicionContrato {
  id?: string;
  numero: string;
  proveedorId: string;
  fechaInicio: string;
  fechaFin: string;
  canonMensual: string;
  condicionesDevolucion: string;
  activo: boolean;
}

export function vigenciaContrato(c: Pick<Contrato, 'activo' | 'diasParaVencer'>) {
  if (!c.activo)
    return { texto: 'Inactivo', clase: 'bg-stone-100 text-stone-600 ring-stone-500/20' };
  if (c.diasParaVencer < 0)
    return { texto: 'Vencido', clase: 'bg-red-50 text-red-800 ring-red-600/20' };
  if (c.diasParaVencer <= 30)
    return {
      texto: `Vence en ${c.diasParaVencer} días`,
      clase: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    };
  return { texto: 'Vigente', clase: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20' };
}

/** Formulario de creación y edición de contratos (HU-31). */
export function ModalContrato({
  edicion,
  onCambiar,
  onCerrar,
}: {
  edicion: EdicionContrato | null;
  onCambiar: (e: EdicionContrato) => void;
  onCerrar: () => void;
}) {
  const cliente = useQueryClient();
  const [error, setError] = useState<ErrorApi | null>(null);
  const proveedores = useQuery({
    queryKey: ['proveedores'],
    queryFn: () => api.get<Proveedor[]>('/proveedores'),
    enabled: !!edicion,
  });
  const guardar = useMutation({
    mutationFn: ({ id, ...datos }: EdicionContrato) => {
      const cuerpo = { ...datos, canonMensual: Number(datos.canonMensual.replace(/[^\d.]/g, '')) };
      return id ? api.patch(`/contratos/${id}`, cuerpo) : api.post('/contratos', cuerpo);
    },
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['contratos'] });
      cliente.invalidateQueries({ queryKey: ['contrato'] });
      onCerrar();
    },
    onError: (e) =>
      setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No se pudo guardar.')),
  });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate(edicion!);
  };
  const errores = error?.porCampo ?? {};
  const texto =
    (campo: 'numero' | 'fechaInicio' | 'fechaFin' | 'canonMensual', tipo = 'text') =>
    (p: { id: string }) => (
      <input
        {...p}
        type={tipo}
        inputMode={campo === 'canonMensual' ? 'numeric' : undefined}
        className="campo-texto"
        value={edicion![campo]}
        onChange={(e) => onCambiar({ ...edicion!, [campo]: e.target.value })}
      />
    );

  return (
    <Modal
      abierto={!!edicion}
      titulo={edicion?.id ? 'Editar contrato' : 'Nuevo contrato de arrendamiento'}
      onCerrar={onCerrar}
    >
      {edicion && (
        <form onSubmit={enviar} className="space-y-4" noValidate>
          {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
          <Campo etiqueta="Número del contrato" obligatorio error={errores.numero}>
            {texto('numero')}
          </Campo>
          <Campo etiqueta="Proveedor" obligatorio error={errores.proveedorId}>
            {(p) => (
              <select
                {...p}
                className="campo-texto"
                value={edicion.proveedorId}
                onChange={(e) => onCambiar({ ...edicion, proveedorId: e.target.value })}
              >
                <option value="">Seleccione…</option>
                {proveedores.data?.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.razonSocial}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Fecha de inicio" obligatorio error={errores.fechaInicio}>
              {texto('fechaInicio', 'date')}
            </Campo>
            <Campo etiqueta="Fecha de fin" obligatorio error={errores.fechaFin}>
              {texto('fechaFin', 'date')}
            </Campo>
          </div>
          <Campo etiqueta="Canon mensual (COP)" obligatorio error={errores.canonMensual}>
            {texto('canonMensual')}
          </Campo>
          <Campo
            etiqueta="Condiciones de devolución"
            obligatorio
            error={errores.condicionesDevolucion}
          >
            {(p) => (
              <textarea
                {...p}
                rows={3}
                className="campo-texto"
                value={edicion.condicionesDevolucion}
                onChange={(e) => onCambiar({ ...edicion, condicionesDevolucion: e.target.value })}
              />
            )}
          </Campo>
          {edicion.id && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={edicion.activo}
                onChange={(e) => onCambiar({ ...edicion, activo: e.target.checked })}
              />
              Contrato activo
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardar.isPending}>
              Guardar
            </Boton>
          </div>
        </form>
      )}
    </Modal>
  );
}

const NUEVO: EdicionContrato = {
  numero: '',
  proveedorId: '',
  fechaInicio: '',
  fechaFin: '',
  canonMensual: '',
  condicionesDevolucion: '',
  activo: true,
};

// HU-31: contratos de arrendamiento y sus vencimientos.
export default function Contratos() {
  const { puede } = useSesion();
  const [edicion, setEdicion] = useState<EdicionContrato | null>(null);
  const contratos = useQuery({
    queryKey: ['contratos'],
    queryFn: () => api.get<Contrato[]>('/contratos'),
  });

  return (
    <>
      <EncabezadoPagina
        titulo="Contratos de arrendamiento"
        descripcion="Equipos arrendados, su recepción documentada y la devolución al proveedor."
        acciones={
          <>
            <Link
              to="/admin/proveedores"
              className="inline-flex min-h-10 items-center rounded-md px-4 text-sm font-medium text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50"
            >
              Proveedores
            </Link>
            {puede('contratos:gestionar') && (
              <Boton onClick={() => setEdicion(NUEVO)}>Nuevo contrato</Boton>
            )}
          </>
        }
      />
      {contratos.isLoading ? (
        <Cargando />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Proveedor</th>
                <th>Vigencia</th>
                <th>Canon mensual</th>
                <th>Equipos</th>
              </tr>
            </thead>
            <tbody>
              {contratos.data?.map((c) => {
                const v = vigenciaContrato(c);
                return (
                  <tr key={c.id}>
                    <td>
                      <Link
                        to={`/admin/contratos/${c.id}`}
                        className="font-mono font-bold text-acento-700 hover:underline"
                      >
                        {c.numero}
                      </Link>
                    </td>
                    <td>{c.proveedor.razonSocial}</td>
                    <td className="whitespace-nowrap">
                      {formatearFecha(c.fechaInicio)} – {formatearFecha(c.fechaFin)}
                      <div className="mt-1">
                        <Insignia className={v.clase}>{v.texto}</Insignia>
                      </div>
                    </td>
                    <td>{formatearMoneda(c.canonMensual)}</td>
                    <td className="text-sm">
                      {c._count?.activos ?? 0} equipos
                      <div className="text-xs text-stone-500">
                        {c._count?.recepciones ?? 0} recibidos · {c._count?.devoluciones ?? 0}{' '}
                        devueltos
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ModalContrato edicion={edicion} onCambiar={setEdicion} onCerrar={() => setEdicion(null)} />
    </>
  );
}
