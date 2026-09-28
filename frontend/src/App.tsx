import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { Permiso } from './api/tipos';
import { Plantilla } from './components/Plantilla';
import { RutaProtegida } from './components/RutaProtegida';
import { Cargando } from './components/ui';
import { esMovil } from './lib/dispositivo';
import CambiarContrasena from './pages/CambiarContrasena';
import Login from './pages/Login';
import RedireccionEtiqueta from './pages/RedireccionEtiqueta';
import { PlantillaCampo } from './pages/campo/PlantillaCampo';

// Cada pantalla se descarga solo cuando se abre: el celular no carga las pantallas de
// escritorio y la aplicación abre más rápido con red móvil (RNF-03).
const ActivoDetalle = lazy(() => import('./pages/admin/ActivoDetalle'));
const ActivoFormulario = lazy(() => import('./pages/admin/ActivoFormulario'));
const Activos = lazy(() => import('./pages/admin/Activos'));
const Categorias = lazy(() => import('./pages/admin/Categorias'));
const Colaboradores = lazy(() => import('./pages/admin/Colaboradores'));
const Importar = lazy(() => import('./pages/admin/Importar'));
const Inicio = lazy(() => import('./pages/admin/Inicio'));
const Sedes = lazy(() => import('./pages/admin/Sedes'));
const Usuarios = lazy(() => import('./pages/admin/Usuarios'));
const VerificacionDetalle = lazy(() => import('./pages/admin/VerificacionDetalle'));
const Verificaciones = lazy(() => import('./pages/admin/Verificaciones'));
const Escanear = lazy(() => import('./pages/campo/Escanear'));
const HojaDeVidaMovil = lazy(() => import('./pages/campo/HojaDeVidaMovil'));
const InicioCampo = lazy(() => import('./pages/campo/InicioCampo'));
const VerificacionCampo = lazy(() => import('./pages/campo/VerificacionCampo'));
const Movimientos = lazy(() => import('./pages/admin/Movimientos'));
const Bajas = lazy(() => import('./pages/admin/Bajas'));
const ColaboradorDetalle = lazy(() => import('./pages/admin/ColaboradorDetalle'));
const FirmarActa = lazy(() => import('./pages/FirmarActa'));
const TrasladosPorRecibir = lazy(() => import('./pages/campo/TrasladosPorRecibir'));
const Mantenimientos = lazy(() => import('./pages/admin/Mantenimientos'));
const Contratos = lazy(() => import('./pages/admin/Contratos'));
const ContratoDetalle = lazy(() => import('./pages/admin/ContratoDetalle'));
const Proveedores = lazy(() => import('./pages/admin/Proveedores'));
const Tablero = lazy(() => import('./pages/admin/Tablero'));
const Bitacora = lazy(() => import('./pages/admin/Bitacora'));
const Parametros = lazy(() => import('./pages/admin/Parametros'));

const con = (permiso: Permiso, pagina: ReactNode) => (
  <RutaProtegida permiso={permiso}>
    <Suspense fallback={<Cargando />}>{pagina}</Suspense>
  </RutaProtegida>
);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/cambiar-contrasena" element={<CambiarContrasena />} />

      {/* URL impresa en el QR de las etiquetas */}
      <Route path="/a/:codigo" element={con('activos:ver', <RedireccionEtiqueta />)} />

      {/* Escritorio */}
      <Route
        path="/admin"
        element={
          <RutaProtegida>
            <Plantilla />
          </RutaProtegida>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<Cargando />}>
              <Inicio />
            </Suspense>
          }
        />
        <Route path="activos" element={con('activos:ver', <Activos />)} />
        <Route path="activos/nuevo" element={con('activos:editar', <ActivoFormulario />)} />
        <Route path="activos/:id" element={con('activos:ver', <ActivoDetalle />)} />
        <Route path="activos/:id/editar" element={con('activos:editar', <ActivoFormulario />)} />
        <Route path="importar" element={con('activos:editar', <Importar />)} />
        <Route path="verificaciones" element={con('tablero:ver', <Verificaciones />)} />
        <Route path="verificaciones/:id" element={con('tablero:ver', <VerificacionDetalle />)} />
        <Route path="movimientos" element={con('activos:ver', <Movimientos />)} />
        <Route path="actas/:id/firmar" element={con('movimientos:registrar', <FirmarActa />)} />
        <Route path="bajas" element={con('activos:ver', <Bajas />)} />
        <Route path="mantenimientos" element={con('activos:ver', <Mantenimientos />)} />
        <Route path="contratos" element={con('activos:ver', <Contratos />)} />
        <Route path="contratos/:id" element={con('activos:ver', <ContratoDetalle />)} />
        <Route path="proveedores" element={con('activos:ver', <Proveedores />)} />
        <Route path="tablero" element={con('tablero:ver', <Tablero />)} />
        <Route path="bitacora" element={con('auditoria:ver', <Bitacora />)} />
        <Route path="parametros" element={con('parametros:editar', <Parametros />)} />
        <Route path="colaboradores/:id" element={con('catalogos:ver', <ColaboradorDetalle />)} />
        <Route path="sedes" element={con('catalogos:ver', <Sedes />)} />
        <Route path="colaboradores" element={con('catalogos:ver', <Colaboradores />)} />
        <Route path="categorias" element={con('catalogos:ver', <Categorias />)} />
        <Route path="usuarios" element={con('usuarios:gestionar', <Usuarios />)} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      {/* Campo (celular, PWA) */}
      <Route
        path="/campo"
        element={
          <RutaProtegida>
            <PlantillaCampo />
          </RutaProtegida>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<Cargando />}>
              <InicioCampo />
            </Suspense>
          }
        />
        <Route path="escanear" element={con('activos:ver', <Escanear />)} />
        <Route path="activo/:codigo" element={con('activos:ver', <HojaDeVidaMovil />)} />
        <Route path="acta/:id" element={con('movimientos:registrar', <FirmarActa />)} />
        <Route path="traslados" element={con('activos:ver', <TrasladosPorRecibir />)} />
        <Route
          path="verificacion/:id"
          element={con('verificaciones:ejecutar', <VerificacionCampo />)}
        />
        <Route path="*" element={<Navigate to="/campo" replace />} />
      </Route>

      <Route path="*" element={<Navigate to={esMovil() ? '/campo' : '/admin'} replace />} />
    </Routes>
  );
}
