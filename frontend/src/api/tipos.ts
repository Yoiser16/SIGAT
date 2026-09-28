/** Tipos de los datos que entrega la API (coinciden con el modelo de datos del backend). */

export type Rol = 'ADMIN' | 'COORDINADOR' | 'TECNICO' | 'CONSULTA';
export type EstadoActivo =
  | 'DISPONIBLE'
  | 'ASIGNADO'
  | 'EN_MANTENIMIENTO'
  | 'EN_TRANSITO'
  | 'DADO_DE_BAJA'
  | 'DEVUELTO_PROVEEDOR';
export type Propiedad = 'PROPIO' | 'ARRENDADO';

export type Permiso =
  | 'usuarios:gestionar'
  | 'activos:ver'
  | 'activos:editar'
  | 'etiquetas:generar'
  | 'movimientos:registrar'
  | 'mantenimientos:gestionar'
  | 'contratos:gestionar'
  | 'verificaciones:ejecutar'
  | 'bajas:solicitar'
  | 'bajas:autorizar'
  | 'tablero:ver'
  | 'catalogos:ver'
  | 'catalogos:administrar'
  | 'colaboradores:gestionar'
  | 'parametros:editar'
  | 'auditoria:ver';

export interface Perfil {
  id: string;
  correo: string;
  rol: Rol;
  nombre: string;
  cargo: string;
  debeCambiarContrasena: boolean;
  ultimoAcceso: string | null;
  sede: { id: string; codigo: string; nombre: string };
  permisos: Permiso[];
}

export interface Pagina<T> {
  datos: T[];
  total: number;
  pagina: number;
  tamano: number;
}

export interface Sede {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string;
  ciudad: string;
  activa: boolean;
  _count?: { areas: number; activos: number };
}

export interface Area {
  id: string;
  nombre: string;
  sedeId: string;
  sede: { id: string; codigo: string; nombre: string };
  _count?: { colaboradores: number; activos: number };
}

export interface Categoria {
  id: string;
  nombre: string;
  prefijo: string;
  frecuenciaMantenimientoDias: number | null;
  ultimoConsecutivo: number;
  _count?: { activos: number };
}

export interface Colaborador {
  id: string;
  documento: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  areaId: string;
  correo: string | null;
  telefono: string | null;
  activo: boolean;
  area: { id: string; nombre: string; sede: { id: string; codigo: string; nombre: string } };
  usuario: { id: string; correo: string; rol: Rol } | null;
  _count: { activosACargo: number };
}

export interface Usuario {
  id: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  ultimoAcceso: string | null;
  debeCambiarContrasena: boolean;
  creadoEn: string;
  colaborador: {
    id: string;
    documento: string;
    nombres: string;
    apellidos: string;
    cargo: string;
    area: { nombre: string; sede: { codigo: string; nombre: string } };
  };
}

export interface Especificaciones {
  procesador?: string;
  ram?: string;
  almacenamiento?: string;
  sistemaOperativo?: string;
  imei?: string;
  mac?: string;
  ip?: string;
  otros?: string;
}

export interface Activo {
  id: string;
  codigo: string;
  categoriaId: string;
  marca: string;
  modelo: string;
  serie: string | null;
  especificaciones: Especificaciones;
  valorCompra: string | null;
  fechaCompra: string | null;
  fechaFinGarantia: string | null;
  propiedad: Propiedad;
  estado: EstadoActivo;
  sedeId: string;
  areaId: string | null;
  responsableId: string | null;
  requiereRevision: boolean;
  observaciones: string | null;
  creadoEn: string;
  actualizadoEn: string;
  categoria: { id: string; nombre: string; prefijo: string };
  sede: { id: string; codigo: string; nombre: string };
  area: { id: string; nombre: string } | null;
  responsable: {
    id: string;
    documento: string;
    nombres: string;
    apellidos: string;
    cargo: string;
  } | null;
  contrato: { id: string; numero: string } | null;
}

// ───────────── Sprint 2 ─────────────

export type ResultadoLectura =
  'ENCONTRADO' | 'ENCONTRADO_CON_DIFERENCIA' | 'OTRA_SEDE' | 'NO_REGISTRADO';

