import { beforeAll, describe, expect, it } from 'vitest';
import { calcularConciliacion } from '../src/modules/verificacion/conciliacion.js';
import { api, prisma, referencias, sesionDe } from './utilidades.js';

describe('HU-17 Cálculo de la conciliación (función pura)', () => {
  it('CP-73 [HU-17] índice de discrepancia y horas-técnico con los datos del diagnóstico', () => {
    // 262 esperados (Itagüí); 236 encontrados, 6 con diferencia, 20 faltantes; 3 participantes, 3,5 h.
    const esperados = Array.from({ length: 262 }, (_, i) => `a${i}`);
    const lecturas = [
      ...esperados
        .slice(0, 236)
        .map((activoId) => ({ activoId, resultado: 'ENCONTRADO' as const })),
      ...esperados
        .slice(236, 242)
        .map((activoId) => ({ activoId, resultado: 'ENCONTRADO_CON_DIFERENCIA' as const })),
      { activoId: 'otro', resultado: 'OTRA_SEDE' as const },
      { activoId: null, resultado: 'NO_REGISTRADO' as const },
      { activoId: null, resultado: 'NO_REGISTRADO' as const },
    ];
    const r = calcularConciliacion({
      esperados,
      lecturas,
      inicio: new Date('2026-09-01T08:00:00-05:00'),
      fin: new Date('2026-09-01T11:30:00-05:00'),
      participantes: 3,
    });
    expect(r).toMatchObject({
      totalEsperados: 262,
      totalEncontrados: 236,
      totalConDiferencia: 6,
      totalFaltantes: 20,
      totalOtraSede: 1,
      totalNoRegistrados: 2,
      indiceDiscrepancia: 9.92, // (20 + 6) ÷ 262 × 100
      horasTecnico: 10.5, // 3,5 h × 3
    });
    expect(r.faltantesIds).toHaveLength(20);
  });

  it('CP-74 [HU-17] casos límite: sin esperados, lecturas repetidas y activos fuera de la lista', () => {
    const vacio = calcularConciliacion({
      esperados: [],
      lecturas: [],
      inicio: new Date(0),
      fin: new Date(0),
      participantes: 1,
    });
    expect(vacio.indiceDiscrepancia).toBe(0);
    const r = calcularConciliacion({
      esperados: ['a', 'b'],
      lecturas: [
        { activoId: 'a', resultado: 'ENCONTRADO' },
        { activoId: 'a', resultado: 'ENCONTRADO' },
        { activoId: 'z', resultado: 'ENCONTRADO' }, // no estaba en la lista: no cuenta
      ],
      inicio: new Date(0),
      fin: new Date(45 * 60_000),
      participantes: 2,
    });
    expect(r).toMatchObject({
      totalEncontrados: 1,
      totalFaltantes: 1,
      indiceDiscrepancia: 50,
      horasTecnico: 1.5,
    });
  });
});

