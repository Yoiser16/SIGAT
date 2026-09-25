import request from 'supertest';
import { crearApp } from '../src/app.js';
import type { Rol } from '../src/generated/prisma/client.js';
import { prisma } from '../src/shared/prisma.js';
import { limitadorLogin } from '../src/modules/auth/limitador.js';
import { cifrar } from '../src/modules/auth/contrasena.js';

export const app = crearApp();
export const api = () => request(app);
export { prisma };

export const CONTRASENA_DEMO = process.env.CONTRASENA_DEMO || 'Altovalle2026*';

export const CORREOS: Record<Rol, string> = {
  ADMIN: 'admin@altovalle.co',
  COORDINADOR: 'coordinador.ti@altovalle.co',
  TECNICO: 'tecnico1@altovalle.co',
  CONSULTA: 'contabilidad@altovalle.co',
};

/** Inicia sesión y devuelve la cookie para enviarla en las siguientes solicitudes. */
export async function iniciarSesion(correo: string, contrasena = CONTRASENA_DEMO): Promise<string> {
  limitadorLogin.reiniciar(correo);
  const res = await api().post('/api/auth/login').send({ correo, contrasena });
  if (res.status !== 200)
    throw new Error(
      `No se pudo iniciar sesión como ${correo}: ${res.status} ${JSON.stringify(res.body)}`,
    );
  const cookies = res.headers['set-cookie'] as unknown as string[];
  return cookies.map((c) => c.split(';')[0]).join('; ');
}

const cache = new Map<Rol, string>();
/** Cookie de sesión de un usuario de demostración con el rol indicado. */
export async function sesionDe(rol: Rol): Promise<string> {
  if (!cache.has(rol)) cache.set(rol, await iniciarSesion(CORREOS[rol]));
  return cache.get(rol)!;
}

let secuencia = 0;
/** Valor único para que cada prueba cree sus propios datos. */
export function unico(prefijo = 'T'): string {
  secuencia += 1;
  return `${prefijo}${Date.now().toString(36).toUpperCase()}${secuencia}`;
}

/** Documento numérico único para colaboradores de prueba. */
export function documentoUnico(): string {
  secuencia += 1;
  return `9${String(Date.now()).slice(-7)}${String(secuencia).padStart(3, '0')}`;
}

export async function referencias() {
  const [sedes, categorias, areas] = await Promise.all([
    prisma.sede.findMany(),
    prisma.categoria.findMany(),
    prisma.area.findMany({ include: { sede: true } }),
  ]);
  const sede = (codigo: string) => sedes.find((s) => s.codigo === codigo)!;
  const categoria = (prefijo: string) => categorias.find((c) => c.prefijo === prefijo)!;
  const area = (codigoSede: string, nombre: string) =>
    areas.find((a) => a.sede.codigo === codigoSede && a.nombre === nombre)!;
  return { sede, categoria, area };
}

/** Crea un colaborador directamente en la base (sin pasar por la API). */
export async function crearColaborador(
  areaId: string,
  datos: Partial<{ nombres: string; apellidos: string; activo: boolean }> = {},
) {
  return prisma.colaborador.create({
    data: {
      documento: documentoUnico(),
      nombres: datos.nombres ?? 'Prueba',
      apellidos: datos.apellidos ?? unico('Apellido'),
      cargo: 'Cargo de prueba',
      areaId,
      activo: datos.activo ?? true,
    },
  });
}

/** Crea un usuario de prueba con el rol indicado y devuelve su correo. */
export async function crearUsuario(
  rol: Rol,
  opciones: { debeCambiar?: boolean; contrasena?: string } = {},
) {
  const { area } = await referencias();
  const colaborador = await crearColaborador(area('ITA', 'TI').id);
  const correo = `${unico('u').toLowerCase()}@prueba.co`;
  const usuario = await prisma.usuario.create({
    data: {
      correo,
      rol,
      colaboradorId: colaborador.id,
      hashContrasena: await cifrar(opciones.contrasena ?? CONTRASENA_DEMO),
      debeCambiarContrasena: opciones.debeCambiar ?? false,
    },
  });
  return usuario;
}
