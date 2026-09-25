import type { Faker } from '@faker-js/faker';
import { ARRENDADOS, AREAS, DISTRIBUCION, type CodigoSede, type Prefijo } from './catalogos.js';
import { CARGO_ASESOR, crearFaker, SEMILLA, type ColaboradorSimulado } from './colaboradores.js';

/**
 * Inventario simulado de 436 activos, con los datos "correctos". A partir de él:
 * - scripts/generar-legacy.ts escribe la hoja de cálculo heredada con errores y duplicados.
 * - scripts/seed-demo.ts carga los activos directamente para demostraciones.
 */

interface ModeloCatalogo {
  marca: string;
  modelo: string;
  valor: number;
  tipoLegacy: string[];
  especificaciones: (f: Faker) => Record<string, string>;
  serie: (f: Faker) => string;
}

const alfanum = (f: Faker, n: number) => f.string.alphanumeric({ length: n, casing: 'upper' });
const mac = (f: Faker) => f.internet.mac().toUpperCase();
const imei = (f: Faker) => `35${f.string.numeric(13)}`;
const ipLocal = (f: Faker, red: number) => `192.168.${red}.${f.number.int({ min: 10, max: 250 })}`;

const pc = (procesador: string) => (f: Faker) => ({
  procesador,
  ram: f.helpers.arrayElement(['8 GB', '8 GB', '16 GB']),
  almacenamiento: f.helpers.arrayElement(['SSD 256 GB', 'SSD 512 GB', 'HDD 1 TB']),
  sistemaOperativo: f.helpers.arrayElement(['Windows 10 Pro', 'Windows 11 Pro', 'Windows 11 Pro']),
});

