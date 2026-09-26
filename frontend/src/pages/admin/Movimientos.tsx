import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api/cliente';
import type { Movimiento, Pagina, TipoMovimiento, TrasladoPendiente } from '../../api/tipos';
import { SelectorColaborador, type ColaboradorElegido } from '../../components/SelectorColaborador';
import { BotonesExportar } from '../../components/BotonesExportar';
import { Cargando, EncabezadoPagina, Insignia, Paginacion } from '../../components/ui';
import { useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora, nombreCompleto } from '../../lib/formato';
import {
  descripcionMovimiento,
  ESTADOS_FIRMA,
  NOMBRES_MOVIMIENTO,
  urlActaPdf,
} from '../../lib/movimientos';

const TAMANO = 25;

export function TablaMovimientos({
  movimientos,
  mostrarActivo = true,
}: {
  movimientos: Movimiento[];
  mostrarActivo?: boolean;
}) {
  const { puede } = useSesion();
  if (!movimientos.length)
    return (
      <p className="p-6 text-center text-sm text-stone-500">
        No hay movimientos con estos filtros.
      </p>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
          <tr>
            <th className="px-4 py-3">Fecha</th>
            <th className="px-4 py-3">Movimiento</th>
            {mostrarActivo && <th className="px-4 py-3">Activo</th>}
            <th className="px-4 py-3">Registró</th>
            <th className="px-4 py-3">Acta</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {movimientos.map((m) => (
            <tr key={m.id} className="align-top">
              <td className="px-4 py-3 text-xs whitespace-nowrap">{formatearFechaHora(m.fecha)}</td>
              <td className="px-4 py-3">
                <div className="font-medium">{NOMBRES_MOVIMIENTO[m.tipo]}</div>
                <div className="text-xs text-stone-600">{descripcionMovimiento(m)}</div>
                {m.observaciones && <div className="text-xs text-stone-500">{m.observaciones}</div>}
              </td>
              {mostrarActivo && (
                <td className="px-4 py-3">
                  <Link
                    to={`/admin/activos/${m.activo.id}`}
                    className="font-mono text-xs font-semibold text-acento-700 hover:underline"
                  >
                    {m.activo.codigo}
                  </Link>
                  <div className="text-xs text-stone-500">
                    {m.activo.marca} {m.activo.modelo}
                  </div>
                </td>
              )}
              <td className="px-4 py-3 text-xs">{nombreCompleto(m.registradoPor.colaborador)}</td>
              <td className="px-4 py-3">
                {m.acta ? (
                  <a
                    href={urlActaPdf(m.acta.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-acento-700 hover:underline"
                  >
                    {m.acta.numero}
                  </a>
                ) : m.estadoFirma === 'PENDIENTE' && puede('movimientos:registrar') ? (
                  <Link
                    to={`/admin/actas/${m.id}/firmar`}
                    className="font-medium text-amber-700 hover:underline"
                  >
                    Firmar acta
                  </Link>
                ) : (
                  <Insignia className={ESTADOS_FIRMA[m.estadoFirma].clase}>
                    {ESTADOS_FIRMA[m.estadoFirma].texto}
                  </Insignia>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// HU-24: historial de movimientos y actas; HU-23: traslados pendientes de recepción.
export default function Movimientos() {
  const [parametros, setParametros] = useSearchParams();
  const pestana = parametros.get('vista') === 'traslados' ? 'traslados' : 'historial';
  const [pagina, setPagina] = useState(1);
  const [tipo, setTipo] = useState<TipoMovimiento | ''>('');
  const [sedeId, setSedeId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [colaborador, setColaborador] = useState<ColaboradorElegido | null>(null);
  const { data: sedes } = useSedes();

  const historial = useQuery({
    queryKey: ['movimientos', { tipo, sedeId, desde, hasta, colaborador: colaborador?.id, pagina }],
    queryFn: () =>
      api.get<Pagina<Movimiento>>('/movimientos', {
        tipo,
        sedeId,
        desde,
        hasta,
        colaboradorId: colaborador?.id,
        pagina,
        tamano: TAMANO,
      }),
    placeholderData: keepPreviousData,
    enabled: pestana === 'historial',
  });
  const traslados = useQuery({
    queryKey: ['traslados-pendientes'],
    queryFn: () => api.get<TrasladoPendiente[]>('/movimientos/traslados-pendientes'),
  });

  const cambiarFiltro =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPagina(1);
    };

  return (
    <>
      <EncabezadoPagina
        titulo="Movimientos"
        descripcion="Asignaciones, devoluciones y traslados, con sus actas firmadas. Para registrar uno, abra la hoja de vida del activo."
        acciones={
          <BotonesExportar
            ruta="/exportar/movimientos"
            filtros={{ tipo, sedeId, desde, hasta, colaboradorId: colaborador?.id }}
          />
        }
      />
      <div className="mb-4 flex gap-1 border-b border-stone-200" role="tablist">
        {(
          [
            ['historial', 'Historial'],
            ['traslados', `Traslados por recibir (${traslados.data?.length ?? '…'})`],
          ] as const
        ).map(([clave, texto]) => (
          <button
            key={clave}
            role="tab"
            aria-selected={pestana === clave}
            onClick={() =>
              setParametros(clave === 'historial' ? {} : { vista: clave }, { replace: true })
            }
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${pestana === clave ? 'border-acento-700 text-acento-800' : 'border-transparent text-stone-600 hover:text-stone-900'}`}
          >
            {texto}
          </button>
        ))}
      </div>

      {pestana === 'historial' ? (
        <>
          <div className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <select
              className="campo-texto"
              value={tipo}
              onChange={(e) => cambiarFiltro(setTipo)(e.target.value as TipoMovimiento | '')}
              aria-label="Tipo de movimiento"
            >
              <option value="">Todos los tipos</option>
              {(Object.keys(NOMBRES_MOVIMIENTO) as TipoMovimiento[]).map((t) => (
                <option key={t} value={t}>
                  {NOMBRES_MOVIMIENTO[t]}
                </option>
              ))}
            </select>
            <select
              className="campo-texto"
              value={sedeId}
              onChange={(e) => cambiarFiltro(setSedeId)(e.target.value)}
              aria-label="Sede"
            >
              <option value="">Todas las sedes</option>
              {sedes?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
            <label className="text-xs text-stone-600">
              Desde
              <input
                type="date"
                className="campo-texto"
                value={desde}
                onChange={(e) => cambiarFiltro(setDesde)(e.target.value)}
              />
            </label>
            <label className="text-xs text-stone-600">
              Hasta
              <input
                type="date"
                className="campo-texto"
                value={hasta}
                onChange={(e) => cambiarFiltro(setHasta)(e.target.value)}
              />
            </label>
            <SelectorColaborador
              valor={colaborador}
              onCambiar={cambiarFiltro(setColaborador)}
              placeholder="Colaborador…"
            />
          </div>
          {historial.isLoading ? (
            <Cargando />
          ) : (
            historial.data && (
              <div className="tarjeta overflow-hidden">
                <TablaMovimientos movimientos={historial.data.datos} />
                <Paginacion
                  pagina={pagina}
                  tamano={TAMANO}
                  total={historial.data.total}
                  onCambiar={setPagina}
                />
              </div>
            )
          )}
        </>
      ) : traslados.isLoading ? (
        <Cargando />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
              <tr>
                <th className="px-4 py-3">Activo</th>
                <th className="px-4 py-3">Origen → destino</th>
                <th className="px-4 py-3">Salió</th>
                <th className="px-4 py-3">En tránsito</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {traslados.data?.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/activos/${t.activo.id}`}
                      className="font-mono text-xs font-semibold text-acento-700 hover:underline"
                    >
                      {t.activo.codigo}
                    </Link>
                    <div className="text-xs text-stone-500">
                      {t.activo.marca} {t.activo.modelo}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {t.sedeOrigen?.nombre} → {t.sedeDestino?.nombre}
                  </td>
                  <td className="px-4 py-3 text-xs">{formatearFechaHora(t.fecha)}</td>
                  <td className="px-4 py-3">
                    <Insignia
                      className={
                        t.diasEnTransito > 3
                          ? 'bg-red-50 text-red-800 ring-red-600/20'
                          : 'bg-violet-50 text-violet-800 ring-violet-600/20'
                      }
                    >
                      {t.diasEnTransito} día(s)
                    </Insignia>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {t.recepcionPendienteId ? (
                      <Link
                        to={`/admin/actas/${t.recepcionPendienteId}/firmar`}
                        className="font-medium text-amber-700 hover:underline"
                      >
                        Firmar acta de recepción
                      </Link>
                    ) : (
                      <Link
                        to={`/admin/activos/${t.activo.id}`}
                        className="font-medium text-acento-700 hover:underline"
                      >
                        Recibir
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {!traslados.data?.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone-500">
                    No hay traslados pendientes de recepción.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
