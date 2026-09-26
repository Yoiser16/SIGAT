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
  | 'parametros:editar';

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
