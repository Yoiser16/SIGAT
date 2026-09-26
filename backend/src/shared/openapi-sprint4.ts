/**
 * Endpoints del Sprint 4 en el documento OpenAPI: mantenimientos (HU-26 a HU-28),
 * alertas y notificaciones (HU-29), proveedores y contratos (HU-30 a HU-32).
 */

const ref = (nombre: string) => ({ $ref: `#/components/schemas/${nombre}` });
const json = (schema: object) => ({ 'application/json': { schema } });
const respuesta = (descripcion: string, schema?: object) =>
  schema ? { description: descripcion, content: json(schema) } : { description: descripcion };
const errores = {
  400: respuesta('Datos no válidos', ref('Error')),
  401: respuesta('Sin sesión o sesión expirada', ref('Error')),
  403: respuesta('El rol no tiene permiso', ref('Error')),
};
const idPath = [
  { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
];
const consulta = (nombre: string, schema: object, descripcion?: string) => ({
  name: nombre,
  in: 'query',
  schema,
  description: descripcion,
});
const uuid = { type: 'string', format: 'uuid' };
const fecha = { type: 'string', format: 'date' };
const texto = { type: 'string' };

const estadoEquipo = {
  type: 'object',
  required: ['activoId', 'fecha', 'estadoFisico', 'accesorios'],
  properties: {
    activoId: uuid,
    fecha,
    estadoFisico: texto,
    accesorios: texto,
    observaciones: texto,
    fotos: { type: 'array', maxItems: 3, items: { type: 'string', format: 'binary' } },
  },
};

export const etiquetasSprint4 = [
  { name: 'Mantenimientos', description: 'HU-26, HU-27, HU-28 (RF-08)' },
  { name: 'Alertas', description: 'HU-29 (RF-09)' },
  { name: 'Contratos', description: 'HU-30, HU-31, HU-32 (RF-10)' },
];

export const rutasSprint4 = {
  '/mantenimientos': {
    get: {
      tags: ['Mantenimientos'],
      summary:
        'Mantenimientos próximos, vencidos o ejecutados, con resumen de cumplimiento (HU-28)',
      parameters: [
        consulta('vista', {
          type: 'string',
          enum: ['proximos', 'vencidos', 'ejecutados', 'todos'],
        }),
        consulta('tipo', { type: 'string', enum: ['PREVENTIVO', 'CORRECTIVO'] }),
        consulta('sedeId', uuid),
        consulta('activoId', uuid),
        consulta('q', texto, 'Código del activo (contiene)'),
        consulta('pagina', { type: 'integer', default: 1 }),
        consulta('tamano', { type: 'integer', default: 20, maximum: 100 }),
      ],
      responses: { 200: respuesta('Página de mantenimientos con «aTiempo» y resumen'), ...errores },
    },
    post: {
      tags: ['Mantenimientos'],
      summary: 'Programar un preventivo o registrar un correctivo (HU-27)',
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          required: ['activoId', 'tipo'],
          properties: {
            activoId: uuid,
            tipo: { type: 'string', enum: ['PREVENTIVO', 'CORRECTIVO'] },
            fechaProgramada: fecha,
            diagnostico: texto,
            enviarAMantenimiento: {
              type: 'boolean',
              description: 'Pone el activo EN_MANTENIMIENTO',
            },
          },
        }),
      },
      responses: {
        201: respuesta('Creado'),
        409: respuesta('Ya tiene un preventivo programado o está retirado', ref('Error')),
        ...errores,
      },
    },
  },
  '/mantenimientos/{id}/iniciar': {
    post: {
      tags: ['Mantenimientos'],
      summary: 'Enviar el equipo a mantenimiento (DISPONIBLE/ASIGNADO → EN_MANTENIMIENTO)',
      parameters: idPath,
      responses: {
        200: respuesta('Actualizado'),
        409: respuesta('Transición inválida', ref('Error')),
        ...errores,
      },
    },
  },
  '/mantenimientos/{id}/ejecutar': {
    post: {
      tags: ['Mantenimientos'],
      summary: 'Registrar la ejecución; si es preventivo, programa el siguiente (HU-26, HU-27)',
      parameters: idPath,
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          required: ['fechaEjecucion', 'diagnostico', 'actividades'],
          properties: {
            fechaEjecucion: fecha,
            diagnostico: texto,
            actividades: texto,
            costo: { type: 'number', nullable: true },
          },
        }),
      },
      responses: {
        200: respuesta('Ejecutado, con «aTiempo» y el siguiente preventivo'),
        409: respuesta('Ya ejecutado o cancelado', ref('Error')),
        ...errores,
      },
    },
  },
  '/mantenimientos/{id}/cancelar': {
    post: {
      tags: ['Mantenimientos'],
      summary: 'Cancelar un mantenimiento programado',
      parameters: idPath,
      requestBody: {
        required: true,
        content: json({ type: 'object', required: ['motivo'], properties: { motivo: texto } }),
      },
      responses: { 200: respuesta('Cancelado'), ...errores },
    },
  },
  '/alertas': {
    get: {
      tags: ['Alertas'],
      summary:
        'Pendientes de hoy: preventivos, garantías, contratos y traslados (sin enviar correo)',
      responses: { 200: respuesta('Alertas'), ...errores },
    },
  },
  '/alertas/ejecutar': {
    post: {
      tags: ['Alertas'],
      summary: 'Ejecutar revisión de alertas ahora: correo resumen y notificaciones (solo ADMIN)',
      responses: { 200: respuesta('Resultado de la revisión y del envío del correo'), ...errores },
    },
  },
  '/notificaciones': {
    get: {
      tags: ['Alertas'],
      summary: 'Últimas 20 notificaciones del usuario en sesión y cantidad sin leer',
      responses: { 200: respuesta('Notificaciones'), ...errores },
    },
  },
  '/notificaciones/{id}/leida': {
    post: {
      tags: ['Alertas'],
      summary: 'Marcar una notificación como leída',
      parameters: idPath,
      responses: {
        200: respuesta('Marcada'),
        404: respuesta('No existe', ref('Error')),
        ...errores,
      },
    },
  },
  '/notificaciones/leidas': {
    post: {
      tags: ['Alertas'],
      summary: 'Marcar todas como leídas',
      responses: { 200: respuesta('Cantidad marcada'), ...errores },
    },
  },
  '/proveedores': {
    get: {
      tags: ['Contratos'],
      summary: 'Listar proveedores (HU-30)',
      responses: { 200: respuesta('Proveedores'), ...errores },
    },
    post: {
      tags: ['Contratos'],
      summary: 'Crear proveedor (COORDINADOR o ADMIN)',
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          required: ['nit', 'razonSocial', 'contacto', 'correo', 'telefono'],
          properties: {
            nit: { type: 'string', example: '900123456-7' },
            razonSocial: texto,
            contacto: texto,
            correo: { type: 'string', format: 'email' },
            telefono: texto,
          },
        }),
      },
      responses: {
        201: respuesta('Creado'),
        409: respuesta('NIT duplicado', ref('Error')),
        ...errores,
      },
    },
  },
  '/proveedores/{id}': {
    get: {
      tags: ['Contratos'],
      summary: 'Proveedor con sus contratos',
      parameters: idPath,
      responses: { 200: respuesta('Proveedor'), ...errores },
    },
    patch: {
      tags: ['Contratos'],
      summary: 'Editar proveedor',
      parameters: idPath,
      responses: { 200: respuesta('Actualizado'), ...errores },
    },
  },
  '/contratos': {
    get: {
      tags: ['Contratos'],
      summary: 'Listar contratos con días para vencer y conteo de equipos (HU-31)',
      parameters: [consulta('proveedorId', uuid), consulta('soloVigentes', { type: 'boolean' })],
      responses: { 200: respuesta('Contratos'), ...errores },
    },
    post: {
      tags: ['Contratos'],
      summary: 'Crear contrato de arrendamiento (COORDINADOR o ADMIN)',
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          required: [
            'numero',
            'proveedorId',
            'fechaInicio',
            'fechaFin',
            'canonMensual',
            'condicionesDevolucion',
          ],
          properties: {
            numero: texto,
            proveedorId: uuid,
            fechaInicio: fecha,
            fechaFin: fecha,
            canonMensual: { type: 'number' },
            condicionesDevolucion: texto,
          },
        }),
      },
      responses: { 201: respuesta('Creado'), ...errores },
    },
  },
  '/contratos/{id}': {
    get: {
      tags: ['Contratos'],
      summary: 'Contrato con sus equipos y el estado documentado de recepción y devolución',
      parameters: idPath,
      responses: { 200: respuesta('Contrato'), ...errores },
    },
    patch: {
      tags: ['Contratos'],
      summary: 'Editar contrato',
      parameters: idPath,
      responses: { 200: respuesta('Actualizado'), ...errores },
    },
  },
  '/contratos/{id}/recepciones': {
    post: {
      tags: ['Contratos'],
      summary: 'Documentar la recepción de un equipo arrendado; lo asocia al contrato (HU-31)',
      parameters: idPath,
      requestBody: { required: true, content: { 'multipart/form-data': { schema: estadoEquipo } } },
      responses: {
        201: respuesta('Registrada'),
        409: respuesta('Ya recibido, propio o de otro contrato', ref('Error')),
        ...errores,
      },
    },
  },
  '/contratos/{id}/devoluciones': {
    post: {
      tags: ['Contratos'],
      summary: 'Devolver un equipo al proveedor: DISPONIBLE → DEVUELTO_PROVEEDOR (HU-32)',
      parameters: idPath,
      requestBody: { required: true, content: { 'multipart/form-data': { schema: estadoEquipo } } },
      responses: {
        201: respuesta('Registrada'),
        409: respuesta('El equipo no está disponible', ref('Error')),
        ...errores,
      },
    },
  },
  '/contratos/fotos/{tipo}/{id}/{indice}': {
    get: {
      tags: ['Contratos'],
      summary: 'Descargar una foto de una recepción o devolución',
      parameters: [
        {
          name: 'tipo',
          in: 'path',
          required: true,
          schema: { type: 'string', enum: ['recepciones', 'devoluciones'] },
        },
        ...idPath,
        {
          name: 'indice',
          in: 'path',
          required: true,
          schema: { type: 'integer', minimum: 0, maximum: 2 },
        },
      ],
      responses: { 200: { description: 'Imagen' }, 404: respuesta('No existe', ref('Error')) },
    },
  },
};
