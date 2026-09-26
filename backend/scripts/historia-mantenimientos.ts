/**
 * Historia de mantenimientos para la demostración (seed:demo, §11.1). Es determinista:
 * - Al 40 % de los activos le crea un preventivo ya ejecutado en los últimos meses;
 *   aproximadamente la mitad fuera de la tolerancia, como en el diagnóstico (54,2 %).
 * - Al 5 % le deja el preventivo programado vencido, para ver las alertas.
 * - Unos pocos correctivos ejecutados.
 * Los preventivos programados se crean después con programarPreventivosFaltantes().
 */
import type { Db } from '../src/shared/prisma.js';
import { hoyBogota, sumarDias } from '../src/modules/mantenimientos/mantenimientos.servicio.js';

/** Generador pseudoaleatorio con semilla fija (mulberry32). */
function azar(semilla: number) {
  let t = semilla;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const ACTIVIDADES = [
  'Limpieza interna y externa, revisión de ventiladores y actualización del sistema.',
  'Limpieza de contactos, prueba de batería y actualización de aplicaciones.',
  'Limpieza de cabezales y rodillos, calibración y prueba de impresión.',
  'Revisión de conectores, cambio de pasta térmica y pruebas de diagnóstico.',
];
const FALLAS = [
  ['Pantalla con líneas verticales', 'Cambio de flex de video.', 180000],
  ['No carga la batería', 'Cambio del puerto de carga.', 95000],
  ['Teclado con teclas sin respuesta', 'Cambio de teclado.', 140000],
] as const;

export async function crearHistoriaMantenimientos(
  tx: Db,
  activos: { id: string; categoriaId: string }[],
  frecuencias: Map<string, number | null>,
) {
  const r = azar(2026);
  const hoy = hoyBogota();
  const tecnicos = await tx.usuario.findMany({ where: { rol: 'TECNICO' }, select: { id: true } });
  const datos = [];
  const vencidos = [];
  for (const a of activos) {
    const frecuencia = frecuencias.get(a.categoriaId);
    if (!frecuencia) continue;
    const x = r();
    if (x < 0.4) {
      const programada = sumarDias(hoy, -Math.floor(10 + r() * 80));
      const atraso = r() < 0.55 ? Math.floor(r() * 4) : 4 + Math.floor(r() * 10);
      const ejecucion = sumarDias(programada, atraso);
      datos.push({
        activoId: a.id,
        tipo: 'PREVENTIVO' as const,
        estado: 'EJECUTADO' as const,
        fechaProgramada: programada,
        fechaEjecucion: ejecucion > hoy ? hoy : ejecucion,
        tecnicoId: tecnicos[Math.floor(r() * tecnicos.length)]?.id ?? null,
        diagnostico: 'Equipo en buen estado general.',
        actividades: ACTIVIDADES[Math.floor(r() * ACTIVIDADES.length)],
        costo: 0,
        generadoAutomaticamente: true,
      });
    } else if (x < 0.45) {
      vencidos.push({
        activoId: a.id,
        tipo: 'PREVENTIVO' as const,
        fechaProgramada: sumarDias(hoy, -Math.floor(1 + r() * 20)),
        generadoAutomaticamente: true,
      });
    } else if (x < 0.48) {
      const [falla, arreglo, costo] = FALLAS[Math.floor(r() * FALLAS.length)];
      const fechaCorrectivo = sumarDias(hoy, -Math.floor(5 + r() * 60));
      datos.push({
        activoId: a.id,
        tipo: 'CORRECTIVO' as const,
        estado: 'EJECUTADO' as const,
        fechaProgramada: fechaCorrectivo,
        fechaEjecucion: sumarDias(fechaCorrectivo, 2),
        tecnicoId: tecnicos[Math.floor(r() * tecnicos.length)]?.id ?? null,
        diagnostico: falla,
        actividades: arreglo,
        costo,
      });
    }
  }
  await tx.mantenimiento.createMany({ data: [...datos, ...vencidos] });
  return { ejecutados: datos.length, vencidos: vencidos.length };
}
