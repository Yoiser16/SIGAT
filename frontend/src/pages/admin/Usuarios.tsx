import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ErrorApi } from '../../api/cliente';
import type { Rol, Usuario } from '../../api/tipos';
import { SelectorColaborador, type ColaboradorElegido } from '../../components/SelectorColaborador';
import {
  Aviso,
  Boton,
  Campo,
  Cargando,
  EncabezadoPagina,
  Insignia,
  Modal,
} from '../../components/ui';
import { useSesion } from '../../hooks/useSesion';
import { formatearFechaHora, NOMBRES_ROL, nombreCompleto } from '../../lib/formato';

const ROLES: Rol[] = ['ADMIN', 'COORDINADOR', 'TECNICO', 'CONSULTA'];

interface Edicion {
  id?: string;
  correo: string;
  rol: Rol;
  colaborador: ColaboradorElegido | null;
}

// HU-02: gestión de usuarios y roles (solo ADMIN).
export default function Usuarios() {
  const { usuario: yo } = useSesion();
  const cliente = useQueryClient();
  const usuarios = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api.get<Usuario[]>('/usuarios'),
  });
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [temporal, setTemporal] = useState<{ correo: string; contrasena: string } | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);

  const alFallar = (e: Error) =>
    setError(e instanceof ErrorApi ? e : new ErrorApi(0, 'ERROR', e.message));
  const refrescar = () => cliente.invalidateQueries({ queryKey: ['usuarios'] });

  const guardar = useMutation({
    mutationFn: (e: Edicion) =>
      e.id
        ? api.patch<{ usuario: Usuario; contrasenaTemporal?: string }>(`/usuarios/${e.id}`, {
            correo: e.correo,
            rol: e.rol,
          })
        : api.post<{ usuario: Usuario; contrasenaTemporal?: string }>('/usuarios', {
            correo: e.correo,
            rol: e.rol,
            colaboradorId: e.colaborador?.id,
          }),
    onSuccess: (r) => {
      setEdicion(null);
      if (r.contrasenaTemporal)
        setTemporal({ correo: r.usuario.correo, contrasena: r.contrasenaTemporal });
      refrescar();
    },
    onError: alFallar,
  });

  const accion = useMutation({
    mutationFn: ({ u, cambios }: { u: Usuario; cambios: object }) =>
      api.patch<{ usuario: Usuario; contrasenaTemporal?: string }>(`/usuarios/${u.id}`, cambios),
    onSuccess: (r) => {
      if (r.contrasenaTemporal)
        setTemporal({ correo: r.usuario.correo, contrasena: r.contrasenaTemporal });
      refrescar();
    },
    onError: alFallar,
  });

  if (usuarios.isLoading) return <Cargando />;
  const errores = error?.porCampo ?? {};

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    guardar.mutate(edicion!);
  };

  return (
    <>
      <EncabezadoPagina
        titulo="Usuarios"
        descripcion="Cuentas de acceso a SIGAT y su rol. Cada usuario corresponde a un colaborador."
        acciones={
          <Boton
            onClick={() => {
              setError(null);
              setEdicion({ correo: '', rol: 'TECNICO', colaborador: null });
            }}
          >
            Nuevo usuario
          </Boton>
        }
      />
      {error && !edicion && (
        <div className="mb-4">
          <Aviso>{error.message}</Aviso>
        </div>
      )}
      {temporal && (
        <div className="mb-4">
          <Aviso tipo="info">
            <p>
              Contraseña temporal de <strong>{temporal.correo}</strong>:{' '}
              <code className="rounded bg-white px-2 py-0.5 font-mono text-base font-semibold">
                {temporal.contrasena}
              </code>
            </p>
            <p className="mt-1">
              Entréguela personalmente al usuario. Se muestra una sola vez y deberá cambiarla en su
              primer ingreso.
            </p>
            <button
              type="button"
              className="mt-2 text-sm font-medium underline"
              onClick={() => setTemporal(null)}
            >
              Ya la entregué, ocultar
            </button>
          </Aviso>
        </div>
      )}

      <div className="tarjeta overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 uppercase">
            <tr>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Último acceso</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {usuarios.data?.map((u) => (
              <tr key={u.id} className={u.activo ? '' : 'text-stone-500'}>
                <td className="px-4 py-3">
                  <div className="font-medium">{nombreCompleto(u.colaborador)}</div>
                  <div className="text-xs text-stone-500">
                    {u.correo} · {u.colaborador.cargo}
                  </div>
                </td>
                <td className="px-4 py-3">{NOMBRES_ROL[u.rol]}</td>
                <td className="px-4 py-3 text-xs">
                  {u.ultimoAcceso ? formatearFechaHora(u.ultimoAcceso) : 'Nunca'}
                </td>
                <td className="px-4 py-3">
                  {u.activo ? (
                    <Insignia className="bg-emerald-50 text-emerald-800 ring-emerald-600/20">
                      Activo
                    </Insignia>
                  ) : (
                    <Insignia className="bg-stone-100 text-stone-600 ring-stone-500/20">
                      Inactivo
                    </Insignia>
                  )}
                  {u.debeCambiarContrasena && u.activo && (
                    <div className="mt-1 text-xs text-amber-700">Contraseña temporal pendiente</div>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Boton
                    variante="fantasma"
                    onClick={() => {
                      setError(null);
                      setEdicion({
                        id: u.id,
                        correo: u.correo,
                        rol: u.rol,
                        colaborador: u.colaborador,
                      });
                    }}
                  >
                    Editar
                  </Boton>
                  <Boton
                    variante="fantasma"
                    onClick={() => {
                      setError(null);
                      accion.mutate({ u, cambios: { restablecerContrasena: true } });
                    }}
                  >
                    Restablecer contraseña
                  </Boton>
                  {u.id !== yo?.id && (
                    <Boton
                      variante="fantasma"
                      onClick={() => {
                        setError(null);
                        accion.mutate({ u, cambios: { activo: !u.activo } });
                      }}
                    >
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        abierto={!!edicion}
        titulo={edicion?.id ? 'Editar usuario' : 'Nuevo usuario'}
        onCerrar={() => setEdicion(null)}
      >
        {edicion && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            {error && !Object.keys(errores).length && <Aviso>{error.message}</Aviso>}
            <Campo
              etiqueta="Colaborador"
              obligatorio
              error={errores.colaboradorId}
              ayuda={edicion.id ? undefined : 'El usuario queda vinculado a esta persona.'}
            >
              {(p) => (
                <SelectorColaborador
                  id={p.id}
                  valor={edicion.colaborador}
                  onCambiar={(c) => setEdicion({ ...edicion, colaborador: c })}
                  disabled={!!edicion.id}
                />
              )}
            </Campo>
            <Campo etiqueta="Correo de acceso" obligatorio error={errores.correo}>
              {(p) => (
                <input
                  {...p}
                  type="email"
                  className="campo-texto"
                  value={edicion.correo}
                  onChange={(e) => setEdicion({ ...edicion, correo: e.target.value })}
                />
              )}
            </Campo>
            <Campo etiqueta="Rol" obligatorio error={errores.rol}>
              {(p) => (
                <select
                  {...p}
                  className="campo-texto"
                  value={edicion.rol}
                  onChange={(e) => setEdicion({ ...edicion, rol: e.target.value as Rol })}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {NOMBRES_ROL[r]}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
            {!edicion.id && (
              <p className="text-xs text-stone-500">
                Al guardar, el sistema genera una contraseña temporal que se mostrará una sola vez.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={() => setEdicion(null)}>
                Cancelar
              </Boton>
              <Boton
                type="submit"
                cargando={guardar.isPending}
                disabled={!edicion.correo || !edicion.colaborador}
              >
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
