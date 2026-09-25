import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { api, prisma, referencias, sesionDe, unico } from './utilidades.js';

describe('HU-09 Bitácora de auditoría', () => {
  it('CP-39 [HU-09] la creación de un activo queda en la bitácora con usuario, IP y valores nuevos', async () => {
    const { categoria, sede } = await referencias();
    const r = await api()
      .post('/api/activos')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({
        categoriaId: categoria('RED').id,
        sedeId: sede('RIO').id,
        marca: 'Cisco',
        modelo: 'CBS250',
        serie: unico('FOC'),
      });
    const evento = await prisma.eventoAuditoria.findFirstOrThrow({
      where: { entidad: 'Activo', entidadId: r.body.id },
      include: { usuario: true },
    });
    expect(evento.accion).toBe('CREAR');
    expect(evento.usuario?.correo).toBe('tecnico1@altovalle.co');
    expect(evento.ip).toBeTruthy();
    expect(evento.valoresAnteriores).toBeNull();
    expect(evento.valoresNuevos).toMatchObject({
      codigo: r.body.codigo,
      marca: 'Cisco',
      estado: 'DISPONIBLE',
    });
  });

  it('CP-40 [HU-09] una modificación guarda solo los campos cambiados, con valores anteriores y nuevos', async () => {
    const { categoria, sede } = await referencias();
    const cookie = await sesionDe('COORDINADOR');
    const r = await api()
      .post('/api/activos')
      .set('Cookie', cookie)
      .send({
        categoriaId: categoria('SRV').id,
        sedeId: sede('ITA').id,
        marca: 'Dell',
        modelo: 'PowerEdge T340',
        valorCompra: 18000000,
      });
    await api()
      .patch(`/api/activos/${r.body.id}`)
      .set('Cookie', cookie)
      .send({ valorCompra: 18500000, modelo: 'PowerEdge T340' });
    const evento = await prisma.eventoAuditoria.findFirstOrThrow({
      where: { entidadId: r.body.id, accion: 'ACTUALIZAR' },
    });
    expect(evento.valoresAnteriores).toEqual({ valorCompra: '18000000' });
    expect(evento.valoresNuevos).toEqual({ valorCompra: '18500000' });
  });

  it('CP-41 [HU-09] la bitácora nunca guarda contraseñas ni hashes', async () => {
    const eventos = await prisma.eventoAuditoria.findMany({ where: { entidad: 'Usuario' } });
    expect(eventos.length).toBeGreaterThan(0);
    const texto = JSON.stringify(eventos);
    expect(texto).not.toContain('hashContrasena');
    expect(texto).not.toMatch(/\$2[aby]\$/);
  });

  it('CP-42 [HU-09] el trigger de PostgreSQL impide UPDATE y DELETE sobre la bitácora', async () => {
    const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await cliente.connect();
    try {
      const { rows } = await cliente.query('SELECT id FROM "EventoAuditoria" LIMIT 1');
      await expect(
        cliente.query(`UPDATE "EventoAuditoria" SET accion = 'X' WHERE id = $1`, [rows[0].id]),
      ).rejects.toThrow(/inmutable/);
      await expect(
        cliente.query(`DELETE FROM "EventoAuditoria" WHERE id = $1`, [rows[0].id]),
      ).rejects.toThrow(/inmutable/);
      await expect(cliente.query(`DELETE FROM "EventoAuditoria"`)).rejects.toThrow(/inmutable/);
    } finally {
      await cliente.end();
    }
  });

  it('CP-43 [HU-09] la aplicación tampoco permite modificar ni borrar eventos (primera barrera)', async () => {
    const e = await prisma.eventoAuditoria.findFirstOrThrow();
    await expect(
      prisma.eventoAuditoria.update({ where: { id: e.id }, data: { accion: 'X' } }),
    ).rejects.toThrow(/no se puede modificar/);
    await expect(prisma.eventoAuditoria.delete({ where: { id: e.id } })).rejects.toThrow(
      /no se puede modificar/,
    );
    await expect(prisma.eventoAuditoria.deleteMany({})).rejects.toThrow(/no se puede modificar/);
  });

  it('CP-44 [HU-09] catálogos, colaboradores y usuarios también quedan auditados', async () => {
    const { area } = await referencias();
    const nombre = unico('Área auditada ');
    const r = await api()
      .post('/api/areas')
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ nombre, sedeId: area('ITA', 'TI').sedeId });
    await api()
      .patch(`/api/areas/${r.body.id}`)
      .set('Cookie', await sesionDe('ADMIN'))
      .send({ nombre: `${nombre} (2)` });
    const eventos = await prisma.eventoAuditoria.findMany({
      where: { entidadId: r.body.id },
      orderBy: { fecha: 'asc' },
    });
    expect(eventos.map((e) => e.accion)).toEqual(['CREAR', 'ACTUALIZAR']);
    expect(eventos[1].valoresAnteriores).toEqual({ nombre });
  });
});
