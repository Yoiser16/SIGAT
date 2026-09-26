/**
 * Flujos extremo a extremo del Sprint 5: tablero con líneas base, exportaciones con
 * bitácora, reporte de verificación, parámetros y búsqueda global. Guardan capturas.
 */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CAPTURAS } from './constantes';
import { ingresar, ingresarApi, referencias } from './utilidades';

test('E2E-16 [HU-33][HU-34] el coordinador consulta el tablero y el administrador edita una línea base', async ({
  page,
}) => {
  await ingresar(page, 'coordinador.ti@altovalle.co');
  await page.getByRole('link', { name: 'Tablero de indicadores' }).click();
  await expect(page.getByRole('heading', { name: 'Tablero de indicadores' })).toBeVisible();
  const indice = page.getByRole('article', { name: 'Índice de discrepancia' });
  await expect(indice).toContainText('Línea base: 10,8 %');
  await expect(
    page.getByRole('article', { name: 'Mantenimientos preventivos a tiempo' }),
  ).toContainText('54,2 %');
  await expect(page.getByText('Activos por categoría')).toBeVisible();
  await expect(page.getByRole('img', { name: /línea base y valor actual/ })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'tablero.png'), fullPage: true });

  // Filtrar por Itagüí usa su línea base propia (10,7 %).
  await page.getByLabel('Sede').selectOption({ label: 'Itagüí (sede principal)' });
  await expect(indice).toContainText('Línea base: 10,7 %');
  // El coordinador no ve la configuración.
  await expect(page.getByRole('link', { name: 'Parámetros' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await ingresarApi(page.request, 'admin@altovalle.co');
  await page.goto('/admin/parametros');
  const valor = page.getByLabel('Valor de Tiempo para ubicar un equipo y su responsable (general)');
  await valor.fill('30');
  await page.getByRole('button', { name: 'Guardar líneas base' }).click();
  await expect(page.getByText('Líneas base guardadas.')).toBeVisible();
  await page.goto('/admin/tablero');
  await expect(
    page.getByRole('article', { name: 'Tiempo para ubicar un equipo y su responsable' }),
  ).toContainText('Línea base: 30 minutos');
  // Se deja como estaba (35 minutos, diagnóstico de diciembre de 2025).
  await page.goto('/admin/parametros');
  await valor.fill('35');
  await page.getByRole('button', { name: 'Guardar líneas base' }).click();
  await expect(page.getByText('Líneas base guardadas.')).toBeVisible();
});

test('E2E-17 [HU-35][HU-36][HU-37] exportar el inventario filtrado y ver la exportación en la bitácora', async ({
  page,
}) => {
  await ingresar(page, 'coordinador.ti@altovalle.co');
  const ref = await referencias(page.request);
  const rio = ref.sedes.find((s) => s.codigo === 'RIO')!;
  await page.goto(`/admin/activos?sedeId=${rio.id}`);
  const total = (await (await page.request.get(`/api/activos?sedeId=${rio.id}&tamano=1`)).json())
    .total;

  const [csv] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar CSV' }).click(),
  ]);
  expect(csv.suggestedFilename()).toMatch(/^sigat-activos-.*\.csv$/);
  const lineas = readFileSync(await csv.path(), 'utf8')
    .trim()
    .split('\r\n');
  expect(lineas[0]).toContain('Código;Categoría');
  expect(lineas).toHaveLength(total + 1);
  expect(lineas.slice(1).every((l) => l.includes(';Rionegro;'))).toBe(true);

  const [xlsx] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar Excel' }).click(),
  ]);
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);

  await page.goto('/admin/mantenimientos');
  const [mant] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar Excel' }).click(),
  ]);
  expect(mant.suggestedFilename()).toMatch(/^sigat-mantenimientos-.*\.xlsx$/);

  // HU-37: la bitácora muestra las exportaciones.
  await page.getByRole('link', { name: 'Bitácora' }).click();
  await page.getByLabel('Acción').selectOption({ label: 'Exportación' });
  const fila = page.locator('tr', { hasText: 'Activos' }).first();
  await expect(fila).toContainText('Exportación');
  await fila.getByRole('button', { name: 'Ver detalle' }).click();
  await expect(page.locator('tr', { hasText: 'Registros exportados' }).first()).toContainText(
    String(total),
  );
  await page.screenshot({ path: path.join(CAPTURAS, 'bitacora.png'), fullPage: true });
});

test('E2E-18 [HU-38][HU-39] reporte de verificación en PDF, parámetros y búsqueda global', async ({
  page,
}) => {
  await ingresar(page, 'admin@altovalle.co');
  // Sesión de verificación cerrada en Rionegro (abierta y cerrada por la API).
  const ref = await referencias(page.request);
  const rio = ref.sedes.find((s) => s.codigo === 'RIO')!;
  const abiertas = await (
    await page.request.get(`/api/verificaciones?sedeId=${rio.id}&estado=ABIERTA`)
  ).json();
  for (const s of abiertas) await page.request.post(`/api/verificaciones/${s.id}/cerrar`);
  const sesion = await (
    await page.request.post('/api/verificaciones', { data: { sedeId: rio.id } })
  ).json();
  await page.request.post(`/api/verificaciones/${sesion.id}/cerrar`);

  await page.goto(`/admin/verificaciones/${sesion.id}`);
  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/^sigat-verificacion-RIO-.*\.pdf$/);
  expect(
    readFileSync(await pdf.path())
      .subarray(0, 5)
      .toString(),
  ).toBe('%PDF-');
  const [xlsx] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar Excel' }).click(),
  ]);
  expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);

  // HU-39: parámetros con validación.
  await page.goto('/admin/parametros');
  const tolerancia = page.getByLabel('Tolerancia para «a tiempo» (días)');
  await tolerancia.fill('-1');
  await page.getByRole('button', { name: 'Guardar parámetros' }).click();
  await expect(page.getByText('No puede ser negativo.')).toBeVisible();
  await tolerancia.fill('4');
  await page.getByRole('button', { name: 'Guardar parámetros' }).click();
  await expect(page.getByText('Se guardaron 1 cambios.')).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'parametros.png'), fullPage: true });
  await page.goto('/admin/mantenimientos');
  await expect(page.getByText(/tolerancia 4 días/)).toBeVisible();
  await page.goto('/admin/parametros');
  await page.getByLabel('Tolerancia para «a tiempo» (días)').fill('3');
  await page.getByRole('button', { name: 'Guardar parámetros' }).click();
  await expect(page.getByText('Se guardaron 1 cambios.')).toBeVisible();

  // Búsqueda global en la barra superior (§8).
  // Un activo propio: la prueba no depende de lo que hayan creado otras.
  const creado = await page.request.post('/api/activos', {
    data: {
      categoriaId: ref.categorias.find((c) => c.prefijo === 'TER')!.id,
      sedeId: rio.id,
      marca: 'Zebra',
      modelo: 'TC21',
      serie: `E2EBUS${Date.now()}`,
    },
  });
  const codigo: string = (await creado.json()).codigo;
  await page.getByLabel('Búsqueda global de activos').fill(codigo);
  const resultado = page.getByRole('button', { name: new RegExp(codigo) });
  await expect(resultado).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'busqueda-global.png') });
  await resultado.click();
  await expect(page.getByRole('heading', { name: codigo })).toBeVisible();
});
