import { beforeAll, describe, expect, it } from 'vitest';
import { api, prisma, referencias, sesionDe, unico } from './utilidades.js';

let ref: Awaited<ReturnType<typeof referencias>>;

beforeAll(async () => {
  ref = await referencias();
});

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Sesión cerrada creada directamente en la base, con totales conocidos. */
async function sesionCerrada(
  sede: string,
  fin: string,
  t: { esperados: number; faltantes: number; diferencia: number; horas: number },
) {
  const admin = await prisma.usuario.findUniqueOrThrow({ where: { correo: 'admin@altovalle.co' } });
  return prisma.sesionVerificacion.create({
    data: {
      sedeId: ref.sede(sede).id,
      estado: 'CERRADA',
      inicio: new Date(`${fin}T13:00:00.000Z`),
      fin: new Date(`${fin}T16:00:00.000Z`),
      creadaPorId: admin.id,
      totalEsperados: t.esperados,
      totalEncontrados: t.esperados - t.faltantes - t.diferencia,
      totalConDiferencia: t.diferencia,
      totalFaltantes: t.faltantes,
      indiceDiscrepancia: Math.round(((t.faltantes + t.diferencia) / t.esperados) * 10000) / 100,
      horasTecnico: t.horas,
    },
  });
}

async function activoEn(sede: string) {
  const r = await api()
    .post('/api/activos')
    .set('Cookie', await sesionDe('ADMIN'))
    .send({
      categoriaId: ref.categoria('IMP').id,
      sedeId: ref.sede(sede).id,
      marca: 'HP',
      modelo: 'LaserJet',
      serie: unico('IN'),
    });
  return r.body as { id: string; codigo: string };
}

const indicador = (body: { indicadores: { clave: string }[] }, clave: string) =>
  body.indicadores.find((i) => i.clave === clave) as unknown as {
    actual: number | null;
    variacion: number | null;
    lineaBase: { valor: number; deLaSede: boolean } | null;
    detalle: Record<string, number>;
  };

