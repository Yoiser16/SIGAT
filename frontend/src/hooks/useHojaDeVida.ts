import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../api/cliente';
import type { HojaDeVida } from '../api/tipos';

const clave = (referencia: string) => ['hoja-de-vida', referencia];
const consultar = (referencia: string) =>
  api.get<HojaDeVida>(`/activos/${encodeURIComponent(referencia)}/hoja-de-vida`);

/** Hoja de vida por id o código (HU-14). */
export function useHojaDeVida(referencia: string) {
  return useQuery({
    queryKey: clave(referencia),
    queryFn: () => consultar(referencia),
    staleTime: 10_000,
  });
}

/**
 * Abre la hoja de vida en el celular justo después de leer un código (RNF-03).
 * La solicitud sale de inmediato, en paralelo con el cambio de pantalla, en vez de
 * esperar a que la nueva pantalla termine de montarse.
 */
export function useAbrirHojaDeVida() {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  return (codigo: string) => {
    void cliente.prefetchQuery({
      queryKey: clave(codigo),
      queryFn: () => consultar(codigo),
      staleTime: 10_000,
    });
    navegar(`/campo/activo/${codigo}`);
  };
}