const MODELOS: Record<Prefijo, ModeloCatalogo[]> = {
  ESC: [
    {
      marca: 'HP',
      modelo: 'ProDesk 400 G7',
      valor: 3_250_000,
      tipoLegacy: ['Computador de escritorio', 'PC escritorio', 'CPU'],
      especificaciones: pc('Intel Core i5-10500'),
      serie: (f) => `MXL${f.string.numeric(3)}${alfanum(f, 4)}`,
    },
    {
      marca: 'Dell',
      modelo: 'OptiPlex 3090',
      valor: 3_400_000,
      tipoLegacy: ['Computador de escritorio', 'Desktop', 'PC'],
      especificaciones: pc('Intel Core i5-10505'),
      serie: (f) => alfanum(f, 7),
    },
    {
      marca: 'Lenovo',
      modelo: 'ThinkCentre M70s',
      valor: 3_100_000,
      tipoLegacy: ['Computador de escritorio', 'CPU', 'Equipo de escritorio'],
      especificaciones: pc('Intel Core i5-10400'),
      serie: (f) => `MJ${alfanum(f, 6)}`,
    },
  ],
  POR: [
    {
      marca: 'HP',
      modelo: 'ProBook 440 G8',
      valor: 3_950_000,
      tipoLegacy: ['Portátil', 'Portatil', 'Laptop'],
      especificaciones: pc('Intel Core i5-1135G7'),
      serie: (f) => `5CD${f.string.numeric(3)}${alfanum(f, 4)}`,
    },
    {
      marca: 'Lenovo',
      modelo: 'ThinkPad E14 Gen 2',
      valor: 4_200_000,
      tipoLegacy: ['Portátil', 'PORTATIL', 'Laptop'],
      especificaciones: pc('AMD Ryzen 5 4500U'),
      serie: (f) => `PF${alfanum(f, 6)}`,
    },
    {
      marca: 'Dell',
      modelo: 'Latitude 3420',
      valor: 4_050_000,
      tipoLegacy: ['Portátil', 'Portatil'],
      especificaciones: pc('Intel Core i5-1135G7'),
      serie: (f) => alfanum(f, 7),
    },
  ],
  TAB: [
    {
      marca: 'Samsung',
      modelo: 'Galaxy Tab A8',
      valor: 1_150_000,
      tipoLegacy: ['Tablet', 'Tableta', 'Tablet preventa'],
      especificaciones: (f) => ({
        sistemaOperativo: 'Android 13',
        almacenamiento: '64 GB',
        ram: '4 GB',
        imei: imei(f),
      }),
      serie: (f) => `R9${alfanum(f, 9)}`,
    },
    {
      marca: 'Samsung',
      modelo: 'Galaxy Tab A9+',
      valor: 1_290_000,
      tipoLegacy: ['Tablet', 'Tableta'],
      especificaciones: (f) => ({
        sistemaOperativo: 'Android 14',
        almacenamiento: '64 GB',
        ram: '4 GB',
        imei: imei(f),
      }),
      serie: (f) => `R8${alfanum(f, 9)}`,
    },
    {
      marca: 'Lenovo',
      modelo: 'Tab M10 (3.ª gen.)',
      valor: 950_000,
      tipoLegacy: ['Tablet', 'Tableta preventa'],
      especificaciones: (f) => ({
        sistemaOperativo: 'Android 12',
        almacenamiento: '64 GB',
        ram: '4 GB',
        imei: imei(f),
      }),
      serie: (f) => `HA${alfanum(f, 6)}`,
    },
  ],
  TER: [
    {
      marca: 'Zebra',
      modelo: 'TC21',
      valor: 3_800_000,
      tipoLegacy: ['Terminal', 'Handheld', 'Terminal de captura'],
      especificaciones: (f) => ({ sistemaOperativo: 'Android 11', mac: mac(f) }),
      serie: (f) => f.string.numeric(14),
    },
    {
      marca: 'Honeywell',
      modelo: 'EDA52',
      valor: 3_450_000,
      tipoLegacy: ['Terminal', 'PDA', 'Handheld'],
      especificaciones: (f) => ({ sistemaOperativo: 'Android 11', mac: mac(f) }),
      serie: (f) => `${f.string.numeric(5)}B${f.string.numeric(5)}`,
    },
    {
      marca: 'Zebra',
      modelo: 'MC3300',
      valor: 5_200_000,
      tipoLegacy: ['Terminal de captura', 'Handheld'],
      especificaciones: (f) => ({ sistemaOperativo: 'Android 10', mac: mac(f) }),
      serie: (f) => f.string.numeric(14),
    },
  ],
  IMP: [
    {
      marca: 'Epson',
      modelo: 'EcoTank L6270',
      valor: 1_390_000,
      tipoLegacy: ['Impresora', 'IMPRESORA', 'Multifuncional'],
      especificaciones: (f) => ({ ip: ipLocal(f, 10), mac: mac(f) }),
      serie: (f) => `X${alfanum(f, 9)}`,
    },
    {
      marca: 'HP',
      modelo: 'LaserJet Pro M404dn',
      valor: 1_620_000,
      tipoLegacy: ['Impresora', 'Impresora laser'],
      especificaciones: (f) => ({ ip: ipLocal(f, 10), mac: mac(f) }),
      serie: (f) => `PHB${alfanum(f, 7)}`,
    },
    {
      marca: 'Zebra',
      modelo: 'ZD421',
      valor: 2_150_000,
      tipoLegacy: ['Impresora etiquetas', 'Impresora de etiquetas'],
      especificaciones: (f) => ({ mac: mac(f) }),
      serie: (f) => `D${f.string.numeric(3)}${alfanum(f, 8)}`,
    },
    {
      marca: 'Kyocera',
      modelo: 'ECOSYS M2040dn',
      valor: 1_880_000,
      tipoLegacy: ['Impresora', 'Multifuncional'],
      especificaciones: (f) => ({ ip: ipLocal(f, 10), mac: mac(f) }),
      serie: (f) => `VCF${alfanum(f, 7)}`,
    },
  ],
  RED: [
    {
      marca: 'Cisco',
      modelo: 'CBS250-24T-4G',
      valor: 2_050_000,
      tipoLegacy: ['Switch', 'SWITCH'],
      especificaciones: (f) => ({ ip: ipLocal(f, 1), mac: mac(f) }),
      serie: (f) => `FOC${alfanum(f, 8)}`,
    },
    {
      marca: 'Ubiquiti',
      modelo: 'UniFi U6 Lite',
      valor: 620_000,
      tipoLegacy: ['Access point', 'AP wifi', 'Antena wifi'],
      especificaciones: (f) => ({ ip: ipLocal(f, 1), mac: mac(f) }),
      serie: (f) => f.string.hexadecimal({ length: 12, casing: 'upper', prefix: '' }),
    },
    {
      marca: 'MikroTik',
      modelo: 'RB4011iGS+',
      valor: 1_150_000,
      tipoLegacy: ['Router', 'ROUTER'],
      especificaciones: (f) => ({ ip: ipLocal(f, 1), mac: mac(f) }),
      serie: (f) => alfanum(f, 12),
    },
    {
      marca: 'Fortinet',
      modelo: 'FortiGate 40F',
      valor: 3_550_000,
      tipoLegacy: ['Firewall', 'Fortigate'],
      especificaciones: (f) => ({ ip: ipLocal(f, 1), mac: mac(f) }),
      serie: (f) => `FGT40F${alfanum(f, 8)}`,
    },
  ],
  SRV: [
    {
      marca: 'Dell',
      modelo: 'PowerEdge T340',
      valor: 18_500_000,
      tipoLegacy: ['Servidor', 'SERVIDOR'],
      especificaciones: (f) => ({
        procesador: 'Intel Xeon E-2234',
        ram: '32 GB',
        almacenamiento: '2 × SSD 960 GB (RAID 1)',
        sistemaOperativo: 'Windows Server 2019',
        ip: ipLocal(f, 1),
      }),
      serie: (f) => alfanum(f, 7),
    },
    {
      marca: 'HP',
      modelo: 'ProLiant ML110 Gen10',
      valor: 16_900_000,
      tipoLegacy: ['Servidor'],
      especificaciones: (f) => ({
        procesador: 'Intel Xeon Silver 4208',
        ram: '32 GB',
        almacenamiento: '2 × HDD 2 TB (RAID 1)',
        sistemaOperativo: 'Windows Server 2022',
        ip: ipLocal(f, 1),
      }),
      serie: (f) => `CZJ${alfanum(f, 7)}`,
    },
  ],
  RES: [
    {
      marca: 'APC',
      modelo: 'Back-UPS Pro 1500',
      valor: 1_250_000,
      tipoLegacy: ['UPS', 'Ups'],
      especificaciones: () => ({ otros: '1500 VA / 900 W' }),
      serie: (f) => `3B${f.string.numeric(10)}`,
    },
    {
      marca: 'CDP',
      modelo: 'UPO11-3 AX',
      valor: 3_850_000,
      tipoLegacy: ['UPS', 'UPS online'],
      especificaciones: () => ({ otros: '3 kVA online' }),
      serie: (f) => `CDP${f.string.numeric(8)}`,
    },
    {
      marca: 'Epson',
      modelo: 'PowerLite X49',
      valor: 2_590_000,
      tipoLegacy: ['Proyector', 'Video beam', 'VideoBeam'],
      especificaciones: () => ({ otros: '3600 lúmenes, XGA' }),
      serie: (f) => `X4${alfanum(f, 8)}`,
    },
  ],
};

