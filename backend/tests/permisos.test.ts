import { describe, expect, it } from 'vitest';
import type { Rol } from '../src/generated/prisma/client.js';
import { MATRIZ_PERMISOS, rolTienePermiso, type Permiso } from '../src/shared/permisos.js';
import { api, referencias, sesionDe } from './utilidades.js';

const ROLES: Rol[] = ['ADMIN', 'COORDINADOR', 'TECNICO', 'CONSULTA'];

/** Tabla 7 del informe (§6 de la especificación), fila por fila. */
const TABLA_7: [string, Permiso, Rol[]][] = [
  ['Gestionar usuarios y roles', 'usuarios:gestionar', ['ADMIN']],
  ['Registrar y editar activos', 'activos:editar', ['ADMIN', 'COORDINADOR', 'TECNICO']],
  ['Generar etiquetas QR', 'etiquetas:generar', ['ADMIN', 'COORDINADOR', 'TECNICO']],
  [
    'Asignar, trasladar y generar actas',
    'movimientos:registrar',
    ['ADMIN', 'COORDINADOR', 'TECNICO'],
  ],
  [
    'Programar y registrar mantenimientos',
    'mantenimientos:gestionar',
    ['ADMIN', 'COORDINADOR', 'TECNICO'],
  ],
  ['Gestionar contratos de arrendamiento', 'contratos:gestionar', ['ADMIN', 'COORDINADOR']],
  [
    'Ejecutar verificaciones de inventario',
    'verificaciones:ejecutar',
    ['ADMIN', 'COORDINADOR', 'TECNICO'],
  ],
  ['Autorizar bajas de activos', 'bajas:autorizar', ['ADMIN', 'COORDINADOR']],
  ['Consultar tablero y reportes', 'tablero:ver', ROLES],
  ['Consultar la bitácora de auditoría', 'auditoria:ver', ['ADMIN', 'COORDINADOR']],
  // Reglas adicionales de §6
  ['Solicitar bajas', 'bajas:solicitar', ['ADMIN', 'COORDINADOR', 'TECNICO']],
  ['Ver activos y hojas de vida', 'activos:ver', ROLES],
  ['Editar catálogos de sedes/categorías', 'catalogos:administrar', ['ADMIN']],
  ['Editar parámetros', 'parametros:editar', ['ADMIN']],
];

describe('RF-01 Matriz de permisos por rol', () => {
  it('CP-15 [HU-01] la matriz del backend coincide con la Tabla 7 del informe', () => {
    for (const [accion, permiso, permitidos] of TABLA_7) {
      for (const rol of ROLES) {
        expect(rolTienePermiso(rol, permiso), `${accion} / ${rol}`).toBe(permitidos.includes(rol));
      }
    }
    expect(Object.keys(MATRIZ_PERMISOS)).toHaveLength(16);
  });

  it('CP-16 [HU-01] cada endpoint del Sprint 1 aplica el permiso correcto a los 4 roles', async () => {
    const { sede, categoria } = await referencias();
    // [método, ruta, cuerpo, roles permitidos]
    const casos: [string, string, object, Rol[]][] = [
      ['get', '/api/activos', {}, ROLES],
      ['get', '/api/sedes', {}, ROLES],
      ['get', '/api/colaboradores', {}, ROLES],
      ['get', '/api/categorias', {}, ROLES],
      ['get', '/api/usuarios', {}, ['ADMIN']],
      ['post', '/api/usuarios', {}, ['ADMIN']],
      ['post', '/api/sedes', {}, ['ADMIN']],
      ['post', '/api/areas', {}, ['ADMIN']],
      ['post', '/api/categorias', {}, ['ADMIN']],
      ['post', '/api/colaboradores', {}, ['ADMIN', 'COORDINADOR', 'TECNICO']],
      [
        'post',
        '/api/activos',
        { categoriaId: categoria('ESC').id, sedeId: sede('ITA').id },
        ['ADMIN', 'COORDINADOR', 'TECNICO'],
      ],
      ['post', '/api/importacion/vista-previa', {}, ['ADMIN', 'COORDINADOR', 'TECNICO']],
    ];
    for (const [metodo, ruta, cuerpo, permitidos] of casos) {
      for (const rol of ROLES) {
        const cookie = await sesionDe(rol);
        const peticion = metodo === 'get' ? api().get(ruta) : api().post(ruta).send(cuerpo);
        const res = await peticion.set('Cookie', cookie);
        // Con permiso puede fallar la validación (400), pero nunca debe ser 403.
        if (permitidos.includes(rol)) expect(res.status, `${metodo} ${ruta} ${rol}`).not.toBe(403);
        else expect(res.status, `${metodo} ${ruta} ${rol}`).toBe(403);
      }
    }
  });

  it('CP-17 [HU-01] GET /auth/yo entrega los permisos del rol para que el frontend oculte acciones', async () => {
    const consulta = await api()
      .get('/api/auth/yo')
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(consulta.body.permisos).toEqual(['activos:ver', 'tablero:ver', 'catalogos:ver']);
  });
});
