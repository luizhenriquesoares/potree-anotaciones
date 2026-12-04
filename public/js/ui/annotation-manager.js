import { changedFields } from '../core/changed-fields.js';
import { AnnotationFormView } from './annotation-form-view.js';
import { AnnotationListView } from './annotation-list-view.js';
import { h } from './dom.js';
import { icon } from './icons.js';

/**
 * Controlador de la interfaz de gestión.
 * Depende solo de:
 *  - store:      estado y operaciones de anotaciones (AnnotationStore);
 *  - viewerPort: puerto mínimo hacia el visor { pickPoint, getCurrentView, showDraft, clearDraft }.
 * No importa nada de Potree; podría montarse sobre otro visor que ofrezca el mismo puerto.
 */
export class AnnotationManager {
  #root;
  #store;
  #viewerPort;
  #limits;
  #lightbox;
  #toast;
  #confirm;
  #listView;
  #form = null;
  #pickingAbort = null;
  #pickingView;

  constructor({ root, store, viewerPort, limits, lightbox, toast, confirm }) {
    this.#root = root;
    this.#store = store;
    this.#viewerPort = viewerPort;
    this.#limits = limits;
    this.#lightbox = lightbox;
    this.#toast = toast;
    this.#confirm = confirm;
    this.#pickingView = h('section', { class: 'picking-view', role: 'status' },
      h('div', { class: 'picking-icon' }, icon('target', 30)),
      h('h2', {}, 'Elige el punto'),
      h('p', {}, 'Haz clic sobre la nube para situar la anotación. Puedes seguir moviendo la cámara arrastrando.'),
      h('button', { type: 'button', class: 'btn', onClick: () => this.#cancelPicking() }, 'Cancelar', h('kbd', {}, 'Esc')),
    );
    this.#listView = new AnnotationListView({
      onCreate: () => this.#startCreate(),
      onSelect: (id) => this.#store.select(id),
      onEdit: (id) => this.#openEdit(id),
      onDelete: (id) => this.#delete(id),
    }, lightbox);

    for (const type of ['reset', 'added', 'updated', 'removed', 'selected']) {
      store.addEventListener(type, () => this.#renderList());
    }
    this.#showList();
  }

  async #startCreate() {
    this.#closeForm();
    const position = await this.#pickPosition();
    if (!position) return this.#showList();
    this.#openForm({
      mode: 'create',
      initial: { position, camera: this.#viewerPort.getCurrentView() },
      onSubmit: ({ fields, filesToAdd }) => this.#store.create(fields, filesToAdd),
      onPartialFailure: (error) => this.#continueEditing(error.annotationId, error.message),
      successMessage: 'Anotación creada.',
    });
    this.#viewerPort.showDraft(position); // después de abrir: abrir un formulario limpia el borrador anterior
  }

  #openEdit(id) {
    const annotation = this.#store.find(id);
    if (!annotation) return;
    this.#store.select(id);
    this.#openForm({
      mode: 'edit',
      initial: annotation,
      onSubmit: ({ fields, filesToAdd, attachmentIdsToRemove }) =>
        // La versión es la que se mostró al abrir el formulario, no la que tenga el store al guardar:
        // si otra sesión editó entretanto, el servidor debe responder 409.
        this.#store.update(id, changedFields(annotation, fields), {
          expectedVersion: annotation.version, filesToAdd, attachmentIdsToRemove,
        }),
      onConflict: () => this.#continueEditing(id, 'Otra sesión modificó esta anotación. Se han cargado sus datos actuales; revisa y vuelve a guardar.'),
      onPartialFailure: (error) => this.#continueEditing(id, error.message),
      successMessage: 'Cambios guardados.',
    });
  }

  #openForm({ mode, initial, onSubmit, onConflict, onPartialFailure, successMessage }) {
    this.#closeForm();
    const form = new AnnotationFormView({
      mode,
      initial,
      limits: this.#limits,
      lightbox: this.#lightbox,
      callbacks: {
        onCancel: () => this.#showList(),
        onCaptureView: () => this.#viewerPort.getCurrentView(),
        onRelocate: async (formView) => {
          const position = await this.#pickPosition();
          if (!position) return;
          formView.setPosition(position);
          this.#viewerPort.showDraft(position);
        },
        onSubmit: async (values) => {
          form.setBusy(true);
          try {
            const saved = await onSubmit(values);
            this.#toast.success(successMessage);
            if (this.#form !== form) return; // el usuario ya está en otra vista
            this.#showList();
            this.#store.select(saved.id);
          } catch (error) {
            if (this.#form !== form) return this.#toast.error(error.message);
            form.setBusy(false);
            this.#handleSaveError(error, { form, mode, onConflict, onPartialFailure });
          }
        },
      },
    });
    this.#form = form;
    this.#root.replaceChildren(form.element);
    form.focus();
  }

  #handleSaveError(error, { form, mode, onConflict, onPartialFailure }) {
    if (error.isConflict && onConflict) return onConflict();
    // Un 400 es un error en los datos del formulario: se muestra sin perder lo escrito.
    const isPartialFailure = error.annotationId || (mode === 'edit' && error.status !== 400);
    if (isPartialFailure) return onPartialFailure(error);
    return form.showError(error.message);
  }

  /**
   * Tras un conflicto o un fallo a medias, reabre la edición con los datos que hay
   * en el servidor, para que el reintento parta del estado real y no repita lo ya hecho.
   */
  async #continueEditing(id, message) {
    await this.#store.refresh(id).catch(() => {});
    this.#openEdit(id);
    this.#form?.showError(message);
  }

  async #delete(id) {
    const annotation = this.#store.find(id);
    if (!annotation) return;
    const confirmed = await this.#confirm.ask(`¿Eliminar «${annotation.name}» y sus ${annotation.attachments.length} adjuntos?`);
    if (!confirmed) return;
    try {
      await this.#store.remove(id);
      this.#toast.success('Anotación eliminada.');
    } catch (error) {
      this.#toast.error(error.message);
    }
  }

  async #pickPosition() {
    this.#cancelPicking();
    this.#pickingAbort = new AbortController();
    const previousView = [...this.#root.children];
    this.#root.replaceChildren(this.#pickingView);
    const position = await this.#viewerPort.pickPoint({ signal: this.#pickingAbort.signal });
    this.#pickingAbort = null;
    // Si entretanto se mostró otra vista (p. ej. se cerró el formulario), no se restaura la anterior.
    const stillPicking = this.#root.firstElementChild === this.#pickingView;
    if (!stillPicking) return null;
    this.#root.replaceChildren(...previousView);
    return position;
  }

  #cancelPicking() {
    this.#pickingAbort?.abort();
  }

  #showList() {
    this.#closeForm();
    this.#root.replaceChildren(this.#listView.element);
    this.#renderList();
  }

  #closeForm() {
    this.#cancelPicking();
    this.#viewerPort.clearDraft();
    this.#form?.dispose();
    this.#form = null;
  }

  #renderList() {
    this.#listView.render(this.#store.all(), this.#store.selectedId);
  }
}
