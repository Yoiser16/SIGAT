import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import { Aviso, Boton, EncabezadoPagina, Insignia } from '../../components/ui';

type EstadoFila = 'VALIDA' | 'DUPLICADA' | 'YA_EXISTE' | 'INVALIDA';
type TipoCoincidencia = 'EXACTO' | 'APROXIMADO' | 'NO_ENCONTRADO';

interface FilaAnalizada {
  fila: number;
  estado: EstadoFila;
  tipo: string;
  categoria: string | null;
  marca: string;
  modelo: string;
  serieOriginal: string;
  serie: string | null;
  serieIncompleta: boolean;
  sede: string | null;
  area: string | null;
  responsableTexto: string;
  duplicadaDeFila?: number;
  codigoExistente?: string;
  advertencias: string[];
  errores: string[];
}

interface Sugerencia {
  colaboradorId: string;
  nombre: string;
  documento: string;
  areaSede: string;
  puntaje: number;
}

interface ResponsableAnalizado {
  clave: string;
  texto: string;
  tipo: TipoCoincidencia;
  filas: number;
  propuestoId: string | null;
  sugerencias: Sugerencia[];
}

interface Analisis {
  id: string;
  archivo: string;
  resumen: {
    filasLeidas: number;
    validas: number;
    duplicadas: number;
    yaExistentes: number;
    invalidas: number;
    serieIncompleta: number;
    responsables: Record<TipoCoincidencia, number>;
  };
  filas: FilaAnalizada[];
  responsables: ResponsableAnalizado[];
}

interface Reporte {
  importacionId: string;
  archivo: string;
  fecha: string;
  filasLeidas: number;
  duplicadasDescartadas: number;
  yaExistentesDescartadas: number;
  invalidasDescartadas: number;
  importadas: number;
  marcadasRevision: number;
  conResponsable: number;
  sinResponsable: number;
  porCategoria: Record<string, { cantidad: number; desde: string; hasta: string }>;
  porSede: Record<string, number>;
}

const PASOS = ['Cargar archivo', 'Revisar análisis', 'Reporte de migración'];

