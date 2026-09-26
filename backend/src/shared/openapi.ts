/**
 * Documento OpenAPI 3 de la API de SIGAT, servido en /api/docs (RNF-06).
 * Se amplía en cada sprint con los endpoints nuevos.
 */

import { etiquetasSprint4, rutasSprint4 } from './openapi-sprint4.js';
import { etiquetasSprint5, rutasSprint5 } from './openapi-sprint5.js';
const ref = (nombre: string) => ({ $ref: `#/components/schemas/${nombre}` });
const json = (schema: object) => ({ 'application/json': { schema } });
const respuesta = (descripcion: string, schema?: object) =>
  schema ? { description: descripcion, content: json(schema) } : { description: descripcion };

const errores = {
  400: respuesta('Datos no válidos', ref('Error')),
  401: respuesta('Sin sesión o sesión expirada', ref('Error')),
  403: respuesta('El rol no tiene permiso, o debe cambiar la contraseña temporal', ref('Error')),
};
const idPath = [
  { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
];
const paginacion = [
  { name: 'pagina', in: 'query', schema: { type: 'integer', default: 1 } },
  { name: 'tamano', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
];
const consulta = (nombre: string, schema: object, descripcion?: string) => ({
  name: nombre,
  in: 'query',
  schema,
  description: descripcion,
});
const uuidQ = { type: 'string', format: 'uuid' };
const bool = { type: 'boolean' };

export const documentoOpenApi = {
  openapi: '3.0.3',
  info: {
    title: 'SIGAT — API REST',
    version: '1.0.0 (Sprint 5)',
    description:
      'Sistema Integral de Gestión de Activos Tecnológicos con identificación QR — Distribuciones Altovalle S.A.S.\n\n' +
      'La sesión viaja en una cookie httpOnly (`sigat_sesion`) que se obtiene con `POST /auth/login`. ' +
      'Los errores tienen la forma `{ error: { codigo, mensaje, detalles? } }`.',
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Autenticación', description: 'HU-01, HU-02 (RF-01)' },
    { name: 'Usuarios', description: 'HU-02 (RF-01) — solo ADMIN' },
    { name: 'Catálogos', description: 'HU-03, HU-04, HU-05 (RF-02)' },
    { name: 'Activos', description: 'HU-06, HU-07 (RF-02, RF-03)' },
    { name: 'Importación', description: 'HU-08 (RF-02)' },
    { name: 'Etiquetas QR', description: 'HU-10, HU-11 (RF-03)' },
    { name: 'Hoja de vida', description: 'HU-13, HU-14 (RF-04)' },
    { name: 'Verificación', description: 'HU-16, HU-17 (RF-07)' },
    { name: 'Movimientos', description: 'HU-18 a HU-24 (RF-05, RF-06)' },
    { name: 'Bajas', description: 'HU-25 (RF-02)' },
    ...etiquetasSprint4,
    ...etiquetasSprint5,
  ],
  components: {
    securitySchemes: { cookieSesion: { type: 'apiKey', in: 'cookie', name: 'sigat_sesion' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              codigo: { type: 'string', example: 'VALIDACION' },
              mensaje: { type: 'string', example: 'Los datos enviados no son válidos.' },
              detalles: {},
            },
          },
        },
      },
      Rol: { type: 'string', enum: ['ADMIN', 'COORDINADOR', 'TECNICO', 'CONSULTA'] },
      EstadoActivo: {
        type: 'string',
        enum: [
          'DISPONIBLE',
          'ASIGNADO',
          'EN_MANTENIMIENTO',
          'EN_TRANSITO',
          'DADO_DE_BAJA',
          'DEVUELTO_PROVEEDOR',
        ],
      },
      Perfil: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          correo: { type: 'string' },
          rol: ref('Rol'),
          nombre: { type: 'string' },
          cargo: { type: 'string' },
          debeCambiarContrasena: bool,
          permisos: {
            type: 'array',
            items: { type: 'string' },
            example: ['activos:ver', 'activos:editar'],
          },
        },
      },
      Sede: {
        type: 'object',
        required: ['codigo', 'nombre', 'direccion', 'ciudad'],
        properties: {
          id: { type: 'string', format: 'uuid', readOnly: true },
          codigo: { type: 'string', example: 'ITA', pattern: '^[A-Z]{3}$' },
          nombre: { type: 'string' },
          direccion: { type: 'string' },
          ciudad: { type: 'string' },
          activa: bool,
        },
      },
      Area: {
        type: 'object',
        required: ['nombre', 'sedeId'],
        properties: {
          id: { type: 'string', format: 'uuid', readOnly: true },
          nombre: { type: 'string' },
          sedeId: uuidQ,
        },
      },
      Colaborador: {
        type: 'object',
        required: ['documento', 'nombres', 'apellidos', 'cargo', 'areaId'],
        properties: {
          id: { type: 'string', format: 'uuid', readOnly: true },
          documento: { type: 'string', example: '1037654321' },
          nombres: { type: 'string' },
          apellidos: { type: 'string' },
          cargo: { type: 'string' },
          areaId: uuidQ,
          correo: { type: 'string', nullable: true },
          telefono: { type: 'string', nullable: true },
          activo: { type: 'boolean', description: 'Estado laboral' },
        },
      },
      Categoria: {
        type: 'object',
        required: ['nombre', 'prefijo'],
        properties: {
          id: { type: 'string', format: 'uuid', readOnly: true },
          nombre: { type: 'string' },
          prefijo: { type: 'string', example: 'TAB', pattern: '^[A-Z]{3}$' },
          frecuenciaMantenimientoDias: { type: 'integer', nullable: true, example: 120 },
          ultimoConsecutivo: { type: 'integer', readOnly: true },
        },
      },
      ActivoEntrada: {
        type: 'object',
        required: ['categoriaId', 'sedeId', 'marca', 'modelo'],
        properties: {
          categoriaId: uuidQ,
          sedeId: uuidQ,
          areaId: { ...uuidQ, nullable: true },
          responsableId: {
            ...uuidQ,
            nullable: true,
            description: 'Si se indica, el activo queda ASIGNADO',
          },
          marca: { type: 'string' },
          modelo: { type: 'string' },
          serie: {
            type: 'string',
            nullable: true,
            description: 'Se guarda normalizada (mayúsculas, sin espacios ni signos). Única.',
          },
          especificaciones: {
            type: 'object',
            properties: Object.fromEntries(
              [
                'procesador',
                'ram',
                'almacenamiento',
                'sistemaOperativo',
                'imei',
                'mac',
                'ip',
                'otros',
              ].map((k) => [k, { type: 'string' }]),
            ),
          },
          valorCompra: { type: 'number', nullable: true },
          fechaCompra: { type: 'string', format: 'date', nullable: true },
          fechaFinGarantia: { type: 'string', format: 'date', nullable: true },
          propiedad: { type: 'string', enum: ['PROPIO', 'ARRENDADO'] },
          requiereRevision: bool,
          observaciones: { type: 'string', nullable: true },
        },
      },
      Activo: {
        allOf: [
          ref('ActivoEntrada'),
          {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              codigo: {
                type: 'string',
                example: 'ALT-TAB-0042',
                description: 'Generado automáticamente e inmutable',
              },
              estado: ref('EstadoActivo'),
            },
          },
        ],
      },
      Pagina: {
        type: 'object',
        properties: {
          datos: { type: 'array', items: {} },
          total: { type: 'integer' },
          pagina: { type: 'integer' },
          tamano: { type: 'integer' },
        },
      },
    },
  },
  security: [{ cookieSesion: [] }],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Iniciar sesión (HU-01)',
        description:
          'Tras 5 intentos fallidos en 15 minutos el correo queda bloqueado temporalmente (429).',
        security: [],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['correo', 'contrasena'],
            properties: {
              correo: { type: 'string', example: 'admin@altovalle.co' },
              contrasena: { type: 'string', example: 'Altovalle2026*' },
            },
          }),
        },
        responses: {
          200: respuesta('Sesión iniciada; se envía la cookie httpOnly', ref('Perfil')),
          401: respuesta('Correo o contraseña incorrectos (mensaje genérico)', ref('Error')),
          429: respuesta('Bloqueo temporal por intentos fallidos', ref('Error')),
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cerrar sesión',
        responses: { 204: respuesta('Sesión cerrada'), 401: errores[401] },
      },
    },
    '/auth/yo': {
      get: {
        tags: ['Autenticación'],
        summary: 'Usuario actual y sus permisos',
        responses: { 200: respuesta('Perfil', ref('Perfil')), 401: errores[401] },
      },
    },
    '/auth/cambiar-contrasena': {
      post: {
        tags: ['Autenticación'],
        summary: 'Cambiar la contraseña (obligatorio en el primer ingreso, HU-02)',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['contrasenaActual', 'contrasenaNueva'],
            properties: {
              contrasenaActual: { type: 'string' },
              contrasenaNueva: {
                type: 'string',
                description: 'Mínimo 8 caracteres, con letras y números',
              },
            },
          }),
        },
        responses: { 200: respuesta('Contraseña cambiada', ref('Perfil')), ...errores },
      },
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Listar usuarios',
        parameters: [
          consulta('q', { type: 'string' }),
          consulta('rol', ref('Rol')),
          consulta('activo', bool),
        ],
        responses: { 200: respuesta('Usuarios'), ...errores },
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crear usuario con contraseña temporal',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['correo', 'rol', 'colaboradorId'],
            properties: { correo: { type: 'string' }, rol: ref('Rol'), colaboradorId: uuidQ },
          }),
        },
        responses: {
          201: respuesta('Creado. La contraseña temporal se muestra una sola vez', {
            type: 'object',
            properties: { usuario: {}, contrasenaTemporal: { type: 'string' } },
          }),
          409: respuesta('Correo repetido o colaborador con usuario', ref('Error')),
          ...errores,
        },
      },
    },
    '/usuarios/{id}': {
      patch: {
        tags: ['Usuarios'],
        summary: 'Editar, cambiar rol, desactivar o restablecer contraseña',
        parameters: idPath,
        requestBody: {
          content: json({
            type: 'object',
            properties: {
              correo: { type: 'string' },
              rol: ref('Rol'),
              activo: bool,
              restablecerContrasena: { type: 'boolean', enum: [true] },
            },
          }),
        },
        responses: {
          200: respuesta('Actualizado'),
          409: respuesta(
            'No se puede desactivar ni quitar el rol al último ADMIN activo',
            ref('Error'),
          ),
          ...errores,
        },
      },
    },
    '/sedes': {
      get: {
        tags: ['Catálogos'],
        summary: 'Listar sedes',
        parameters: [consulta('incluirInactivas', bool)],
        responses: {
          200: respuesta('Sedes', { type: 'array', items: ref('Sede') }),
          401: errores[401],
        },
      },
      post: {
        tags: ['Catálogos'],
        summary: 'Crear sede (ADMIN)',
        requestBody: { required: true, content: json(ref('Sede')) },
        responses: { 201: respuesta('Creada', ref('Sede')), ...errores },
      },
    },
    '/sedes/{id}': {
      patch: {
        tags: ['Catálogos'],
        summary: 'Editar o desactivar sede (ADMIN)',
        parameters: idPath,
        requestBody: { content: json(ref('Sede')) },
        responses: {
          200: respuesta('Actualizada', ref('Sede')),
          409: respuesta('Tiene activos vigentes', ref('Error')),
          ...errores,
        },
      },
    },
    '/areas': {
      get: {
        tags: ['Catálogos'],
        summary: 'Listar áreas',
        parameters: [consulta('sedeId', uuidQ)],
        responses: {
          200: respuesta('Áreas', { type: 'array', items: ref('Area') }),
          401: errores[401],
        },
      },
      post: {
        tags: ['Catálogos'],
        summary: 'Crear área (ADMIN)',
        requestBody: { required: true, content: json(ref('Area')) },
        responses: {
          201: respuesta('Creada', ref('Area')),
          409: respuesta('Ya existe en la sede', ref('Error')),
          ...errores,
        },
      },
    },
    '/areas/{id}': {
      patch: {
        tags: ['Catálogos'],
        summary: 'Renombrar área (ADMIN)',
        parameters: idPath,
        requestBody: {
          content: json({ type: 'object', properties: { nombre: { type: 'string' } } }),
        },
        responses: { 200: respuesta('Actualizada', ref('Area')), ...errores },
      },
    },
    '/colaboradores': {
      get: {
        tags: ['Catálogos'],
        summary: 'Listar colaboradores',
        parameters: [
          consulta('q', { type: 'string' }, 'Documento o nombre'),
          consulta('sedeId', uuidQ),
          consulta('areaId', uuidQ),
          consulta('activo', bool),
          ...paginacion,
        ],
        responses: { 200: respuesta('Página de colaboradores', ref('Pagina')), 401: errores[401] },
      },
      post: {
        tags: ['Catálogos'],
        summary: 'Crear colaborador (ADMIN, COORDINADOR, TECNICO)',
        requestBody: { required: true, content: json(ref('Colaborador')) },
        responses: {
          201: respuesta('Creado', ref('Colaborador')),
          409: respuesta('Documento repetido', ref('Error')),
          ...errores,
        },
      },
    },
    '/colaboradores/{id}': {
      get: {
        tags: ['Catálogos'],
        summary: 'Detalle de colaborador',
        parameters: idPath,
        responses: {
          200: respuesta('Colaborador', ref('Colaborador')),
          404: respuesta('No existe', ref('Error')),
        },
      },
      patch: {
        tags: ['Catálogos'],
        summary: 'Editar o desactivar colaborador',
        parameters: idPath,
        requestBody: { content: json(ref('Colaborador')) },
        responses: {
          200: respuesta('Actualizado', ref('Colaborador')),
          409: respuesta('Tiene activos a cargo', ref('Error')),
          ...errores,
        },
      },
    },
    '/categorias': {
      get: {
        tags: ['Catálogos'],
        summary: 'Listar categorías',
        responses: {
          200: respuesta('Categorías', { type: 'array', items: ref('Categoria') }),
          401: errores[401],
        },
      },
      post: {
        tags: ['Catálogos'],
        summary: 'Crear categoría (ADMIN)',
        requestBody: { required: true, content: json(ref('Categoria')) },
        responses: {
          201: respuesta('Creada', ref('Categoria')),
          409: respuesta('Prefijo repetido', ref('Error')),
          ...errores,
        },
      },
    },
    '/categorias/{id}': {
      patch: {
        tags: ['Catálogos'],
        summary: 'Editar categoría (ADMIN)',
        description: 'El prefijo no cambia si la categoría ya tiene activos.',
        parameters: idPath,
        requestBody: { content: json(ref('Categoria')) },
        responses: {
          200: respuesta('Actualizada', ref('Categoria')),
          409: respuesta('Prefijo en uso', ref('Error')),
          ...errores,
        },
      },
    },
    '/activos': {
      get: {
        tags: ['Activos'],
        summary: 'Listar activos con filtros (HU-07)',
        parameters: [
          consulta(
            'q',
            { type: 'string' },
            'Código, serie, marca, modelo o nombre/documento del responsable',
          ),
          consulta('sedeId', uuidQ),
          consulta('areaId', uuidQ),
          consulta('categoriaId', uuidQ),
          consulta('estado', ref('EstadoActivo')),
          consulta('propiedad', { type: 'string', enum: ['PROPIO', 'ARRENDADO'] }),
          consulta('requiereRevision', bool),
          consulta('responsableId', uuidQ),
          consulta('incluirRetirados', bool, 'Incluye los dados de baja y devueltos al proveedor'),
          consulta('orden', {
            type: 'string',
            enum: ['codigo', 'marca', 'creadoEn', 'actualizadoEn'],
          }),
          consulta('direccion', { type: 'string', enum: ['asc', 'desc'] }),
          ...paginacion,
        ],
        responses: { 200: respuesta('Página de activos', ref('Pagina')), 401: errores[401] },
      },
      post: {
        tags: ['Activos'],
        summary: 'Registrar activo; el código ALT-XXX-0000 se genera automáticamente (HU-06)',
        requestBody: { required: true, content: json(ref('ActivoEntrada')) },
        responses: {
          201: respuesta('Creado', ref('Activo')),
          409: respuesta('Serie repetida', ref('Error')),
          ...errores,
        },
      },
    },
    '/activos/{id}': {
      get: {
        tags: ['Activos'],
        summary: 'Detalle del activo',
        parameters: idPath,
        responses: {
          200: respuesta('Activo', ref('Activo')),
          404: respuesta('No existe', ref('Error')),
        },
      },
      patch: {
        tags: ['Activos'],
        summary: 'Editar datos permitidos (HU-07)',
        description:
          'No se pueden editar: código, categoría, sede, responsable, estado ni contrato (400 CAMPO_NO_EDITABLE).',
        parameters: idPath,
        requestBody: { content: json(ref('ActivoEntrada')) },
        responses: {
          200: respuesta('Actualizado', ref('Activo')),
          409: respuesta('Serie repetida o activo retirado', ref('Error')),
          ...errores,
        },
      },
    },
    '/importacion/vista-previa': {
      post: {
        tags: ['Importación'],
        summary: 'Cargar la hoja heredada y analizarla (HU-08, pasos 1 y 2)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { archivo: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: {
          200: respuesta('Análisis con filas válidas, duplicadas, serie incompleta y responsables'),
          ...errores,
        },
      },
    },
    '/activos/codigo/{codigo}': {
      get: {
        tags: ['Hoja de vida'],
        summary: 'Buscar un activo por código (HU-13)',
        description:
          'Acepta el código en mayúsculas o minúsculas, o la URL completa de la etiqueta.',
        parameters: [
          {
            name: 'codigo',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'ALT-TAB-0042' },
          },
        ],
        responses: {
          200: respuesta('Activo', ref('Activo')),
          400: respuesta('Formato no válido', ref('Error')),
          404: respuesta('No existe', ref('Error')),
        },
      },
    },
    '/activos/{referencia}/hoja-de-vida': {
      get: {
        tags: ['Hoja de vida'],
        summary: 'Hoja de vida del activo (HU-14)',
        description:
          'Una sola respuesta con datos, responsable, garantía, contrato, línea de tiempo (bitácora) y verificaciones. El parámetro «referencia» es el id o el código.',
        parameters: [
          { name: 'referencia', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: respuesta('Hoja de vida'),
          401: errores[401],
          404: respuesta('No existe', ref('Error')),
        },
      },
    },
    '/etiquetas/pdf': {
      post: {
        tags: ['Etiquetas QR'],
        summary: 'PDF de etiquetas QR, por activo o por lote (HU-11)',
        description:
          'Etiquetas de 50 × 25 mm en hoja carta de 3 × 10. El QR (nivel Q) contiene {URL_PUBLICA}/a/{codigo}. Máximo 1.000 etiquetas.',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            properties: {
              ids: { type: 'array', items: uuidQ },
              filtros: { type: 'object', description: 'Los mismos filtros de GET /activos' },
              posicionInicial: { type: 'integer', minimum: 1, maximum: 30, default: 1 },
            },
          }),
        },
        responses: {
          200: {
            description: 'PDF',
            content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
          },
          ...errores,
        },
      },
    },
    '/verificaciones': {
      get: {
        tags: ['Verificación'],
        summary: 'Listar sesiones de verificación',
        parameters: [
          consulta('sedeId', uuidQ),
          consulta('estado', { type: 'string', enum: ['ABIERTA', 'CERRADA'] }),
          consulta('participante', { type: 'string', enum: ['yo'] }),
        ],
        responses: { 200: respuesta('Sesiones'), 401: errores[401] },
      },
      post: {
        tags: ['Verificación'],
        summary: 'Abrir sesión por sede y congelar la lista de esperados (HU-16)',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['sedeId'],
            properties: { sedeId: uuidQ, participantesIds: { type: 'array', items: uuidQ } },
          }),
        },
        responses: {
          201: respuesta('Sesión abierta'),
          409: respuesta('Ya hay una sesión abierta en la sede', ref('Error')),
          ...errores,
        },
      },
    },
    '/verificaciones/participantes-disponibles': {
      get: {
        tags: ['Verificación'],
        summary: 'Usuarios que pueden participar',
        responses: { 200: respuesta('Usuarios') },
      },
    },
    '/verificaciones/{id}': {
      get: {
        tags: ['Verificación'],
        summary: 'Sesión con resumen y conciliación (en vivo si está abierta)',
        parameters: idPath,
        responses: { 200: respuesta('Sesión'), 404: respuesta('No existe', ref('Error')) },
      },
    },
    '/verificaciones/{id}/participantes': {
      post: {
        tags: ['Verificación'],
        summary: 'Agregar participantes',
        parameters: idPath,
        requestBody: {
          content: json({
            type: 'object',
            properties: { usuarioIds: { type: 'array', items: uuidQ } },
          }),
        },
        responses: { 200: respuesta('Sesión') },
      },
    },
    '/verificaciones/{id}/lecturas': {
      post: {
        tags: ['Verificación'],
        summary: 'Registrar una lectura (HU-16)',
        description:
          'Resultado: ENCONTRADO, OTRA_SEDE o NO_REGISTRADO. Una lectura repetida responde 200 con repetida=true y no se cuenta dos veces.',
        parameters: idPath,
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            properties: {
              texto: { type: 'string', description: 'URL de la etiqueta o código' },
              sinEtiqueta: { type: 'string', description: 'Descripción de un equipo sin etiqueta' },
            },
          }),
        },
        responses: {
          201: respuesta('Lectura registrada y resumen'),
          200: respuesta('Lectura repetida (ignorada)'),
          403: respuesta('No es participante', ref('Error')),
          409: respuesta('Sesión cerrada', ref('Error')),
        },
      },
    },
    '/verificaciones/{id}/lecturas/{lecturaId}/diferencia': {
      post: {
        tags: ['Verificación'],
        summary: 'Marcar «área o responsable diferente» (ENCONTRADO_CON_DIFERENCIA)',
        parameters: [...idPath, { name: 'lecturaId', in: 'path', required: true, schema: uuidQ }],
        requestBody: {
          required: true,
          content: json({ type: 'object', properties: { detalle: { type: 'string' } } }),
        },
        responses: { 200: respuesta('Lectura actualizada') },
      },
    },
    '/verificaciones/{id}/cerrar': {
      post: {
        tags: ['Verificación'],
        summary: 'Cerrar la sesión y calcular la conciliación (HU-17)',
        description:
          'Índice de discrepancia = (faltantes + con diferencia) ÷ esperados × 100. Horas-técnico = duración × participantes.',
        parameters: idPath,
        responses: {
          200: respuesta('Sesión cerrada con totales'),
          409: respuesta('Ya estaba cerrada', ref('Error')),
        },
      },
    },
    '/movimientos/asignacion': {
      post: {
        tags: ['Movimientos'],
        summary: 'Registrar la asignación de un activo disponible (HU-18)',
        description:
          'Queda pendiente de firma: el activo no cambia hasta firmar el acta (POST /actas/{movimientoId}/firmar). El colaborador debe ser de la misma sede.',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['activoId', 'colaboradorId'],
            properties: {
              activoId: uuidQ,
              colaboradorId: uuidQ,
              observaciones: { type: 'string', nullable: true },
            },
          }),
        },
        responses: {
          201: respuesta('Movimiento pendiente de firma'),
          409: respuesta(
            'Transición inválida (REQUIERE_DEVOLUCION, OTRA_SEDE, TRANSICION_INVALIDA)',
            ref('Error'),
          ),
          ...errores,
        },
      },
    },
    '/movimientos/devolucion': {
      post: {
        tags: ['Movimientos'],
        summary: 'Registrar la devolución de un activo asignado (HU-21)',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['activoId'],
            properties: { activoId: uuidQ, observaciones: { type: 'string', nullable: true } },
          }),
        },
        responses: {
          201: respuesta('Movimiento pendiente de firma'),
          409: respuesta('El activo no está asignado', ref('Error')),
          ...errores,
        },
      },
    },
    '/movimientos/traslado': {
      post: {
        tags: ['Movimientos'],
        summary: 'Iniciar un traslado entre sedes: el activo queda EN_TRANSITO (HU-22)',
        description:
          'La salida no lleva acta. Si el activo está asignado responde 409 REQUIERE_DEVOLUCION.',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['activoId', 'sedeDestinoId'],
            properties: {
              activoId: uuidQ,
              sedeDestinoId: uuidQ,
              observaciones: { type: 'string', nullable: true },
            },
          }),
        },
        responses: {
          201: respuesta('Salida registrada'),
          409: respuesta('Transición inválida', ref('Error')),
          ...errores,
        },
      },
    },
    '/movimientos/traslado/{id}/recepcion': {
      post: {
        tags: ['Movimientos'],
        summary: 'Confirmar la recepción en la sede destino (HU-23)',
        description:
          'id = identificador del traslado (el de la salida). Queda pendiente de firma del acta de recepción.',
        parameters: idPath,
        requestBody: {
          content: json({
            type: 'object',
            properties: { observaciones: { type: 'string', nullable: true } },
          }),
        },
        responses: {
          201: respuesta('Recepción pendiente de firma'),
          409: respuesta('Traslado ya recibido o no vigente', ref('Error')),
        },
      },
    },
    '/movimientos/traslados-pendientes': {
      get: {
        tags: ['Movimientos'],
        summary: 'Traslados en tránsito por recibir',
        parameters: [consulta('sedeDestinoId', uuidQ)],
        responses: { 200: respuesta('Traslados con días en tránsito') },
      },
    },
    '/movimientos': {
      get: {
        tags: ['Movimientos'],
        summary: 'Historial de movimientos y actas (HU-24)',
        description:
          'Cada movimiento incluye estadoFirma: FIRMADA, PENDIENTE, REEMPLAZADO, SIN_ACTA o NO_APLICA.',
        parameters: [
          consulta('activoId', uuidQ),
          consulta('colaboradorId', uuidQ, 'Como quien recibe o quien devuelve'),
          consulta('sedeId', uuidQ),
          consulta('tipo', {
            type: 'string',
            enum: ['ASIGNACION', 'DEVOLUCION', 'TRASLADO_SALIDA', 'TRASLADO_RECEPCION'],
          }),
          consulta('desde', { type: 'string', format: 'date' }),
          consulta('hasta', { type: 'string', format: 'date' }),
          ...paginacion,
        ],
        responses: { 200: respuesta('Página de movimientos', ref('Pagina')) },
      },
    },
    '/movimientos/{id}': {
      get: {
        tags: ['Movimientos'],
        summary: 'Detalle de un movimiento',
        parameters: idPath,
        responses: { 200: respuesta('Movimiento'), 404: respuesta('No existe', ref('Error')) },
      },
    },
    '/actas/{movimientoId}/firmar': {
      post: {
        tags: ['Movimientos'],
        summary: 'Firmar el acta en pantalla y generar el PDF (HU-19, HU-20)',
        description:
          'Crea el acta con número ACT-AAAA-NNNNN, guarda la firma y el PDF en storage/ y aplica el cambio al activo. El acta es inmutable.',
        parameters: [{ name: 'movimientoId', in: 'path', required: true, schema: uuidQ }],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: [
              'estadoEquipo',
              'accesorios',
              'nombreFirmante',
              'documentoFirmante',
              'firma',
            ],
            properties: {
              estadoEquipo: { type: 'string' },
              accesorios: { type: 'string' },
              observaciones: { type: 'string', nullable: true },
              nombreFirmante: { type: 'string' },
              documentoFirmante: { type: 'string', example: '1037654321' },
              firma: { type: 'string', description: 'data:image/png;base64,…' },
            },
          }),
        },
        responses: {
          201: respuesta('Acta firmada'),
          409: respuesta('Ya firmada, reemplazada o transición inválida', ref('Error')),
          ...errores,
        },
      },
    },
    '/actas/{id}/pdf': {
      get: {
        tags: ['Movimientos'],
        summary: 'Descargar el PDF del acta (HU-20)',
        parameters: idPath,
        responses: {
          200: {
            description: 'PDF',
            content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
          },
          404: respuesta('No existe', ref('Error')),
        },
      },
    },
    '/bajas': {
      get: {
        tags: ['Bajas'],
        summary: 'Solicitudes de baja',
        parameters: [
          consulta('estado', { type: 'string', enum: ['PENDIENTE', 'APROBADA', 'RECHAZADA'] }),
          consulta('activoId', uuidQ),
        ],
        responses: { 200: respuesta('Solicitudes') },
      },
      post: {
        tags: ['Bajas'],
        summary: 'Solicitar la baja de un activo (HU-25)',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['activoId', 'motivo', 'justificacion'],
            properties: {
              activoId: uuidQ,
              motivo: {
                type: 'string',
                enum: ['OBSOLESCENCIA', 'DANO_IRREPARABLE', 'PERDIDA', 'HURTO'],
              },
              justificacion: { type: 'string' },
            },
          }),
        },
        responses: {
          201: respuesta('Solicitud pendiente'),
          409: respuesta('Ya hay una pendiente o el activo está retirado', ref('Error')),
          ...errores,
        },
      },
    },
    '/bajas/{id}/aprobar': {
      post: {
        tags: ['Bajas'],
        summary: 'Aprobar la baja: el activo queda DADO_DE_BAJA (COORDINADOR o ADMIN)',
        description:
          'Si el activo está asignado se exige la devolución (409 REQUIERE_DEVOLUCION), salvo pérdida o hurto: se registra la desvinculación automáticamente.',
        parameters: idPath,
        requestBody: {
          content: json({ type: 'object', properties: { comentario: { type: 'string' } } }),
        },
        responses: {
          200: respuesta('Aprobada'),
          409: respuesta('Ya resuelta o requiere devolución', ref('Error')),
          ...errores,
        },
      },
    },
    '/bajas/{id}/rechazar': {
      post: {
        tags: ['Bajas'],
        summary: 'Rechazar la solicitud (COORDINADOR o ADMIN)',
        parameters: idPath,
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['comentario'],
            properties: { comentario: { type: 'string' } },
          }),
        },
        responses: {
          200: respuesta('Rechazada'),
          409: respuesta('Ya resuelta', ref('Error')),
          ...errores,
        },
      },
    },
    '/importacion/confirmar': {
      post: {
        tags: ['Importación'],
        summary: 'Confirmar la importación y obtener el reporte de migración (HU-08, paso 3)',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['importacionId'],
            properties: {
              importacionId: uuidQ,
              decisiones: {
                type: 'object',
                additionalProperties: { type: 'string', format: 'uuid', nullable: true },
                description: 'Responsable (texto normalizado) → colaboradorId o null',
              },
            },
          }),
        },
        responses: {
          201: respuesta('Reporte de migración'),
          409: respuesta('Ya confirmada', ref('Error')),
          ...errores,
        },
      },
    },
    ...rutasSprint4,
    ...rutasSprint5,
  },
};
