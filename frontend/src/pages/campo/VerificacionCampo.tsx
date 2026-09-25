import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Lectura, RespuestaLectura, SesionVerificacion } from '../../api/tipos';
import { EscanerDiferido as Escaner } from '../../components/EscanerDiferido';
import { Cargando, Modal } from '../../components/ui';
import { NOMBRES_RESULTADO } from '../../components/VistaHojaDeVida';
import { avisar } from '../../lib/dispositivo';
import { nombreCompleto } from '../../lib/formato';
import { normalizarCodigoDigitado } from '../../lib/codigo';

const TARJETA: Record<Lectura['resultado'] | 'REPETIDA', string> = {
  ENCONTRADO: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  ENCONTRADO_CON_DIFERENCIA: 'border-amber-300 bg-amber-50 text-amber-900',
  OTRA_SEDE: 'border-violet-300 bg-violet-50 text-violet-900',
  NO_REGISTRADO: 'border-red-300 bg-red-50 text-red-900',
  REPETIDA: 'border-stone-300 bg-stone-100 text-stone-700',
};

function Contador({
  valor,
  etiqueta,
  tono = '',
}: {
  valor: number;
  etiqueta: string;
  tono?: string;
}) {
  return (
    <div className="tarjeta px-2 py-3 text-center">
      <div className={`text-2xl font-bold tabular-nums ${tono}`}>{valor}</div>
      <div className="text-[11px] leading-tight text-stone-600">{etiqueta}</div>
    </div>
  );
}

