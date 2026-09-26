/**
 * HU-27: formularios para registrar la ejecución de un mantenimiento y para
 * registrar un correctivo. Se usan en la hoja de vida (escritorio y celular) y en
 * la pantalla de mantenimientos.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../api/cliente';
import type { Mantenimiento } from '../api/tipos';
import { formatearFecha } from '../lib/formato';
import { hoyIso, NOMBRES_TIPO_MANTENIMIENTO } from '../lib/mantenimientos';
import { Aviso, Boton, Campo, Modal } from './ui';

function useInvalidar() {
  const cliente = useQueryClient();
  return () => {
    cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
    cliente.invalidateQueries({ queryKey: ['mantenimientos'] });
    cliente.invalidateQueries({ queryKey: ['activos'] });
  };
}

const aError = (e: unknown, mensaje: string) =>
  e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', mensaje);

export function ModalEjecutarMantenimiento({
  mantenimiento,
  codigoActivo,
  onCerrar,
}: {
  mantenimiento: Pick<Mantenimiento, 'id' | 'tipo' | 'fechaProgramada' | 'diagnostico'> | null;
  codigoActivo: string;
  onCerrar: () => void;
}) {
  const invalidar = useInvalidar();
  const [datos, setDatos] = useState({
    fechaEjecucion: hoyIso(),
    diagnostico: '',
    actividades: '',
    costo: '',
  });
  const [error, setError] = useState<ErrorApi | null>(null);
  const [abiertoPara, setAbiertoPara] = useState<string | null>(null);

  // Reinicia el formulario cada vez que se abre para otro mantenimiento.
  if (mantenimiento && abiertoPara !== mantenimiento.id) {
    setAbiertoPara(mantenimiento.id);
    setError(null);
    setDatos({
      fechaEjecucion: hoyIso(),
      diagnostico: mantenimiento.diagnostico ?? '',
      actividades: '',
      costo: '',
    });
  }

  const guardar = useMutation({
    mutationFn: () =>
      api.post(`/mantenimientos/${mantenimiento!.id}/ejecutar`, {
        ...datos,
        costo: datos.costo === '' ? null : Number(datos.costo.replace(/[^\d]/g, '')),
      }),
    onSuccess: () => {
      invalidar();
      setAbiertoPara(null);
      onCerrar();
    },
    onError: (e) => setError(aError(e, 'No fue posible registrar la ejecución.')),
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate();
  };
  const errores = error?.porCampo ?? {};
  const cambiar = (campo: keyof typeof datos) => (v: string) =>
    setDatos((d) => ({ ...d, [campo]: v }));

  return (
    <Modal
      abierto={!!mantenimiento}
      titulo={`Registrar ${mantenimiento ? NOMBRES_TIPO_MANTENIMIENTO[mantenimiento.tipo].toLowerCase() : ''} · ${codigoActivo}`}
      onCerrar={onCerrar}
    >
      {mantenimiento && (
        <form onSubmit={enviar} className="space-y-4" noValidate>
          {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
          {mantenimiento.tipo === 'PREVENTIVO' && mantenimiento.fechaProgramada && (
            <p className="text-sm text-stone-600">
              Programado para el {formatearFecha(mantenimiento.fechaProgramada)}. Al guardar se
              programa automáticamente el siguiente preventivo.
            </p>
          )}
          <Campo etiqueta="Fecha de ejecución" obligatorio error={errores.fechaEjecucion}>
            {(p) => (
              <input
                {...p}
                type="date"
                max={hoyIso()}
                className="campo-texto min-h-11"
                value={datos.fechaEjecucion}
                onChange={(e) => cambiar('fechaEjecucion')(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Diagnóstico" obligatorio error={errores.diagnostico}>
            {(p) => (
              <textarea
                {...p}
                rows={2}
                className="campo-texto"
                value={datos.diagnostico}
                onChange={(e) => cambiar('diagnostico')(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Actividades realizadas" obligatorio error={errores.actividades}>
            {(p) => (
              <textarea
                {...p}
                rows={3}
                className="campo-texto"
                value={datos.actividades}
                onChange={(e) => cambiar('actividades')(e.target.value)}
              />
            )}
          </Campo>
          <Campo etiqueta="Costo (COP)" error={errores.costo} ayuda="Opcional. Solo números.">
            {(p) => (
              <input
                {...p}
                inputMode="numeric"
                className="campo-texto min-h-11"
                value={datos.costo}
                onChange={(e) => cambiar('costo')(e.target.value)}
              />
            )}
          </Campo>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton
              type="submit"
              cargando={guardar.isPending}
              disabled={datos.diagnostico.trim().length < 3 || datos.actividades.trim().length < 3}
            >
              Registrar ejecución
            </Boton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ModalCorrectivo({
  activo,
  abierto,
  onCerrar,
}: {
  activo: { id: string; codigo: string; estado: string };
  abierto: boolean;
  onCerrar: () => void;
}) {
  const invalidar = useInvalidar();
  const [diagnostico, setDiagnostico] = useState('');
  const [enviar, setEnviar] = useState(true);
  const [error, setError] = useState<ErrorApi | null>(null);
  const puedeEnviar = activo.estado === 'DISPONIBLE' || activo.estado === 'ASIGNADO';

  const guardar = useMutation({
    mutationFn: () =>
      api.post('/mantenimientos', {
        activoId: activo.id,
        tipo: 'CORRECTIVO',
        diagnostico,
        enviarAMantenimiento: puedeEnviar && enviar,
      }),
    onSuccess: () => {
      invalidar();
      setDiagnostico('');
      onCerrar();
    },
    onError: (e) => setError(aError(e, 'No fue posible registrar el correctivo.')),
  });

  return (
    <Modal abierto={abierto} titulo={`Reportar falla · ${activo.codigo}`} onCerrar={onCerrar}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          guardar.mutate();
        }}
      >
        {error && <Aviso>{error.message}</Aviso>}
        <p className="text-sm text-stone-600">
          Se abre un mantenimiento correctivo. Cuando el técnico termine, registra la ejecución con
          las actividades y el costo.
        </p>
        <Campo etiqueta="Falla reportada" obligatorio>
          {(p) => (
            <textarea
              {...p}
              rows={3}
              className="campo-texto"
              value={diagnostico}
              onChange={(e) => setDiagnostico(e.target.value)}
            />
          )}
        </Campo>
        {puedeEnviar && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4"
              checked={enviar}
              onChange={(e) => setEnviar(e.target.checked)}
            />
            <span>
              El equipo sale para reparación (queda <strong>en mantenimiento</strong> y vuelve a su
              estado al registrar la ejecución).
            </span>
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton
            type="submit"
            cargando={guardar.isPending}
            disabled={diagnostico.trim().length < 3}
          >
            Registrar correctivo
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