export interface EventoHojaDeVida {
  id: string;
  fecha: string;
  accion: string;
  valoresAnteriores: Record<string, unknown> | null;
  valoresNuevos: Record<string, unknown> | null;
  usuario: string;
}

export interface HojaDeVida {
  activo: Omit<Activo, 'responsable' | 'contrato'> & {
    responsable:
      | (NonNullable<Activo['responsable']> & {
          correo: string | null;
          telefono: string | null;
          area: { nombre: string };
        })
      | null;
    contrato: {
      id: string;
      numero: string;
      fechaInicio: string;
      fechaFin: string;
      proveedor: { razonSocial: string; nit: string };
    } | null;
  };
  garantia: { vigente: boolean; diasRestantes: number } | null;
  eventos: EventoHojaDeVida[];
  movimientos: Movimiento[];
  bajas: Omit<SolicitudBaja, 'activoId' | 'activo'>[];
  mantenimientos: Omit<Mantenimiento, 'activo'>[];
  recepciones: RegistroArrendamiento[];
  devoluciones: RegistroArrendamiento[];
  verificaciones: {
    id: string;
    fecha: string;
    resultado: ResultadoLectura;
    detalleDiferencia: string | null;
    sesion: { id: string; estado: 'ABIERTA' | 'CERRADA'; sede: { codigo: string; nombre: string } };
  }[];
}

export interface ActivoResumido {
  id: string;
  codigo: string;
  marca: string;
  modelo: string;
  serie: string | null;
  estado: EstadoActivo;
  sede: { codigo: string; nombre: string };
  area: { nombre: string } | null;
  responsable: { nombres: string; apellidos: string; documento: string } | null;
  categoria: { nombre: string };
}

export interface Lectura {
  id: string;
  codigoLeido: string;
  activoId: string | null;
  resultado: ResultadoLectura;
  detalleDiferencia: string | null;
  fecha: string;
  activo: ActivoResumido | null;
  leidoPor?: { colaborador: { nombres: string; apellidos: string } };
}

export interface ResumenVerificacion {
  totalEsperados: number;
  totalEncontrados: number;
  totalConDiferencia: number;
  totalFaltantes: number;
  totalOtraSede: number;
  totalNoRegistrados: number;
  indiceDiscrepancia: number;
  horasTecnico: number;
}

interface PersonaUsuario {
  id: string;
  correo: string;
  colaborador: { nombres: string; apellidos: string };
}

export interface SesionVerificacion {
  id: string;
  estado: 'ABIERTA' | 'CERRADA';
  inicio: string;
  fin: string | null;
  sede: { id: string; codigo: string; nombre: string };
  creadaPor: PersonaUsuario;
  participantes: (PersonaUsuario & { rol: Rol })[];
  resumen: ResumenVerificacion;
  lecturas: Lectura[];
  conciliacion: {
    encontrados: Lectura[];
    conDiferencia: Lectura[];
    faltantes: ActivoResumido[];
    otraSede: Lectura[];
    noRegistrados: Lectura[];
    accionesSugeridas: Record<
      'FALTANTE' | 'ENCONTRADO_CON_DIFERENCIA' | 'OTRA_SEDE' | 'NO_REGISTRADO',
      string
    >;
  };
}

export interface SesionListado {
  id: string;
  estado: 'ABIERTA' | 'CERRADA';
  inicio: string;
  fin: string | null;
  sede: { codigo: string; nombre: string };
  creadaPor: { colaborador: { nombres: string; apellidos: string } };
  totalEsperados: number;
  totalFaltantes: number;
  indiceDiscrepancia: string | null;
  horasTecnico: string | null;
  _count: { participantes: number; lecturas: number };
}

export interface RespuestaLectura {
  repetida: boolean;
  lectura: Lectura;
  resumen: ResumenVerificacion;
}

// ───────────── Sprint 3 ─────────────

