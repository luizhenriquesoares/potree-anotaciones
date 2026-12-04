import { NotFoundError, ValidationError } from '../domain/errors.js';
import { SIGNATURE_BYTES, detectFileType } from '../domain/file-type.js';

const GENERIC_MIME_TYPE = 'application/octet-stream';

/** Casos de uso de adjuntos: añadir, leer y borrar ficheros e imágenes de una anotación. */
export class AttachmentService {
  #annotations;
  #attachments;
  #storage;
  #clock;
  #newId;
  #logger;

  constructor({ annotationRepository, attachmentRepository, fileStorage, clock, idGenerator, logger }) {
    this.#logger = logger;
    this.#annotations = annotationRepository;
    this.#attachments = attachmentRepository;
    this.#storage = fileStorage;
    this.#clock = clock;
    this.#newId = idGenerator;
  }

  /**
   * @param {string} annotationId
   * @param {{tempPath: string, originalName: string, sizeBytes: number}[]} uploads
   */
  async addAll(annotationId, uploads) {
    if (!this.#annotations.findById(annotationId)) {
      await Promise.all(uploads.map(({ tempPath }) => this.#storage.discardTempFile(tempPath)));
      throw new NotFoundError('La anotación no existe.');
    }
    if (uploads.length === 0) throw new ValidationError('No se ha enviado ningún fichero.', { files: 'Obligatorio.' });
    const created = [];
    try {
      for (const upload of uploads) {
        created.push(await this.#add(annotationId, upload));
      }
    } finally {
      // Si una subida falla, los temporales que aún no se procesaron no deben quedarse en disco.
      const pending = uploads.slice(created.length);
      await Promise.all(pending.map(({ tempPath }) => this.#storage.discardTempFile(tempPath)));
    }
    return created;
  }

  get(id) {
    const attachment = this.#attachments.findById(id);
    if (!attachment) throw new NotFoundError('El adjunto no existe.');
    return attachment;
  }

  openContent(id) {
    const attachment = this.get(id);
    return { attachment, stream: this.#storage.openReadStream(attachment.storageKey) };
  }

  /** Igual que al borrar una anotación: si el fichero no se puede borrar, se registra el huérfano y no se propaga. */
  async delete(id) {
    const attachment = this.get(id);
    this.#attachments.delete(id);
    try {
      await this.#storage.remove(attachment.storageKey);
    } catch (error) {
      this.#logger.warn(`Fichero huérfano tras borrar el adjunto ${id}: ${error.message}`);
    }
  }

  async #add(annotationId, { tempPath, originalName, sizeBytes }) {
    const header = await this.#storage.readHeader(tempPath, SIGNATURE_BYTES);
    const { kind, mimeType } = detectFileType(header);
    const storageKey = await this.#storage.adoptTempFile(tempPath);
    const attachment = {
      id: this.#newId(),
      annotationId,
      kind,
      originalName: sanitizeFileName(originalName),
      mimeType: mimeType ?? GENERIC_MIME_TYPE,
      sizeBytes,
      storageKey,
      createdAt: this.#clock(),
    };
    try {
      this.#attachments.insert(attachment);
    } catch (error) {
      await this.#storage.remove(storageKey);
      throw error;
    }
    return attachment;
  }
}

/** Quita rutas y caracteres de control; el nombre solo se usa para mostrar y descargar. */
function sanitizeFileName(name) {
  const baseName = String(name ?? '').split(/[\\/]/).pop();
  const clean = baseName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 255);
  return clean || 'fichero';
}
