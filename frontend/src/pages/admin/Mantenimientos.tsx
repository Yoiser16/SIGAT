import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type {
  Mantenimiento,
  RespuestaMantenimientos,
  ResultadoRevisionAlertas,
  TipoMantenimiento,
  VistaMantenimientos,
} from '../../api/tipos';
import { BotonesExportar } from '../../components/BotonesExportar';
import { ModalEjecutarMantenimiento } from '../../components/FormulariosMantenimiento';
import {
  Aviso,
  Boton,
  Cargando,
  EncabezadoPagina,
  EstadoActivoBadge,
  Insignia,
  Paginacion,
} from '../../components/ui';
import { useSedes } from '../../hooks/useCatalogos';
import { useSesion } from '../../hooks/useSesion';
import { formatearFecha, formatearMoneda, nombreCompleto } from '../../lib/formato';
import {
  describirPlazo,
  NOMBRES_TIPO_MANTENIMIENTO,
  situacion,
  SITUACIONES,
} from '../../lib/mantenimientos';

const PESTANAS: { vista: VistaMantenimientos; texto: string }[] = [
  { vista: 'vencidos', texto: 'Vencidos' },
  { vista: 'proximos', texto: 'Próximos' },
  { vista: 'ejecutados', texto: 'Ejecutados' },
  { vista: 'todos', texto: 'Todos' },
];

function Indicador({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="tarjeta p-4">
      <div className="text-xs font-medium text-stone-500">{titulo}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{valor}</div>
      {nota && <div className="mt-0.5 text-xs text-stone-500">{nota}</div>}
    </div>
  );
}

