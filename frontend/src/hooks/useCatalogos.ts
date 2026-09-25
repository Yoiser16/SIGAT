import { useQuery } from '@tanstack/react-query';
import { api } from '../api/cliente';
import type { Area, Categoria, Sede } from '../api/tipos';

/** Catálogos pequeños que se usan en filtros y formularios (se guardan en caché). */
export function useSedes(incluirInactivas = false) {
  return useQuery({
    queryKey: ['sedes', { incluirInactivas }],
    queryFn: () => api.get<Sede[]>('/sedes', { incluirInactivas }),
    staleTime: 60_000,
  });
}

export function useAreas(sedeId?: string) {
  return useQuery({
    queryKey: ['areas', { sedeId }],
    queryFn: () => api.get<Area[]>('/areas', { sedeId }),
    staleTime: 60_000,
  });
}

export function useCategorias() {
  return useQuery({
    queryKey: ['categorias'],
    queryFn: () => api.get<Categoria[]>('/categorias'),
    staleTime: 60_000,
  });
}
