import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Perfil } from '../api/tipos';
import { ProveedorSesion } from '../hooks/useSesion';
import { RutaProtegida } from './RutaProtegida';

function perfil(extra: Partial<Perfil> = {}): Perfil {
  return {
    id: '1',
    correo: 'contabilidad@altovalle.co',
    rol: 'CONSULTA',
    nombre: 'Esperanza Romero',
    cargo: 'Contador',
    debeCambiarContrasena: false,
    ultimoAcceso: null,
    sede: { id: 's', codigo: 'ITA', nombre: 'Itagüí' },
    permisos: ['activos:ver', 'tablero:ver', 'catalogos:ver'],
    ...extra,
  };
}

function montar(respuestaYo: { status: number; body: unknown }, ruta = '/admin/usuarios') {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () => new Response(JSON.stringify(respuestaYo.body), { status: respuestaYo.status }),
    ),
  );
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[ruta]}>
        <ProveedorSesion>
          <Routes>
            <Route path="/login" element={<p>Pantalla de inicio de sesión</p>} />
            <Route path="/cambiar-contrasena" element={<p>Pantalla de cambio de contraseña</p>} />
            <Route
              path="/admin/usuarios"
              element={
                <RutaProtegida permiso="usuarios:gestionar">
                  <p>Gestión de usuarios</p>
                </RutaProtegida>
              }
            />
          </Routes>
        </ProveedorSesion>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RutaProtegida refleja los permisos en la interfaz', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('CP-58 [HU-01] sin sesión redirige al inicio de sesión', async () => {
    montar({ status: 401, body: { error: { codigo: 'NO_AUTENTICADO', mensaje: '' } } });
    expect(await screen.findByText('Pantalla de inicio de sesión')).toBeInTheDocument();
  });

  it('CP-59 [HU-01] un rol sin permiso ve un aviso en lugar de la pantalla', async () => {
    montar({ status: 200, body: perfil() });
    expect(await screen.findByText(/Su rol no tiene permiso/)).toBeInTheDocument();
    expect(screen.queryByText('Gestión de usuarios')).not.toBeInTheDocument();
  });

  it('CP-60 [HU-02] con contraseña temporal obliga a cambiarla antes de continuar', async () => {
    montar({
      status: 200,
      body: perfil({ rol: 'ADMIN', permisos: ['usuarios:gestionar'], debeCambiarContrasena: true }),
    });
    expect(await screen.findByText('Pantalla de cambio de contraseña')).toBeInTheDocument();
  });

  it('CP-61 [HU-02] el administrador sí accede a la gestión de usuarios', async () => {
    montar({ status: 200, body: perfil({ rol: 'ADMIN', permisos: ['usuarios:gestionar'] }) });
    expect(await screen.findByText('Gestión de usuarios')).toBeInTheDocument();
  });
});
