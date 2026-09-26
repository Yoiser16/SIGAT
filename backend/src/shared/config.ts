import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));

function requerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable de entorno ${nombre}. Revise el archivo backend/.env`);
  }
  return valor;
}

export const config = {
  get entorno() {
    return process.env.NODE_ENV ?? 'development';
  },
  puerto: Number(process.env.PORT ?? 3000),
  get databaseUrl() {
    return requerida('DATABASE_URL');
  },
  get jwtSecreto() {
    const secreto = requerida('JWT_SECRETO');
    // RNF-01: en producción no se acepta el secreto de ejemplo ni uno corto (se podrían falsificar sesiones).
    if (this.entorno === 'production' && (secreto.length < 32 || /cambie|cambiar/i.test(secreto))) {
      throw new Error(
        'JWT_SECRETO no es seguro para producción: use una cadena aleatoria de al menos 32 caracteres.',
      );
    }
    return secreto;
  },
  sesionHoras: Number(process.env.SESION_HORAS ?? 8),
  /** Costo de bcrypt (RNF-01 exige >= 10). */
  bcryptCosto: Math.max(10, Number(process.env.BCRYPT_COSTO ?? 12)),
  /** Carpeta storage/ en la raíz del repositorio. */
  get rutaStorage() {
    return process.env.RUTA_STORAGE ?? path.join(aqui, '..', '..', '..', 'storage');
  },
  nombreCookie: 'sigat_sesion',
};