describe('HU-33 y HU-34 Tablero de indicadores y líneas base', () => {
  it('CP-112 [HU-33] Índice de discrepancia y horas-técnico de la última sesión cerrada, comparados con su línea base', async () => {
    // Itagüí en marzo de 2025: la primera sesión no cuenta, solo la última.
    await sesionCerrada('ITA', '2025-03-05', {
      esperados: 200,
      faltantes: 30,
      diferencia: 10,
      horas: 150,
    });
    await sesionCerrada('ITA', '2025-03-20', {
      esperados: 250,
      faltantes: 15,
      diferencia: 5,
      horas: 90,
    });
    await sesionCerrada('BEL', '2025-03-21', {
      esperados: 50,
      faltantes: 4,
      diferencia: 1,
      horas: 6,
    });
    const cookie = await sesionDe('CONSULTA');

    const ita = await api()
      .get(`/api/indicadores?sedeId=${ref.sede('ITA').id}&desde=2025-03-01&hasta=2025-03-31`)
      .set('Cookie', cookie);
    expect(ita.status).toBe(200);
    const indice = indicador(ita.body, 'INDICE_DISCREPANCIA');
    expect(indice.actual).toBe(8); // (15 + 5) ÷ 250 × 100
    expect(indice.lineaBase).toMatchObject({ valor: 10.7, deLaSede: true });
    expect(indice.variacion).toBe(-25.23); // (8 − 10,7) ÷ 10,7 × 100
    expect(indicador(ita.body, 'HORAS_TECNICO_VERIFICACION')).toMatchObject({
      actual: 90,
      variacion: -30.77,
    });
    expect(ita.body.evolucionDiscrepancia.map((e: { indice: number }) => e.indice)).toEqual([
      20, 8,
    ]);

    // Bello no tiene línea base propia: se compara con la general.
    const bel = await api()
      .get(`/api/indicadores?sedeId=${ref.sede('BEL').id}&desde=2025-03-01&hasta=2025-03-31`)
      .set('Cookie', cookie);
    expect(indicador(bel.body, 'INDICE_DISCREPANCIA')).toMatchObject({
      actual: 10,
      lineaBase: { valor: 10.8, deLaSede: false },
    });

    // Vista general: última sesión de cada sede (Itagüí y Bello) sumadas.
    const general = await api()
      .get('/api/indicadores?desde=2025-03-01&hasta=2025-03-31')
      .set('Cookie', cookie);
    expect(indicador(general.body, 'INDICE_DISCREPANCIA').actual).toBe(8.33); // 25 ÷ 300
    expect(indicador(general.body, 'HORAS_TECNICO_VERIFICACION').actual).toBe(96);
    expect(indicador(general.body, 'TIEMPO_UBICAR_EQUIPO')).toMatchObject({
      actual: null,
      lineaBase: { valor: 35 },
    });

    const invalido = await api()
      .get('/api/indicadores?desde=2025-03-31&hasta=2025-03-01')
      .set('Cookie', cookie);
    expect(invalido.status).toBe(400);
  });

  it('CP-113 [HU-33] Preventivos a tiempo, movimientos con acta firmada y tarjetas del periodo', async () => {
    const a = await activoEn('ENV');
    const b = await activoEn('ENV');
    // Febrero de 2025 en Envigado: 3 preventivos programados; 2 a tiempo (0 y 3 días) y 1 tarde (5 días).
    await prisma.mantenimiento.createMany({
      data: [
        {
          activoId: a.id,
          tipo: 'PREVENTIVO',
          estado: 'EJECUTADO',
          fechaProgramada: d('2025-02-03'),
          fechaEjecucion: d('2025-02-03'),
        },
        {
          activoId: a.id,
          tipo: 'PREVENTIVO',
          estado: 'EJECUTADO',
          fechaProgramada: d('2025-02-10'),
          fechaEjecucion: d('2025-02-13'),
        },
        {
          activoId: b.id,
          tipo: 'PREVENTIVO',
          estado: 'EJECUTADO',
          fechaProgramada: d('2025-02-12'),
          fechaEjecucion: d('2025-02-17'),
        },
        {
          activoId: b.id,
          tipo: 'PREVENTIVO',
          estado: 'CANCELADO',
          fechaProgramada: d('2025-02-14'),
        },
        {
          activoId: b.id,
          tipo: 'CORRECTIVO',
          estado: 'EJECUTADO',
          fechaProgramada: d('2025-02-15'),
          fechaEjecucion: d('2025-02-15'),
        },
      ],
    });
    // Movimientos de febrero: 2 asignaciones y 1 devolución; solo una asignación tiene acta.
    const tecnico = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'tecnico1@altovalle.co' },
    });
    const sedeId = ref.sede('ENV').id;
    const base = { sedeOrigenId: sedeId, sedeDestinoId: sedeId, registradoPorId: tecnico.id };
    const m1 = await prisma.movimiento.create({
      data: {
        ...base,
        tipo: 'ASIGNACION',
        activoId: a.id,
        fecha: new Date('2025-02-04T15:00:00Z'),
      },
    });
    await prisma.movimiento.create({
      data: {
        ...base,
        tipo: 'ASIGNACION',
        activoId: b.id,
        fecha: new Date('2025-02-05T15:00:00Z'),
      },
    });
    await prisma.movimiento.create({
      data: {
        ...base,
        tipo: 'DEVOLUCION',
        activoId: a.id,
        fecha: new Date('2025-02-06T15:00:00Z'),
      },
    });
    await prisma.acta.create({
      data: {
        numero: unico('ACT-PRUEBA-'),
        movimientoId: m1.id,
        estadoEquipo: 'Bueno',
        accesorios: 'Ninguno',
        firmaReceptorRuta: 'firmas/prueba.png',
        nombreFirmante: 'Prueba',
        documentoFirmante: '123',
        pdfRuta: 'actas/prueba.pdf',
      },
    });

    const r = await api()
      .get(`/api/indicadores?sedeId=${sedeId}&desde=2025-02-01&hasta=2025-02-28`)
      .set('Cookie', await sesionDe('COORDINADOR'));
    const mant = indicador(r.body, 'MANTENIMIENTOS_A_TIEMPO');
    expect(mant.actual).toBe(66.67);
    expect(mant.detalle).toMatchObject({ cumplidos: 2, total: 3 });
    expect(mant.lineaBase?.valor).toBe(54.2);
    expect(mant.variacion).toBe(23.01); // (66,67 − 54,2) ÷ 54,2 × 100
    const actas = indicador(r.body, 'ACTAS_FIRMADAS');
    expect(actas.actual).toBe(33.33);
    expect(actas.detalle).toMatchObject({ conActa: 1, total: 3 });
    expect(actas.lineaBase).toBeNull();

    const t = r.body.tarjetas;
    expect(t.totalActivos).toBeGreaterThanOrEqual(2);
    expect(t.activosPorSede).toEqual([{ sede: 'Envigado', cantidad: t.totalActivos }]);
    expect(t.activosPorCategoria.length).toBeGreaterThanOrEqual(1);
    expect(
      t.activosPorEstado.find((e: { estado: string }) => e.estado === 'DISPONIBLE'),
    ).toBeTruthy();
    expect(typeof t.mantenimientosVencidos).toBe('number');
    expect(typeof t.contratosPorVencer).toBe('number');
  });

  it('CP-114 [HU-34] El administrador registra y edita las líneas base; los demás solo las consultan', async () => {
    const admin = await sesionDe('ADMIN');
    const lista = await api()
      .get('/api/lineas-base')
      .set('Cookie', await sesionDe('TECNICO'));
    expect(lista.status).toBe(200);
    expect(lista.body.lineasBase).toHaveLength(6);
    const mant = lista.body.lineasBase.find(
      (l: { indicador: string }) => l.indicador === 'MANTENIMIENTOS_A_TIEMPO',
    );

    const coordinador = await api()
      .put('/api/lineas-base')
      .set('Cookie', await sesionDe('COORDINADOR'))
      .send({ lineas: [] });
    expect(coordinador.status).toBe(403);

    const guardar = await api()
      .put('/api/lineas-base')
      .set('Cookie', admin)
      .send({
        lineas: [
          {
            id: mant.id,
            indicador: mant.indicador,
            sedeId: null,
            valor: 55,
            fuente: mant.fuente,
            fecha: '2025-12-01',
          },
          {
            indicador: 'INDICE_DISCREPANCIA',
            sedeId: ref.sede('RIO').id,
            valor: 12.4,
            fuente: 'Diagnóstico de Rionegro',
            fecha: '2025-12-15',
          },
        ],
      });
    expect(guardar.status).toBe(200);
    expect(guardar.body.lineasBase).toHaveLength(7);
    const rio = guardar.body.lineasBase.find(
      (l: { sede: { codigo: string } | null }) => l.sede?.codigo === 'RIO',
    );
    expect(rio).toMatchObject({ valor: '12.4', unidad: '%' });

    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'LineaBase', entidadId: mant.id, accion: 'ACTUALIZAR' },
    });
    expect(evento?.valoresAnteriores).toMatchObject({ valor: '54.2' });
    expect(evento?.valoresNuevos).toMatchObject({ valor: '55' });

    const duplicada = await api()
      .put('/api/lineas-base')
      .set('Cookie', admin)
      .send({
        lineas: [
          {
            indicador: 'INDICE_DISCREPANCIA',
            sedeId: ref.sede('RIO').id,
            valor: 1,
            fuente: 'Otra',
            fecha: '2025-12-15',
          },
        ],
      });
    expect(duplicada.status).toBe(409);
    const invalida = await api()
      .put('/api/lineas-base')
      .set('Cookie', admin)
      .send({
        lineas: [{ indicador: 'OTRO', sedeId: null, valor: -1, fuente: '', fecha: 'ayer' }],
      });
    expect(invalida.status).toBe(400);

    // Se deja como estaba.
    await api()
      .put('/api/lineas-base')
      .set('Cookie', admin)
      .send({
        lineas: [
          {
            id: mant.id,
            indicador: mant.indicador,
            sedeId: null,
            valor: 54.2,
            fuente: mant.fuente,
            fecha: mant.fecha.slice(0, 10),
          },
        ],
      });
    await prisma.lineaBase.delete({ where: { id: rio.id } });
  });
});
