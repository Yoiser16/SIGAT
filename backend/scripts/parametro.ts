/**
 * npm run parametro -- <CLAVE> [valor]
 *
 * Consulta o cambia un parámetro de configuración desde la terminal (la pantalla
 * de parámetros es la HU-39, Sprint 5). Ejemplos:
 *   npm run parametro                                   (lista todos)
 *   npm run parametro -- URL_PUBLICA https://abc.trycloudflare.com
 */
import { PARAMETROS, type ClaveParametro } from '../src/shared/parametros.js';
import { prisma } from '../src/shared/prisma.js';

const [clave, ...resto] = process.argv.slice(2);
try {
  if (!clave) {
    for (const p of await prisma.parametro.findMany({ orderBy: { clave: 'asc' } })) {
      console.log(`${p.clave} = ${JSON.stringify(p.valor)}   (${p.descripcion})`);
    }
  } else {
    if (!(clave in PARAMETROS)) {
      console.error(
        `✖ Parámetro desconocido: ${clave}. Válidos: ${Object.keys(PARAMETROS).join(', ')}`,
      );
      process.exit(1);
    }
    const definicion = PARAMETROS[clave as ClaveParametro];
    if (!resto.length) {
      const actual = await prisma.parametro.findUnique({ where: { clave } });
      console.log(`${clave} = ${JSON.stringify(actual?.valor ?? definicion.porDefecto())}`);
    } else {
      const texto = resto.join(' ');
      const valor = typeof definicion.porDefecto() === 'number' ? Number(texto) : texto;
      if (typeof valor === 'number' && Number.isNaN(valor))
        throw new Error('El valor debe ser un número.');
      await prisma.parametro.upsert({
        where: { clave },
        update: { valor },
        create: { clave, valor, descripcion: definicion.descripcion },
      });
      console.log(`✔ ${clave} = ${JSON.stringify(valor)}`);
    }
  }
} finally {
  await prisma.$disconnect();
}
