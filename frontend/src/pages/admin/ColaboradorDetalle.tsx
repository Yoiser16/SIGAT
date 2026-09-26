import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/cliente';
import type { Activo, Colaborador, Movimiento, Pagina } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Cargando,
  EncabezadoPagina,
  EstadoActivoBadge,
  Paginacion,
} from '../../components/ui';
import { nombreCompleto } from '../../lib/formato';
import { TablaMovimientos } from './Movimientos';

// HU-24: activos a cargo e historial de movimientos y actas de un colaborador.
export default function ColaboradorDetalle() {
  const { id } = useParams();
  const [pagina, setPagina] = useState(1);
  const colaborador = useQuery({
    queryKey: ['colaborador', id],
    queryFn: () => api.get<Colaborador>(`/colaboradores/${id}`),
  });
  const activos = useQuery({
    queryKey: ['activos', { responsableId: id }],
    queryFn: () => api.get<Pagina<Activo>>('/activos', { responsableId: id, tamano: 100 }),
  });
  const movimientos = useQuery({
    queryKey: ['movimientos', { colaboradorId: id, pagina }],
    queryFn: () =>
      api.get<Pagina<Movimiento>>('/movimientos', { colaboradorId: id, pagina, tamano: 20 }),
  });

  if (colaborador.isLoading) return <Cargando />;
  if (!colaborador.data) return <Aviso>{(colaborador.error as Error)?.message}</Aviso>;
  const c = colaborador.data;

  return (
    <>
      <EncabezadoPagina
        titulo={nombreCompleto(c)}
        descripcion={`C. C. ${c.documento} · ${c.cargo} · ${c.area.nombre} (${c.area.sede.nombre})${c.activo ? '' : ' · Inactivo'}`}
        acciones={
          <Link to="/admin/colaboradores">
            <Boton variante="secundario">Volver</Boton>
          </Link>
        }
      />
      <section className="tarjeta mb-6 overflow-hidden">
        <h2 className="border-b border-stone-200 px-4 py-3 font-semibold">
          Activos a cargo ({activos.data?.total ?? '…'})
        </h2>
        {activos.data?.datos.length ? (
          <ul className="divide-y divide-stone-100">
            {activos.data.datos.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <Link
                    to={`/admin/activos/${a.id}`}
                    className="font-mono text-xs font-semibold text-acento-700 hover:underline"
                  >
                    {a.codigo}
                  </Link>{' '}
                  {a.marca} {a.modelo} · {a.categoria.nombre}
                </span>
                <EstadoActivoBadge estado={a.estado} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-sm text-stone-500">No tiene activos a cargo.</p>
        )}
      </section>
      <section className="tarjeta overflow-hidden">
        <h2 className="border-b border-stone-200 px-4 py-3 font-semibold">
          Historial de movimientos y actas
        </h2>
        {movimientos.data && (
          <>
            <TablaMovimientos movimientos={movimientos.data.datos} />
            <Paginacion
              pagina={pagina}
              tamano={20}
              total={movimientos.data.total}
              onCambiar={setPagina}
            />
          </>
        )}
      </section>
    </>
  );
}
