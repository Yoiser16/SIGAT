/**
 * npm run db:setup
 * 1. Crea las bases de datos `sigat` y `sigat_test` si no existen.
 * 2. Aplica las migraciones de Prisma a ambas.
 * 3. Ejecuta la semilla en la base de desarrollo.
 *
 * Usa las variables DATABASE_URL y DATABASE_URL_TEST de backend/.env.
 * No requiere tener psql en el PATH: se conecta con el paquete `pg`.
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function nombreBase(url: string) {
  return new URL(url).pathname.replace(/^\//, '');
}

async function crearSiNoExiste(url: string) {
  const nombre = nombreBase(url);
  if (!/^[a-z0-9_]+$/.test(nombre)) throw new Error(`Nombre de base de datos no válido: ${nombre}`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  admin.search = '';
  const cliente = new pg.Client({ connectionString: admin.toString() });
  try {
    await cliente.connect();
  } catch (e) {
    console.error(
      '\n✖ No fue posible conectarse a PostgreSQL. Verifique que el servicio esté iniciado\n' +
        '  y que el usuario y la contraseña de DATABASE_URL en backend/.env sean correctos.\n',
    );
    throw e;
  }
  const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [
    nombre,
  ]);
  if (rowCount) {
    console.log(`• La base de datos "${nombre}" ya existe.`);
  } else {
    await cliente.query(`CREATE DATABASE "${nombre}" ENCODING 'UTF8' TEMPLATE template0`);
    console.log(`✔ Base de datos "${nombre}" creada.`);
  }
  await cliente.end();
}

function migrar(url: string) {
  console.log(`\n→ Aplicando migraciones en "${nombreBase(url)}"...`);
  execSync('npx prisma migrate deploy', {
    cwd: raiz,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}

const url = process.env.DATABASE_URL;
const urlPruebas = process.env.DATABASE_URL_TEST;
if (!url || !urlPruebas) {
  console.error('Faltan DATABASE_URL o DATABASE_URL_TEST en backend/.env (copie .env.example).');
  process.exit(1);
}

await crearSiNoExiste(url);
await crearSiNoExiste(urlPruebas);
migrar(url);
migrar(urlPruebas);

console.log('\n→ Ejecutando la semilla en la base de desarrollo...');
execSync('npx tsx --env-file-if-exists=.env prisma/seed.ts', { cwd: raiz, stdio: 'inherit' });
console.log('\n✔ Base de datos lista. Inicie el sistema con: npm run dev');
