/**
 * npm run parametro -- <CLAVE> [valor]
 *
 * Consulta o cambia un parámetro de configuración desde la terminal. La pantalla
 * equivalente es Administración → Parámetros (HU-39). Usa la misma validación. Ejemplos:
 *   npm run parametro                                   (lista todos)
 *   npm run parametro -- URL_PUBLICA https://abc.trycloudflare.com
 */
import { ZodError } from 'zod';
import { PARAMETROS, validarParametro, type ClaveParametro } from '../src/shared/parametros.js';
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
      let valor: string | number;
      try {
        valor = validarParametro(clave as ClaveParametro, resto.join(' '));
      } catch (e) {
        if (!(e instanceof ZodError)) throw e;
        console.error(`✖ ${e.issues[0]?.message ?? 'Valor no válido.'}`);
        process.exit(1);
      }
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
