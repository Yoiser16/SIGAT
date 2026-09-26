import { crearApp } from './app.js';
import { programarTareaDiaria } from './modules/mantenimientos/alertas.servicio.js';
import { programarPreventivosFaltantes } from './modules/mantenimientos/mantenimientos.servicio.js';
import { config } from './shared/config.js';

const app = crearApp();

app.listen(config.puerto, () => {
  console.log(`SIGAT API escuchando en http://localhost:${config.puerto}/api`);
  console.log(`Documentación de la API: http://localhost:${config.puerto}/api/docs`);
  // HU-26: todo activo vigente con frecuencia definida debe tener su preventivo programado.
  programarPreventivosFaltantes()
    .then((n) => n && console.log(`Mantenimientos preventivos programados al iniciar: ${n}`))
    .catch((e) => console.error('No se pudieron programar los preventivos:', e));
  // HU-29: revisión diaria de alertas a las 07:00 (America/Bogota).
  if (process.env.ALERTAS_DIARIAS !== 'false') programarTareaDiaria();
});
