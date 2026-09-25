import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { Permiso } from './api/tipos';
import { Plantilla } from './components/Plantilla';
import { RutaProtegida } from './components/RutaProtegida';
import CambiarContrasena from './pages/CambiarContrasena';
import Login from './pages/Login';
import ActivoDetalle from './pages/admin/ActivoDetalle';
import ActivoFormulario from './pages/admin/ActivoFormulario';
import Activos from './pages/admin/Activos';
import Categorias from './pages/admin/Categorias';
import Colaboradores from './pages/admin/Colaboradores';
import Importar from './pages/admin/Importar';
import Inicio from './pages/admin/Inicio';
import Sedes from './pages/admin/Sedes';
import Usuarios from './pages/admin/Usuarios';

const con = (permiso: Permiso, pagina: ReactNode) => (
  <RutaProtegida permiso={permiso}>{pagina}</RutaProtegida>
);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/cambiar-contrasena" element={<CambiarContrasena />} />
      <Route
        path="/admin"
        element={
          <RutaProtegida>
            <Plantilla />
          </RutaProtegida>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="activos" element={con('activos:ver', <Activos />)} />
        <Route path="activos/nuevo" element={con('activos:editar', <ActivoFormulario />)} />
        <Route path="activos/:id" element={con('activos:ver', <ActivoDetalle />)} />
        <Route path="activos/:id/editar" element={con('activos:editar', <ActivoFormulario />)} />
        <Route path="importar" element={con('activos:editar', <Importar />)} />
        <Route path="sedes" element={con('catalogos:ver', <Sedes />)} />
        <Route path="colaboradores" element={con('catalogos:ver', <Colaboradores />)} />
        <Route path="categorias" element={con('catalogos:ver', <Categorias />)} />
        <Route path="usuarios" element={con('usuarios:gestionar', <Usuarios />)} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
