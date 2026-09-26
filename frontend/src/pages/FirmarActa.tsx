import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import type { Acta, Movimiento } from '../api/tipos';
import { PanelFirma, type ControlFirma } from '../components/PanelFirma';
import { Aviso, Boton, Campo, Cargando } from '../components/ui';
import { useSesion } from '../hooks/useSesion';
import { nombreCompleto } from '../lib/formato';
import { descripcionMovimiento, NOMBRES_MOVIMIENTO, urlActaPdf } from '../lib/movimientos';

const ESTADOS_SUGERIDOS = [
  'Bueno, sin daños visibles',
  'Regular: con desgaste de uso',
  'Malo: requiere revisión',
];

// HU-19 (firma en pantalla) y HU-20 (acta en PDF). Sirve en el escritorio y en el celular.
export default function FirmarActa() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const enCampo = pathname.startsWith('/campo');
  const { usuario } = useSesion();
  const cliente = useQueryClient();
  const firma = useRef<ControlFirma>(null);
  const [sinFirma, setSinFirma] = useState(true);
  const [form, setForm] = useState({
    estadoEquipo: '',
    accesorios: '',
    observaciones: '',
    nombreFirmante: '',
    documentoFirmante: '',
  });
  const [error, setError] = useState<ErrorApi | null>(null);

  const mov = useQuery({
    queryKey: ['movimiento', id],
    queryFn: () => api.get<Movimiento>(`/movimientos/${id}`),
  });

  // Quien firma: el colaborador que recibe (asignación), el que devuelve (devolución)
  // o quien recibe en la sede destino (traslado).
  useEffect(() => {
    const m = mov.data;
    if (!m) return;
    const persona =
      m.tipo === 'ASIGNACION'
        ? m.colaboradorDestino
        : m.tipo === 'DEVOLUCION'
          ? m.colaboradorOrigen
          : null;
    setForm((f) => ({
      ...f,
      nombreFirmante:
        f.nombreFirmante || (persona ? nombreCompleto(persona) : (usuario?.nombre ?? '')),
      documentoFirmante: f.documentoFirmante || (persona?.documento ?? ''),
    }));
  }, [mov.data, usuario]);

  const enviar = useMutation({
    mutationFn: () =>
      api.post<Acta>(`/actas/${id}/firmar`, { ...form, firma: firma.current?.imagen() }),
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
      cliente.invalidateQueries({ queryKey: ['movimiento', id] });
      cliente.invalidateQueries({ queryKey: ['movimientos'] });
      cliente.invalidateQueries({ queryKey: ['activos'] });
    },
    onError: (e) =>
      setError(
        e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No fue posible guardar el acta.'),
      ),
  });

  if (mov.isLoading) return <Cargando />;
  if (!mov.data) return <Aviso>{(mov.error as Error)?.message}</Aviso>;
  const m = mov.data;
  const hoja = enCampo ? `/campo/activo/${m.activo.codigo}` : `/admin/activos/${m.activo.id}`;

  if (enviar.data) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Aviso tipo="exito">
          <p className="text-base font-semibold">Acta {enviar.data.numero} firmada y guardada.</p>
          <p className="mt-1">
            {descripcionMovimiento(m)}. El movimiento quedó registrado en la hoja de vida del
            activo.
          </p>
        </Aviso>
        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href={urlActaPdf(enviar.data.id)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-12 flex-1 items-center justify-center rounded-lg bg-acento-700 font-semibold text-white"
          >
            Ver o descargar el PDF
          </a>
          <Link
            to={hoja}
            className="flex min-h-12 flex-1 items-center justify-center rounded-lg font-medium ring-1 ring-stone-300"
          >
            Volver a la hoja de vida
          </Link>
        </div>
      </div>
    );
  }

  if (m.estadoFirma !== 'PENDIENTE') {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Aviso tipo="advertencia">
          {m.estadoFirma === 'FIRMADA'
            ? `Esta acta ya fue firmada (${m.acta?.numero}).`
            : 'Este movimiento ya no se puede firmar: fue reemplazado por otro posterior.'}
        </Aviso>
        <Link to={hoja}>
          <Boton variante="secundario">Volver a la hoja de vida</Boton>
        </Link>
      </div>
    );
  }

  const errores = error?.porCampo ?? {};
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    enviar.mutate();
  };

  return (
    <form onSubmit={confirmar} className="mx-auto max-w-2xl space-y-4" noValidate>
      <div>
        <h1 className="text-xl font-semibold">Firma del acta · {NOMBRES_MOVIMIENTO[m.tipo]}</h1>
        <p className="text-sm text-stone-600">
          Revise los datos con la persona y pídale que firme en el recuadro.
        </p>
      </div>

      <section className="tarjeta space-y-1 p-4 text-sm">
        <div className="font-mono text-base font-bold">{m.activo.codigo}</div>
        <div>
          {m.activo.categoria.nombre} · {m.activo.marca} {m.activo.modelo}
          {m.activo.serie && <span className="text-stone-500"> · Serie {m.activo.serie}</span>}
        </div>
        <div className="font-medium text-acento-800">{descripcionMovimiento(m)}</div>
        {m.observaciones && (
          <div className="text-stone-600">Observaciones del registro: {m.observaciones}</div>
        )}
      </section>

      {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}

      <section className="tarjeta grid gap-4 p-4 sm:grid-cols-2">
        <Campo etiqueta="Estado del equipo" obligatorio error={errores.estadoEquipo}>
          {(p) => (
            <>
              <input
                {...p}
                list="estados-equipo"
                className="campo-texto min-h-11"
                value={form.estadoEquipo}
                onChange={(e) => set('estadoEquipo', e.target.value)}
                placeholder="Bueno, sin daños visibles"
              />
              <datalist id="estados-equipo">
                {ESTADOS_SUGERIDOS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </>
          )}
        </Campo>
        <Campo
          etiqueta="Accesorios"
          obligatorio
          error={errores.accesorios}
          ayuda="Escriba «Ninguno» si no lleva accesorios."
        >
          {(p) => (
            <input
              {...p}
              className="campo-texto min-h-11"
              value={form.accesorios}
              onChange={(e) => set('accesorios', e.target.value)}
              placeholder="Cargador, funda, mouse…"
            />
          )}
        </Campo>
        <div className="sm:col-span-2">
          <Campo etiqueta="Observaciones" error={errores.observaciones}>
            {(p) => (
              <textarea
                {...p}
                rows={2}
                className="campo-texto"
                value={form.observaciones}
                onChange={(e) => set('observaciones', e.target.value)}
              />
            )}
          </Campo>
        </div>
        <Campo etiqueta="Nombre de quien firma" obligatorio error={errores.nombreFirmante}>
          {(p) => (
            <input
              {...p}
              className="campo-texto min-h-11"
              value={form.nombreFirmante}
              onChange={(e) => set('nombreFirmante', e.target.value)}
            />
          )}
        </Campo>
        <Campo etiqueta="Documento de quien firma" obligatorio error={errores.documentoFirmante}>
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              className="campo-texto min-h-11"
              value={form.documentoFirmante}
              onChange={(e) => set('documentoFirmante', e.target.value)}
            />
          )}
        </Campo>
      </section>

      <section className="tarjeta p-4">
        <h2 className="mb-2 text-sm font-semibold">Firma</h2>
        <PanelFirma ref={firma} onCambio={setSinFirma} />
      </section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link
          to={hoja}
          className="flex min-h-12 items-center justify-center rounded-lg px-4 text-sm font-medium ring-1 ring-stone-300"
        >
          Firmar más tarde
        </Link>
        <Boton
          type="submit"
          className="min-h-12"
          cargando={enviar.isPending}
          disabled={sinFirma || !form.estadoEquipo || !form.accesorios}
        >
          Confirmar y generar acta
        </Boton>
      </div>
    </form>
  );
}
