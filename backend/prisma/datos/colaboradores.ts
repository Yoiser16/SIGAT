import { Faker, base, es } from '@faker-js/faker';
import type { CodigoSede } from './catalogos.js';

/** Todos los datos simulados usan esta semilla para ser siempre iguales (§11.1). */
export const SEMILLA = 2026;

export function crearFaker(semilla = SEMILLA) {
  const f = new Faker({ locale: [es, base] });
  f.seed(semilla);
  return f;
}

export type UsuarioDemo = 'ADMIN' | 'COORDINADOR' | 'TECNICO1' | 'TECNICO2' | 'CONSULTA';

export interface ColaboradorSimulado {
  documento: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  sede: CodigoSede;
  area: string;
  correo: string | null;
  telefono: string;
  usuarioDemo?: UsuarioDemo;
}

interface GrupoCargos {
  sede: CodigoSede;
  area: string;
  cantidad: number;
  /** Cargos fijos para las primeras personas del área. */
  fijos?: { cargo: string; usuarioDemo?: UsuarioDemo }[];
  /** Cargos que se reparten entre el resto. */
  resto: string[];
}

export const CARGO_ASESOR = 'Asesor de preventa';

/**
 * 280 colaboradores: 96 asesores de preventa (40 ITA, 20 RIO, 18 BEL, 18 ENV)
 * y 184 en las demás áreas. El área de TI tiene 1 coordinador y 2 técnicos (§1).
 */
const GRUPOS: GrupoCargos[] = [
  {
    sede: 'ITA',
    area: 'Gerencia',
    cantidad: 6,
    fijos: [
      { cargo: 'Gerente general' },
      { cargo: 'Asistente de gerencia' },
      { cargo: 'Director comercial' },
      { cargo: 'Director de operaciones' },
      { cargo: 'Director de logística' },
      { cargo: 'Auditor interno' },
    ],
    resto: [],
  },
  {
    sede: 'ITA',
    area: 'Administrativa y Financiera',
    cantidad: 22,
    fijos: [
      { cargo: 'Director administrativo y financiero', usuarioDemo: 'ADMIN' },
      { cargo: 'Contador', usuarioDemo: 'CONSULTA' },
    ],
    resto: [
      'Auxiliar contable',
      'Analista de cartera',
      'Auxiliar de facturación',
      'Analista financiero',
      'Tesorero',
    ],
  },
  {
    sede: 'ITA',
    area: 'Comercial',
    cantidad: 12,
    fijos: [{ cargo: 'Jefe de ventas' }, { cargo: 'Coordinador de servicio al cliente' }],
    resto: ['Supervisor de preventa', 'Analista de mercadeo', 'Auxiliar comercial'],
  },
  { sede: 'ITA', area: 'Comercial', cantidad: 40, resto: [CARGO_ASESOR] },
  {
    sede: 'ITA',
    area: 'Bodega',
    cantidad: 50,
    fijos: [
      { cargo: 'Jefe de bodega' },
      { cargo: 'Supervisor de bodega' },
      { cargo: 'Auxiliar de inventarios' },
    ],
    resto: ['Auxiliar de bodega', 'Operario de alistamiento', 'Montacarguista'],
  },
  {
    sede: 'ITA',
    area: 'TI',
    cantidad: 3,
    fijos: [
      { cargo: 'Coordinador de TI', usuarioDemo: 'COORDINADOR' },
      { cargo: 'Técnico de soporte', usuarioDemo: 'TECNICO1' },
      { cargo: 'Técnico de soporte', usuarioDemo: 'TECNICO2' },
    ],
    resto: [],
  },
  {
    sede: 'ITA',
    area: 'Talento Humano',
    cantidad: 6,
    fijos: [{ cargo: 'Jefe de talento humano' }],
    resto: ['Analista de nómina', 'Analista de selección', 'Auxiliar de talento humano'],
  },
  {
    sede: 'ITA',
    area: 'Compras',
    cantidad: 7,
    fijos: [{ cargo: 'Jefe de compras' }],
    resto: ['Comprador', 'Auxiliar de compras'],
  },
  {
    sede: 'RIO',
    area: 'Bodega',
    cantidad: 36,
    fijos: [
      { cargo: 'Jefe de bodega satélite' },
      { cargo: 'Supervisor de bodega' },
      { cargo: 'Auxiliar de inventarios' },
    ],
    resto: ['Auxiliar de bodega', 'Operario de alistamiento', 'Montacarguista'],
  },
  {
    sede: 'RIO',
    area: 'Despachos',
    cantidad: 18,
    fijos: [
      { cargo: 'Coordinador de despachos' },
      { cargo: 'Auxiliar administrativo de despachos' },
    ],
    resto: ['Auxiliar de despachos', 'Conductor', 'Auxiliar de ruta'],
  },
  { sede: 'RIO', area: 'Despachos', cantidad: 20, resto: [CARGO_ASESOR] },
  {
    sede: 'BEL',
    area: 'Sala comercial',
    cantidad: 12,
    fijos: [{ cargo: 'Administrador de sala' }],
    resto: ['Vendedor de sala', 'Cajero', 'Auxiliar comercial'],
  },
  { sede: 'BEL', area: 'Sala comercial', cantidad: 18, resto: [CARGO_ASESOR] },
  {
    sede: 'ENV',
    area: 'Sala comercial',
    cantidad: 12,
    fijos: [{ cargo: 'Administrador de sala' }],
    resto: ['Vendedor de sala', 'Cajero', 'Auxiliar comercial'],
  },
  { sede: 'ENV', area: 'Sala comercial', cantidad: 18, resto: [CARGO_ASESOR] },
];