// HU-28: mantenimientos próximos, vencidos y ejecutados. HU-29: revisión manual de alertas.
export default function Mantenimientos() {
  const { puede } = useSesion();
  const cliente = useQueryClient();
  const { data: sedes } = useSedes();
  const [vista, setVista] = useState<VistaMantenimientos>('proximos');
  const [tipo, setTipo] = useState<TipoMantenimiento | ''>('');
  const [sedeId, setSedeId] = useState('');
  const [q, setQ] = useState('');
  const [pagina, setPagina] = useState(1);
  const [ejecutar, setEjecutar] = useState<Mantenimiento | null>(null);
  const [revision, setRevision] = useState<ResultadoRevisionAlertas | null>(null);
  const [errorRevision, setErrorRevision] = useState<string | null>(null);

  const consulta = useQuery({
    queryKey: ['mantenimientos', vista, tipo, sedeId, q, pagina],
    queryFn: () =>
      api.get<RespuestaMantenimientos>('/mantenimientos', {
        vista,
        tipo,
        sedeId,
        q: q.trim(),
        pagina,
        tamano: 25,
      }),
    placeholderData: (anterior) => anterior,
  });

  const revisar = useMutation({
    mutationFn: () => api.post<ResultadoRevisionAlertas>('/alertas/ejecutar'),
    onSuccess: (r) => {
      setRevision(r);
      setErrorRevision(null);
      cliente.invalidateQueries({ queryKey: ['notificaciones'] });
      cliente.invalidateQueries({ queryKey: ['mantenimientos'] });
    },
    onError: (e) =>
      setErrorRevision(e instanceof ErrorApi ? e.message : 'No fue posible ejecutar la revisión.'),
  });

  const r = consulta.data?.resumen;
  const gestiona = puede('mantenimientos:gestionar');
  const cambiarVista = (v: VistaMantenimientos) => {
    setVista(v);
    setPagina(1);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Mantenimientos"
        descripcion="Los preventivos se programan solos según la frecuencia de cada categoría. Los correctivos se reportan desde la hoja de vida del activo."
        acciones={
          <>
            <BotonesExportar
              ruta="/exportar/mantenimientos"
              filtros={{ vista, tipo, sedeId, q: q.trim() }}
            />
            {puede('parametros:editar') && (
              <Boton
                variante="secundario"
                cargando={revisar.isPending}
                onClick={() => revisar.mutate()}
              >
                Ejecutar revisión de alertas ahora
              </Boton>
            )}
          </>
        }
      />

      {errorRevision && (
        <div className="mb-4">
          <Aviso>{errorRevision}</Aviso>
        </div>
      )}
      {revision && (
        <div className="mb-4">
          <Aviso tipo={revision.correo.enviado ? 'exito' : 'advertencia'}>
            <strong>Revisión de alertas ejecutada:</strong> {revision.alertas.total} pendientes (
            {revision.alertas.mantenimientosVencidos.length} preventivos vencidos,{' '}
            {revision.alertas.mantenimientosPorVencer.length} por vencer,{' '}
            {revision.alertas.garantias.length} garantías, {revision.alertas.contratos.length}{' '}
            contratos y {revision.alertas.traslados.length} traslados).{' '}
            {revision.correo.enviado
              ? `Correo enviado a ${revision.correo.destinatarios.join(', ')}.`
              : `El servidor de correo no respondió; el correo quedó guardado en storage/${revision.correo.archivo ?? ''}.`}{' '}
            Se crearon {revision.notificaciones} notificaciones.
          </Aviso>
        </div>
      )}

      {r && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador titulo="Preventivos vencidos" valor={String(r.vencidos)} />
          <Indicador
            titulo={`Vencen en los próximos ${r.anticipacionDias} días`}
            valor={String(r.porVencer)}
          />
          <Indicador titulo="Programados a futuro" valor={String(r.proximos)} />
          <Indicador
            titulo="Preventivos a tiempo"
            valor={
              r.porcentajeATiempo === null
                ? '—'
                : `${r.porcentajeATiempo.toLocaleString('es-CO')} %`
            }
            nota={`${r.preventivosATiempo} de ${r.preventivosEjecutados} ejecutados (tolerancia ${r.toleranciaDias} días)`}
          />
        </div>
      )}

      <div className="tarjeta mb-4 flex flex-wrap items-center gap-3 p-4">
        <div role="tablist" aria-label="Vista" className="flex gap-1 rounded-md bg-stone-100 p-1">
          {PESTANAS.map((p) => (
            <button
              key={p.vista}
              type="button"
              role="tab"
              aria-selected={vista === p.vista}
              onClick={() => cambiarVista(p.vista)}
              className={`rounded px-3 py-1.5 text-sm font-medium ${vista === p.vista ? 'bg-white shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}
            >
              {p.texto}
            </button>
          ))}
        </div>
        <select
          aria-label="Tipo"
          className="campo-texto w-40"
          value={tipo}
          onChange={(e) => {
            setTipo(e.target.value as TipoMantenimiento | '');
            setPagina(1);
          }}
        >
          <option value="">Todos los tipos</option>
          <option value="PREVENTIVO">Preventivos</option>
          <option value="CORRECTIVO">Correctivos</option>
        </select>
        <select
          aria-label="Sede"
          className="campo-texto w-48"
          value={sedeId}
          onChange={(e) => {
            setSedeId(e.target.value);
            setPagina(1);
          }}
        >
          <option value="">Todas las sedes</option>
          {sedes?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Código del activo"
          placeholder="Código del activo"
          className="campo-texto w-48"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPagina(1);
          }}
        />
      </div>

      {consulta.isLoading ? (
        <Cargando />
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Activo</th>
                <th>Tipo</th>
                <th>Situación</th>
                <th>Programado</th>
                <th>Ejecución</th>
                <th className="sr-only">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {consulta.data?.datos.map((m) => {
                const s = SITUACIONES[situacion(m, r?.anticipacionDias)];
                return (
                  <tr key={m.id}>
                    <td>
                      <Link
                        to={`/admin/activos/${m.activo!.id}`}
                        className="font-mono text-sm font-bold text-acento-700 hover:underline"
                      >
                        {m.activo!.codigo}
                      </Link>
                      <div className="text-xs text-stone-500">
                        {m.activo!.marca} {m.activo!.modelo} · {m.activo!.sede.nombre}
                      </div>
                    </td>
                    <td className="text-sm">
                      {NOMBRES_TIPO_MANTENIMIENTO[m.tipo]}
                      {m.activo!.estado === 'EN_MANTENIMIENTO' && m.estado === 'PROGRAMADO' && (
                        <div className="mt-1">
                          <EstadoActivoBadge estado="EN_MANTENIMIENTO" />
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Insignia className={s.clase}>{s.texto}</Insignia>
                        {m.aTiempo !== null && (
                          <Insignia
                            className={
                              m.aTiempo
                                ? 'bg-emerald-50 text-emerald-800 ring-emerald-600/20'
                                : 'bg-red-50 text-red-800 ring-red-600/20'
                            }
                          >
                            {m.aTiempo ? 'A tiempo' : 'Fuera de tiempo'}
                          </Insignia>
                        )}
                      </div>
                    </td>
                    <td className="text-sm whitespace-nowrap">
                      {formatearFecha(m.fechaProgramada)}
                      {m.estado === 'PROGRAMADO' && (
                        <div className="text-xs text-stone-500">
                          {describirPlazo(m.fechaProgramada)}
                        </div>
                      )}
                    </td>
                    <td className="max-w-sm text-sm">
                      {m.estado === 'EJECUTADO' ? (
                        <>
                          {formatearFecha(m.fechaEjecucion)}
                          {m.tecnico && ` · ${nombreCompleto(m.tecnico.colaborador)}`}
                          {m.costo && ` · ${formatearMoneda(m.costo)}`}
                          <div
                            className="truncate text-xs text-stone-500"
                            title={m.actividades ?? ''}
                          >
                            {m.actividades}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-stone-500">{m.diagnostico ?? '—'}</span>
                      )}
                    </td>
                    <td className="text-right">
                      {gestiona && m.estado === 'PROGRAMADO' && (
                        <Boton variante="secundario" onClick={() => setEjecutar(m)}>
                          Registrar ejecución
                        </Boton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!consulta.data?.datos.length && (
            <p className="p-8 text-center text-sm text-stone-500">
              No hay mantenimientos en esta vista.
            </p>
          )}
          {consulta.data && (
            <Paginacion
              pagina={pagina}
              tamano={consulta.data.tamano}
              total={consulta.data.total}
              onCambiar={setPagina}
            />
          )}
        </div>
      )}

      <ModalEjecutarMantenimiento
        mantenimiento={ejecutar}
        codigoActivo={ejecutar?.activo?.codigo ?? ''}
        onCerrar={() => setEjecutar(null)}
      />
    </>
  );
}