export type TipoSerieIncompleta = 'VACIA' | 'NA' | 'SIN_SERIE' | 'CORTA';

export interface ActivoSimulado {
  indice: number;
  prefijo: Prefijo;
  marca: string;
  modelo: string;
  tipoLegacy: string;
  serie: string;
  sede: CodigoSede;
  area: string;
  responsableDocumento: string | null;
  /** Responsable escrito en la hoja heredada que ya no trabaja en la empresa. */
  responsableExterno: string | null;
  fechaCompra: Date | null;
  valor: number | null;
  fechaFinGarantia: Date | null;
  arrendado: boolean;
  contrato: string | null;
  especificaciones: Record<string, string>;
  observaciones: string | null;
  serieIncompleta: TipoSerieIncompleta | null;
  /** Se escribirá dos veces en la hoja heredada (con pequeñas diferencias). */
  duplicado: boolean;
}

/** Cantidades exigidas por §11.2. */
export const TOTAL_ACTIVOS = 436;
export const TOTAL_DUPLICADOS = 9;
export const TOTAL_SERIE_INCOMPLETA = 23;
const TOTAL_EXTERNOS = 6;

const OBSERVACIONES = [
  'Pantalla con rayones leves',
  'Batería con poca duración',
  'Teclado con teclas desgastadas',
  'Cargador genérico',
  'Sin funda',
  'Reparado en 2024',
  'Pendiente cambio de disco',
];

