import { AnnotationFormView } from './annotation-form-view.js';
import { AnnotationListView } from './annotation-list-view.js';
import { h } from './dom.js';

/**
 * Controlador de la interfaz de gestión.
 * Depende solo de:
 *  - store:  estado y operaciones de anotaciones (AnnotationStore);
 *  - picker: puerto mínimo hacia el visor { pickPoint, getCurrentView, showDraft, clearDraft }.
 * No importa nada de Potree; podría montarse sobre otro visor que ofrezca el mismo puerto.
 */
export class AnnotationManager {
  #root;
  #store;
  #picker;
  #lightbox;
  #toast;
  #confirm;
  #listView;
  #form = null;
  #pickingAbort = null;
  #banner;

  constructor({ root, store, picker, lightbox, toast, confirm }) {
    this.#root = root;
    this.#store = store;
    this.#picker = picker;
    this.#lightbox = lightbox;
    this.#toast = toast;
    this.#confirm = confirm;
    this.#banner = h('div', { class: 'picking-banner', role: 'status', hidden: true },
      h('span', {}, 'Haz clic sobre la nube para situar la anotación. '),
      h('button', { type: 'button', class: 'btn btn-small', onClick: () => this.#cancelPicking() }, 'Cancelar (Esc)'),
    );
    this.#listView = new AnnotationListView({
      onCreate: () => this.#startCreate(),
      onSelect: (id) => this.#store.select(id),
      onEdit: (id) => this.#openEdit(id),
      onDelete: (id) => this.#delete(id),
    });

    for (const type of ['reset', 'added', 'updated', 'removed', 'selected']) {
      store.addEventListener(type, () => this.#renderList());
    }
    this.#showList();
  }

  async #startCreate() {
    this.#closeForm();
    const position = await this.#pickPosition();
    if (!position) return this.#showList();
    this.#picker.showDraft(position);
    this.#openForm({
      mode: 'create',
      initial: { position, camera: this.#picker.getCurrentView() },
      onSubmit: ({ fields, filesToAdd }) => this.#store.create(fields, filesToAdd),
      successMessage: 'Anotación creada.',
    });
  }

  #openEdit(id) {
    const annotation = this.#store.find(id);
    if (!annotation) return;
    this.#store.select(id);
    this.#openForm({
      mode: 'edit',
      initial: annotation,
      onSubmit: ({ fields, filesToAdd, attachmentIdsToRemove }) =>
        this.#store.update(id, changedFields(annotation, fields), { filesToAdd, attachmentIdsToRemove }),
      onConflict: () => this.#reopenAfterConflict(id),
      successMessage: 'Cambios guardados.',
    });
  }

  #openForm({ mode, initial, onSubmit, onConflict, successMessage }) {
    this.#closeForm();
    const form = new AnnotationFormView({
      mode,
      initial,
      lightbox: this.#lightbox,
      callbacks: {
        onCancel: () => this.#showList(),
        onCaptureView: () => {
          this.#toast.success('Vista de cámara actualizada; se guardará con la anotación.');
          return this.#picker.getCurrentView();
        },
        onRelocate: async (formView) => {
          const position = await this.#pickPosition();
          if (!position) return;
          formView.setPosition(position);
          this.#picker.showDraft(position);
        },
        onSubmit: async (values) => {
          form.setBusy(true);
          try {
            const saved = await onSubmit(values);
            this.#toast.success(successMessage);
            this.#showList();
            this.#store.select(saved.id);
          } catch (error) {
            form.setBusy(false);
            if (error.isConflict && onConflict) return onConflict();
            form.showError(error.message);
          }
        },
      },
    });
    this.#form = form;
    this.#root.replaceChildren(this.#banner, form.element);
    form.focus();
  }

  async #reopenAfterConflict(id) {
    await this.#store.refresh(id);
    this.#openEdit(id);
    this.#form.showError('Otra sesión modificó esta anotación. Se han cargado sus datos actuales; revisa y vuelve a guardar.');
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
    this.#banner.hidden = false;
    const position = await this.#picker.pickPoint({ signal: this.#pickingAbort.signal });
    this.#banner.hidden = true;
    this.#pickingAbort = null;
    return position;
  }

  #cancelPicking() {
    this.#pickingAbort?.abort();
  }

  #showList() {
    this.#closeForm();
    this.#root.replaceChildren(this.#banner, this.#listView.element);
    this.#renderList();
  }

  #closeForm() {
    this.#cancelPicking();
    this.#picker.clearDraft();
    this.#form?.dispose();
    this.#form = null;
  }

  #renderList() {
    this.#listView.render(this.#store.all(), this.#store.selectedId);
  }
}

/** Solo se envían los campos que cambiaron, para no pisar ediciones ajenas sin necesidad. */
function changedFields(original, fields) {
  const changes = {};
  for (const [key, value] of Object.entries(fields)) {
    if (JSON.stringify(original[key] ?? null) !== JSON.stringify(value ?? null)) changes[key] = value;
  }
  return changes;
}
