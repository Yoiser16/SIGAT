import { crearApp } from './app.js';
import { config } from './shared/config.js';

const app = crearApp();

app.listen(config.puerto, () => {
  console.log(`SIGAT API escuchando en http://localhost:${config.puerto}/api`);
  console.log(`Documentación de la API: http://localhost:${config.puerto}/api/docs`);
});
