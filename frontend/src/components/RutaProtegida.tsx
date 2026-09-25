import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Permiso } from '../api/tipos';
import { useSesion } from '../hooks/useSesion';
import { Aviso, Cargando } from './ui';

/**
 * Protege una pantalla: sin sesión redirige al inicio de sesión (y luego regresa),
 * con contraseña temporal obliga a cambiarla, y sin permiso muestra un aviso.
 * La seguridad real está en el backend; esto solo evita mostrar lo que no se puede usar.
 */
export function RutaProtegida({ permiso, children }: { permiso?: Permiso; children: ReactNode }) {
  const { usuario, cargando, puede } = useSesion();
  const ubicacion = useLocation();

  if (cargando) return <Cargando texto="Verificando la sesión…" />;
  if (!usuario) {
    const volver = encodeURIComponent(ubicacion.pathname + ubicacion.search);
    return <Navigate to={`/login?volver=${volver}`} replace />;
  }
  if (usuario.debeCambiarContrasena) return <Navigate to="/cambiar-contrasena" replace />;
  if (permiso && !puede(permiso)) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Aviso tipo="advertencia">
          Su rol no tiene permiso para ver esta sección. Si cree que es un error, contacte al
          administrador.
        </Aviso>
      </div>
    );
  }
  return <>{children}</>;
}
