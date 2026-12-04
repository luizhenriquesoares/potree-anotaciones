import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';
import { validateAnnotationPatch, validateNewAnnotation, validateSceneId } from '../domain/annotation-validator.js';

/**
 * Casos de uso de anotaciones. Depende de abstracciones inyectadas
 * (repositorios, almacén, reloj, generador de ids, catálogo de escenas, logger),
 * no de SQLite, de Express ni de la configuración.
 *
 * Nota: añadir o quitar adjuntos no incrementa `version`. El control optimista
 * protege los campos de la anotación; los adjuntos se añaden o borran uno a uno
 * y no se sobrescriben entre sí.
 */
export class AnnotationService {
  #annotations;
  #attachments;
  #storage;
  #clock;
  #newId;
  #knownSceneIds;
  #logger;

  constructor({ annotationRepository, attachmentRepository, fileStorage, clock, idGenerator, sceneIds, logger }) {
    this.#annotations = annotationRepository;
    this.#attachments = attachmentRepository;
    this.#storage = fileStorage;
    this.#clock = clock;
    this.#newId = idGenerator;
    this.#knownSceneIds = new Set(sceneIds);
    this.#logger = logger;
  }

  list(sceneId) {
    const validSceneId = this.#requireKnownScene(validateSceneId(sceneId));
    const attachmentsByAnnotation = groupBy(this.#attachments.listByScene(validSceneId), 'annotationId');
    return this.#annotations
      .listByScene(validSceneId)
      .map((annotation) => ({ ...annotation, attachments: attachmentsByAnnotation.get(annotation.id) ?? [] }));
  }

  get(id) {
    const annotation = this.#annotations.findById(id);
    if (!annotation) throw new NotFoundError('La anotación no existe.');
    return { ...annotation, attachments: this.#attachments.listByAnnotation(id) };
  }

  create(input) {
    const data = validateNewAnnotation(input);
    this.#requireKnownScene(data.sceneId);
    const now = this.#clock();
    const annotation = { id: this.#newId(), ...data, version: 1, createdAt: now, updatedAt: now };
    this.#annotations.insert(annotation);
    return this.get(annotation.id);
  }

  /** Edición con control optimista: el cliente envía la versión que editó. */
  update(id, input) {
    const { version, patch } = validateAnnotationPatch(input);
    const current = this.#annotations.findById(id);
    if (!current) throw new NotFoundError('La anotación no existe.');
    if (Object.keys(patch).length === 0) return this.get(id); // sin cambios no hay nueva versión
    const updated = { ...current, ...patch, updatedAt: this.#clock() };
    const saved = this.#annotations.updateIfVersionMatches(updated, version);
    if (!saved) {
      throw new ConflictError('La anotación cambió desde que la abriste. Recarga y vuelve a intentarlo.', {
        current: this.get(id),
      });
    }
    return this.get(id);
  }

  /**
   * Borra la anotación y sus ficheros. Si falla el borrado de algún fichero, la
   * anotación ya no existe para el usuario: se registra el huérfano y no se propaga.
   */
  async delete(id) {
    const { attachments } = this.get(id);
    this.#annotations.delete(id); // ON DELETE CASCADE elimina los metadatos de adjuntos.
    const results = await Promise.allSettled(attachments.map(({ storageKey }) => this.#storage.remove(storageKey)));
    results
      .filter(({ status }) => status === 'rejected')
      .forEach(({ reason }) => this.#logger.warn(`Fichero huérfano tras borrar la anotación ${id}: ${reason.message}`));
  }

  #requireKnownScene(sceneId) {
    if (!this.#knownSceneIds.has(sceneId)) {
      throw new ValidationError('La escena no existe.', { sceneId: `Escenas válidas: ${[...this.#knownSceneIds].join(', ')}` });
    }
    return sceneId;
  }
}

function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) {
    const group = groups.get(item[key]) ?? [];
    group.push(item);
    groups.set(item[key], group);
  }
  return groups;
}
