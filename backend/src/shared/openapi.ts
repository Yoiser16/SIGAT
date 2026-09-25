/**
 * Documento OpenAPI 3 de la API de SIGAT, servido en /api/docs (RNF-06).
 * Se amplía en cada sprint con los endpoints nuevos.
 */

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
    version: '0.1.0 (Sprint 1)',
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
  },
};
