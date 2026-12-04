import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { AnnotationStore, AttachmentUploadError } from '../public/js/core/annotation-store.js';
import { changedFields } from '../public/js/core/changed-fields.js';

/** API falsa en memoria con el mismo contrato que AnnotationApi. */
class FakeApi {
  annotations = new Map();
  calls = [];
  failUpload = false;
  #nextId = 1;

  async list(sceneId) { return [...this.annotations.values()].filter((a) => a.sceneId === sceneId); }
  async get(id) { return structuredClone(this.annotations.get(id)); }
  async create(data) {
    this.calls.push('create');
    const annotation = { id: `a${this.#nextId++}`, ...data, version: 1, attachments: [] };
    this.annotations.set(annotation.id, annotation);
    return structuredClone(annotation);
  }
  async update(id, version, changes) {
    this.calls.push('update');
    if (version !== this.annotations.get(id).version) throw Object.assign(new Error('409'), { isConflict: true });
    const annotation = { ...this.annotations.get(id), ...changes, version: version + 1 };
    this.annotations.set(id, annotation);
    return structuredClone(annotation);
  }
  async remove(id) { this.annotations.delete(id); }
  async uploadAttachments(id, files) {
    this.calls.push('upload');
    if (this.failUpload) throw new Error('413');
    const annotation = this.annotations.get(id);
    annotation.attachments.push(...files.map((file, index) => ({ id: `f${index}`, kind: 'file', originalName: file.name })));
  }
  async removeAttachment(attachmentId) {
    this.calls.push(`removeAttachment:${attachmentId}`);
    for (const annotation of this.annotations.values()) {
      annotation.attachments = annotation.attachments.filter(({ id }) => id !== attachmentId);
    }
  }
}

describe('AnnotationStore', () => {
  let api; let store; let events;

  beforeEach(async () => {
    api = new FakeApi();
    store = new AnnotationStore(api);
    events = [];
    for (const type of ['reset', 'added', 'updated', 'removed', 'selected']) {
      store.addEventListener(type, () => events.push(type));
    }
    await store.loadScene('demo');
  });

  const fields = { name: 'Pilar', description: '', position: { x: 0, y: 0, z: 0 }, camera: null };

  it('emite eventos que el visor y la interfaz usan para sincronizarse', async () => {
    const created = await store.create(fields);
    store.select(created.id);
    await store.remove(created.id);
    assert.deepEqual(events, ['reset', 'added', 'selected', 'selected', 'removed']);
  });

  it('si falla la subida al crear, informa del id creado para no duplicar', async () => {
    api.failUpload = true;
    const error = await store.create(fields, [{ name: 'a.txt' }]).catch((e) => e);
    assert.ok(error instanceof AttachmentUploadError);
    assert.equal(error.annotationId, 'a1');
    assert.ok(store.find('a1'), 'la anotación creada sigue en el store');
    assert.deepEqual(api.calls, ['create', 'upload']);
  });

  it('si falla la edición a medias, relee del servidor antes de propagar el error', async () => {
    const created = await store.create(fields, [{ name: 'viejo.txt' }]);
    const [attachment] = store.find(created.id).attachments;
    api.failUpload = true;

    await assert.rejects(store.update(created.id, {}, { attachmentIdsToRemove: [attachment.id], filesToAdd: [{ name: 'nuevo.txt' }] }));
    assert.equal(store.find(created.id).attachments.length, 0, 'el store refleja el borrado ya hecho');
  });

  it('usa la versión que el usuario tenía delante, no la del store al guardar', async () => {
    const created = await store.create(fields);
    api.annotations.get(created.id).version = 2; // otra sesión editó
    await store.refresh(created.id);            // y el store ya lo sabe

    const error = await store.update(created.id, { name: 'Tarde' }, { expectedVersion: created.version }).catch((e) => e);
    assert.equal(error.isConflict, true);
  });

  it('envía la versión que tenía al editar', async () => {
    const created = await store.create(fields);
    const updated = await store.update(created.id, { name: 'Otro' });
    assert.equal(updated.version, 2);
  });
});

describe('changedFields', () => {
  it('devuelve solo los campos modificados, comparando objetos por valor', () => {
    const original = { name: 'A', description: '', position: { x: 1, y: 2, z: 3 }, camera: null };
    const edited = { name: 'A', description: 'nueva', position: { x: 1, y: 2, z: 3 }, camera: null };
    assert.deepEqual(changedFields(original, edited), { description: 'nueva' });
  });
});