function areaPara(prefijo: Prefijo, sede: CodigoSede, f: Faker): string {
  const areas = AREAS[sede];
  if (sede === 'ITA') {
    if (prefijo === 'SRV' || prefijo === 'RED') return 'TI';
    if (prefijo === 'TER') return 'Bodega';
    if (prefijo === 'RES') return f.helpers.arrayElement(['TI', 'TI', 'Gerencia', 'Comercial']);
    return f.helpers.arrayElement(areas);
  }
  if (sede === 'RIO')
    return prefijo === 'TER'
      ? f.helpers.arrayElement(['Bodega', 'Bodega', 'Despachos'])
      : f.helpers.arrayElement(areas);
  return areas[0];
}

const OFICINA =
  /^(Gerente|Director|Asistente|Auditor|Contador|Auxiliar contable|Analista|Tesorero|Auxiliar de facturación|Jefe|Coordinador|Supervisor|Auxiliar comercial|Comprador|Auxiliar de compras|Auxiliar de talento|Auxiliar de inventarios|Auxiliar administrativo|Administrador de sala|Técnico)/;
const OPERATIVO =
  /^(Auxiliar de bodega|Operario|Montacarguista|Auxiliar de despachos|Conductor|Auxiliar de ruta|Vendedor de sala|Cajero)/;

