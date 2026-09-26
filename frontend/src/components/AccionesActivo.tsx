/**
 * Acciones sobre un activo según su estado y el rol (§5.2): asignar, devolver,
 * trasladar, recibir traslado, registrar mantenimiento (HU-27) y solicitar baja. Se usa en la hoja de vida del
 * escritorio y del celular.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import type { HojaDeVida, MotivoBaja, Movimiento, TrasladoPendiente } from '../api/tipos';
import { useSedes } from '../hooks/useCatalogos';
import { useSesion } from '../hooks/useSesion';
import { nombreCompleto } from '../lib/formato';
import { NOMBRES_MOTIVO_BAJA, NOMBRES_MOVIMIENTO } from '../lib/movimientos';
import { ModalCorrectivo, ModalEjecutarMantenimiento } from './FormulariosMantenimiento';
import { SelectorColaborador, type ColaboradorElegido } from './SelectorColaborador';
import { Aviso, Boton, Campo, Modal } from './ui';

type Accion = 'asignar' | 'devolver' | 'trasladar' | 'recibir' | 'baja';

const MOTIVOS: MotivoBaja[] = ['OBSOLESCENCIA', 'DANO_IRREPARABLE', 'PERDIDA', 'HURTO'];

export function AccionesActivo({ hoja, movil = false }: { hoja: HojaDeVida; movil?: boolean }) {
  const a = hoja.activo;
  const { puede } = useSesion();
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const { data: sedes } = useSedes();
  const [accion, setAccion] = useState<Accion | null>(null);
  const [colaborador, setColaborador] = useState<ColaboradorElegido | null>(null);
  const [sedeDestinoId, setSedeDestinoId] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [motivo, setMotivo] = useState<MotivoBaja | ''>('');
  const [error, setError] = useState<ErrorApi | null>(null);
  const [mantenimiento, setMantenimiento] = useState<'ejecutar' | 'correctivo' | null>(null);

  const pendiente = hoja.movimientos.find((m) => m.estadoFirma === 'PENDIENTE');
  const bajaPendiente = hoja.bajas.find((b) => b.estado === 'PENDIENTE');
  const retirado = a.estado === 'DADO_DE_BAJA' || a.estado === 'DEVUELTO_PROVEEDOR';
  const rutaFirma = (movimientoId: string) =>
    movil ? `/campo/acta/${movimientoId}` : `/admin/actas/${movimientoId}/firmar`;

  // Traslado en curso de este activo (para confirmar la recepción).
  const traslado = useQuery({
    queryKey: ['traslados-pendientes'],
    queryFn: () => api.get<TrasladoPendiente[]>('/movimientos/traslados-pendientes'),
    enabled: a.estado === 'EN_TRANSITO',
    select: (lista) => lista.find((t) => t.activoId === a.id),
  });

  const abrir = (x: Accion) => {
    setError(null);
    setObservaciones('');
    setColaborador(null);
    setSedeDestinoId('');
    setMotivo('');
    setAccion(x);
  };

  const ejecutar = useMutation({
    mutationFn: async (): Promise<Movimiento | null> => {
      const obs = observaciones.trim() || null;
      if (accion === 'asignar')
        return api.post('/movimientos/asignacion', {
          activoId: a.id,
          colaboradorId: colaborador?.id,
          observaciones: obs,
        });
      if (accion === 'devolver')
        return api.post('/movimientos/devolucion', { activoId: a.id, observaciones: obs });
      if (accion === 'trasladar')
        return api.post('/movimientos/traslado', {
          activoId: a.id,
          sedeDestinoId,
          observaciones: obs,
        });
      if (accion === 'recibir')
        return api.post(`/movimientos/traslado/${traslado.data!.trasladoId}/recepcion`, {
          observaciones: obs,
        });
      await api.post('/bajas', { activoId: a.id, motivo, justificacion: observaciones });
      return null;
    },
    onSuccess: (m) => {
      cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
      cliente.invalidateQueries({ queryKey: ['traslados-pendientes'] });
      cliente.invalidateQueries({ queryKey: ['bajas'] });
      setAccion(null);
      // Asignación, devolución y recepción siguen con la firma del acta.
      if (m && m.tipo !== 'TRASLADO_SALIDA') navegar(rutaFirma(m.id));
    },
    onError: (e) =>
      setError(
        e instanceof ErrorApi
          ? e
          : new ErrorApi(0, 'ERROR', 'No fue posible registrar el movimiento.'),
      ),
  });

  if (retirado) return null;
  const registra = puede('movimientos:registrar');
  const botones: ReactNode[] = [];
  const clase = movil ? 'min-h-12 flex-1 basis-[45%]' : '';
  if (registra && a.estado === 'DISPONIBLE') {
    botones.push(
      <Boton key="a" className={clase} onClick={() => abrir('asignar')}>
        Asignar
      </Boton>,
    );
    botones.push(
      <Boton key="t" variante="secundario" className={clase} onClick={() => abrir('trasladar')}>
        Trasladar
      </Boton>,
    );
  }
  if (registra && a.estado === 'ASIGNADO') {
    botones.push(
      <Boton key="d" className={clase} onClick={() => abrir('devolver')}>
        Registrar devolución
      </Boton>,
    );
    botones.push(
      <Boton key="t" variante="secundario" className={clase} onClick={() => abrir('trasladar')}>
        Trasladar
      </Boton>,
    );
  }
  if (
    registra &&
    a.estado === 'EN_TRANSITO' &&
    traslado.data &&
    !traslado.data.recepcionPendienteId
  ) {
    botones.push(
      <Boton key="r" className={clase} onClick={() => abrir('recibir')}>
        Recibir traslado
      </Boton>,
    );
  }
  // Mantenimiento abierto: primero un correctivo en curso; si no, el preventivo programado.
  const abiertos = hoja.mantenimientos.filter((m) => m.estado === 'PROGRAMADO');
  const abierto = abiertos.find((m) => m.tipo === 'CORRECTIVO') ?? abiertos[0];
  const mantiene = puede('mantenimientos:gestionar') && a.estado !== 'EN_TRANSITO';
  if (mantiene && abierto) {
    botones.push(
      <Boton
        key="m"
        variante={a.estado === 'EN_MANTENIMIENTO' ? 'primario' : 'secundario'}
        className={clase}
        onClick={() => setMantenimiento('ejecutar')}
      >
        Registrar mantenimiento
      </Boton>,
    );
  }
  if (mantiene && !abiertos.some((m) => m.tipo === 'CORRECTIVO')) {
    botones.push(
      <Boton
        key="c"
        variante="secundario"
        className={clase}
        onClick={() => setMantenimiento('correctivo')}
      >
        Reportar falla
      </Boton>,
    );
  }
  if (puede('bajas:solicitar') && !bajaPendiente) {
    botones.push(
      <Boton key="b" variante="fantasma" className={clase} onClick={() => abrir('baja')}>
        Solicitar baja
      </Boton>,
    );
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    ejecutar.mutate();
  };
  const titulo = {
    asignar: 'Asignar activo',
    devolver: 'Registrar devolución',
    trasladar: 'Trasladar a otra sede',
    recibir: 'Recibir traslado',
    baja: 'Solicitar baja',
  };
  const errores = error?.porCampo ?? {};
  const sedesDestino = (sedes ?? []).filter((s) => s.id !== a.sedeId);

  return (
    <div className="space-y-3">
      {pendiente && (
        <Aviso tipo="advertencia">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>{NOMBRES_MOVIMIENTO[pendiente.tipo]} pendiente de firma.</strong> El activo no
              cambia hasta que se firme el acta.
            </span>
            {registra && (
              <Link
                to={rutaFirma(pendiente.id)}
                className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Firmar acta
              </Link>
            )}
          </div>
        </Aviso>
      )}
      {a.estado === 'EN_TRANSITO' && traslado.data && (
        <Aviso tipo="info">
          En tránsito de {traslado.data.sedeOrigen?.nombre} a {traslado.data.sedeDestino?.nombre}{' '}
          desde hace {traslado.data.diasEnTransito} día(s).
        </Aviso>
      )}
      {bajaPendiente && (
        <Aviso tipo="info">
          Tiene una solicitud de baja pendiente de aprobación (
          {NOMBRES_MOTIVO_BAJA[bajaPendiente.motivo].toLowerCase()}).
        </Aviso>
      )}
      {a.estado === 'EN_MANTENIMIENTO' && abierto && (
        <Aviso tipo="info">
          En mantenimiento{abierto.diagnostico ? `: ${abierto.diagnostico}` : '.'} Registre la
          ejecución para devolverlo a su estado anterior.
        </Aviso>
      )}
      {botones.length > 0 && <div className="flex flex-wrap gap-2">{botones}</div>}

      <ModalEjecutarMantenimiento
        mantenimiento={mantenimiento === 'ejecutar' ? (abierto ?? null) : null}
        codigoActivo={a.codigo}
        onCerrar={() => setMantenimiento(null)}
      />
      <ModalCorrectivo
        activo={a}
        abierto={mantenimiento === 'correctivo'}
        onCerrar={() => setMantenimiento(null)}
      />

      <Modal
        abierto={accion !== null}
        titulo={accion ? titulo[accion] : ''}
        onCerrar={() => setAccion(null)}
      >
        <form onSubmit={enviar} className="space-y-4" noValidate>
          {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
          {accion === 'asignar' && (
            <Campo
              etiqueta="Colaborador que recibe"
              obligatorio
              error={errores.colaboradorId}
              ayuda={`Solo colaboradores de ${a.sede.nombre}. Después firmará el acta.`}
            >
              {(p) => (
                <SelectorColaborador
                  id={p.id}
                  valor={colaborador}
                  onCambiar={setColaborador}
                  sedeId={a.sedeId}
                />
              )}
            </Campo>
          )}
          {accion === 'devolver' && a.responsable && (
            <p className="text-sm text-stone-700">
              Devuelve: <strong>{nombreCompleto(a.responsable)}</strong>. Después firmará el acta de
              devolución.
            </p>
          )}
          {accion === 'trasladar' && a.estado === 'ASIGNADO' && (
            <Aviso tipo="advertencia">
              El activo está asignado a {nombreCompleto(a.responsable)}. Primero registre la
              devolución con su acta y después haga el traslado.
              <div className="mt-2">
                <button
                  type="button"
                  className="font-semibold underline"
                  onClick={() => abrir('devolver')}
                >
                  Registrar la devolución ahora
                </button>
              </div>
            </Aviso>
          )}
          {accion === 'trasladar' && a.estado !== 'ASIGNADO' && (
            <Campo
              etiqueta="Sede destino"
              obligatorio
              error={errores.sedeDestinoId}
              ayuda="El activo quedará «en tránsito» hasta que la sede destino confirme la recepción con acta firmada."
            >
              {(p) => (
                <select
                  {...p}
                  className="campo-texto min-h-11"
                  value={sedeDestinoId}
                  onChange={(e) => setSedeDestinoId(e.target.value)}
                >
                  <option value="">Seleccione…</option>
                  {sedesDestino.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          )}
          {accion === 'recibir' && traslado.data && (
            <p className="text-sm text-stone-700">
              Confirma que el equipo llegó a <strong>{traslado.data.sedeDestino?.nombre}</strong>.
              Luego, quien recibe firma el acta.
            </p>
          )}
          {accion === 'baja' && (
            <Campo etiqueta="Motivo" obligatorio error={errores.motivo}>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto min-h-11"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value as MotivoBaja)}
                >
                  <option value="">Seleccione…</option>
                  {MOTIVOS.map((x) => (
                    <option key={x} value={x}>
                      {NOMBRES_MOTIVO_BAJA[x]}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          )}
          {!(accion === 'trasladar' && a.estado === 'ASIGNADO') && (
            <Campo
              etiqueta={
                accion === 'baja'
                  ? 'Justificación'
                  : accion === 'recibir'
                    ? 'Observaciones sobre el estado al llegar'
                    : 'Observaciones'
              }
              obligatorio={accion === 'baja'}
              error={errores.justificacion ?? errores.observaciones}
            >
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  className="campo-texto"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                />
              )}
            </Campo>
          )}
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setAccion(null)}>
              Cancelar
            </Boton>
            {!(accion === 'trasladar' && a.estado === 'ASIGNADO') && (
              <Boton
                type="submit"
                cargando={ejecutar.isPending}
                disabled={
                  (accion === 'asignar' && !colaborador) ||
                  (accion === 'trasladar' && !sedeDestinoId) ||
                  (accion === 'baja' && (!motivo || observaciones.trim().length < 10))
                }
              >
                {accion === 'trasladar'
                  ? 'Registrar salida'
                  : accion === 'baja'
                    ? 'Enviar solicitud'
                    : 'Continuar a la firma'}
              </Boton>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
