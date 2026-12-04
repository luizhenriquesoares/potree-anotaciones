import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { PNG_1x1, createTempDataDir, startTestServer } from './helpers.js';

const validAnnotation = {
  sceneId: 'lion_takanawa',
  name: 'Ojo izquierdo',
  description: 'Detalle del ojo',
  position: { x: 1.5, y: -0.25, z: 4 },
  camera: { position: { x: 5, y: 5, z: 8 }, target: { x: 1.5, y: -0.25, z: 4 } },
};

describe('API de anotaciones', () => {
  let api;
  before(async () => { api = await startTestServer(); });
  after(async () => { await api.stop(); });

  const request = (path, options = {}) => fetch(`${api.baseUrl}${path}`, options);
  const sendJson = (path, method, body) => request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const createAnnotation = async (overrides = {}) => {
    const response = await sendJson('/api/annotations', 'POST', { ...validAnnotation, ...overrides });
    assert.equal(response.status, 201);
    return response.json();
  };
  const upload = (annotationId, files) => {
    const form = new FormData();
    for (const { name, content, type } of files) form.append('files', new Blob([content], { type }), name);
    return request(`/api/annotations/${annotationId}/attachments`, { method: 'POST', body: form });
  };

  it('crea una anotación y la lista por escena', async () => {
    const created = await createAnnotation();
    assert.equal(created.name, 'Ojo izquierdo');
    assert.equal(created.version, 1);
    assert.deepEqual(created.attachments, []);

    const list = await (await request('/api/annotations?sceneId=lion_takanawa')).json();
    assert.ok(list.some(({ id }) => id === created.id));

    const otherScene = await (await request('/api/annotations?sceneId=vol_total')).json();
    assert.ok(!otherScene.some(({ id }) => id === created.id));
  });

  it('exige nombre y posición válidos', async () => {
    const response = await sendJson('/api/annotations', 'POST', { ...validAnnotation, name: '   ', position: { x: 1 } });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.ok(body.details.name);
    assert.ok(body.details.position);
  });

  it('rechaza un sceneId ausente al listar', async () => {
    assert.equal((await request('/api/annotations')).status, 400);
  });

  it('edita con control de versión y detecta conflictos', async () => {
    const created = await createAnnotation();

    const first = await sendJson(`/api/annotations/${created.id}`, 'PATCH', { version: 1, name: 'Renombrada' });
    assert.equal(first.status, 200);
    const updated = await first.json();
    assert.equal(updated.name, 'Renombrada');
    assert.equal(updated.version, 2);
    assert.equal(updated.description, validAnnotation.description, 'los campos no enviados se conservan');

    const stale = await sendJson(`/api/annotations/${created.id}`, 'PATCH', { version: 1, name: 'Tarde' });
    assert.equal(stale.status, 409);
    assert.equal((await stale.json()).details.current.name, 'Renombrada');
  });

  it('devuelve 404 para una anotación inexistente', async () => {
    assert.equal((await request('/api/annotations/no-existe')).status, 404);
    assert.equal((await sendJson('/api/annotations/no-existe', 'PATCH', { version: 1 })).status, 404);
  });

  it('sube una imagen y un fichero, y los sirve de forma segura', async () => {
    const created = await createAnnotation();
    const response = await upload(created.id, [
      { name: 'foto.png', content: PNG_1x1, type: 'image/png' },
      { name: 'informe técnico.html', content: '<script>alert(1)</script>', type: 'text/html' },
    ]);
    assert.equal(response.status, 201);
    const [image, file] = await response.json();

    assert.equal(image.kind, 'image');
    assert.equal(image.mimeType, 'image/png');
    assert.equal(file.kind, 'file');
    assert.equal(file.originalName, 'informe técnico.html');
    assert.equal(file.storageKey, undefined, 'no expone detalles internos');

    const imageResponse = await request(image.url);
    assert.equal(imageResponse.headers.get('content-type'), 'image/png');
    assert.match(imageResponse.headers.get('content-disposition'), /^inline/);
    assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()), PNG_1x1);

    const fileResponse = await request(file.url);
    assert.equal(fileResponse.headers.get('content-type'), 'application/octet-stream');
    assert.match(fileResponse.headers.get('content-disposition'), /^attachment/);
    assert.equal(fileResponse.headers.get('x-content-type-options'), 'nosniff');
  });

  it('no trata como imagen un fichero que solo lo dice en la extensión', async () => {
    const created = await createAnnotation();
    const response = await upload(created.id, [{ name: 'falsa.png', content: '<svg onload=alert(1)>', type: 'image/png' }]);
    const [attachment] = await response.json();
    assert.equal(attachment.kind, 'file');
  });

  it('rechaza ficheros por encima del límite', async () => {
    const created = await createAnnotation();
    const response = await upload(created.id, [{ name: 'grande.bin', content: Buffer.alloc(1024 * 1024 + 1), type: 'application/octet-stream' }]);
    assert.equal(response.status, 413);
  });

  it('borra un adjunto y, al borrar la anotación, también sus ficheros', async () => {
    const created = await createAnnotation();
    const [first, second] = await (await upload(created.id, [
      { name: 'a.png', content: PNG_1x1, type: 'image/png' },
      { name: 'b.txt', content: 'hola', type: 'text/plain' },
    ])).json();

    assert.equal((await request(`/api/attachments/${first.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await request(first.url)).status, 404);

    assert.equal((await request(`/api/annotations/${created.id}`, { method: 'DELETE' })).status, 204);
    assert.equal((await request(`/api/annotations/${created.id}`)).status, 404);
    assert.equal((await request(second.url)).status, 404);
  });

  it('rechaza escenas que no están en el catálogo', async () => {
    const response = await sendJson('/api/annotations', 'POST', { ...validAnnotation, sceneId: 'inventada' });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).details.sceneId);
    assert.equal((await request('/api/annotations?sceneId=inventada')).status, 400);
  });

  it('expone los límites de validación para el cliente', async () => {
    const { limits } = await (await request('/api/config')).json();
    assert.equal(limits.nameMaxLength, 120);
    assert.equal(limits.maxFileSizeBytes, 1024 * 1024);
  });
});

describe('persistencia entre sesiones', () => {
  it('conserva anotaciones y adjuntos al reiniciar el servidor', async () => {
    const dataDir = createTempDataDir();
    try {
      const first = await startTestServer({ dataDir });
      const created = await (await fetch(`${first.baseUrl}/api/annotations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validAnnotation, name: 'Persistente' }),
      })).json();
      const form = new FormData();
      form.append('files', new Blob([PNG_1x1], { type: 'image/png' }), 'foto.png');
      await fetch(`${first.baseUrl}/api/annotations/${created.id}/attachments`, { method: 'POST', body: form });
      await first.stop();

      const second = await startTestServer({ dataDir });
      const [restored] = await (await fetch(`${second.baseUrl}/api/annotations?sceneId=lion_takanawa`)).json();
      assert.equal(restored.name, 'Persistente');
      assert.equal(restored.attachments.length, 1);
      const image = await fetch(`${second.baseUrl}${restored.attachments[0].url}`);
      assert.deepEqual(Buffer.from(await image.arrayBuffer()), PNG_1x1);
      await second.stop();
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  });
});