describe('HU-16 / HU-17 Sesiones de verificación por sede', () => {
  let sedeId: string;
  let codigos: string[] = [];
  let enTransito: string;
  let deOtraSede: string;
  let sesionId: string;

  beforeAll(async () => {
    // Una sede propia para controlar exactamente la lista de esperados.
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let codigo = '';
    do codigo = Array.from({ length: 3 }, () => abc[Math.floor(Math.random() * 26)]).join('');
    while (await prisma.sede.findUnique({ where: { codigo } }));
    const admin = await sesionDe('ADMIN');
    sedeId = (
      await api()
        .post('/api/sedes')
        .set('Cookie', admin)
        .send({
          codigo,
          nombre: `Sede verificación ${codigo}`,
          direccion: 'Calle 1',
          ciudad: 'Medellín',
        })
    ).body.id;

    const { categoria, sede } = await referencias();
    const crear = async (sId: string) =>
      (
        await api()
          .post('/api/activos')
          .set('Cookie', admin)
          .send({ categoriaId: categoria('ESC').id, sedeId: sId, marca: 'HP', modelo: 'ProDesk' })
      ).body;
    for (let i = 0; i < 10; i++) codigos.push((await crear(sedeId)).codigo);
    // Uno en tránsito y uno dado de baja: no deben estar en la lista esperada.
    await prisma.activo.update({ where: { codigo: codigos[8] }, data: { estado: 'EN_TRANSITO' } });
    await prisma.activo.update({ where: { codigo: codigos[9] }, data: { estado: 'DADO_DE_BAJA' } });
    enTransito = codigos[8];
    codigos = codigos.slice(0, 8);
    deOtraSede = (await crear(sede('ITA').id)).codigo;
  });

  it('CP-75 [HU-16] un técnico abre la sesión con participantes y la lista esperada se congela', async () => {
    const tecnico2 = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'tecnico2@altovalle.co' },
    });
    const r = await api()
      .post('/api/verificaciones')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ sedeId, participantesIds: [tecnico2.id] });
    expect(r.status).toBe(201);
    sesionId = r.body.id;
    expect(r.body.estado).toBe('ABIERTA');
    expect(r.body.participantes).toHaveLength(2); // quien abre + el invitado
    expect(r.body.resumen).toMatchObject({ totalEsperados: 8, totalFaltantes: 8 });
    expect(r.body.conciliacion.faltantes.map((a: { codigo: string }) => a.codigo).sort()).toEqual(
      [...codigos].sort(),
    );

    // Un activo creado después de abrir no entra a la lista.
    const { categoria } = await referencias();
    await api()
      .post('/api/activos')
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ categoriaId: categoria('ESC').id, sedeId, marca: 'HP', modelo: 'Nuevo' });
    const despues = await api()
      .get(`/api/verificaciones/${sesionId}`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(despues.body.resumen.totalEsperados).toBe(8);
  });

  it('CP-76 [HU-16] solo puede haber una sesión abierta por sede y CONSULTA no puede abrirla', async () => {
    expect(
      (
        await api()
          .post('/api/verificaciones')
          .set('Cookie', await sesionDe('COORDINADOR'))
          .send({ sedeId })
      ).status,
    ).toBe(409);
    expect(
      (
        await api()
          .post('/api/verificaciones')
          .set('Cookie', await sesionDe('CONSULTA'))
          .send({ sedeId })
      ).status,
    ).toBe(403);
    const consulta = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'contabilidad@altovalle.co' },
    });
    const { sede } = await referencias();
    const r = await api()
      .post('/api/verificaciones')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ sedeId: sede('BEL').id, participantesIds: [consulta.id] });
    expect(r.status).toBe(400);
    expect(r.body.error.mensaje).toMatch(/no ejecuta verificaciones/);
  });

  it('CP-77 [HU-16] clasifica cada lectura: encontrado, otra sede, no registrado y sin etiqueta; ignora repetidas', async () => {
    const cookie = await sesionDe('TECNICO');
    const leer = (cuerpo: object) =>
      api().post(`/api/verificaciones/${sesionId}/lecturas`).set('Cookie', cookie).send(cuerpo);

    const url = await leer({ texto: `https://sigat.altovalle.co/a/${codigos[0]}` });
    expect(url.status).toBe(201);
    expect(url.body.lectura).toMatchObject({ codigoLeido: codigos[0], resultado: 'ENCONTRADO' });
    expect(url.body.resumen).toMatchObject({ totalEncontrados: 1, totalFaltantes: 7 });

    const repetida = await leer({ texto: codigos[0].toLowerCase() });
    expect(repetida.status).toBe(200);
    expect(repetida.body.repetida).toBe(true);
    expect(repetida.body.resumen.totalEncontrados).toBe(1);

    expect((await leer({ texto: deOtraSede })).body.lectura.resultado).toBe('OTRA_SEDE');
    expect((await leer({ texto: 'ALT-XXX-9999' })).body.lectura.resultado).toBe('NO_REGISTRADO');
    expect((await leer({ texto: 'texto cualquiera' })).body.lectura.resultado).toBe(
      'NO_REGISTRADO',
    );
    const manual = await leer({ sinEtiqueta: 'Monitor Samsung 24" sin placa, junto a la caja 2' });
    expect(manual.body.lectura).toMatchObject({
      codigoLeido: 'SIN-ETIQUETA-001',
      resultado: 'NO_REGISTRADO',
    });

    const transito = await leer({ texto: enTransito });
    expect(transito.body.lectura.resultado).toBe('ENCONTRADO');
    expect(transito.body.lectura.detalleDiferencia).toMatch(/No estaba en la lista esperada/);
    expect(transito.body.resumen.totalEncontrados).toBe(1); // no cuenta para el índice
  });

  it('CP-78 [HU-16] marca "área o responsable diferente" y solo los participantes registran lecturas', async () => {
    const cookie = await sesionDe('TECNICO');
    const r = await api()
      .post(`/api/verificaciones/${sesionId}/lecturas`)
      .set('Cookie', cookie)
      .send({ texto: codigos[1] });
    const dif = await api()
      .post(`/api/verificaciones/${sesionId}/lecturas/${r.body.lectura.id}/diferencia`)
      .set('Cookie', cookie)
      .send({ detalle: 'Responsable diferente: lo usa la cajera' });
    expect(dif.body).toMatchObject({
      resultado: 'ENCONTRADO_CON_DIFERENCIA',
      detalleDiferencia: 'Responsable diferente: lo usa la cajera',
    });

    const ajeno = await api()
      .post(`/api/verificaciones/${sesionId}/lecturas`)
      .set('Cookie', await sesionDe('COORDINADOR'))
      .send({ texto: codigos[2] });
    expect(ajeno.status).toBe(403);
    expect(ajeno.body.error.codigo).toBe('NO_PARTICIPANTE');
  });

  it('CP-79 [HU-17] al cerrar calcula y guarda faltantes, índice de discrepancia y horas-técnico', async () => {
    const cookie = await sesionDe('TECNICO');
    // Encontrados sin diferencia: 0, 2, 3, 4, 5 (el 1 tiene diferencia); faltan el 6 y el 7.
    for (const c of codigos.slice(2, 6)) {
      await api()
        .post(`/api/verificaciones/${sesionId}/lecturas`)
        .set('Cookie', cookie)
        .send({ texto: c });
    }
    // Simula una sesión de 2 horas.
    await prisma.sesionVerificacion.update({
      where: { id: sesionId },
      data: { inicio: new Date(Date.now() - 2 * 3_600_000) },
    });

    const r = await api().post(`/api/verificaciones/${sesionId}/cerrar`).set('Cookie', cookie);
    expect(r.status).toBe(200);
    expect(r.body.estado).toBe('CERRADA');
    expect(r.body).toMatchObject({
      totalEsperados: 8,
      totalEncontrados: 5,
      totalConDiferencia: 1,
      totalFaltantes: 2,
      totalOtraSede: 1,
      totalNoRegistrados: 3,
      indiceDiscrepancia: '37.5', // (2 + 1) ÷ 8 × 100
    });
    expect(Number(r.body.horasTecnico)).toBeCloseTo(4, 1); // 2 h × 2 participantes
    expect(r.body.conciliacion.faltantes.map((a: { codigo: string }) => a.codigo).sort()).toEqual(
      [codigos[6], codigos[7]].sort(),
    );
    expect(r.body.conciliacion.accionesSugeridas.FALTANTE).toMatch(/baja por pérdida/);
  });

  it('CP-80 [HU-17] una sesión cerrada no admite lecturas y el cierre queda en la bitácora', async () => {
    const cookie = await sesionDe('TECNICO');
    const r = await api()
      .post(`/api/verificaciones/${sesionId}/lecturas`)
      .set('Cookie', cookie)
      .send({ texto: codigos[6] });
    expect(r.status).toBe(409);
    expect(
      (await api().post(`/api/verificaciones/${sesionId}/cerrar`).set('Cookie', cookie)).status,
    ).toBe(409);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidadId: sesionId, accion: 'ACTUALIZAR' },
    });
    expect(evento?.valoresNuevos).toMatchObject({
      estado: 'CERRADA',
      totalFaltantes: 2,
      indiceDiscrepancia: 37.5,
    });
    // Ahora sí se puede abrir otra sesión en la misma sede.
    expect(
      (await api().post('/api/verificaciones').set('Cookie', cookie).send({ sedeId })).status,
    ).toBe(201);
  });

  it('CP-81 [HU-14] la hoja de vida muestra las verificaciones en las que se leyó el activo', async () => {
    const r = await api()
      .get(`/api/activos/${codigos[1]}/hoja-de-vida`)
      .set('Cookie', await sesionDe('CONSULTA'));
    expect(r.body.verificaciones).toHaveLength(1);
    expect(r.body.verificaciones[0]).toMatchObject({ resultado: 'ENCONTRADO_CON_DIFERENCIA' });
  });

  it('CP-85 [HU-16] quien no participa puede unirse a una sesión abierta y desde ahí registrar lecturas', async () => {
    // La sesión que abrió el técnico al final de CP-80 sigue abierta; el coordinador no participa.
    const abierta = await prisma.sesionVerificacion.findFirstOrThrow({
      where: { sedeId, estado: 'ABIERTA' },
    });
    const coordinador = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'coordinador.ti@altovalle.co' },
    });
    const cookie = await sesionDe('COORDINADOR');
    const antes = await api()
      .post(`/api/verificaciones/${abierta.id}/lecturas`)
      .set('Cookie', cookie)
      .send({ texto: codigos[3] });
    expect(antes.status).toBe(403);

    const unirse = await api()
      .post(`/api/verificaciones/${abierta.id}/participantes`)
      .set('Cookie', cookie)
      .send({ usuarioIds: [coordinador.id] });
    expect(unirse.status).toBe(200);
    expect(unirse.body.participantes.map((p: { id: string }) => p.id)).toContain(coordinador.id);

    const despues = await api()
      .post(`/api/verificaciones/${abierta.id}/lecturas`)
      .set('Cookie', cookie)
      .send({ texto: codigos[3] });
    expect(despues.status).toBe(201);
    // CONSULTA no puede unirse (no ejecuta verificaciones).
    const consulta = await prisma.usuario.findUniqueOrThrow({
      where: { correo: 'contabilidad@altovalle.co' },
    });
    expect(
      (
        await api()
          .post(`/api/verificaciones/${abierta.id}/participantes`)
          .set('Cookie', await sesionDe('CONSULTA'))
          .send({ usuarioIds: [consulta.id] })
      ).status,
    ).toBe(403);
  });
});
