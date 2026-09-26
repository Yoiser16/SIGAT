import { afterEach, describe, expect, it } from 'vitest';
import { config } from '../src/shared/config.js';

const original = { entorno: process.env.NODE_ENV, secreto: process.env.JWT_SECRETO };

describe('Configuración segura', () => {
  afterEach(() => {
    process.env.NODE_ENV = original.entorno;
    process.env.JWT_SECRETO = original.secreto;
  });

  it('CP-123 [HU-01] En producción se rechaza el secreto JWT de ejemplo o uno corto', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRETO = 'cambie-esta-cadena-por-una-larga-y-aleatoria';
    expect(() => config.jwtSecreto).toThrow(/no es seguro para producción/);
    process.env.JWT_SECRETO = 'corto';
    expect(() => config.jwtSecreto).toThrow(/al menos 32 caracteres/);
    process.env.JWT_SECRETO = 'Xq7vN2pL9sK4wR8tY1uZ6mB3cD5fG0hJ';
    expect(config.jwtSecreto).toBe('Xq7vN2pL9sK4wR8tY1uZ6mB3cD5fG0hJ');
    // En desarrollo y pruebas se acepta el de ejemplo.
    process.env.NODE_ENV = 'development';
    process.env.JWT_SECRETO = 'cambie-esta-cadena-por-una-larga-y-aleatoria';
    expect(config.jwtSecreto).toBe('cambie-esta-cadena-por-una-larga-y-aleatoria');
  });
});
