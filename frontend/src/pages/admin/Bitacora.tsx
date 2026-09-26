import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api } from '../../api/cliente';
import type { EventoBitacora, Pagina } from '../../api/tipos';
import { Cargando, EncabezadoPagina, Insignia, Paginacion } from '../../components/ui';
import { describirIp, filasCambio, nombreEntidad } from '../../lib/bitacora';
import { formatearFechaHora, nombreCompleto } from '../../lib/formato';

const NOMBRES_ACCION: Record<string, string> = {
  CREAR: 'Creación',
  ACTUALIZAR: 'Modificación',
  ELIMINAR_LOGICO: 'Baja lógica',
  INICIAR_SESION: 'Inicio de sesión',
  INICIO_SESION_FALLIDO: 'Inicio de sesión fallido',
  CERRAR_SESION: 'Cierre de sesión',
  CAMBIAR_CONTRASENA: 'Cambio de contraseña',
  IMPORTAR: 'Importación',
  EXPORTAR: 'Exportación',
};

const COLORES_ACCION: Record<string, string> = {
  CREAR: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  ACTUALIZAR: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  ELIMINAR_LOGICO: 'bg-red-50 text-red-800 ring-red-600/20',
  INICIO_SESION_FALLIDO: 'bg-amber-50 text-amber-800 ring-amber-600/20',
};

const TAMANO = 25;

/** Detalle del evento en lenguaje de usuario: dato, valor anterior y valor nuevo. */
function Cambios({ e }: { e: EventoBitacora }) {
  const filas = filasCambio(e.valoresAnteriores, e.valoresNuevos);
  const conAntes = filas.some((f) => f.antes !== null);
  const conDespues = filas.some((f) => f.despues !== null);
  return (
    <table className="w-full rounded bg-stone-50 text-sm">
      <thead className="text-left text-xs text-stone-500">
        <tr>
          <th className="px-3 py-2 font-semibold">Dato</th>
          {conAntes && (
            <th className="px-3 py-2 font-semibold">{conDespues ? 'Antes' : 'Valor'}</th>
          )}
          {conDespues && (
            <th className="px-3 py-2 font-semibold">{conAntes ? 'Después' : 'Valor'}</th>
          )}
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.campo} className="border-t border-stone-200 align-top">
            <td className="px-3 py-1.5 font-medium text-stone-700">{f.campo}</td>
            {conAntes && (
              <td className="px-3 py-1.5 break-words text-stone-600">{f.antes ?? '—'}</td>
            )}
            {conDespues && <td className="px-3 py-1.5 break-words">{f.despues ?? '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// HU-37 (RF-13): consulta de la bitácora (solo lectura).
export default function Bitacora() {
  const [filtros, setFiltros] = useState({
    usuarioId: '',
    entidad: '',
    accion: '',
    desde: '',
    hasta: '',
  });
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState<string | null>(null);

  const opciones = useQuery({
    queryKey: ['auditoria', 'opciones'],
    queryFn: () =>
      api.get<{
        entidades: string[];
        acciones: string[];
        usuarios: {
          id: string;
          correo: string;
          colaborador: { nombres: string; apellidos: string };
        }[];
      }>('/auditoria/opciones'),
  });
  const eventos = useQuery({
    queryKey: ['auditoria', filtros, pagina],
    queryFn: () =>
      api.get<Pagina<EventoBitacora>>('/auditoria', { ...filtros, pagina, tamano: TAMANO }),
    placeholderData: keepPreviousData,
  });

  const cambiar = (campo: keyof typeof filtros, valor: string) => {
    setFiltros((f) => ({ ...f, [campo]: valor }));
    setPagina(1);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Bitácora de auditoría"
        descripcion="Registro de toda creación, modificación, baja, inicio de sesión y exportación. No se puede editar ni borrar."
      />
      <div className="tarjeta mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm text-stone-700">
          Usuario
          <select
            className="campo-texto mt-1"
            value={filtros.usuarioId}
            onChange={(e) => cambiar('usuarioId', e.target.value)}
          >
            <option value="">Todos</option>
            {opciones.data?.usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {nombreCompleto(u.colaborador)} ({u.correo})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-700">
          Entidad
          <select
            className="campo-texto mt-1"
            value={filtros.entidad}
            onChange={(e) => cambiar('entidad', e.target.value)}
          >
            <option value="">Todas</option>
            {opciones.data?.entidades.map((e) => (
              <option key={e} value={e}>
                {nombreEntidad(e)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-700">
          Acción
          <select
            className="campo-texto mt-1"
            value={filtros.accion}
            onChange={(e) => cambiar('accion', e.target.value)}
          >
            <option value="">Todas</option>
            {opciones.data?.acciones.map((a) => (
              <option key={a} value={a}>
                {NOMBRES_ACCION[a] ?? a}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-stone-700">
          Desde
          <input
            type="date"
            className="campo-texto mt-1"
            value={filtros.desde}
            onChange={(e) => cambiar('desde', e.target.value)}
          />
        </label>
        <label className="text-sm text-stone-700">
          Hasta
          <input
            type="date"
            className="campo-texto mt-1"
            value={filtros.hasta}
            onChange={(e) => cambiar('hasta', e.target.value)}
          />
        </label>
      </div>

      {eventos.isLoading ? (
        <Cargando />
      ) : eventos.error ? (
        <p role="alert" className="tarjeta p-4 text-sm text-red-700">
          {(eventos.error as Error).message}
        </p>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Usuario</th>
                <th>Acción</th>
                <th>Entidad</th>
                <th>Equipo (IP)</th>
                <th className="sr-only">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {eventos.data?.datos.map((e) => (
                <Fragment key={e.id}>
                  <tr>
                    <td className="whitespace-nowrap">{formatearFechaHora(e.fecha)}</td>
                    <td>{e.usuario ? nombreCompleto(e.usuario.colaborador) : 'Sistema'}</td>
                    <td>
                      <Insignia
                        className={
                          COLORES_ACCION[e.accion] ?? 'bg-stone-50 text-stone-700 ring-stone-500/20'
                        }
                      >
                        {NOMBRES_ACCION[e.accion] ?? e.accion}
                      </Insignia>
                    </td>
                    <td>{nombreEntidad(e.entidad)}</td>
                    <td className="text-xs text-stone-500">{describirIp(e.ip)}</td>
                    <td className="text-right">
                      {(e.valoresAnteriores || e.valoresNuevos) && (
                        <button
                          type="button"
                          className="text-sm font-medium text-acento-700 hover:underline"
                          aria-expanded={abierto === e.id}
                          onClick={() => setAbierto(abierto === e.id ? null : e.id)}
                        >
                          {abierto === e.id ? 'Ocultar' : 'Ver detalle'}
                        </button>
                      )}
                    </td>
                  </tr>
                  {abierto === e.id && (
                    <tr>
                      <td colSpan={6}>
                        <Cambios e={e} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {!eventos.data?.datos.length && (
            <p className="p-8 text-center text-sm text-stone-500">
              Ningún evento coincide con los filtros.
            </p>
          )}
          {eventos.data && (
            <Paginacion
              pagina={pagina}
              tamano={TAMANO}
              total={eventos.data.total}
              onCambiar={setPagina}
            />
          )}
        </div>
      )}
    </>
  );
}