export const CORREOS_DEMO: Record<UsuarioDemo, string> = {
  ADMIN: 'admin@altovalle.co',
  COORDINADOR: 'coordinador.ti@altovalle.co',
  TECNICO1: 'tecnico1@altovalle.co',
  TECNICO2: 'tecnico2@altovalle.co',
  CONSULTA: 'contabilidad@altovalle.co',
};

const SIN_CORREO =
  /^(Auxiliar de bodega|Operario|Montacarguista|Conductor|Auxiliar de ruta|Auxiliar de despachos)/;

function sinTildes(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

/** Repite el generador hasta obtener una sola palabra. */
function palabraSimple(generar: () => string): string {
  let valor = generar();
  while (valor.includes(' ')) valor = generar();
  return valor;
}

/** Genera los 280 colaboradores de forma determinista. */
export function generarColaboradores(): ColaboradorSimulado[] {
  const f = crearFaker(SEMILLA);
  const documentos = new Set<string>();
  const correos = new Set<string>();
  const lista: ColaboradorSimulado[] = [];

  for (const grupo of GRUPOS) {
    for (let i = 0; i < grupo.cantidad; i++) {
      const fijo = grupo.fijos?.[i];
      const cargo =
        fijo?.cargo ?? grupo.resto[(i - (grupo.fijos?.length ?? 0)) % grupo.resto.length];

      // Nombres simples del mismo sexo (faker también trae compuestos como «José María»).
      const sexo = f.person.sexType();
      const nombre = () => palabraSimple(() => f.person.firstName(sexo));
      const primero = nombre();
      let segundo = nombre();
      while (segundo === primero) segundo = nombre();
      const nombres = f.datatype.boolean(0.4) ? `${primero} ${segundo}` : primero;
      // En español, lastName() ya trae los dos apellidos ("Ordóñez Chacón").
      const apellidos = f.person.lastName();

      let documento: string;
      do {
        documento = String(f.number.int({ min: 10_000_000, max: 1_199_999_999 }));
      } while (documentos.has(documento));
      documentos.add(documento);

      let correo: string | null = null;
      if (fijo?.usuarioDemo) {
        correo = CORREOS_DEMO[fijo.usuarioDemo];
      } else if (!SIN_CORREO.test(cargo)) {
        const baseCorreo = sinTildes(`${nombres.split(' ')[0]}.${apellidos.split(' ')[0]}`)
          .toLowerCase()
          .replace(/[^a-z.]/g, '');
        correo = `${baseCorreo}@altovalle.co`;
        for (let n = 2; correos.has(correo); n++) correo = `${baseCorreo}${n}@altovalle.co`;
      }
      if (correo) correos.add(correo);

      lista.push({
        documento,
        nombres,
        apellidos,
        cargo,
        sede: grupo.sede,
        area: grupo.area,
        correo,
        telefono: `3${f.string.numeric(9)}`,
        usuarioDemo: fijo?.usuarioDemo,
      });
    }
  }
  return lista;
}
