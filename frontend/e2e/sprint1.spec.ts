/**
 * Flujos extremo a extremo del Sprint 1. Además de verificar, guardan capturas
 * de pantalla para el informe en docs/capturas/.
 */
import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const CONTRASENA = 'Altovalle2026*';
const CAPTURAS = path.join('..', 'docs', 'capturas');
const ARCHIVO_LEGACY = path.join('..', 'data', 'legacy', 'inventario_ti_2025.xlsx');

async function ingresar(
  page: Page,
  correo: string,
  contrasena = CONTRASENA,
  { esperarIngreso = true } = {},
) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(correo);
  await page.getByLabel('Contraseña').fill(contrasena);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  // Espera a que termine el inicio de sesión antes de navegar a otra página.
  if (esperarIngreso) await expect(page).not.toHaveURL(/\/login/);
}

async function salir(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/);
}

test('E2E-01 [HU-01][HU-08] importación del inventario heredado con el asistente de 3 pasos', async ({
  page,
}) => {
  await ingresar(page, 'tecnico1@altovalle.co');
  await expect(page.getByRole('heading', { name: /Hola,/ })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Menú principal' })
    .getByRole('link', { name: 'Importar inventario' })
    .click();

  await page.getByLabel('Archivo de inventario').setInputFiles(ARCHIVO_LEGACY);
  await page.getByRole('button', { name: 'Analizar archivo' }).click();

  const cifra = (etiqueta: string) =>
    page.locator('.tarjeta', { hasText: etiqueta }).locator('div').first();
  await expect(cifra('Filas leídas')).toHaveText('445');
  await expect(cifra('Se importarán')).toHaveText('436');
  await expect(cifra('Duplicadas (se descartan)')).toHaveText('9');
  await expect(cifra('Serie incompleta (revisión)')).toHaveText('23');
  await page.screenshot({
    path: path.join(CAPTURAS, 'importacion-1-analisis.png'),
    fullPage: true,
  });

  await page.getByRole('tab', { name: /Duplicadas/ }).click();
  await expect(page.getByText(/Misma serie que la fila/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Confirmar e importar 436 activos' }).click();
  await expect(page.getByText('Importación completada')).toBeVisible({ timeout: 60_000 });
  await expect(cifra('Importadas')).toHaveText('436');
  await expect(cifra('Marcadas para revisión')).toHaveText('23');
  await page.screenshot({ path: path.join(CAPTURAS, 'importacion-2-reporte.png'), fullPage: true });

  await page.getByRole('link', { name: 'Ir al listado de activos' }).click();
  await expect(page.getByText(/de 436/)).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'listado-activos.png') });
});

test('E2E-02 [HU-01][HU-06][HU-07] iniciar sesión, registrar un activo y encontrarlo en la búsqueda', async ({
  page,
}) => {
  await ingresar(page, 'admin@altovalle.co');
  await page.goto('/admin/activos/nuevo');

  await page.getByLabel('Categoría').selectOption({ label: 'Computador portátil (POR)' });
  await page.getByLabel('Marca').fill('Lenovo');
  await page.getByLabel('Modelo').fill('ThinkPad T14 Gen 4');
  await page.getByLabel('Serie').fill('pf-4x9k2m');
  await page.getByLabel('Sede').selectOption({ label: 'Rionegro' });
  await page.getByLabel('Área').selectOption({ label: 'Despachos' });
  await page.getByLabel('Valor de compra (COP)').fill('5200000');
  await page.getByLabel('Fecha de compra').fill('2026-08-10');
  await page.getByLabel('Fin de la garantía').fill('2029-08-10');
  await page.getByLabel('Procesador').fill('Intel Core i7-1355U');
  await page.getByLabel('Memoria RAM').fill('16 GB');
  await page.screenshot({ path: path.join(CAPTURAS, 'registrar-activo.png'), fullPage: true });
  await page.getByRole('button', { name: 'Registrar activo' }).click();

  const mensaje = page.getByText(/Activo registrado con el código ALT-POR-\d{4}\./);
  await expect(mensaje).toBeVisible();
  const codigo = (await mensaje.textContent())!.match(/ALT-POR-\d{4}/)![0];
  await expect(page.getByRole('heading', { name: codigo })).toBeVisible();
  await expect(page.getByText('PF4X9K2M')).toBeVisible(); // serie normalizada
  await expect(page.getByText('Disponible')).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'detalle-activo.png'), fullPage: true });

  // Búsqueda por serie escrita de otra forma.
  await page.goto('/admin/activos');
  await page.getByLabel('Buscar activos').fill('PF 4X9K2M');
  await expect(page.getByRole('link', { name: codigo })).toBeVisible();
  await expect(page.getByText(/1–1 de 1/)).toBeVisible();

  // La serie repetida se rechaza con un mensaje claro.
  await page.goto('/admin/activos/nuevo');
  await page.getByLabel('Categoría').selectOption({ label: 'Computador portátil (POR)' });
  await page.getByLabel('Marca').fill('Lenovo');
  await page.getByLabel('Modelo').fill('Otro');
  await page.getByLabel('Serie').fill('PF4X9K2M');
  await page.getByLabel('Sede').selectOption({ label: 'Rionegro' });
  await page.getByRole('button', { name: 'Registrar activo' }).click();
  await expect(
    page.getByText(`Ya existe un activo con la serie PF4X9K2M (${codigo}).`),
  ).toBeVisible();
});

