import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { rutasActivos } from './modules/activos/activos.rutas.js';
import { rutasEtiquetas } from './modules/activos/etiquetas.rutas.js';
import { rutasImportacion } from './modules/activos/importacion.rutas.js';
import { rutasAuth } from './modules/auth/auth.rutas.js';
import { rutasUsuarios } from './modules/auth/usuarios.rutas.js';
import { rutasAreas } from './modules/catalogos/areas.rutas.js';
import { rutasCategorias } from './modules/catalogos/categorias.rutas.js';
import { rutasColaboradores } from './modules/catalogos/colaboradores.rutas.js';
import { rutasSedes } from './modules/catalogos/sedes.rutas.js';
import { rutasAuditoria } from './modules/auditoria/auditoria.rutas.js';
import { rutasContratos } from './modules/contratos/contratos.rutas.js';
import { rutasExportar } from './modules/indicadores/exportar.rutas.js';
import { rutasIndicadores, rutasLineasBase } from './modules/indicadores/indicadores.rutas.js';
import { rutasParametros } from './modules/mantenimientos/parametros.rutas.js';
import { rutasProveedores } from './modules/contratos/proveedores.rutas.js';
import { rutasAlertas, rutasNotificaciones } from './modules/mantenimientos/alertas.rutas.js';
import { rutasMantenimientos } from './modules/mantenimientos/mantenimientos.rutas.js';
import { rutasActas } from './modules/movimientos/actas.rutas.js';
import { rutasBajas } from './modules/movimientos/bajas.rutas.js';
import { rutasMovimientos } from './modules/movimientos/movimientos.rutas.js';
import { rutasVerificaciones } from './modules/verificacion/verificacion.rutas.js';
import { manejadorErrores, rutaNoEncontrada } from './shared/errores.js';
import { documentoOpenApi } from './shared/openapi.js';

export function crearApp() {
  const app = express();

  // Detrás del proxy de Vite o de un túnel, la IP real llega en X-Forwarded-For.
  app.set('trust proxy', 'loopback');
  app.disable('x-powered-by');

  // Cabeceras de seguridad (RNF-01).
  app.use(helmet());
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/salud', (_req, res) => {
    res.json({ estado: 'ok', servicio: 'SIGAT API' });
  });
  api.use('/auth', rutasAuth);
  api.use('/usuarios', rutasUsuarios);
  api.use('/sedes', rutasSedes);
  api.use('/areas', rutasAreas);
  api.use('/colaboradores', rutasColaboradores);
  api.use('/categorias', rutasCategorias);
  api.use('/activos', rutasActivos);
  api.use('/importacion', rutasImportacion);
  api.use('/etiquetas', rutasEtiquetas);
  api.use('/verificaciones', rutasVerificaciones);
  api.use('/movimientos', rutasMovimientos);
  api.use('/actas', rutasActas);
  api.use('/bajas', rutasBajas);
  api.use('/mantenimientos', rutasMantenimientos);
  api.use('/alertas', rutasAlertas);
  api.use('/notificaciones', rutasNotificaciones);
  api.use('/proveedores', rutasProveedores);
  api.use('/contratos', rutasContratos);
  api.use('/indicadores', rutasIndicadores);
  api.use('/lineas-base', rutasLineasBase);
  api.use('/exportar', rutasExportar);
  api.use('/auditoria', rutasAuditoria);
  api.use('/parametros', rutasParametros);

  // Documentación OpenAPI (RNF-06). Swagger UI necesita estilos y scripts en línea.
  api.use(
    '/docs',
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve,
    swaggerUi.setup(documentoOpenApi, { customSiteTitle: 'SIGAT — API' }),
  );
  api.get('/openapi.json', (_req, res) => {
    res.json(documentoOpenApi);
  });

  api.use(rutaNoEncontrada);
  app.use('/api', api);
  app.use(manejadorErrores);
  return app;
}
