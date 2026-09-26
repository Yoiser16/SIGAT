/**
 * Flujos extremo a extremo del Sprint 4: mantenimiento correctivo, revisión de
 * alertas con notificaciones, y arrendamiento (proveedor, recepción y devolución).
 * Guardan capturas para el informe.
 */
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { CAPTURAS } from './constantes';
import { ingresar, ingresarApi, referencias } from './utilidades';

async function nuevoActivo(page: Page, datos: Record<string, unknown> = {}) {
  const ref = await referencias(page.request);
  const r = await page.request.post('/api/activos', {
    data: {
      categoriaId: ref.categorias.find((c) => c.prefijo === 'POR')!.id,
      sedeId: ref.sedes.find((s) => s.codigo === 'ITA')!.id,
      marca: 'Dell',
      modelo: 'Latitude 3440',
      serie: `E2E${Date.now()}`,
      ...datos,
    },
  });
  expect(r.ok()).toBe(true);
  return (await r.json()) as { id: string; codigo: string };
}

test('E2E-13 [HU-26][HU-27][HU-28] reportar una falla, registrar la reparación y verla en mantenimientos', async ({
  page,
}) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  const activo = await nuevoActivo(page);
  await page.goto(`/admin/activos/${activo.id}`);

  // HU-26: el primer preventivo quedó programado al registrar el activo.
  const seccion = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Mantenimientos', exact: true }) });
  await expect(seccion.getByText('Preventivo')).toBeVisible();
  await expect(seccion.getByText(/Programado para el/)).toBeVisible();

  await page.getByRole('button', { name: 'Reportar falla' }).click();
  const falla = page.getByRole('dialog', { name: /Reportar falla/ });
  await falla.getByLabel(/Falla reportada/).fill('La pantalla parpadea al abrir la tapa');
  await falla.getByRole('button', { name: 'Registrar correctivo' }).click();
  await expect(page.getByText(/En mantenimiento: La pantalla parpadea/)).toBeVisible();

  await page.getByRole('button', { name: 'Registrar mantenimiento' }).click();
  const ejecucion = page.getByRole('dialog', { name: /Registrar correctivo/ });
  await ejecucion.getByLabel(/Diagnóstico/).fill('Flex de video averiado');
  await ejecucion.getByLabel(/Actividades realizadas/).fill('Cambio del flex de video y pruebas');
  await ejecucion.getByLabel(/Costo/).fill('180000');
  await page.screenshot({ path: path.join(CAPTURAS, 'mantenimiento-registrar.png') });
  await ejecucion.getByRole('button', { name: 'Registrar ejecución' }).click();
  await expect(ejecucion).toBeHidden();
  await expect(page.getByText(/En mantenimiento: La pantalla/)).toHaveCount(0);
  await expect(seccion.getByText(/\$\s?180\.000/)).toBeVisible();

  // HU-28: aparece en la vista de ejecutados.
  await page.goto('/admin/mantenimientos');
  await page.getByRole('tab', { name: 'Ejecutados' }).click();
  await page.getByLabel('Código del activo').fill(activo.codigo);
  const fila = page.locator('tr', { hasText: activo.codigo });
  await expect(fila).toContainText('Correctivo');
  await expect(fila).toContainText('Cambio del flex de video');
  await page.getByLabel('Código del activo').fill('');
  await page.getByRole('tab', { name: 'Próximos' }).click();
  await expect(page.getByText('Preventivos a tiempo')).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'mantenimientos.png'), fullPage: true });
});

