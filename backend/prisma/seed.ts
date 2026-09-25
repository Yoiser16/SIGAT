/**
 * Semilla determinista (§11.1). Es idempotente: se puede ejecutar varias veces.
 * Carga sedes, áreas, categorías, 280 colaboradores, usuarios de demostración,
 * proveedores, contratos y líneas base. NO carga activos: estos entran por la
 * importación del inventario heredado (HU-08) o con `npm run seed:demo`.
 */
import { fileURLToPath } from 'node:url';
import { cifrar } from '../src/modules/auth/contrasena.js';
import type { Rol } from '../src/generated/prisma/client.js';
import { parametrosIniciales } from '../src/shared/parametros.js';
import type { ClientePrisma } from '../src/shared/prisma.js';
import {
  AREAS,
  CATEGORIAS,
  CONTRATOS,
  FECHA_LINEA_BASE,
  FUENTE_LINEA_BASE,
  LINEAS_BASE,
  PROVEEDORES,
  SEDES,
} from './datos/catalogos.js';
import { generarColaboradores, type UsuarioDemo, CORREOS_DEMO } from './datos/colaboradores.js';

const ROLES_DEMO: Record<UsuarioDemo, Rol> = {
  ADMIN: 'ADMIN',
  COORDINADOR: 'COORDINADOR',
  TECNICO1: 'TECNICO',
  TECNICO2: 'TECNICO',
  CONSULTA: 'CONSULTA',
};

const fecha = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

export async function ejecutarSemilla(
  prisma: ClientePrisma,
  opciones: { silencioso?: boolean } = {},
) {
  const log = (m: string) => !opciones.silencioso && console.log(m);

  // Sedes y áreas
  const sedes = new Map<string, string>();
  for (const s of SEDES) {
    const sede = await prisma.sede.upsert({ where: { codigo: s.codigo }, update: {}, create: s });
    sedes.set(s.codigo, sede.id);
  }
  const areas = new Map<string, string>();
  for (const [codigo, nombres] of Object.entries(AREAS)) {
    for (const nombre of nombres) {
      const sedeId = sedes.get(codigo)!;
      const area = await prisma.area.upsert({
        where: { nombre_sedeId: { nombre, sedeId } },
        update: {},
        create: { nombre, sedeId },
      });
      areas.set(`${codigo}|${nombre}`, area.id);
    }
  }
  log(`✔ ${sedes.size} sedes y ${areas.size} áreas`);

  for (const c of CATEGORIAS) {
    await prisma.categoria.upsert({ where: { prefijo: c.prefijo }, update: {}, create: c });
  }
  log(`✔ ${CATEGORIAS.length} categorías`);

  // Colaboradores (280, 96 asesores de preventa)
  const colaboradores = generarColaboradores();
  const existentes = new Set(
    (await prisma.colaborador.findMany({ select: { documento: true } })).map((c) => c.documento),
  );
  const nuevos = colaboradores.filter((c) => !existentes.has(c.documento));
  if (nuevos.length) {
    await prisma.colaborador.createMany({
      data: nuevos.map((c) => ({
        documento: c.documento,
        nombres: c.nombres,
        apellidos: c.apellidos,
        cargo: c.cargo,
        areaId: areas.get(`${c.sede}|${c.area}`)!,
        correo: c.correo,
        telefono: c.telefono,
      })),
    });
  }
  log(`✔ ${colaboradores.length} colaboradores (${nuevos.length} nuevos)`);

  // Usuarios de demostración. En desarrollo no se exige cambiar la contraseña (§11.1).
  const contrasena = process.env.CONTRASENA_DEMO || 'Altovalle2026*';
  const hash = await cifrar(contrasena);
  const exigirCambio = process.env.NODE_ENV === 'production';
  for (const c of colaboradores.filter((x) => x.usuarioDemo)) {
    const clave = c.usuarioDemo!;
    const colaborador = await prisma.colaborador.findUniqueOrThrow({
      where: { documento: c.documento },
    });
    await prisma.usuario.upsert({
      where: { correo: CORREOS_DEMO[clave] },
      update: {},
      create: {
        correo: CORREOS_DEMO[clave],
        rol: ROLES_DEMO[clave],
        colaboradorId: colaborador.id,
        hashContrasena: hash,
        debeCambiarContrasena: exigirCambio,
      },
    });
  }
  log(`✔ 5 usuarios de demostración (contraseña inicial: ${contrasena})`);

  // Proveedores y contratos de arrendamiento
  for (const p of PROVEEDORES) {
    await prisma.proveedor.upsert({ where: { nit: p.nit }, update: {}, create: p });
  }
  for (const { nitProveedor, fechaInicio, fechaFin, ...c } of CONTRATOS) {
    const proveedor = await prisma.proveedor.findUniqueOrThrow({ where: { nit: nitProveedor } });
    await prisma.contratoArrendamiento.upsert({
      where: { numero: c.numero },
      update: {},
      create: {
        ...c,
        proveedorId: proveedor.id,
        fechaInicio: fecha(fechaInicio),
        fechaFin: fecha(fechaFin),
      },
    });
  }
  log(`✔ ${PROVEEDORES.length} proveedores y ${CONTRATOS.length} contratos`);

  // Líneas base del diagnóstico
  if ((await prisma.lineaBase.count()) === 0) {
    await prisma.lineaBase.createMany({
      data: LINEAS_BASE.map((l) => ({
        indicador: l.indicador,
        sedeId: l.sede ? sedes.get(l.sede)! : null,
        valor: l.valor,
        unidad: l.unidad,
        fuente: FUENTE_LINEA_BASE,
        fecha: fecha(FECHA_LINEA_BASE),
      })),
    });
  }
  log(`✔ ${LINEAS_BASE.length} líneas base`);

  // Parámetros de configuración (solo se crean si no existen).
  for (const p of parametrosIniciales()) {
    await prisma.parametro.upsert({ where: { clave: p.clave }, update: {}, create: p });
  }
  log(`✔ ${parametrosIniciales().length} parámetros`);
}

// Ejecución directa: npx tsx prisma/seed.ts
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { prisma } = await import('../src/shared/prisma.js');
  try {
    await ejecutarSemilla(prisma);
    console.log('✔ Semilla completada.');
  } finally {
    await prisma.$disconnect();
  }
}
