import { ConflictError, NotFoundError } from '../domain/errors.js';
import { validateAnnotationPatch, validateNewAnnotation, validateSceneId } from '../domain/annotation-validator.js';

/**
 * Casos de uso de anotaciones. Depende de abstracciones inyectadas
 * (repositorios, almacén, reloj, generador de ids), no de SQLite ni de Express.
 */
export class AnnotationService {
  #annotations;
  #attachments;
  #storage;
  #clock;
  #newId;

  constructor({ annotationRepository, attachmentRepository, fileStorage, clock, idGenerator }) {
    this.#annotations = annotationRepository;
    this.#attachments = attachmentRepository;
    this.#storage = fileStorage;
    this.#clock = clock;
    this.#newId = idGenerator;
  }

  list(sceneId) {
    const validSceneId = validateSceneId(sceneId);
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
    const now = this.#clock();
    const annotation = { id: this.#newId(), ...data, version: 1, createdAt: now, updatedAt: now };
    this.#annotations.insert(annotation);
    return this.get(annotation.id);
  }

  /** Edición con control optimista: el cliente envía la versión que editó. */
  update(id, input) {
    const { version, patch } = validateAnnotationPatch(input);
    const current = this.get(id);
    const updated = { ...current, ...patch };
    const saved = this.#annotations.updateIfVersionMatches(updated, version, this.#clock());
    if (!saved) {
      throw new ConflictError('La anotación cambió desde que la abriste. Recarga y vuelve a intentarlo.', {
        current: this.get(id),
      });
    }
    return this.get(id);
  }

  async delete(id) {
    const { attachments } = this.get(id);
    this.#annotations.delete(id); // ON DELETE CASCADE elimina los metadatos de adjuntos.
    await Promise.all(attachments.map(({ storageKey }) => this.#storage.remove(storageKey)));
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
