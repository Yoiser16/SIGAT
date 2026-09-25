/**
 * HU-17: cálculo de la conciliación de una sesión de verificación (§5.7).
 *
 *   esperados            = activos de la sede (no retirados ni en tránsito), congelados al abrir
 *   faltantes            = esperados sin lectura
 *   índice discrepancia  = (faltantes + encontrados con diferencia) ÷ esperados × 100
 *   sobrantes            = OTRA_SEDE + NO_REGISTRADO (se informan aparte, no entran al índice)
 *   horas-técnico        = (fin − inicio, en horas) × número de participantes
 *
 * Es una función pura (no consulta la base) para poder probarla con números exactos.
 */
import type { ResultadoLectura } from '../../generated/prisma/client.js';

export interface EntradaConciliacion {
  esperados: string[]; // ids de los activos esperados
  lecturas: { activoId: string | null; resultado: ResultadoLectura }[];
  inicio: Date;
  fin: Date;
  participantes: number;
}

export interface Totales {
  totalEsperados: number;
  totalEncontrados: number;
  totalConDiferencia: number;
  totalFaltantes: number;
  totalOtraSede: number;
  totalNoRegistrados: number;
  indiceDiscrepancia: number;
  horasTecnico: number;
  faltantesIds: string[];
}

const redondear2 = (n: number) => Math.round(n * 100) / 100;

export function calcularConciliacion(e: EntradaConciliacion): Totales {
  const esperados = new Set(e.esperados);
  const leidos = new Set<string>();
  let encontrados = 0;
  let conDiferencia = 0;
  let otraSede = 0;
  let noRegistrados = 0;

  for (const l of e.lecturas) {
    if (l.resultado === 'OTRA_SEDE') otraSede += 1;
    else if (l.resultado === 'NO_REGISTRADO') noRegistrados += 1;
    // Solo cuentan para el índice los activos que estaban en la lista esperada.
    else if (l.activoId && esperados.has(l.activoId) && !leidos.has(l.activoId)) {
      leidos.add(l.activoId);
      if (l.resultado === 'ENCONTRADO') encontrados += 1;
      else conDiferencia += 1;
    }
  }

  const faltantesIds = e.esperados.filter((id) => !leidos.has(id));
  const total = esperados.size;
  const horas = Math.max(0, e.fin.getTime() - e.inicio.getTime()) / 3_600_000;

  return {
    totalEsperados: total,
    totalEncontrados: encontrados,
    totalConDiferencia: conDiferencia,
    totalFaltantes: faltantesIds.length,
    totalOtraSede: otraSede,
    totalNoRegistrados: noRegistrados,
    indiceDiscrepancia: total
      ? redondear2(((faltantesIds.length + conDiferencia) / total) * 100)
      : 0,
    horasTecnico: redondear2(horas * Math.max(1, e.participantes)),
    faltantesIds,
  };
}
