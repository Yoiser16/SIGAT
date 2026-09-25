import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api, ErrorApi } from '../api/cliente';
import type { Perfil } from '../api/tipos';
import { Aviso, Boton, Campo } from '../components/ui';
import { useSesion } from '../hooks/useSesion';

// HU-02: cambio obligatorio de la contraseña temporal en el primer ingreso.
export default function CambiarContrasena() {
  const { usuario, actualizar, cerrar } = useSesion();
  const navegar = useNavigate();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState<ErrorApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!usuario) return <Navigate to="/login" replace />;

  const noCoinciden = confirmacion !== '' && confirmacion !== nueva;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (noCoinciden) return;
    setError(null);
    setEnviando(true);
    try {
      const perfil = await api.post<Perfil>('/auth/cambiar-contrasena', {
        contrasenaActual: actual,
        contrasenaNueva: nueva,
      });
      actualizar(perfil);
      navegar('/admin', { replace: true });
    } catch (err) {
      setError(
        err instanceof ErrorApi
          ? err
          : new ErrorApi(0, 'ERROR', 'No fue posible cambiar la contraseña.'),
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-10">
      <form onSubmit={enviar} className="tarjeta w-full max-w-sm space-y-4 p-6" noValidate>
        <div>
          <h1 className="text-lg font-semibold">Cambiar contraseña</h1>
          {usuario.debeCambiarContrasena && (
            <p className="mt-1 text-sm text-stone-600">
              Hola, {usuario.nombre.split(' ')[0]}. Por seguridad, reemplace la contraseña temporal
              antes de continuar.
            </p>
          )}
        </div>
        {error && !Object.keys(error.porCampo).length && <Aviso>{error.message}</Aviso>}
        <Campo etiqueta="Contraseña actual (temporal)" obligatorio>
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="current-password"
              className="campo-texto"
              value={actual}
              onChange={(e) => setActual(e.target.value)}
            />
          )}
        </Campo>
        <Campo
          etiqueta="Nueva contraseña"
          obligatorio
          error={error?.porCampo.contrasenaNueva}
          ayuda="Mínimo 8 caracteres, con al menos una letra y un número."
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              className="campo-texto"
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
            />
          )}
        </Campo>
        <Campo
          etiqueta="Confirme la nueva contraseña"
          obligatorio
          error={noCoinciden ? 'Las contraseñas no coinciden.' : undefined}
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              className="campo-texto"
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
            />
          )}
        </Campo>
        <Boton
          type="submit"
          className="w-full"
          cargando={enviando}
          disabled={!actual || !nueva || !confirmacion || noCoinciden}
        >
          Guardar contraseña
        </Boton>
        <button
          type="button"
          onClick={() => cerrar().then(() => navegar('/login'))}
          className="w-full text-center text-sm text-stone-600 hover:underline"
        >
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
