import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../../api/cliente';
import type { ClaveIndicador, LineaBase, ParametroConfig } from '../../api/tipos';
import { Aviso, Boton, Campo, Cargando, EncabezadoPagina } from '../../components/ui';
import { useSedes } from '../../hooks/useCatalogos';
import { hoyIso } from '../../lib/mantenimientos';

const aError = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No se pudo guardar.');

// HU-39 (RF-09): parámetros de configuración. Solo ADMIN.
function SeccionParametros() {
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: ['parametros'],
    queryFn: () => api.get<ParametroConfig[]>('/parametros'),
  });
  const [valores, setValores] = useState<Record<string, string>>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState('');

  useEffect(() => {
    if (consulta.data)
      setValores(Object.fromEntries(consulta.data.map((p) => [p.clave, String(p.valor)])));
  }, [consulta.data]);

  const guardar = useMutation({
    mutationFn: () => {
      const cambiados = Object.fromEntries(
        Object.entries(valores).filter(
          ([c, v]) => String(consulta.data!.find((p) => p.clave === c)?.valor) !== v,
        ),
      );
      return api.put<{ cambiados: string[] }>('/parametros', { valores: cambiados });
    },
    onSuccess: (r) => {
      setError(null);
      setExito(
        r.cambiados.length
          ? `Se guardaron ${r.cambiados.length} cambios.`
          : 'No había cambios por guardar.',
      );
      cliente.invalidateQueries({ queryKey: ['parametros'] });
      cliente.invalidateQueries({ queryKey: ['mantenimientos'] });
    },
    onError: (e) => {
      setExito('');
      setError(aError(e));
    },
  });

  if (consulta.isLoading || !consulta.data) return <Cargando />;
  const grupos = [...new Set(consulta.data.map((p) => p.grupo))];
  const errores = error?.porCampo ?? {};
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    guardar.mutate();
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {error && <Aviso>{error.message}</Aviso>}
      {exito && <Aviso tipo="exito">{exito}</Aviso>}
      {grupos.map((g) => (
        <section key={g} className="tarjeta p-5">
          <h2 className="mb-4 font-semibold">{g}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {consulta.data
              .filter((p) => p.grupo === g)
              .map((p) => (
                <Campo
                  key={p.clave}
                  etiqueta={p.etiqueta}
                  error={errores[p.clave]}
                  ayuda={`${p.descripcion} Por defecto: ${p.porDefecto}.`}
                >
                  {(props) =>
                    p.clave === 'DESTINATARIOS_ALERTAS' ? (
                      <textarea
                        {...props}
                        rows={2}
                        className="campo-texto"
                        value={valores[p.clave] ?? ''}
                        onChange={(e) => setValores({ ...valores, [p.clave]: e.target.value })}
                      />
                    ) : (
                      <input
                        {...props}
                        inputMode={p.tipo === 'numero' ? 'decimal' : undefined}
                        className="campo-texto"
                        value={valores[p.clave] ?? ''}
                        onChange={(e) => setValores({ ...valores, [p.clave]: e.target.value })}
                      />
                    )
                  }
                </Campo>
              ))}
          </div>
        </section>
      ))}
      <div className="flex justify-end">
        <Boton type="submit" cargando={guardar.isPending}>
          Guardar parámetros
        </Boton>
      </div>
    </form>
  );
}

interface FilaEdicion {
  id?: string;
  indicador: ClaveIndicador;
  sedeId: string;
  valor: string;
  fuente: string;
  fecha: string;
}

