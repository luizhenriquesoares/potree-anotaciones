// Prueba de extremo a extremo con un navegador real (Playwright + Chromium, WebGL por software).
// Requiere `npm run setup` y `npx playwright install chromium`.
// Si ya tienes un Chromium instalado, puedes indicarlo con CHROMIUM_PATH.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright';
import { loadConfig } from '../server/config.js';
import { createContainer } from '../server/container.js';
import { createApp } from '../server/http/create-app.js';
import { PNG_1x1 } from '../test/helpers.js';

describe('flujo completo en el navegador', () => {
  let server; let container; let browser; let page; let baseUrl; let dataDir;
  const fixtures = {};

  before(async () => {
    dataDir = mkdtempSync(join(tmpdir(), 'anotaciones-e2e-'));
    fixtures.image = join(dataDir, 'foto.png');
    fixtures.document = join(dataDir, 'informe.txt');
    writeFileSync(fixtures.image, PNG_1x1);
    writeFileSync(fixtures.document, 'informe de inspección');

    const config = loadConfig({ DATA_DIR: dataDir });
    container = await createContainer(config);
    server = await new Promise((resolve) => {
      const instance = createApp({ ...container, config }).listen(0, '127.0.0.1', () => resolve(instance));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  });

  after(async () => {
    await browser?.close();
    await new Promise((resolve) => server?.close(resolve));
    container?.close();
    rmSync(dataDir, { recursive: true, force: true });
  });

  const openViewer = async () => {
    await page.goto(baseUrl);
    // Espera a que Potree haya cargado nodos visibles de la nube: sin ellos el clic no encuentra puntos.
    await page.waitForFunction(() => {
      const pointcloud = window.__annotationApp?.viewer.scene.pointclouds[0];
      return pointcloud?.visibleNodes.length > 0;
    });
  };

  const clickCloudCenter = async () => {
    const box = await page.evaluate(() => { const r = window.__annotationApp.viewer.renderer.domElement.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  /** Títulos de las anotaciones en el árbol «Escena» de la barra lateral de Potree. */
  const sidebarTreeTitles = () => page.evaluate(() => window.$('#jstree_scene').jstree().get_json('annotations')
    .children.map(({ id }) => document.getElementById(`${id}_anchor`).textContent));

  const label3d = (text) => page.locator('.annotation .annotation-label', { hasText: text });

  // Un único escenario con pasos con nombre: cada paso usa el estado del anterior,
  // y así queda explícito en lugar de esconderse en tests aparentemente independientes.
  it('ciclo de vida completo de una anotación', async (t) => {
    await t.test('crea una anotación con clic sobre la nube, adjuntos incluidos', async () => {
      await openViewer();
      await page.getByRole('button', { name: 'Nueva anotación' }).click();
      await clickCloudCenter();
      await page.waitForSelector('#annotation-name');
      assert.equal(await page.locator('.annotation-draft').count(), 1, 'el punto elegido se marca mientras se rellena el formulario');

      await page.fill('#annotation-name', 'Cabeza <b>del</b> león');
      await page.fill('#annotation-description', 'Detalle de la melena');
      await page.setInputFiles('[data-testid=attachment-input]', [fixtures.image, fixtures.document]);
      await page.getByRole('button', { name: 'Crear anotación' }).click();

      await page.waitForSelector('.annotation-row');
      assert.deepEqual(await page.locator('.item-name').allTextContents(), ['Cabeza <b>del</b> león']);
      assert.equal(await label3d('Cabeza').textContent(), 'Cabeza <b>del</b> león', 'el título se muestra como texto, no como HTML');
      assert.equal(await page.locator('.annotation-label b').count(), 0);
      assert.deepEqual(await sidebarTreeTitles(), ['Cabeza <b>del</b> león'], 'también en la barra lateral de Potree');
    });

    await t.test('convive con la barra lateral del visor básico de Potree', async () => {
      assert.ok(await page.locator('#potree_sidebar_container #menu_tools').isVisible());
    });

    await t.test('persiste tras recargar y muestra la imagen adjunta', async () => {
      await openViewer();
      await page.waitForSelector('.annotation-row');

      // Seleccionar despliega el detalle: la imagen se ve sin entrar en edición.
      await page.locator('.row-summary').click();
      await page.locator('.gallery-thumb').click();
      await page.waitForSelector('dialog.lightbox[open]');
      await page.keyboard.press('Escape');

      await page.locator('.annotation-row').getByRole('button', { name: 'Editar' }).click();
      assert.equal(await page.locator('.thumbnail img').count(), 1);
      assert.equal(await page.locator('.file-list a').textContent(), 'informe.txt');

      await page.locator('.thumbnail img').click();
      await page.waitForSelector('dialog.lightbox[open]');
      await page.keyboard.press('Escape');
    });

    await t.test('edita el nombre y lo refleja en la lista y en la escena 3D', async () => {
      await page.fill('#annotation-name', 'Cabeza editada');
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await page.waitForSelector('.item-name:text("Cabeza editada")');
      assert.equal(await label3d('Cabeza editada').count(), 1);
      assert.deepEqual(await sidebarTreeTitles(), ['Cabeza editada']);
    });

    await t.test('elimina la anotación de la lista y de la escena', async () => {
      await page.locator('.annotation-row').getByRole('button', { name: 'Eliminar' }).click();
      await page.click('[data-testid=confirm-accept]');
      await page.waitForSelector('.list-body .empty');
      assert.equal(await label3d('Cabeza').count(), 0);
      assert.deepEqual(await sidebarTreeTitles(), [], 'el árbol de Potree no conserva la anotación borrada');
    });
  });
});
