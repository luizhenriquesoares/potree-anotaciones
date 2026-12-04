import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { AnnotationService } from '../server/application/annotation-service.js';
import { AttachmentService } from '../server/application/attachment-service.js';
import { ConflictError } from '../server/domain/errors.js';
import { openDatabase } from '../server/infrastructure/database.js';
import { LocalFileStorage } from '../server/infrastructure/local-file-storage.js';
import { SqliteAnnotationRepository } from '../server/infrastructure/sqlite-annotation-repository.js';
import { SqliteAttachmentRepository } from '../server/infrastructure/sqlite-attachment-repository.js';
import { PNG_1x1, createTempDataDir } from './helpers.js';

/**
 * Servicios con SQLite real en memoria (prueba el SQL de verdad) y dobles para
 * lo que SQLite no puede provocar: reloj e ids deterministas y un almacén que falla.
 */
describe('servicios de aplicación', () => {
  let db; let dataDir; let storage; let warnings; let annotations; let attachments;

  const sequentialIds = () => {
    let next = 0;
    return () => `id-${++next}`;
  };

  beforeEach(async () => {
    db = openDatabase(':memory:');
    dataDir = createTempDataDir();
    storage = new LocalFileStorage(join(dataDir, 'files'));
    await storage.init();
    warnings = [];
    const dependencies = {
      annotationRepository: new SqliteAnnotationRepository(db),
      attachmentRepository: new SqliteAttachmentRepository(db),
      fileStorage: storage,
      clock: () => '2026-01-01T00:00:00.000Z',
      idGenerator: sequentialIds(),
      sceneIds: ['demo'],
      logger: { warn: (message) => warnings.push(message) },
    };
    annotations = new AnnotationService(dependencies);
    attachments = new AttachmentService(dependencies);
  });

  afterEach(() => db.close());

  const newAnnotation = () => annotations.create({ sceneId: 'demo', name: 'A', position: { x: 0, y: 0, z: 0 } });
  const tempFile = (name, content) => {
    const path = join(dataDir, name);
    writeFileSync(path, content);
    return { tempPath: path, originalName: name, sizeBytes: content.length };
  };

  it('usa el reloj y el generador de ids inyectados', () => {
    const created = newAnnotation();
    assert.equal(created.id, 'id-1');
    assert.equal(created.createdAt, '2026-01-01T00:00:00.000Z');
  });

  it('detecta una edición con versión antigua', () => {
    const { id } = newAnnotation();
    annotations.update(id, { version: 1, name: 'B' });
    assert.throws(() => annotations.update(id, { version: 1, name: 'C' }), ConflictError);
  });

  it('descarta los temporales pendientes si falla una subida intermedia', async () => {
    const { id } = newAnnotation();
    const uploads = [tempFile('a.png', PNG_1x1), tempFile('b.txt', Buffer.from('b')), tempFile('c.txt', Buffer.from('c'))];
    const discarded = [];
    const originalAdopt = storage.adoptTempFile.bind(storage);
    let calls = 0;
    storage.adoptTempFile = async (path) => {
      if (++calls === 2) throw new Error('disco lleno');
      return originalAdopt(path);
    };
    const originalDiscard = storage.discardTempFile.bind(storage);
    storage.discardTempFile = async (path) => {
      discarded.push(path);
      return originalDiscard(path);
    };

    await assert.rejects(attachments.addAll(id, uploads), /disco lleno/);
    assert.deepEqual(discarded, [uploads[1].tempPath, uploads[2].tempPath]);
    assert.equal(annotations.get(id).attachments.length, 1, 'el primer adjunto sí se guardó');
  });

  it('borra el adjunto aunque falle el borrado de su fichero, y lo registra', async () => {
    const { id } = newAnnotation();
    const [attachment] = await attachments.addAll(id, [tempFile('a.png', PNG_1x1)]);
    storage.remove = async () => { throw new Error('permiso denegado'); };

    await attachments.delete(attachment.id);
    assert.equal(annotations.get(id).attachments.length, 0);
    assert.equal(warnings.length, 1);
  });

  it('borra la anotación aunque falle el borrado de un fichero, y lo registra', async () => {
    const { id } = newAnnotation();
    await attachments.addAll(id, [tempFile('a.png', PNG_1x1)]);
    storage.remove = async () => { throw new Error('permiso denegado'); };

    await annotations.delete(id);
    assert.throws(() => annotations.get(id));
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /permiso denegado/);
  });
});
