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
    if (files.length > 0) await this.#uploadAndRefresh(created.id, files);
    return this.find(created.id);
  }

  /**
   * Aplica cambios de campos y de adjuntos en un solo paso para la interfaz.
   * Lanza ApiError con isConflict si otro cliente editó la anotación antes.
   */
  async update(id, changes, { filesToAdd = [], attachmentIdsToRemove = [] } = {}) {
    const current = this.#requireAnnotation(id);
    if (Object.keys(changes).length > 0) {
      this.#put(await this.#api.update(id, current.version, changes), 'updated');
    }
    await Promise.all(attachmentIdsToRemove.map((attachmentId) => this.#api.removeAttachment(attachmentId)));
    if (filesToAdd.length > 0 || attachmentIdsToRemove.length > 0) {
      await this.#uploadAndRefresh(id, filesToAdd);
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
