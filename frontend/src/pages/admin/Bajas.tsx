import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { EstadoSolicitudBaja, SolicitudBaja } from '../../api/tipos';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  EstadoActivoBadge,
  Insignia,
  Modal,
} from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora, nombreCompleto } from '../../lib/formato';
import { ESTADOS_BAJA, NOMBRES_MOTIVO_BAJA } from '../../lib/movimientos';

// HU-25: solicitudes de baja. Coordinador y administrador aprueban o rechazan.
export default function Bajas() {
  const { puede } = useSesion();
  const autoriza = puede('bajas:autorizar');
  const cliente = useQueryClient();
  const [estado, setEstado] = useState<EstadoSolicitudBaja | ''>('PENDIENTE');
  const [resolver, setResolver] = useState<{
    solicitud: SolicitudBaja;
    decision: 'aprobar' | 'rechazar';
  } | null>(null);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<ErrorApi | null>(null);

  const solicitudes = useQuery({
    queryKey: ['bajas', estado],
    queryFn: () => api.get<SolicitudBaja[]>('/bajas', { estado }),
  });

  const resolucion = useMutation({
    mutationFn: () =>
      api.post(`/bajas/${resolver!.solicitud.id}/${resolver!.decision}`, {
        comentario: comentario.trim() || undefined,
      }),
    onSuccess: () => {
      setResolver(null);
      cliente.invalidateQueries({ queryKey: ['bajas'] });
      cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
      cliente.invalidateQueries({ queryKey: ['activos'] });
    },
    onError: (e) =>
      setError(
        e instanceof ErrorApi
          ? e
          : new ErrorApi(0, 'ERROR', 'No fue posible resolver la solicitud.'),
      ),
  });

  const abrir = (solicitud: SolicitudBaja, decision: 'aprobar' | 'rechazar') => {
    setError(null);
    setComentario('');
    setResolver({ solicitud, decision });
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Bajas de activos"
        descripcion="Las solicitudes se hacen desde la hoja de vida del activo. Solo el coordinador de TI o el administrador las aprueban."
      />
      <div className="tarjeta mb-4 flex flex-wrap items-center gap-3 p-4">
        <label className="text-sm text-stone-700">
          Estado{' '}
          <select
            className="campo-texto ml-2 inline-block w-48"
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoSolicitudBaja | '')}
          >
            <option value="PENDIENTE">Pendientes</option>
            <option value="APROBADA">Aprobadas</option>
            <option value="RECHAZADA">Rechazadas</option>
            <option value="">Todas</option>
          </select>
        </label>
      </div>

      {solicitudes.isLoading ? (
        <Cargando />
      ) : (
        <div className="space-y-3">
          {solicitudes.data?.map((s) => (
            <article key={s.id} className="tarjeta p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/activos/${s.activo!.id}`}
                      className="font-mono text-sm font-bold text-acento-700 hover:underline"
                    >
                      {s.activo!.codigo}
                    </Link>
                    <span className="text-sm">
                      {s.activo!.marca} {s.activo!.modelo} · {s.activo!.sede.nombre}
                    </span>
                    <EstadoActivoBadge estado={s.activo!.estado} />
                    <Insignia className={ESTADOS_BAJA[s.estado].clase}>
                      {ESTADOS_BAJA[s.estado].texto}
                    </Insignia>
                  </div>
                  <p className="mt-2 text-sm">
                    <strong>{NOMBRES_MOTIVO_BAJA[s.motivo]}:</strong> {s.justificacion}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Solicitó {nombreCompleto(s.solicitadaPor.colaborador)} ·{' '}
                    {formatearFechaHora(s.creadoEn)}
                    {s.activo!.responsable &&
                      ` · Responsable actual: ${nombreCompleto(s.activo!.responsable)}`}
                  </p>
                  {s.resueltaPor && (
                    <p className="mt-1 text-xs text-stone-600">
                      Resolvió {nombreCompleto(s.resueltaPor.colaborador)} ·{' '}
                      {formatearFechaHora(s.fechaResolucion)}
                      {s.comentarioResolucion && ` · «${s.comentarioResolucion}»`}
                    </p>
                  )}
                </div>
                {autoriza && s.estado === 'PENDIENTE' && (
                  <div className="flex gap-2">
                    <Boton variante="secundario" onClick={() => abrir(s, 'rechazar')}>
                      Rechazar
                    </Boton>
                    <Boton variante="peligro" onClick={() => abrir(s, 'aprobar')}>
                      Aprobar baja
                    </Boton>
                  </div>
                )}
              </div>
            </article>
          ))}
          {!solicitudes.data?.length && (
            <p className="tarjeta p-8 text-center text-sm text-stone-500">
              No hay solicitudes en este estado.
            </p>
          )}
        </div>
      )}

      <Modal
        abierto={!!resolver}
        titulo={resolver?.decision === 'aprobar' ? 'Aprobar la baja' : 'Rechazar la solicitud'}
        onCerrar={() => setResolver(null)}
      >
        {resolver && (
          <div className="space-y-4">
            {error && <Aviso>{error.message}</Aviso>}
            {resolver.decision === 'aprobar' ? (
              <p className="text-sm text-stone-700">
                El activo <strong>{resolver.solicitud.activo!.codigo}</strong> quedará{' '}
                <strong>dado de baja</strong>: sale de los listados, pero conserva su historia.
                {resolver.solicitud.activo!.estado === 'ASIGNADO' &&
                  (['PERDIDA', 'HURTO'].includes(resolver.solicitud.motivo)
                    ? ' Como es una pérdida o un hurto, se registrará automáticamente la desvinculación del responsable.'
                    : ' Está asignado: primero debe registrarse la devolución con su acta.')}
              </p>
            ) : (
              <p className="text-sm text-stone-700">
                El activo seguirá en el inventario. Explique el motivo del rechazo.
              </p>
            )}
            <Campo
              etiqueta={
                resolver.decision === 'aprobar' ? 'Comentario (opcional)' : 'Motivo del rechazo'
              }
              obligatorio={resolver.decision === 'rechazar'}
              error={error?.porCampo.comentario}
            >
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  className="campo-texto"
                  value={comentario}
                  onChange={(e) => setComentario(e.target.value)}
                />
              )}
            </Campo>
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setResolver(null)}>
                Cancelar
              </Boton>
              <Boton
                variante={resolver.decision === 'aprobar' ? 'peligro' : 'primario'}
                cargando={resolucion.isPending}
                disabled={resolver.decision === 'rechazar' && comentario.trim().length < 5}
                onClick={() => resolucion.mutate()}
              >
                {resolver.decision === 'aprobar' ? 'Sí, dar de baja' : 'Rechazar solicitud'}
              </Boton>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