test('E2E-14 [HU-29] el administrador ejecuta la revisión de alertas y el coordinador recibe la notificación', async ({
  page,
}) => {
  await ingresar(page, 'admin@altovalle.co');
  // Un activo con la garantía por vencer, para que el resumen tenga contenido.
  const vence = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const activo = await nuevoActivo(page, { fechaCompra: '2024-10-01', fechaFinGarantia: vence });

  await page.goto('/admin/mantenimientos');
  await page.getByRole('button', { name: 'Ejecutar revisión de alertas ahora' }).click();
  const aviso = page.getByText(/Revisión de alertas ejecutada/);
  await expect(aviso).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Revisión' })).toContainText(/garantías/);
  await expect(page.getByText(/quedó guardado en storage\/correos\//)).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'alertas-revision.png') });
  const alertas = await (await page.request.get('/api/alertas')).json();
  expect(alertas.garantias.map((g: { titulo: string }) => g.titulo)).toContain(activo.codigo);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();

  await ingresarApi(page.request, 'coordinador.ti@altovalle.co');
  await page.goto('/admin');
  const campana = page.getByRole('button', { name: /Notificaciones \(\d+ sin leer\)/ });
  await expect(campana).toBeVisible();
  await campana.click();
  await expect(page.getByText(/Alertas del día:/).first()).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'notificaciones.png') });
  await page.getByRole('button', { name: 'Marcar todas como leídas' }).click();
  await expect(page.getByRole('button', { name: 'Notificaciones', exact: true })).toBeVisible();

  // El coordinador no ve el botón de revisión manual (solo ADMIN).
  await page.goto('/admin/mantenimientos');
  await expect(page.getByRole('heading', { name: 'Mantenimientos' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Ejecutar revisión de alertas ahora' }),
  ).toHaveCount(0);
});

test('E2E-15 [HU-30][HU-31][HU-32] crear un proveedor, documentar la recepción de un equipo arrendado y devolverlo', async ({
  page,
}) => {
  await ingresar(page, 'coordinador.ti@altovalle.co');

  // HU-30: proveedor nuevo.
  await page.goto('/admin/proveedores');
  await page.getByRole('button', { name: 'Nuevo proveedor' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo proveedor' });
  const nit = `9${String(Date.now()).slice(-8)}-4`;
  await dialogo.getByLabel(/NIT/).fill(nit);
  await dialogo.getByLabel(/Razón social/).fill('Alquiladora Antioqueña S.A.S.');
  await dialogo.getByLabel(/Persona de contacto/).fill('Julián Ospina');
  await dialogo.getByLabel(/Correo/).fill('julian@alquiladora.example.co');
  await dialogo.getByLabel(/Teléfono/).fill('604 480 2020');
  await dialogo.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('cell', { name: nit })).toBeVisible();

  // HU-31: recepción documentada, con foto, de una tableta arrendada.
  const ref = await referencias(page.request);
  const r = await page.request.post('/api/activos', {
    data: {
      categoriaId: ref.categorias.find((c) => c.prefijo === 'TAB')!.id,
      sedeId: ref.sedes.find((s) => s.codigo === 'BEL')!.id,
      marca: 'Samsung',
      modelo: 'Galaxy Tab A9+',
      serie: `E2EAR${Date.now()}`,
      propiedad: 'ARRENDADO',
    },
  });
  const activo = (await r.json()) as { id: string; codigo: string };

  await page.goto('/admin/contratos');
  await page.getByRole('link', { name: 'CA-2024-001' }).click();
  await page.getByRole('button', { name: 'Registrar recepción de un equipo' }).click();
  const recepcion = page.getByRole('dialog', { name: /Recepción/ });
  await recepcion.getByLabel(/Código del activo/).fill(activo.codigo);
  await recepcion.getByRole('button', { name: 'Continuar' }).click();
  await recepcion.getByLabel(/Estado físico/).fill('Nueva, en caja sellada');
  await recepcion.getByLabel(/Accesorios/).fill('Cargador y funda');
  await recepcion.getByLabel(/Fotos/).setInputFiles({
    name: 'recepcion.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await recepcion.getByRole('button', { name: 'Registrar recepción' }).click();
  const fila = page.locator('tr', { hasText: activo.codigo });
  await expect(fila).toContainText('Nueva, en caja sellada');
  await page.screenshot({ path: path.join(CAPTURAS, 'contrato-detalle.png'), fullPage: true });

  // HU-32: devolución al proveedor.
  await fila.getByRole('button', { name: 'Devolver al proveedor' }).click();
  const devolucion = page.getByRole('dialog', { name: /Devolución al proveedor/ });
  await devolucion.getByLabel(/Estado físico/).fill('Buen estado, restablecida de fábrica');
  await devolucion.getByLabel(/Accesorios/).fill('Cargador y funda');
  await devolucion.getByRole('button', { name: 'Registrar devolución' }).click();
  await expect(fila).toContainText('Devuelto al proveedor');

  await page.goto(`/admin/activos/${activo.id}`);
  await expect(page.getByText('Arrendamiento: recepción y devolución')).toBeVisible();
  await expect(page.getByText(/Devuelto al proveedor el/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Foto 1' })).toBeVisible();
});
