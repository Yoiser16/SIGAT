import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { Activo, Especificaciones } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Cargando,
  EncabezadoPagina,
  EstadoActivoBadge,
  Insignia,
} from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import {
  formatearFecha,
  formatearFechaHora,
  formatearMoneda,
  nombreCompleto,
} from '../../lib/formato';

const ETIQUETAS: Record<keyof Especificaciones, string> = {
  procesador: 'Procesador',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  sistemaOperativo: 'Sistema operativo',
  imei: 'IMEI',
  mac: 'MAC',
  ip: 'IP',
  otros: 'Otros',
};

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-stone-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm text-stone-900">{children}</dd>
    </div>
  );
}

// HU-07: consulta de un activo. La hoja de vida completa (movimientos, actas,
// mantenimientos) se construye en los sprints siguientes.
export default function ActivoDetalle() {
  const { id } = useParams();
  const { puede } = useSesion();
  const { state } = useLocation() as { state?: { mensaje?: string } };
  const {
    data: a,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['activo', id],
    queryFn: () => api.get<Activo>(`/activos/${id}`),
  });

  if (isLoading) return <Cargando />;
  if (isError || !a)
    return <Aviso>{(error as Error)?.message ?? 'No se encontró el activo.'}</Aviso>;

  const especificaciones = Object.entries(a.especificaciones ?? {}) as [
    keyof Especificaciones,
    string,
  ][];
  const garantiaVencida = a.fechaFinGarantia && new Date(a.fechaFinGarantia) < new Date();

  return (
    <>
      <EncabezadoPagina
        titulo={a.codigo}
        descripcion={`${a.categoria.nombre} · ${a.marca} ${a.modelo}`}
        acciones={
          <>
            <Link to="/admin/activos">
              <Boton variante="secundario">Volver al listado</Boton>
            </Link>
            {puede('activos:editar') &&
              !['DADO_DE_BAJA', 'DEVUELTO_PROVEEDOR'].includes(a.estado) && (
                <Link to={`/admin/activos/${a.id}/editar`}>
                  <Boton>Editar</Boton>
                </Link>
              )}
          </>
        }
      />
      {state?.mensaje && (
        <div className="mb-4">
          <Aviso tipo="exito">{state.mensaje}</Aviso>
        </div>
      )}
      {a.requiereRevision && (
        <div className="mb-4">
          <Aviso tipo="advertencia">
            Este activo requiere revisión: tiene datos incompletos (por ejemplo, la serie).
            Verifíquelo físicamente y complete la información.
          </Aviso>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="tarjeta p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Datos generales</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta="Estado">
              <EstadoActivoBadge estado={a.estado} />
            </Dato>
            <Dato etiqueta="Propiedad">
              {a.propiedad === 'ARRENDADO' ? (
                <Insignia className="bg-indigo-50 text-indigo-700 ring-indigo-600/20">
                  Arrendado{a.contrato ? ` · ${a.contrato.numero}` : ''}
                </Insignia>
              ) : (
                'Propio'
              )}
            </Dato>
            <Dato etiqueta="Serie">
              <span className="font-mono">{a.serie ?? 'Sin serie'}</span>
            </Dato>
            <Dato etiqueta="Categoría">
              {a.categoria.nombre} ({a.categoria.prefijo})
            </Dato>
            <Dato etiqueta="Sede">{a.sede.nombre}</Dato>
            <Dato etiqueta="Área">{a.area?.nombre ?? 'Sin área'}</Dato>
            <Dato etiqueta="Responsable">
              {a.responsable ? (
                <>
                  {nombreCompleto(a.responsable)}
                  <div className="text-xs text-stone-500">
                    CC {a.responsable.documento} · {a.responsable.cargo}
                  </div>
                </>
              ) : (
                'Sin responsable'
              )}
            </Dato>
            <Dato etiqueta="Observaciones">{a.observaciones ?? '—'}</Dato>
          </dl>
        </section>

        <section className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">Compra y garantía</h2>
          <dl className="space-y-4">
            <Dato etiqueta="Valor de compra">{formatearMoneda(a.valorCompra)}</Dato>
            <Dato etiqueta="Fecha de compra">{formatearFecha(a.fechaCompra)}</Dato>
            <Dato etiqueta="Fin de la garantía">
              {formatearFecha(a.fechaFinGarantia)}
              {garantiaVencida && <span className="ml-2 text-xs text-stone-500">(vencida)</span>}
            </Dato>
          </dl>
        </section>

        <section className="tarjeta p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Datos técnicos</h2>
          {especificaciones.length ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              {especificaciones.map(([k, v]) => (
                <Dato key={k} etiqueta={ETIQUETAS[k] ?? k}>
                  {v}
                </Dato>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-stone-500">No se han registrado datos técnicos.</p>
          )}
        </section>

        <section className="tarjeta p-5 text-sm text-stone-600">
          <h2 className="mb-4 font-semibold text-stone-900">Registro</h2>
          <p>Creado: {formatearFechaHora(a.creadoEn)}</p>
          <p className="mt-1">Última modificación: {formatearFechaHora(a.actualizadoEn)}</p>
        </section>
      </div>
    </>
  );
}
