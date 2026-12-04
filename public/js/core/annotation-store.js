/**
 * La anotación se creó, pero la subida de sus adjuntos falló.
 * Quien la reciba debe seguir trabajando sobre `annotationId` para no crear un duplicado.
 */
export class AttachmentUploadError extends Error {
  constructor(annotationId, cause) {
    super(`La anotación se guardó, pero no se pudieron subir los adjuntos: ${cause.message}`, { cause });
    this.annotationId = annotationId;
  }
}

/**
 * Estado de las anotaciones de la escena activa.
 * Es el único punto de verdad del cliente: la interfaz de gestión y el visor
 * no se conocen entre sí, ambos leen de aquí y reaccionan a sus eventos.
 *
 * Eventos (CustomEvent, datos en `detail`):
 *   reset     { annotations }   se cargó una escena
 *   added     { annotation }
 *   updated   { annotation }
 *   removed   { id }
 *   selected  { id | null }
 */
export class AnnotationStore extends EventTarget {
  #api;
  #annotations = new Map();
  #sceneId = null;
  #selectedId = null;

  constructor(api) {
    super();
    this.#api = api;
  }

  get sceneId() {
    return this.#sceneId;
  }

  get selectedId() {
    return this.#selectedId;
  }

  all() {
    return [...this.#annotations.values()];
  }

  find(id) {
    return this.#annotations.get(id) ?? null;
  }

  async loadScene(sceneId) {
    const annotations = await this.#api.list(sceneId);
    this.#sceneId = sceneId;
    this.#annotations = new Map(annotations.map((annotation) => [annotation.id, annotation]));
    this.#selectedId = null;
    this.#emit('reset', { annotations: this.all() });
  }

  async create({ name, description, position, camera }, files = []) {
    const created = await this.#api.create({ sceneId: this.#sceneId, name, description, position, camera });
    this.#put(created, 'added');
    if (files.length === 0) return created;
    try {
      await this.#uploadAndRefresh(created.id, files);
    } catch (error) {
      await this.#refreshQuietly(created.id);
      throw new AttachmentUploadError(created.id, error);
    }
    return this.find(created.id);
  }

  /**
   * Aplica cambios de campos y de adjuntos en un solo paso para la interfaz.
   * Son varias peticiones: si una falla, el store se vuelve a leer del servidor
   * antes de propagar el error, para que la interfaz no trabaje con datos viejos
   * (p. ej. reintentar el borrado de un adjunto que ya no existe).
   * `expectedVersion` es la versión que el usuario tenía delante al editar.
   * Lanza ApiError con isConflict si otro cliente editó la anotación antes.
   */
  async update(id, changes, { expectedVersion, filesToAdd = [], attachmentIdsToRemove = [] } = {}) {
    const version = expectedVersion ?? this.#requireAnnotation(id).version;
    try {
      if (Object.keys(changes).length > 0) {
        this.#put(await this.#api.update(id, version, changes), 'updated');
      }
      await Promise.all(attachmentIdsToRemove.map((attachmentId) => this.#api.removeAttachment(attachmentId)));
      if (filesToAdd.length > 0 || attachmentIdsToRemove.length > 0) {
        await this.#uploadAndRefresh(id, filesToAdd);
      }
    } catch (error) {
      await this.#refreshQuietly(id);
      throw error;
    }
    return this.find(id);
  }

  async remove(id) {
    await this.#api.remove(id);
    this.#annotations.delete(id);
    if (this.#selectedId === id) this.select(null);
    this.#emit('removed', { id });
  }

  /** Vuelve a leer una anotación del servidor (p. ej. tras un conflicto de versión). */
  async refresh(id) {
    this.#put(await this.#api.get(id), 'updated');
    return this.find(id);
  }

  select(id) {
    if (this.#selectedId === id) return;
    this.#selectedId = id;
    this.#emit('selected', { id });
  }

  async #refreshQuietly(id) {
    await this.refresh(id).catch(() => {}); // si tampoco se puede leer, el error original es el relevante
  }

  async #uploadAndRefresh(id, files) {
    if (files.length > 0) await this.#api.uploadAttachments(id, files);
    await this.refresh(id);
  }

  #put(annotation, eventType) {
    this.#annotations.set(annotation.id, annotation);
    this.#emit(eventType, { annotation });
  }

  #requireAnnotation(id) {
    const annotation = this.find(id);
    if (!annotation) throw new Error(`Anotación desconocida: ${id}`);
    return annotation;
  }

  #emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}