export type TipoMovimiento = 'ASIGNACION' | 'DEVOLUCION' | 'TRASLADO_SALIDA' | 'TRASLADO_RECEPCION';
export type EstadoFirma = 'FIRMADA' | 'PENDIENTE' | 'REEMPLAZADO' | 'NO_APLICA' | 'SIN_ACTA';
export type MotivoBaja =
  'OBSOLESCENCIA' | 'DANO_IRREPARABLE' | 'PERDIDA' | 'HURTO' | 'DEVOLUCION_PROVEEDOR';
export type EstadoSolicitudBaja = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

interface PersonaMovimiento {
  id: string;
  documento: string;
  nombres: string;
  apellidos: string;
  cargo: string;
}

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  activoId: string;
  fecha: string;
  trasladoId: string | null;
  observaciones: string | null;
  activo: {
    id: string;
    codigo: string;
    marca: string;
    modelo: string;
    estado: EstadoActivo;
    serie?: string | null;
    categoria: { nombre: string };
    sede?: { nombre: string };
    area?: { nombre: string } | null;
  };
  sedeOrigen: { id: string; codigo: string; nombre: string } | null;
  sedeDestino: { id: string; codigo: string; nombre: string } | null;
  colaboradorOrigen: PersonaMovimiento | null;
  colaboradorDestino: PersonaMovimiento | null;
  registradoPor: {
    id: string;
    correo: string;
    colaborador: { nombres: string; apellidos: string };
  };
  acta: { id: string; numero: string; fechaFirma: string; nombreFirmante: string } | null;
  estadoFirma: EstadoFirma;
}

export interface TrasladoPendiente extends Omit<Movimiento, 'estadoFirma'> {
  diasEnTransito: number;
  recepcionPendienteId: string | null;
}

export interface Acta {
  id: string;
  numero: string;
  movimientoId: string;
  fechaFirma: string;
}

export interface SolicitudBaja {
  id: string;
  activoId: string;
  motivo: MotivoBaja;
  justificacion: string;
  estado: EstadoSolicitudBaja;
  creadoEn: string;
  fechaResolucion: string | null;
  comentarioResolucion: string | null;
  activo?: {
    id: string;
    codigo: string;
    marca: string;
    modelo: string;
    estado: EstadoActivo;
    propiedad: Propiedad;
    sede: { nombre: string };
    responsable: { nombres: string; apellidos: string } | null;
  };
  solicitadaPor: { colaborador: { nombres: string; apellidos: string } };
  resueltaPor?: { colaborador: { nombres: string; apellidos: string } } | null;
}

// ───────────── Sprint 4 ─────────────

export type TipoMantenimiento = 'PREVENTIVO' | 'CORRECTIVO';
export type EstadoMantenimiento = 'PROGRAMADO' | 'EJECUTADO' | 'CANCELADO';

export interface Mantenimiento {
  id: string;
  activoId: string;
  tipo: TipoMantenimiento;
  estado: EstadoMantenimiento;
  fechaProgramada: string | null;
  fechaEjecucion: string | null;
  tecnicoId: string | null;
  diagnostico: string | null;
  actividades: string | null;
  costo: string | null;
  generadoAutomaticamente: boolean;
  creadoEn: string;
  aTiempo: boolean | null;
  tecnico: { colaborador: { nombres: string; apellidos: string } } | null;
  activo?: {
    id: string;
    codigo: string;
    marca: string;
    modelo: string;
    estado: EstadoActivo;
    sede: { id: string; codigo: string; nombre: string };
    categoria: { nombre: string; frecuenciaMantenimientoDias: number | null };
  };
}

export type VistaMantenimientos = 'proximos' | 'vencidos' | 'ejecutados' | 'todos';

export interface RespuestaMantenimientos extends Pagina<Mantenimiento> {
  resumen: {
    proximos: number;
    porVencer: number;
    vencidos: number;
    preventivosEjecutados: number;
    preventivosATiempo: number;
    porcentajeATiempo: number | null;
    toleranciaDias: number;
    anticipacionDias: number;
  };
}

export interface ItemAlerta {
  titulo: string;
  detalle: string;
  enlace: string;
  dias: number;
}

export interface Alertas {
  fecha: string;
  mantenimientosPorVencer: ItemAlerta[];
  mantenimientosVencidos: ItemAlerta[];
  garantias: ItemAlerta[];
  contratos: ItemAlerta[];
  traslados: ItemAlerta[];
  total: number;
}

