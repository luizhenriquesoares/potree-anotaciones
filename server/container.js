import { randomUUID } from 'node:crypto';
import { AnnotationService } from './application/annotation-service.js';
import { AttachmentService } from './application/attachment-service.js';
import { openDatabase } from './infrastructure/database.js';
import { LocalFileStorage } from './infrastructure/local-file-storage.js';
import { SqliteAnnotationRepository } from './infrastructure/sqlite-annotation-repository.js';
import { SqliteAttachmentRepository } from './infrastructure/sqlite-attachment-repository.js';

/** Crea las dependencias concretas y las inyecta en los servicios (inversión de dependencias). */
export async function createContainer(config, { logger = console } = {}) {
  const db = openDatabase(config.databaseFile);
  const fileStorage = new LocalFileStorage(config.filesDir);
  await fileStorage.init();

  const dependencies = {
    annotationRepository: new SqliteAnnotationRepository(db),
    attachmentRepository: new SqliteAttachmentRepository(db),
    fileStorage,
    clock: () => new Date().toISOString(),
    idGenerator: randomUUID,
    sceneIds: config.scenes.map(({ id }) => id),
    logger,
  };

  return {
    annotationService: new AnnotationService(dependencies),
    attachmentService: new AttachmentService(dependencies),
    close: () => db.close(),
  };
}
