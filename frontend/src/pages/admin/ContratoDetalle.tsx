import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api, ErrorApi } from '../../api/cliente';
import type { Activo, ContratoDetalle as Detalle } from '../../api/tipos';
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
import { formatearFecha, formatearMoneda, nombreCompleto } from '../../lib/formato';
import { hoyIso } from '../../lib/mantenimientos';
import { ModalContrato, vigenciaContrato, type EdicionContrato } from './Contratos';

type Registro = {
  tipo: 'recepciones' | 'devoluciones';
  activo: { id: string; codigo: string } | null;
};

/** HU-31 y HU-32: estado documentado del equipo al recibirlo o devolverlo, con fotos. */
function ModalRegistro({
  contrato,
  registro,
  onCerrar,
}: {
  contrato: Detalle;
  registro: Registro | null;
  onCerrar: () => void;
}) {
  const cliente = useQueryClient();
  const [codigo, setCodigo] = useState('');
  const [activo, setActivo] = useState<{ id: string; codigo: string } | null>(null);
  const [datos, setDatos] = useState({
    fecha: hoyIso(),
    estadoFisico: '',
    accesorios: '',
    observaciones: '',
  });
  const [fotos, setFotos] = useState<File[]>([]);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [abiertoPara, setAbiertoPara] = useState<Registro | null>(null);

  if (registro && abiertoPara !== registro) {
    setAbiertoPara(registro);
    setActivo(registro.activo);
    setCodigo('');
    setFotos([]);
    setError(null);
    setDatos({ fecha: hoyIso(), estadoFisico: '', accesorios: '', observaciones: '' });
  }

  const buscar = useMutation({
    mutationFn: () => api.get<Activo>(`/activos/codigo/${encodeURIComponent(codigo.trim())}`),
    onSuccess: (a) => setActivo({ id: a.id, codigo: a.codigo }),
    onError: (e) =>
      setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No encontrado.')),
  });

  const guardar = useMutation({
    mutationFn: () => {
      const f = new FormData();
      f.set('activoId', activo!.id);
      for (const [k, v] of Object.entries(datos)) f.set(k, v);
      fotos.forEach((foto) => f.append('fotos', foto));
      return api.post(`/contratos/${contrato.id}/${registro!.tipo}`, f);
    },
    onSuccess: () => {
      cliente.invalidateQueries({ queryKey: ['contrato', contrato.id] });
      cliente.invalidateQueries({ queryKey: ['contratos'] });
      cliente.invalidateQueries({ queryKey: ['hoja-de-vida'] });
      setAbiertoPara(null);
      onCerrar();
    },
    onError: (e) =>
      setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', 'No se pudo guardar.')),
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate();
  };
  const errores = error?.porCampo ?? {};
  const esRecepcion = registro?.tipo === 'recepciones';

  return (
    <Modal
      abierto={!!registro}
      titulo={`${esRecepcion ? 'Recepción' : 'Devolución al proveedor'}${activo ? ` · ${activo.codigo}` : ''}`}
      onCerrar={onCerrar}
    >
      {registro && !activo && (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            buscar.mutate();
          }}
        >
          {error && <Aviso>{error.message}</Aviso>}
          <p className="text-sm text-stone-600">
            Escriba el código del equipo arrendado. Si aún no tiene contrato, quedará asociado a{' '}
            {contrato.numero}.
          </p>
          <Campo etiqueta="Código del activo" obligatorio>
            {(p) => (
              <input
                {...p}
                className="campo-texto font-mono uppercase"
                placeholder="ALT-TAB-0001"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
              />
            )}
          </Campo>
          <div className="flex justify-end">
            <Boton type="submit" cargando={buscar.isPending} disabled={codigo.trim().length < 5}>
              Continuar
            </Boton>
          </div>
        </form>
      )}
      {registro && activo && (
        <form onSubmit={enviar} className="space-y-4" noValidate>
          {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
          {!esRecepcion && (
            <Aviso tipo="advertencia">
              El equipo saldrá del inventario (estado «devuelto al proveedor»). Condiciones del
              contrato: {contrato.condicionesDevolucion}
            </Aviso>
          )}
          <Campo etiqueta="Fecha" obligatorio error={errores.fecha}>
            {(p) => (
              <input
                {...p}
                type="date"
                max={hoyIso()}
                className="campo-texto"
                value={datos.fecha}
                onChange={(e) => setDatos({ ...datos, fecha: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Estado físico" obligatorio error={errores.estadoFisico}>
            {(p) => (
              <textarea
                {...p}
                rows={2}
                className="campo-texto"
                placeholder="Por ejemplo: nuevo en caja sellada; rayón leve en la tapa"
                value={datos.estadoFisico}
                onChange={(e) => setDatos({ ...datos, estadoFisico: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Accesorios" obligatorio error={errores.accesorios}>
            {(p) => (
              <input
                {...p}
                className="campo-texto"
                placeholder="Cargador, funda…"
                value={datos.accesorios}
                onChange={(e) => setDatos({ ...datos, accesorios: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Observaciones" error={errores.observaciones}>
            {(p) => (
              <textarea
                {...p}
                rows={2}
                className="campo-texto"
                value={datos.observaciones}
                onChange={(e) => setDatos({ ...datos, observaciones: e.target.value })}
              />
            )}
          </Campo>
          <Campo etiqueta="Fotos (opcional)" ayuda="Hasta 3 imágenes JPG, PNG o WebP de 5 MB.">
            {(p) => (
              <input
                {...p}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="block w-full text-sm"
                onChange={(e) => setFotos(Array.from(e.target.files ?? []).slice(0, 3))}
              />
            )}
          </Campo>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton
              type="submit"
              variante={esRecepcion ? 'primario' : 'peligro'}
              cargando={guardar.isPending}
              disabled={datos.estadoFisico.trim().length < 3 || datos.accesorios.trim().length < 2}
            >
              {esRecepcion ? 'Registrar recepción' : 'Registrar devolución'}
            </Boton>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function ContratoDetalle() {
  const { id } = useParams();
  const { puede } = useSesion();
  const gestiona = puede('contratos:gestionar');
  const [registro, setRegistro] = useState<Registro | null>(null);
  const [edicion, setEdicion] = useState<EdicionContrato | null>(null);
  const consulta = useQuery({
    queryKey: ['contrato', id],
    queryFn: () => api.get<Detalle>(`/contratos/${id}`),
  });

  if (consulta.isLoading) return <Cargando />;
  if (consulta.error || !consulta.data)
    return <Aviso>{consulta.error?.message ?? 'No se encontró el contrato.'}</Aviso>;
  const c = consulta.data;
  const v = vigenciaContrato(c);

  return (
    <>
      <EncabezadoPagina
        titulo={`Contrato ${c.numero}`}
        descripcion={`${c.proveedor.razonSocial} · NIT ${c.proveedor.nit}`}
        acciones={
          gestiona && (
            <>
              <Boton
                variante="secundario"
                onClick={() =>
                  setEdicion({
                    id: c.id,
                    numero: c.numero,
                    proveedorId: c.proveedorId,
                    fechaInicio: c.fechaInicio.slice(0, 10),
                    fechaFin: c.fechaFin.slice(0, 10),
                    canonMensual: String(Number(c.canonMensual)),
                    condicionesDevolucion: c.condicionesDevolucion,
                    activo: c.activo,
                  })
                }
              >
                Editar contrato
              </Boton>
              <Boton onClick={() => setRegistro({ tipo: 'recepciones', activo: null })}>
                Registrar recepción de un equipo
              </Boton>
            </>
          )
        }
      />

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <section className="tarjeta p-5 lg:col-span-2">
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-stone-500">Vigencia</dt>
              <dd>
                {formatearFecha(c.fechaInicio)} – {formatearFecha(c.fechaFin)}{' '}
                <Insignia className={v.clase}>{v.texto}</Insignia>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Canon mensual</dt>
              <dd>{formatearMoneda(c.canonMensual)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Contacto</dt>
              <dd>
                {c.proveedor.contacto} · {c.proveedor.telefono}
              </dd>
            </div>
            <div className="sm:col-span-3">
              <dt className="text-xs text-stone-500">Condiciones de devolución</dt>
              <dd>{c.condicionesDevolucion}</dd>
            </div>
          </dl>
        </section>
        <section className="tarjeta grid grid-cols-3 p-5 text-center">
          {(
            [
              ['Equipos', c.resumen.equipos],
              ['Recibidos', c.resumen.recibidos],
              ['Devueltos', c.resumen.devueltos],
            ] as const
          ).map(([t, n]) => (
            <div key={t}>
              <div className="text-2xl font-semibold">{n}</div>
              <div className="text-xs text-stone-500">{t}</div>
            </div>
          ))}
        </section>
      </div>

      <div className="tarjeta overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th>Activo</th>
              <th>Estado</th>
              <th>Recepción</th>
              <th>Devolución</th>
              <th className="sr-only">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {c.activos.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link
                    to={`/admin/activos/${a.id}`}
                    className="font-mono font-bold text-acento-700 hover:underline"
                  >
                    {a.codigo}
                  </Link>
                  <div className="text-xs text-stone-500">
                    {a.marca} {a.modelo} · {a.sede.nombre}
                    {a.responsable && ` · ${nombreCompleto(a.responsable)}`}
                  </div>
                </td>
                <td>
                  <EstadoActivoBadge estado={a.estado} />
                </td>
                <td className="text-xs">
                  {a.recepcion ? (
                    <>
                      {formatearFecha(a.recepcion.fecha)} · {a.recepcion.estadoFisico}
                    </>
                  ) : (
                    <span className="text-stone-500">Sin documentar</span>
                  )}
                </td>
                <td className="text-xs">
                  {a.devolucion ? (
                    <>
                      {formatearFecha(a.devolucion.fecha)} · {a.devolucion.estadoFisico}
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="text-right whitespace-nowrap">
                  {gestiona && !a.recepcion && !a.devolucion && (
                    <Boton
                      variante="fantasma"
                      onClick={() => setRegistro({ tipo: 'recepciones', activo: a })}
                    >
                      Documentar recepción
                    </Boton>
                  )}
                  {gestiona && a.estado === 'DISPONIBLE' && (
                    <Boton
                      variante="secundario"
                      onClick={() => setRegistro({ tipo: 'devoluciones', activo: a })}
                    >
                      Devolver al proveedor
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!c.activos.length && (
          <p className="p-8 text-center text-sm text-stone-500">
            Aún no hay equipos asociados a este contrato. Registre la recepción de cada equipo
            arrendado.
          </p>
        )}
      </div>

      <ModalRegistro contrato={c} registro={registro} onCerrar={() => setRegistro(null)} />
      <ModalContrato edicion={edicion} onCambiar={setEdicion} onCerrar={() => setEdicion(null)} />
    </>
  );
}
