import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { api, ErrorApi } from '../api/cliente';
import type { Perfil, Permiso } from '../api/tipos';

interface ContextoSesion {
  usuario: Perfil | null;
  cargando: boolean;
  /** Refleja en la interfaz la matriz de permisos que aplica el backend. */
  puede: (permiso: Permiso) => boolean;
  iniciar: (correo: string, contrasena: string) => Promise<Perfil>;
  cerrar: () => Promise<void>;
  actualizar: (perfil: Perfil) => void;
}

const Contexto = createContext<ContextoSesion | null>(null);
const CLAVE = ['sesion'];

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const cliente = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: CLAVE,
    queryFn: async () => {
      try {
        return await api.get<Perfil>('/auth/yo');
      } catch (e) {
        if (e instanceof ErrorApi && e.estado === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  // Al cambiar de usuario se descartan los datos en caché del anterior, excepto la
  // consulta de la sesión: si se borrara, este componente quedaría suscrito a una
  // consulta eliminada y no vería el nuevo usuario.
  const descartarDatosDeOtroUsuario = () =>
    cliente.removeQueries({ predicate: (q) => q.queryKey[0] !== CLAVE[0] });

  const valor: ContextoSesion = {
    usuario: data ?? null,
    cargando: isLoading,
    puede: (permiso) => !!data?.permisos.includes(permiso),
    iniciar: async (correo, contrasena) => {
      const perfil = await api.post<Perfil>('/auth/login', { correo, contrasena });
      descartarDatosDeOtroUsuario();
      cliente.setQueryData(CLAVE, perfil);
      return perfil;
    },
    cerrar: async () => {
      await api.post('/auth/logout').catch(() => undefined);
      cliente.setQueryData(CLAVE, null);
      descartarDatosDeOtroUsuario();
    },
    actualizar: (perfil) => cliente.setQueryData(CLAVE, perfil),
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useSesion debe usarse dentro de <ProveedorSesion>');
  return ctx;
}
