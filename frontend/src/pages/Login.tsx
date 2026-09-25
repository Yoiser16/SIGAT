import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { ErrorApi } from '../api/cliente';
import { Aviso, Boton, Campo } from '../components/ui';
import { useSesion } from '../hooks/useSesion';
import { esMovil } from '../lib/dispositivo';

/** Solo se permite volver a rutas internas (evita redirecciones a otros sitios). */
function destinoSeguro(volver: string | null) {
  return volver && volver.startsWith('/') && !volver.startsWith('//')
    ? volver
    : esMovil()
      ? '/campo'
      : '/admin';
}

// HU-01: inicio de sesión con correo y contraseña.
export default function Login() {
  const { usuario, iniciar } = useSesion();
  const [parametros] = useSearchParams();
  const navegar = useNavigate();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const destino = destinoSeguro(parametros.get('volver'));

  if (usuario)
    return (
      <Navigate to={usuario.debeCambiarContrasena ? '/cambiar-contrasena' : destino} replace />
    );

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const perfil = await iniciar(correo.trim(), contrasena);
      navegar(perfil.debeCambiarContrasena ? '/cambiar-contrasena' : destino, { replace: true });
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No fue posible iniciar sesión.');
      setContrasena('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto mb-4 size-14" />
          <h1 className="text-2xl font-semibold tracking-tight">SIGAT</h1>
          <p className="mt-1 text-sm text-stone-600">
            Gestión de activos tecnológicos · Distribuciones Altovalle S.A.S.
          </p>
        </div>
        <form onSubmit={enviar} className="tarjeta space-y-4 p-6" noValidate>
          <h2 className="text-lg font-semibold">Iniciar sesión</h2>
          {error && <Aviso>{error}</Aviso>}
          <Campo etiqueta="Correo">
            {(p) => (
              <input
                {...p}
                type="email"
                autoComplete="username"
                required
                className="campo-texto"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="usuario@altovalle.co"
              />
            )}
          </Campo>
          <Campo etiqueta="Contraseña">
            {(p) => (
              <input
                {...p}
                type="password"
                autoComplete="current-password"
                required
                className="campo-texto"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
              />
            )}
          </Campo>
          <Boton
            type="submit"
            className="w-full"
            cargando={enviando}
            disabled={!correo || !contrasena}
          >
            Ingresar
          </Boton>
        </form>
        <p className="mt-6 text-center text-xs text-stone-500">
          ¿Olvidó su contraseña? Solicite al administrador que la restablezca.
        </p>
      </div>
    </div>
  );
}
