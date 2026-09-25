import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { config } from '../../shared/config.js';
import { z } from '../../shared/validar.js';

/** Política de contraseñas: mínimo 8 caracteres, con al menos una letra y un número. */
export const contrasenaSegura = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .max(72, 'La contraseña no puede superar 72 caracteres.')
  .regex(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/, 'La contraseña debe incluir al menos una letra.')
  .regex(/\d/, 'La contraseña debe incluir al menos un número.');

export function cifrar(contrasena: string) {
  return bcrypt.hash(contrasena, config.bcryptCosto);
}

export function verificar(contrasena: string, hash: string) {
  return bcrypt.compare(contrasena, hash);
}

// Sin caracteres que se confunden al dictarlos o leerlos (0/O, 1/l/I).
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
const DIGITOS = '23456789';

/** Contraseña temporal legible de 10 caracteres (cumple la política). */
export function generarTemporal(): string {
  const todos = LETRAS + DIGITOS;
  const caracteres = [
    LETRAS[randomInt(LETRAS.length)],
    DIGITOS[randomInt(DIGITOS.length)],
    ...Array.from({ length: 8 }, () => todos[randomInt(todos.length)]),
  ];
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}
