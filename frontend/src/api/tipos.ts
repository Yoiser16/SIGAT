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