/** Genera el inventario de forma determinista a partir de los colaboradores. */
export function generarInventario(colaboradores: ColaboradorSimulado[]): ActivoSimulado[] {
  const f = crearFaker(SEMILLA + 1);
  const series = new Set<string>();
  const activos: ActivoSimulado[] = [];

  // Grupos de colaboradores candidatos a responsables, por sede.
  const porSede = (sede: CodigoSede, filtro: (c: ColaboradorSimulado) => boolean) =>
    f.helpers.shuffle(colaboradores.filter((c) => c.sede === sede && filtro(c)));
  const pools = new Map<string, ColaboradorSimulado[]>();
  const pool = (clave: string, crear: () => ColaboradorSimulado[]) => {
    if (!pools.has(clave)) pools.set(clave, crear());
    return pools.get(clave)!;
  };

  const exEmpleados = Array.from(
    { length: TOTAL_EXTERNOS },
    () => `${f.person.firstName()} ${f.person.lastName()}`,
  );

  const sedes: CodigoSede[] = ['ITA', 'RIO', 'BEL', 'ENV'];
  for (const prefijo of Object.keys(DISTRIBUCION) as Prefijo[]) {
    for (const sede of sedes) {
      for (let i = 0; i < DISTRIBUCION[prefijo][sede]; i++) {
        const modelo = f.helpers.arrayElement(MODELOS[prefijo]);
        let serie: string;
        do serie = modelo.serie(f);
        while (series.has(serie));
        series.add(serie);

        // Responsable según el tipo de equipo.
        let responsable: ColaboradorSimulado | undefined;
        if (prefijo === 'TAB') {
          responsable = pool(`TAB-${sede}`, () =>
            porSede(sede, (c) => c.cargo === CARGO_ASESOR),
          ).shift();
        } else if (prefijo === 'TER') {
          responsable = pool(`TER-${sede}`, () =>
            porSede(sede, (c) => OPERATIVO.test(c.cargo)),
          ).shift();
        } else if (prefijo === 'POR') {
          responsable = pool(`POR-${sede}`, () =>
            porSede(sede, (c) => OFICINA.test(c.cargo)),
          ).shift();
        } else if (prefijo === 'ESC' && f.datatype.boolean(0.75)) {
          responsable = pool(`ESC-${sede}`, () =>
            porSede(sede, (c) => OFICINA.test(c.cargo)),
          ).shift();
        }

        const fechaCompra = f.date.between({ from: '2018-01-15', to: '2025-10-31' });
        fechaCompra.setUTCHours(0, 0, 0, 0);
        const garantia = new Date(fechaCompra);
        garantia.setUTCFullYear(garantia.getUTCFullYear() + f.helpers.arrayElement([1, 1, 2, 3]));

        activos.push({
          indice: activos.length,
          prefijo,
          marca: modelo.marca,
          modelo: modelo.modelo,
          tipoLegacy: f.helpers.arrayElement(modelo.tipoLegacy),
          serie,
          sede,
          area: responsable?.area ?? areaPara(prefijo, sede, f),
          responsableDocumento: responsable?.documento ?? null,
          responsableExterno: null,
          fechaCompra,
          valor: Math.round((modelo.valor * f.number.float({ min: 0.9, max: 1.1 })) / 1000) * 1000,
          fechaFinGarantia: garantia,
          arrendado: false,
          contrato: null,
          especificaciones: modelo.especificaciones(f),
          observaciones: f.datatype.boolean(0.12) ? f.helpers.arrayElement(OBSERVACIONES) : null,
          serieIncompleta: null,
          duplicado: false,
        });
      }
    }
  }

  // 52 arrendados: las primeras tabletas y portátiles de cada categoría (repartidos al azar).
  for (const [prefijo, datos] of Object.entries(ARRENDADOS)) {
    const candidatos = f.helpers.shuffle(activos.filter((a) => a.prefijo === prefijo));
    for (const a of candidatos.slice(0, datos.cantidad)) {
      a.arrendado = true;
      a.contrato = datos.contrato;
      a.fechaCompra = null;
      a.valor = null;
      a.fechaFinGarantia = null;
    }
  }

  const mezclados = f.helpers.shuffle(activos.map((a) => a.indice));

  // 23 con serie incompleta, 9 duplicados y 6 con responsable que ya no está en la empresa.
  const incompletos = mezclados.slice(0, TOTAL_SERIE_INCOMPLETA);
  const tipos: TipoSerieIncompleta[] = [
    ...Array<TipoSerieIncompleta>(8).fill('VACIA'),
    ...Array<TipoSerieIncompleta>(4).fill('NA'),
    ...Array<TipoSerieIncompleta>(3).fill('SIN_SERIE'),
    ...Array<TipoSerieIncompleta>(8).fill('CORTA'),
  ];
  incompletos.forEach((indice, i) => (activos[indice].serieIncompleta = tipos[i]));

  mezclados
    .slice(TOTAL_SERIE_INCOMPLETA, TOTAL_SERIE_INCOMPLETA + TOTAL_DUPLICADOS)
    .forEach((indice) => (activos[indice].duplicado = true));

  const conResponsableOficina = mezclados
    .slice(TOTAL_SERIE_INCOMPLETA + TOTAL_DUPLICADOS)
    .filter((i) => ['ESC', 'POR'].includes(activos[i].prefijo) && activos[i].responsableDocumento)
    .slice(0, TOTAL_EXTERNOS);
  conResponsableOficina.forEach((indice, i) => {
    activos[indice].responsableDocumento = null;
    activos[indice].responsableExterno = exEmpleados[i];
  });

  return activos;
}