test('E2E-03 [HU-04][HU-02] se registra una colaboradora, se le crea usuario y debe cambiar la contraseña temporal', async ({
  page,
}) => {
  await ingresar(page, 'admin@altovalle.co');

  // HU-04: registrar la colaboradora.
  await page.goto('/admin/colaboradores');
  await page.getByRole('button', { name: 'Nuevo colaborador' }).click();
  const formColaborador = page.getByRole('dialog', { name: 'Nuevo colaborador' });
  await formColaborador.getByLabel('Documento').fill('1037123456');
  await formColaborador.getByLabel('Cargo').fill('Analista de inventarios');
  await formColaborador.getByLabel('Nombres').fill('Paula Andrea');
  await formColaborador.getByLabel('Apellidos').fill('Restrepo Mejía');
  await formColaborador.getByLabel('Sede').selectOption({ label: 'Itagüí (sede principal)' });
  await formColaborador.getByLabel('Área').selectOption({ label: 'TI' });
  await formColaborador.getByRole('button', { name: 'Guardar' }).click();
  await expect(formColaborador).toBeHidden();
  await page.getByLabel('Buscar colaboradores').fill('paula restrepo');
  await expect(page.getByRole('cell', { name: /Paula Andrea Restrepo Mejía/ })).toBeVisible();
  await page.screenshot({ path: path.join(CAPTURAS, 'colaboradores.png') });

  // HU-02: crear su usuario.
  await page.goto('/admin/usuarios');
  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await dialogo.getByLabel('Colaborador').fill('Paula Restrepo');
  await page
    .getByRole('listbox')
    .getByRole('button', { name: /Paula Andrea Restrepo Mejía/ })
    .click();
  await dialogo.getByLabel('Correo de acceso').fill('paula.restrepo@altovalle.co');
  await dialogo.getByLabel('Rol').selectOption({ label: 'Técnico de soporte' });
  await dialogo.getByRole('button', { name: 'Guardar' }).click();

  const aviso = page.getByText(/Contraseña temporal de/);
  await expect(aviso).toBeVisible();
  const temporal = (await page.locator('code').textContent())!.trim();
  expect(temporal).toHaveLength(10);
  await page.screenshot({ path: path.join(CAPTURAS, 'usuarios-contrasena-temporal.png') });
  await salir(page);

  await ingresar(page, 'paula.restrepo@altovalle.co', temporal);
  await expect(page).toHaveURL(/cambiar-contrasena/);
  await page.getByLabel('Contraseña actual (temporal)').fill(temporal);
  await page.getByLabel(/^Nueva contraseña/).fill('NuevaClave2026');
  await page.getByLabel('Confirme la nueva contraseña').fill('NuevaClave2026');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('heading', { name: /Hola,/ })).toBeVisible();
});

test('E2E-04 [HU-01] credenciales inválidas muestran un mensaje genérico y el rol CONSULTA no ve acciones de edición', async ({
  page,
}) => {
  await ingresar(page, 'contabilidad@altovalle.co', 'equivocada1', { esperarIngreso: false });
  await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
  await page.screenshot({ path: path.join(CAPTURAS, 'login-error.png') });

  await ingresar(page, 'contabilidad@altovalle.co');
  await page.goto('/admin/activos');
  await expect(page.getByRole('heading', { name: 'Activos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar activo' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
  await page.goto('/admin/usuarios');
  await expect(page.getByText('Su rol no tiene permiso para ver esta sección.')).toBeVisible();
});
