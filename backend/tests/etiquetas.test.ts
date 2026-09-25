import pg from 'pg';
import QRCode from 'qrcode';
import { beforeAll, describe, expect, it } from 'vitest';
import { extraerCodigo, NIVEL_CORRECCION, urlDelActivo } from '../src/shared/qr.js';
import { api, prisma, referencias, sesionDe, unico } from './utilidades.js';

function paginasPdf(pdf: Buffer): number {
  return (pdf.toString('latin1').match(/\/Type \/Page[^s]/g) ?? []).length;
}

/** Supertest no convierte binarios por defecto: se recibe el PDF como Buffer. */
function comoBuffer(
  res: import('supertest').Response,
  callback: (err: Error | null, body: Buffer) => void,
) {
  const partes: Buffer[] = [];
  res.on('data', (c: Buffer) => partes.push(c));
  res.on('end', () => callback(null, Buffer.concat(partes)));
}

let ids: string[] = [];
let marca: string;

beforeAll(async () => {
  const { categoria, sede } = await referencias();
  marca = unico('Etq');
  const cookie = await sesionDe('ADMIN');
  const creados = [];
  for (let i = 0; i < 31; i++) {
    creados.push(
      await api()
        .post('/api/activos')
        .set('Cookie', cookie)
        .send({
          categoriaId: categoria('RES').id,
          sedeId: sede('ENV').id,
          marca,
          modelo: `UPS ${i}`,
        }),
    );
  }
  ids = creados.map((r) => r.body.id);
});

describe('HU-10 Código único e inmutable', () => {
  it('CP-63 [HU-10] el trigger de PostgreSQL impide cambiar el código, incluso por SQL directo', async () => {
    const activo = await prisma.activo.findUniqueOrThrow({ where: { id: ids[0] } });
    const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await cliente.connect();
    try {
      await expect(
        cliente.query(`UPDATE "Activo" SET codigo = 'ALT-RES-9999' WHERE id = $1`, [activo.id]),
      ).rejects.toThrow(/inmutable/);
      // Cambiar otros campos sí está permitido.
      await cliente.query(`UPDATE "Activo" SET observaciones = 'ok' WHERE id = $1`, [activo.id]);
    } finally {
      await cliente.end();
    }
    await expect(
      prisma.activo.update({ where: { id: activo.id }, data: { codigo: 'ALT-RES-9998' } }),
    ).rejects.toThrow();
    expect((await prisma.activo.findUniqueOrThrow({ where: { id: activo.id } })).codigo).toBe(
      activo.codigo,
    );
  });

  it('CP-64 [HU-10] los códigos no se reutilizan: el consecutivo nunca retrocede', async () => {
    const res = await prisma.categoria.findUniqueOrThrow({ where: { prefijo: 'RES' } });
    const codigos = (
      await prisma.activo.findMany({ where: { categoriaId: res.id }, select: { codigo: true } })
    ).map((a) => Number(a.codigo.slice(-4)));
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(Math.max(...codigos)).toBeLessThanOrEqual(res.ultimoConsecutivo);
  });
});

describe('HU-11 Etiquetas QR en PDF', () => {
  it('CP-65 [HU-11] el QR contiene solo la URL {URL_PUBLICA}/a/{codigo} con nivel de corrección Q', () => {
    const url = urlDelActivo('https://sigat.altovalle.co/', 'ALT-TAB-0042');
    expect(url).toBe('https://sigat.altovalle.co/a/ALT-TAB-0042');
    const qr = QRCode.create(url, { errorCorrectionLevel: NIVEL_CORRECCION });
    expect(qr.errorCorrectionLevel.bit).toBe(
      QRCode.create('x', { errorCorrectionLevel: 'Q' }).errorCorrectionLevel.bit,
    );
    expect(extraerCodigo(url)).toBe('ALT-TAB-0042');
    expect(extraerCodigo('alt-tab-0042')).toBe('ALT-TAB-0042');
    expect(extraerCodigo('https://otro.sitio/a/nada')).toBeNull();
  });

  it('CP-66 [HU-11] imprime la etiqueta de un activo en una hoja carta', async () => {
    const r = await api()
      .post('/api/etiquetas/pdf')
      .set('Cookie', await sesionDe('TECNICO'))
      .send({ ids: [ids[0]] })
      .buffer(true)
      .parse(comoBuffer);
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('application/pdf');
    expect(r.headers['content-disposition']).toMatch(/etiqueta-ALT-RES-\d{4}\.pdf/);
    const pdf = r.body as Buffer;
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(paginasPdf(pdf)).toBe(1);
    expect(pdf.toString('latin1')).toMatch(/\/MediaBox \[0 0 612 792\]/); // carta: 8,5 × 11 pulgadas
  });

  it('CP-67 [HU-11] un lote de 31 etiquetas ocupa 2 hojas (30 por hoja) y se puede iniciar en otra casilla', async () => {
    const cookie = await sesionDe('COORDINADOR');
    const lote = await api()
      .post('/api/etiquetas/pdf')
      .set('Cookie', cookie)
      .send({ filtros: { q: marca } })
      .buffer(true)
      .parse(comoBuffer);
    expect(lote.headers['x-total-etiquetas']).toBe('31');
    expect(paginasPdf(lote.body)).toBe(2);

    const treinta = await api()
      .post('/api/etiquetas/pdf')
      .set('Cookie', cookie)
      .send({ ids: ids.slice(0, 30) })
      .buffer(true)
      .parse(comoBuffer);
    expect(paginasPdf(treinta.body)).toBe(1);
    // Empezando en la casilla 2 de una hoja usada, 30 etiquetas ya no caben en una hoja.
    const desplazado = await api()
      .post('/api/etiquetas/pdf')
      .set('Cookie', cookie)
      .send({ ids: ids.slice(0, 30), posicionInicial: 2 })
      .buffer(true)
      .parse(comoBuffer);
    expect(paginasPdf(desplazado.body)).toBe(2);
  });

  it('CP-68 [HU-11] valida la selección, aplica permisos y deja registro en la bitácora', async () => {
    expect(
      (
        await api()
          .post('/api/etiquetas/pdf')
          .set('Cookie', await sesionDe('CONSULTA'))
          .send({ ids: [ids[0]] })
      ).status,
    ).toBe(403);
    const cookie = await sesionDe('TECNICO');
    expect((await api().post('/api/etiquetas/pdf').set('Cookie', cookie).send({})).status).toBe(
      400,
    );
    const vacio = await api()
      .post('/api/etiquetas/pdf')
      .set('Cookie', cookie)
      .send({ filtros: { q: 'no-existe-ningun-activo-asi' } });
    expect(vacio.status).toBe(400);
    expect(vacio.body.error.mensaje).toMatch(/No hay activos/);
    expect(
      (
        await api()
          .post('/api/etiquetas/pdf')
          .set('Cookie', cookie)
          .send({ ids: [ids[0]], posicionInicial: 31 })
      ).status,
    ).toBe(400);
    const evento = await prisma.eventoAuditoria.findFirst({
      where: { entidad: 'EtiquetasQR', accion: 'EXPORTAR' },
      orderBy: { fecha: 'desc' },
    });
    expect(evento).not.toBeNull();
  });
});
