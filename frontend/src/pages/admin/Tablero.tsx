import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../api/cliente';
import type { Indicador, Tablero as DatosTablero } from '../../api/tipos';
import { Cargando, EncabezadoPagina } from '../../components/ui';
import { useSedes } from '../../hooks/useCatalogos';
import { formatearFecha, NOMBRES_ESTADO } from '../../lib/formato';
import { COLORES_VARIACION, formatearValor, lecturaVariacion } from '../../lib/indicadores';
import { hoyIso } from '../../lib/mantenimientos';

// Paleta validada (dataviz): línea base y valor actual; contraste ≥ 3:1 y separables con daltonismo.
const COLOR_BASE = '#c2710c';
const COLOR_ACTUAL = '#0d9488';
const EJE = { fontSize: 12, fill: '#57534e' };

function TarjetaIndicador({ i }: { i: Indicador }) {
  const v = lecturaVariacion(i);
  const detalle =
    i.clave === 'MANTENIMIENTOS_A_TIEMPO' && i.detalle?.total !== undefined
      ? `${i.detalle.cumplidos} de ${i.detalle.total} preventivos programados en el periodo`
      : i.clave === 'ACTAS_FIRMADAS' && i.detalle?.total !== undefined
        ? `${i.detalle.conActa} de ${i.detalle.total} asignaciones, devoluciones y recepciones`
        : i.detalle?.sesiones?.length
          ? `Última verificación cerrada: ${i.detalle.sesiones.map((s) => s.sede).join(', ')}`
          : i.clave === 'TIEMPO_UBICAR_EQUIPO'
            ? 'Se mide con cronómetro en la prueba piloto (búsqueda global de SIGAT).'
            : 'Sin datos en el periodo.';
  return (
    <article className="tarjeta flex flex-col p-4" aria-label={i.nombre}>
      <h2 className="text-sm font-medium text-stone-600">{i.nombre}</h2>
      <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
        {formatearValor(i.actual, i.unidad)}
      </div>
      <div className="mt-1 text-sm text-stone-600">
        Línea base:{' '}
        <span className="font-medium text-stone-800">
          {formatearValor(i.lineaBase?.valor ?? null, i.unidad)}
        </span>
        {i.lineaBase && !i.lineaBase.deLaSede && (
          <span className="text-xs text-stone-500"> (general)</span>
        )}
      </div>
      <div className={`mt-1 text-sm font-medium ${COLORES_VARIACION[v.tono]}`}>{v.texto}</div>
      <p className="mt-auto pt-3 text-xs text-stone-500">{detalle}</p>
    </article>
  );
}

function BarrasSimples({
  titulo,
  filas,
}: {
  titulo: string;
  filas: { nombre: string; cantidad: number }[];
}) {
  const max = Math.max(1, ...filas.map((f) => f.cantidad));
  return (
    <section className="tarjeta p-4">
      <h2 className="mb-3 text-sm font-semibold">{titulo}</h2>
      <ul className="space-y-2">
        {filas.map((f) => (
          <li key={f.nombre} className="text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-stone-700">{f.nombre}</span>
              <span className="font-medium tabular-nums">{f.cantidad.toLocaleString('es-CO')}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-stone-100" aria-hidden>
              <div
                className="h-2 rounded-full"
                style={{ width: `${(f.cantidad / max) * 100}%`, background: COLOR_ACTUAL }}
              />
            </div>
          </li>
        ))}
        {!filas.length && <li className="text-sm text-stone-500">Sin datos.</li>}
      </ul>
    </section>
  );
}

function Cifra({ titulo, valor, enlace }: { titulo: string; valor: number; enlace?: string }) {
  const contenido = (
    <>
      <div className="text-2xl font-semibold tabular-nums">{valor.toLocaleString('es-CO')}</div>
      <div className="text-xs text-stone-600">{titulo}</div>
    </>
  );
  return enlace ? (
    <Link to={enlace} className="tarjeta block p-4 hover:bg-stone-50">
      {contenido}
    </Link>
  ) : (
    <div className="tarjeta p-4">{contenido}</div>
  );
}