// HU-34 (RF-11): líneas base del tablero.
function SeccionLineasBase() {
  const cliente = useQueryClient();
  const { data: sedes } = useSedes();
  const consulta = useQuery({
    queryKey: ['lineas-base'],
    queryFn: () =>
      api.get<{
        indicadores: { clave: ClaveIndicador; nombre: string; unidad: string }[];
        lineasBase: LineaBase[];
      }>('/lineas-base'),
  });
  const [filas, setFilas] = useState<FilaEdicion[]>([]);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState('');

  useEffect(() => {
    if (consulta.data)
      setFilas(
        consulta.data.lineasBase.map((l) => ({
          id: l.id,
          indicador: l.indicador,
          sedeId: l.sedeId ?? '',
          valor: String(Number(l.valor)),
          fuente: l.fuente,
          fecha: l.fecha.slice(0, 10),
        })),
      );
  }, [consulta.data]);

  const guardar = useMutation({
    mutationFn: () =>
      api.put('/lineas-base', {
        lineas: filas.map((f) => ({
          ...f,
          sedeId: f.sedeId || null,
          valor: f.valor.replace(',', '.'),
        })),
      }),
    onSuccess: () => {
      setError(null);
      setExito('Líneas base guardadas.');
      cliente.invalidateQueries({ queryKey: ['lineas-base'] });
      cliente.invalidateQueries({ queryKey: ['indicadores'] });
    },
    onError: (e) => {
      setExito('');
      setError(aError(e));
    },
  });

  if (!consulta.data) return <Cargando />;
  const indicadores = consulta.data.indicadores;
  const cambiar = (i: number, campo: keyof FilaEdicion, valor: string) =>
    setFilas(filas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));

  return (
    <section className="tarjeta p-5">
      <h2 className="font-semibold">Líneas base de los indicadores</h2>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        Valores del diagnóstico con los que el tablero compara cada indicador. Una línea base sin
        sede es la general; la de una sede tiene prioridad al filtrar por esa sede.
      </p>
      {error && (
        <div className="mb-3">
          <Aviso>{error.message}</Aviso>
        </div>
      )}
      {exito && (
        <div className="mb-3">
          <Aviso tipo="exito">{exito}</Aviso>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th>Indicador</th>
              <th>Sede</th>
              <th>Valor</th>
              <th>Fuente</th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => {
              const unidad = indicadores.find((x) => x.clave === f.indicador)?.unidad;
              return (
                <tr key={f.id ?? `nueva-${i}`}>
                  <td>
                    <select
                      aria-label="Indicador"
                      className="campo-texto min-w-56"
                      value={f.indicador}
                      disabled={!!f.id}
                      onChange={(e) => cambiar(i, 'indicador', e.target.value)}
                    >
                      {indicadores.map((x) => (
                        <option key={x.clave} value={x.clave}>
                          {x.nombre}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label="Sede"
                      className="campo-texto min-w-36"
                      value={f.sedeId}
                      disabled={!!f.id}
                      onChange={(e) => cambiar(i, 'sedeId', e.target.value)}
                    >
                      <option value="">General</option>
                      {sedes?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nombre}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="flex items-center gap-1">
                      <input
                        aria-label={`Valor de ${indicadores.find((x) => x.clave === f.indicador)?.nombre}${f.sedeId ? '' : ' (general)'}`}
                        className="campo-texto w-24"
                        inputMode="decimal"
                        value={f.valor}
                        onChange={(e) => cambiar(i, 'valor', e.target.value)}
                      />
                      <span className="text-xs text-stone-500">{unidad}</span>
                    </div>
                  </td>
                  <td>
                    <input
                      aria-label="Fuente"
                      className="campo-texto min-w-48"
                      value={f.fuente}
                      onChange={(e) => cambiar(i, 'fuente', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      aria-label="Fecha"
                      type="date"
                      className="campo-texto"
                      value={f.fecha}
                      onChange={(e) => cambiar(i, 'fecha', e.target.value)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <Boton
          variante="secundario"
          onClick={() =>
            setFilas([
              ...filas,
              {
                indicador: 'INDICE_DISCREPANCIA',
                sedeId: '',
                valor: '',
                fuente: '',
                fecha: hoyIso(),
              },
            ])
          }
        >
          Agregar línea base
        </Boton>
        <Boton cargando={guardar.isPending} onClick={() => guardar.mutate()}>
          Guardar líneas base
        </Boton>
      </div>
    </section>
  );
}

export default function Parametros() {
  return (
    <>
      <EncabezadoPagina
        titulo="Parámetros del sistema"
        descripcion="Tolerancia de mantenimientos, anticipación y destinatarios de las alertas, URL pública, márgenes de etiquetas y líneas base. Cada cambio queda en la bitácora."
      />
      <div className="space-y-6">
        <SeccionParametros />
        <SeccionLineasBase />
      </div>
    </>
  );
}
