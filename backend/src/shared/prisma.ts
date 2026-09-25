import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { config } from './config.js';

const OPERACIONES_PROHIBIDAS = ['update', 'updateMany', 'upsert', 'delete', 'deleteMany'] as const;

function crearCliente() {
  const base = new PrismaClient({
    adapter: new PrismaPg({ connectionString: config.databaseUrl }),
  });

  // RF-13: la bitácora es de solo inserción. Esta es la primera barrera (aplicación);
  // la segunda es un trigger de PostgreSQL definido en la migración.
  const bloqueo = Object.fromEntries(
    OPERACIONES_PROHIBIDAS.map((op) => [
      op,
      () => {
        throw new Error('La bitácora de auditoría no se puede modificar ni eliminar.');
      },
    ]),
  );
  return base.$extends({ query: { eventoAuditoria: bloqueo } });
}

export type ClientePrisma = ReturnType<typeof crearCliente>;
export type Transaccion = Parameters<Parameters<ClientePrisma['$transaction']>[0]>[0];
/** Cliente o transacción: ambos sirven para leer y escribir. */
export type Db = ClientePrisma | Transaccion;

export const prisma = crearCliente();
