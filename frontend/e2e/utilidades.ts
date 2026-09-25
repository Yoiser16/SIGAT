import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { CONTRASENA } from './constantes';

export async function ingresar(
  page: Page,
  correo: string,
  contrasena = CONTRASENA,
  { esperarIngreso = true } = {},
) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel('Contraseña').fill(contrasena);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  // Espera a que termine el inicio de sesión antes de navegar a otra página. El primer
  // ingreso después de arrancar el servidor puede tardar varios segundos en un equipo cargado.
  if (esperarIngreso) await expect(page).not.toHaveURL(/\/login/, { timeout: 45_000 });
}

/** Inicia sesión por la API (la cookie queda en el contexto del navegador). */
export async function ingresarApi(request: APIRequestContext, correo: string) {
  const r = await request.post('/api/auth/login', { data: { correo, contrasena: CONTRASENA } });
  expect(r.ok()).toBe(true);
}

interface Referencias {
  sedes: { id: string; codigo: string }[];
  categorias: { id: string; prefijo: string }[];
}

export async function referencias(request: APIRequestContext): Promise<Referencias> {
  const [sedes, categorias] = await Promise.all([
    request.get('/api/sedes').then((r) => r.json()),
    request.get('/api/categorias').then((r) => r.json()),
  ]);
  return { sedes, categorias };
}

/** Garantiza que existan al menos `cantidad` activos de la categoría en la sede (crea los que falten). */
export async function asegurarActivos(
  request: APIRequestContext,
  prefijo: string,
  sede: string,
  cantidad: number,
): Promise<string[]> {
  const ref = await referencias(request);
  const categoriaId = ref.categorias.find((c) => c.prefijo === prefijo)!.id;
  const sedeId = ref.sedes.find((s) => s.codigo === sede)!.id;
  const lista = await request
    .get('/api/activos', { params: { categoriaId, sedeId, tamano: 100 } })
    .then((r) => r.json());
  const codigos: string[] = lista.datos.map((a: { codigo: string }) => a.codigo);
  while (codigos.length < cantidad) {
    const r = await request.post('/api/activos', {
      data: { categoriaId, sedeId, marca: 'HP', modelo: 'ProDesk 400 G7' },
    });
    codigos.push((await r.json()).codigo);
  }
  return codigos.sort();
}
