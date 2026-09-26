/**
 * npm run seed:demo
 *
 * SOLO PARA DEMOSTRACIONES. Carga directamente los 436 activos del inventario
 * simulado (los mismos del archivo heredado, ya limpios), sin pasar por el
 * asistente de importación. En la operación real los activos entran por la
 * importación (HU-08).
 *
 * Requiere la semilla base (npm run db:setup) y una base sin activos.
 * La historia de movimientos y mantenimientos se agrega en los sprints 3 y 4.
 */
import { randomUUID } from 'node:crypto';
import { generarColaboradores } from '../prisma/datos/colaboradores.js';
import { generarInventario } from '../prisma/datos/inventario.js';
import { registrarEvento } from '../src/modules/auditoria/auditoria.servicio.js';
import { formatearCodigo } from '../src/modules/activos/activos.servicio.js';
import { programarPreventivosFaltantes } from '../src/modules/mantenimientos/mantenimientos.servicio.js';
import { crearHistoriaMantenimientos } from './historia-mantenimientos.js';
import { prisma } from '../src/shared/prisma.js';

try {
  if (await prisma.activo.count()) {
    console.error(
      '✖ La base ya tiene activos. seed:demo solo se ejecuta sobre una base sin activos.',
    );
    process.exit(1);
  }
  const [sedes, areas, categorias, colaboradores, contratos] = await Promise.all([
    prisma.sede.findMany(),
    prisma.area.findMany({ include: { sede: true } }),
    prisma.categoria.findMany(),
    prisma.colaborador.findMany({ select: { id: true, documento: true } }),
    prisma.contratoArrendamiento.findMany(),
  ]);
  if (!sedes.length) throw new Error('Ejecute primero npm run db:setup.');

  const idColaborador = new Map(colaboradores.map((c) => [c.documento, c.id]));
  const inventario = generarInventario(generarColaboradores());
  const consecutivos = new Map<string, number>();

  const activos = inventario.map((a) => {
    const categoria = categorias.find((c) => c.prefijo === a.prefijo)!;
    const n = (consecutivos.get(categoria.id) ?? 0) + 1;
    consecutivos.set(categoria.id, n);
    const responsableId = a.responsableDocumento
      ? (idColaborador.get(a.responsableDocumento) ?? null)
      : null;
    return {
      id: randomUUID(),
      codigo: formatearCodigo(a.prefijo, n),
      categoriaId: categoria.id,
      marca: a.marca,
      modelo: a.modelo,
      serie: a.serieIncompleta ? null : a.serie,
      especificaciones: a.especificaciones,
      valorCompra: a.valor,
      fechaCompra: a.fechaCompra,
      fechaFinGarantia: a.fechaFinGarantia,
      propiedad: a.arrendado ? ('ARRENDADO' as const) : ('PROPIO' as const),
      contratoId: a.contrato ? (contratos.find((c) => c.numero === a.contrato)?.id ?? null) : null,
      estado: responsableId ? ('ASIGNADO' as const) : ('DISPONIBLE' as const),
      sedeId: sedes.find((s) => s.codigo === a.sede)!.id,
      areaId: areas.find((x) => x.sede.codigo === a.sede && x.nombre === a.area)?.id ?? null,
      responsableId,
      requiereRevision: !!a.serieIncompleta,
      observaciones:
        [a.observaciones, a.serieIncompleta ? 'Serie incompleta en el inventario heredado.' : null]
          .filter(Boolean)
          .join(' ') || null,
    };
  });

  let historia = { ejecutados: 0, vencidos: 0 };
  await prisma.$transaction(
    async (tx) => {
      await tx.activo.createMany({ data: activos });
      historia = await crearHistoriaMantenimientos(
        tx,
        activos,
        new Map(categorias.map((c) => [c.id, c.frecuenciaMantenimientoDias])),
      );
      await programarPreventivosFaltantes(tx);
      for (const [categoriaId, ultimo] of consecutivos) {
        await tx.categoria.update({
          where: { id: categoriaId },
          data: { ultimoConsecutivo: ultimo },
        });
      }
      await registrarEvento(tx, {
        accion: 'CREAR',
        entidad: 'SemillaDemo',
        nuevos: {
          activos: activos.length,
          nota: 'Carga directa para demostración (npm run seed:demo)',
        },
      });
    },
    { timeout: 120_000 },
  ); // 436 activos con su historia: más de los 5 s por defecto en un equipo lento

  console.log(`✔ ${activos.length} activos de demostración cargados.`);
  console.log(
    `  Mantenimientos: ${historia.ejecutados} ejecutados de historia y ${historia.vencidos} preventivos vencidos (para ver las alertas).`,
  );
  console.log(
    `  Asignados: ${activos.filter((a) => a.responsableId).length} · Arrendados: ${activos.filter((a) => a.propiedad === 'ARRENDADO').length} · Para revisión: ${activos.filter((a) => a.requiereRevision).length}`,
  );
} finally {
  await prisma.$disconnect();
}