// HU-33 (RF-11): tablero de indicadores comparados con la línea base (§5.8).
export default function Tablero() {
  const { data: sedes } = useSedes();
  const [sedeId, setSedeId] = useState('');
  const [desde, setDesde] = useState(`${hoyIso().slice(0, 4)}-01-01`);
  const [hasta, setHasta] = useState(hoyIso());

  const consulta = useQuery({
    queryKey: ['indicadores', sedeId, desde, hasta],
    queryFn: () => api.get<DatosTablero>('/indicadores', { sedeId, desde, hasta }),
    placeholderData: keepPreviousData,
    enabled: !!desde && !!hasta && desde <= hasta,
  });
  const t = consulta.data;
  const porClave = (c: Indicador['clave']) => t?.indicadores.find((i) => i.clave === c);

  // Comparación en porcentaje: una sola escala (no se mezclan % con horas).
  const comparacion = (['INDICE_DISCREPANCIA', 'MANTENIMIENTOS_A_TIEMPO'] as const)
    .map(porClave)
    .filter((i): i is Indicador => !!i)
    .map((i) => ({ nombre: i.nombre, base: i.lineaBase?.valor ?? null, actual: i.actual }));
  const sinDato = comparacion.filter((c) => c.actual === null).map((c) => c.nombre);
  const baseDiscrepancia = porClave('INDICE_DISCREPANCIA')?.lineaBase?.valor;

  return (
    <>
      <EncabezadoPagina
        titulo="Tablero de indicadores"
        descripcion="Indicadores de gestión del inventario comparados con la línea base del diagnóstico de diciembre de 2025."
      />

      <div className="tarjeta mb-4 flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm text-stone-700">
          Sede
          <select
            className="campo-texto mt-1 w-48"
            value={sedeId}
            onChange={(e) => setSedeId(e.target.value)}
          >
            <option value="">Todas las sedes</option>
            {sedes?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-700">
          Desde
          <input
            type="date"
            className="campo-texto mt-1 w-40"
            value={desde}
            max={hasta}
            onChange={(e) => setDesde(e.target.value)}
          />
        </label>
        <label className="text-sm text-stone-700">
          Hasta
          <input
            type="date"
            className="campo-texto mt-1 w-40"
            value={hasta}
            min={desde}
            onChange={(e) => setHasta(e.target.value)}
          />
        </label>
        {consulta.isFetching && <span className="pb-2 text-xs text-stone-500">Actualizando…</span>}
      </div>

      {!t ? (
        <Cargando />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {t.indicadores.map((i) => (
              <TarjetaIndicador key={i.clave} i={i} />
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="tarjeta p-4">
              <h2 className="text-sm font-semibold">Línea base frente al valor actual (%)</h2>
              <div
                className="mt-2 h-64"
                role="img"
                aria-label="Gráfico de barras: línea base y valor actual de cada indicador en porcentaje"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparacion}
                    barGap={2}
                    margin={{ top: 20, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="#e7e5e4" />
                    <XAxis
                      dataKey="nombre"
                      tick={EJE}
                      tickLine={false}
                      axisLine={{ stroke: '#d6d3d1' }}
                    />
                    <YAxis tick={EJE} tickLine={false} axisLine={false} unit=" %" />
                    <Tooltip
                      formatter={(v) =>
                        v === null ? '—' : `${Number(v).toLocaleString('es-CO')} %`
                      }
                      cursor={{ fill: '#f5f5f4' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="base"
                      name="Línea base"
                      isAnimationActive={false}
                      fill={COLOR_BASE}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                    >
                      <LabelList
                        dataKey="base"
                        position="top"
                        style={{ fontSize: 11, fill: '#44403c' }}
                        formatter={(v) =>
                          v === null || v === undefined
                            ? ''
                            : `${Number(v).toLocaleString('es-CO')} %`
                        }
                      />
                    </Bar>
                    <Bar
                      dataKey="actual"
                      name="Actual"
                      isAnimationActive={false}
                      fill={COLOR_ACTUAL}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                    >
                      <LabelList
                        dataKey="actual"
                        position="top"
                        style={{ fontSize: 11, fill: '#44403c' }}
                        formatter={(v) =>
                          v === null || v === undefined
                            ? ''
                            : `${Number(v).toLocaleString('es-CO')} %`
                        }
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {sinDato.length > 0 && (
                <p className="mt-1 text-xs text-stone-500">
                  Sin dato actual en el periodo: {sinDato.join(', ')}.
                </p>
              )}
            </section>

            <section className="tarjeta p-4">
              <h2 className="text-sm font-semibold">Evolución del índice de discrepancia</h2>
              {t.evolucionDiscrepancia.length ? (
                <div
                  className="mt-2 h-64"
                  role="img"
                  aria-label="Gráfico de líneas: índice de discrepancia de cada verificación cerrada"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={t.evolucionDiscrepancia.map((e) => ({
                        fecha: formatearFecha(e.fecha),
                        indice: e.indice,
                        sede: e.sede,
                      }))}
                      margin={{ top: 16, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke="#e7e5e4" />
                      <XAxis
                        dataKey="fecha"
                        tick={EJE}
                        tickLine={false}
                        axisLine={{ stroke: '#d6d3d1' }}
                      />
                      <YAxis tick={EJE} tickLine={false} axisLine={false} unit=" %" />
                      <Tooltip
                        formatter={(v) => [`${Number(v).toLocaleString('es-CO')} %`, 'Índice']}
                        labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload?.sede ?? ''}`}
                      />
                      {baseDiscrepancia !== undefined && (
                        <ReferenceLine
                          y={baseDiscrepancia}
                          stroke={COLOR_BASE}
                          strokeDasharray="4 4"
                          label={{
                            value: `Línea base ${baseDiscrepancia.toLocaleString('es-CO')} %`,
                            position: 'insideTopRight',
                            fontSize: 11,
                            fill: '#44403c',
                          }}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="indice"
                        stroke={COLOR_ACTUAL}
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="mt-6 text-sm text-stone-500">
                  No hay verificaciones cerradas en el periodo.{' '}
                  <Link to="/admin/verificaciones" className="text-acento-700 hover:underline">
                    Ir a verificaciones
                  </Link>
                </p>
              )}
            </section>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Cifra
              titulo="Activos vigentes"
              valor={t.tarjetas.totalActivos}
              enlace="/admin/activos"
            />
            <Cifra
              titulo="Mantenimientos vencidos"
              valor={t.tarjetas.mantenimientosVencidos}
              enlace="/admin/mantenimientos"
            />
            <Cifra
              titulo={`Contratos que vencen en ${t.tarjetas.anticipacionContratosDias} días`}
              valor={t.tarjetas.contratosPorVencer}
              enlace="/admin/contratos"
            />
            <Cifra
              titulo="Bajas aprobadas en el periodo"
              valor={t.tarjetas.bajasDelPeriodo}
              enlace="/admin/bajas"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <BarrasSimples
              titulo="Activos por estado"
              filas={t.tarjetas.activosPorEstado.map((e) => ({
                nombre: NOMBRES_ESTADO[e.estado],
                cantidad: e.cantidad,
              }))}
            />
            <BarrasSimples
              titulo="Activos por sede"
              filas={t.tarjetas.activosPorSede.map((e) => ({
                nombre: e.sede,
                cantidad: e.cantidad,
              }))}
            />
            <BarrasSimples
              titulo="Activos por categoría"
              filas={t.tarjetas.activosPorCategoria.map((e) => ({
                nombre: e.categoria,
                cantidad: e.cantidad,
              }))}
            />
          </div>
        </div>
      )}
    </>
  );
}