function Pasos({ actual }: { actual: number }) {
  return (
    <ol className="mb-6 grid gap-2 sm:grid-cols-3">
      {PASOS.map((p, i) => (
        <li
          key={p}
          className={`flex items-center gap-3 rounded-md border px-4 py-3 text-sm ${i === actual ? 'border-acento-600 bg-acento-50 font-medium text-acento-800' : i < actual ? 'border-stone-200 bg-white text-stone-600' : 'border-stone-200 bg-white text-stone-400'}`}
          aria-current={i === actual ? 'step' : undefined}
        >
          <span
            className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${i <= actual ? 'bg-acento-700 text-white' : 'bg-stone-200 text-stone-500'}`}
          >
            {i < actual ? '✓' : i + 1}
          </span>
          {p}
        </li>
      ))}
    </ol>
  );
}

function Cifra({
  etiqueta,
  valor,
  tono = 'neutro',
}: {
  etiqueta: string;
  valor: number;
  tono?: 'neutro' | 'bueno' | 'alerta' | 'malo';
}) {
  const color = {
    neutro: 'text-stone-900',
    bueno: 'text-emerald-700',
    alerta: 'text-amber-700',
    malo: 'text-red-700',
  }[tono];
  return (
    <div className="tarjeta p-4">
      <div className={`text-2xl font-semibold tabular-nums ${color}`}>
        {valor.toLocaleString('es-CO')}
      </div>
      <div className="mt-1 text-xs text-stone-600">{etiqueta}</div>
    </div>
  );
}

function TablaFilas({
  filas,
  extra,
}: {
  filas: FilaAnalizada[];
  extra: (f: FilaAnalizada) => ReactNode;
}) {
  if (!filas.length)
    return <p className="p-4 text-sm text-stone-500">No hay filas en esta categoría.</p>;
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
          <tr>
            <th className="px-3 py-2">Fila</th>
            <th className="px-3 py-2">Equipo</th>
            <th className="px-3 py-2">Serie en el archivo</th>
            <th className="px-3 py-2">Sede</th>
            <th className="px-3 py-2">Detalle</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {filas.map((f) => (
            <tr key={f.fila}>
              <td className="px-3 py-2 tabular-nums">{f.fila}</td>
              <td className="px-3 py-2">
                {f.marca} {f.modelo}
                <div className="text-xs text-stone-500">{f.categoria ?? f.tipo}</div>
              </td>
              <td className="px-3 py-2 font-mono text-xs">
                {f.serieOriginal || <span className="text-stone-400">(vacía)</span>}
              </td>
              <td className="px-3 py-2">{f.sede ?? '—'}</td>
              <td className="px-3 py-2 text-xs">{extra(f)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// HU-08: asistente de importación del inventario heredado (3 pasos).
export default function Importar() {
  const cliente = useQueryClient();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [analisis, setAnalisis] = useState<Analisis | null>(null);
  const [decisiones, setDecisiones] = useState<Record<string, string | null>>({});
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [pestana, setPestana] = useState<'duplicadas' | 'incompletas' | 'responsables' | 'otras'>(
    'responsables',
  );

  const analizar = useMutation({
    mutationFn: () => {
      const datos = new FormData();
      datos.append('archivo', archivo!);
      return api.post<Analisis>('/importacion/vista-previa', datos);
    },
    onSuccess: (a) => {
      setAnalisis(a);
      // Las coincidencias aproximadas se proponen, pero el usuario puede cambiarlas.
      setDecisiones(
        Object.fromEntries(
          a.responsables.filter((r) => r.tipo !== 'EXACTO').map((r) => [r.clave, r.propuestoId]),
        ),
      );
    },
  });

  const confirmar = useMutation({
    mutationFn: () =>
      api.post<Reporte>('/importacion/confirmar', { importacionId: analisis!.id, decisiones }),
    onSuccess: (r) => {
      setReporte(r);
      cliente.invalidateQueries({ queryKey: ['activos'] });
    },
  });

  const grupos = useMemo(() => {
    const filas = analisis?.filas ?? [];
    return {
      duplicadas: filas.filter((f) => f.estado === 'DUPLICADA' || f.estado === 'YA_EXISTE'),
      incompletas: filas.filter((f) => f.estado === 'VALIDA' && f.serieIncompleta),
      otras: filas.filter(
        (f) =>
          f.estado === 'INVALIDA' ||
          (f.estado === 'VALIDA' && f.advertencias.some((a) => !a.startsWith('Serie'))),
      ),
    };
  }, [analisis]);

  const paso = reporte ? 2 : analisis ? 1 : 0;
  const pendientes = analisis?.responsables.filter((r) => r.tipo !== 'EXACTO') ?? [];

  const reiniciar = () => {
    setArchivo(null);
    setAnalisis(null);
    setReporte(null);
    setDecisiones({});
    analizar.reset();
    confirmar.reset();
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Importar inventario"
        descripcion="Migración de la hoja de cálculo heredada (inventario_ti_2025.xlsx) a SIGAT."
      />
      <Pasos actual={paso} />

      {paso === 0 && (
        <section className="tarjeta max-w-2xl space-y-4 p-6">
          <p className="text-sm text-stone-700">
            Cargue el archivo de Excel (.xlsx). El sistema reconoce las columnas{' '}
            <strong>
              Tipo, Marca, Modelo, Serie, Sede, Área, Responsable, Fecha compra, Valor, Garantía
              hasta, Propio/Arrendado y Observaciones
            </strong>
            , aunque tengan espacios o tildes distintas. En este paso{' '}
            <strong>no se guarda nada</strong>: primero verá el análisis.
          </p>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-stone-300 bg-stone-50 px-6 py-10 text-center hover:border-acento-600">
            <span className="text-sm font-medium text-stone-800">
              {archivo ? archivo.name : 'Seleccione el archivo .xlsx'}
            </span>
            <span className="text-xs text-stone-500">
              {archivo ? `${(archivo.size / 1024).toFixed(0)} KB` : 'Tamaño máximo: 5 MB'}
            </span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              aria-label="Archivo de inventario"
            />
          </label>
          {analizar.isError && <Aviso>{(analizar.error as ErrorApi).message}</Aviso>}
          <div className="flex justify-end">
            <Boton
              onClick={() => analizar.mutate()}
              disabled={!archivo}
              cargando={analizar.isPending}
            >
              Analizar archivo
            </Boton>
          </div>
        </section>
      )}

      {paso === 1 && analisis && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Cifra etiqueta="Filas leídas" valor={analisis.resumen.filasLeidas} />
            <Cifra etiqueta="Se importarán" valor={analisis.resumen.validas} tono="bueno" />
            <Cifra
              etiqueta="Duplicadas (se descartan)"
              valor={analisis.resumen.duplicadas}
              tono="alerta"
            />
            <Cifra
              etiqueta="Ya existen en SIGAT"
              valor={analisis.resumen.yaExistentes}
              tono="alerta"
            />
            <Cifra
              etiqueta="Serie incompleta (revisión)"
              valor={analisis.resumen.serieIncompleta}
              tono="alerta"
            />
            <Cifra
              etiqueta="Con errores (se descartan)"
              valor={analisis.resumen.invalidas}
              tono={analisis.resumen.invalidas ? 'malo' : 'neutro'}
            />
          </div>

          <section className="tarjeta overflow-hidden">
            <div
              className="flex flex-wrap gap-1 border-b border-stone-200 px-3 pt-3"
              role="tablist"
            >
              {(
                [
                  ['responsables', `Responsables por confirmar (${pendientes.length})`],
                  ['duplicadas', `Duplicadas (${grupos.duplicadas.length})`],
                  ['incompletas', `Serie incompleta (${grupos.incompletas.length})`],
                  ['otras', `Errores y advertencias (${grupos.otras.length})`],
                ] as const
              ).map(([clave, texto]) => (
                <button
                  key={clave}
                  role="tab"
                  aria-selected={pestana === clave}
                  onClick={() => setPestana(clave)}
                  className={`rounded-t-md px-4 py-2 text-sm font-medium ${pestana === clave ? 'border border-b-white border-stone-200 bg-white text-acento-800 -mb-px' : 'text-stone-600 hover:text-stone-900'}`}
                >
                  {texto}
                </button>
              ))}
            </div>

            {pestana === 'responsables' && (
              <div>
                <p className="px-4 py-3 text-sm text-stone-600">
                  {analisis.resumen.responsables.EXACTO} nombres coinciden exactamente con un
                  colaborador y se vinculan solos. Revise los siguientes: la sugerencia se basa en
                  la similitud del nombre. Las coincidencias dudosas no se preseleccionan: elija
                  usted la persona correcta. Si ninguna opción es correcta, deje «Sin responsable»
                  (el activo quedará disponible y el nombre original se guardará en observaciones).
                </p>
                <div className="max-h-[28rem] overflow-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">Escrito en el archivo</th>
                        <th className="px-3 py-2">Coincidencia</th>
                        <th className="px-3 py-2">Vincular con</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {pendientes.map((r) => (
                        <tr key={r.clave}>
                          <td className="px-3 py-2">
                            {r.texto}
                            <div className="text-xs text-stone-500">{r.filas} fila(s)</div>
                          </td>
                          <td className="px-3 py-2">
                            {r.tipo === 'APROXIMADO' && r.propuestoId ? (
                              <Insignia className="bg-amber-50 text-amber-800 ring-amber-600/20">
                                Aproximada
                              </Insignia>
                            ) : r.tipo === 'APROXIMADO' ? (
                              <Insignia className="bg-orange-50 text-orange-800 ring-orange-600/20">
                                Dudosa: elija manualmente
                              </Insignia>
                            ) : (
                              <Insignia className="bg-red-50 text-red-700 ring-red-600/20">
                                No encontrado
                              </Insignia>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              className="campo-texto"
                              aria-label={`Responsable para ${r.texto}`}
                              value={decisiones[r.clave] ?? ''}
                              onChange={(e) =>
                                setDecisiones((d) => ({ ...d, [r.clave]: e.target.value || null }))
                              }
                            >
                              <option value="">Sin responsable</option>
                              {r.sugerencias.map((s) => (
                                <option key={s.colaboradorId} value={s.colaboradorId}>
                                  {s.nombre} · CC {s.documento} · {s.areaSede} (
                                  {Math.round(s.puntaje * 100)} %)
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                      {!pendientes.length && (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-stone-500">
                            Todos los responsables coinciden exactamente.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {pestana === 'duplicadas' && (
              <TablaFilas
                filas={grupos.duplicadas}
                extra={(f) =>
                  f.estado === 'YA_EXISTE'
                    ? `Ya registrada en SIGAT como ${f.codigoExistente}`
                    : `Misma serie que la fila ${f.duplicadaDeFila} (${f.serie})`
                }
              />
            )}
            {pestana === 'incompletas' && (
              <TablaFilas
                filas={grupos.incompletas}
                extra={() => 'Se importa marcado «Requiere revisión»'}
              />
            )}
            {pestana === 'otras' && (
              <TablaFilas
                filas={grupos.otras}
                extra={(f) => [...f.errores, ...f.advertencias].join(' ')}
              />
            )}
          </section>

          {confirmar.isError && <Aviso>{(confirmar.error as ErrorApi).message}</Aviso>}
          <div className="flex flex-wrap justify-end gap-2">
            <Boton variante="secundario" onClick={reiniciar} disabled={confirmar.isPending}>
              Cargar otro archivo
            </Boton>
            <Boton
              onClick={() => confirmar.mutate()}
              cargando={confirmar.isPending}
              disabled={!analisis.resumen.validas}
            >
              Confirmar e importar {analisis.resumen.validas.toLocaleString('es-CO')} activos
            </Boton>
          </div>
        </div>
      )}

      {paso === 2 && reporte && (
        <div className="space-y-6">
          <Aviso tipo="exito">
            Importación completada: se crearon {reporte.importadas.toLocaleString('es-CO')} activos
            con código nuevo. El reporte quedó guardado y la operación está registrada en la
            bitácora.
          </Aviso>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Cifra etiqueta="Filas leídas" valor={reporte.filasLeidas} />
            <Cifra
              etiqueta="Duplicadas descartadas"
              valor={reporte.duplicadasDescartadas + reporte.yaExistentesDescartadas}
              tono="alerta"
            />
            <Cifra etiqueta="Con errores descartadas" valor={reporte.invalidasDescartadas} />
            <Cifra etiqueta="Importadas" valor={reporte.importadas} tono="bueno" />
            <Cifra
              etiqueta="Marcadas para revisión"
              valor={reporte.marcadasRevision}
              tono="alerta"
            />
            <Cifra etiqueta="Con responsable" valor={reporte.conResponsable} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="tarjeta p-5">
              <h2 className="mb-3 font-semibold">Códigos generados por categoría</h2>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-stone-100">
                  {Object.entries(reporte.porCategoria).map(([prefijo, c]) => (
                    <tr key={prefijo}>
                      <td className="py-2 font-medium">{prefijo}</td>
                      <td className="py-2 tabular-nums">{c.cantidad}</td>
                      <td className="py-2 font-mono text-xs text-stone-600">
                        {c.desde} → {c.hasta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="tarjeta p-5">
              <h2 className="mb-3 font-semibold">Activos por sede</h2>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-stone-100">
                  {Object.entries(reporte.porSede).map(([sede, n]) => (
                    <tr key={sede}>
                      <td className="py-2 font-medium">{sede}</td>
                      <td className="py-2 text-right tabular-nums">{n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-xs text-stone-500">
                Identificador de la importación: {reporte.importacionId}
              </p>
            </section>
          </div>
          <div className="flex justify-end gap-2">
            <Link to="/admin/activos?requiereRevision=true">
              <Boton variante="secundario">Ver activos para revisión</Boton>
            </Link>
            <Link to="/admin/activos">
              <Boton>Ir al listado de activos</Boton>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