export interface ResultadoRevisionAlertas {
  preventivosProgramados: number;
  alertas: Alertas;
  correo: { enviado: boolean; destinatarios: string[]; archivo?: string; error?: string };
  notificaciones: number;
}

export interface Notificacion {
  id: string;
  tipo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  fecha: string;
}

export interface Proveedor {
  id: string;
  nit: string;
  razonSocial: string;
  contacto: string;
  correo: string;
  telefono: string;
  _count?: { contratos: number };
}

export interface Contrato {
  id: string;
  numero: string;
  proveedorId: string;
  fechaInicio: string;
  fechaFin: string;
  canonMensual: string;
  condicionesDevolucion: string;
  activo: boolean;
  diasParaVencer: number;
  proveedor: { id: string; razonSocial: string; nit: string };
  _count?: { activos: number; recepciones: number; devoluciones: number };
}

export interface RegistroArrendamiento {
  id: string;
  activoId: string;
  contratoId: string;
  fecha: string;
  estadoFisico: string;
  accesorios: string;
  observaciones: string | null;
  fotos: string[];
  registradoEn: string;
}

export interface ContratoDetalle extends Omit<Contrato, 'proveedor' | '_count'> {
  proveedor: Proveedor;
  activos: {
    id: string;
    codigo: string;
    marca: string;
    modelo: string;
    serie: string | null;
    estado: EstadoActivo;
    sede: { nombre: string };
    responsable: { nombres: string; apellidos: string } | null;
    recepcion: RegistroArrendamiento | null;
    devolucion: RegistroArrendamiento | null;
  }[];
  resumen: { equipos: number; recibidos: number; devueltos: number };
}

// ───────────── Sprint 5 ─────────────

export type ClaveIndicador =
  | 'INDICE_DISCREPANCIA'
  | 'HORAS_TECNICO_VERIFICACION'
  | 'MANTENIMIENTOS_A_TIEMPO'
  | 'ACTAS_FIRMADAS'
  | 'TIEMPO_UBICAR_EQUIPO';

export interface Indicador {
  clave: ClaveIndicador;
  nombre: string;
  unidad: string;
  mejorSiBaja: boolean;
  actual: number | null;
  lineaBase: { valor: number; fuente: string; fecha: string; deLaSede: boolean } | null;
  variacion: number | null;
  detalle?: {
    sesiones?: { id: string; sede: string; fin: string }[];
    cumplidos?: number;
    conActa?: number;
    total?: number;
  };
}

export interface Tablero {
  filtros: { sedeId?: string; desde: string; hasta: string };
  indicadores: Indicador[];
  evolucionDiscrepancia: {
    id: string;
    fecha: string;
    sede: string;
    indice: number;
    horasTecnico: number;
  }[];
  tarjetas: {
    activosPorEstado: { estado: EstadoActivo; cantidad: number }[];
    activosPorSede: { sede: string; cantidad: number }[];
    activosPorCategoria: { categoria: string; cantidad: number }[];
    totalActivos: number;
    mantenimientosVencidos: number;
    contratosPorVencer: number;
    anticipacionContratosDias: number;
    bajasDelPeriodo: number;
  };
}

export interface LineaBase {
  id: string;
  indicador: ClaveIndicador;
  sedeId: string | null;
  valor: string;
  unidad: string;
  fuente: string;
  fecha: string;
  sede: { id: string; codigo: string; nombre: string } | null;
}

export interface ParametroConfig {
  clave: string;
  grupo: string;
  etiqueta: string;
  descripcion: string;
  valor: string | number;
  porDefecto: string | number;
  tipo: 'numero' | 'texto';
}

export interface EventoBitacora {
  id: string;
  fecha: string;
  accion: string;
  entidad: string;
  entidadId: string | null;
  valoresAnteriores: Record<string, unknown> | null;
  valoresNuevos: Record<string, unknown> | null;
  ip: string | null;
  usuario: {
    id: string;
    correo: string;
    colaborador: { nombres: string; apellidos: string };
  } | null;
}
