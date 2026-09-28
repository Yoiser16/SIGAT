import type { Rol } from '../generated/prisma/client.js';

const TODOS: Rol[] = ['ADMIN', 'COORDINADOR', 'TECNICO', 'CONSULTA'];
const OPERATIVOS: Rol[] = ['ADMIN', 'COORDINADOR', 'TECNICO'];
const GESTION: Rol[] = ['ADMIN', 'COORDINADOR'];

/**
 * Matriz de permisos (Tabla 7 del informe, §6 de la especificación).
 * Es la única fuente de verdad: el backend la aplica en cada ruta y el frontend
 * la recibe en GET /auth/yo para ocultar las acciones no permitidas.
 */
export const MATRIZ_PERMISOS = {
  'usuarios:gestionar': ['ADMIN'],
  'activos:ver': TODOS,
  'activos:editar': OPERATIVOS, // registrar y editar activos (incluye la importación)
  'etiquetas:generar': OPERATIVOS,
  'movimientos:registrar': OPERATIVOS, // asignar, trasladar y generar actas
  'mantenimientos:gestionar': OPERATIVOS,
  'contratos:gestionar': GESTION,
  'verificaciones:ejecutar': OPERATIVOS,
  'bajas:solicitar': OPERATIVOS,
  'bajas:autorizar': GESTION,
  'tablero:ver': TODOS, // consultar tablero y reportes
  'catalogos:ver': TODOS,
  'catalogos:administrar': ['ADMIN'], // sedes, áreas y categorías
  'colaboradores:gestionar': OPERATIVOS,
  'parametros:editar': ['ADMIN'],
  'auditoria:ver': GESTION, // consultar la bitácora (fila agregada a la Tabla 7 el 27/09/2026)
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof MATRIZ_PERMISOS;

export function rolTienePermiso(rol: Rol, permiso: Permiso): boolean {
  return (MATRIZ_PERMISOS[permiso] as readonly Rol[]).includes(rol);
}

export function permisosDeRol(rol: Rol): Permiso[] {
  return (Object.keys(MATRIZ_PERMISOS) as Permiso[]).filter((p) => rolTienePermiso(rol, p));
}
