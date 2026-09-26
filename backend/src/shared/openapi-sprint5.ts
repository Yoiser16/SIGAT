/**
 * Endpoints del Sprint 5 en el documento OpenAPI: indicadores y líneas base (HU-33,
 * HU-34), exportaciones (HU-35, HU-36, HU-38), bitácora (HU-37) y parámetros (HU-39).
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
const q = (name: string, schema: object, description?: string) => ({
  name,
  in: 'query',
  schema,
  description,
});
const uuid = { type: 'string', format: 'uuid' };
const fecha = { type: 'string', format: 'date' };
const archivo = (tipos: string[]) => ({
  description: 'Archivo',
  content: Object.fromEntries(
    tipos.map((t) => [t, { schema: { type: 'string', format: 'binary' } }]),
  ),
});
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const formatoTabla = q('formato', { type: 'string', enum: ['xlsx', 'csv'] }, 'Obligatorio');

export const etiquetasSprint5 = [
  { name: 'Indicadores', description: 'HU-33, HU-34 (RF-11)' },
  {
    name: 'Reportes',
    description: 'HU-35, HU-36, HU-38 (RF-12); cada descarga queda en la bitácora',
  },
  {
    name: 'Bitácora',
    description:
      'HU-37 (RF-13) — consulta de solo lectura (permiso «Consultar tablero y reportes»)',
  },
  { name: 'Parámetros', description: 'HU-39 (RF-09) — solo ADMIN' },
];

export const rutasSprint5 = {
  '/indicadores': {
    get: {
      tags: ['Indicadores'],
      summary: 'Indicadores del tablero con línea base y variación (HU-33, §5.8)',
      description:
        'Variación = (actual − base) ÷ base × 100. Por defecto, desde el 1 de enero del año en curso hasta hoy. Sin sede, se suma la última verificación cerrada de cada sede.',
      parameters: [q('sedeId', uuid), q('desde', fecha), q('hasta', fecha)],
      responses: {
        200: respuesta('Indicadores, evolución del índice de discrepancia y tarjetas'),
        ...errores,
      },
    },
  },
  '/lineas-base': {
    get: {
      tags: ['Indicadores'],
      summary: 'Líneas base del diagnóstico y catálogo de indicadores',
      responses: { 200: respuesta('Líneas base'), ...errores },
    },
    put: {
      tags: ['Indicadores'],
      summary: 'Registrar y editar líneas base (solo ADMIN, HU-34)',
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          properties: {
            lineas: {
              type: 'array',
              items: {
                type: 'object',
                required: ['indicador', 'sedeId', 'valor', 'fuente', 'fecha'],
                properties: {
                  id: { ...uuid, description: 'Si se omite, se crea una nueva' },
                  indicador: {
                    type: 'string',
                    enum: [
                      'INDICE_DISCREPANCIA',
                      'HORAS_TECNICO_VERIFICACION',
                      'MANTENIMIENTOS_A_TIEMPO',
                      'ACTAS_FIRMADAS',
                      'TIEMPO_UBICAR_EQUIPO',
                    ],
                  },
                  sedeId: { ...uuid, nullable: true, description: 'null = línea base general' },
                  valor: { type: 'number' },
                  fuente: { type: 'string' },
                  fecha,
                },
              },
            },
          },
        }),
      },
      responses: {
        200: respuesta('Guardadas'),
        409: respuesta('Línea base duplicada', ref('Error')),
        ...errores,
      },
    },
  },
  '/exportar/activos': {
    get: {
      tags: ['Reportes'],
      summary: 'Inventario a Excel o CSV con los mismos filtros de GET /activos (HU-35)',
      parameters: [
        formatoTabla,
        q('q', { type: 'string' }),
        q('sedeId', uuid),
        q('areaId', uuid),
        q('categoriaId', uuid),
        q('estado', { type: 'string' }),
        q('propiedad', { type: 'string' }),
        q('requiereRevision', { type: 'boolean' }),
        q('incluirRetirados', { type: 'boolean' }),
      ],
      responses: { 200: archivo([XLSX, 'text/csv']), ...errores },
    },
  },
  '/exportar/movimientos': {
    get: {
      tags: ['Reportes'],
      summary: 'Movimientos a Excel o CSV con los filtros del historial (HU-36)',
      parameters: [
        formatoTabla,
        q('tipo', { type: 'string' }),
        q('sedeId', uuid),
        q('colaboradorId', uuid),
        q('activoId', uuid),
        q('desde', fecha),
        q('hasta', fecha),
      ],
      responses: { 200: archivo([XLSX, 'text/csv']), ...errores },
    },
  },
  '/exportar/mantenimientos': {
    get: {
      tags: ['Reportes'],
      summary: 'Mantenimientos a Excel o CSV con los filtros de la vista (HU-36)',
      parameters: [
        formatoTabla,
        q('vista', { type: 'string', enum: ['proximos', 'vencidos', 'ejecutados', 'todos'] }),
        q('tipo', { type: 'string' }),
        q('sedeId', uuid),
        q('q', { type: 'string' }),
      ],
      responses: { 200: archivo([XLSX, 'text/csv']), ...errores },
    },
  },
  '/verificaciones/{id}/reporte': {
    get: {
      tags: ['Reportes'],
      summary: 'Resultado de una verificación en PDF o Excel (HU-38)',
      parameters: [
        { name: 'id', in: 'path', required: true, schema: uuid },
        q('formato', { type: 'string', enum: ['pdf', 'xlsx'] }, 'Obligatorio'),
      ],
      responses: { 200: archivo(['application/pdf', XLSX]), ...errores },
    },
  },
  '/auditoria': {
    get: {
      tags: ['Bitácora'],
      summary: 'Consultar la bitácora con filtros (HU-37)',
      parameters: [
        q('usuarioId', uuid),
        q('entidad', { type: 'string' }),
        q('accion', { type: 'string' }),
        q('entidadId', { type: 'string' }),
        q('desde', fecha),
        q('hasta', fecha),
        q('pagina', { type: 'integer' }),
        q('tamano', { type: 'integer', maximum: 100 }),
      ],
      responses: {
        200: respuesta('Página de eventos, del más reciente al más antiguo'),
        ...errores,
      },
    },
  },
  '/auditoria/opciones': {
    get: {
      tags: ['Bitácora'],
      summary: 'Entidades, acciones y usuarios para los filtros',
      responses: { 200: respuesta('Opciones'), ...errores },
    },
  },
  '/parametros': {
    get: {
      tags: ['Parámetros'],
      summary: 'Parámetros de configuración con su valor actual y por defecto (HU-39)',
      responses: { 200: respuesta('Parámetros'), ...errores },
    },
    put: {
      tags: ['Parámetros'],
      summary: 'Cambiar parámetros; se validan todos y se guardan todos o ninguno',
      requestBody: {
        required: true,
        content: json({
          type: 'object',
          properties: {
            valores: {
              type: 'object',
              additionalProperties: true,
              example: {
                TOLERANCIA_MANTENIMIENTO_DIAS: 3,
                DESTINATARIOS_ALERTAS: 'coordinador.ti@altovalle.co',
              },
            },
          },
        }),
      },
      responses: { 200: respuesta('Claves que cambiaron'), ...errores },
    },
  },
};