// HU-16: registrar lecturas escaneando; HU-17: cerrar la sesión y ver la conciliación.
export default function VerificacionCampo() {
  const { id } = useParams();
  const cliente = useQueryClient();
  const clave = ['verificacion', id];
  const sesion = useQuery({
    queryKey: clave,
    queryFn: () => api.get<SesionVerificacion>(`/verificaciones/${id}`),
  });
  const [ultima, setUltima] = useState<RespuestaLectura | null>(null);
  const [manual, setManual] = useState('');
  const [diferencia, setDiferencia] = useState<string | null>(null); // texto del detalle
  const [sinEtiqueta, setSinEtiqueta] = useState<string | null>(null);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const [error, setError] = useState('');

  const leer = useMutation({
    mutationFn: (cuerpo: { texto?: string; sinEtiqueta?: string }) =>
      api.post<RespuestaLectura>(`/verificaciones/${id}/lecturas`, cuerpo),
    onSuccess: (r) => {
      setUltima(r);
      setError('');
      avisar(r.repetida ? 'REPETIDA' : r.lectura.resultado);
      cliente.setQueryData<SesionVerificacion>(clave, (s) =>
        s
          ? {
              ...s,
              resumen: r.resumen,
              lecturas: r.repetida ? s.lecturas : [r.lectura, ...s.lecturas],
            }
          : s,
      );
    },
    onError: (e) => {
      avisar('ERROR');
      setError((e as ErrorApi).message);
    },
  });

  const marcar = useMutation({
    mutationFn: (detalle: string) =>
      api.post<Lectura>(`/verificaciones/${id}/lecturas/${ultima!.lectura.id}/diferencia`, {
        detalle,
      }),
    onSuccess: (lectura) => {
      setUltima((u) => (u ? { ...u, lectura } : u));
      setDiferencia(null);
      avisar('ENCONTRADO_CON_DIFERENCIA');
      cliente.invalidateQueries({ queryKey: clave });
    },
    onError: (e) => setError((e as ErrorApi).message),
  });

  const cerrar = useMutation({
    mutationFn: () => api.post<SesionVerificacion>(`/verificaciones/${id}/cerrar`),
    onSuccess: (s) => {
      cliente.setQueryData(clave, s);
      setConfirmarCierre(false);
    },
    onError: (e) => setError((e as ErrorApi).message),
  });

  if (sesion.isLoading) return <Cargando />;
  if (!sesion.data) return <p role="alert">{(sesion.error as Error)?.message}</p>;
  const s = sesion.data;
  const r = s.resumen;

  if (s.estado === 'CERRADA') {
    return (
      <div className="space-y-4">
        <h1 className="text-lg font-semibold">Verificación cerrada · {s.sede.nombre}</h1>
        <div className="tarjeta p-5 text-center">
          <div className="text-4xl font-bold tabular-nums">
            {Number(r.indiceDiscrepancia).toLocaleString('es-CO')} %
          </div>
          <div className="text-sm text-stone-600">Índice de discrepancia</div>
          <div className="mt-3 text-sm text-stone-700">
            Horas-técnico: {Number(r.horasTecnico).toLocaleString('es-CO')}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Contador valor={r.totalEncontrados} etiqueta="Encontrados" tono="text-emerald-700" />
          <Contador valor={r.totalConDiferencia} etiqueta="Con diferencia" tono="text-amber-700" />
          <Contador valor={r.totalFaltantes} etiqueta="Faltantes" tono="text-red-700" />
          <Contador valor={r.totalOtraSede} etiqueta="De otra sede" tono="text-violet-700" />
          <Contador valor={r.totalNoRegistrados} etiqueta="No registrados" tono="text-red-700" />
          <Contador valor={r.totalEsperados} etiqueta="Esperados" />
        </div>
        <Link
          to={`/admin/verificaciones/${s.id}`}
          className="flex min-h-14 items-center justify-center rounded-xl bg-acento-700 font-semibold text-white"
        >
          Ver la conciliación completa
        </Link>
        <Link
          to="/campo"
          className="flex min-h-12 items-center justify-center text-sm text-stone-600"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  const leidos = r.totalEncontrados + r.totalConDiferencia;
  const tipoUltima = ultima ? (ultima.repetida ? 'REPETIDA' : ultima.lectura.resultado) : null;

  const enviarManual = (e: FormEvent) => {
    e.preventDefault();
    const codigo = normalizarCodigoDigitado(manual);
    if (!codigo) {
      setError('Escriba el código como aparece en la etiqueta, por ejemplo ALT-TAB-0042.');
      return;
    }
    leer.mutate({ texto: codigo });
    setManual('');
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-lg font-semibold">Verificación · {s.sede.nombre}</h1>
        <span className="text-xs text-stone-500">
          {s.participantes.length} {s.participantes.length === 1 ? 'participante' : 'participantes'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2" aria-live="polite">
        <Contador valor={r.totalEsperados} etiqueta="Esperados" />
        <Contador valor={leidos} etiqueta="Encontrados" tono="text-emerald-700" />
        <Contador valor={r.totalFaltantes} etiqueta="Por encontrar" tono="text-red-700" />
      </div>

      <Escaner
        continuo
        pausado={leer.isPending || !!diferencia || !!sinEtiqueta || confirmarCierre}
        onLectura={(texto) => leer.mutate({ texto })}
        alto="38vh"
      />

      {ultima && tipoUltima && (
        <div role="status" className={`rounded-xl border-2 p-4 ${TARJETA[tipoUltima]}`}>
          <div className="text-lg font-bold">
            {ultima.repetida ? 'Ya se había leído' : NOMBRES_RESULTADO[ultima.lectura.resultado]}
          </div>
          <div className="font-mono text-sm">{ultima.lectura.codigoLeido}</div>
          {ultima.lectura.activo && (
            <div className="mt-1 text-sm">
              {ultima.lectura.activo.marca} {ultima.lectura.activo.modelo} ·{' '}
              {ultima.lectura.activo.area?.nombre ?? 'Sin área'}
              <div>Responsable: {nombreCompleto(ultima.lectura.activo.responsable)}</div>
            </div>
          )}
          {ultima.lectura.detalleDiferencia && (
            <div className="mt-1 text-sm">{ultima.lectura.detalleDiferencia}</div>
          )}
          {!ultima.repetida && ultima.lectura.resultado === 'ENCONTRADO' && (
            <button
              type="button"
              onClick={() => setDiferencia('')}
              className="mt-3 min-h-12 w-full rounded-lg bg-white/80 font-semibold ring-1 ring-current"
            >
              Área o responsable diferente
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <form onSubmit={enviarManual} className="flex gap-2">
        <input
          className="campo-texto min-h-12 font-mono uppercase"
          placeholder="Digitar código"
          aria-label="Digitar código"
          autoCapitalize="characters"
          autoComplete="off"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
        />
        <button
          type="submit"
          disabled={leer.isPending}
          className="min-h-12 rounded-md bg-acento-700 px-4 font-semibold text-white"
        >
          Registrar
        </button>
      </form>
      <button
        type="button"
        onClick={() => setSinEtiqueta('')}
        className="min-h-12 w-full rounded-lg bg-white text-sm font-medium ring-1 ring-stone-300"
      >
        Equipo sin etiqueta
      </button>

      {s.lecturas.length > 0 && (
        <section className="tarjeta p-3">
          <h2 className="mb-2 text-sm font-semibold">Últimas lecturas ({s.lecturas.length})</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {s.lecturas.slice(0, 8).map((l) => (
              <li key={l.id} className="flex justify-between gap-2 py-2">
                <span className="font-mono text-xs">{l.codigoLeido}</span>
                <span className="text-xs text-stone-600">{NOMBRES_RESULTADO[l.resultado]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button
        type="button"
        onClick={() => setConfirmarCierre(true)}
        className="min-h-14 w-full rounded-xl bg-stone-800 font-semibold text-white"
      >
        Cerrar sesión de verificación
      </button>

      <Modal
        abierto={diferencia !== null}
        titulo="Área o responsable diferente"
        onCerrar={() => setDiferencia(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (diferencia && diferencia.trim().length >= 3) marcar.mutate(diferencia.trim());
          }}
          className="space-y-3"
        >
          <label htmlFor="detalle-diferencia" className="etiqueta">
            ¿Qué es diferente?
          </label>
          <textarea
            id="detalle-diferencia"
            rows={3}
            className="campo-texto"
            placeholder="Ej.: responsable diferente: lo usa la cajera Ana Ruiz"
            value={diferencia ?? ''}
            onChange={(e) => setDiferencia(e.target.value)}
          />
          <button
            type="submit"
            disabled={(diferencia ?? '').trim().length < 3 || marcar.isPending}
            className="min-h-12 w-full rounded-lg bg-amber-600 font-semibold text-white disabled:opacity-50"
          >
            Guardar diferencia
          </button>
        </form>
      </Modal>

      <Modal
        abierto={sinEtiqueta !== null}
        titulo="Equipo sin etiqueta"
        onCerrar={() => setSinEtiqueta(null)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sinEtiqueta && sinEtiqueta.trim().length >= 3) {
              leer.mutate({ sinEtiqueta: sinEtiqueta.trim() });
              setSinEtiqueta(null);
            }
          }}
          className="space-y-3"
        >
          <label htmlFor="descripcion-sin-etiqueta" className="etiqueta">
            Describa el equipo (tipo, marca, modelo, serie visible, ubicación)
          </label>
          <textarea
            id="descripcion-sin-etiqueta"
            rows={3}
            className="campo-texto"
            value={sinEtiqueta ?? ''}
            onChange={(e) => setSinEtiqueta(e.target.value)}
          />
          <button
            type="submit"
            disabled={(sinEtiqueta ?? '').trim().length < 3}
            className="min-h-12 w-full rounded-lg bg-acento-700 font-semibold text-white disabled:opacity-50"
          >
            Registrar lectura manual
          </button>
        </form>
      </Modal>

      <Modal
        abierto={confirmarCierre}
        titulo="¿Cerrar la verificación?"
        onCerrar={() => setConfirmarCierre(false)}
      >
        <p className="text-sm text-stone-700">
          Quedan <strong>{r.totalFaltantes}</strong> activos por encontrar. Al cerrar ya no se
          podrán registrar lecturas y se calcularán el índice de discrepancia y las horas-técnico.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmarCierre(false)}
            className="min-h-12 flex-1 rounded-lg font-medium ring-1 ring-stone-300"
          >
            Seguir leyendo
          </button>
          <button
            type="button"
            onClick={() => cerrar.mutate()}
            disabled={cerrar.isPending}
            className="min-h-12 flex-1 rounded-lg bg-stone-800 font-semibold text-white"
          >
            Sí, cerrar
          </button>
        </div>
      </Modal>
    </div>
  );
}
