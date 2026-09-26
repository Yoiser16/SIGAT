import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { ActivoResumido, Lectura, Rol, SesionVerificacion } from '../../api/tipos';
import { BotonesExportar } from '../../components/BotonesExportar';
import { Aviso, Boton, Cargando, EncabezadoPagina, Insignia, Modal } from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora, NOMBRES_ROL, nombreCompleto } from '../../lib/formato';

interface Disponible {
  id: string;
  rol: Rol;
  colaborador: { nombres: string; apellidos: string };
}

function Cifra({
  etiqueta,
  valor,
  tono = 'text-stone-900',
}: {
  etiqueta: string;
  valor: ReactNode;
  tono?: string;
}) {
  return (
    <div className="tarjeta p-4">
      <div className={`text-2xl font-semibold tabular-nums ${tono}`}>{valor}</div>
      <div className="mt-1 text-xs text-stone-600">{etiqueta}</div>
    </div>
  );
}

function TablaActivos({
  filas,
  detalle,
}: {
  filas: { codigo: string; activo: ActivoResumido | null; nota?: string | null }[];
  detalle?: boolean;
}) {
  if (!filas.length) return <p className="p-4 text-sm text-stone-500">Ninguno.</p>;
  return (
    <div className="max-h-[28rem] overflow-auto">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
          <tr>
            <th className="px-3 py-2">Código</th>
            <th className="px-3 py-2">Equipo</th>
            <th className="px-3 py-2">Registrado en</th>
            <th className="px-3 py-2">Responsable</th>
            {detalle && <th className="px-3 py-2">Detalle</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {filas.map((f) => (
            <tr key={f.codigo}>
              <td className="px-3 py-2 font-mono text-xs">
                {f.activo ? (
                  <Link
                    className="text-acento-700 hover:underline"
                    to={`/admin/activos/${f.activo.id}`}
                  >
                    {f.codigo}
                  </Link>
                ) : (
                  f.codigo
                )}
              </td>
              <td className="px-3 py-2">
                {f.activo ? `${f.activo.marca} ${f.activo.modelo}` : '—'}
              </td>
              <td className="px-3 py-2">
                {f.activo
                  ? `${f.activo.sede.nombre} · ${f.activo.area?.nombre ?? 'Sin área'}`
                  : '—'}
              </td>
              <td className="px-3 py-2">
                {f.activo?.responsable ? nombreCompleto(f.activo.responsable) : '—'}
              </td>
              {detalle && <td className="px-3 py-2 text-xs text-stone-600">{f.nota ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const deLecturas = (l: Lectura[]) =>
  l.map((x) => ({ codigo: x.codigoLeido, activo: x.activo, nota: x.detalleDiferencia }));

type Pestana = 'faltantes' | 'conDiferencia' | 'otraSede' | 'noRegistrados' | 'encontrados';

// HU-17: resultado y conciliación de una sesión de verificación.
export default function VerificacionDetalle() {
  const { id } = useParams();
  const { usuario, puede } = useSesion();
  const cliente = useQueryClient();
  const [pestana, setPestana] = useState<Pestana>('faltantes');
  const [confirmar, setConfirmar] = useState(false);
  const consulta = useQuery({
    queryKey: ['verificacion', id],
    queryFn: () => api.get<SesionVerificacion>(`/verificaciones/${id}`),
    // Mientras está abierta, se actualiza sola cada 5 segundos.
    refetchInterval: (q) => (q.state.data?.estado === 'ABIERTA' ? 5000 : false),
  });
  const cerrar = useMutation({
    mutationFn: () => api.post<SesionVerificacion>(`/verificaciones/${id}/cerrar`),
    onSuccess: (s) => {
      cliente.setQueryData(['verificacion', id], s);
      cliente.invalidateQueries({ queryKey: ['verificaciones'] });
      setConfirmar(false);
    },
  });

  // Participantes: un técnico puede unirse a una sesión abierta, y quien participa
  // puede agregar a sus compañeros (§5.7).
  const [agregar, setAgregar] = useState<Set<string> | null>(null);
  const disponibles = useQuery({
    queryKey: ['verificaciones', 'participantes'],
    queryFn: () => api.get<Disponible[]>('/verificaciones/participantes-disponibles'),
    enabled: agregar !== null,
  });
  const participar = useMutation({
    mutationFn: (usuarioIds: string[]) =>
      api.post<SesionVerificacion>(`/verificaciones/${id}/participantes`, { usuarioIds }),
    onSuccess: (s) => {
      cliente.setQueryData(['verificacion', id], s);
      cliente.invalidateQueries({ queryKey: ['verificaciones'] });
      setAgregar(null);
    },
  });

  if (consulta.isLoading) return <Cargando />;
  if (!consulta.data) return <Aviso>{(consulta.error as Error)?.message}</Aviso>;
  const s = consulta.data;
  const r = s.resumen;
  const c = s.conciliacion;
  const abierta = s.estado === 'ABIERTA';
  const participo = s.participantes.some((p) => p.id === usuario?.id);
  const leidos = r.totalEncontrados + r.totalConDiferencia;
  const avance = r.totalEsperados ? Math.round((leidos / r.totalEsperados) * 1000) / 10 : 0;
  const yaParticipan = new Set(s.participantes.map((p) => p.id));

  const pestanas: [Pestana, string, number, string | null][] = [
    ['faltantes', 'Faltantes', c.faltantes.length, c.accionesSugeridas.FALTANTE],
    [
      'conDiferencia',
      'Con diferencia',
      c.conDiferencia.length,
      c.accionesSugeridas.ENCONTRADO_CON_DIFERENCIA,
    ],
    ['otraSede', 'De otra sede', c.otraSede.length, c.accionesSugeridas.OTRA_SEDE],
    ['noRegistrados', 'No registrados', c.noRegistrados.length, c.accionesSugeridas.NO_REGISTRADO],
    ['encontrados', 'Encontrados', c.encontrados.length, null],
  ];
  const actual = pestanas.find((p) => p[0] === pestana)!;

  return (
    <>
      <EncabezadoPagina
        titulo={`Verificación · ${s.sede.nombre}`}
        descripcion={`Inicio: ${formatearFechaHora(s.inicio)}${s.fin ? ` · Cierre: ${formatearFechaHora(s.fin)}` : ' · En curso (se actualiza cada 5 s)'}`}
        acciones={
          <>
            <Link to="/admin/verificaciones">
              <Boton variante="secundario">Volver</Boton>
            </Link>
            {abierta && !participo && puede('verificaciones:ejecutar') && (
              <Boton
                onClick={() => participar.mutate([usuario!.id])}
                cargando={participar.isPending}
              >
                Unirme a esta verificación
              </Boton>
            )}
            {abierta && participo && (
              <>
                <Boton variante="secundario" onClick={() => setAgregar(new Set())}>
                  Agregar participantes
                </Boton>
                <Link to={`/campo/verificacion/${s.id}`}>
                  <Boton variante="secundario">Escanear (modo campo)</Boton>
                </Link>
                <Boton onClick={() => setConfirmar(true)}>Cerrar sesión</Boton>
              </>
            )}
            {!abierta && (
              <BotonesExportar
                ruta={`/verificaciones/${s.id}/reporte`}
                formatos={['pdf', 'xlsx']}
                etiqueta="Descargar"
              />
            )}
          </>
        }
      />
      {(cerrar.isError || participar.isError) && (
        <div className="mb-4">
          <Aviso>{((cerrar.error ?? participar.error) as ErrorApi).message}</Aviso>
        </div>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <Cifra etiqueta="Esperados" valor={r.totalEsperados} />
        <Cifra etiqueta="Encontrados" valor={r.totalEncontrados} tono="text-emerald-700" />
        <Cifra etiqueta="Con diferencia" valor={r.totalConDiferencia} tono="text-amber-700" />
        <Cifra
          etiqueta={abierta ? 'Por encontrar' : 'Faltantes'}
          valor={r.totalFaltantes}
          tono="text-red-700"
        />
        <Cifra etiqueta="De otra sede" valor={r.totalOtraSede} tono="text-violet-700" />
        <Cifra etiqueta="No registrados" valor={r.totalNoRegistrados} tono="text-red-700" />
        {/* Mientras está abierta, el índice sería engañoso (lo no leído aún cuenta como
            faltante): se muestra el avance y el índice aparece al cerrar (§5.7). */}
        {abierta ? (
          <Cifra etiqueta="Avance de lectura" valor={`${avance.toLocaleString('es-CO')} %`} />
        ) : (
          <Cifra
            etiqueta="Índice de discrepancia"
            valor={`${Number(r.indiceDiscrepancia).toLocaleString('es-CO')} %`}
          />
        )}
        <Cifra
          etiqueta={abierta ? 'Horas-técnico (hasta ahora)' : 'Horas-técnico'}
          valor={Number(r.horasTecnico).toLocaleString('es-CO')}
        />
      </div>
      <p className="mb-6 text-xs text-stone-500">
        {abierta && 'El índice de discrepancia se calcula al cerrar la sesión. '}
        Índice de discrepancia = (faltantes + encontrados con diferencia) ÷ esperados × 100. Los
        sobrantes (de otra sede y no registrados) se informan aparte. Horas-técnico = duración ×{' '}
        {s.participantes.length} {s.participantes.length === 1 ? 'participante' : 'participantes'}:{' '}
        {s.participantes.map((p) => nombreCompleto(p.colaborador)).join(', ')}.
      </p>

      <section className="tarjeta overflow-hidden">
        <div className="flex flex-wrap gap-1 border-b border-stone-200 px-3 pt-3" role="tablist">
          {pestanas.map(([clave, texto, n]) => (
            <button
              key={clave}
              role="tab"
              aria-selected={pestana === clave}
              onClick={() => setPestana(clave)}
              className={`rounded-t-md px-4 py-2 text-sm font-medium ${pestana === clave ? '-mb-px border border-stone-200 border-b-white bg-white text-acento-800' : 'text-stone-600 hover:text-stone-900'}`}
            >
              {texto} ({n})
            </button>
          ))}
        </div>
        {actual[3] && (
          <div className="border-b border-stone-100 bg-stone-50 px-4 py-2 text-sm text-stone-700">
            <Insignia className="mr-2 bg-white text-stone-700 ring-stone-300">
              Acción sugerida
            </Insignia>
            {actual[3]}
          </div>
        )}
        {pestana === 'faltantes' && (
          <TablaActivos filas={c.faltantes.map((a) => ({ codigo: a.codigo, activo: a }))} />
        )}
        {pestana === 'conDiferencia' && (
          <TablaActivos filas={deLecturas(c.conDiferencia)} detalle />
        )}
        {pestana === 'otraSede' && <TablaActivos filas={deLecturas(c.otraSede)} detalle />}
        {pestana === 'noRegistrados' && (
          <TablaActivos filas={deLecturas(c.noRegistrados)} detalle />
        )}
        {pestana === 'encontrados' && <TablaActivos filas={deLecturas(c.encontrados)} detalle />}
      </section>

      <Modal
        abierto={confirmar}
        titulo="¿Cerrar la verificación?"
        onCerrar={() => setConfirmar(false)}
      >
        <p className="text-sm text-stone-700">
          Quedan <strong>{r.totalFaltantes}</strong> activos sin leer. Al cerrar, no se podrán
          registrar más lecturas y se guardarán el índice de discrepancia y las horas-técnico.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Boton variante="secundario" onClick={() => setConfirmar(false)}>
            Seguir abierta
          </Boton>
          <Boton onClick={() => cerrar.mutate()} cargando={cerrar.isPending}>
            Sí, cerrar
          </Boton>
        </div>
      </Modal>
      <Modal
        abierto={agregar !== null}
        titulo="Agregar participantes"
        onCerrar={() => setAgregar(null)}
      >
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Las horas-técnico se calculan con el número de participantes.
          </p>
          <div className="max-h-64 space-y-1 overflow-auto rounded-md border border-stone-200 p-2">
            {disponibles.data
              ?.filter((d) => !yaParticipan.has(d.id))
              .map((d) => (
                <label
                  key={d.id}
                  className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-stone-50"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-acento-700"
                    checked={!!agregar?.has(d.id)}
                    onChange={() =>
                      setAgregar((a) => {
                        const n = new Set(a);
                        if (n.has(d.id)) n.delete(d.id);
                        else n.add(d.id);
                        return n;
                      })
                    }
                  />
                  {nombreCompleto(d.colaborador)}
                  <span className="text-xs text-stone-500">· {NOMBRES_ROL[d.rol]}</span>
                </label>
              ))}
            {disponibles.data && !disponibles.data.some((d) => !yaParticipan.has(d.id)) && (
              <p className="p-2 text-sm text-stone-500">
                Todos los usuarios disponibles ya participan.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setAgregar(null)}>
              Cancelar
            </Boton>
            <Boton
              disabled={!agregar?.size}
              cargando={participar.isPending}
              onClick={() => participar.mutate([...(agregar ?? [])])}
            >
              Agregar
            </Boton>
          </div>
        </div>
      </Modal>
    </>
  );
}
